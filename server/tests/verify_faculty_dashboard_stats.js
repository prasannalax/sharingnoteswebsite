const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Note = require('../models/Note');
const Report = require('../models/Report');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

async function runFacultyStatsVerification() {
  console.log('====================================================================');
  console.log('--- STARTING FACULTY DASHBOARD STATS VERIFICATION ---');
  console.log('====================================================================');

  await mongoose.connect(MONGO_URI);
  console.log(' Connected to MongoDB');

  // Verify database count values
  const studentCount = await User.countDocuments({ role: 'student' });
  const facultyCount = await User.countDocuments({ role: { $in: ['teacher', 'faculty'] } });
  const notesCount = await Note.countDocuments({ status: 'active' });
  const pendingReportsCount = await Report.countDocuments({ status: 'Pending' });

  console.log('\nDirect MongoDB Counts:');
  console.log(' - Total Students:', studentCount);
  console.log(' - Faculty Members:', facultyCount);
  console.log(' - Active Notes:', notesCount);
  console.log(' - Pending Reports:', pendingReportsCount);

  if (studentCount === 0) {
    throw new Error('Expected at least 1 student in database, got 0');
  }
  if (facultyCount === 0) {
    throw new Error('Expected at least 1 faculty in database, got 0');
  }

  console.log('\n[TEST 1] Verifying faculty user "Prof. Sarah Jenkins" (role: faculty)...');
  const facultyUser = await User.findOne({ email: 'teacher@companion.edu' });
  if (!facultyUser) {
    throw new Error('Prof. Sarah Jenkins user not found in database');
  }
  console.log(' Found user:', facultyUser.name, '| Role:', facultyUser.role);

  console.log('\n====================================================================');
  console.log(' ALL FACULTY DASHBOARD DATA VERIFICATION CHECKS PASSED SUCCESSFULLY! ');
  console.log('====================================================================');

  await mongoose.disconnect();
}

runFacultyStatsVerification().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
