const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure destination directories exist
const notesDir = path.join(__dirname, '../uploads/notes');
const assignmentsDir = path.join(__dirname, '../uploads/assignments');
const syllabusDir = path.join(__dirname, '../uploads/syllabus');

[notesDir, assignmentsDir, syllabusDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Storage engine
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (req.baseUrl.includes('assignments')) {
      cb(null, assignmentsDir);
    } else if (req.baseUrl.includes('syllabus')) {
      cb(null, syllabusDir);
    } else {
      cb(null, notesDir);
    }
  },
  filename: (req, file, cb) => {
    // Sanitize filename and append unique timestamp
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(cleanName);
    const base = path.basename(cleanName, ext);
    cb(null, `${base}-${uniqueSuffix}${ext}`);
  },
});

// File filter for all supported academic formats:
// Images (JPG, JPEG, PNG, WEBP), Documents (PDF, DOC, DOCX), Presentations (PPT, PPTX), Spreadsheets (XLS, XLSX, CSV), Text (TXT)
const fileFilter = (req, file, cb) => {
  const allowedExtensions = /pdf|ppt|pptx|doc|docx|xls|xlsx|txt|png|jpg|jpeg|webp|csv/;
  const extname = allowedExtensions.test(
    path.extname(file.originalname).toLowerCase()
  );
  const mimetype =
    allowedExtensions.test(file.mimetype) ||
    file.mimetype.includes('pdf') ||
    file.mimetype.includes('presentation') ||
    file.mimetype.includes('powerpoint') ||
    file.mimetype.includes('word') ||
    file.mimetype.includes('document') ||
    file.mimetype.includes('sheet') ||
    file.mimetype.includes('excel') ||
    file.mimetype.includes('spreadsheet') ||
    file.mimetype.includes('csv') ||
    file.mimetype.includes('image/') ||
    file.mimetype.includes('text/plain');

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(
      new Error(
        'Unsupported file format. Please upload PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, or Image files.'
      )
    );
  }
};

// 30MB file size limit per file
const upload = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter,
});

// Flexible upload middleware accepting single file ('file') or multiple files ('files', 'files[]')
const uploadFlexible = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 50 },
  { name: 'files[]', maxCount: 50 },
]);

upload.flexible = uploadFlexible;

const getUploadedFiles = (req) => {
  const result = [];
  if (req.files) {
    if (Array.isArray(req.files)) {
      result.push(...req.files);
    } else {
      if (req.files['file']) result.push(...req.files['file']);
      if (req.files['files']) result.push(...req.files['files']);
      if (req.files['files[]']) result.push(...req.files['files[]']);
    }
  } else if (req.file) {
    result.push(req.file);
  }
  return result;
};

upload.getUploadedFiles = getUploadedFiles;

module.exports = upload;
