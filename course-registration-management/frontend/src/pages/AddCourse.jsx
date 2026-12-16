import React, { useState } from 'react';
import api from '../api';
import Notification from '../components/Notification';
import { PlusCircle, BookPlus, User, Clock, Users, Hash, RotateCcw } from 'lucide-react';

export default function AddCourse({ onSuccessNavigation }) {
  const [formData, setFormData] = useState({
    courseId: '',
    courseName: '',
    facultyName: '',
    duration: '',
    availableSeats: ''
  });

  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'courseId' ? value.toUpperCase() : value
    }));
    // Clear specific field error upon editing
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.courseId.trim()) {
      errors.courseId = 'Course ID is required (e.g., CS101, MAT201)';
    }
    if (!formData.courseName.trim()) {
      errors.courseName = 'Course Name is required';
    }
    if (!formData.facultyName.trim()) {
      errors.facultyName = 'Faculty Name is required';
    }
    if (!formData.duration.trim()) {
      errors.duration = 'Duration is required (e.g., 12 Weeks, 45 Hours)';
    }
    if (formData.availableSeats === '' || formData.availableSeats === null) {
      errors.availableSeats = 'Available Seats is required';
    } else {
      const seats = Number(formData.availableSeats);
      if (isNaN(seats) || seats < 0 || !Number.isInteger(seats)) {
        errors.availableSeats = 'Available Seats must be a non-negative whole number';
      }
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotification(null);

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setNotification({
        type: 'error',
        message: 'Please complete all required fields with valid values.'
      });
      return;
    }

    try {
      setLoading(true);
      const payload = {
        courseId: formData.courseId.trim().toUpperCase(),
        courseName: formData.courseName.trim(),
        facultyName: formData.facultyName.trim(),
        duration: formData.duration.trim(),
        availableSeats: Number(formData.availableSeats)
      };

      const response = await api.post('/courses', payload);

      setNotification({
        type: 'success',
        message: response.data.message || `Course "${payload.courseName}" (${payload.courseId}) successfully added to MongoDB!`
      });

      // Reset form
      setFormData({
        courseId: '',
        courseName: '',
        facultyName: '',
        duration: '',
        availableSeats: ''
      });
      setFieldErrors({});

      if (onSuccessNavigation) {
        setTimeout(() => {
          onSuccessNavigation();
        }, 1800);
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.message ||
        error.message ||
        'Failed to add course. Please check your network and MongoDB connection.';
      setNotification({
        type: 'error',
        message: errorMsg
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      courseId: '',
      courseName: '',
      facultyName: '',
      duration: '',
      availableSeats: ''
    });
    setFieldErrors({});
    setNotification(null);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fadeIn">
      {/* Page Title */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
              <PlusCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Add New Course</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Register a new course into the system. All fields are mandatory and validated.
              </p>
            </div>
          </div>
        </div>
      </div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Form Container Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Course ID */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Course ID <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Hash className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    name="courseId"
                    value={formData.courseId}
                    onChange={handleChange}
                    placeholder="e.g. CS101, DS202"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.courseId
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                </div>
                {fieldErrors.courseId ? (
                  <p className="text-xs text-rose-500 mt-1 font-medium">{fieldErrors.courseId}</p>
                ) : (
                  <p className="text-[11px] text-slate-400 mt-1">Must be unique across all courses</p>
                )}
              </div>

              {/* Course Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Course Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <BookPlus className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    name="courseName"
                    value={formData.courseName}
                    onChange={handleChange}
                    placeholder="e.g. Web Architecture & MERN"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.courseName
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                </div>
                {fieldErrors.courseName && (
                  <p className="text-xs text-rose-500 mt-1 font-medium">{fieldErrors.courseName}</p>
                )}
              </div>

              {/* Faculty Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Faculty Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    name="facultyName"
                    value={formData.facultyName}
                    onChange={handleChange}
                    placeholder="e.g. Dr. Alan Turing"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.facultyName
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                </div>
                {fieldErrors.facultyName && (
                  <p className="text-xs text-rose-500 mt-1 font-medium">{fieldErrors.facultyName}</p>
                )}
              </div>

              {/* Duration */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Duration <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Clock className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    name="duration"
                    value={formData.duration}
                    onChange={handleChange}
                    placeholder="e.g. 12 Weeks, 40 Hours"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.duration
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                </div>
                {fieldErrors.duration && (
                  <p className="text-xs text-rose-500 mt-1 font-medium">{fieldErrors.duration}</p>
                )}
              </div>

              {/* Available Seats */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Available Seats <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Users className="w-4 h-4" />
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    name="availableSeats"
                    value={formData.availableSeats}
                    onChange={handleChange}
                    placeholder="e.g. 30"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.availableSeats
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                </div>
                {fieldErrors.availableSeats ? (
                  <p className="text-xs text-rose-500 mt-1 font-medium">{fieldErrors.availableSeats}</p>
                ) : (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Maximum enrollment capacity for this course. Non-negative integer.
                  </p>
                )}
              </div>
            </div>

            {/* Form Action Buttons */}
            <div className="pt-6 border-t border-slate-100 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition flex items-center space-x-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-200 shadow-md shadow-indigo-600/20 transition flex items-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>Save Course</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
