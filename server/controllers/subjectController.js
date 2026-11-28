const Subject = require('../models/Subject');
const { DEPARTMENT } = require('../config/sections');

// Helper to normalize subject string (trim and collapse multiple spaces)
const normalizeName = (name) => {
  if (typeof name !== 'string') return '';
  return name.trim().replace(/\s+/g, ' ');
};

// Reusable backend utility to find or auto-create a subject
// Supports both positional arguments: (rawSubjectName, dept, userId, userRole)
// and options object: ({ subjectName, department, userId, userRole })
const findOrCreateSubjectHelper = async (
  arg1,
  dept = DEPARTMENT || 'CSE',
  userId = null,
  userRole = 'system'
) => {
  let rawSubjectName = arg1;
  if (arg1 && typeof arg1 === 'object') {
    rawSubjectName = arg1.subjectName || arg1.rawSubjectName;
    dept = arg1.department || arg1.dept || DEPARTMENT || 'CSE';
    userId = arg1.userId || null;
    userRole = arg1.userRole || 'system';
  }

  const cleanName = normalizeName(rawSubjectName);
  if (!cleanName) return null;

  const normalized = cleanName.toLowerCase();
  const department = dept || 'CSE';

  // Find existing by normalized name and department
  let subject = await Subject.findOne({
    department,
    normalizedSubjectName: normalized,
  });

  if (!subject) {
    try {
      subject = await Subject.create({
        subjectName: cleanName,
        normalizedSubjectName: normalized,
        department,
        createdBy: userId,
        creatorRole: userRole,
      });
    } catch (err) {
      // If duplicate key error due to concurrent request, fetch existing
      if (err.code === 11000) {
        subject = await Subject.findOne({
          department,
          normalizedSubjectName: normalized,
        });
      } else {
        throw err;
      }
    }
  }

  return subject;
};

// @desc    Get all active subjects for a department
// @route   GET /api/subjects
// @access  Public / Private
const getSubjects = async (req, res, next) => {
  try {
    const department = req.query.department || DEPARTMENT || 'CSE';
    const search = (req.query.search || '').trim();

    const query = { department, isActive: true };
    if (search) {
      query.subjectName = { $regex: search, $options: 'i' };
    }

    const subjects = await Subject.find(query)
      .sort({ subjectName: 1 })
      .lean();

    res.json({
      success: true,
      count: subjects.length,
      data: subjects,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new subject or return existing (Case-insensitive deduplication)
// @route   POST /api/subjects
// @access  Private (Student, Teacher, Faculty, Admin)
const createSubject = async (req, res, next) => {
  try {
    const { subjectName, department = DEPARTMENT || 'CSE' } = req.body;
    const cleanName = normalizeName(subjectName);

    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid subject name (at least 2 characters).',
      });
    }

    const userId = req.user?._id || null;
    const userRole = req.user?.role || 'system';

    const normalized = cleanName.toLowerCase();

    // Check if subject already exists
    let existing = await Subject.findOne({
      department,
      normalizedSubjectName: normalized,
    });

    if (existing) {
      return res.status(200).json({
        success: true,
        alreadyExists: true,
        message: `Subject "${existing.subjectName}" already exists.`,
        data: existing,
      });
    }

    const newSubject = await Subject.create({
      subjectName: cleanName,
      normalizedSubjectName: normalized,
      department,
      createdBy: userId,
      creatorRole: userRole,
    });

    res.status(201).json({
      success: true,
      alreadyExists: false,
      message: `Subject "${cleanName}" added successfully.`,
      data: newSubject,
    });
  } catch (error) {
    if (error.code === 11000) {
      // Duplicate key race condition
      const existing = await Subject.findOne({
        department: req.body.department || 'CSE',
        normalizedSubjectName: normalizeName(req.body.subjectName).toLowerCase(),
      });
      return res.status(200).json({
        success: true,
        alreadyExists: true,
        message: `Subject "${existing.subjectName}" already exists.`,
        data: existing,
      });
    }
    next(error);
  }
};

module.exports = {
  getSubjects,
  createSubject,
  findOrCreateSubjectHelper,
};
