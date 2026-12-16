import React, { useState, useEffect } from 'react';
import api from '../api';
import Notification from '../components/Notification';
import {
  Edit3,
  Search,
  BookPlus,
  User,
  Clock,
  Users,
  CheckCircle,
  RotateCcw,
  Sparkles,
  ArrowRight
} from 'lucide-react';

export default function UpdateCourse({ initialCourseId, onResetInitialCourseId, setActiveTab }) {
  const [searchId, setSearchId] = useState(initialCourseId || '');
  const [loadedCourse, setLoadedCourse] = useState(null);
  const [formData, setFormData] = useState({
    courseName: '',
    facultyName: '',
    duration: '',
    availableSeats: ''
  });

  const [notification, setNotification] = useState(null);
  const [searching, setSearching] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (initialCourseId) {
      setSearchId(initialCourseId);
      handleSearchCourse(initialCourseId);
      if (onResetInitialCourseId) onResetInitialCourseId();
    }
  }, [initialCourseId]);

  const handleSearchCourse = async (idToSearch) => {
    const id = (idToSearch || searchId).trim().toUpperCase();
    if (!id) {
      setNotification({
        type: 'error',
        message: 'Please enter a valid Course ID to search.'
      });
      return;
    }

    try {
      setSearching(true);
      setNotification(null);
      const res = await api.get(`/courses/${encodeURIComponent(id)}`);
      const course = res.data.data;
      setLoadedCourse(course);
      setFormData({
        courseName: course.courseName || '',
        facultyName: course.facultyName || '',
        duration: course.duration || '',
        availableSeats: course.availableSeats !== undefined ? course.availableSeats : ''
      });
      setFieldErrors({});
    } catch (err) {
      setLoadedCourse(null);
      setNotification({
        type: 'error',
        message: err.response?.data?.message || `Course with ID "${id}" was not found in MongoDB.`
      });
    } finally {
      setSearching(false);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateUpdateForm = () => {
    const errors = {};
    if (!formData.courseName.trim()) {
      errors.courseName = 'Course Name is mandatory';
    }
    if (!formData.facultyName.trim()) {
      errors.facultyName = 'Faculty Name is mandatory';
    }
    if (!formData.duration.trim()) {
      errors.duration = 'Duration is mandatory';
    }
    if (formData.availableSeats === '' || formData.availableSeats === null) {
      errors.availableSeats = 'Available Seats is mandatory';
    } else {
      const seats = Number(formData.availableSeats);
      if (isNaN(seats) || seats < 0 || !Number.isInteger(seats)) {
        errors.availableSeats = 'Available Seats must be a valid whole number (0 or higher)';
      }
    }
    return errors;
  };

  const handleUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!loadedCourse) return;

    const validationErrors = validateUpdateForm();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setNotification({
        type: 'error',
        message: 'Please ensure all fields are filled with valid values.'
      });
      return;
    }

    try {
      setUpdating(true);
      setNotification(null);

      const payload = {
        courseName: formData.courseName.trim(),
        facultyName: formData.facultyName.trim(),
        duration: formData.duration.trim(),
        availableSeats: Number(formData.availableSeats)
      };

      const res = await api.put(`/courses/${encodeURIComponent(loadedCourse.courseId)}`, payload);

      setLoadedCourse(res.data.data);
      setNotification({
        type: 'success',
        message: res.data.message || `Course "${loadedCourse.courseId}" has been updated successfully in MongoDB!`
      });
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update course in MongoDB.'
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleResetLoaded = () => {
    if (loadedCourse) {
      setFormData({
        courseName: loadedCourse.courseName || '',
        facultyName: loadedCourse.facultyName || '',
        duration: loadedCourse.duration || '',
        availableSeats: loadedCourse.availableSeats !== undefined ? loadedCourse.availableSeats : ''
      });
      setFieldErrors({});
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="flex items-center space-x-2.5">
        <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
          <Edit3 className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Update Course Details</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Search course by ID, review existing details, and modify information in MongoDB.
          </p>
        </div>
      </div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Search by Course ID Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
          Find Course by Course ID
        </label>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value.toUpperCase())}
              placeholder="Enter Course ID (e.g., CS101, DS303)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 uppercase transition"
            />
          </div>
          <button
            type="button"
            onClick={() => handleSearchCourse(searchId)}
            disabled={searching || !searchId.trim()}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-amber-500 hover:bg-amber-600 focus:ring-4 focus:ring-amber-200 transition shadow-sm flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            {searching ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Searching...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Search Course</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Editable Form */}
      {loadedCourse && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden animate-fadeIn">
          {/* Header indicator */}
          <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">
                  {loadedCourse.courseId}
                </span>
                <span className="text-xs text-slate-500">• Ready for modification</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-1">
                Editing: {loadedCourse.courseName}
              </h3>
            </div>
            <div className="text-xs text-slate-500">
              Registered on: {new Date(loadedCourse.createdAt).toLocaleDateString()}
            </div>
          </div>

          <form onSubmit={handleUpdateSubmit} className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Course ID (Read-only unique identifier) */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Course ID (Unique Key)
                </label>
                <input
                  type="text"
                  value={loadedCourse.courseId}
                  disabled
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm font-mono cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-400 mt-1">Course ID cannot be altered</p>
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
                    onChange={handleFormChange}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.courseName
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-amber-500 focus:ring-amber-100'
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
                    onChange={handleFormChange}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.facultyName
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-amber-500 focus:ring-amber-100'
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
                    onChange={handleFormChange}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.duration
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-amber-500 focus:ring-amber-100'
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
                    onChange={handleFormChange}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium transition focus:outline-none focus:ring-2 ${
                      fieldErrors.availableSeats
                        ? 'border-rose-300 focus:ring-rose-200 bg-rose-50/20'
                        : 'border-slate-200 focus:border-amber-500 focus:ring-amber-100'
                    }`}
                  />
                </div>
                {fieldErrors.availableSeats && (
                  <p className="text-xs text-rose-500 mt-1 font-medium">{fieldErrors.availableSeats}</p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-6 border-t border-slate-100 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={handleResetLoaded}
                disabled={updating}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition flex items-center space-x-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Revert Changes</span>
              </button>

              <button
                type="submit"
                disabled={updating}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 focus:ring-4 focus:ring-amber-200 shadow-md shadow-amber-600/20 transition flex items-center space-x-2 disabled:opacity-70"
              >
                {updating ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Saving Updates...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>Save Updated Details</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
