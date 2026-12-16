import React, { useState, useEffect } from 'react';
import api from '../api';
import Notification from '../components/Notification';
import {
  UserCheck,
  User,
  Hash,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Users,
  Clock,
  ArrowRight,
  Sparkles
} from 'lucide-react';

export default function RegisterCourse({ setActiveTab, setViewingStudentId }) {
  const [formData, setFormData] = useState({
    studentId: '',
    studentName: '',
    courseId: ''
  });

  const [availableCourses, setAvailableCourses] = useState([]);
  const [selectedCourseInfo, setSelectedCourseInfo] = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState(null);
  const [lastRegisteredStudent, setLastRegisteredStudent] = useState(null);

  useEffect(() => {
    fetchOpenCourses();
  }, []);

  const fetchOpenCourses = async () => {
    try {
      setLoadingCourses(true);
      const res = await api.get('/courses');
      const all = res.data.data || [];
      // Requirement: Display only courses with available seats
      const open = all.filter((c) => c.availableSeats > 0);
      setAvailableCourses(open);
    } catch (err) {
      setNotification({
        type: 'error',
        message: 'Could not fetch courses from database.'
      });
    } finally {
      setLoadingCourses(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'studentId' ? value.toUpperCase() : value
    }));

    if (name === 'courseId') {
      const found = availableCourses.find((c) => c.courseId === value);
      setSelectedCourseInfo(found || null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotification(null);

    const { studentId, studentName, courseId } = formData;
    if (!studentId.trim() || !studentName.trim() || !courseId) {
      setNotification({
        type: 'error',
        message: 'All fields (Student ID, Student Name, and Course Selection) are mandatory.'
      });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        studentId: studentId.trim().toUpperCase(),
        studentName: studentName.trim(),
        courseId: courseId.trim().toUpperCase()
      };

      const res = await api.post('/enrollments', payload);

      setNotification({
        type: 'success',
        message: res.data.message || `Student ${payload.studentName} successfully registered for course!`
      });

      setLastRegisteredStudent({
        studentId: payload.studentId,
        studentName: payload.studentName,
        courseId: payload.courseId,
        courseName: selectedCourseInfo ? selectedCourseInfo.courseName : payload.courseId
      });

      // Reset form
      setFormData({
        studentId: '',
        studentName: '',
        courseId: ''
      });
      setSelectedCourseInfo(null);

      // Refresh open courses to update remaining seat numbers
      fetchOpenCourses();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to complete registration.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center space-x-2.5">
        <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
          <UserCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Student Course Registration</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enroll students into courses with atomic seat verification and duplicate prevention.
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

      {/* Success Banner Shortcut to View Registrations */}
      {lastRegisteredStudent && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 animate-fadeIn">
          <div>
            <div className="flex items-center space-x-2 text-emerald-900 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Confirmed Enrollment for {lastRegisteredStudent.studentName}</span>
            </div>
            <p className="text-xs text-emerald-700 mt-0.5">
              Course: <span className="font-semibold">{lastRegisteredStudent.courseName}</span> ({lastRegisteredStudent.courseId}) • Student ID: <span className="font-mono font-semibold">{lastRegisteredStudent.studentId}</span>
            </p>
          </div>
          <button
            onClick={() => {
              if (setViewingStudentId) setViewingStudentId(lastRegisteredStudent.studentId);
              setActiveTab('view-enrollments');
            }}
            className="self-start sm:self-auto px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition flex items-center space-x-1.5 shadow-sm"
          >
            <span>View Registrations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Registration Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Student ID */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Student ID <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Hash className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  name="studentId"
                  value={formData.studentId}
                  onChange={handleInputChange}
                  placeholder="e.g. STU1001, S2026-45"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 uppercase transition"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Unique institutional identification number</p>
            </div>

            {/* Student Name */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Student Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  name="studentName"
                  value={formData.studentName}
                  onChange={handleInputChange}
                  placeholder="e.g. John Doe, Emily Watson"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition"
                />
              </div>
            </div>

            {/* Course Selection */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Select Course <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] font-semibold text-emerald-600">
                  Only courses with available seats are displayed
                </span>
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <BookOpen className="w-4 h-4" />
                </div>
                <select
                  name="courseId"
                  value={formData.courseId}
                  onChange={handleInputChange}
                  disabled={loadingCourses}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white transition cursor-pointer"
                >
                  <option value="">
                    {loadingCourses ? '-- Loading available courses... --' : '-- Choose an eligible course --'}
                  </option>
                  {availableCourses.map((c) => (
                    <option key={c.courseId} value={c.courseId}>
                      {c.courseId} - {c.courseName} ({c.availableSeats} seat{c.availableSeats > 1 ? 's' : ''} left)
                    </option>
                  ))}
                </select>
              </div>

              {availableCourses.length === 0 && !loadingCourses && (
                <div className="p-3 mt-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>No courses currently have available seats. Check back later or add new courses.</span>
                </div>
              )}
            </div>

            {/* Selected Course Quick Summary Card */}
            {selectedCourseInfo && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 animate-fadeIn">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-400 uppercase">Selected Course Details</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {selectedCourseInfo.availableSeats} Seats Available
                  </span>
                </div>
                <h4 className="font-bold text-sm text-slate-900">{selectedCourseInfo.courseName}</h4>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>Faculty: <span className="font-semibold text-slate-800">{selectedCourseInfo.facultyName}</span></div>
                  <div>Duration: <span className="font-semibold text-slate-800">{selectedCourseInfo.duration}</span></div>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
              <button
                type="submit"
                disabled={submitting || availableCourses.length === 0}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 focus:ring-4 focus:ring-emerald-200 shadow-md shadow-emerald-600/20 transition flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Registering & Decrementing Seat...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Complete Enrollment</span>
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
