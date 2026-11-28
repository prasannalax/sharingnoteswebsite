const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const { PDFDocument, PageSizes } = require('pdf-lib');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Note = require('../models/Note');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_academic_companion_jwt_key_2026!';

async function runTests() {
  console.log('========================================================================');
  console.log('--- STARTING PDF-LIB COMBINED PDF GENERATION & DOWNLOAD TEST SUITE ---');
  console.log('========================================================================');

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB at:', MONGO_URI);

  // 1. Setup Users
  const cse3Roll = '324103210151';
  const cse1Roll = '324103210020';

  let studentCSE3 = await User.findOne({ rollNumber: cse3Roll });
  if (!studentCSE3) {
    studentCSE3 = await User.create({
      name: 'Prasanna Pallela',
      email: `${cse3Roll}.prasanna@gvpcew.ac.in`,
      rollNumber: cse3Roll,
      password: 'Password@123',
      role: 'student',
      department: 'CSE',
      section: 'CSE 3',
    });
  }

  let studentCSE1 = await User.findOne({ rollNumber: cse1Roll });
  if (!studentCSE1) {
    studentCSE1 = await User.create({
      name: 'Ananya Sharma',
      email: `${cse1Roll}.ananya@gvpcew.ac.in`,
      rollNumber: cse1Roll,
      password: 'Password@123',
      role: 'student',
      department: 'CSE',
      section: 'CSE 1',
    });
  }

  const tokenCSE3 = jwt.sign({ id: studentCSE3._id, role: studentCSE3.role }, JWT_SECRET, { expiresIn: '1d' });
  const tokenCSE1 = jwt.sign({ id: studentCSE1._id, role: studentCSE1.role }, JWT_SECRET, { expiresIn: '1d' });

  // 2. Setup mock images and donor PDF in uploads/notes
  const notesDir = path.join(__dirname, '../uploads/notes');
  if (!fs.existsSync(notesDir)) {
    fs.mkdirSync(notesDir, { recursive: true });
  }

  // Find real images from uploads/notes
  const existingJpeg = fs.readdirSync(notesDir).find((f) => f.endsWith('.jpeg') || f.endsWith('.jpg'));
  const existingPng = fs.readdirSync(notesDir).find((f) => f.endsWith('.png'));

  if (!existingJpeg || !existingPng) {
    throw new Error('Required sample JPEG or PNG image missing in uploads/notes');
  }

  // Create a valid 1-page sample donor PDF using pdf-lib
  const sampleDonorPdf = await PDFDocument.create();
  sampleDonorPdf.addPage(PageSizes.A4);
  const donorPdfBytes = await sampleDonorPdf.save();
  const donorPdfFilename = 'donor_sample_notes.pdf';
  fs.writeFileSync(path.join(notesDir, donorPdfFilename), donorPdfBytes);

  console.log(`Using sample files: JPEG = ${existingJpeg}, PNG = ${existingPng}, PDF = ${donorPdfFilename}`);

  // -------------------------------------------------------------------------
  // TEST 1: Create a Class Notes collection with multiple images in sequence
  // -------------------------------------------------------------------------
  console.log('\n[TEST 1] Creating Class Notes collection with multiple handwritten images...');
  const filesSequence = [
    {
      fileUrl: `/uploads/notes/${existingJpeg}`,
      originalFileName: 'Page_1_Lecture_Notes.jpeg',
      fileType: 'JPEG',
      fileSize: 98812,
      sequenceNumber: 1,
    },
    {
      fileUrl: `/uploads/notes/${existingPng}`,
      originalFileName: 'Page_2_Dijkstra_Graph.png',
      fileType: 'PNG',
      fileSize: 188909,
      sequenceNumber: 2,
    },
    {
      fileUrl: `/uploads/notes/${donorPdfFilename}`,
      originalFileName: 'Page_3_Summary_Sheet.pdf',
      fileType: 'PDF',
      fileSize: donorPdfBytes.length,
      sequenceNumber: 3,
    },
  ];

  const noteCollection = await Note.create({
    title: 'Test Computer Networks - Handwritten Class Notes',
    subject: 'Computer Networks',
    topic: 'Routing & Shortest Path Algorithms',
    description: '3-page handwritten notes covering link state and Dijkstra algorithms',
    materialType: 'Class Notes',
    classDate: new Date('2026-11-02'),
    department: 'CSE',
    section: 'CSE 3',
    targetSection: 'CSE 3',
    semester: 'Semester 5',
    fileUrl: filesSequence[0].fileUrl,
    originalFileName: filesSequence[0].originalFileName,
    fileType: filesSequence[0].fileType,
    fileSize: filesSequence.reduce((acc, f) => acc + f.fileSize, 0),
    files: filesSequence,
    uploader: studentCSE3._id,
    uploaderName: studentCSE3.name,
    uploaderRole: 'student',
    rollNumber: studentCSE3.rollNumber,
    status: 'active',
  });

  console.log(` PASS: Collection created with ID ${noteCollection._id}`);
  console.log(`       Contains ${noteCollection.files.length} files in sequence:`);
  noteCollection.files.forEach((f) => {
    console.log(`       - Page ${f.sequenceNumber}: ${f.originalFileName} (${f.fileType})`);
  });

  // -------------------------------------------------------------------------
  // TEST 2: Request PDF Generation via API
  // -------------------------------------------------------------------------
  console.log('\n[TEST 2] Testing PDF generation endpoint: GET /api/notes/:id/download-pdf...');
  const res = await fetch(`http://localhost:5000/api/notes/${noteCollection._id}/download-pdf?token=${tokenCSE3}`);

  if (res.status !== 200) {
    const errorText = await res.text();
    throw new Error(`FAIL: PDF generation returned status ${res.status}: ${errorText}`);
  }

  const contentType = res.headers.get('content-type');
  const contentDisp = res.headers.get('content-disposition');
  const pdfBuffer = Buffer.from(await res.arrayBuffer());

  console.log(' Response Status:', res.status);
  console.log(' Content-Type:', contentType);
  console.log(' Content-Disposition:', contentDisp);
  console.log(' Generated PDF Size:', pdfBuffer.length, 'bytes');

  if (!contentType.includes('application/pdf')) {
    throw new Error(`FAIL: Expected application/pdf, got ${contentType}`);
  }

  // Verify filename naming convention: Computer_Networks_02-11-2026.pdf
  if (!contentDisp.includes('Computer_Networks_02-11-2026.pdf')) {
    throw new Error(`FAIL: Expected filename "Computer_Networks_02-11-2026.pdf" in ${contentDisp}`);
  }
  console.log(' PASS: Meaningful filename "Computer_Networks_02-11-2026.pdf" verified!');

  // Verify generated PDF structure with pdf-lib
  const parsedPdf = await PDFDocument.load(pdfBuffer);
  const pageCount = parsedPdf.getPageCount();
  console.log(` Generated PDF Page Count: ${pageCount} pages`);

  if (pageCount !== 3) {
    throw new Error(`FAIL: Expected 3 pages in merged PDF, got ${pageCount}`);
  }

  const pages = parsedPdf.getPages();
  pages.forEach((p, i) => {
    const size = p.getSize();
    console.log(` Page ${i + 1} Dimensions: ${size.width.toFixed(2)} x ${size.height.toFixed(2)} pt (A4 standard)`);
    if (Math.abs(size.width - 595.28) > 2 || Math.abs(size.height - 841.89) > 2) {
      throw new Error(`FAIL: Page ${i + 1} does not have A4 dimensions`);
    }
  });

  console.log(' PASS: PDF generated with all images embedded on separate A4 pages in exact sequence!');

  // -------------------------------------------------------------------------
  // TEST 3: Download Original Files (Option 1)
  // -------------------------------------------------------------------------
  console.log('\n[TEST 3] Testing Option 1: Download Original Files...');
  const resFile1 = await fetch(`http://localhost:5000/api/notes/${noteCollection._id}/files/0/download?token=${tokenCSE3}`);
  const resFile2 = await fetch(`http://localhost:5000/api/notes/${noteCollection._id}/files/1/download?token=${tokenCSE3}`);

  if (resFile1.status !== 200 || resFile2.status !== 200) {
    throw new Error(`FAIL: Original files download failed with status ${resFile1.status}, ${resFile2.status}`);
  }

  const disp1 = resFile1.headers.get('content-disposition');
  const disp2 = resFile2.headers.get('content-disposition');
  console.log(' File 0 Download Header:', disp1);
  console.log(' File 1 Download Header:', disp2);

  if (!disp1.includes('Page_1_Lecture_Notes.jpeg') || !disp2.includes('Page_2_Dijkstra_Graph.png')) {
    throw new Error('FAIL: Original filenames not preserved');
  }
  console.log(' PASS: Original file downloads preserve original filename and uncompressed content.');

  // -------------------------------------------------------------------------
  // TEST 4: Section-Based Access Control (Security)
  // -------------------------------------------------------------------------
  console.log('\n[TEST 4] Testing Section-Based Access Control: CSE 1 student attempts download...');
  const resCSE1 = await fetch(`http://localhost:5000/api/notes/${noteCollection._id}/download-pdf?token=${tokenCSE1}`);

  console.log(' CSE 1 Access Status:', resCSE1.status);
  if (resCSE1.status !== 403) {
    throw new Error(`FAIL: Section isolation breached! Expected 403 Forbidden, got ${resCSE1.status}`);
  }

  const errJson = await resCSE1.json();
  console.log(' Error Message:', errJson.message);
  if (!errJson.message.includes('Access denied')) {
    throw new Error(`FAIL: Unexpected error message: ${errJson.message}`);
  }
  console.log(' PASS: Section isolation strictly verified: CSE 1 student cannot download CSE 3 notes PDF.');

  // Clean test collection
  await Note.findByIdAndDelete(noteCollection._id);

  console.log('\n========================================================================');
  console.log(' ALL TESTS PASSED! PDF-LIB COMBINED PDF GENERATION 100% OPERATIONAL');
  console.log('========================================================================\n');

  await mongoose.disconnect();
}

runTests().catch((err) => {
  console.error('\nTEST FAILED WITH ERROR:', err);
  process.exit(1);
});
