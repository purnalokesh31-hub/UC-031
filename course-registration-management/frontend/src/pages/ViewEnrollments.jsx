import React, { useState, useEffect } from 'react';
import api from '../api';
import Notification from '../components/Notification';
import {
  ClipboardList,
  Search,
  RefreshCw,
  User,
  Hash,
  BookOpen,
  Calendar,
  AlertCircle,
  Plus
} from 'lucide-react';

export default function ViewEnrollments({ initialStudentId, setActiveTab }) {
  const [enrollments, setEnrollments] = useState([]);
  const [studentSearch, setStudentSearch] = useState(initialStudentId || '');
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    if (initialStudentId) {
      setStudentSearch(initialStudentId);
      fetchEnrollments(initialStudentId);
    } else {
      fetchEnrollments();
    }
  }, [initialStudentId]);

  const fetchEnrollments = async (studentIdFilter = '') => {
    try {
      setLoading(true);
      const queryId = studentIdFilter.trim().toUpperCase();
      const url = queryId ? `/enrollments/${encodeURIComponent(queryId)}` : '/enrollments';
      const res = await api.get(url);
      setEnrollments(res.data.data || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to retrieve enrollments from database.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEnrollments(studentSearch);
  };

  const handleClearSearch = () => {
    setStudentSearch('');
    fetchEnrollments('');
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 rounded-xl bg-violet-50 text-violet-600">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Registered Students & Courses</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Review verified student registrations and enrolled course assignments.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('register-course')}
          className="self-start md:self-auto px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>New Registration</span>
        </button>
      </div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Filter by Student ID Card */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value.toUpperCase())}
              placeholder="Search by Student ID (e.g. STU1001)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 uppercase transition"
            />
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 transition shadow-sm"
            >
              Filter
            </button>
            {studentSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
              >
                Show All
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchEnrollments(studentSearch)}
              disabled={loading}
              className="p-2.5 rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
              title="Refresh enrollments list"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-violet-600' : ''}`} />
            </button>
          </div>
        </form>
      </div>

      {/* Enrollments Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-violet-600 border-t-transparent mb-3"></div>
            <p className="text-sm font-medium text-slate-500">Loading registrations from MongoDB...</p>
          </div>
        ) : enrollments.length === 0 ? (
          <div className="p-12 text-center max-w-md mx-auto">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No Registrations Found</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {studentSearch
                ? `No course registrations found for Student ID "${studentSearch}".`
                : 'No student registrations have been recorded yet.'}
            </p>
            <div className="mt-5">
              <button
                onClick={() => setActiveTab('register-course')}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 text-white hover:bg-violet-700 transition"
              >
                Register First Student
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-6">Student ID</th>
                  <th className="py-3.5 px-6">Student Name</th>
                  <th className="py-3.5 px-6">Course ID</th>
                  <th className="py-3.5 px-6">Course Name</th>
                  <th className="py-3.5 px-6 text-right">Registration Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {enrollments.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Student ID */}
                    <td className="py-4 px-6 font-mono font-bold text-violet-700 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-100">
                        {item.studentId}
                      </span>
                    </td>

                    {/* Student Name */}
                    <td className="py-4 px-6 font-semibold text-slate-900 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <User className="w-4 h-4 text-slate-400" />
                        <span>{item.studentName}</span>
                      </div>
                    </td>

                    {/* Course ID */}
                    <td className="py-4 px-6 font-mono font-bold text-indigo-700 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100">
                        {item.courseId}
                      </span>
                    </td>

                    {/* Course Name */}
                    <td className="py-4 px-6 font-medium text-slate-800">
                      <div className="flex items-center space-x-2">
                        <BookOpen className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span>{item.courseName}</span>
                      </div>
                    </td>

                    {/* Date */}
                    <td className="py-4 px-6 text-right text-xs text-slate-500 whitespace-nowrap">
                      <div className="flex items-center justify-end space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{new Date(item.enrolledAt || item.createdAt).toLocaleDateString()}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Table footer count */}
        {!loading && enrollments.length > 0 && (
          <div className="px-6 py-3 bg-slate-50/50 border-t border-slate-100 text-xs text-slate-500 flex justify-between items-center">
            <span>Showing {enrollments.length} {enrollments.length === 1 ? 'enrollment' : 'enrollments'}</span>
            <span>Enforced Unique Index `{'{ studentId, courseId }'}`</span>
          </div>
        )}
      </div>
    </div>
  );
}
