import React, { useState, useEffect } from 'react';
import api from '../api';
import Notification from '../components/Notification';
import ConfirmModal from '../components/ConfirmModal';
import {
  Search,
  RefreshCw,
  BookOpen,
  Edit,
  Trash2,
  UserCheck,
  Plus,
  AlertCircle,
  Clock,
  User,
  Hash,
  Users
} from 'lucide-react';

export default function ViewCourses({ setActiveTab, setEditingCourseId, setDeletingCourseId }) {
  const [courses, setCourses] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Direct modal deletion from table
  const [deleteModalState, setDeleteModalState] = useState({
    isOpen: false,
    course: null,
    isDeleting: false
  });

  const fetchCourses = async (query = '') => {
    try {
      setLoading(true);
      const url = query.trim() ? `/courses?search=${encodeURIComponent(query.trim())}` : '/courses';
      const response = await api.get(url);
      setCourses(response.data.data || []);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.message || 'Failed to fetch courses from MongoDB.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses(searchTerm);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCourses(searchTerm);
  };

  const handleResetSearch = () => {
    setSearchTerm('');
    fetchCourses('');
  };

  const handleOpenDeleteModal = (course) => {
    setDeleteModalState({
      isOpen: true,
      course,
      isDeleting: false
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModalState.course) return;
    try {
      setDeleteModalState((prev) => ({ ...prev, isDeleting: true }));
      const response = await api.delete(`/courses/${deleteModalState.course.courseId}`);
      setNotification({
        type: 'success',
        message: response.data.message || `Course "${deleteModalState.course.courseName}" deleted successfully.`
      });
      setDeleteModalState({ isOpen: false, course: null, isDeleting: false });
      // Refresh list
      fetchCourses(searchTerm);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.message || 'Error occurred while deleting course.'
      });
      setDeleteModalState((prev) => ({ ...prev, isDeleting: false }));
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Course Catalog</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Browse, search, and manage registered courses in MongoDB.
              </p>
            </div>
          </div>
        </div>

        {/* Action button */}
        <button
          onClick={() => setActiveTab('add-course')}
          className="self-start md:self-auto px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Course</span>
        </button>
      </div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Search Bar & Refresh Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Course ID (e.g., CS101) or Course Name..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
            />
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition shadow-sm"
            >
              Search
            </button>
            {searchTerm && (
              <button
                type="button"
                onClick={handleResetSearch}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchCourses(searchTerm)}
              disabled={loading}
              className="p-2.5 rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
              title="Refresh course list"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
            </button>
          </div>
        </form>
      </div>

      {/* Courses Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-t-transparent mb-3"></div>
            <p className="text-sm font-medium text-slate-500">Loading courses from MongoDB...</p>
          </div>
        ) : courses.length === 0 ? (
          /* Empty state */
          <div className="p-12 text-center max-w-md mx-auto">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No Courses Found</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {searchTerm
                ? `No courses matched your query "${searchTerm}". Try a different keyword or reset search.`
                : 'There are currently no courses registered in the database.'}
            </p>
            <div className="mt-5 flex justify-center space-x-3">
              {searchTerm ? (
                <button
                  onClick={handleResetSearch}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  onClick={() => setActiveTab('add-course')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
                >
                  Add Your First Course
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-6">Course ID</th>
                  <th className="py-3.5 px-6">Course Name</th>
                  <th className="py-3.5 px-6">Faculty Name</th>
                  <th className="py-3.5 px-6">Duration</th>
                  <th className="py-3.5 px-6">Available Seats</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {courses.map((course) => {
                  const hasSeats = course.availableSeats > 0;
                  return (
                    <tr
                      key={course.courseId}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      {/* Course ID */}
                      <td className="py-4 px-6 font-mono font-bold text-indigo-700 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100">
                          {course.courseId}
                        </span>
                      </td>

                      {/* Course Name */}
                      <td className="py-4 px-6 font-semibold text-slate-900">
                        {course.courseName}
                      </td>

                      {/* Faculty Name */}
                      <td className="py-4 px-6 text-slate-600 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-slate-400" />
                          <span>{course.facultyName}</span>
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-4 px-6 text-slate-600 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <span>{course.duration}</span>
                        </div>
                      </td>

                      {/* Available Seats */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                            hasSeats
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                              hasSeats ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          {hasSeats ? `${course.availableSeats} Available` : 'Seat Full'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          {/* Register Student Shortcut */}
                          <button
                            onClick={() => {
                              setActiveTab('register-course');
                            }}
                            disabled={!hasSeats}
                            title={hasSeats ? 'Register student for this course' : 'No seats available'}
                            className={`p-2 rounded-lg transition ${
                              hasSeats
                                ? 'text-emerald-600 hover:bg-emerald-50'
                                : 'text-slate-300 cursor-not-allowed'
                            }`}
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>

                          {/* Update Course */}
                          <button
                            onClick={() => {
                              if (setEditingCourseId) setEditingCourseId(course.courseId);
                              setActiveTab('update-course');
                            }}
                            title="Edit this course"
                            className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 transition"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {/* Delete Course */}
                          <button
                            onClick={() => handleOpenDeleteModal(course)}
                            title="Delete this course"
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Table footer count */}
        {!loading && courses.length > 0 && (
          <div className="px-6 py-3 bg-slate-50/50 border-t border-slate-100 text-xs text-slate-500 flex justify-between items-center">
            <span>Showing {courses.length} {courses.length === 1 ? 'course' : 'courses'}</span>
            <span>Real-time MongoDB Sync</span>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModalState.isOpen}
        title="Confirm Course Deletion"
        message={
          deleteModalState.course ? (
            <div className="space-y-2">
              <p>Are you sure you want to permanently delete this course?</p>
              <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-100 text-xs text-slate-700">
                <p className="font-bold text-rose-900">{deleteModalState.course.courseName}</p>
                <p>Course ID: <span className="font-mono font-semibold">{deleteModalState.course.courseId}</span></p>
                <p>Faculty: {deleteModalState.course.facultyName}</p>
              </div>
              <p className="text-xs text-rose-600 font-medium">This action cannot be undone.</p>
            </div>
          ) : null
        }
        confirmText="Confirm Delete"
        cancelText="Cancel"
        isLoading={deleteModalState.isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalState({ isOpen: false, course: null, isDeleting: false })}
      />
    </div>
  );
}
