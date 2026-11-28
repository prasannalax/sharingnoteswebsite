const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const connectDB = require('../config/db');
const { errorHandler } = require('../middleware/errorMiddleware');

const authRoutes = require('../routes/authRoutes');
const noteRoutes = require('../routes/noteRoutes');
const reportRoutes = require('../routes/reportRoutes');
const adminRoutes = require('../routes/adminRoutes');
const notificationRoutes = require('../routes/notificationRoutes');

const User = require('../models/User');
const Note = require('../models/Note');
const Report = require('../models/Report');
const Notification = require('../models/Notification');

const runTests = async () => {
  console.log('======================================================');
  console.log('🧪 TESTING ADMIN ACCESS TO DELETE PDF WITH ERRORS');
  console.log('======================================================\n');

  await connectDB();

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

  app.use('/api/auth', authRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use(errorHandler);

  let passed = 0;
  let failed = 0;

  const testPass = (title) => {
    console.log(`✅ [PASS] ${title}`);
    passed++;
  };

  const testFail = (title, err) => {
    console.error(`❌ [FAIL] ${title}:`, err);
    failed++;
  };

  const server = app.listen(0);
  const testPort = server.address().port;
  const baseUrl = `http://localhost:${testPort}/api`;

  try {
    // 1. Authenticate Admin and Students
    const adminLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@companion.edu', password: 'Password123!' }),
    });
    const adminData = await adminLoginRes.json();
    const adminToken = adminData.token;
    if (adminToken && adminData.user.role === 'admin') {
      testPass('Admin successfully authenticated with admin role');
    } else {
      testFail('Admin login failed', adminData);
    }

    const studentLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '324103210127', password: 'Password123!' }),
    });
    const studentData = await studentLoginRes.json();
    const studentToken = studentData.token;
    const studentId = studentData.user.id;
    if (studentToken) {
      testPass('Student 1 (Alex - CSE 3) authenticated successfully');
    } else {
      testFail('Student login failed', studentData);
    }

    const student2LoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '324103210001', password: 'Password123!' }),
    });
    const student2Data = await student2LoginRes.json();
    const student2Token = student2Data.token;

    // 2. Create a test PDF note on disk & in MongoDB
    const testPdfFileName = `test_error_doc_${Date.now()}.pdf`;
    const uploadsNotesDir = path.join(__dirname, '../uploads/notes');
    if (!fs.existsSync(uploadsNotesDir)) {
      fs.mkdirSync(uploadsNotesDir, { recursive: true });
    }
    const testPdfFilePath = path.join(uploadsNotesDir, testPdfFileName);
    fs.writeFileSync(testPdfFilePath, '%PDF-1.4 sample erroneous pdf content for testing');

    const testNote = await Note.create({
      title: 'Erroneous Neural Networks PDF Handout',
      subject: 'Artificial Intelligence',
      topic: 'Backpropagation Derivation',
      description: 'Contains flawed formulas in equation 4.2',
      uploader: studentId,
      uploaderName: 'Alex Rivera',
      uploaderRole: 'student',
      department: 'CSE',
      section: 'CSE 3',
      semester: 'Semester 5',
      fileUrl: `/uploads/notes/${testPdfFileName}`,
      originalFileName: 'backprop_errors.pdf',
      fileType: 'pdf',
      fileSize: 1024,
      status: 'active',
      classDate: new Date(),
    });

    if (testNote && fs.existsSync(testPdfFilePath)) {
      testPass('Test PDF note created in database and physical file written to disk');
    } else {
      testFail('Failed to create test note');
    }

    // 3. Verify Admin can list notes with error report metadata via GET /api/admin/notes
    const adminNotesRes = await fetch(`${baseUrl}/admin/notes?search=Erroneous`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminNotesData = await adminNotesRes.json();
    if (adminNotesData.success && adminNotesData.data.some((n) => n._id.toString() === testNote._id.toString())) {
      testPass('Admin can search and retrieve notes with moderation metadata via /api/admin/notes');
    } else {
      testFail('Admin notes query failed', adminNotesData);
    }

    // 4. Verify Non-admin student cannot access /api/admin/notes
    const studentAdminAccessRes = await fetch(`${baseUrl}/admin/notes`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    if (studentAdminAccessRes.status === 403) {
      testPass('Student access to /api/admin/notes is strictly blocked (HTTP 403)');
    } else {
      testFail('Student was not blocked from admin notes endpoint', studentAdminAccessRes.status);
    }

    // 5. Verify Student 2 cannot delete Alex\'s note (authorization check)
    const unauthorizedDeleteRes = await fetch(`${baseUrl}/notes/${testNote._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${student2Token}` },
    });
    if (unauthorizedDeleteRes.status === 403) {
      testPass('Non-owner student cannot delete another student note (HTTP 403 Forbidden)');
    } else {
      testFail('Unauthorized delete did not return 403', unauthorizedDeleteRes.status);
    }

    // 6. Admin deletes the PDF note citing errors
    const errorReason = 'Page 3 backpropagation formula has inverted gradients';
    const adminDeleteRes = await fetch(`${baseUrl}/notes/${testNote._id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        reason: errorReason,
        sendNotification: true,
      }),
    });
    const adminDeleteData = await adminDeleteRes.json();
    if (adminDeleteRes.status === 200 && adminDeleteData.success) {
      testPass('Admin successfully deleted erroneous PDF note via DELETE /api/notes/:id');
    } else {
      testFail('Admin delete failed', adminDeleteData);
    }

    // 7. Verify note is deleted from database
    const checkDeletedDb = await Note.findById(testNote._id);
    if (!checkDeletedDb) {
      testPass('Note record successfully removed from MongoDB collection');
    } else {
      testFail('Note still found in database after deletion');
    }

    // 8. Verify physical PDF file is purged from server disk
    const fileExistsOnDisk = fs.existsSync(testPdfFilePath);
    if (!fileExistsOnDisk) {
      testPass('Physical PDF file successfully unlinked and purged from disk');
    } else {
      testFail('Physical file still exists on disk after deletion');
      // clean up if fail
      try { fs.unlinkSync(testPdfFilePath); } catch (e) {}
    }

    // 9. Verify student uploader received an alert notification explaining the deletion reason
    const uploaderNotifications = await Notification.find({ recipient: studentId }).sort({ createdAt: -1 });
    const errorNotification = uploaderNotifications.find(
      (n) => n.title.includes('PDF Note Removed') && n.message.includes(errorReason)
    );
    if (errorNotification) {
      testPass(`Uploader received deletion notification: "${errorNotification.message}"`);
    } else {
      testFail('No notification found for uploader with the error reason');
    }

    // 10. Test Delete via Report Resolution:
    // Create another note, file a report with reason "Incorrect", and have admin delete it via report update
    const testPdf2FileName = `test_error_doc2_${Date.now()}.pdf`;
    const testPdf2FilePath = path.join(uploadsNotesDir, testPdf2FileName);
    fs.writeFileSync(testPdf2FilePath, '%PDF-1.4 sample error pdf 2');

    const testNote2 = await Note.create({
      title: 'Database Normalization Errors PDF',
      subject: 'Data Mining',
      topic: 'BCNF vs 3NF',
      description: 'Contains wrong functional dependencies',
      uploader: studentId,
      uploaderName: 'Alex Rivera',
      uploaderRole: 'student',
      department: 'CSE',
      section: 'CSE 3',
      semester: 'Semester 5',
      fileUrl: `/uploads/notes/${testPdf2FileName}`,
      originalFileName: 'bcnf_errors.pdf',
      fileType: 'pdf',
      fileSize: 2048,
      status: 'active',
      classDate: new Date(),
    });

    const reportRes = await fetch(`${baseUrl}/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        noteId: testNote2._id,
        reason: 'Incorrect',
        description: 'Transitive dependency definition is incorrect in section 2.1',
      }),
    });
    const reportData = await reportRes.json();
    const reportId = reportData.data?._id;

    if (reportId) {
      testPass('Report with reason "Incorrect" (Errors) filed by student');
    } else {
      testFail('Failed to file report', reportData);
    }

    // Admin resolves report and deletes the note
    const resolveRes = await fetch(`${baseUrl}/reports/${reportId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        status: 'Resolved',
        adminNotes: 'Confirmed errors in functional dependency derivation',
        deleteNote: true,
      }),
    });
    const resolveData = await resolveRes.json();
    if (resolveData.success) {
      testPass('Admin resolved report and deleted note in report workflow');
    } else {
      testFail('Failed to resolve report with deleteNote', resolveData);
    }

    const checkNote2Db = await Note.findById(testNote2._id);
    const file2Exists = fs.existsSync(testPdf2FilePath);
    if (!checkNote2Db && !file2Exists) {
      testPass('Note 2 and its physical file were completely removed upon report resolution');
    } else {
      testFail('Note 2 or its file still exists');
    }

  } catch (err) {
    console.error('Unexpected error during test execution:', err);
    failed++;
  } finally {
    server.close();
    await mongoose.connection.close();
    console.log('\n======================================================');
    console.log(`Summary: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================');
    process.exit(failed > 0 ? 1 : 0);
  }
};

runTests();
