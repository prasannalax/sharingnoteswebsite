const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema(
  {
    subjectName: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
    },
    normalizedSubjectName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    department: {
      type: String,
      default: 'CSE',
      trim: true,
    },
    semester: {
      type: String,
      default: 'All Semesters',
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    creatorRole: {
      type: String,
      enum: ['student', 'teacher', 'faculty', 'admin', 'system'],
      default: 'system',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Normalize subject name on validation
subjectSchema.pre('validate', function (next) {
  if (this.subjectName) {
    this.subjectName = this.subjectName.trim().replace(/\s+/g, ' ');
    this.normalizedSubjectName = this.subjectName.toLowerCase();
  }
  next();
});

// Compound unique index on department + normalizedSubjectName
// Guarantees case-insensitive uniqueness within each department (e.g. CSE)
subjectSchema.index({ department: 1, normalizedSubjectName: 1 }, { unique: true });

module.exports = mongoose.model('Subject', subjectSchema);
