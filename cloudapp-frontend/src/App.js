import { useCallback, useEffect, useState } from 'react';
import './App.css';
import { api, getToken, setUnauthorizedHandler } from './api';
import AdminDashboard from './components/AdminDashboard/AdminDashboard';
import LoginPage from './components/LoginPage';
import RegisterPage from './components/RegisterPage';
import StudentDashboard from './components/StudentDashboard/StudentDashboard';

function App() {
  const [currentView, setCurrentView] = useState('login'); // 'login' | 'register' | 'student' | 'admin'
  const [currentUser, setCurrentUser] = useState(null);
  const [booting, setBooting] = useState(() => !!getToken()); // validating a saved token
  const [notice, setNotice] = useState('');

  // Pre-fill the login form after registration (email only — never keep a password around)
  const [prefilledEmail, setPrefilledEmail] = useState('');

  const enterApp = useCallback((user) => {
    setCurrentUser(user);
    setCurrentView(user.role === 'admin' ? 'admin' : 'student');
  }, []);

  const handleLogout = useCallback((message = '') => {
    api.logout();
    setCurrentUser(null);
    setCurrentView('login');
    setNotice(typeof message === 'string' ? message : '');
  }, []);

  // Restore the session from a saved JWT
  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then(enterApp)
      .catch(() => api.logout())
      .finally(() => setBooting(false));
  }, [enterApp]);

  // Any 401 from a protected endpoint (expired token) sends the user back to login
  useEffect(() => {
    setUnauthorizedHandler(() => handleLogout('Your session expired. Please log in again.'));
    return () => setUnauthorizedHandler(null);
  }, [handleLogout]);

  if (booting) {
    return <div className="app-container" aria-busy="true" />;
  }

  return (
    <div className="app-container">
      {currentView === 'login' && (
        <LoginPage
          initialEmail={prefilledEmail}
          notice={notice}
          onLoginSuccess={enterApp}
          onNavigateToRegister={() => {
            setNotice('');
            setCurrentView('register');
          }}
        />
      )}

      {currentView === 'register' && (
        <RegisterPage
          onRegisterSuccess={(user) => {
            setPrefilledEmail(user.email);
            setNotice('Account created. Please log in.');
            setCurrentView('login');
          }}
          onNavigateToLogin={() => setCurrentView('login')}
        />
      )}

      {currentView === 'student' && currentUser && (
        <StudentDashboard currentUser={currentUser} onLogout={() => handleLogout()} />
      )}

      {currentView === 'admin' && currentUser && (
        <AdminDashboard currentUser={currentUser} onLogout={() => handleLogout()} />
      )}
    </div>
  );
}

export default App;
