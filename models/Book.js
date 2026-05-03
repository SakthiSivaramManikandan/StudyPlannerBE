const mongoose = require('mongoose');

const BookSchema = new mongoose.Schema({
  openLibraryId: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  author: { type: String, default: 'Unknown' },
  year: { type: Number, default: null },
  subject: { type: String, default: null },
  searchQuery: { type: String, default: null },
  savedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Book', BookSchema);
