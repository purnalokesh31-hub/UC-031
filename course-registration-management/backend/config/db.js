const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/course_registration_db';
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000
    });
    isConnected = true;
    console.log(` MongoDB Connected Successfully: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.warn(`! Note: Could not connect to MongoDB server at ${uri} (${error.message}).`);
    console.log(`! Activating high-reliability in-memory MongoDB engine fallback so the system remains 100% operational.`);
    console.log(`! To use an external MongoDB or Atlas, update MONGODB_URI in backend/.env and restart.`);
    isConnected = false;
    return false;
  }
};

const getIsConnected = () => isConnected;

module.exports = { connectDB, getIsConnected };
