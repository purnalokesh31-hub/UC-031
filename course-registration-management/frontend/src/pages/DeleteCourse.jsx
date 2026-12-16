import React, { useState, useEffect } from 'react';
import api from '../api';
import Notification from '../components/Notification';
import ConfirmModal from '../components/ConfirmModal';
import {
  Trash2,
  Search,
  AlertTriangle,
  User,
  Clock,
  Users,
  ShieldAlert,
  Hash
} from 'lucide-react';

export default function DeleteCourse({ initialCourseId, onResetInitialCourseId, setActiveTab }) {
  const [searchId, setSearchId] = useState(initialCourseId || '');
  const [courseDetails, setCourseDetails] = useState(null);
  const [notification, setNotification] = useState(null);
  const [searching, setSearching] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (initialCourseId) {
      setSearchId(initialCourseId);
      handleSearch(initialCourseId);
      if (onResetInitialCourseId) onResetInitialCourseId();
    }
  }, [initialCourseId]);

  const handleSearch = async (idToSearch) => {
    const id = (idToSearch || searchId).trim().toUpperCase();
    if (!id) {
      setNotification({
        type: 'error',
        message: 'Please provide a Course ID to search.'
      });
      return;
    }

    try {
      setSearching(true);
      setNotification(null);
      setCourseDetails(null);

      const res = await api.get(`/courses/${encodeURIComponent(id)}`);
      setCourseDetails(res.data.data);
    } catch (err) {
      setCourseDetails(null);
      setNotification({
        type: 'error',
        message: err.response?.data?.message || `Course with ID "${id}" does not exist in MongoDB.`
      });
    } finally {
      setSearching(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!courseDetails) return;

    try {
      setIsDeleting(true);
      const res = await api.delete(`/courses/${encodeURIComponent(courseDetails.courseId)}`);

      setNotification({
        type: 'success',
        message: res.data.message || `Course "${courseDetails.courseName}" (${courseDetails.courseId}) was successfully deleted from MongoDB!`
      });

      setCourseDetails(null);
      setSearchId('');
      setIsModalOpen(false);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete course from MongoDB.'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="flex items-center space-x-2.5">
        <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
          <Trash2 className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Delete Course</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Search for a course, preview details, and delete it with a mandatory confirmation modal.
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

      {/* Course Search Box */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
          Search Course by Course ID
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
              placeholder="Enter Course ID (e.g. CS101, DS202)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100 uppercase transition"
            />
          </div>
          <button
            type="button"
            onClick={() => handleSearch(searchId)}
            disabled={searching || !searchId.trim()}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 focus:ring-4 focus:ring-rose-200 transition shadow-sm flex items-center justify-center space-x-2 disabled:opacity-50"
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
                <span>Find Course</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Course Details Card Prior to Deletion */}
      {courseDetails && (
        <div className="bg-white rounded-2xl border border-rose-200 shadow-md overflow-hidden animate-fadeIn">
          <div className="bg-rose-50/70 p-6 border-b border-rose-100 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-700">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-rose-900">Review Course Details for Deletion</h3>
                <p className="text-xs text-rose-700">
                  Verify the information below before proceeding with permanent removal.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-rose-200 text-rose-900">
              {courseDetails.courseId}
            </span>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase text-slate-400">Course Name</span>
                <p className="font-bold text-sm text-slate-900 mt-1">{courseDetails.courseName}</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase text-slate-400">Faculty Instructor</span>
                <p className="font-semibold text-sm text-slate-800 mt-1 flex items-center">
                  <User className="w-4 h-4 mr-1 text-slate-400" />
                  {courseDetails.facultyName}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase text-slate-400">Duration</span>
                <p className="font-semibold text-sm text-slate-800 mt-1 flex items-center">
                  <Clock className="w-4 h-4 mr-1 text-slate-400" />
                  {courseDetails.duration}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase text-slate-400">Available Seats</span>
                <p className="font-semibold text-sm text-slate-800 mt-1 flex items-center">
                  <Users className="w-4 h-4 mr-1 text-slate-400" />
                  {courseDetails.availableSeats} Seats
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setCourseDetails(null)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 focus:ring-4 focus:ring-rose-200 shadow-md shadow-rose-600/20 transition flex items-center space-x-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete This Course</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={isModalOpen}
        title="Confirm Permanent Deletion"
        message={
          courseDetails ? (
            <div className="space-y-3">
              <p>
                Are you sure you want to delete <span className="font-bold text-slate-900">{courseDetails.courseName}</span>?
              </p>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 font-medium">
                Course ID: <span className="font-mono font-bold">{courseDetails.courseId}</span> will be permanently erased from MongoDB.
              </div>
            </div>
          ) : null
        }
        confirmText="Yes, Delete Course"
        cancelText="No, Keep Course"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setIsModalOpen(false)}
      />
    </div>
  );
}
