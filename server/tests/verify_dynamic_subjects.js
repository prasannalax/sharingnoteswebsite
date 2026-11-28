const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Note = require('../models/Note');
const NoteRequest = require('../models/NoteRequest');
const Syllabus = require('../models/Syllabus');
const Subject = require('../models/Subject');
const Assignment = require('../models/Assignment');
const { findOrCreateSubjectHelper } = require('../controllers/subjectController');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

async function runDynamicSubjectsTest() {
  console.log('====================================================================');
  console.log('--- STARTING DYNAMIC SUBJECTS VERIFICATION TEST SUITE ---');
  console.log('====================================================================');

  await mongoose.connect(MONGO_URI);
  console.log(' Connected to MongoDB');

  // 1. Get or create test student and teacher
  let testStudent = await User.findOne({ rollNumber: '324103210151' });
  if (!testStudent) {
    testStudent = await User.create({
      name: 'Prasanna Pallela',
      email: '324103210151.test@gvpcew.ac.in',
      rollNumber: '324103210151',
      password: 'Password@123',
      role: 'student',
      department: 'CSE',
      section: 'CSE 3',
    });
  }

  let testTeacher = await User.findOne({ role: 'teacher' });
  if (!testTeacher) {
    testTeacher = await User.create({
      name: 'Dr. Test Faculty',
      email: 'faculty.test@gvpcew.ac.in',
      password: 'Password@123',
      role: 'teacher',
      department: 'CSE',
    });
  }

  console.log(' Test users ready: Student =', testStudent.name, '| Teacher =', testTeacher.name);

  // Clean up any previous test subjects with TEST prefix
  const testSubjectNames = [
    'Cloud Computing Test',
    'Machine Learning Test',
    'Deep Learning Test',
    'Cyber Security Test',
    'Quantum Computing Test',
  ];
  await Subject.deleteMany({ subjectName: { $in: testSubjectNames } });
  await Note.deleteMany({ subject: { $in: testSubjectNames } });
  await NoteRequest.deleteMany({ subject: { $in: testSubjectNames } });
  await Syllabus.deleteMany({ subject: { $in: testSubjectNames } });
  await Assignment.deleteMany({ subject: { $in: testSubjectNames } });

  console.log('\n--- TEST 1: Subject Helper & Case-Insensitive Deduplication ---');
  // Create first subject
  const subj1 = await findOrCreateSubjectHelper({
    subjectName: 'Cloud Computing Test',
    department: 'CSE',
    userId: testTeacher._id,
    userRole: testTeacher.role,
  });
  console.log(' Created Subject 1:', subj1.subjectName, '| Normalized:', subj1.normalizedSubjectName);

  // Attempt duplicate creation with messy spacing and different casing
  const subj1Dup = await findOrCreateSubjectHelper({
    subjectName: '   cloud   COMPUTING   test   ',
    department: 'CSE',
    userId: testStudent._id,
    userRole: testStudent.role,
  });
  console.log(' Resolved Duplicate Subject:', subj1Dup.subjectName, '| ID Match:', subj1._id.toString() === subj1Dup._id.toString());
  if (subj1._id.toString() !== subj1Dup._id.toString()) {
    throw new Error('Case-insensitive deduplication failed! Created duplicate subject entry.');
  }
  console.log(' PASS: Case-insensitive deduplication prevents redundant subject entries.');

  console.log('\n--- TEST 2: Student Note Upload with Brand New Subject ---');
  // Student uploads note under "Machine Learning Test"
  const newSubjNote = 'Machine Learning Test';
  await findOrCreateSubjectHelper({
    subjectName: newSubjNote,
    department: 'CSE',
    userId: testStudent._id,
    userRole: testStudent.role,
  });
  const createdNote = await Note.create({
    title: 'ML Unit 1 Gradient Descent Lecture Notes',
    subject: newSubjNote,
    topic: 'Gradient Descent & Backpropagation',
    description: 'Detailed class notes taken during today lecture',
    department: 'CSE',
    targetSection: 'CSE 3',
    semester: 'Semester 5',
    category: 'Class Notes',
    classDate: new Date('2026-11-20'),
    uploader: testStudent._id,
    uploadedBy: testStudent._id,
    uploaderName: testStudent.name,
    uploaderRole: 'student',
    uploaderRollNumber: testStudent.rollNumber,
    uploaderSection: 'CSE 3',
    fileUrl: '/uploads/notes/test-ml-note.pdf',
    originalFileName: 'gradient_descent.pdf',
    fileType: 'PDF',
    fileSize: 1024 * 50,
  });
  console.log(' Created Student Note with Subject:', createdNote.subject);

  const foundSubj2 = await Subject.findOne({ normalizedSubjectName: 'machine learning test' });
  if (!foundSubj2) {
    throw new Error('Subject "Machine Learning Test" was not registered in Subject collection!');
  }
  console.log(' PASS: "Machine Learning Test" auto-registered in Subject collection.');

  console.log('\n--- TEST 3: Class Notes Request with Brand New Subject ---');
  const newSubjReq = 'Deep Learning Test';
  await findOrCreateSubjectHelper({
    subjectName: newSubjReq,
    department: 'CSE',
    userId: testStudent._id,
    userRole: testStudent.role,
  });
  const createdReq = await NoteRequest.create({
    subject: newSubjReq,
    classDate: new Date('2026-11-22'),
    topic: 'Convolutional Neural Networks',
    description: 'Need notes on pooling and feature maps',
    department: 'CSE',
    section: 'CSE 3',
    semester: 'Semester 5',
    requester: testStudent._id,
    requesterName: testStudent.name,
    status: 'Pending',
  });
  console.log(' Created Notes Request with Subject:', createdReq.subject);
  const foundSubj3 = await Subject.findOne({ normalizedSubjectName: 'deep learning test' });
  if (!foundSubj3) {
    throw new Error('Subject "Deep Learning Test" was not registered in Subject collection!');
  }
  console.log(' PASS: "Deep Learning Test" auto-registered in Subject collection.');

  console.log('\n--- TEST 4: Syllabus Upload with Brand New Subject ---');
  const newSubjSyllabus = 'Cyber Security Test';
  await findOrCreateSubjectHelper({
    subjectName: newSubjSyllabus,
    department: 'CSE',
    userId: testTeacher._id,
    userRole: testTeacher.role,
  });
  const createdSyllabus = await Syllabus.create({
    subject: newSubjSyllabus,
    department: 'CSE',
    academicYear: '2026-2027',
    description: 'Official Cyber Security and Cryptography syllabus curriculum',
    fileUrl: '/uploads/syllabus/test-cyber-syllabus.pdf',
    originalFileName: 'cyber_security_curriculum.pdf',
    uploadedBy: testTeacher._id,
    uploaderName: testTeacher.name,
    uploaderRole: 'teacher',
  });
  console.log(' Created Syllabus with Subject:', createdSyllabus.subject);
  const foundSubj4 = await Subject.findOne({ normalizedSubjectName: 'cyber security test' });
  if (!foundSubj4) {
    throw new Error('Subject "Cyber Security Test" was not registered in Subject collection!');
  }
  console.log(' PASS: "Cyber Security Test" auto-registered in Subject collection.');

  console.log('\n--- TEST 5: Assignment Creation with Brand New Subject ---');
  const newSubjAssignment = 'Quantum Computing Test';
  await findOrCreateSubjectHelper({
    subjectName: newSubjAssignment,
    department: 'CSE',
    userId: testTeacher._id,
    userRole: testTeacher.role,
  });
  const createdAssignment = await Assignment.create({
    title: 'Quantum Gates Problem Set 1',
    description: 'Solve Hadamard and CNOT matrix transformations',
    subject: newSubjAssignment,
    department: 'CSE',
    targetSection: 'All CSE Sections',
    semester: 'Semester 5',
    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdBy: testTeacher._id,
    creatorName: testTeacher.name,
  });
  console.log(' Created Assignment with Subject:', createdAssignment.subject);
  const foundSubj5 = await Subject.findOne({ normalizedSubjectName: 'quantum computing test' });
  if (!foundSubj5) {
    throw new Error('Subject "Quantum Computing Test" was not registered in Subject collection!');
  }
  console.log(' PASS: "Quantum Computing Test" auto-registered in Subject collection.');

  console.log('\n--- TEST 6: Academic Directory Hierarchy Dynamic Assembly ---');
  // Query subjects directly as getCategoriesHierarchy does
  const dbSubjects = await Subject.find({ department: 'CSE', isActive: true }).sort({ subjectName: 1 });
  const allSubjNames = dbSubjects.map((s) => s.subjectName);

  console.log(' Total Active Subjects in Database:', allSubjNames.length);
  for (const tName of testSubjectNames) {
    if (!allSubjNames.includes(tName)) {
      throw new Error(`Subject "${tName}" missing from active Subject query!`);
    }
    console.log(` Found dynamic subject in directory list: "${tName}"`);
  }

  // Check Syllabus hierarchy records
  const allSyllabuses = await Syllabus.find({ department: 'CSE' });
  const syllabusBySubject = {};
  allSyllabuses.forEach((s) => {
    syllabusBySubject[s.subject] = s;
  });

  console.log(' Syllabus check:');
  console.log('   - Cyber Security Test has syllabus:', !!syllabusBySubject['Cyber Security Test']);
  console.log('   - Machine Learning Test has syllabus (expect false):', !!syllabusBySubject['Machine Learning Test']);

  if (!syllabusBySubject['Cyber Security Test']) {
    throw new Error('Cyber Security Test syllabus record missing!');
  }

  console.log('\n--- TEST 7: Clean Up Test Records ---');
  await Subject.deleteMany({ subjectName: { $in: testSubjectNames } });
  await Note.deleteMany({ subject: { $in: testSubjectNames } });
  await NoteRequest.deleteMany({ subject: { $in: testSubjectNames } });
  await Syllabus.deleteMany({ subject: { $in: testSubjectNames } });
  await Assignment.deleteMany({ subject: { $in: testSubjectNames } });
  console.log(' Test records cleaned up successfully.');

  console.log('\n====================================================================');
  console.log(' ALL 7 DYNAMIC SUBJECTS VERIFICATION TESTS PASSED SUCCESSFULLY! ');
  console.log('====================================================================');
  await mongoose.disconnect();
}

runDynamicSubjectsTest().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
