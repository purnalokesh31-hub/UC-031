const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const { connectDB } = require('./config/db');
const Course = require('./models/Course');
const courseRoutes = require('./routes/courseRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Database Connection & initial seed if empty
const initializeApp = async () => {
  await connectDB();

  try {
    const courseCount = await Course.countDocuments();
    if (courseCount === 0) {
      console.log('Seeding initial sample courses into MongoDB...');
      await Course.insertMany([
        {
          courseId: 'CS101',
          courseName: 'Full Stack Web Development with MERN',
          facultyName: 'Dr. Alan Turing',
          duration: '12 Weeks',
          availableSeats: 30
        },
        {
          courseId: 'CS202',
          courseName: 'Data Structures and Algorithms',
          facultyName: 'Prof. Donald Knuth',
          duration: '16 Weeks',
          availableSeats: 25
        },
        {
          courseId: 'DS303',
          courseName: 'Database Management Systems & NoSQL',
          facultyName: 'Dr. E.F. Codd',
          duration: '10 Weeks',
          availableSeats: 20
        },
        {
          courseId: 'AI404',
          courseName: 'Introduction to Artificial Intelligence',
          facultyName: 'Prof. Marvin Minsky',
          duration: '14 Weeks',
          availableSeats: 15
        }
      ]);
      console.log(' Initial sample courses seeded successfully.');
    }
  } catch (seedErr) {
    console.error('Error during sample courses seeding:', seedErr.message);
  }
};

initializeApp();

// API Routes
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);

// Base route & Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Course Registration System API is running smoothly' });
});

app.get('/', (req, res) => {
  res.send('Course Registration Management System Backend API is active.');
});

// 404 Handler for undefined routes
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found.`
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` Course Registration Management Backend Server`);
  console.log(` Server running on port ${PORT}`);
  console.log(` API URL: http://localhost:${PORT}/api/courses`);
  console.log(` Health:  http://localhost:${PORT}/api/health`);
  console.log(`=======================================================`);
});
