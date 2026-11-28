const fs = require('fs');
const path = require('path');
const { PDFDocument, PageSizes } = require('pdf-lib');
const Note = require('../models/Note');
const Syllabus = require('../models/Syllabus');
const Subject = require('../models/Subject');
const Review = require('../models/Review');
const Report = require('../models/Report');
const User = require('../models/User');
const Notification = require('../models/Notification');
const upload = require('../middleware/uploadMiddleware');
const { DEPARTMENT } = require('../config/sections');
const { findOrCreateSubjectHelper } = require('./subjectController');

// Helper: Convert photo(s) into one single combined PDF document
const convertImageFilesToPdf = async (files, subjectName, topicName) => {
  const pdfDoc = await PDFDocument.create();
  const A4_WIDTH = 595.28;
  const A4_HEIGHT = 841.89;
  const MARGIN = 20;

  for (const f of files) {
    const filePath = f.path;
    const fileBytes = fs.readFileSync(filePath);
    const ext = path.extname(f.originalname).toLowerCase();

    let embeddedImage;
    if (ext === '.png') {
      embeddedImage = await pdfDoc.embedPng(fileBytes);
    } else {
      embeddedImage = await pdfDoc.embedJpg(fileBytes);
    }

    const imgWidth = embeddedImage.width;
    const imgHeight = embeddedImage.height;
    const maxWidth = A4_WIDTH - MARGIN * 2;
    const maxHeight = A4_HEIGHT - MARGIN * 2;

    const scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight);
    const drawWidth = imgWidth * scale;
    const drawHeight = imgHeight * scale;
    const x = (A4_WIDTH - drawWidth) / 2;
    const y = (A4_HEIGHT - drawHeight) / 2;

    const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    page.drawImage(embeddedImage, {
      x,
      y,
      width: drawWidth,
      height: drawHeight,
    });
  }

  const pdfBytes = await pdfDoc.save();
  const cleanSubj = (subjectName || 'Material').replace(/[^a-zA-Z0-9]/g, '_');
  const cleanTop = (topicName || 'Notes').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `Document_${cleanSubj}_${cleanTop}-${Date.now()}.pdf`;
  const outPath = path.join(__dirname, '../uploads/notes', filename);

  fs.writeFileSync(outPath, pdfBytes);

  // Clean up source images
  files.forEach((f) => {
    if (fs.existsSync(f.path)) {
      try {
        fs.unlinkSync(f.path);
      } catch (e) {}
    }
  });

  return {
    filename,
    originalname: `${cleanSubj}_${cleanTop}.pdf`,
    path: outPath,
    size: pdfBytes.length,
    mimetype: 'application/pdf',
  };
};

// @desc    Upload a new note (with section isolation)
// @route   POST /api/notes
// @access  Private (Student, Teacher, Faculty, Admin)
const createNote = async (req, res, next) => {
  try {
    const uploadedFiles = upload.getUploadedFiles ? upload.getUploadedFiles(req) : (req.files || (req.file ? [req.file] : []));
    if (uploadedFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a document file or images (PDF, PPT, DOC, XLS, Image, etc.)',
      });
    }

    const {
      title,
      subject,
      topic,
      description,
      department,
      semester,
      classDate,
      targetSection,
      materialType = 'Other Study Materials',
      chapterNumber,
      chapterName,
    } = req.body;

    if (!title || !subject) {
      uploadedFiles.forEach((f) => {
        if (f.path && fs.existsSync(f.path)) {
          try { fs.unlinkSync(f.path); } catch (e) {}
        }
      });
      return res.status(400).json({
        success: false,
        message: 'Please provide material title and subject.',
      });
    }

    // Auto-register subject dynamically in Subject collection
    try {
      await findOrCreateSubjectHelper(subject, DEPARTMENT || 'CSE', req.user._id, req.user.role);
    } catch (subjErr) {
      console.warn('Subject auto-registration note warning:', subjErr.message);
    }

    let finalUploadedFiles = uploadedFiles;

    // Check if uploaded files are photos (JPG, JPEG, PNG, WEBP)
    // Photos are automatically converted into ONE PDF
    // Normal documents (PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT) remain in their original formats!
    const isPhotos =
      uploadedFiles.length >= 1 &&
      uploadedFiles.every((f) => {
        const ext = path.extname(f.originalname).toLowerCase();
        return ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
      });

    if (isPhotos) {
      try {
        const combinedPdf = await convertImageFilesToPdf(
          uploadedFiles,
          subject,
          topic || title
        );
        finalUploadedFiles = [combinedPdf];
      } catch (convErr) {
        console.error('Server PDF conversion fallback error:', convErr);
      }
    }

    const effectiveDate = classDate || new Date().toISOString();
    const effectiveTopic = (topic && topic.trim()) || materialType || 'General Study Material';
    const effectiveSemester = semester || req.user.semester || 'Semester 5';

    const isFaculty =
      req.user.role === 'teacher' ||
      req.user.role === 'faculty' ||
      req.user.role === 'admin';

    // Student note is strictly locked to student's assigned section
    const noteSection = isFaculty
      ? (targetSection || 'All CSE Sections')
      : req.user.section;

    const noteTargetSection = isFaculty
      ? (targetSection || 'All CSE Sections')
      : req.user.section;

    const parsedChapterNumber = chapterNumber !== undefined && chapterNumber !== '' && !isNaN(parseInt(chapterNumber, 10))
      ? parseInt(chapterNumber, 10)
      : null;

    const filesData = finalUploadedFiles.map((f, idx) => ({
      fileUrl: `/uploads/notes/${f.filename}`,
      originalFileName: f.originalname,
      fileType: path.extname(f.originalname).replace('.', '').toUpperCase() || 'FILE',
      fileSize: f.size,
      sequenceNumber: idx + 1,
    }));

    const note = await Note.create({
      title: title.trim(),
      subject: subject.trim(),
      topic: effectiveTopic,
      description: description ? description.trim() : '',
      materialType: materialType.trim() || 'Other Study Materials',
      chapterNumber: parsedChapterNumber,
      chapterName: chapterName ? chapterName.trim() : '',
      fileUrl: filesData[0].fileUrl,
      originalFileName: filesData[0].originalFileName,
      fileType: filesData[0].fileType,
      fileSize: filesData.reduce((acc, f) => acc + f.fileSize, 0),
      files: filesData,
      uploader: req.user._id,
      uploaderName: req.user.name,
      uploaderRole: req.user.role,
      rollNumber: req.user.rollNumber || req.user.rollOrEmployeeId || '',
      department: DEPARTMENT,
      section: noteSection,
      targetSection: noteTargetSection,
      semester: effectiveSemester,
      classDate: new Date(effectiveDate),
      isTeacherMaterial: isFaculty,
      status: 'active',
    });

    // Notify appropriate audience
    try {
      if (isFaculty) {
        // Faculty upload: notify all students or targeted section students
        const studentQuery = {
          role: 'student',
          department: DEPARTMENT,
          _id: { $ne: req.user._id },
        };
        if (noteTargetSection !== 'All CSE Sections') {
          studentQuery.section = noteTargetSection;
        }

        const eligibleStudents = await User.find(studentQuery).select('_id');
        if (eligibleStudents.length > 0) {
          const notificationsData = eligibleStudents.map((st) => ({
            recipient: st._id,
            title: `New Faculty Material: ${subject}`,
            message: `${req.user.name} posted notes on "${topic}" (${title}) for ${noteTargetSection}.`,
            type: 'teacher_material',
            relatedId: note._id.toString(),
          }));
          await Notification.insertMany(notificationsData);
        }
      } else {
        // Student upload: notify ONLY classmates in the same section!
        if (req.user.section) {
          const eligibleClassmates = await User.find({
            role: 'student',
            section: req.user.section,
            _id: { $ne: req.user._id },
          }).select('_id');

          if (eligibleClassmates.length > 0) {
            const notificationsData = eligibleClassmates.map((st) => ({
              recipient: st._id,
              title: `New Note in ${req.user.section}: ${subject}`,
              message: `${req.user.name} shared notes on "${topic}" (${title}).`,
              type: 'note',
              relatedId: note._id.toString(),
            }));
            await Notification.insertMany(notificationsData);
          }
        }
      }
    } catch (notifErr) {
      console.error('Notification creation error:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Note uploaded successfully',
      data: note,
    });
  } catch (error) {
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
};

// @desc    Get all notes with section isolation, search, filters & pagination
// @route   GET /api/notes
// @access  Public / Private
const getNotes = async (req, res, next) => {
  try {
    const {
      search,
      subject,
      topic,
      department,
      section,
      semester,
      uploader,
      startDate,
      endDate,
      classDate,
      isTeacherMaterial,
      sort,
      page = 1,
      limit = 12,
    } = req.query;

    const andConditions = [{ status: 'active' }];

    // Section Isolation for students:
    // Students only see notes from their section + faculty materials for their section or all sections
    if (req.user && req.user.role === 'student' && req.user.section) {
      andConditions.push({
        $or: [
          {
            isTeacherMaterial: true,
            targetSection: { $in: [req.user.section, 'All CSE Sections'] },
          },
          {
            isTeacherMaterial: false,
            section: req.user.section,
          },
        ],
      });
    } else if (section && section !== 'All') {
      // For faculty/admin or explicit section filtering
      andConditions.push({
        $or: [
          { section: section },
          { targetSection: section },
          { targetSection: 'All CSE Sections' },
        ],
      });
    }

    // Text or regex search across title, subject, topic, description, uploaderName
    if (search && search.trim() !== '') {
      const s = search.trim();
      const regex = new RegExp(s, 'i');
      andConditions.push({
        $or: [
          { title: regex },
          { subject: regex },
          { topic: regex },
          { description: regex },
          { uploaderName: regex },
        ],
      });
    }

    if (subject && subject !== 'All') {
      andConditions.push({ subject: new RegExp(`^${subject}$`, 'i') });
    }

    if (topic && topic.trim() !== '') {
      andConditions.push({ topic: new RegExp(topic.trim(), 'i') });
    }

    if (semester && semester !== 'All') {
      andConditions.push({ semester });
    }

    if (uploader) {
      andConditions.push({ uploader });
    }

    if (isTeacherMaterial !== undefined && isTeacherMaterial !== '') {
      andConditions.push({ isTeacherMaterial: isTeacherMaterial === 'true' });
    }

    // Date filtering (by class date)
    if (classDate) {
      const target = new Date(classDate);
      const startOfDay = new Date(target.setHours(0, 0, 0, 0));
      const endOfDay = new Date(target.setHours(23, 59, 59, 999));
      andConditions.push({ classDate: { $gte: startOfDay, $lte: endOfDay } });
    } else if (startDate || endDate) {
      const dateCond = {};
      if (startDate) dateCond.$gte = new Date(startDate);
      if (endDate) dateCond.$lte = new Date(endDate);
      andConditions.push({ classDate: dateCond });
    }

    const query = andConditions.length > 1 ? { $and: andConditions } : andConditions[0];

    // Sorting
    let sortObj = { createdAt: -1 };
    if (sort === 'highest_rated') {
      sortObj = { averageRating: -1, totalReviews: -1 };
    } else if (sort === 'downloads') {
      sortObj = { downloadCount: -1 };
    } else if (sort === 'class_date_desc') {
      sortObj = { classDate: -1 };
    } else if (sort === 'class_date_asc') {
      sortObj = { classDate: 1 };
    } else if (sort === 'title_asc') {
      sortObj = { title: 1 };
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [notes, total] = await Promise.all([
      Note.find(query)
        .populate('uploader', 'name email role department section')
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum),
      Note.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: notes.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: notes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single note by ID
// @route   GET /api/notes/:id
// @access  Public / Private
const getNoteById = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id).populate(
      'uploader',
      'name email role department section'
    );

    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    // Verify section permission for student
    if (req.user && req.user.role === 'student' && req.user.section) {
      const allowed =
        (note.isTeacherMaterial &&
          (note.targetSection === 'All CSE Sections' ||
            note.targetSection === req.user.section)) ||
        (!note.isTeacherMaterial && note.section === req.user.section);

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `Access denied: This note belongs to ${note.section || note.targetSection}. You are registered in ${req.user.section}.`,
        });
      }
    }

    // Increment view count
    note.viewCount += 1;
    await note.save({ validateBeforeSave: false });

    res.json({
      success: true,
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Download note file
// @route   GET /api/notes/:id/download
// @access  Public / Private
const downloadNote = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id);

    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    // Strict section enforcement on downloads
    if (req.user && req.user.role === 'student' && req.user.section) {
      const allowed =
        (note.isTeacherMaterial &&
          (note.targetSection === 'All CSE Sections' ||
            note.targetSection === req.user.section)) ||
        (!note.isTeacherMaterial && note.section === req.user.section);

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `Access denied: You do not have permission to download notes belonging to ${note.section || note.targetSection}.`,
        });
      }
    }

    const filename = path.basename(note.fileUrl);
    const filePath = path.join(__dirname, '../uploads/notes', filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Physical file not found on server storage',
      });
    }

    // Increment download count
    note.downloadCount += 1;
    await note.save({ validateBeforeSave: false });

    res.download(filePath, note.originalFileName);
  } catch (error) {
    next(error);
  }
};

// @desc    Download a specific original file from note collection (Option 1)
// @route   GET /api/notes/:id/files/:fileIndex/download
// @access  Public / Private
const downloadNoteFile = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Class note collection not found' });
    }

    if (req.user && req.user.role === 'student' && req.user.section) {
      const allowed =
        (note.isTeacherMaterial &&
          (note.targetSection === 'All CSE Sections' ||
            note.targetSection === req.user.section)) ||
        (!note.isTeacherMaterial && note.section === req.user.section);

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `Access denied: You do not have permission to download notes belonging to ${note.section || note.targetSection}.`,
        });
      }
    }

    const idx = parseInt(req.params.fileIndex, 10);
    let targetFile = null;

    if (note.files && note.files.length > 0 && !isNaN(idx) && note.files[idx]) {
      targetFile = note.files[idx];
    } else {
      targetFile = {
        fileUrl: note.fileUrl,
        originalFileName: note.originalFileName,
      };
    }

    const filename = path.basename(targetFile.fileUrl);
    const filePath = path.join(__dirname, '../uploads/notes', filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Physical file not found on server storage',
      });
    }

    note.downloadCount += 1;
    await note.save({ validateBeforeSave: false });

    res.download(filePath, targetFile.originalFileName);
  } catch (error) {
    next(error);
  }
};

// @desc    Download multiple class notes images / documents as one combined PDF using pdf-lib (Option 2)
// @route   GET /api/notes/:id/download-pdf
// @access  Public / Private
const downloadCombinedPdf = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Class notes collection not found',
      });
    }

    // Section permission check for student
    if (req.user && req.user.role === 'student' && req.user.section) {
      const allowed =
        (note.isTeacherMaterial &&
          (note.targetSection === 'All CSE Sections' ||
            note.targetSection === req.user.section)) ||
        (!note.isTeacherMaterial && note.section === req.user.section);

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `Access denied: You do not have permission to download notes belonging to ${note.section || note.targetSection}. You are registered in ${req.user.section}.`,
        });
      }
    }

    // Retrieve all files in this collection
    let collectionFiles = [];
    if (note.files && note.files.length > 0) {
      collectionFiles = [...note.files];
    } else if (note.fileUrl) {
      collectionFiles = [
        {
          fileUrl: note.fileUrl,
          originalFileName: note.originalFileName,
          fileType: note.fileType,
          fileSize: note.fileSize,
          sequenceNumber: 1,
        },
      ];
    }

    if (collectionFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files found in this Class Notes collection.',
      });
    }

    // Sort files by stored sequence number
    collectionFiles.sort((a, b) => (a.sequenceNumber || 1) - (b.sequenceNumber || 1));

    // Create a new PDF document using pdf-lib
    const mergedPdf = await PDFDocument.create();
    let embeddedPagesCount = 0;
    const skippedFiles = [];

    // Helper: Add image centered on A4 page preserving aspect ratio without distortion
    const addScaledImageToPage = (image) => {
      const pageWidth = PageSizes.A4[0]; // 595.28 pt
      const pageHeight = PageSizes.A4[1]; // 841.89 pt
      const margin = 28; // 28pt padding
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      const imgWidth = image.width;
      const imgHeight = image.height;

      // Proportional scale factor
      const scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight, 1);
      const scaledWidth = imgWidth * scale;
      const scaledHeight = imgHeight * scale;

      // Center horizontally and vertically
      const x = (pageWidth - scaledWidth) / 2;
      const y = (pageHeight - scaledHeight) / 2;

      const page = mergedPdf.addPage([pageWidth, pageHeight]);
      page.drawImage(image, {
        x,
        y,
        width: scaledWidth,
        height: scaledHeight,
      });
    };

    for (const fileItem of collectionFiles) {
      const filename = path.basename(fileItem.fileUrl);
      const filePath = path.join(__dirname, '../uploads/notes', filename);

      if (!fs.existsSync(filePath)) {
        skippedFiles.push(`${fileItem.originalFileName} (File missing on storage)`);
        continue;
      }

      const fileBytes = fs.readFileSync(filePath);
      const ext = path.extname(fileItem.originalFileName || filename).toLowerCase();

      try {
        if (ext === '.jpg' || ext === '.jpeg') {
          const img = await mergedPdf.embedJpg(fileBytes);
          addScaledImageToPage(img);
          embeddedPagesCount++;
        } else if (ext === '.png') {
          const img = await mergedPdf.embedPng(fileBytes);
          addScaledImageToPage(img);
          embeddedPagesCount++;
        } else if (ext === '.pdf') {
          const donorPdf = await PDFDocument.load(fileBytes);
          const pageIndices = donorPdf.getPageIndices();
          const copiedPages = await mergedPdf.copyPages(donorPdf, pageIndices);
          copiedPages.forEach((p) => mergedPdf.addPage(p));
          embeddedPagesCount += copiedPages.length;
        } else {
          // Unsupported image or non-PDF document
          skippedFiles.push(`${fileItem.originalFileName} (${ext.toUpperCase() || 'document'} format not supported for PDF combining)`);
        }
      } catch (err) {
        console.error(`Error processing file ${fileItem.originalFileName} for PDF:`, err.message);
        skippedFiles.push(`${fileItem.originalFileName} (${err.message})`);
      }
    }

    if (embeddedPagesCount === 0) {
      return res.status(400).json({
        success: false,
        message: 'Could not generate PDF: No valid images (JPG/PNG) or PDF documents found in this collection.',
        skippedFiles,
      });
    }

    // Meaningful filename: ${Subject}_${classDate}.pdf
    // e.g. Computer_Networks_02-11-2026.pdf
    const cleanSubject = (note.subject || 'Class_Notes').replace(/[^a-zA-Z0-9_-]/g, '_');
    const dateObj = new Date(note.classDate || note.createdAt || Date.now());
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    const dateStr = `${day}-${month}-${year}`;
    const outputFilename = `${cleanSubject}_${dateStr}.pdf`;

    const pdfBytes = await mergedPdf.save();

    // Increment download count
    note.downloadCount += 1;
    await note.save({ validateBeforeSave: false });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${outputFilename}"`);
    res.setHeader('Content-Length', pdfBytes.length);
    if (skippedFiles.length > 0) {
      res.setHeader('X-Skipped-Files', encodeURIComponent(skippedFiles.join('; ')));
    }

    return res.end(Buffer.from(pdfBytes));
  } catch (error) {
    console.error('PDF generation error:', error);
    next(error);
  }
};

// @desc    Update note
// @route   PUT /api/notes/:id
// @access  Private (Owner or Admin)
const updateNote = async (req, res, next) => {
  try {
    let note = await Note.findById(req.params.id);

    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    if (
      note.uploader.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to edit this note',
      });
    }

    const { title, subject, topic, description, semester, classDate, targetSection } =
      req.body;

    if (title) note.title = title.trim();
    if (subject) note.subject = subject.trim();
    if (topic) note.topic = topic.trim();
    if (description !== undefined) note.description = description;
    if (semester) note.semester = semester;
    if (classDate) note.classDate = new Date(classDate);

    if (req.user.role === 'teacher' || req.user.role === 'faculty' || req.user.role === 'admin') {
      if (targetSection) {
        note.targetSection = targetSection;
        note.section = targetSection;
      }
    }

    await note.save();

    res.json({
      success: true,
      message: 'Note updated successfully',
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete note (Admin or Owner, with error reason tracking & uploader alert)
// @route   DELETE /api/notes/:id
// @access  Private (Owner or Admin)
const deleteNote = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id);

    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    if (
      note.uploader.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this note',
      });
    }

    const { reason, sendNotification = true } = req.body || {};

    // Remove file from disk
    const filename = path.basename(note.fileUrl);
    const filePath = path.join(__dirname, '../uploads/notes', filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Error removing file:', err);
      }
    }

    // Clean up reviews & reports associated with this note
    await Promise.all([
      Note.findByIdAndDelete(note._id),
      Review.deleteMany({ note: note._id }),
      Report.deleteMany({ note: note._id }),
    ]);

    // If an administrator deleted the note and it wasn't their own note, send an alert notification to the uploader
    if (
      req.user.role === 'admin' &&
      note.uploader &&
      note.uploader.toString() !== req.user._id.toString() &&
      sendNotification !== false
    ) {
      try {
        const errorReasonText = reason && reason.trim()
          ? reason.trim()
          : 'Contains errors or inaccurate academic content';
        await Notification.create({
          recipient: note.uploader,
          title: `PDF Note Removed: "${note.title}"`,
          message: `Your uploaded PDF resource "${note.title}" was removed by an Administrator because errors were detected. Reason: ${errorReasonText}`,
          type: 'report',
          relatedId: '',
        });
      } catch (notifErr) {
        console.error('Error notifying uploader about note deletion:', notifErr.message);
      }
    }

    res.json({
      success: true,
      message: 'PDF note and associated records removed successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get organized hierarchical tree of notes & syllabus directory
// @route   GET /api/notes/categories/hierarchy
// @access  Public / Private
const getCategoriesHierarchy = async (req, res, next) => {
  try {
    const filter = { status: 'active' };

    if (req.user && req.user.role === 'student' && req.user.section) {
      filter.$or = [
        {
          isTeacherMaterial: true,
          targetSection: { $in: [req.user.section, 'All CSE Sections'] },
        },
        {
          isTeacherMaterial: false,
          section: req.user.section,
        },
      ];
    }

    const [notes, syllabuses, dbSubjects] = await Promise.all([
      Note.find(filter)
        .select(
          'title subject topic description materialType chapterNumber chapterName department section targetSection semester classDate isTeacherMaterial averageRating originalFileName fileUrl fileSize fileType files uploader uploaderName rollNumber requestId createdAt'
        )
        .sort({ subject: 1, classDate: -1, createdAt: -1 })
        .lean(),
      Syllabus.find({ department: 'CSE', status: 'active' })
        .populate('uploadedBy', 'name email section rollNumber')
        .sort({ subject: 1 })
        .lean(),
      Subject.find({ department: 'CSE', isActive: true })
        .sort({ subjectName: 1 })
        .lean(),
    ]);

    // Gather all subjects dynamically from MongoDB Subject collection, notes, and syllabuses
    // Map normalized (lowercase) to canonical display name (preferring dbSubjects)
    const normalizedToCanonical = new Map();

    dbSubjects.forEach((s) => {
      if (s.subjectName && s.subjectName.trim()) {
        const clean = s.subjectName.trim().replace(/\s+/g, ' ');
        const norm = clean.toLowerCase();
        if (!normalizedToCanonical.has(norm)) {
          normalizedToCanonical.set(norm, clean);
        }
      }
    });

    notes.forEach((n) => {
      if (n.subject && n.subject.trim()) {
        const clean = n.subject.trim().replace(/\s+/g, ' ');
        const norm = clean.toLowerCase();
        if (!normalizedToCanonical.has(norm)) {
          normalizedToCanonical.set(norm, clean);
        }
      }
    });

    syllabuses.forEach((s) => {
      if (s.subject && s.subject.trim()) {
        const clean = s.subject.trim().replace(/\s+/g, ' ');
        const norm = clean.toLowerCase();
        if (!normalizedToCanonical.has(norm)) {
          normalizedToCanonical.set(norm, clean);
        }
      }
    });

    const allSubjects = Array.from(normalizedToCanonical.values()).sort((a, b) =>
      a.localeCompare(b)
    );

    // Map syllabuses by canonical subject name
    const syllabusMap = {};
    syllabuses.forEach((s) => {
      const rawSubj = (s.subject || '').trim();
      const subj = normalizedToCanonical.get(rawSubj.toLowerCase()) || rawSubj;
      syllabusMap[subj] = s;
    });

    // Helper to format date as DD-MM-YYYY
    const formatDateKey = (d) => {
      if (!d) return 'Undated';
      const dateObj = new Date(d);
      if (isNaN(dateObj.getTime())) return 'Undated';
      const day = String(dateObj.getDate()).padStart(2, '0');
      const month = String(dateObj.getMonth() + 1).padStart(2, '0');
      const year = dateObj.getFullYear();
      return `${day}-${month}-${year}`;
    };

    // Build structured study materials hierarchy:
    // Under each subject: only Class Notes (grouped by date) and Other Study Materials
    const studyMaterials = {};
    const legacyHierarchy = { CSE: {} };

    allSubjects.forEach((subj) => {
      studyMaterials[subj] = {
        classNotes: {},
        otherMaterials: [],
        other: [],
        allNotes: [],
        totalClassNotes: 0,
        totalOtherMaterials: 0,
        totalFiles: 0,
      };
      legacyHierarchy.CSE[subj] = [];
    });

    notes.forEach((n) => {
      const rawSubj = (n.subject || 'Uncategorized').trim();
      const subj = normalizedToCanonical.get(rawSubj.toLowerCase()) || rawSubj;
      if (!studyMaterials[subj]) {
        studyMaterials[subj] = {
          classNotes: {},
          otherMaterials: [],
          other: [],
          allNotes: [],
          totalClassNotes: 0,
          totalOtherMaterials: 0,
          totalFiles: 0,
        };
      }
      if (!legacyHierarchy.CSE[subj]) {
        legacyHierarchy.CSE[subj] = [];
      }

      studyMaterials[subj].allNotes.push(n);
      studyMaterials[subj].totalFiles += 1;
      legacyHierarchy.CSE[subj].push(n);

      // Class Notes are specifically responses to class note requests or marked as Class Notes
      const isClassNote = (n.requestId != null) || (n.materialType === 'Class Notes' && n.classDate);

      if (isClassNote) {
        const dateKey = formatDateKey(n.classDate);
        if (!studyMaterials[subj].classNotes[dateKey]) {
          studyMaterials[subj].classNotes[dateKey] = [];
        }
        studyMaterials[subj].classNotes[dateKey].push(n);
        studyMaterials[subj].totalClassNotes += 1;
      } else {
        studyMaterials[subj].otherMaterials.push(n);
        studyMaterials[subj].other.push(n);
        studyMaterials[subj].totalOtherMaterials += 1;
      }
    });

    res.json({
      success: true,
      data: {
        ...legacyHierarchy,
        department: 'CSE',
        studyMaterials,
        syllabuses: syllabusMap,
        allSubjects,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createNote,
  getNotes,
  getNoteById,
  downloadNote,
  downloadNoteFile,
  downloadCombinedPdf,
  updateNote,
  deleteNote,
  getCategoriesHierarchy,
};
