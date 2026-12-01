import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Hotel,
} from 'lucide-react';
import { authService } from '../services/authService';
import styles from '../styles/Login.module.css';

const Login = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const result = await authService.login(email, password);

      if (result.success) {
        onLogin(result.user);
        navigate(`/${result.user.role}`);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError(err.message || 'An error occurred while signing in');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <aside className={styles.visual} aria-hidden="true">
        <img src={import.meta.env.BASE_URL + 'hotel-lobby.png'} alt="" />
      </aside>
      <main className={styles.main}>
        <div className={styles.card}>
          <span className={styles.mark}><Hotel size={27} aria-hidden="true" /></span>
          <header className={styles.cardHeader}>
            <p className={styles.kicker}>HotelMaster</p>
            <h1 className={styles.title}>Staff sign-in</h1>
            <p className={styles.subtitle}>Use your work email to open your workspace.</p>
          </header>

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            {error && (
              <div className={styles.error} role="alert">
                {error}
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="login-email" className={styles.label}>
                Email
              </label>
              <div className={styles.inputWrapper}>
                <Mail className={styles.inputIcon} aria-hidden />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={styles.input}
                  placeholder="ten@hotel.com"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="login-password" className={styles.label}>
                Password
              </label>
              <div className={styles.inputWrapper}>
                <Lock className={styles.inputIcon} aria-hidden />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={styles.input}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={styles.eyeButton}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button type="submit" className={styles.submit} disabled={isLoading}>
              {isLoading ? 'Signing in…' : 'Sign in'}
              {!isLoading && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default Login;
