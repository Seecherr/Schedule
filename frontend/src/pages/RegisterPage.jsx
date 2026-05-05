import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/ui/AuroraBackground';
import BlurText from '../components/ui/BlurText';
import { Combobox } from '../components/Combobox';
import { GraduationCap, BookOpen } from 'lucide-react';
import API_URL from '../config';

/* ====== Auto-Resizing Input (from ai-slop) ====== */
const AutoResizingInput = ({ value, onChange, placeholder, autoFocus, style, onKeyPress, maxLength = 40, limitWidth = 600 }) => {
    const [width, setWidth] = useState(0);
    const placeholderSpanRef = useRef(null);
    const valueSpanRef = useRef(null);

    const getFontSize = (length) => {
        if (length < 12) return '3.5rem';
        if (length < 20) return '2.5rem';
        if (length < 40) return '1.8rem';
        return '1.4rem';
    };

    const currentFontSize = getFontSize(value.length);

    useEffect(() => {
        let newWidth = 50;
        if (placeholderSpanRef.current && valueSpanRef.current) {
            const pWidth = placeholderSpanRef.current.offsetWidth;
            const vWidth = valueSpanRef.current.offsetWidth;
            const calculatedWidth = Math.max(pWidth, vWidth) + 30;
            newWidth = Math.min(calculatedWidth, limitWidth);
        }
        setWidth(newWidth);
    }, [value, placeholder, currentFontSize, limitWidth]);

    const spanStyle = {
        visibility: 'hidden', position: 'absolute', whiteSpace: 'pre',
        fontFamily: 'inherit', fontSize: currentFontSize, fontWeight: 'inherit',
        letterSpacing: 'inherit', ...style
    };

    return (
        <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
            <span ref={placeholderSpanRef} style={spanStyle}>{placeholder}</span>
            <span ref={valueSpanRef} style={spanStyle}>{value}</span>
            <input
                autoFocus={autoFocus} value={value} onChange={onChange}
                placeholder={placeholder} onKeyPress={onKeyPress} maxLength={maxLength}
                style={{
                    ...style, fontSize: currentFontSize, width: `${width}px`,
                    minWidth: '50px', maxWidth: '100%', boxSizing: 'content-box',
                    transition: 'width 0.1s ease-out, font-size 0.2s ease-out'
                }}
                className="huge-input"
            />
        </div>
    );
};

/* ====== RegisterPage (Setup Flow — no auth) ====== */
function RegisterPage() {
    // Steps: 0=Intro, 1=University, 2=Role, 3=Group or Teacher name
    const [step, setStep] = useState(0);
    const [role, setRole] = useState('student');

    // University autocomplete
    const [universityQuery, setUniversityQuery] = useState('');
    const [university, setUniversity] = useState('');
    const [uniResults, setUniResults] = useState([]);

    // Group autocomplete (students)
    const [group, setGroup] = useState('');
    const [groupResults, setGroupResults] = useState([]);

    // Teacher autocomplete
    const [teacherName, setTeacherName] = useState('');
    const [teacherResults, setTeacherResults] = useState([]);

    const navigate = useNavigate();

    // Debounced university search
    useEffect(() => {
        if (universityQuery.length < 2) { setUniResults([]); return; }
        const timeout = setTimeout(async () => {
            try {
                const res = await fetch(`${API_URL}/api/universities/search/?q=${encodeURIComponent(universityQuery)}`);
                if (res.ok) {
                    const data = await res.json();
                    setUniResults(data.map(u => ({
                        id: String(u.id || u.edbo_id),
                        name: u.name,
                        region: u.region
                    })));
                }
            } catch (e) { console.error(e); }
        }, 300);
        return () => clearTimeout(timeout);
    }, [universityQuery]);

    // Debounced group search
    useEffect(() => {
        if (group.length < 1) { setGroupResults([]); return; }
        const timeout = setTimeout(async () => {
            try {
                const res = await fetch(`${API_URL}/api/lnu/groups/?query=${encodeURIComponent(group)}`);
                if (res.ok) {
                    const data = await res.json();
                    setGroupResults(Array.isArray(data) ? data : []);
                }
            } catch (e) { console.error(e); }
        }, 300);
        return () => clearTimeout(timeout);
    }, [group]);

    // Debounced teacher search
    useEffect(() => {
        if (teacherName.length < 2) { setTeacherResults([]); return; }
        const timeout = setTimeout(async () => {
            try {
                const res = await fetch(`${API_URL}/api/lnu/teachers/?query=${encodeURIComponent(teacherName)}`);
                if (res.ok) {
                    const data = await res.json();
                    setTeacherResults(Array.isArray(data) ? data : []);
                }
            } catch (e) { console.error(e); }
        }, 300);
        return () => clearTimeout(timeout);
    }, [teacherName]);

    const handleNext = () => {
        if (step === 3) {
            // Save to localStorage and go to schedule
            const settings = {
                university: university || universityQuery,
                role,
                group: role === 'student' ? group : '',
                teacherName: role === 'teacher' ? teacherName : '',
            };
            localStorage.setItem('uni_settings', JSON.stringify(settings));
            navigate('/schedule');
        } else {
            setStep(prev => prev + 1);
        }
    };

    const handleBack = () => {
        if (step > 0) setStep(prev => prev - 1);
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') handleNext();
    };

    // Step 0: Intro
    if (step === 0) {
        return (
            <AuroraBackground>
                <div style={{
                    minHeight: '100vh', display: 'flex', flexDirection: 'column',
                    justifyContent: 'center', alignItems: 'center', textAlign: 'center',
                    padding: '6rem 2rem 2rem 2rem'
                }}>
                    <div className="animate-enter" style={{ maxWidth: '800px' }}>
                        <BlurText
                            text="Давай знайомитись"
                            delay={100} animateBy="words" direction="top"
                            className="huge-title"
                            style={{ textAlign: 'center', justifyContent: 'center' }}
                        />
                        <p style={{ fontSize: '1.5rem', color: 'var(--text-secondary)', marginBottom: '40px', marginTop: '20px' }}>
                            Налаштуємо твій розклад за 15 секунд
                        </p>
                        <button className="pill-button shiny-button" onClick={handleNext} style={{ maxWidth: '200px', margin: '0 auto' }}>
                            Почати
                        </button>
                    </div>
                </div>
            </AuroraBackground>
        );
    }

    // Steps 1-3: Split "Ping-Pong" Layout
    const isReverse = step % 2 === 0;

    return (
        <AuroraBackground>
            <div className="split-layout" style={{
                flexDirection: isReverse ? 'row-reverse' : 'row',
                background: 'transparent',
                padding: '6rem 4rem 0 4rem'
            }}>
                <div className="split-left" key={`content-${step}`} style={{
                    alignItems: isReverse ? 'flex-end' : 'flex-start',
                    flex: 1,
                    textAlign: isReverse ? 'right' : 'left',
                    justifyContent: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    padding: 0
                }}>
                    {/* Step 1: University */}
                    {step === 1 && (
                        <div className="animate-enter" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: isReverse ? 'flex-end' : 'flex-start' }}>
                            <h2 className="huge-title" style={{ textAlign: isReverse ? 'right' : 'left' }}>Твій університет</h2>
                            <Combobox
                                autoFocus
                                value={universityQuery}
                                onInputChange={(val) => { setUniversityQuery(val); setUniversity(''); }}
                                onChange={(key) => {
                                    if (key) {
                                        setUniversity(key);
                                        setUniversityQuery(key);
                                    }
                                }}
                                items={uniResults}
                                placeholder="Пошук університету..."
                                variant="huge"
                            />
                            <NavButtons onBack={handleBack} onNext={handleNext} isReverse={isReverse} />
                        </div>
                    )}

                    {/* Step 2: Role */}
                    {step === 2 && (
                        <div className="animate-enter" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: isReverse ? 'flex-end' : 'flex-start' }}>
                            <h2 className="huge-title" style={{ textAlign: isReverse ? 'right' : 'left' }}>Хто ти?</h2>
                            <p style={{ fontSize: '1.2rem', color: 'var(--text-secondary)', marginBottom: '2rem' }}>
                                Це впливає на те, який розклад ми покажемо
                            </p>
                            <div className="role-toggle" style={{ maxWidth: '400px', width: '100%' }}>
                                <button className={role === 'student' ? 'active' : ''} onClick={() => setRole('student')}>
                                    <GraduationCap style={{ width: 20, height: 20 }} /> Студент
                                </button>
                                <button className={role === 'teacher' ? 'active' : ''} onClick={() => setRole('teacher')}>
                                    <BookOpen style={{ width: 20, height: 20 }} /> Викладач
                                </button>
                            </div>
                            <NavButtons onBack={handleBack} onNext={handleNext} isReverse={isReverse} />
                        </div>
                    )}

                    {/* Step 3: Group (student) or Teacher Name (teacher) */}
                    {step === 3 && (
                        <div className="animate-enter" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: isReverse ? 'flex-end' : 'flex-start' }}>
                            {role === 'student' ? (
                                <>
                                    <h2 className="huge-title" style={{ textAlign: isReverse ? 'right' : 'left' }}>Твоя група</h2>
                                    <Combobox
                                        autoFocus
                                        value={group}
                                        onInputChange={(val) => setGroup(val)}
                                        onChange={(key) => { if (key) setGroup(key); }}
                                        items={groupResults}
                                        placeholder="Пошук групи (напр. ФЕІ-41)..."
                                        variant="huge"
                                    />
                                </>
                            ) : (
                                <>
                                    <h2 className="huge-title" style={{ textAlign: isReverse ? 'right' : 'left' }}>Знайди себе</h2>
                                    <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                                        Введіть прізвище як в розкладі деканату
                                    </p>
                                    <Combobox
                                        autoFocus
                                        value={teacherName}
                                        onInputChange={(val) => setTeacherName(val)}
                                        onChange={(key) => { if (key) setTeacherName(key); }}
                                        items={teacherResults}
                                        placeholder="Кушнір Олексій..."
                                        variant="huge"
                                    />
                                </>
                            )}
                            <NavButtons onBack={handleBack} onNext={handleNext} isReverse={isReverse} nextLabel="Готово ✨" />
                        </div>
                    )}
                </div>

                <div className="split-right" key={`visual-${step}`} style={{ flex: 1, background: 'transparent' }} />
            </div>
        </AuroraBackground>
    );
}

function NavButtons({ onBack, onNext, isReverse, nextLabel = 'Далі', disabled = false }) {
    return (
        <div style={{ marginTop: '40px', display: 'flex', gap: '20px', alignItems: 'center', justifyContent: isReverse ? 'flex-end' : 'flex-start' }}>
            <button onClick={onBack} className="send-button" style={{ background: 'transparent', color: 'var(--text-secondary)', padding: '0' }}>
                ← Назад
            </button>
            <button onClick={onNext} className="send-button shiny-button" disabled={disabled} style={{ padding: '20px 48px', fontSize: '1.2rem' }}>
                {nextLabel}
            </button>
        </div>
    );
}

export default RegisterPage;
