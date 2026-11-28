const fs = require('fs');
const path = require('path');
const Syllabus = require('../models/Syllabus');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { findOrCreateSubjectHelper } = require('./subjectController');

// @desc    Upload syllabus for a subject (Department-wide, exactly one per subject)
// @route   POST /api/syllabus
// @access  Private (Student, Teacher, Faculty, Admin)
const createSyllabus = async (req, res, next) => {
  try {
    const { subject, academicYear = '2026-2027', description } = req.body;

    const cleanSubject = (subject || '').trim();
    const cleanYear = (academicYear || '2026-2027').trim();

    if (!cleanSubject) {
      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch (e) {}
      }
      return res.status(400).json({
        success: false,
        message: 'Please provide a subject name.',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a syllabus document file (PDF or DOC).',
      });
    }

    // Check whether a syllabus already exists for this subject across the CSE department
    const existing = await Syllabus.findOne({
      department: 'CSE',
      subject: { $regex: new RegExp(`^${cleanSubject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      academicYear: cleanYear,
    });

    if (existing) {
      // Unlink newly uploaded file so we do not store orphaned duplicate files
      if (req.file.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch (e) {}
      }

      return res.status(409).json({
        success: false,
        alreadyExists: true,
        message: `${existing.subject} syllabus has already been uploaded by ${existing.uploaderName} from ${existing.section || 'CSE'}.`,
        data: {
          id: existing._id,
          _id: existing._id,
          subject: existing.subject,
          uploaderName: existing.uploaderName,
          rollNumber: existing.rollNumber,
          section: existing.section,
          academicYear: existing.academicYear,
          uploadedAt: existing.createdAt,
          createdAt: existing.createdAt,
          originalFileName: existing.originalFileName,
          fileUrl: existing.fileUrl,
          downloadUrl: `/api/syllabus/${existing._id}/download`,
        },
      });
    }

    // Auto-capture student / faculty uploader details
    const uploaderRoll = req.user.rollNumber || req.user.rollOrEmployeeId || '';
    const uploaderSection = req.user.section || 'CSE';

    // Auto-register subject dynamically in Subject collection
    try {
      await findOrCreateSubjectHelper(cleanSubject, 'CSE', req.user._id, req.user.role);
    } catch (subjErr) {
      console.warn('Subject auto-registration syllabus warning:', subjErr.message);
    }

    const syllabus = await Syllabus.create({
      department: 'CSE',
      subject: cleanSubject,
      academicYear: cleanYear,
      fileUrl: `/uploads/syllabus/${req.file.filename}`,
      originalFileName: req.file.originalname,
      fileType: path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'PDF',
      fileSize: req.file.size,
      uploadedBy: req.user._id,
      uploaderName: req.user.name,
      rollNumber: uploaderRoll,
      section: uploaderSection,
      description: (description || '').trim(),
      downloadCount: 0,
      status: 'active',
    });

    // Notify CSE classmates and students about new official syllabus
    try {
      const otherStudents = await User.find({
        role: 'student',
        department: 'CSE',
        _id: { $ne: req.user._id },
      }).select('_id');

      if (otherStudents.length > 0) {
        const notifs = otherStudents.map((st) => ({
          recipient: st._id,
          title: `New Syllabus Uploaded: ${cleanSubject}`,
          message: `${req.user.name} (${uploaderSection}) uploaded the official syllabus for ${cleanSubject}.`,
          type: 'general',
          relatedId: syllabus._id.toString(),
        }));
        await Notification.insertMany(notifs);
      }
    } catch (notifErr) {
      console.error('Error notifying students about syllabus upload:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      message: `${cleanSubject} syllabus uploaded successfully and is now accessible to all CSE sections.`,
      data: syllabus,
    });
  } catch (error) {
    // If MongoDB duplicate key error triggers (E11000)
    if (error.code === 11000) {
      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch (e) {}
      }
      return res.status(409).json({
        success: false,
        alreadyExists: true,
        message: 'A syllabus has already been uploaded for this subject in the CSE department.',
      });
    }
    next(error);
  }
};

// @desc    Get all syllabuses (Common across all CSE sections)
// @route   GET /api/syllabus
// @access  Public / Private
const getSyllabuses = async (req, res, next) => {
  try {
    const { subject, department = 'CSE' } = req.query;
    const filter = { department, status: 'active' };

    if (subject && subject !== 'All') {
      filter.subject = { $regex: new RegExp(`^${subject.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
    }

    const syllabuses = await Syllabus.find(filter)
      .populate('uploadedBy', 'name email department section rollNumber')
      .sort({ subject: 1 });

    res.json({
      success: true,
      count: syllabuses.length,
      data: syllabuses,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get syllabus by subject name
// @route   GET /api/syllabus/subject/:subject
// @access  Public / Private
const getSyllabusBySubject = async (req, res, next) => {
  try {
    const subjectParam = req.params.subject.trim();
    const syllabus = await Syllabus.findOne({
      department: 'CSE',
      subject: { $regex: new RegExp(`^${subjectParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      status: 'active',
    }).populate('uploadedBy', 'name email department section rollNumber');

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: `No syllabus found for subject: ${subjectParam}`,
      });
    }

    res.json({
      success: true,
      data: syllabus,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Download syllabus file
// @route   GET /api/syllabus/:id/download
// @access  Public / Private
const downloadSyllabus = async (req, res, next) => {
  try {
    const syllabus = await Syllabus.findById(req.params.id);

    if (!syllabus) {
      return res.status(404).json({ success: false, message: 'Syllabus not found' });
    }

    const filename = path.basename(syllabus.fileUrl);
    const filePath = path.join(__dirname, '../uploads/syllabus', filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Physical file is not located on server storage.',
      });
    }

    // Increment download count
    syllabus.downloadCount += 1;
    await syllabus.save({ validateBeforeSave: false });

    res.download(filePath, syllabus.originalFileName);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete syllabus
// @route   DELETE /api/syllabus/:id
// @access  Private (Owner or Admin)
const deleteSyllabus = async (req, res, next) => {
  try {
    const syllabus = await Syllabus.findById(req.params.id);

    if (!syllabus) {
      return res.status(404).json({ success: false, message: 'Syllabus not found' });
    }

    if (
      syllabus.uploadedBy.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this syllabus',
      });
    }

    const filename = path.basename(syllabus.fileUrl);
    const filePath = path.join(__dirname, '../uploads/syllabus', filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Error unlinking syllabus file:', err);
      }
    }

    await Syllabus.findByIdAndDelete(syllabus._id);

    res.json({
      success: true,
      message: 'Syllabus removed successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSyllabus,
  getSyllabuses,
  getSyllabusBySubject,
  downloadSyllabus,
  deleteSyllabus,
};
