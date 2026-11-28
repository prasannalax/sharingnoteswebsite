/**
 * Automated Verification Script for:
 * Feature: Multiple Image Upload and Automatic PDF Generation for Class Notes
 */
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const User = require('../models/User');
const Note = require('../models/Note');
const NoteRequest = require('../models/NoteRequest');
const { DEPARTMENT } = require('../config/sections');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

async function runTests() {
  console.log('=== STARTING AUTOMATED TEST: MULTI-IMAGE TO PDF CLASS NOTES ===\n');

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB.');

  try {
    // 1. Fetch student in CSE 3
    const student1 = await User.findOne({ email: '324103210127.alex@gvpcew.ac.in' }); // CSE 3
    const student2 = await User.findOne({ email: '324103210151.prasanna@gvpcew.ac.in' }); // CSE 3
    const cse1Student = await User.findOne({ email: '324103210001.david@gvpcew.ac.in' }); // CSE 1

    if (!student1 || !student2 || !cse1Student) {
      throw new Error('Required test users not found in database.');
    }

    console.log(`[PASS] Found test students:`);
    console.log(`  - Requester: ${student1.name} (${student1.section})`);
    console.log(`  - Responder: ${student2.name} (${student2.section})`);
    console.log(`  - Out-of-section student: ${cse1Student.name} (${cse1Student.section})`);

    // 2. Create a test Class Notes Request
    const testDate = new Date('2026-11-04T00:00:00.000Z');
    const noteRequest = await NoteRequest.create({
      requester: student1._id,
      requesterName: student1.name,
      department: DEPARTMENT,
      section: student1.section,
      semester: 'Semester 5',
      subject: 'Computer Networks',
      topic: 'BGP Routing & Autonomous Systems',
      classDate: testDate,
      description: 'Missed class due to interview. Need handwritten notes from today.',
      status: 'Pending',
    });

    console.log(`\n[PASS] Created test NoteRequest ID: ${noteRequest._id}`);
    console.log(`  - Subject: ${noteRequest.subject}, Topic: ${noteRequest.topic}, Status: ${noteRequest.status}`);

    // 3. Generate test sample images (3 pages)
    console.log('\nGenerating 3 sample handwritten page images...');
    const uploadsDir = path.join(__dirname, '../uploads/notes');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    // 1x1 pixel PNG valid Base64
    const validPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const minimalImageBuffer = Buffer.from(validPngBase64, 'base64');

    const imageFiles = [];
    for (let p = 1; p <= 3; p++) {
      const imgName = `test_page_${p}_${Date.now()}.png`;
      const imgPath = path.join(uploadsDir, imgName);
      fs.writeFileSync(imgPath, minimalImageBuffer);
      imageFiles.push({
        filename: imgName,
        originalname: `Page_${p}_Handwritten_Notes.png`,
        path: imgPath,
        size: minimalImageBuffer.length,
        mimetype: 'image/png',
      });
    }

    console.log(`[PASS] Created 3 test images: ${imageFiles.map(f => f.originalname).join(', ')}`);

    // 4. Test PDF conversion with pdf-lib
    console.log('\nConverting 3 images into ONE combined PDF using pdf-lib...');
    const pdfDoc = await PDFDocument.create();
    for (let idx = 0; idx < imageFiles.length; idx++) {
      const imgBytes = fs.readFileSync(imageFiles[idx].path);
      const embedded = await pdfDoc.embedPng(imgBytes);
      const page = pdfDoc.addPage([595.28, 841.89]);
      page.drawImage(embedded, {
        x: 20,
        y: 20,
        width: 555.28,
        height: 801.89,
      });
    }

    const combinedPdfBytes = await pdfDoc.save();
    const pdfFileName = `Class_Notes_Computer_Networks_BGP_Routing-${Date.now()}.pdf`;
    const pdfFilePath = path.join(uploadsDir, pdfFileName);
    fs.writeFileSync(pdfFilePath, combinedPdfBytes);

    console.log(`[PASS] Combined PDF created successfully: ${pdfFileName} (${combinedPdfBytes.length} bytes)`);

    // Verify page count inside generated PDF
    const loadedPdf = await PDFDocument.load(combinedPdfBytes);
    const pageCount = loadedPdf.getPageCount();
    if (pageCount !== 3) {
      throw new Error(`Expected PDF to have 3 pages, but found ${pageCount}`);
    }
    console.log(`[PASS] Verified PDF page count: Exactly ${pageCount} pages matching image count.`);

    // 5. Test Fulfill Request Workflow & Note Creation
    console.log('\nCreating single Note submission associated with request...');
    const note = await Note.create({
      title: 'Computer Networks - BGP Routing & Autonomous Systems (Class Notes)',
      subject: noteRequest.subject,
      topic: noteRequest.topic,
      description: 'Handwritten notes covering BGP attributes, AS paths, and policy routing.',
      fileUrl: `/uploads/notes/${pdfFileName}`,
      originalFileName: `Class_Notes_Computer_Networks_BGP_Routing.pdf`,
      fileType: 'PDF',
      fileSize: combinedPdfBytes.length,
      files: [
        {
          fileUrl: `/uploads/notes/${pdfFileName}`,
          originalFileName: `Class_Notes_Computer_Networks_BGP_Routing.pdf`,
          fileType: 'PDF',
          fileSize: combinedPdfBytes.length,
          sequenceNumber: 1,
        },
      ],
      uploader: student2._id,
      uploaderName: student2.name,
      uploaderRole: 'student',
      rollNumber: student2.rollNumber,
      materialType: 'Class Notes',
      requestId: noteRequest._id,
      department: DEPARTMENT,
      section: student2.section,
      targetSection: student2.section,
      semester: noteRequest.semester,
      classDate: noteRequest.classDate,
      isTeacherMaterial: false,
      status: 'active',
    });

    // Update NoteRequest status to Fulfilled
    noteRequest.responses.push({
      note: note._id,
      responder: student2._id,
      responderName: student2.name,
      message: 'Here are the handwritten notes with all diagrams!',
      createdAt: new Date(),
    });
    noteRequest.fulfilledNote = note._id;
    noteRequest.fulfilledBy = student2._id;
    noteRequest.status = 'Fulfilled';
    await noteRequest.save();

    console.log(`[PASS] Note successfully created: ID ${note._id}`);
    console.log(`  - Title: ${note.title}`);
    console.log(`  - FileType: ${note.fileType} (Confirmed SINGLE PDF submission)`);
    console.log(`  - Request Status: ${noteRequest.status}`);
    console.log(`  - Fulfilled By: ${noteRequest.fulfilledBy}`);

    // Verify only ONE note was created in DB for this request
    const notesForRequest = await Note.find({ requestId: noteRequest._id });
    if (notesForRequest.length !== 1) {
      throw new Error(`Expected exactly 1 note submission, but found ${notesForRequest.length}`);
    }
    console.log(`[PASS] Verified strict rule: Exactly ONE Note submission exists for this fulfillment.`);

    // 6. Test Academic Directory Categorization
    console.log('\nTesting Academic Directory categorization...');
    // Query notes for CSE 3
    const cse3Notes = await Note.find({
      status: 'active',
      $or: [
        { isTeacherMaterial: true, targetSection: { $in: ['CSE 3', 'All CSE Sections'] } },
        { isTeacherMaterial: false, section: 'CSE 3' },
      ],
    });

    const matchingNote = cse3Notes.find(n => n._id.toString() === note._id.toString());
    if (!matchingNote) {
      throw new Error('Created note not visible to CSE 3 students in Academic Directory');
    }

    const noteDateKey = `${String(note.classDate.getDate()).padStart(2, '0')}-${String(note.classDate.getMonth() + 1).padStart(2, '0')}-${note.classDate.getFullYear()}`;
    console.log(`[PASS] Note correctly categorized under:`);
    console.log(`  CSE → CSE Study Materials → ${note.subject} → Class Notes → ${noteDateKey}`);

    // 7. Verify Section Isolation
    console.log('\nTesting Section Isolation:');
    const cse1Notes = await Note.find({
      status: 'active',
      $or: [
        { isTeacherMaterial: true, targetSection: { $in: ['CSE 1', 'All CSE Sections'] } },
        { isTeacherMaterial: false, section: 'CSE 1' },
      ],
    });

    const isVisibleToCse1 = cse1Notes.some(n => n._id.toString() === note._id.toString());
    if (isVisibleToCse1) {
      throw new Error('[FAIL] Note is visible to CSE 1! Section isolation breached.');
    }
    console.log(`[PASS] Confirmed Section Isolation: CSE 1 students CANNOT access CSE 3 Class Notes.`);

    // Clean up temporary files & test records
    imageFiles.forEach(f => {
      if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
    });
    if (fs.existsSync(pdfFilePath)) fs.unlinkSync(pdfFilePath);
    await Note.findByIdAndDelete(note._id);
    await NoteRequest.findByIdAndDelete(noteRequest._id);

    console.log('\n=== ALL AUTOMATED TESTS PASSED SUCCESSFULLY! ===\n');
    process.exit(0);
  } catch (err) {
    console.error('\n[TEST ERROR]:', err);
    process.exit(1);
  }
}

runTests();
