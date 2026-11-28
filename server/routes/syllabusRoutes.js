const express = require('express');
const router = express.Router();
const {
  createSyllabus,
  getSyllabuses,
  getSyllabusBySubject,
  downloadSyllabus,
  deleteSyllabus,
} = require('../controllers/syllabusController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router
  .route('/')
  .get(optionalAuth, getSyllabuses)
  .post(protect, upload.single('file'), createSyllabus);

router.get('/subject/:subject', optionalAuth, getSyllabusBySubject);

router.get('/:id/download', optionalAuth, downloadSyllabus);

router.delete('/:id', protect, deleteSyllabus);

module.exports = router;
