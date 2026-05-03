const mongoose = require('mongoose');

const CourseSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course_name: { type: String, required: true, trim: true, maxlength: 100 },
  instructor: { type: String, trim: true, maxlength: 100 },
  semester: { type: String, trim: true, maxlength: 50 },
  color: {
    type: String, default: '#6366f1',
    match: [/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color']
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Course', CourseSchema);
