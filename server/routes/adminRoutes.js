const express = require('express');
const router = express.Router();
const {
  getPlatformStats,
  getUsers,
  updateUser,
  deleteUser,
  getAdminNotes,
} = require('../controllers/adminController');
const { protect, authorizeRole } = require('../middleware/authMiddleware');

router.use(protect);

// Platform stats accessible by admin, faculty, and teachers
router.get('/stats', authorizeRole('admin', 'faculty', 'teacher'), getPlatformStats);

// User directory list accessible by admin, faculty, and teachers
router.get('/users', authorizeRole('admin', 'faculty', 'teacher'), getUsers);

// Moderation notes inspection accessible by admin, faculty, and teachers
router.get('/notes', authorizeRole('admin', 'faculty', 'teacher'), getAdminNotes);

// User mutations restricted to admin only
router.put('/users/:id', authorizeRole('admin'), updateUser);
router.delete('/users/:id', authorizeRole('admin'), deleteUser);

module.exports = router;
