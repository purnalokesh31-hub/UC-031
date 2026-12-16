import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  BookOpen,
  Edit3,
  Trash2,
  UserCheck,
  GraduationCap,
  Sparkles,
  ClipboardList
} from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, isMobileOpen, setIsMobileOpen }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'view-courses', label: 'View Courses', icon: BookOpen, badge: 'All' },
    { id: 'add-course', label: 'Add Course', icon: PlusCircle },
    { id: 'update-course', label: 'Update Course', icon: Edit3 },
    { id: 'delete-course', label: 'Delete Course', icon: Trash2 },
    { id: 'register-course', label: 'Register for Course', icon: UserCheck, highlight: true },
    { id: 'view-enrollments', label: 'View Registrations', icon: ClipboardList }
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    if (setIsMobileOpen) setIsMobileOpen(false);
  };

  return (
    <>
      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand / Logo */}
        <div className="p-6 border-b border-slate-100 flex items-center space-x-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900 tracking-tight leading-tight text-base">
              EduEnroll
            </h1>
            <p className="text-xs text-indigo-600 font-medium">Course Management</p>
          </div>
        </div>

        {/* Navigation list */}
        <div className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Main Operations
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-all group ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                    : 'text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/70'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon
                    className={`w-5 h-5 transition-transform group-hover:scale-110 ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-600'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                {item.highlight && !isActive && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer info card */}
        <div className="p-4 m-4 rounded-2xl bg-gradient-to-br from-indigo-50 via-violet-50 to-purple-50 border border-indigo-100/80">
          <div className="flex items-center space-x-2 text-indigo-700 font-bold text-xs mb-1">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>MERN Stack System</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Atomic seat decrement & real MongoDB data integrity enabled.
          </p>
        </div>
      </aside>
    </>
  );
}
