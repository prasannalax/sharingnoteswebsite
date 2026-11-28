const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Note = require('../models/Note');
const Syllabus = require('../models/Syllabus');
const NoteRequest = require('../models/NoteRequest');
const { DEPARTMENT } = require('../config/sections');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

const INITIAL_CORE_SUBJECTS = [
  'Artificial Intelligence',
  'Computer Networks',
  'Data Mining',
  'Python Programming',
  'Database Management Systems',
  'Operating Systems',
  'DevOps',
];

async function migrateAndSeedSubjects() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB.\n');

  try {
    const subjectsToRegister = new Set(INITIAL_CORE_SUBJECTS);

    // Scan existing Note records
    const noteSubjects = await Note.distinct('subject');
    noteSubjects.forEach((s) => {
      if (s && s.trim()) subjectsToRegister.add(s.trim());
    });

    // Scan existing Syllabus records
    const syllabusSubjects = await Syllabus.distinct('subject');
    syllabusSubjects.forEach((s) => {
      if (s && s.trim()) subjectsToRegister.add(s.trim());
    });

    // Scan existing NoteRequest records
    const reqSubjects = await NoteRequest.distinct('subject');
    reqSubjects.forEach((s) => {
      if (s && s.trim()) subjectsToRegister.add(s.trim());
    });

    console.log(`Found ${subjectsToRegister.size} distinct subjects across predefined list, notes, and requests.`);

    let insertedCount = 0;
    let existingCount = 0;

    for (const rawName of subjectsToRegister) {
      const cleanName = rawName.trim().replace(/\s+/g, ' ');
      const normalized = cleanName.toLowerCase();

      const existing = await Subject.findOne({
        department: DEPARTMENT || 'CSE',
        normalizedSubjectName: normalized,
      });

      if (!existing) {
        await Subject.create({
          subjectName: cleanName,
          normalizedSubjectName: normalized,
          department: DEPARTMENT || 'CSE',
          creatorRole: 'system',
        });
        insertedCount++;
        console.log(`  + Seeded new subject: "${cleanName}"`);
      } else {
        existingCount++;
        console.log(`  = Subject already exists: "${existing.subjectName}"`);
      }
    }

    console.log(`\nMigration completed: ${insertedCount} newly inserted, ${existingCount} already present.`);
    const total = await Subject.countDocuments({ department: DEPARTMENT || 'CSE' });
    console.log(`Total subjects now active in MongoDB: ${total}`);

    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrateAndSeedSubjects();
