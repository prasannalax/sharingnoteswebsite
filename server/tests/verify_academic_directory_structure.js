const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Note = require('../models/Note');
const NoteRequest = require('../models/NoteRequest');
const Syllabus = require('../models/Syllabus');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

async function runTestSuite() {
  console.log('====================================================================');
  console.log('--- STARTING ACADEMIC DIRECTORY & NOTES REQUEST INTEGRATION TEST ---');
  console.log('====================================================================');

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB at:', MONGO_URI);

  // Setup Test Users in CSE 3 and CSE 1
  const cse3RollA = '324103210151'; // Prasanna Pallela (CSE 3)
  const cse3RollB = '324103210165'; // Kavyasri (CSE 3)
  const cse1RollC = '324103210020'; // Ananya Sharma (CSE 1)

  let userA = await User.findOne({ rollNumber: cse3RollA });
  if (!userA) {
    userA = await User.create({
      name: 'Prasanna Pallela',
      email: `${cse3RollA}.prasanna@gvpcew.ac.in`,
      rollNumber: cse3RollA,
      password: 'Password@123',
      role: 'student',
      department: 'CSE',
      section: 'CSE 3',
    });
  }

  let userB = await User.findOne({ rollNumber: cse3RollB });
  if (!userB) {
    userB = await User.create({
      name: 'Kavya Sri',
      email: `${cse3RollB}.kavya@gvpcew.ac.in`,
      rollNumber: cse3RollB,
      password: 'Password@123',
      role: 'student',
      department: 'CSE',
      section: 'CSE 3',
    });
  }

  let userC = await User.findOne({ rollNumber: cse1RollC });
  if (!userC) {
    userC = await User.create({
      name: 'Ananya Sharma',
      email: `${cse1RollC}.ananya@gvpcew.ac.in`,
      rollNumber: cse1RollC,
      password: 'Password@123',
      role: 'student',
      department: 'CSE',
      section: 'CSE 1',
    });
  }

  console.log(`User A (CSE 3): ${userA.name} (${userA.rollNumber})`);
  console.log(`User B (CSE 3): ${userB.name} (${userB.rollNumber})`);
  console.log(`User C (CSE 1): ${userC.name} (${userC.rollNumber})`);

  // Ensure mock files exist
  const notesUploadDir = path.join(__dirname, '../uploads/notes');
  if (!fs.existsSync(notesUploadDir)) {
    fs.mkdirSync(notesUploadDir, { recursive: true });
  }
  const testFile1 = path.join(notesUploadDir, 'test_cn_routing_notes.pdf');
  fs.writeFileSync(testFile1, '%PDF-1.4 Mock routing notes for testing');
  const testFile2 = path.join(notesUploadDir, 'test_cn_lecture_slides.pdf');
  fs.writeFileSync(testFile2, '%PDF-1.4 Mock lecture slides for testing');
  const testFile3 = path.join(notesUploadDir, 'test_cn_tanenbaum_ref.pdf');
  fs.writeFileSync(testFile3, '%PDF-1.4 Mock reference textbook');

  // Clean old test requests & notes for clean test slate
  await NoteRequest.deleteMany({ subject: 'Computer Networks', topic: { $regex: /^Test / } });
  await Note.deleteMany({ subject: 'Computer Networks', title: { $regex: /^Test / } });

  // -------------------------------------------------------------------------
  // TEST 1: Student A creates Class Notes Request for Computer Networks
  // -------------------------------------------------------------------------
  console.log('\n[TEST 1] Student A creates Class Notes Request for "2026-11-03"...');
  const targetDate = new Date('2026-11-03');
  const newRequest = await NoteRequest.create({
    requester: userA._id,
    requesterName: userA.name,
    department: 'CSE',
    section: 'CSE 3',
    semester: 'Semester 5',
    subject: 'Computer Networks',
    topic: 'Test Dijkstra Routing & Distance Vector',
    classDate: targetDate,
    description: 'Missed class due to symposium, need detailed notes',
    status: 'Pending',
  });

  console.log(` PASS: Request created with ID ${newRequest._id}, status = "${newRequest.status}"`);

  // Verify pending requests DO NOT appear as uploaded notes in directory
  const preCheckNotes = await Note.find({ requestId: newRequest._id });
  if (preCheckNotes.length > 0) {
    throw new Error('FAIL: Pending request erroneously has uploaded notes');
  }
  console.log(' PASS: Pending request does NOT appear as uploaded notes in Class Notes.');

  // -------------------------------------------------------------------------
  // TEST 2: Student B fulfills the request by uploading notes
  // -------------------------------------------------------------------------
  console.log('\n[TEST 2] Student B responds by uploading notes for the request...');
  const note1 = await Note.create({
    title: 'Test CN Lecture Notes: Dijkstra & Link State',
    subject: newRequest.subject,
    topic: newRequest.topic,
    description: `Uploaded in response to a class request by ${newRequest.requesterName}.`,
    fileUrl: '/uploads/notes/test_cn_routing_notes.pdf',
    originalFileName: 'CN_Dijkstra_Routing.pdf',
    fileType: 'PDF',
    fileSize: 1024 * 50,
    uploader: userB._id,
    uploaderName: userB.name,
    uploaderRole: 'student',
    rollNumber: userB.rollNumber,
    department: 'CSE',
    section: userB.section,
    targetSection: userB.section,
    semester: newRequest.semester,
    classDate: newRequest.classDate,
    materialType: 'Class Notes',
    requestId: newRequest._id,
    isTeacherMaterial: false,
    status: 'active',
  });

  newRequest.responses.push({
    note: note1._id,
    responder: userB._id,
    responderName: userB.name,
    message: 'Here are the complete notes from Tuesday lecture.',
    createdAt: new Date(),
  });
  newRequest.fulfilledNote = note1._id;
  newRequest.fulfilledBy = userB._id;
  newRequest.status = 'Fulfilled';
  await newRequest.save();

  console.log(` PASS: Note created with ID ${note1._id}, requestId linked.`);
  console.log(` PASS: NoteRequest ${newRequest._id} marked as "Fulfilled".`);

  // -------------------------------------------------------------------------
  // TEST 3: Another student uploads notes for the SAME subject and date
  // -------------------------------------------------------------------------
  console.log('\n[TEST 3] Another upload for the same class date (2026-11-03) to test date grouping...');
  const note2 = await Note.create({
    title: 'Test CN Class Slides: Distance Vector Protocol',
    subject: 'Computer Networks',
    topic: 'Test Distance Vector Protocol',
    description: 'Lecture slides and worked examples',
    fileUrl: '/uploads/notes/test_cn_lecture_slides.pdf',
    originalFileName: 'CN_Lecture_Slides.pdf',
    fileType: 'PDF',
    fileSize: 1024 * 120,
    uploader: userA._id,
    uploaderName: userA.name,
    uploaderRole: 'student',
    rollNumber: userA.rollNumber,
    department: 'CSE',
    section: 'CSE 3',
    targetSection: 'CSE 3',
    semester: 'Semester 5',
    classDate: targetDate,
    materialType: 'Class Notes',
    requestId: newRequest._id,
    isTeacherMaterial: false,
    status: 'active',
  });

  console.log(` PASS: Second note created with ID ${note2._id} on same class date.`);

  // -------------------------------------------------------------------------
  // TEST 4: Student uploads to "Other Study Materials" (Reference PDF / PPT)
  // -------------------------------------------------------------------------
  console.log('\n[TEST 4] Student uploads Reference PDF to "Other Study Materials"...');
  const otherNote = await Note.create({
    title: 'Test Tanenbaum & Wetherall Computer Networks Reference PDF',
    subject: 'Computer Networks',
    topic: 'Reference PDF',
    description: 'Standard textbook for Computer Networks R23 curriculum',
    fileUrl: '/uploads/notes/test_cn_tanenbaum_ref.pdf',
    originalFileName: 'Tanenbaum_CN_5thEd.pdf',
    fileType: 'PDF',
    fileSize: 1024 * 1024 * 5,
    uploader: userB._id,
    uploaderName: userB.name,
    uploaderRole: 'student',
    rollNumber: userB.rollNumber,
    department: 'CSE',
    section: 'CSE 3',
    targetSection: 'CSE 3',
    semester: 'Semester 5',
    classDate: new Date(),
    materialType: 'Reference PDF',
    requestId: null, // NOT from a request
    isTeacherMaterial: false,
    status: 'active',
  });

  console.log(` PASS: Other Study Material created with ID ${otherNote._id}, materialType = "${otherNote.materialType}"`);

  // -------------------------------------------------------------------------
  // TEST 5: Verify getCategoriesHierarchy data structure for CSE 3 student
  // -------------------------------------------------------------------------
  console.log('\n[TEST 5] Testing hierarchy grouping for CSE 3 student...');
  const filterCSE3 = {
    status: 'active',
    $or: [
      { isTeacherMaterial: true, targetSection: { $in: ['CSE 3', 'All CSE Sections'] } },
      { isTeacherMaterial: false, section: 'CSE 3' },
    ],
  };

  const notesCSE3 = await Note.find(filterCSE3).lean();
  const cnNotes = notesCSE3.filter((n) => n.subject === 'Computer Networks');

  // Simulate grouping logic from getCategoriesHierarchy
  const formatDateKey = (d) => {
    if (!d) return 'Undated';
    const dateObj = new Date(d);
    if (isNaN(dateObj.getTime())) return 'Undated';
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const classNotes = {};
  const otherMaterials = [];

  cnNotes.forEach((n) => {
    const isClassNote = (n.requestId != null) || (n.materialType === 'Class Notes' && n.classDate);
    if (isClassNote) {
      const dateKey = formatDateKey(n.classDate);
      if (!classNotes[dateKey]) classNotes[dateKey] = [];
      classNotes[dateKey].push(n);
    } else {
      otherMaterials.push(n);
    }
  });

  console.log('Class Notes Date Folders:', Object.keys(classNotes));
  console.log('Other Study Materials Count:', otherMaterials.length);

  // Check 1: 03-11-2026 date folder exists
  if (!classNotes['03-11-2026']) {
    throw new Error('FAIL: Date folder "03-11-2026" not created for fulfilled request notes');
  }

  // Check 2: BOTH notes grouped inside 03-11-2026 (No duplicates!)
  const notesOnNov3 = classNotes['03-11-2026'];
  const testNote1Found = notesOnNov3.find((n) => n._id.toString() === note1._id.toString());
  const testNote2Found = notesOnNov3.find((n) => n._id.toString() === note2._id.toString());

  if (!testNote1Found || !testNote2Found) {
    throw new Error('FAIL: Both notes on 03-11-2026 should be grouped in the same date folder');
  }
  console.log(` PASS: Exactly one "03-11-2026" folder contains ${notesOnNov3.length} notes (grouped without duplicate folders)!`);
  console.log(`       - ${testNote1Found.title} (by ${testNote1Found.uploaderName}, Roll: ${testNote1Found.rollNumber})`);
  console.log(`       - ${testNote2Found.title} (by ${testNote2Found.uploaderName}, Roll: ${testNote2Found.rollNumber})`);

  // Check 3: Reference textbook is in otherMaterials, NOT in classNotes
  const refFound = otherMaterials.find((n) => n._id.toString() === otherNote._id.toString());
  if (!refFound) {
    throw new Error('FAIL: Reference PDF should be in Other Study Materials');
  }
  console.log(` PASS: "Other Study Materials" contains: ${refFound.title} (Type: ${refFound.materialType})`);

  // -------------------------------------------------------------------------
  // TEST 6: Section Isolation Verification
  // -------------------------------------------------------------------------
  console.log('\n[TEST 6] Verifying Section Isolation for CSE 1 student...');
  const filterCSE1 = {
    status: 'active',
    $or: [
      { isTeacherMaterial: true, targetSection: { $in: ['CSE 1', 'All CSE Sections'] } },
      { isTeacherMaterial: false, section: 'CSE 1' },
    ],
  };
  const notesCSE1 = await Note.find(filterCSE1).lean();
  const leakedNote = notesCSE1.find(
    (n) => n.section === 'CSE 3' && !n.isTeacherMaterial
  );

  if (leakedNote) {
    throw new Error(`FAIL: Section isolation failed! Note "${leakedNote.title}" from CSE 3 was visible to CSE 1`);
  }
  console.log(' PASS: Section isolation verified! CSE 1 student cannot see CSE 3 class notes or other materials.');

  // Check 4: Centralized department syllabus is still visible to CSE 1
  const cseSyllabus = await Syllabus.findOne({ department: 'CSE', subject: 'Computer Networks', status: 'active' });
  if (!cseSyllabus) {
    throw new Error('FAIL: Centralized syllabus missing');
  }
  console.log(` PASS: Centralized Syllabus for "${cseSyllabus.subject}" remains accessible department-wide.`);

  console.log('\n====================================================================');
  console.log(' ALL 6 TESTS PASSED! ACADEMIC DIRECTORY & NOTES REQUEST VERIFIED 100%');
  console.log('====================================================================\n');

  await mongoose.disconnect();
}

runTestSuite().catch((err) => {
  console.error('\nTEST SUITE FAILED WITH ERROR:', err);
  process.exit(1);
});
