const mongoose = require('mongoose');

const syllabusSchema = new mongoose.Schema(
  {
    department: {
      type: String,
      default: 'CSE',
      trim: true,
      required: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    academicYear: {
      type: String,
      default: '2026-2027',
      trim: true,
    },
    fileUrl: {
      type: String,
      required: [true, 'Syllabus file URL is required'],
    },
    originalFileName: {
      type: String,
      required: [true, 'Original file name is required'],
    },
    fileType: {
      type: String,
      default: 'PDF',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    uploaderName: {
      type: String,
      required: true,
      trim: true,
    },
    rollNumber: {
      type: String,
      default: '',
      trim: true,
    },
    section: {
      type: String,
      default: 'CSE',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// Department-wide unique constraint: exactly ONE syllabus per subject and academic year across all CSE sections!
syllabusSchema.index(
  { department: 1, subject: 1, academicYear: 1 },
  { unique: true }
);

module.exports = mongoose.model('Syllabus', syllabusSchema);
