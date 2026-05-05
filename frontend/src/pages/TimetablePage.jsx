import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Calendar, Clock, User, MapPin, Loader2, AlertCircle, BookOpen, Search, X, Check, Users, EyeOff, Eye, ToggleLeft, ToggleRight, Hash, DoorOpen } from 'lucide-react';
import API_URL from '../config';
import { useNotification } from '../context/NotificationContext';

// Determine if a week offset is чисельник or знаменник
// Convention: semester starts Sept 1, week 1 = чисельник
const getWeekType = (weekOffset = 0) => {
    const now = new Date();
    const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    const semStart = new Date(year, 8, 1); // Sept 1
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) + weekOffset * 7);
    const diffWeeks = Math.floor((monday - semStart) / (7 * 24 * 60 * 60 * 1000));
    return diffWeeks % 2 === 0 ? 'чис' : 'знам';
};

const LESSON_TIMES = {
    1: '08:30–09:50', 2: '10:10–11:30', 3: '11:50–13:10',
    4: '13:30–14:50', 5: '15:05–16:25', 6: '16:40–18:00', 7: '18:10–19:30',
};
const TYPE_CONFIG = {
    'Л': { label: 'Лекція', color: 'blue', bg: 'bg-blue-50', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
    'Лаб': { label: 'Лабораторна', color: 'green', bg: 'bg-green-50', border: 'border-green-200', badge: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
    'ПрС': { label: 'Практична', color: 'purple', bg: 'bg-purple-50', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' },
};

function TimetablePage() {
    const [schedule, setSchedule] = useState([]);
    const [weekStart, setWeekStart] = useState('');
    const [weekEnd, setWeekEnd] = useState('');
    const [currentGroup, setCurrentGroup] = useState('');
    const [selectedLesson, setSelectedLesson] = useState(null);
    const { notify } = useNotification();
    const [targetGroup, setTargetGroup] = useState(''); // Group explicitly selected by user
    const [weekOffset, setWeekOffset] = useState(0);
    const [subgroupFilter, setSubgroupFilter] = useState(() => parseInt(localStorage.getItem('subgroupFilter') || '0')); // 0=All, 1, 2
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [hiddenLessons, setHiddenLessons] = useState(() => {
        try { return JSON.parse(localStorage.getItem('hiddenLessons') || '[]'); } catch { return []; }
    });
    const [showHiddenPanel, setShowHiddenPanel] = useState(false);

    // Чис/Знам mode
    const [showBothWeeks, setShowBothWeeks] = useState(() => localStorage.getItem('showBothWeeks') === 'true');
    const [secondSchedule, setSecondSchedule] = useState([]);
    const [loadingSecond, setLoadingSecond] = useState(false);

    // Room search
    const [roomSearch, setRoomSearch] = useState('');
    const [roomMode, setRoomMode] = useState(false);
    const [roomSchedule, setRoomSchedule] = useState([]);

    // Persist showBothWeeks
    useEffect(() => { localStorage.setItem('showBothWeeks', showBothWeeks); }, [showBothWeeks]);

    const fetchRoomSchedule = useCallback(async (room, offset) => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_URL}/api/timetable/room/?room=${encodeURIComponent(room)}&week_offset=${offset}`);
            const data = await res.json();
            if (res.ok) {
                setRoomSchedule(data.schedule || []);
                setWeekStart(data.week_start || '');
                setWeekEnd(data.week_end || '');
                setCurrentGroup(room);
                if (data.cached_count === 0) {
                    setError(`Немає даних для ауд. ${room}. Спочатку перегляньте розклад кількох груп/викладачів — дані про аудиторії кешуються автоматично.`);
                }
            } else {
                setError(data.error || 'Помилка');
            }
        } catch (e) {
            setError('Не вдалося завантажити розклад аудиторії');
        } finally {
            setLoading(false);
        }
    }, []);

    // Persist subgroup filter
    useEffect(() => {
        localStorage.setItem('subgroupFilter', subgroupFilter);
    }, [subgroupFilter]);

    // Persist hidden lessons
    useEffect(() => {
        localStorage.setItem('hiddenLessons', JSON.stringify(hiddenLessons));
    }, [hiddenLessons]);

    const makeLessonKey = (lesson) => `${lesson.subject}|${lesson.type}|${lesson.teacher || ''}`;

    const isLessonHidden = (lesson) => {
        const key = makeLessonKey(lesson);
        return hiddenLessons.some(h => h.key === key);
    };

    const hideLesson = (lesson, e) => {
        if (e) e.stopPropagation();
        const key = makeLessonKey(lesson);
        if (hiddenLessons.some(h => h.key === key)) return;
        setHiddenLessons(prev => [...prev, { key, subject: lesson.subject, type: lesson.type, teacher: lesson.teacher || '' }]);
        setSelectedLesson(null);
    };

    const unhideLesson = (key) => {
        setHiddenLessons(prev => prev.filter(h => h.key !== key));
    };

    // Search state
    const [isSearching, setIsSearching] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [faculties, setFaculties] = useState([]);
    const [selectedFaculty, setSelectedFaculty] = useState('0');
    const [loadingSearch, setLoadingSearch] = useState(false);

    const fetchTimetable = useCallback(async (offset, groupOverride, teacherOverride) => {
        setLoading(true);
        setError(null);
        try {
            let url = `${API_URL}/api/timetable/?week_offset=${offset}`;
            if (teacherOverride) {
                url += `&teacher=${encodeURIComponent(teacherOverride)}`;
            } else if (groupOverride) {
                url += `&group=${encodeURIComponent(groupOverride)}`;
            }

            const res = await fetch(url);
            const data = await res.json();
            if (!res.ok) {
                setError(data.error || 'Помилка завантаження');
                setSchedule([]);
                return;
            }
            setSchedule(data.schedule || []);
            setWeekStart(data.week_start || '');
            setWeekEnd(data.week_end || '');
            setCurrentGroup(data.group || data.teacher || '');
        } catch (e) {
            const msg = 'Не вдалося з\'єднатися з сервером';
            setError(msg);
            notify(msg, 'error');
            setSchedule([]);
        } finally {
            setLoading(false);
        }
    }, []);

    // Load settings from localStorage on mount
    useEffect(() => {
        const settings = JSON.parse(localStorage.getItem('uni_settings') || '{}');
        if (settings.role === 'teacher' && settings.teacherName) {
            setTargetGroup(settings.teacherName);
        } else if (settings.group) {
            setTargetGroup(settings.group);
        }
    }, []);

    // Determine if we're in teacher mode
    const settings = JSON.parse(localStorage.getItem('uni_settings') || '{}');
    const isTeacherMode = targetGroup && !targetGroup.match(/^[А-ЯІЇЄҐA-Z]{2,4}-\d/i);

    useEffect(() => {
        if (roomMode) return; // skip when in room mode
        if (!targetGroup) return;
        if (settings.role === 'teacher' && settings.teacherName === targetGroup) {
            fetchTimetable(weekOffset, '', targetGroup);
        } else {
            fetchTimetable(weekOffset, targetGroup, '');
        }
    }, [weekOffset, targetGroup, fetchTimetable, roomMode]);

    // Re-fetch room schedule when week changes in room mode
    useEffect(() => {
        if (roomMode && roomSearch.trim()) {
            fetchRoomSchedule(roomSearch.trim(), weekOffset);
        }
    }, [weekOffset, roomMode]);

    // Fetch second week for чис/знам mode
    useEffect(() => {
        if (!showBothWeeks || !targetGroup) { setSecondSchedule([]); return; }
        const fetchSecond = async () => {
            setLoadingSecond(true);
            try {
                const nextOffset = weekOffset + 1;
                let url = `${API_URL}/api/timetable/?week_offset=${nextOffset}`;
                if (settings.role === 'teacher' && settings.teacherName === targetGroup) {
                    url += `&teacher=${encodeURIComponent(targetGroup)}`;
                } else {
                    url += `&group=${encodeURIComponent(targetGroup)}`;
                }
                const res = await fetch(url);
                const data = await res.json();
                if (res.ok) setSecondSchedule(data.schedule || []);
            } catch (e) { console.error(e); }
            finally { setLoadingSecond(false); }
        };
        fetchSecond();
    }, [weekOffset, targetGroup, showBothWeeks]);

    // Fetch faculties once when searching starts
    useEffect(() => {
        const fetchFaculties = async () => {
            try {
                const res = await fetch(`${API_URL}/api/lnu/faculties/`);
                if (res.ok) {
                    const data = await res.json();
                    setFaculties(data);
                }
            } catch (e) {
                console.error("Failed to fetch faculties", e);
                notify("Не вдалося завантажити факультети", 'error');
            }
        };
        if (isSearching && faculties.length === 0) {
            fetchFaculties();
        }
    }, [isSearching, faculties.length]);

    // Search groups debounced
    useEffect(() => {
        const searchGroups = async () => {
            if (!searchQuery || searchQuery.length < 2) {
                setSearchResults([]);
                return;
            }
            setLoadingSearch(true);
            try {
                const res = await fetch(`${API_URL}/api/lnu/groups/?query=${encodeURIComponent(searchQuery)}&faculty_id=${selectedFaculty}`);
                if (res.ok) {
                    const data = await res.json();
                    setSearchResults(Array.isArray(data) ? data : (data.suggestions || []));
                }
            } catch (e) {
                console.error("Search error", e);
                notify("Помилка пошуку", 'error');
            } finally {
                setLoadingSearch(false);
            }
        };

        const timeoutId = setTimeout(searchGroups, 500);
        return () => clearTimeout(timeoutId);
    }, [searchQuery, selectedFaculty]);

    const handleGroupSelect = (groupName) => {
        setTargetGroup(groupName);
        setWeekOffset(0); // Reset to current week for new group
        setIsSearching(false);
        setSearchQuery('');
        setSearchResults([]);
    };

    const goToPrevWeek = () => setWeekOffset(prev => prev - 1);
    const goToNextWeek = () => setWeekOffset(prev => prev + 1);
    const goToCurrentWeek = () => setWeekOffset(0);

    // Parse date string dd.mm.yyyy to Date object
    const parseDate = (str) => {
        if (!str) return null;
        const [d, m, y] = str.split('.');
        return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
    };

    const todayStr = new Date().toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '.');
    // normalize today for comparison
    const todayNorm = (() => {
        const d = new Date();
        return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
    })();

    const formatWeekRange = () => {
        const start = parseDate(weekStart);
        const end = parseDate(weekEnd);
        if (!start || !end) return '';
        const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
        const s = `${start.getDate()} ${months[start.getMonth()]}`;
        const e = `${end.getDate()} ${months[end.getMonth()]} ${end.getFullYear()}`;
        return `${s} — ${e}`;
    };

    // Current week type
    const currentWeekType = getWeekType(weekOffset);
    const nextWeekType = currentWeekType === 'чис' ? 'знам' : 'чис';

    // Generate all 6 weekdays (Mon-Sat) for the week, with optional merged чис/знам
    const buildWeekDays = () => {
        const monday = parseDate(weekStart);
        if (!monday) return (roomMode ? roomSchedule : schedule); // fallback

        const dayNames = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота'];
        const days = [];
        const activeSchedule = roomMode ? roomSchedule : schedule;

        for (let i = 0; i < 6; i++) {
            const date = new Date(monday);
            date.setDate(monday.getDate() + i);
            const dateStr = `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

            // Find matching day in schedule
            const found = activeSchedule.find(d => d.date === dateStr);
            let lessons = found ? found.lessons : [];

            // For чис/знам mode: find next week's same weekday
            let mergedSlots = null;
            if (showBothWeeks && secondSchedule.length > 0) {
                const nextDate = new Date(date);
                nextDate.setDate(nextDate.getDate() + 7);
                const nextDateStr = `${String(nextDate.getDate()).padStart(2, '0')}.${String(nextDate.getMonth() + 1).padStart(2, '0')}.${nextDate.getFullYear()}`;
                const found2 = secondSchedule.find(d => d.date === nextDateStr);
                const lessons2 = found2 ? found2.lessons : [];

                // Merge by slot number (1-7)
                mergedSlots = [];
                const allSlots = new Set();
                lessons.forEach(l => allSlots.add(l.number || 0));
                lessons2.forEach(l => allSlots.add(l.number || 0));

                Array.from(allSlots).sort((a, b) => a - b).forEach(slot => {
                    const w1 = lessons.filter(l => l.number === slot);
                    const w2 = lessons2.filter(l => l.number === slot);

                    // Check if they're the same
                    const same = w1.length === w2.length &&
                        w1.every((l, idx) => w2[idx] && l.subject === w2[idx].subject && l.type === w2[idx].type);

                    if (same && w1.length > 0) {
                        // Same lesson on both weeks — show once, no label
                        w1.forEach(l => mergedSlots.push({ ...l, weekLabel: null }));
                    } else {
                        // Different — tag each with чис/знам
                        w1.forEach(l => mergedSlots.push({ ...l, weekLabel: currentWeekType }));
                        w2.forEach(l => mergedSlots.push({ ...l, weekLabel: nextWeekType }));
                    }
                });
            }

            let finalLessons = mergedSlots || lessons;

            // Filter by subgroup
            if (subgroupFilter !== 0) {
                finalLessons = finalLessons.filter(l => !l.subgroup || l.subgroup === subgroupFilter);
            }

            // Filter out hidden lessons
            finalLessons = finalLessons.filter(l => !isLessonHidden(l));

            // Filter by room (only in normal mode, room mode already has the exact filtered data)
            if (roomSearch.trim() && !roomMode) {
                finalLessons = finalLessons.filter(l => l.room && l.room.toLowerCase().includes(roomSearch.trim().toLowerCase()));
            }

            days.push({
                date: dateStr,
                day_name: dayNames[i],
                lessons: finalLessons,
                isToday: dateStr === todayNorm,
            });
        }
        return days;
    };

    return (
        <div className="min-h-screen pt-20 px-4 pb-12 bg-gray-50/50">
            <div className="max-w-5xl mx-auto">

                {/* Header */}
                <div className="flex flex-col gap-6 mb-8">
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full lg:w-auto">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl text-white shadow-lg">
                                    <Calendar className="w-7 h-7" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-bold text-gray-900">Розклад</h1>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <p className="text-sm text-gray-500">
                                            {roomMode ? 'Аудиторія:' : (isTeacherMode ? 'Викладач:' : 'Група:')} <span className="font-medium text-gray-900">{currentGroup || '...'}</span>
                                        </p>
                                        <button
                                            onClick={() => {
                                                if (roomMode) {
                                                    setRoomSearch('');
                                                    setRoomMode(false);
                                                    setRoomSchedule([]);
                                                    const settings = JSON.parse(localStorage.getItem('uni_settings') || '{}');
                                                    if (settings.role === 'teacher' && settings.teacherName === targetGroup) {
                                                        fetchTimetable(weekOffset, '', targetGroup);
                                                    } else {
                                                        fetchTimetable(weekOffset, targetGroup, '');
                                                    }
                                                } else {
                                                    setIsSearching(!isSearching);
                                                }
                                            }}
                                            className="text-xs text-indigo-600 hover:text-indigo-800 font-medium px-2 py-0.5 bg-indigo-50 rounded-md transition-colors"
                                        >
                                            {roomMode ? 'Вийти з режиму' : (isSearching ? 'Скасувати' : 'Змінити')}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Hidden lessons badge */}
                            {hiddenLessons.length > 0 && (
                                <div className="relative">
                                    <button
                                        onClick={() => setShowHiddenPanel(!showHiddenPanel)}
                                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors"
                                    >
                                        <EyeOff className="w-3.5 h-3.5" />
                                        {hiddenLessons.length} прихован{hiddenLessons.length === 1 ? 'е' : 'их'}
                                    </button>

                                    {showHiddenPanel && (
                                        <div className="absolute top-full left-0 mt-2 w-80 bg-white rounded-xl border border-gray-200 shadow-xl z-30 animate-in fade-in slide-in-from-top-2">
                                            <div className="p-3 border-b border-gray-100 flex items-center justify-between">
                                                <h4 className="text-sm font-semibold text-gray-700">Приховані предмети</h4>
                                                <button onClick={() => setShowHiddenPanel(false)} className="p-1 hover:bg-gray-100 rounded-lg">
                                                    <X className="w-4 h-4 text-gray-400" />
                                                </button>
                                            </div>
                                            <div className="p-2 max-h-64 overflow-y-auto space-y-1">
                                                {hiddenLessons.map(h => {
                                                    const conf = TYPE_CONFIG[h.type] || TYPE_CONFIG['Л'];
                                                    return (
                                                        <div key={h.key} className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-gray-50">
                                                            <div className="flex-1 min-w-0">
                                                                <div className="text-sm font-medium text-gray-800 truncate">{h.subject}</div>
                                                                <div className="flex items-center gap-2 mt-0.5">
                                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${conf.badge}`}>{conf.label}</span>
                                                                    {h.teacher && <span className="text-[10px] text-gray-400 truncate">{h.teacher}</span>}
                                                                </div>
                                                            </div>
                                                            <button
                                                                onClick={() => unhideLesson(h.key)}
                                                                className="p-1.5 hover:bg-green-50 text-gray-400 hover:text-green-600 rounded-lg transition-colors flex-shrink-0"
                                                                title="Показати"
                                                            >
                                                                <Eye className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            {hiddenLessons.length > 1 && (
                                                <div className="p-2 border-t border-gray-100">
                                                    <button
                                                        onClick={() => { setHiddenLessons([]); setShowHiddenPanel(false); }}
                                                        className="w-full text-xs text-center py-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                    >
                                                        Показати всі
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                        </div>

                        {/* Week Navigation */}
                        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                            <button onClick={goToPrevWeek} disabled={loading} className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50 shadow-sm">
                                <ChevronLeft className="w-5 h-5 text-gray-600" />
                            </button>
                            <button
                                onClick={goToCurrentWeek}
                                disabled={loading || weekOffset === 0}
                                className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700 disabled:opacity-50 shadow-sm min-w-[160px] text-center flex-1 sm:flex-none"
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <Loader2 className="w-4 h-4 animate-spin" /> Завантаження...
                                    </span>
                                ) : (
                                    formatWeekRange() || 'Цього тижня'
                                )}
                            </button>
                            <button onClick={goToNextWeek} disabled={loading} className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50 shadow-sm">
                                <ChevronRight className="w-5 h-5 text-gray-600" />
                            </button>
                        </div>
                    </div>

                    {/* Controls Bar: Чис/Знам toggle + Room search */}
                    <div className="flex flex-wrap items-center gap-3">
                        {/* Чис/Знам Toggle */}
                        <button
                            onClick={() => setShowBothWeeks(!showBothWeeks)}
                            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-all border ${
                                showBothWeeks
                                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                            }`}
                        >
                            {showBothWeeks ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                            Чис / Знам
                        </button>

                        {/* Current week type indicator */}
                        {showBothWeeks && (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 text-indigo-700">
                                Сьогодні: {getWeekType(0) === 'чис' ? '📐 Чисельник' : '📏 Знаменник'}
                            </div>
                        )}

                        {/* Room schedule mode */}
                        <div className="flex items-center gap-1.5">
                            <div className="relative">
                                <DoorOpen className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={roomSearch}
                                    onChange={(e) => setRoomSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && roomSearch.trim()) {
                                            setRoomMode(true);
                                            fetchRoomSchedule(roomSearch.trim(), weekOffset);
                                        }
                                    }}
                                    placeholder="ауд. 314/Т"
                                    className={`pl-9 pr-8 py-2 text-sm border rounded-xl w-40 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all ${
                                        roomMode ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-gray-200'
                                    }`}
                                />
                                {roomSearch && (
                                    <button onClick={() => { setRoomSearch(''); setRoomMode(false); setRoomSchedule([]); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                            {roomSearch.trim() && !roomMode && (
                                <button
                                    onClick={() => { setRoomMode(true); fetchRoomSchedule(roomSearch.trim(), weekOffset); }}
                                    className="p-2 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 transition-colors"
                                    title="Показати розклад аудиторії"
                                >
                                    <Search className="w-4 h-4" />
                                </button>
                            )}
                            {roomMode && (
                                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                                    🚪 Режим аудиторії
                                </span>
                            )}
                        </div>

                        {/* Subgroup pills (compact) */}
                        <div className="flex bg-white border border-gray-200 p-0.5 rounded-lg ml-auto">
                            {[0, 1, 2].map(sg => (
                                <button
                                    key={sg}
                                    onClick={() => setSubgroupFilter(sg)}
                                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-all ${subgroupFilter === sg
                                        ? 'bg-gray-900 text-white shadow-sm'
                                        : 'text-gray-500 hover:text-gray-700'
                                    }`}
                                >
                                    {sg === 0 ? 'Всі' : `Підгр. ${sg}`}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Group Search Panel */}
                    {isSearching && (
                        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm animate-in fade-in slide-in-from-top-2">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-semibold text-gray-700">Пошук групи</h3>
                                <button
                                    onClick={() => setIsSearching(false)}
                                    className="p-1 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <select
                                    value={selectedFaculty}
                                    onChange={(e) => setSelectedFaculty(e.target.value)}
                                    className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 sm:w-1/3"
                                >
                                    <option value="0">Всі факультети</option>
                                    {faculties.map(f => (
                                        <option key={f.id} value={f.id}>{f.name}</option>
                                    ))}
                                </select>

                                {/* Subgroup Selector Integrated */}
                                <div className="flex bg-gray-50 border border-gray-200 p-1 rounded-lg sm:w-auto">
                                    {[0, 1, 2].map(sg => (
                                        <button
                                            key={sg}
                                            onClick={() => setSubgroupFilter(sg)}
                                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all flex-1 sm:flex-none whitespace-nowrap ${subgroupFilter === sg
                                                ? 'bg-white text-indigo-700 shadow-sm border border-gray-100'
                                                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                                                }`}
                                        >
                                            {sg === 0 ? 'Вся' : `${sg} пг.`}
                                        </button>
                                    ))}
                                </div>
                                <div className="relative flex-1">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Search className="h-4 w-4 text-gray-400" />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Введіть назву групи (наприклад, ФеІ-13)..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-9 w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                        autoFocus
                                    />
                                    {loadingSearch && (
                                        <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                                            <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {searchResults.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {searchResults.map((g) => (
                                        <button
                                            key={g.id}
                                            onClick={() => handleGroupSelect(g.name)}
                                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm rounded-lg transition-colors flex items-center gap-1.5"
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                            {g.name}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {searchQuery.length >= 2 && searchResults.length === 0 && !loadingSearch && (
                                <p className="mt-3 text-sm text-gray-500">Груп не знайдено</p>
                            )}
                        </div>
                    )}
                </div>

                {/* Error State */}
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-4">
                        <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold text-red-800">Не вдалося завантажити розклад</p>
                            <p className="text-red-600 text-sm mt-1">{error}</p>
                        </div>
                    </div>
                )}

                {/* Loading State */}
                {loading && !error && (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {[...Array(6)].map((_, i) => (
                            <div key={i} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm animate-pulse">
                                <div className="h-5 bg-gray-200 rounded w-28 mb-4" />
                                <div className="space-y-3">
                                    <div className="h-16 bg-gray-100 rounded-xl" />
                                    <div className="h-16 bg-gray-100 rounded-xl" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Schedule Grid */}
                {!loading && !error && (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {buildWeekDays().map((day) => (
                            <div
                                key={day.date}
                                className={`bg-white rounded-2xl border shadow-sm transition-all ${day.isToday
                                    ? 'border-indigo-300 ring-2 ring-indigo-100 shadow-indigo-100/50'
                                    : 'border-gray-200'
                                    }`}
                            >
                                {/* Day Header */}
                                <div className={`px-5 py-3.5 border-b flex items-center justify-between ${day.isToday ? 'border-indigo-200 bg-indigo-50/50' : 'border-gray-100'
                                    }`}>
                                    <div className="flex items-center gap-2.5">
                                        {day.isToday && <div className="w-2.5 h-2.5 bg-indigo-500 rounded-full animate-pulse" />}
                                        <span className={`font-bold ${day.isToday ? 'text-indigo-900' : 'text-gray-900'}`}>
                                            {day.day_name}
                                        </span>
                                    </div>
                                    <span className={`text-xs font-medium ${day.isToday ? 'text-indigo-600' : 'text-gray-400'}`}>
                                        {day.date}
                                    </span>
                                </div>

                                {/* Lessons */}
                                <div className="p-3">
                                    {day.lessons.length === 0 ? (
                                        <div className="py-8 text-center">
                                            <BookOpen className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                                            <p className="text-sm text-gray-400">Немає занять</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            {day.lessons.map((lesson, idx) => {
                                                const conf = TYPE_CONFIG[lesson.type] || TYPE_CONFIG['Л'];
                                                return (
                                                    <div
                                                        key={idx}
                                                        onClick={() => setSelectedLesson(lesson)}
                                                        className={`flex rounded-xl border ${conf.bg} ${conf.border} transition-all hover:shadow-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98] group/card relative overflow-hidden`}
                                                    >
                                                        {/* Lesson number */}
                                                        {lesson.number > 0 && (
                                                            <div className="flex flex-col items-center justify-center px-3 border-r border-black/5 min-w-[44px]">
                                                                <span className="text-lg font-black text-gray-400">{lesson.number}</span>
                                                            </div>
                                                        )}

                                                        <div className="flex-1 p-3 relative">
                                                            <button
                                                                onClick={(e) => hideLesson(lesson, e)}
                                                                className="absolute top-1.5 right-1.5 p-1 rounded-md opacity-0 group-hover/card:opacity-100 hover:bg-black/5 transition-all text-gray-400 hover:text-gray-600"
                                                                title="Сховати предмет"
                                                            >
                                                                <EyeOff className="w-3.5 h-3.5" />
                                                            </button>

                                                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                                                <h4 className="text-sm font-semibold text-gray-900 leading-snug flex-1">{lesson.subject}</h4>
                                                                <div className="flex items-center gap-1 flex-shrink-0">
                                                                    {/* Чис/Знам badge */}
                                                                    {lesson.weekLabel && (
                                                                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                                                            lesson.weekLabel === 'чис'
                                                                                ? 'bg-teal-100 text-teal-700 border border-teal-200'
                                                                                : 'bg-orange-100 text-orange-700 border border-orange-200'
                                                                        }`}>
                                                                            {lesson.weekLabel === 'чис' ? '📐 Чис' : '📏 Знам'}
                                                                        </span>
                                                                    )}
                                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${conf.badge}`}>
                                                                        {conf.label}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                                                {lesson.time && (
                                                                    <span className="flex items-center gap-1 text-xs text-gray-500">
                                                                        <Clock className="w-3 h-3" /> {lesson.time}
                                                                    </span>
                                                                )}
                                                                {lesson.group && (
                                                                    <span className="flex items-center gap-1 text-xs font-medium text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                                                                        <Users className="w-3 h-3" /> {lesson.group}
                                                                    </span>
                                                                )}
                                                                {lesson.teacher && (
                                                                    <span className="flex items-center gap-1 text-xs text-gray-500">
                                                                        <User className="w-3 h-3" /> {lesson.teacher}
                                                                    </span>
                                                                )}
                                                                {lesson.room && !roomMode && (
                                                                    <span className="flex items-center gap-1 text-xs text-gray-500">
                                                                        <MapPin className="w-3 h-3" /> ауд. {lesson.room}
                                                                    </span>
                                                                )}
                                                                {lesson.subgroup && (
                                                                    <span className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 ml-auto">
                                                                        <Users className="w-3 h-3" /> Підгр. {lesson.subgroup}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Legend */}
                {!loading && !error && (
                    <div className="mt-6 flex items-center justify-center gap-6 text-xs text-gray-500">
                        {Object.entries(TYPE_CONFIG).map(([key, conf]) => (
                            <span key={key} className="flex items-center gap-1.5">
                                <span className={`w-2.5 h-2.5 rounded-full ${conf.dot}`} />
                                {conf.label}
                            </span>
                        ))}
                    </div>
                )}
            </div>
            {/* Lesson Details Modal */}
            {selectedLesson && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
                        <div className="p-6">
                            <div className="flex items-start justify-between mb-4">
                                <div className={`p-3 rounded-xl ${TYPE_CONFIG[selectedLesson.type]?.bg || 'bg-gray-100'} ${TYPE_CONFIG[selectedLesson.type]?.text || 'text-gray-900'}`}>
                                    <BookOpen className={`w-6 h-6 ${TYPE_CONFIG[selectedLesson.type]?.color ? `text-${TYPE_CONFIG[selectedLesson.type].color}-600` : 'text-gray-600'}`} />
                                </div>
                                <button onClick={() => setSelectedLesson(null)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                                    <X className="w-5 h-5 text-gray-400" />
                                </button>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">{selectedLesson.subject}</h3>
                            <div className="flex flex-wrap gap-2 mb-4">
                                <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${TYPE_CONFIG[selectedLesson.type]?.badge}`}>
                                    {TYPE_CONFIG[selectedLesson.type]?.label || selectedLesson.type}
                                </span>
                                {selectedLesson.time && (
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-gray-100 text-gray-600 flex items-center gap-1">
                                        <Clock className="w-3 h-3" /> {selectedLesson.time}
                                    </span>
                                )}
                            </div>

                            <div className="space-y-3 mb-6">
                                {selectedLesson.teacher && (
                                    <div className="flex items-center gap-3 text-sm text-gray-600">
                                        <User className="w-4 h-4 text-gray-400" />
                                        <span>{selectedLesson.teacher}</span>
                                    </div>
                                )}
                                {selectedLesson.room && (
                                    <div className="flex items-center gap-3 text-sm text-gray-600">
                                        <MapPin className="w-4 h-4 text-gray-400" />
                                        <span>Аудиторія {selectedLesson.room}</span>
                                    </div>
                                )}
                                {selectedLesson.subgroup && (
                                    <div className="flex items-center gap-3 text-sm text-gray-600">
                                        <Users className="w-4 h-4 text-gray-400" />
                                        <span>Підгрупа {selectedLesson.subgroup}</span>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    onClick={() => setSelectedLesson(null)}
                                    className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors"
                                >
                                    Закрити
                                </button>
                                <button
                                    onClick={() => hideLesson(selectedLesson)}
                                    className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                                >
                                    <EyeOff className="w-4 h-4" />
                                    Сховати
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default TimetablePage;
