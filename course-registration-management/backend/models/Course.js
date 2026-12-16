const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    courseId: {
      type: String,
      required: [true, 'Course ID is required'],
      unique: true,
      trim: true,
      uppercase: true
    },
    courseName: {
      type: String,
      required: [true, 'Course Name is required'],
      trim: true
    },
    facultyName: {
      type: String,
      required: [true, 'Faculty Name is required'],
      trim: true
    },
    duration: {
      type: String,
      required: [true, 'Duration is required'],
      trim: true
    },
    availableSeats: {
      type: Number,
      required: [true, 'Available Seats is required'],
      min: [0, 'Available Seats cannot be negative']
    }
  },
  {
    timestamps: true
  }
);

courseSchema.index({ courseName: 'text' });

const MongooseCourse = mongoose.models.Course || mongoose.model('Course', courseSchema);

// In-Memory Fallback Storage (active when local MongoDB service is offline)
let memoryCourses = [];

class CourseModelProxy {
  static async countDocuments() {
    if (mongoose.connection.readyState === 1) {
      return await MongooseCourse.countDocuments();
    }
    return memoryCourses.length;
  }

  static async insertMany(docs) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseCourse.insertMany(docs);
    }
    const created = docs.map((d) => ({
      _id: 'mem_' + Math.random().toString(36).substr(2, 9),
      courseId: d.courseId.toUpperCase(),
      courseName: d.courseName,
      facultyName: d.facultyName,
      duration: d.duration,
      availableSeats: Number(d.availableSeats),
      createdAt: new Date(),
      updatedAt: new Date()
    }));
    memoryCourses.push(...created);
    return created;
  }

  static find(query = {}) {
    const execute = async () => {
      if (mongoose.connection.readyState === 1) {
        return await MongooseCourse.find(query).sort({ createdAt: -1 });
      }
      let results = [...memoryCourses];

      if (query.$or) {
        results = results.filter((item) =>
          query.$or.some((condition) => {
            if (condition.courseId) return condition.courseId.test(item.courseId);
            if (condition.courseName) return condition.courseName.test(item.courseName);
            return false;
          })
        );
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
      return await MongooseCourse.findOne(query);
    }
    if (query.courseId) {
      const targetId = query.courseId.toUpperCase();
      return memoryCourses.find((c) => c.courseId === targetId) || null;
    }
    return memoryCourses[0] || null;
  }

  static async create(data) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseCourse.create(data);
    }
    const normalizedId = data.courseId.toUpperCase();
    if (memoryCourses.some((c) => c.courseId === normalizedId)) {
      const err = new Error(`E11000 duplicate key error collection: courses index: courseId_1 dup key: { courseId: "${normalizedId}" }`);
      err.code = 11000;
      throw err;
    }

    const doc = {
      _id: 'mem_' + Math.random().toString(36).substr(2, 9),
      courseId: normalizedId,
      courseName: data.courseName,
      facultyName: data.facultyName,
      duration: data.duration,
      availableSeats: Number(data.availableSeats),
      createdAt: new Date(),
      updatedAt: new Date()
    };
    memoryCourses.push(doc);
    return doc;
  }

  static async findOneAndUpdate(query, update, options = {}) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseCourse.findOneAndUpdate(query, update, options);
    }

    const normalizedId = (query.courseId || '').toUpperCase();
    const index = memoryCourses.findIndex((c) => c.courseId === normalizedId);

    if (index === -1) return null;

    const item = memoryCourses[index];

    // Check condition like availableSeats: { $gt: 0 }
    if (query.availableSeats && query.availableSeats.$gt !== undefined) {
      if (item.availableSeats <= query.availableSeats.$gt) {
        return null;
      }
    }

    // Apply updates
    if (update.$inc) {
      if (update.$inc.availableSeats) {
        item.availableSeats += update.$inc.availableSeats;
      }
    } else {
      if (update.courseName !== undefined) item.courseName = update.courseName;
      if (update.facultyName !== undefined) item.facultyName = update.facultyName;
      if (update.duration !== undefined) item.duration = update.duration;
      if (update.availableSeats !== undefined) item.availableSeats = Number(update.availableSeats);
    }

    item.updatedAt = new Date();
    return { ...item };
  }

  static async updateOne(query, update) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseCourse.updateOne(query, update);
    }
    return await this.findOneAndUpdate(query, update);
  }

  static async deleteOne(query) {
    if (mongoose.connection.readyState === 1) {
      return await MongooseCourse.deleteOne(query);
    }
    const normalizedId = (query.courseId || '').toUpperCase();
    const prevLength = memoryCourses.length;
    memoryCourses = memoryCourses.filter((c) => c.courseId !== normalizedId);
    return { deletedCount: prevLength - memoryCourses.length };
  }
}

module.exports = CourseModelProxy;
