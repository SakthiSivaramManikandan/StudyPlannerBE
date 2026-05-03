const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const Exam = require('../models/Exam');
const Course = require('../models/Course');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const examValidation = [
  body('title').notEmpty().trim().isLength({ max: 200 })
    .custom(v => { if (/[<>;'"` {}|\\^~]/.test(v.replace(/ /g, ''))) throw new Error('Invalid characters'); return true; }),
  body('course_id').notEmpty().isMongoId().withMessage('Valid course ID required'),
  body('date').notEmpty().isISO8601().withMessage('Valid date required'),
  body('time').optional().trim().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Time format HH:MM'),
  body('location').optional().trim().isLength({ max: 200 }),
  body('notes').optional().trim().isLength({ max: 1000 }),
];

router.use(protect);

// GET /
router.get('/', async (req, res, next) => {
  try {
    const query = { user_id: req.user._id };
    if (req.query.course) query.course_id = req.query.course;
    if (req.query.search) {
      const re = new RegExp(req.query.search, 'i');
      query.$or = [{ title: re }, { location: re }];
    }
    if (req.query.from || req.query.to) {
      query.date = {};
      if (req.query.from) query.date.$gte = new Date(req.query.from);
      if (req.query.to) query.date.$lte = new Date(req.query.to);
    }
    const data = await Exam.find(query).populate('course_id', 'course_name color').sort({ date: 1 });
    res.json({ success: true, count: data.length, data });
  } catch (err) { next(err); }
});

// POST /
router.post('/', examValidation, validate, async (req, res, next) => {
  try {
    const { title, course_id, date, time, location, notes } = req.body;
    const course = await Course.findOne({ _id: course_id, user_id: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found or not yours' });
    const exam = await Exam.create({ user_id: req.user._id, title, course_id, date, time, location, notes });
    res.status(201).json({ success: true, data: exam });
  } catch (err) { next(err); }
});

// GET /:id
router.get('/:id', async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, user_id: req.user._id }).populate('course_id', 'course_name color');
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found' });
    res.json({ success: true, data: exam });
  } catch (err) { next(err); }
});

// PUT /:id
router.put('/:id', examValidation, validate, async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found' });
    const allowed = ['title', 'course_id', 'date', 'time', 'location', 'notes'];
    allowed.forEach(k => { if (req.body[k] !== undefined) exam[k] = req.body[k]; });
    await exam.save();
    res.json({ success: true, data: exam });
  } catch (err) { next(err); }
});

// DELETE /:id
router.delete('/:id', async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found' });
    await exam.deleteOne();
    res.json({ success: true, message: 'Exam deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
