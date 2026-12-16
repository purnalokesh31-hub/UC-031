const express = require('express');
const router = express.Router();
const {
  registerStudent,
  getStudentEnrollments,
  getAllEnrollments
} = require('../controllers/enrollmentController');

// Routes for /api/enrollments
router.route('/')
  .post(registerStudent)
  .get(getAllEnrollments);

router.route('/:studentId')
  .get(getStudentEnrollments);

module.exports = router;
