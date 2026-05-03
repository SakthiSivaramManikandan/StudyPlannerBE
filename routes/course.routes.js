const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const Course = require('../models/Course');
const Task = require('../models/Task');
const Exam = require('../models/Exam');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const courseValidation = [
  body('course_name').notEmpty().trim().isLength({ max: 100 }).withMessage('Course name required, max 100 chars')
    .custom(v => { if (/[<>;'"` {}|\\^~]/.test(v.replace(/ /g, ''))) throw new Error('Invalid characters'); return true; }),
  body('instructor').optional().trim().isLength({ max: 100 }),
  body('semester').optional().trim(),
  body('color').optional().matches(/^#[0-9A-Fa-f]{6}$/).withMessage('Invalid hex color'),
];

router.use(protect);

// GET /
router.get('/', async (req, res, next) => {
  try {
    const query = { user_id: req.user._id };
    if (req.query.search) {
      const re = new RegExp(req.query.search, 'i');
      query.$or = [{ course_name: re }, { instructor: re }];
    }
    const data = await Course.find(query).sort({ createdAt: -1 });
    res.json({ success: true, count: data.length, data });
  } catch (err) { next(err); }
});

// POST /
router.post('/', courseValidation, validate, async (req, res, next) => {
  try {
    const { course_name, instructor, semester, color } = req.body;
    const course = await Course.create({ user_id: req.user._id, course_name, instructor, semester, color });
    res.status(201).json({ success: true, data: course });
  } catch (err) { next(err); }
});

// GET /:id
router.get('/:id', async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
    res.json({ success: true, data: course });
  } catch (err) { next(err); }
});

// PUT /:id
router.put('/:id', courseValidation, validate, async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
    const { course_name, instructor, semester, color } = req.body;
    Object.assign(course, { course_name, instructor, semester, color });
    await course.save();
    res.json({ success: true, data: course });
  } catch (err) { next(err); }
});

// DELETE /:id
router.delete('/:id', async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
    await Task.deleteMany({ course_id: req.params.id });
    await Exam.deleteMany({ course_id: req.params.id });
    await course.deleteOne();
    res.json({ success: true, message: 'Course deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
