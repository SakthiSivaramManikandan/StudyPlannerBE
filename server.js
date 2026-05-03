require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');
const passport = require('passport');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const { startNotificationScheduler } = require('./services/notificationScheduler');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(mongoSanitize());
app.use(passport.initialize());


// Rate limiting — general
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success: false, message: 'Too many requests, please try again later' }
}));

// Stricter rate limit for auth
app.use('/api/v1/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many auth attempts, please try again later' }
}));

// Routes
app.use('/api/v1/auth', require('./routes/auth.routes'));
app.use('/api/v1/courses', require('./routes/course.routes'));
app.use('/api/v1/tasks', require('./routes/task.routes'));
app.use('/api/v1/exams', require('./routes/exam.routes'));
app.use('/api/v1/external', require('./routes/external.routes'));
app.use('/api/v1/admin', require('./routes/admin.routes'));

// Health check
app.get('/api/health', (req, res) => res.json({ success: true, message: 'Server is running' }));

// Error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  startNotificationScheduler();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
