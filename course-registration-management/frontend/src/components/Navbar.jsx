import React from 'react';
import { Menu, GraduationCap, ShieldCheck, Database, RefreshCw } from 'lucide-react';

export default function Navbar({ onMenuToggle, activeTabTitle, onGlobalRefresh, isRefreshing }) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between">
      <div className="flex items-center space-x-3">
        <button
          onClick={onMenuToggle}
          className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
              Course Registration Management System
            </h2>
          </div>
          <p className="text-xs text-slate-500 hidden sm:block">
            {activeTabTitle || 'Academic Portal & Course Administration'}
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-3">
        {onGlobalRefresh && (
          <button
            onClick={onGlobalRefresh}
            disabled={isRefreshing}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 transition"
            title="Refresh System Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
            <span className="hidden md:inline">Refresh Data</span>
          </button>
        )}

        <div className="hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-semibold">
          <Database className="w-3.5 h-3.5 text-emerald-600" />
          <span>MongoDB Live</span>
        </div>
      </div>
    </header>
  );
}
