import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { NotificationProvider } from './context/NotificationContext';
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import TimetablePage from './pages/TimetablePage';
import { Navbar } from './components/Navbar';
import './App.css';

function ScheduleGuard({ children }) {
    const settings = JSON.parse(localStorage.getItem('uni_settings') || '{}');
    const hasSetup = settings.group || settings.teacherName;
    return hasSetup ? children : <Navigate to="/register" />;
}

function App() {
    return (
        <NotificationProvider>
            <BrowserRouter>
                <Navbar />
                <Routes>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/schedule" element={
                        <ScheduleGuard>
                            <TimetablePage />
                        </ScheduleGuard>
                    } />
                </Routes>
            </BrowserRouter>
        </NotificationProvider>
    );
}

export default App;
