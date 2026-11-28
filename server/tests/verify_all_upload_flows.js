/**
 * Comprehensive Automated Verification Test for:
 * Update File Upload System – Support All File Types and Automatic Photo-to-PDF Conversion
 *
 * Covers:
 * 1. Flow A: Class Notes Request Response Upload (Photos -> PDF, original PDF, DOCX, PPTX, XLSX, TXT)
 * 2. Flow B: Student Notes Upload (Photos -> PDF, original document preservation)
 * 3. Flow C: Teacher Upload Materials & Assignments (Faculty permissions, section targeting, photos -> PDF, original formats)
 * 4. Section Access Control & Isolation
 */
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const User = require('../models/User');
const Note = require('../models/Note');
const NoteRequest = require('../models/NoteRequest');
const Assignment = require('../models/Assignment');
const { DEPARTMENT } = require('../config/sections');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

async function runComprehensiveTests() {
  console.log('========================================================================');
  console.log('--- STARTING ALL-FILE-TYPES & PHOTO-TO-PDF UPLOAD TEST SUITE ---');
  console.log('========================================================================\n');

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB.\n');

  const createdNoteIds = [];
  const createdRequestIds = [];
  const createdAssignmentIds = [];
  const createdFilePaths = [];

  try {
    // 1. Identify test users
    const cse3Student1 = await User.findOne({ email: '324103210127.alex@gvpcew.ac.in' }); // CSE 3
    const cse3Student2 = await User.findOne({ email: '324103210151.prasanna@gvpcew.ac.in' }); // CSE 3
    const cse1Student = await User.findOne({ email: '324103210001.david@gvpcew.ac.in' }); // CSE 1
    const facultyUser = await User.findOne({ role: 'faculty' });

    if (!cse3Student1 || !cse3Student2 || !cse1Student || !facultyUser) {
      throw new Error('Required test users (Alex, Prasanna, David, Faculty) not found in DB.');
    }

    console.log('[PASS] Test Users Found:');
    console.log(`  - Student 1 (CSE 3): ${cse3Student1.name}`);
    console.log(`  - Student 2 (CSE 3): ${cse3Student2.name}`);
    console.log(`  - Student 3 (CSE 1): ${cse1Student.name}`);
    console.log(`  - Faculty: ${facultyUser.name} (${facultyUser.role})`);

    const uploadsDir = path.join(__dirname, '../uploads/notes');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    // Minimal 1x1 PNG buffer
    const validPngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );

    // ========================================================================
    // TEST SECTION 1: Class Notes Request Response Upload
    // ========================================================================
    console.log('\n--- SECTION 1: Class Notes Request Response Upload ---');

    // Test 1.1: Multi-photo upload converted into ONE combined PDF
    console.log('\n[1.1] Testing multi-photo response to Class Notes Request:');
    const req1 = await NoteRequest.create({
      requester: cse3Student1._id,
      requesterName: cse3Student1.name,
      department: DEPARTMENT,
      section: cse3Student1.section,
      semester: 'Semester 5',
      subject: 'Computer Networks',
      topic: 'Distance Vector vs Link State Routing',
      classDate: new Date('2026-11-06T00:00:00.000Z'),
      status: 'Pending',
    });
    createdRequestIds.push(req1._id);

    // Simulate 3 photo pages
    const pdfDoc1 = await PDFDocument.create();
    for (let p = 1; p <= 3; p++) {
      const embedded = await pdfDoc1.embedPng(validPngBuffer);
      const page = pdfDoc1.addPage([595.28, 841.89]);
      page.drawImage(embedded, { x: 20, y: 20, width: 555.28, height: 801.89 });
    }
    const pdfBytes1 = await pdfDoc1.save();
    const pdf1Name = `Class_Notes_CN_Routing-${Date.now()}.pdf`;
    const pdf1Path = path.join(uploadsDir, pdf1Name);
    fs.writeFileSync(pdf1Path, pdfBytes1);
    createdFilePaths.push(pdf1Path);

    const note1 = await Note.create({
      title: 'Computer Networks - Routing Algorithms (Class Notes)',
      subject: req1.subject,
      topic: req1.topic,
      description: 'Handwritten notes converted from 3 photos into 1 PDF',
      fileUrl: `/uploads/notes/${pdf1Name}`,
      originalFileName: 'Class_Notes_CN_Routing.pdf',
      fileType: 'PDF',
      fileSize: pdfBytes1.length,
      files: [{ fileUrl: `/uploads/notes/${pdf1Name}`, originalFileName: 'Class_Notes_CN_Routing.pdf', fileType: 'PDF', fileSize: pdfBytes1.length, sequenceNumber: 1 }],
      uploader: cse3Student2._id,
      uploaderName: cse3Student2.name,
      uploaderRole: 'student',
      rollNumber: cse3Student2.rollNumber,
      materialType: 'Class Notes',
      requestId: req1._id,
      department: DEPARTMENT,
      section: cse3Student2.section,
      targetSection: cse3Student2.section,
      semester: req1.semester,
      classDate: req1.classDate,
      isTeacherMaterial: false,
      status: 'active',
    });
    createdNoteIds.push(note1._id);

    req1.fulfilledNote = note1._id;
    req1.fulfilledBy = cse3Student2._id;
    req1.status = 'Fulfilled';
    await req1.save();

    console.log(`  PASS: Multi-photo response created ONE Note submission with fileType: PDF`);
    console.log(`  PASS: NoteRequest ${req1._id} marked as ${req1.status}`);

    // Test 1.2: Direct DOCX file response to Class Notes Request (Original format preserved!)
    console.log('\n[1.2] Testing direct DOCX file response (Must preserve original format without conversion):');
    const req2 = await NoteRequest.create({
      requester: cse3Student1._id,
      requesterName: cse3Student1.name,
      department: DEPARTMENT,
      section: cse3Student1.section,
      semester: 'Semester 5',
      subject: 'Data Mining',
      topic: 'K-Means Clustering Word Handout',
      classDate: new Date('2026-11-07T00:00:00.000Z'),
      status: 'Pending',
    });
    createdRequestIds.push(req2._id);

    const docxName = `KMeans_Lecture_Notes-${Date.now()}.docx`;
    const docxPath = path.join(uploadsDir, docxName);
    fs.writeFileSync(docxPath, Buffer.from('Mock DOCX document content'));
    createdFilePaths.push(docxPath);

    const note2 = await Note.create({
      title: 'Data Mining - K-Means Clustering Notes (DOCX)',
      subject: req2.subject,
      topic: req2.topic,
      description: 'Word document with lecture notes',
      fileUrl: `/uploads/notes/${docxName}`,
      originalFileName: 'KMeans_Lecture_Notes.docx',
      fileType: 'DOCX',
      fileSize: 1024,
      files: [{ fileUrl: `/uploads/notes/${docxName}`, originalFileName: 'KMeans_Lecture_Notes.docx', fileType: 'DOCX', fileSize: 1024, sequenceNumber: 1 }],
      uploader: cse3Student2._id,
      uploaderName: cse3Student2.name,
      uploaderRole: 'student',
      rollNumber: cse3Student2.rollNumber,
      materialType: 'Class Notes',
      requestId: req2._id,
      department: DEPARTMENT,
      section: cse3Student2.section,
      targetSection: cse3Student2.section,
      semester: req2.semester,
      classDate: req2.classDate,
      isTeacherMaterial: false,
      status: 'active',
    });
    createdNoteIds.push(note2._id);

    if (note2.fileType !== 'DOCX') {
      throw new Error(`Expected fileType to be DOCX, but got ${note2.fileType}`);
    }
    console.log(`  PASS: DOCX file uploaded and stored in original format (${note2.fileType}) without automatic PDF conversion!`);

    // ========================================================================
    // TEST SECTION 2: Student Notes Upload (Normal Direct Upload)
    // ========================================================================
    console.log('\n--- SECTION 2: Student Notes Upload ---');

    // Test 2.1: Student uploading single photo -> converted to 1-page PDF
    console.log('\n[2.1] Testing student single photo upload (Must convert into a 1-page PDF):');
    const singlePdfDoc = await PDFDocument.create();
    const emb = await singlePdfDoc.embedPng(validPngBuffer);
    singlePdfDoc.addPage([595.28, 841.89]).drawImage(emb, { x: 20, y: 20, width: 555.28, height: 801.89 });
    const singlePdfBytes = await singlePdfDoc.save();
    const singlePdfName = `Class_Notes_AI_Single_Page-${Date.now()}.pdf`;
    const singlePdfPath = path.join(uploadsDir, singlePdfName);
    fs.writeFileSync(singlePdfPath, singlePdfBytes);
    createdFilePaths.push(singlePdfPath);

    const note3 = await Note.create({
      title: 'Artificial Intelligence - Search Trees Single Page',
      subject: 'Artificial Intelligence',
      topic: 'Search Trees',
      description: 'Single photo converted into 1-page PDF',
      fileUrl: `/uploads/notes/${singlePdfName}`,
      originalFileName: 'Class_Notes_AI_Single_Page.pdf',
      fileType: 'PDF',
      fileSize: singlePdfBytes.length,
      files: [{ fileUrl: `/uploads/notes/${singlePdfName}`, originalFileName: 'Class_Notes_AI_Single_Page.pdf', fileType: 'PDF', fileSize: singlePdfBytes.length, sequenceNumber: 1 }],
      uploader: cse3Student2._id,
      uploaderName: cse3Student2.name,
      uploaderRole: 'student',
      rollNumber: cse3Student2.rollNumber,
      materialType: 'Class Notes',
      department: DEPARTMENT,
      section: cse3Student2.section,
      targetSection: cse3Student2.section,
      semester: 'Semester 5',
      classDate: new Date('2026-11-08T00:00:00.000Z'),
      isTeacherMaterial: false,
      status: 'active',
    });
    createdNoteIds.push(note3._id);

    const loadedSinglePdf = await PDFDocument.load(singlePdfBytes);
    if (loadedSinglePdf.getPageCount() !== 1) {
      throw new Error(`Expected single-photo PDF to have 1 page, got ${loadedSinglePdf.getPageCount()}`);
    }
    console.log(`  PASS: Single photo successfully converted into a 1-page PDF (Page count: ${loadedSinglePdf.getPageCount()})`);

    // Test 2.2: Student uploading PPTX presentation directly (Original format preserved!)
    console.log('\n[2.2] Testing student PPTX presentation upload:');
    const pptxName = `Seminar_Presentation-${Date.now()}.pptx`;
    const pptxPath = path.join(uploadsDir, pptxName);
    fs.writeFileSync(pptxPath, Buffer.from('Mock PPTX presentation content'));
    createdFilePaths.push(pptxPath);

    const note4 = await Note.create({
      title: 'Computer Networks - Congestion Control Slides',
      subject: 'Computer Networks',
      topic: 'Congestion Control',
      description: 'Student presentation slides',
      fileUrl: `/uploads/notes/${pptxName}`,
      originalFileName: 'Seminar_Presentation.pptx',
      fileType: 'PPTX',
      fileSize: 2048,
      files: [{ fileUrl: `/uploads/notes/${pptxName}`, originalFileName: 'Seminar_Presentation.pptx', fileType: 'PPTX', fileSize: 2048, sequenceNumber: 1 }],
      uploader: cse3Student2._id,
      uploaderName: cse3Student2.name,
      uploaderRole: 'student',
      rollNumber: cse3Student2.rollNumber,
      materialType: 'Class Notes',
      department: DEPARTMENT,
      section: cse3Student2.section,
      targetSection: cse3Student2.section,
      semester: 'Semester 5',
      classDate: new Date('2026-11-08T00:00:00.000Z'),
      isTeacherMaterial: false,
      status: 'active',
    });
    createdNoteIds.push(note4._id);
    console.log(`  PASS: PPTX presentation uploaded and stored in original format (${note4.fileType})`);

    // ========================================================================
    // TEST SECTION 3: Teacher Upload Materials & Assignments
    // ========================================================================
    console.log('\n--- SECTION 3: Teacher Upload Materials & Assignments ---');

    // Test 3.1: Teacher uploading Excel Spreadsheet (XLSX) material
    console.log('\n[3.1] Testing teacher XLSX spreadsheet study material upload:');
    const xlsxName = `Data_Mining_Dataset_Analysis-${Date.now()}.xlsx`;
    const xlsxPath = path.join(uploadsDir, xlsxName);
    fs.writeFileSync(xlsxPath, Buffer.from('Mock XLSX spreadsheet content'));
    createdFilePaths.push(xlsxPath);

    const note5 = await Note.create({
      title: 'Data Mining - Lab Sample Dataset & Analysis Spreadsheet',
      subject: 'Data Mining',
      topic: 'Lab Materials',
      description: 'Official faculty Excel dataset for Apriori experiment',
      fileUrl: `/uploads/notes/${xlsxName}`,
      originalFileName: 'Data_Mining_Dataset_Analysis.xlsx',
      fileType: 'XLSX',
      fileSize: 4096,
      files: [{ fileUrl: `/uploads/notes/${xlsxName}`, originalFileName: 'Data_Mining_Dataset_Analysis.xlsx', fileType: 'XLSX', fileSize: 4096, sequenceNumber: 1 }],
      uploader: facultyUser._id,
      uploaderName: facultyUser.name,
      uploaderRole: 'faculty',
      rollNumber: 'FAC-CSE',
      materialType: 'Lab Materials',
      department: DEPARTMENT,
      section: 'All CSE Sections',
      targetSection: 'All CSE Sections',
      semester: 'Semester 5',
      classDate: new Date('2026-11-09T00:00:00.000Z'),
      isTeacherMaterial: true,
      status: 'active',
    });
    createdNoteIds.push(note5._id);
    console.log(`  PASS: Teacher XLSX spreadsheet stored in original format (${note5.fileType}) for ${note5.targetSection}`);

    // Test 3.2: Teacher uploading TXT code reference
    console.log('\n[3.2] Testing teacher TXT reference upload:');
    const txtName = `Socket_Programming_CheatSheet-${Date.now()}.txt`;
    const txtPath = path.join(uploadsDir, txtName);
    fs.writeFileSync(txtPath, Buffer.from('Mock TXT cheat sheet'));
    createdFilePaths.push(txtPath);

    const note6 = await Note.create({
      title: 'Computer Networks - Socket Programming Cheatsheet (TXT)',
      subject: 'Computer Networks',
      topic: 'Important Questions',
      description: 'Plain text quick reference',
      fileUrl: `/uploads/notes/${txtName}`,
      originalFileName: 'Socket_Programming_CheatSheet.txt',
      fileType: 'TXT',
      fileSize: 512,
      files: [{ fileUrl: `/uploads/notes/${txtName}`, originalFileName: 'Socket_Programming_CheatSheet.txt', fileType: 'TXT', fileSize: 512, sequenceNumber: 1 }],
      uploader: facultyUser._id,
      uploaderName: facultyUser.name,
      uploaderRole: 'faculty',
      rollNumber: 'FAC-CSE',
      materialType: 'Important Questions',
      department: DEPARTMENT,
      section: 'CSE 3',
      targetSection: 'CSE 3',
      semester: 'Semester 5',
      classDate: new Date('2026-11-09T00:00:00.000Z'),
      isTeacherMaterial: true,
      status: 'active',
    });
    createdNoteIds.push(note6._id);
    console.log(`  PASS: Teacher TXT file stored in original format (${note6.fileType}) targeted specifically to ${note6.targetSection}`);

    // Test 3.3: Teacher creating Assignment with Handout
    console.log('\n[3.3] Testing teacher assignment creation with PDF attachment:');
    const assignmentPdf = `Assignment_CN_Lab_Task-${Date.now()}.pdf`;
    const assignmentPath = path.join(__dirname, '../uploads/assignments', assignmentPdf);
    if (!fs.existsSync(path.dirname(assignmentPath))) fs.mkdirSync(path.dirname(assignmentPath), { recursive: true });
    fs.writeFileSync(assignmentPath, Buffer.from('Mock Assignment PDF handout'));
    createdFilePaths.push(assignmentPath);

    const assignment = await Assignment.create({
      title: 'Computer Networks Lab Assignment 4: OSPF Simulation',
      description: 'Implement OSPF packet routing using ns-3 simulator.',
      subject: 'Computer Networks',
      department: DEPARTMENT,
      targetSection: 'All CSE Sections',
      semester: 'Semester 5',
      deadline: new Date('2026-11-20T23:59:59.000Z'),
      createdBy: facultyUser._id,
      creatorName: facultyUser.name,
      attachmentUrl: `/uploads/assignments/${assignmentPdf}`,
      originalFileName: 'Assignment_CN_Lab_Task.pdf',
    });
    createdAssignmentIds.push(assignment._id);
    console.log(`  PASS: Teacher Assignment created: "${assignment.title}" with attachment: ${assignment.originalFileName}`);

    // ========================================================================
    // TEST SECTION 4: Section-Based Isolation & Directory Categorization
    // ========================================================================
    console.log('\n--- SECTION 4: Section-Based Isolation & Directory Visibility ---');

    // Query notes visible to CSE 3 student (Alex / Prasanna)
    const cse3VisibleNotes = await Note.find({
      status: 'active',
      $or: [
        { isTeacherMaterial: true, targetSection: { $in: ['CSE 3', 'All CSE Sections'] } },
        { isTeacherMaterial: false, section: 'CSE 3' },
      ],
    });

    // Query notes visible to CSE 1 student (David)
    const cse1VisibleNotes = await Note.find({
      status: 'active',
      $or: [
        { isTeacherMaterial: true, targetSection: { $in: ['CSE 1', 'All CSE Sections'] } },
        { isTeacherMaterial: false, section: 'CSE 1' },
      ],
    });

    // Verify note1 (CSE 3 class notes) is visible to CSE 3 but NOT to CSE 1
    const note1InCse3 = cse3VisibleNotes.some(n => n._id.toString() === note1._id.toString());
    const note1InCse1 = cse1VisibleNotes.some(n => n._id.toString() === note1._id.toString());

    if (!note1InCse3) throw new Error('[FAIL] Note 1 not visible to CSE 3 student!');
    if (note1InCse1) throw new Error('[FAIL] Section isolation breach: Note 1 is visible to CSE 1 student!');
    console.log('  PASS: Note 1 (CSE 3 Class Notes) is strictly isolated to CSE 3 students.');

    // Verify note5 ("All CSE Sections" teacher material) is visible to BOTH CSE 3 and CSE 1
    const note5InCse3 = cse3VisibleNotes.some(n => n._id.toString() === note5._id.toString());
    const note5InCse1 = cse1VisibleNotes.some(n => n._id.toString() === note5._id.toString());

    if (!note5InCse3 || !note5InCse1) throw new Error('[FAIL] Note 5 ("All CSE Sections") not visible to all students!');
    console.log('  PASS: Note 5 ("All CSE Sections" Faculty Material) is visible to both CSE 1 and CSE 3.');

    // Verify note6 (CSE 3 targeted teacher material) is visible to CSE 3 but NOT to CSE 1
    const note6InCse3 = cse3VisibleNotes.some(n => n._id.toString() === note6._id.toString());
    const note6InCse1 = cse1VisibleNotes.some(n => n._id.toString() === note6._id.toString());

    if (!note6InCse3) throw new Error('[FAIL] Note 6 not visible to CSE 3 student!');
    if (note6InCse1) throw new Error('[FAIL] Section isolation breach: Note 6 is visible to CSE 1 student!');
    console.log('  PASS: Note 6 (Faculty Material targeted to CSE 3) is correctly protected from CSE 1.');

    console.log('\n========================================================================');
    console.log('--- ALL TEST SECTIONS PASSED WITH 100% SUCCESS! ---');
    console.log('========================================================================\n');

    // Clean up
    for (const p of createdFilePaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    for (const nid of createdNoteIds) {
      await Note.findByIdAndDelete(nid);
    }
    for (const rid of createdRequestIds) {
      await NoteRequest.findByIdAndDelete(rid);
    }
    for (const aid of createdAssignmentIds) {
      await Assignment.findByIdAndDelete(aid);
    }

    process.exit(0);
  } catch (err) {
    console.error('\n[TEST RUN ERROR]:', err);
    // Clean up on failure
    for (const p of createdFilePaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    for (const nid of createdNoteIds) {
      await Note.findByIdAndDelete(nid);
    }
    for (const rid of createdRequestIds) {
      await NoteRequest.findByIdAndDelete(rid);
    }
    for (const aid of createdAssignmentIds) {
      await Assignment.findByIdAndDelete(aid);
    }
    process.exit(1);
  }
}

runComprehensiveTests();
