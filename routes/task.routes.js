const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const Task = require('../models/Task');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const taskValidation = [
  body('title').notEmpty().trim().isLength({ max: 200 })
    .custom(v => { if (/[<>;'"` {}|\\^~]/.test(v.replace(/ /g, ''))) throw new Error('Invalid characters'); return true; }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('type').optional().isIn(['assignment', 'task']),
  body('deadline').notEmpty().isISO8601().withMessage('Valid date required'),
  body('course_id').optional({ nullable: true }).isMongoId().withMessage('Invalid course ID'),
  body('reminder.enabled').optional().isBoolean(),
  body('reminder.minutesBefore').optional().isInt({ min: 5 }),
];

router.use(protect);

// GET /
router.get('/', async (req, res, next) => {
  try {
    const query = { user_id: req.user._id };
    if (req.query.course) query.course_id = req.query.course;
    if (req.query.status) query.status = req.query.status;
    if (req.query.type) query.type = req.query.type;
    if (req.query.search) {
      const re = new RegExp(req.query.search, 'i');
      query.$or = [{ title: re }, { description: re }];
    }
    if (req.query.from || req.query.to) {
      query.deadline = {};
      if (req.query.from) query.deadline.$gte = new Date(req.query.from);
      if (req.query.to) query.deadline.$lte = new Date(req.query.to);
    }
    const data = await Task.find(query).populate('course_id', 'course_name color').sort({ deadline: 1 });
    res.json({ success: true, count: data.length, data });
  } catch (err) { next(err); }
});

// POST /
router.post('/', taskValidation, validate, async (req, res, next) => {
  try {
    const { title, description, type, deadline, course_id, reminder } = req.body;
    const task = await Task.create({ user_id: req.user._id, title, description, type, deadline, course_id: course_id || null, reminder });
    res.status(201).json({ success: true, data: task });
  } catch (err) { next(err); }
});

// GET /:id
router.get('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    res.json({ success: true, data: task });
  } catch (err) { next(err); }
});

// PUT /:id
router.put('/:id', taskValidation.map(v => v.optional ? v : v), validate, async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    const allowed = ['title', 'description', 'type', 'deadline', 'course_id', 'status', 'reminder'];
    allowed.forEach(k => { if (req.body[k] !== undefined) task[k] = req.body[k]; });
    await task.save();
    res.json({ success: true, data: task });
  } catch (err) { next(err); }
});

// PATCH /:id/complete — toggles between done and pending
router.patch('/:id/complete', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    task.status = task.status === 'done' ? 'pending' : 'done';
    await task.save();
    res.json({ success: true, data: task });
  } catch (err) { next(err); }
});

// DELETE /:id
router.delete('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    await task.deleteOne();
    res.json({ success: true, message: 'Task deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
