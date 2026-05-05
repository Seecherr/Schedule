import { useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/ui/AuroraBackground';
import { Calendar, Clock, Users, Search, ArrowRight, Sparkles, GraduationCap, Monitor, Smartphone } from 'lucide-react';
import { useEffect } from 'react';

function LandingPage() {
    const navigate = useNavigate();
    const settings = JSON.parse(localStorage.getItem('uni_settings') || '{}');
    const hasSetup = settings.group || settings.teacherName;

    // Scroll animation observer
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-in');
                    }
                });
            },
            { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
        );

        document.querySelectorAll('.scroll-animate').forEach((el) => {
            observer.observe(el);
        });

        return () => observer.disconnect();
    }, []);

    return (
        <div className="relative">
            <style>{`
                .scroll-animate {
                    opacity: 0;
                    transform: translateY(40px);
                    transition: opacity 0.8s ease-out, transform 0.8s ease-out;
                }
                .scroll-animate.animate-in {
                    opacity: 1;
                    transform: translateY(0);
                }
                .scroll-animate:nth-child(2) { transition-delay: 0.1s; }
                .scroll-animate:nth-child(3) { transition-delay: 0.2s; }
                .scroll-animate:nth-child(4) { transition-delay: 0.3s; }

                .cta-primary {
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .cta-primary:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 20px 40px rgba(79, 70, 229, 0.25);
                }
                .cta-secondary {
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .cta-secondary:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 12px 24px rgba(0,0,0,0.08);
                }

                .feature-card {
                    transition: transform 0.3s ease, box-shadow 0.3s ease;
                }
                .feature-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 20px 40px rgba(0,0,0,0.08);
                }

                .stat-card {
                    backdrop-filter: blur(20px);
                    -webkit-backdrop-filter: blur(20px);
                }

                .hero-badge {
                    animation: badge-glow 3s ease-in-out infinite;
                }
                @keyframes badge-glow {
                    0%, 100% { box-shadow: 0 0 20px rgba(79, 70, 229, 0.1); }
                    50% { box-shadow: 0 0 30px rgba(79, 70, 229, 0.2); }
                }

                .schedule-preview {
                    animation: float 6s ease-in-out infinite;
                }
                @keyframes float {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-12px); }
                }
            `}</style>

            <AuroraBackground>
                <div className="relative z-10">

                    {/* ====== HERO SECTION ====== */}
                    <section className="min-h-screen flex flex-col items-center justify-center pt-24 pb-20 px-6">
                        <div className="max-w-5xl text-center">

                            {/* Badge */}
                            <div className="hero-badge inline-flex items-center gap-2.5 px-5 py-2.5 bg-white/60 backdrop-blur-md border border-white/40 rounded-full text-sm font-semibold text-gray-600 mb-12">
                                <Calendar className="w-4 h-4 text-indigo-500" />
                                Розклад для студентів і викладачів
                            </div>

                            {/* Main heading */}
                            <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight text-gray-900 mb-8 leading-[0.92]">
                                Твій розклад —{' '}
                                <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                                    завжди під рукою
                                </span>
                            </h1>

                            {/* Subtitle */}
                            <p className="text-lg md:text-xl text-gray-500 leading-relaxed max-w-2xl mx-auto mb-14 font-medium">
                                Зручний перегляд розкладу занять університету.
                                Для студентів і викладачів. Пошук груп, перемикання тижнів, фільтри підгруп.
                            </p>

                            {/* CTA Buttons */}
                            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-10 w-full px-4 sm:px-0">
                                <button
                                    onClick={() => navigate(hasSetup ? '/schedule' : '/register')}
                                    className="cta-primary w-full sm:w-auto inline-flex items-center justify-center gap-3 px-10 py-4 sm:py-5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full text-lg font-bold shadow-xl"
                                >
                                    {hasSetup ? 'Мій розклад' : 'Почати безкоштовно'}
                                    <ArrowRight className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Micro-copy */}
                            <p className="text-sm text-gray-400 font-medium tracking-wide">
                                ✨ Безкоштовно • Без реклами • Працює з LNU
                            </p>
                        </div>
                    </section>

                    {/* ====== STATS ====== */}
                    <section className="py-20 px-6">
                        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                            {[
                                { value: '∞', label: 'Безкоштовних переглядів', icon: <Sparkles className="w-6 h-6 text-indigo-500" /> },
                                { value: '< 1 сек', label: 'Завантаження розкладу', icon: <Clock className="w-6 h-6 text-purple-500" /> },
                                { value: '1800+', label: 'Груп доступно', icon: <Users className="w-6 h-6 text-blue-500" /> },
                            ].map((stat, i) => (
                                <div key={i} className="scroll-animate stat-card p-8 bg-white/40 rounded-3xl border border-white/50 shadow-sm">
                                    <div className="flex justify-center mb-3">{stat.icon}</div>
                                    <div className="text-4xl md:text-5xl font-black text-gray-900 mb-2">{stat.value}</div>
                                    <div className="text-gray-500 font-medium">{stat.label}</div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* ====== FEATURES ====== */}
                    <section className="py-28 px-6">
                        <div className="max-w-5xl mx-auto">
                            <h2 className="scroll-animate text-4xl md:text-6xl font-black text-gray-900 text-center mb-6 tracking-tight">
                                Все що потрібно
                            </h2>
                            <p className="scroll-animate text-xl text-gray-500 text-center mb-20 max-w-xl mx-auto font-medium">
                                Простий і зручний інструмент для перегляду розкладу
                            </p>

                            <div className="scroll-animate grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {[
                                    {
                                        icon: <Search className="w-6 h-6 text-white" />,
                                        color: 'from-indigo-500 to-indigo-600',
                                        shadow: 'shadow-indigo-500/20',
                                        title: 'Пошук групи',
                                        desc: 'Знайди свою групу за назвою або обери зі списку факультетів'
                                    },
                                    {
                                        icon: <GraduationCap className="w-6 h-6 text-white" />,
                                        color: 'from-purple-500 to-purple-600',
                                        shadow: 'shadow-purple-500/20',
                                        title: 'Розклад викладача',
                                        desc: 'Введи прізвище викладача і переглядай його розклад занять'
                                    },
                                    {
                                        icon: <Calendar className="w-6 h-6 text-white" />,
                                        color: 'from-blue-500 to-blue-600',
                                        shadow: 'shadow-blue-500/20',
                                        title: 'Навігація тижнями',
                                        desc: 'Легко переключайся між тижнями вперед і назад'
                                    },
                                    {
                                        icon: <Users className="w-6 h-6 text-white" />,
                                        color: 'from-green-500 to-emerald-600',
                                        shadow: 'shadow-green-500/20',
                                        title: 'Фільтр підгруп',
                                        desc: 'Показуй заняття тільки для своєї підгрупи'
                                    },
                                    {
                                        icon: <Monitor className="w-6 h-6 text-white" />,
                                        color: 'from-orange-500 to-amber-600',
                                        shadow: 'shadow-orange-500/20',
                                        title: 'Зручний інтерфейс',
                                        desc: 'Сучасний дизайн з кольоровими картками для кожного типу заняття'
                                    },
                                    {
                                        icon: <Smartphone className="w-6 h-6 text-white" />,
                                        color: 'from-pink-500 to-rose-600',
                                        shadow: 'shadow-pink-500/20',
                                        title: 'Працює на телефоні',
                                        desc: 'Адаптивний дизайн — зручно і на десктопі, і на мобільному'
                                    },
                                ].map((feature, i) => (
                                    <div key={i} className="feature-card p-6 bg-white/50 backdrop-blur-sm rounded-2xl border border-white/60 shadow-sm">
                                        <div className={`w-12 h-12 bg-gradient-to-br ${feature.color} rounded-xl flex items-center justify-center mb-4 shadow-lg ${feature.shadow}`}>
                                            {feature.icon}
                                        </div>
                                        <h3 className="text-lg font-bold text-gray-900 mb-2">{feature.title}</h3>
                                        <p className="text-gray-500 text-sm leading-relaxed">{feature.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* ====== FINAL CTA ====== */}
                    <section className="scroll-animate py-32 px-6 text-center">
                        <div className="max-w-3xl mx-auto">
                            <h2 className="text-4xl md:text-6xl font-black text-gray-900 mb-8 tracking-tight leading-[0.95]">
                                Спробуй{' '}
                                <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                                    прямо зараз
                                </span>
                            </h2>
                            <p className="text-xl text-gray-500 mb-12 max-w-xl mx-auto font-medium">
                                Налаштування займає 15 секунд. Розклад — одразу.
                            </p>
                            <button
                                onClick={() => navigate(hasSetup ? '/schedule' : '/register')}
                                className="cta-primary group inline-flex items-center gap-3 px-12 py-5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full text-xl font-bold shadow-2xl"
                            >
                                {hasSetup ? 'Перейти до розкладу' : 'Налаштувати'}
                                <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
                            </button>
                        </div>
                    </section>

                </div>
            </AuroraBackground>

            {/* Footer */}
            <footer className="py-10 px-6 bg-gray-950 text-gray-400">
                <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
                            <Calendar className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-bold text-white text-lg">UniSchedule</span>
                    </div>
                    <div className="text-sm">
                        © {new Date().getFullYear()} UniSchedule. Зроблено для студентів 🎓
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default LandingPage;
