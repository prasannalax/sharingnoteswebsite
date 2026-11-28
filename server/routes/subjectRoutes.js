const express = require('express');
const router = express.Router();
const {
  getSubjects,
  createSubject,
} = require('../controllers/subjectController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');

router.route('/')
  .get(optionalAuth, getSubjects)
  .post(protect, createSubject);

module.exports = router;
