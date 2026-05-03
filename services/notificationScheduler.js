const cron = require('node-cron');
const sgMail = require('@sendgrid/mail');
const Task = require('../models/Task');
const Exam = require('../models/Exam');
const User = require('../models/User');

// Only initialise SendGrid if the key looks valid
const sgReady = process.env.SENDGRID_API_KEY?.startsWith('SG.');
if (sgReady) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else {
  console.warn('[Notif] SENDGRID_API_KEY not set or invalid — emails will be skipped until configured.');
}

const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@studyplanner.com';
const APP_NAME = 'StudyPlanner';

// ─── Email Builders ────────────────────────────────────────────────────────────

function taskReminderEmail(user, task, hoursLeft) {
  return {
    to: user.email,
    from: FROM_EMAIL,
    subject: `⏰ Reminder: "${task.title}" due in ${hoursLeft}h`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;background:#0f172a;color:#e2e8f0;border-radius:12px;">
        <h2 style="color:#818cf8;margin-bottom:4px;">📚 ${APP_NAME}</h2>
        <h3 style="margin-top:0;">Task Reminder</h3>
        <div style="background:#1e293b;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0 0 8px;font-size:1.1rem;font-weight:600;">${task.title}</p>
          ${task.description ? `<p style="margin:0 0 8px;color:#94a3b8;">${task.description}</p>` : ''}
          <p style="margin:0;color:#f59e0b;">⏰ Due: ${new Date(task.deadline).toLocaleString()}</p>
        </div>
        <p style="color:#64748b;font-size:0.85rem;">This reminder was sent because you enabled reminders for this task.</p>
      </div>
    `,
  };
}

function examReminderEmail(user, exam, hoursLeft) {
  return {
    to: user.email,
    from: FROM_EMAIL,
    subject: `📝 Exam Tomorrow: "${exam.title}" in ${hoursLeft}h`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;background:#0f172a;color:#e2e8f0;border-radius:12px;">
        <h2 style="color:#818cf8;margin-bottom:4px;">📚 ${APP_NAME}</h2>
        <h3 style="margin-top:0;">Exam Reminder</h3>
        <div style="background:#1e293b;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0 0 8px;font-size:1.1rem;font-weight:600;">${exam.title}</p>
          <p style="margin:0 0 8px;color:#f87171;">📅 Date: ${new Date(exam.date).toLocaleDateString()}</p>
          ${exam.time ? `<p style="margin:0 0 8px;color:#94a3b8;">🕐 Time: ${exam.time}</p>` : ''}
          ${exam.location ? `<p style="margin:0;color:#94a3b8;">📍 Location: ${exam.location}</p>` : ''}
        </div>
        <p style="color:#64748b;font-size:0.85rem;">Good luck on your exam! You've got this. 💪</p>
      </div>
    `,
  };
}

// ─── Core Check ───────────────────────────────────────────────────────────────

async function checkAndSendReminders() {
  try {
    const now = new Date();

    // ── Tasks: check reminders where enabled ──────────────────────────────────
    const tasks = await Task.find({
      'reminder.enabled': true,
      status: 'pending',
      deadline: { $gt: now },
    }).populate('user_id', 'name email');

    for (const task of tasks) {
      if (!task.user_id?.email) continue;
      const msUntilDeadline = new Date(task.deadline) - now;
      const msReminderWindow = task.reminder.minutesBefore * 60 * 1000;
      // Fire if within the reminder window (±5 min buffer for cron imprecision)
      const buffer = 5 * 60 * 1000;
      if (
        msUntilDeadline <= msReminderWindow + buffer &&
        msUntilDeadline >= msReminderWindow - buffer
      ) {
        const hoursLeft = Math.round(msUntilDeadline / (1000 * 60 * 60));
        try {
          if (sgReady) {
            await sgMail.send(taskReminderEmail(task.user_id, task, hoursLeft));
            console.log(`[Notif] Task reminder sent → ${task.user_id.email} for "${task.title}"`);
          } else {
            console.log(`[Notif] Would send task reminder to ${task.user_id.email} (SendGrid not configured)`);
          }
        } catch (mailErr) {
          console.error(`[Notif] Failed to send task reminder:`, mailErr.message);
        }
      }
    }

    // ── Exams: remind 24h and 1h before ──────────────────────────────────────
    const examWindows = [24 * 60, 60]; // minutes before
    for (const minutesBefore of examWindows) {
      const windowStart = new Date(now.getTime() + minutesBefore * 60 * 1000 - 5 * 60 * 1000);
      const windowEnd   = new Date(now.getTime() + minutesBefore * 60 * 1000 + 5 * 60 * 1000);

      const exams = await Exam.find({
        date: { $gte: windowStart, $lte: windowEnd },
      }).populate('user_id', 'name email');

      for (const exam of exams) {
        if (!exam.user_id?.email) continue;
        const hoursLeft = Math.round(minutesBefore / 60);
        try {
          if (sgReady) {
            await sgMail.send(examReminderEmail(exam.user_id, exam, hoursLeft));
            console.log(`[Notif] Exam reminder sent → ${exam.user_id.email} for "${exam.title}"`);
          } else {
            console.log(`[Notif] Would send exam reminder to ${exam.user_id.email} (SendGrid not configured)`);
          }
        } catch (mailErr) {
          console.error(`[Notif] Failed to send exam reminder:`, mailErr.message);
        }
      }
    }
  } catch (err) {
    console.error('[Notif] Scheduler error:', err.message);
  }
}

// ─── Schedule ─────────────────────────────────────────────────────────────────
// Runs every 5 minutes
function startNotificationScheduler() {
  cron.schedule('*/5 * * * *', () => {
    console.log('[Notif] Running reminder check…');
    checkAndSendReminders();
  });
  console.log('[Notif] Notification scheduler started (every 5 min)');
}

module.exports = { startNotificationScheduler };
