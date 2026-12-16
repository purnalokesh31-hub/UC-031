const mongoose = require('mongoose');

const enrollmentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: [true, 'Student ID is required'],
      trim: true,
      uppercase: true
    },
    studentName: {
      type: String,
      required: [true, 'Student Name is required'],
      trim: true
    },
    courseId: {
      type: String,
      required: [true, 'Course ID is required'],
      trim: true,
      uppercase: true
    },
    courseName: {
      type: String,
      required: [true, 'Course Name is required'],
      trim: true
    },
    enrolledAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

enrollmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

const MongooseEnrollment = mongoose.models.Enrollment || mongoose.model('Enrollment', enrollmentSchema);

// In-Memory Fallback Storage
let memoryEnrollments = [];

class EnrollmentModelProxy {
  static find(query = {}) {
    const execute = async () => {
      if (mongoose.connection.readyState === 1) {
        return await MongooseEnrollment.find(query).sort({ createdAt: -1 });
      }
      let results = [...memoryEnrollments];

      if (query.studentId) {
        const targetId = query.studentId.toUpperCase();
        results = results.filter((e) => e.studentId === targetId);
      }

      return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    };

    return {
      sort: () => execute(),
      then: (resolve, reject) => execute().then(resolve, reject)
    };
  }

  static async findOne(query = {}) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseEnrollment.findOne(query);
    }
    const studentId = (query.studentId || '').toUpperCase();
    const courseId = (query.courseId || '').toUpperCase();
    return memoryEnrollments.find(
      (e) => e.studentId === studentId && e.courseId === courseId
    ) || null;
  }

  static async create(data) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseEnrollment.create(data);
    }
    const sId = data.studentId.toUpperCase();
    const cId = data.courseId.toUpperCase();

    if (memoryEnrollments.some((e) => e.studentId === sId && e.courseId === cId)) {
      const err = new Error(`E11000 duplicate key error collection: enrollments index: studentId_1_courseId_1 dup key: { studentId: "${sId}", courseId: "${cId}" }`);
      err.code = 11000;
      throw err;
    }

    const doc = {
      _id: 'mem_enr_' + Math.random().toString(36).substr(2, 9),
      studentId: sId,
      studentName: data.studentName,
      courseId: cId,
      courseName: data.courseName,
      enrolledAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    memoryEnrollments.push(doc);
    return doc;
  }
}

module.exports = EnrollmentModelProxy;
