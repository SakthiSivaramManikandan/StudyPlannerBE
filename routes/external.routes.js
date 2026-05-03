const express = require('express');
const router = express.Router();
const { query } = require('express-validator');
const fetch = require('node-fetch');
const Book = require('../models/Book');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

// ============================================================
// TYPE 1: Static HTML API — Daily Motivational Quote
// Fetches a fixed today's quote from ZenQuotes (3rd-party server).
// No user input processed — content is static per day.
// ============================================================
router.get('/quote', async (req, res, next) => {
  try {
    const response = await fetch('https://zenquotes.io/api/today');
    const data = await response.json();
    const q = data[0];
    res.json({ success: true, type: 'static', data: { quote: q.q, author: q.a } });
  } catch (err) {
    res.json({ success: true, type: 'static', data: { quote: 'The secret of getting ahead is getting started.', author: 'Mark Twain' } });
  }
});

// ============================================================
// TYPE 2: Dynamic HTML + JavaScript API — Wikipedia Academic Search
// User inputs a search term → dynamic request to Wikipedia REST API
// → returns live summary from a 3rd party server.
// ============================================================
router.get('/wiki', [
  query('topic').notEmpty().trim().isLength({ max: 150 }).withMessage('Topic required'),
  validate
], async (req, res, next) => {
  try {
    const topic = req.query.topic;
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
    const response = await fetch(url, { headers: { 'User-Agent': 'StudyPlanner/1.0' } });
    if (!response.ok) {
      return res.status(404).json({ success: false, message: 'Topic not found on Wikipedia' });
    }
    const data = await response.json();
    res.json({
      success: true,
      type: 'dynamic',
      data: {
        title: data.title,
        extract: data.extract,
        thumbnail: data.thumbnail?.source || null,
        url: data.content_urls?.desktop?.page || null
      }
    });
  } catch (err) { next(err); }
});

// ============================================================
// TYPE 3: API connected to a database — Open Library Book Search
// User submits a query → fetched from Open Library (3rd party)
// → results saved to YOUR database → displayed from DB.
// ============================================================
router.get('/books/search', [
  query('q').notEmpty().trim().isLength({ max: 100 })
    .custom(v => { if (/[<>;'"`{}|\\^~]/.test(v)) throw new Error('Invalid characters'); return true; }),
  validate
], async (req, res, next) => {
  try {
    const q = req.query.q;
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`;
    const response = await fetch(url);
    const data = await response.json();
    const books = (data.docs || []).map(doc => ({
      openLibraryId: doc.key,
      title: doc.title,
      author: (doc.author_name || ['Unknown'])[0],
      year: doc.first_publish_year || null,
      subject: (doc.subject || [])[0] || null,
      searchQuery: q
    }));

    // Save to DB (upsert) — this is the "connected to database" part
    for (const book of books) {
      await Book.findOneAndUpdate(
        { openLibraryId: book.openLibraryId },
        book,
        { upsert: true, new: true }
      );
    }

    res.json({ success: true, type: 'db', count: books.length, data: books });
  } catch (err) { next(err); }
});

// GET /books/saved — returns books stored in DB [PROTECTED]
router.get('/books/saved', protect, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.search) {
      const re = new RegExp(req.query.search, 'i');
      query.$or = [{ title: re }, { author: re }, { subject: re }];
    }
    const data = await Book.find(query).sort({ savedAt: -1 }).limit(50);
    res.json({ success: true, count: data.length, data });
  } catch (err) { next(err); }
});

// DELETE /books/:id — remove a saved book [PROTECTED]
router.delete('/books/:id', protect, async (req, res, next) => {
  try {
    await Book.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Book removed' });
  } catch (err) { next(err); }
});

module.exports = router;
