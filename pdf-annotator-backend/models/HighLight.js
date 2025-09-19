const mongoose = require('mongoose');

const highlightSchema = new mongoose.Schema({
  pdfId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PDF',
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  pageNumber: {
    type: Number,
    required: true,
    min: 1,
  },
  text: {
    type: String,
    required: true,
    maxlength: 5000,
    trim: true,
  },
  position: {
    x: {
      type: Number,
      required: true,
      min: 0,
    },
    y: {
      type: Number,
      required: true,
      min: 0,
    },
    width: {
      type: Number,
      required: true,
      min: 0,
    },
    height: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  color: {
    type: String,
    default: '#FFFF00',
    match: /^#[0-9A-F]{6}$/i,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Compound indexes for efficient queries
highlightSchema.index({ pdfId: 1, pageNumber: 1 });
highlightSchema.index({ userId: 1, createdAt: -1 });
highlightSchema.index({ pdfId: 1, userId: 1 });
highlightSchema.index({ text: 'text' }); // Text search index

module.exports = mongoose.model('Highlight', highlightSchema);