import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, Calendar, Settings } from 'lucide-react';

export function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    const settings = JSON.parse(localStorage.getItem('uni_settings') || '{}');
    const hasSetup = settings.group || settings.teacherName;

    const isActive = (path) => location.pathname === path;

    return (
        <>
            {/* Desktop Navbar */}
            <header className="hidden lg:block fixed top-0 left-0 right-0 z-50">
                <div className="mx-auto max-w-7xl px-6 py-4">
                    <nav className="bg-white/70 backdrop-blur-2xl border border-white/50 rounded-2xl shadow-[0_2px_20px_rgba(0,0,0,0.06)] px-8 py-3 flex items-center justify-between">
                        <a
                            href="/"
                            onClick={(e) => { e.preventDefault(); navigate('/'); }}
                            className="flex items-center gap-2.5 group cursor-pointer"
                        >
                            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shadow-lg shadow-indigo-500/20">
                                <Calendar className="w-4.5 h-4.5 text-white" />
                            </div>
                            <span className="text-lg font-bold text-gray-900 tracking-tight">
                                Uni<span className="text-indigo-600">Schedule</span>
                            </span>
                        </a>

                        <div className="flex items-center gap-2">
                            {hasSetup && (
                                <>
                                    <a
                                        href="/schedule"
                                        onClick={(e) => { e.preventDefault(); navigate('/schedule'); }}
                                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${isActive('/schedule')
                                            ? 'bg-gray-900 text-white'
                                            : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100/80'
                                        }`}
                                    >
                                        Розклад
                                    </a>

                                    {/* Current group/teacher pill */}
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-medium">
                                        {settings.role === 'teacher' ? '👨‍🏫' : '🎓'}
                                        <span className="max-w-[140px] truncate">{settings.group || settings.teacherName}</span>
                                    </div>

                                    <button
                                        onClick={() => { localStorage.removeItem('uni_settings'); navigate('/register'); }}
                                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                                        title="Скинути налаштування"
                                    >
                                        <Settings className="w-4 h-4" />
                                        <span className="hidden xl:inline">Скинути</span>
                                    </button>
                                </>
                            )}
                            {!hasSetup && (
                                <button
                                    onClick={() => navigate('/register')}
                                    className="px-5 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full text-sm font-bold hover:shadow-lg hover:shadow-indigo-500/25 transition-all"
                                >
                                    Почати
                                </button>
                            )}
                        </div>
                    </nav>
                </div>
            </header>

            {/* Mobile Navbar */}
            <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white/70 backdrop-blur-2xl border-b border-white/50">
                <div className="flex items-center justify-between px-4 py-3">
                    <a
                        href="/"
                        onClick={(e) => { e.preventDefault(); navigate('/'); }}
                        className="flex items-center gap-2"
                    >
                        <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
                            <Calendar className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-lg font-bold text-gray-900 tracking-tight">
                            Uni<span className="text-indigo-600">Schedule</span>
                        </span>
                    </a>

                    <button
                        onClick={() => setIsMobileOpen(!isMobileOpen)}
                        className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                        {isMobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {isMobileOpen && (
                    <div className="absolute top-full left-0 right-0 bg-white/95 backdrop-blur-2xl border-b border-gray-200/50 shadow-lg">
                        <nav className="flex flex-col p-4 gap-1">
                            {hasSetup && (
                                <>
                                    <a
                                        href="/schedule"
                                        onClick={(e) => { e.preventDefault(); navigate('/schedule'); setIsMobileOpen(false); }}
                                        className={`px-4 py-3 rounded-xl text-sm font-medium transition-colors ${isActive('/schedule') ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                                    >
                                        Розклад
                                    </a>
                                    <button
                                        onClick={() => { localStorage.removeItem('uni_settings'); navigate('/register'); setIsMobileOpen(false); }}
                                        className="px-4 py-3 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 text-left flex items-center gap-2"
                                    >
                                        <Settings className="w-4 h-4" /> Змінити налаштування
                                    </button>
                                </>
                            )}
                            {!hasSetup && (
                                <button
                                    onClick={() => { navigate('/register'); setIsMobileOpen(false); }}
                                    className="w-full py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl text-sm font-bold"
                                >
                                    Почати
                                </button>
                            )}
                        </nav>
                    </div>
                )}
            </header>
        </>
    );
}
