const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const noSpecialChars = (b) => b.custom(val => {
  if (/[<>;'"`{}|\\^~]/.test(val)) throw new Error('Invalid characters in input');
  return true;
});

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

const userResponse = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

// POST /register — supports role selection (student | admin)
router.post('/register', [
  body('name').notEmpty().trim().isLength({ max: 50 }).withMessage('Name max 50 chars'),
  noSpecialChars(body('name')),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).matches(/^(?=.*[A-Za-z])(?=.*\d)/).withMessage('Password min 8 chars with letter and number'),
  body('role').optional().isIn(['student', 'admin']).withMessage('Role must be student or admin'),
  validate
], async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ success: false, message: 'Email already registered' });
    const user = await User.create({ name, email, password, role: role || 'student' });
    const token = signToken(user._id);
    res.status(201).json({ success: true, token, user: userResponse(user) });
  } catch (err) { next(err); }
});

// POST /login
router.post('/login', [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
  validate
], async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    const token = signToken(user._id);
    res.json({ success: true, token, user: userResponse(user) });
  } catch (err) { next(err); }
});

// GET /me
router.get('/me', protect, (req, res) => {
  res.json({ success: true, user: userResponse(req.user) });
});

// PUT /me
router.put('/me', protect, [
  body('name').optional().trim().isLength({ max: 50 }),
  body('email').optional().isEmail(),
  validate
], async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ success: true, user: userResponse(user) });
  } catch (err) { next(err); }
});

// PUT /me/password
router.put('/me/password', protect, [
  body('currentPassword').notEmpty().withMessage('Current password required'),
  body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[A-Za-z])(?=.*\d)/).withMessage('New password min 8 chars with letter and number'),
  validate
], async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ success: false, message: 'Current password incorrect' });
    }
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password updated' });
  } catch (err) { next(err); }
});

// ─── Google OAuth ─────────────────────────────────────────────────────────────
const passport = require('passport');

// Lazy-init: only register the Google strategy when the route is first hit,
// so process.env values are guaranteed to be loaded from .env by then.
let passportInitialised = false;
function ensurePassport() {
  if (!passportInitialised) {
    require('../config/passport');
    passportInitialised = true;
  }
}

// Step 1: Redirect to Google
router.get(
  '/google',
  (req, res, next) => { ensurePassport(); next(); },
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);

// Step 2: Google redirects back here
router.get(
  '/google/callback',
  (req, res, next) => { ensurePassport(); next(); },
  passport.authenticate('google', { session: false, failureRedirect: `${process.env.CLIENT_URL}/login?error=oauth_failed` }),
  (req, res) => {
    // Issue JWT and send user back to the client via redirect with token in query
    const token = signToken(req.user._id);
    const user  = userResponse(req.user);
    // Redirect to client with token — client reads it from URL and stores in localStorage
    const params = new URLSearchParams({ token, user: JSON.stringify(user) });
    res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/oauth/callback?${params}`);
  }
);

module.exports = router;

