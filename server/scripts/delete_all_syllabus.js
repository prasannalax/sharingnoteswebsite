const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_academic_companion';

async function deleteAllSyllabus() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGO_URI);

  try {
    const Syllabus = mongoose.model(
      'Syllabus',
      new mongoose.Schema({}, { strict: false }),
      'syllabuses'
    );
    const Note = mongoose.model(
      'Note',
      new mongoose.Schema({}, { strict: false }),
      'notes'
    );

    // 1. Find all syllabus records in MongoDB
    const syllabuses = await Syllabus.find({});
    console.log(`Found ${syllabuses.length} syllabus records in MongoDB.`);

    // 2. Delete the associated physical PDF files on disk
    const syllabusDir = path.join(__dirname, '../uploads/syllabus');
    let deletedFilesCount = 0;

    syllabuses.forEach((s) => {
      if (s.fileUrl) {
        const filename = path.basename(s.fileUrl);
        const fullPath = path.join(syllabusDir, filename);
        if (fs.existsSync(fullPath)) {
          try {
            fs.unlinkSync(fullPath);
            console.log(`Deleted file on disk: ${fullPath}`);
            deletedFilesCount++;
          } catch (e) {
            console.error(`Error deleting file ${fullPath}:`, e.message);
          }
        }
      }
    });

    // Also remove any remaining PDF files in uploads/syllabus directory
    if (fs.existsSync(syllabusDir)) {
      const remainingFiles = fs.readdirSync(syllabusDir);
      remainingFiles.forEach((file) => {
        const filePath = path.join(syllabusDir, file);
        try {
          fs.unlinkSync(filePath);
          console.log(`Cleaned up file from syllabus directory: ${filePath}`);
          deletedFilesCount++;
        } catch (e) {
          console.error(`Error deleting file ${filePath}:`, e.message);
        }
      });
    }

    // 3. Delete records from database
    const deleteResult = await Syllabus.deleteMany({});
    console.log(`Deleted ${deleteResult.deletedCount} records from MongoDB 'syllabuses' collection.`);

    // Check if any note records also reference syllabus
    const noteSyllabusDelete = await Note.deleteMany({
      $or: [
        { materialType: 'Syllabus' },
        { fileUrl: { $regex: '/uploads/syllabus/' } }
      ]
    });
    if (noteSyllabusDelete.deletedCount > 0) {
      console.log(`Also cleaned up ${noteSyllabusDelete.deletedCount} note records referring to syllabus.`);
    }

    console.log('\nAll syllabus PDFs have been successfully deleted from database and disk.');
    process.exit(0);
  } catch (err) {
    console.error('Error deleting syllabus:', err);
    process.exit(1);
  }
}

deleteAllSyllabus();
