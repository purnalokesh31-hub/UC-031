const Course = require('../models/Course');

// @desc    Add a new course
// @route   POST /api/courses
exports.addCourse = async (req, res) => {
  try {
    const { courseId, courseName, facultyName, duration, availableSeats } = req.body;

    // Field presence validation
    if (!courseId || !courseName || !facultyName || !duration || availableSeats === undefined || availableSeats === null || availableSeats === '') {
      return res.status(400).json({
        success: false,
        message: 'All fields are mandatory. Please provide Course ID, Course Name, Faculty Name, Duration, and Available Seats.'
      });
    }

    const trimmedCourseId = String(courseId).trim().toUpperCase();
    const seatsNumber = Number(availableSeats);

    if (isNaN(seatsNumber) || seatsNumber < 0 || !Number.isInteger(seatsNumber)) {
      return res.status(400).json({
        success: false,
        message: 'Available seats must be a valid non-negative whole number.'
      });
    }

    // Check uniqueness of courseId
    const existingCourse = await Course.findOne({ courseId: trimmedCourseId });
    if (existingCourse) {
      return res.status(400).json({
        success: false,
        message: `Course with ID "${trimmedCourseId}" already exists. Course ID must be unique.`
      });
    }

    const newCourse = await Course.create({
      courseId: trimmedCourseId,
      courseName: String(courseName).trim(),
      facultyName: String(facultyName).trim(),
      duration: String(duration).trim(),
      availableSeats: seatsNumber
    });

    return res.status(201).json({
      success: true,
      message: 'Course added successfully!',
      data: newCourse
    });
  } catch (error) {
    console.error('Error adding course:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while adding course'
    });
  }
};

// @desc    Get all courses or search courses
// @route   GET /api/courses
exports.getCourses = async (req, res) => {
  try {
    const { search } = req.query;
    let query = {};

    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query = {
        $or: [
          { courseId: searchRegex },
          { courseName: searchRegex }
        ]
      };
    }

    const courses = await Course.find(query).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: courses.length,
      data: courses
    });
  } catch (error) {
    console.error('Error fetching courses:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while retrieving courses'
    });
  }
};

// @desc    Get single course by courseId
// @route   GET /api/courses/:courseId
exports.getCourseById = async (req, res) => {
  try {
    const searchId = req.params.courseId.trim().toUpperCase();
    const course = await Course.findOne({ courseId: searchId });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: `Course with ID "${searchId}" was not found.`
      });
    }

    return res.status(200).json({
      success: true,
      data: course
    });
  } catch (error) {
    console.error('Error fetching course by ID:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while retrieving course'
    });
  }
};

// @desc    Update course by courseId
// @route   PUT /api/courses/:courseId
exports.updateCourse = async (req, res) => {
  try {
    const searchId = req.params.courseId.trim().toUpperCase();
    const { courseName, facultyName, duration, availableSeats } = req.body;

    // Field presence validation
    if (!courseName || !facultyName || !duration || availableSeats === undefined || availableSeats === null || availableSeats === '') {
      return res.status(400).json({
        success: false,
        message: 'All fields (Course Name, Faculty Name, Duration, Available Seats) are mandatory for updating.'
      });
    }

    const seatsNumber = Number(availableSeats);
    if (isNaN(seatsNumber) || seatsNumber < 0 || !Number.isInteger(seatsNumber)) {
      return res.status(400).json({
        success: false,
        message: 'Available seats must be a valid non-negative whole number.'
      });
    }

    const updatedCourse = await Course.findOneAndUpdate(
      { courseId: searchId },
      {
        courseName: String(courseName).trim(),
        facultyName: String(facultyName).trim(),
        duration: String(duration).trim(),
        availableSeats: seatsNumber
      },
      { new: true, runValidators: true }
    );

    if (!updatedCourse) {
      return res.status(404).json({
        success: false,
        message: `Course with ID "${searchId}" not found. Cannot update.`
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Course details updated successfully!',
      data: updatedCourse
    });
  } catch (error) {
    console.error('Error updating course:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while updating course'
    });
  }
};

// @desc    Delete course by courseId
// @route   DELETE /api/courses/:courseId
exports.deleteCourse = async (req, res) => {
  try {
    const searchId = req.params.courseId.trim().toUpperCase();
    const course = await Course.findOne({ courseId: searchId });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: `Course with ID "${searchId}" does not exist. Cannot delete.`
      });
    }

    await Course.deleteOne({ courseId: searchId });

    return res.status(200).json({
      success: true,
      message: `Course "${course.courseName}" (${searchId}) has been deleted successfully!`,
      data: course
    });
  } catch (error) {
    console.error('Error deleting course:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while deleting course'
    });
  }
};
