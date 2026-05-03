const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 1000 },
  type: { type: String, enum: ['assignment', 'task'], default: 'task' },
  deadline: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'done'], default: 'pending' },
  reminder: {
    enabled: { type: Boolean, default: false },
    minutesBefore: { type: Number, default: 60 }
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Task', TaskSchema);
