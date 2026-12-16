const express = require('express');
const router = express.Router();
const {
  addCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse
} = require('../controllers/courseController');

// Routes for /api/courses
router.route('/')
  .post(addCourse)
  .get(getCourses);

router.route('/:courseId')
  .get(getCourseById)
  .put(updateCourse)
  .delete(deleteCourse);

module.exports = router;
