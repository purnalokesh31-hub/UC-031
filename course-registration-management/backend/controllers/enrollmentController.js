const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');

// @desc    Register a student for a course
// @route   POST /api/enrollments
exports.registerStudent = async (req, res) => {
  try {
    const { studentId, studentName, courseId } = req.body;

    // Field validation
    if (!studentId || !studentName || !courseId) {
      return res.status(400).json({
        success: false,
        message: 'All fields are mandatory. Please provide Student ID, Student Name, and Course Selection.'
      });
    }

    const trimmedStudentId = String(studentId).trim().toUpperCase();
    const trimmedStudentName = String(studentName).trim();
    const trimmedCourseId = String(courseId).trim().toUpperCase();

    // 1. Check if course exists
    const course = await Course.findOne({ courseId: trimmedCourseId });
    if (!course) {
      return res.status(404).json({
        success: false,
        message: `Course with ID "${trimmedCourseId}" not found.`
      });
    }

    // 2. Prevent duplicate registrations by the same student for the same course
    const existingEnrollment = await Enrollment.findOne({
      studentId: trimmedStudentId,
      courseId: trimmedCourseId
    });

    if (existingEnrollment) {
      return res.status(400).json({
        success: false,
        message: `Student with ID "${trimmedStudentId}" is already registered for course "${course.courseName}" (${trimmedCourseId}). Duplicate registration is not permitted.`
      });
    }

    // 3. Atomic seat decrement operation to prevent over-enrollment / race conditions
    // Only decrements if availableSeats > 0
    const updatedCourse = await Course.findOneAndUpdate(
      { courseId: trimmedCourseId, availableSeats: { $gt: 0 } },
      { $inc: { availableSeats: -1 } },
      { new: true }
    );

    if (!updatedCourse) {
      return res.status(400).json({
        success: false,
        message: `Enrollment failed: No seats available for course "${course.courseName}" (${trimmedCourseId}).`
      });
    }

    // 4. Create enrollment record
    try {
      const enrollment = await Enrollment.create({
        studentId: trimmedStudentId,
        studentName: trimmedStudentName,
        courseId: trimmedCourseId,
        courseName: course.courseName
      });

      return res.status(201).json({
        success: true,
        message: `Registration successful! ${trimmedStudentName} has been enrolled in "${course.courseName}" (${trimmedCourseId}).`,
        data: enrollment,
        remainingSeats: updatedCourse.availableSeats
      });
    } catch (saveError) {
      // Rollback the decremented seat if enrollment creation fails
      await Course.updateOne(
        { courseId: trimmedCourseId },
        { $inc: { availableSeats: 1 } }
      );

      if (saveError.code === 11000) {
        return res.status(400).json({
          success: false,
          message: `Student "${trimmedStudentId}" is already registered for this course.`
        });
      }
      throw saveError;
    }
  } catch (error) {
    console.error('Error during student registration:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during student registration'
    });
  }
};

// @desc    Get all registrations or search by studentId
// @route   GET /api/enrollments/:studentId
exports.getStudentEnrollments = async (req, res) => {
  try {
    const studentIdParam = req.params.studentId.trim().toUpperCase();
    const enrollments = await Enrollment.find({ studentId: studentIdParam }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: enrollments.length,
      data: enrollments
    });
  } catch (error) {
    console.error('Error fetching student enrollments:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while retrieving student enrollments'
    });
  }
};

// @desc    Get all enrollments
// @route   GET /api/enrollments
exports.getAllEnrollments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: enrollments.length,
      data: enrollments
    });
  } catch (error) {
    console.error('Error fetching all enrollments:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while retrieving all enrollments'
    });
  }
};
