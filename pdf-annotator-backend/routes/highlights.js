const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const PDF = require('../models/PDF');
const Highlight = require('../models/HighLight');
const auth = require('../middleware/auth');

const router = express.Router();

// Configure multer for PDF uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../uploads/pdfs');
    try {
      await fs.mkdir(uploadPath, { recursive: true });
      cb(null, uploadPath);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}.pdf`;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  // Check file type
  if (file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB default
  },
});

// Upload PDF
router.post('/upload', auth, upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No PDF file uploaded',
      });
    }

    // Generate unique UUID for the PDF
    const pdfUuid = uuidv4();

    // Create PDF record
    const pdf = new PDF({
      uuid: pdfUuid,
      filename: req.file.filename,
      originalName: req.file.originalname,
      userId: req.user.id,
      filePath: req.file.path,
      fileSize: req.file.size,
    });

    await pdf.save();

    res.status(201).json({
      success: true,
      message: 'PDF uploaded successfully',
      pdf: {
        uuid: pdf.uuid,
        originalName: pdf.originalName,
        fileSize: pdf.fileSize,
        uploadedAt: pdf.uploadedAt,
      },
    });
  } catch (error) {
    console.error('PDF upload error:', error);
    
    // Clean up file if database save failed
    if (req.file && req.file.path) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting file:', unlinkError);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Error uploading PDF',
      error: error.message,
    });
  }
});

// Get user's PDFs
router.get('/', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const pdfs = await PDF.find({ userId: req.user.id })
      .sort({ uploadedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-filePath'); // Don't expose file path to frontend

    const totalPdfs = await PDF.countDocuments({ userId: req.user.id });

    res.json({
      success: true,
      pdfs: pdfs.map(pdf => ({
        uuid: pdf.uuid,
        originalName: pdf.originalName,
        fileSize: pdf.fileSize,
        uploadedAt: pdf.uploadedAt,
      })),
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalPdfs / limit),
        totalPdfs,
        hasNext: skip + pdfs.length < totalPdfs,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('Get PDFs error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching PDFs',
    });
  }
});

// Get specific PDF metadata
router.get('/:uuid', auth, async (req, res) => {
  try {
    const pdf = await PDF.findOne({
      uuid: req.params.uuid,
      userId: req.user.id,
    }).select('-filePath');

    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: 'PDF not found',
      });
    }

    res.json({
      success: true,
      pdf: {
        uuid: pdf.uuid,
        originalName: pdf.originalName,
        fileSize: pdf.fileSize,
        uploadedAt: pdf.uploadedAt,
      },
    });
  } catch (error) {
    console.error('Get PDF error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching PDF',
    });
  }
});

// Serve PDF file
router.get('/:uuid/file', auth, async (req, res) => {
  try {
    const pdf = await PDF.findOne({
      uuid: req.params.uuid,
      userId: req.user.id,
    });

    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: 'PDF not found',
      });
    }

    // Check if file exists
    try {
      await fs.access(pdf.filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: 'PDF file not found on server',
      });
    }

    // Set appropriate headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${pdf.originalName}"`);
    
    // Send file
    res.sendFile(path.resolve(pdf.filePath));
  } catch (error) {
    console.error('Serve PDF error:', error);
    res.status(500).json({
      success: false,
      message: 'Error serving PDF file',
    });
  }
});

// Update PDF metadata
router.put('/:uuid', auth, [
  body('originalName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Name must be between 1 and 255 characters'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array(),
      });
    }

    const { originalName } = req.body;

    const pdf = await PDF.findOneAndUpdate(
      {
        uuid: req.params.uuid,
        userId: req.user.id,
      },
      { originalName },
      { new: true }
    ).select('-filePath');

    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: 'PDF not found',
      });
    }

    res.json({
      success: true,
      message: 'PDF updated successfully',
      pdf: {
        uuid: pdf.uuid,
        originalName: pdf.originalName,
        fileSize: pdf.fileSize,
        uploadedAt: pdf.uploadedAt,
      },
    });
  } catch (error) {
    console.error('Update PDF error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating PDF',
    });
  }
});

// Delete PDF
router.delete('/:uuid', auth, async (req, res) => {
  try {
    const pdf = await PDF.findOne({
      uuid: req.params.uuid,
      userId: req.user.id,
    });

    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: 'PDF not found',
      });
    }

    // Delete associated highlights
    await Highlight.deleteMany({ pdfId: pdf._id });

    // Delete file from filesystem
    try {
      await fs.unlink(pdf.filePath);
    } catch (fileError) {
      console.error('Error deleting PDF file:', fileError);
      // Continue with database deletion even if file deletion fails
    }

    // Delete PDF record
    await PDF.findByIdAndDelete(pdf._id);

    res.json({
      success: true,
      message: 'PDF deleted successfully',
    });
  } catch (error) {
    console.error('Delete PDF error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting PDF',
    });
  }
});

// Search PDFs
router.get('/search/:query', auth, async (req, res) => {
  try {
    const { query } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const searchRegex = new RegExp(query, 'i');

    const pdfs = await PDF.find({
      userId: req.user.id,
      originalName: { $regex: searchRegex },
    })
      .sort({ uploadedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-filePath');

    const totalPdfs = await PDF.countDocuments({
      userId: req.user.id,
      originalName: { $regex: searchRegex },
    });

    res.json({
      success: true,
      pdfs: pdfs.map(pdf => ({
        uuid: pdf.uuid,
        originalName: pdf.originalName,
        fileSize: pdf.fileSize,
        uploadedAt: pdf.uploadedAt,
      })),
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalPdfs / limit),
        totalPdfs,
        hasNext: skip + pdfs.length < totalPdfs,
        hasPrev: page > 1,
      },
      query,
    });
  } catch (error) {
    console.error('Search PDFs error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching PDFs',
    });
  }
});

module.exports = router;