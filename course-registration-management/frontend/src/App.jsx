import React, { useState } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import AddCourse from './pages/AddCourse';
import ViewCourses from './pages/ViewCourses';
import UpdateCourse from './pages/UpdateCourse';
import DeleteCourse from './pages/DeleteCourse';
import RegisterCourse from './pages/RegisterCourse';
import ViewEnrollments from './pages/ViewEnrollments';
import './App.css';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState('');
  const [deletingCourseId, setDeletingCourseId] = useState('');
  const [viewingStudentId, setViewingStudentId] = useState('');
  const [globalRefreshKey, setGlobalRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const tabTitles = {
    dashboard: 'Academic Overview & Analytics',
    'view-courses': 'View & Search Courses',
    'add-course': 'Add New Course Record',
    'update-course': 'Update Existing Course',
    'delete-course': 'Remove Course Record',
    'register-course': 'Student Course Enrollment',
    'view-enrollments': 'Student Enrollment Directory'
  };

  const handleGlobalRefresh = () => {
    setIsRefreshing(true);
    setGlobalRefreshKey((prev) => prev + 1);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 600);
  };

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            key={`dashboard-${globalRefreshKey}`}
            setActiveTab={setActiveTab}
            setEditingCourseId={setEditingCourseId}
            setDeletingCourseId={setDeletingCourseId}
          />
        );
      case 'add-course':
        return (
          <AddCourse
            key={`add-${globalRefreshKey}`}
            onSuccessNavigation={() => setActiveTab('view-courses')}
          />
        );
      case 'view-courses':
        return (
          <ViewCourses
            key={`view-${globalRefreshKey}`}
            setActiveTab={setActiveTab}
            setEditingCourseId={setEditingCourseId}
            setDeletingCourseId={setDeletingCourseId}
          />
        );
      case 'update-course':
        return (
          <UpdateCourse
            key={`update-${editingCourseId}-${globalRefreshKey}`}
            initialCourseId={editingCourseId}
            onResetInitialCourseId={() => setEditingCourseId('')}
            setActiveTab={setActiveTab}
          />
        );
      case 'delete-course':
        return (
          <DeleteCourse
            key={`delete-${deletingCourseId}-${globalRefreshKey}`}
            initialCourseId={deletingCourseId}
            onResetInitialCourseId={() => setDeletingCourseId('')}
            setActiveTab={setActiveTab}
          />
        );
      case 'register-course':
        return (
          <RegisterCourse
            key={`register-${globalRefreshKey}`}
            setActiveTab={setActiveTab}
            setViewingStudentId={setViewingStudentId}
          />
        );
      case 'view-enrollments':
        return (
          <ViewEnrollments
            key={`enrollments-${viewingStudentId}-${globalRefreshKey}`}
            initialStudentId={viewingStudentId}
            setActiveTab={setActiveTab}
          />
        );
      default:
        return <Dashboard setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        <Navbar
          onMenuToggle={() => setIsMobileOpen(!isMobileOpen)}
          activeTabTitle={tabTitles[activeTab]}
          onGlobalRefresh={handleGlobalRefresh}
          isRefreshing={isRefreshing}
        />

        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          {renderActivePage()}
        </main>

        <footer className="py-5 px-8 text-center border-t border-slate-200/80 text-xs text-slate-500 bg-white/50">
          <p>Course Registration Management System • Full-Stack MERN Implementation (Express + MongoDB + React)</p>
        </footer>
      </div>
    </div>
  );
}
