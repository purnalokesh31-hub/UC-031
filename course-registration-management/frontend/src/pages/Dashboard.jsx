import React, { useState, useEffect } from 'react';
import api from '../api';
import {
  BookOpen,
  PlusCircle,
  Edit3,
  Trash2,
  UserCheck,
  Users,
  Layers,
  ArrowRight,
  TrendingUp,
  CheckCircle,
  Clock,
  Sparkles
} from 'lucide-react';

export default function Dashboard({ setActiveTab, setEditingCourseId, setDeletingCourseId }) {
  const [stats, setStats] = useState({
    totalCourses: 0,
    totalSeats: 0,
    totalEnrollments: 0,
    coursesWithSeats: 0
  });
  const [recentCourses, setRecentCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [coursesRes, enrollmentsRes] = await Promise.all([
        api.get('/courses'),
        api.get('/enrollments').catch(() => ({ data: { data: [] } }))
      ]);

      const courses = coursesRes.data.data || [];
      const enrollments = enrollmentsRes.data.data || [];

      const totalSeats = courses.reduce((acc, c) => acc + (c.availableSeats || 0), 0);
      const coursesWithSeats = courses.filter((c) => c.availableSeats > 0).length;

      setStats({
        totalCourses: courses.length,
        totalSeats,
        totalEnrollments: enrollments.length,
        coursesWithSeats
      });

      setRecentCourses(courses.slice(0, 4));
    } catch (err) {
      console.error('Error fetching dashboard summary:', err);
    } finally {
      setLoading(false);
    }
  };

  const actionCards = [
    {
      title: 'Add Course',
      desc: 'Create and register new academic courses with mandatory validation and seat limits.',
      icon: PlusCircle,
      actionId: 'add-course',
      color: 'from-blue-500 to-indigo-600',
      badge: 'Create'
    },
    {
      title: 'View Courses',
      desc: 'Browse, search by Course ID or Name, inspect faculty, duration, and seat availability.',
      icon: BookOpen,
      actionId: 'view-courses',
      color: 'from-indigo-600 to-purple-600',
      badge: 'Search & Browse'
    },
    {
      title: 'Update Course',
      desc: 'Modify existing course details, faculty assignment, duration, and seat capacity.',
      icon: Edit3,
      actionId: 'update-course',
      color: 'from-amber-500 to-orange-600',
      badge: 'Edit'
    },
    {
      title: 'Delete Course',
      desc: 'Search course by ID, review details with safe confirmation modal before deletion.',
      icon: Trash2,
      actionId: 'delete-course',
      color: 'from-rose-500 to-red-600',
      badge: 'Remove'
    },
    {
      title: 'Register for Course',
      desc: 'Enroll students with atomic seat reduction, zero-seat locks, and duplicate prevention.',
      icon: UserCheck,
      actionId: 'register-course',
      color: 'from-emerald-500 to-teal-600',
      badge: 'Enrollment'
    }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-700 p-8 sm:p-10 text-white shadow-xl shadow-indigo-500/10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/15 text-indigo-100 text-xs font-semibold backdrop-blur-md mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>MERN Stack Architecture • Production Ready</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Course Registration Management System
          </h1>
          <p className="mt-3 text-indigo-100 text-sm sm:text-base leading-relaxed">
            Manage academic curricula, monitor real-time seat capacities, and enroll students seamlessly with atomic database safeguards.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => setActiveTab('view-courses')}
              className="px-5 py-2.5 rounded-xl font-semibold text-sm bg-white text-indigo-700 hover:bg-indigo-50 transition shadow-md"
            >
              Explore All Courses
            </button>
            <button
              onClick={() => setActiveTab('register-course')}
              className="px-5 py-2.5 rounded-xl font-semibold text-sm bg-indigo-500/40 hover:bg-indigo-500/60 text-white border border-white/20 transition backdrop-blur-md"
            >
              Register a Student
            </button>
          </div>
        </div>

        {/* Decorative background shapes */}
        <div className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>
        <div className="absolute right-32 -bottom-20 w-64 h-64 rounded-full bg-violet-400/20 blur-xl pointer-events-none"></div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Courses</span>
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl font-black text-slate-900">{stats.totalCourses}</span>
            <span className="text-xs text-emerald-600 font-semibold flex items-center">
              <TrendingUp className="w-3.5 h-3.5 mr-0.5" /> Active
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Available in catalog</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Available Seats</span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl font-black text-slate-900">{stats.totalSeats}</span>
            <span className="text-xs text-slate-500 font-medium">open spots</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">{stats.coursesWithSeats} courses have open seats</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Enrollments</span>
            <div className="p-2.5 rounded-xl bg-violet-50 text-violet-600">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl font-black text-slate-900">{stats.totalEnrollments}</span>
            <span className="text-xs text-indigo-600 font-medium">students registered</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Verified enrollments</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">System Status</span>
            <div className="p-2.5 rounded-xl bg-teal-50 text-teal-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-xl font-bold text-emerald-600">Operational</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">MongoDB & Express Online</p>
        </div>
      </div>

      {/* Main Operations Section (Five Key Dashboard Options) */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Main Dashboard Operations</h2>
            <p className="text-xs text-slate-500 mt-0.5">Quick access to all core course and enrollment workflows</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {actionCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.actionId}
                onClick={() => setActiveTab(card.actionId)}
                className="group cursor-pointer bg-white rounded-2xl p-6 border border-slate-200/80 hover:border-indigo-300 shadow-sm card-hover transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${card.color} text-white flex items-center justify-center shadow-md shadow-indigo-500/10 group-hover:scale-110 transition-transform`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {card.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-indigo-600 group-hover:text-indigo-700">
                  <span>Launch Task</span>
                  <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1.5 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick View of Courses */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Featured Courses</h3>
            <p className="text-xs text-slate-500">Recently active courses in the registration system</p>
          </div>
          <button
            onClick={() => setActiveTab('view-courses')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentCourses.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            No courses found. Click "Add Course" to create the first course!
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentCourses.map((c) => (
              <div key={c.courseId} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    {c.courseId}
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${c.availableSeats > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                    {c.availableSeats > 0 ? `${c.availableSeats} seats` : 'Full'}
                  </span>
                </div>
                <h4 className="font-bold text-sm text-slate-900 truncate" title={c.courseName}>
                  {c.courseName}
                </h4>
                <p className="text-xs text-slate-500 mt-1 truncate">By {c.facultyName}</p>
                <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-600">
                  <span>{c.duration}</span>
                  <button
                    onClick={() => {
                      if (c.availableSeats > 0) {
                        setActiveTab('register-course');
                      }
                    }}
                    disabled={c.availableSeats === 0}
                    className={`font-semibold ${c.availableSeats > 0 ? 'text-indigo-600 hover:underline' : 'text-slate-400 cursor-not-allowed'}`}
                  >
                    {c.availableSeats > 0 ? 'Enroll Now' : 'Closed'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
