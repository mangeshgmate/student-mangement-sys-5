import { useEffect, useState } from 'react';
import { api } from '../api';
import './AuthForm.css';

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;

const LoginPage = ({ initialEmail = '', notice = '', onLoginSuccess, onNavigateToRegister }) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialEmail) setEmail(initialEmail);
  }, [initialEmail]);

  const validateForm = () => {
    const errs = {};
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail) {
      errs.email = 'Email address or username is required.';
    } else if (trimmedEmail !== 'admin@1234' && !GMAIL_REGEX.test(trimmedEmail)) {
      errs.email = 'Please enter a valid Gmail address (e.g., student@gmail.com).';
    }

    if (!password) {
      errs.password = 'Password is required.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const user = await api.login(email.trim().toLowerCase(), password);
      onLoginSuccess(user);
    } catch (err) {
      setAuthError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-card-container">
      <div className="auth-card">
        <h2>Student Portal Login</h2>
        <p className="auth-subtitle">Sign in with your registered account details.</p>

        {notice && !authError && <div className="success-banner">{notice}</div>}
        {authError && <div className="error-banner">{authError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="login-email">Email / Username</label>
            <input
              id="login-email"
              type="text"
              className={errors.email ? 'input-error' : ''}
              placeholder="student@gmail.com or admin@1234"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className={errors.password ? 'input-error' : ''}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>

          <button type="submit" className="auth-btn" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Log In'}
          </button>
        </form>

        <p className="auth-footer">
          Don't have an account?{' '}
          <button type="button" className="link-btn" onClick={onNavigateToRegister}>
            Register here
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;