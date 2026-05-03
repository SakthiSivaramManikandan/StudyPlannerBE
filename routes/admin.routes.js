const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Course = require('../models/Course');
const Task = require('../models/Task');
const Exam = require('../models/Exam');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, adminOnly);

// GET /users
router.get('/users', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const query = {};
    if (req.query.search) {
      const re = new RegExp(req.query.search, 'i');
      query.$or = [{ name: re }, { email: re }];
    }
    const total = await User.countDocuments(query);
    const data = await User.find(query).skip(skip).limit(limit).sort({ createdAt: -1 });
    res.json({
      success: true, count: data.length,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      data
    });
  } catch (err) { next(err); }
});

// GET /users/:id
router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

// PUT /users/:id/deactivate
router.put('/users/:id/deactivate', async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'User deactivated' });
  } catch (err) { next(err); }
});

// DELETE /users/:id
router.delete('/users/:id', async (req, res, next) => {
  try {
    await Course.deleteMany({ user_id: req.params.id });
    await Task.deleteMany({ user_id: req.params.id });
    await Exam.deleteMany({ user_id: req.params.id });
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'User deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
