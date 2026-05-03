const mongoose = require('mongoose');

const ExamSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  date: { type: Date, required: true },
  time: { type: String, trim: true },
  location: { type: String, trim: true, maxlength: 200 },
  notes: { type: String, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Exam', ExamSchema);
