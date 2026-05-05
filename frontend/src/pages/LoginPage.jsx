import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import AuroraBackground from '../components/ui/AuroraBackground';
import GradientText from '../components/ui/GradientText';
import API_URL from '../config';

function LoginPage() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const { login } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/login/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await response.json();
            if (response.ok) {
                login(data.token, data.user_id);
                navigate('/schedule');
            } else {
                setError(data.error || 'Невірний логін або пароль');
            }
        } catch (err) {
            setError('Не вдалося з\'єднатися з сервером');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuroraBackground>
            <div className="minimal-auth-container animate-enter">

                <GradientText
                    colors={['#4f46e5', '#7c3aed', '#4f46e5']}
                    animationSpeed={8}
                    showBorder={false}
                    className="huge-title"
                >
                    З поверненням
                </GradientText>
                <p>Увійди, щоб переглянути розклад</p>

                <form onSubmit={handleSubmit} className="minimal-form">
                    <input
                        className="minimal-input"
                        placeholder="Ім'я користувача"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoComplete="username"
                    />

                    <input
                        className="minimal-input"
                        type="password"
                        placeholder="Пароль"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                    />

                    {error && <div className="message-error">{error}</div>}

                    <button className="minimal-button" type="submit" disabled={loading}>
                        {loading ? 'Вхід...' : 'Увійти'}
                    </button>

                    <div style={{ textAlign: 'center', marginTop: '20px' }}>
                        <Link to="/register" style={{ color: '#4f46e5', fontWeight: '600', textDecoration: 'none', fontSize: '1rem', opacity: 0.8 }}>
                            Створити акаунт
                        </Link>
                    </div>
                </form>

            </div>
        </AuroraBackground>
    );
}

export default LoginPage;
