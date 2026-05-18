const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/event_management';
    
    console.log('🔄 Connecting to MongoDB...');
    
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000, // 10 second timeout
    });
    
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    
    // Seed admin user on first connect
    const { seedAdmin } = require('../utils/seed');
    await seedAdmin();
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    console.error('');
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.error('  MongoDB is not running or not installed!');
    console.error('');
    console.error('  OPTION 1 — Use MongoDB Atlas (FREE, no install needed):');
    console.error('  1. Go to https://www.mongodb.com/atlas/database');
    console.error('  2. Create a free account & cluster');
    console.error('  3. Click "Connect" → "Drivers" → copy the connection string');
    console.error('  4. Paste it in backend/.env as MONGODB_URI=<your-string>');
    console.error('');
    console.error('  OPTION 2 — Install MongoDB locally:');
    console.error('  https://www.mongodb.com/try/download/community');
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    process.exit(1);
  }
};

module.exports = connectDB;
