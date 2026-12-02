import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { Mail, Lock, Eye, EyeOff, ArrowLeft, ShieldCheck } from 'lucide-react';
import FadeContent from '../components/FadeContent/FadeContent';
import Hyperspeed from '../components/Hyperspeed/Hyperspeed';
import { AuthSideContent } from '../components/Auth/AuthSideContent';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, error, clearError, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const validateInputs = () => {
    let valid = true;
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
      setEmailError('Please enter a valid email address.');
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!password || password.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      valid = false;
    } else {
      setPasswordError(null);
    }
    return valid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!validateInputs()) return;

    const success = await login(email.trim(), password);
    if (success) {
      navigate('/app');
    }
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || !/\S+@\S+\.\S+/.test(resetEmail.trim())) return;
    setResetSent(true);
  };

  return (
    <div className="auth-root">
      {/* Interactive 3D Hyperspeed Background */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 1, overflow: 'hidden' }}>
        <Hyperspeed
          curve="winding"
          curvature={0.85}
          speed={0.85}
          boost={2.5}
          fov={90}
          boostFov={125}
          lanes={3}
          roadWidth={10}
          medianWidth={2}
          density={30}
          trailLength={1}
          lightSize={0.95}
          poles={16}
          dust={70}
          glow={0.5}
          reflections={0.4}
          roadOpacity={0.08}
          steer={0.25}
          tailColors={['#d856bf', '#6750a2', '#c247ac']}
          headColors={['#03b3c3', '#0e5ea5', '#324555']}
          poleColors={['#03b3c3']}
          interactive={false}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(circle at 50% 45%, rgba(5, 4, 9, 0.55) 0%, rgba(5, 4, 9, 0.82) 75%, rgba(5, 4, 9, 0.94) 100%)',
          }}
        />
      </div>

      {/* Sign-In-Side Split Container */}
      <div className="auth-side-container">
        {/* Left Column: Product Highlights (Hidden on mobile) */}
        <AuthSideContent />

        {/* Right Column: Sign-In Card */}
        <FadeContent trigger="mount" effect="focus" blur={true} duration={0.45} initialOpacity={0}>
          <div className="auth-card">
            {/* Back to Dashboard Link */}
            <div style={{ marginBottom: '18px' }}>
              <Link
                to="/"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#94A3B8',
                  textDecoration: 'none',
                }}
              >
                <ArrowLeft size={15} />
                <span>Back to Dashboard</span>
              </Link>
            </div>

            {/* Card Heading */}
            <div style={{ marginBottom: '22px' }}>
              <h1 style={{ fontSize: '26px', fontWeight: 700, margin: '0 0 6px 0', letterSpacing: '-0.025em' }}>
                Sign in
              </h1>
              <p style={{ fontSize: '13.5px', color: '#94A3B8', margin: 0 }}>
                Access your TuneChecker call audit workspace
              </p>
            </div>

            {/* Server Error Banner */}
            {error && (
              <div
                style={{
                  padding: '11px 14px',
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '10px',
                  color: '#FCA5A5',
                  fontSize: '13px',
                  marginBottom: '18px',
                }}
              >
                {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label
                  htmlFor="login-email"
                  style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#CBD5E1', marginBottom: '6px' }}
                >
                  Email
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail
                    size={16}
                    color="#64748B"
                    style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                      clearError();
                    }}
                    placeholder="your@email.com"
                    className={`auth-input${emailError ? ' auth-input-error' : ''}`}
                  />
                </div>
                {emailError && (
                  <div style={{ fontSize: '12px', color: '#F87171', marginTop: '5px' }}>{emailError}</div>
                )}
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '6px',
                  }}
                >
                  <label
                    htmlFor="login-password"
                    style={{ fontSize: '13px', fontWeight: 600, color: '#CBD5E1' }}
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetSent(false);
                      setForgotOpen(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#38BDF8',
                      fontSize: '12.5px',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    Forgot your password?
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={16}
                    color="#64748B"
                    style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                      clearError();
                    }}
                    placeholder="••••••"
                    className={`auth-input${passwordError ? ' auth-input-error' : ''}`}
                    style={{ paddingRight: '42px' }}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#64748B',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && (
                  <div style={{ fontSize: '12px', color: '#F87171', marginTop: '5px' }}>{passwordError}</div>
                )}
              </div>

              {/* Remember me */}
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  color: '#CBD5E1',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ accentColor: '#38BDF8', width: '15px', height: '15px', cursor: 'pointer' }}
                />
                <span>Remember me</span>
              </label>

              <button type="submit" disabled={isLoading} className="auth-submit-btn" style={{ marginTop: '4px' }}>
                <span>{isLoading ? 'Signing in...' : 'Sign in'}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
              </button>
            </form>

            {/* Footer Link */}
            <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: '#94A3B8' }}>
              Don&apos;t have an account?{' '}
              <Link to="/register" style={{ color: '#38BDF8', fontWeight: 600, textDecoration: 'none' }}>
                Sign up
              </Link>
            </div>

            <div
              style={{
                textAlign: 'center',
                marginTop: '18px',
                paddingTop: '16px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                fontSize: '11px',
                color: '#64748B',
              }}
            >
              <ShieldCheck size={14} color="#10B981" />
              <span>PostgreSQL &amp; JWT Auth Protected</span>
            </div>
          </div>
        </FadeContent>
      </div>

      {/* Forgot Password Modal (MUI ForgotPassword pattern) */}
      {forgotOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(14px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 1000,
          }}
          onClick={() => setForgotOpen(false)}
        >
          <div
            className="auth-card"
            style={{ maxWidth: '420px', padding: '26px 26px 22px 26px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Reset password</h2>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#CBD5E1',
                  cursor: 'pointer',
                }}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={16} />
              </button>
            </div>

            {resetSent ? (
              <div>
                <p style={{ fontSize: '13.5px', color: '#34D399', lineHeight: 1.55, margin: '0 0 18px 0' }}>
                  If an account exists for <strong>{resetEmail}</strong>, a password reset link has been queued.
                </p>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="auth-submit-btn"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <p style={{ fontSize: '13px', color: '#94A3B8', lineHeight: 1.55, margin: 0 }}>
                  Enter your account&apos;s email address, and we&apos;ll send you a link to reset your password.
                </p>
                <div style={{ position: 'relative' }}>
                  <Mail
                    size={16}
                    color="#64748B"
                    style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Email address"
                    className="auth-input"
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    style={{
                      padding: '9px 16px',
                      background: 'rgba(255, 255, 255, 0.06)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: '9999px',
                      color: '#CBD5E1',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: '9px 18px',
                      background: '#38BDF8',
                      border: 'none',
                      borderRadius: '9999px',
                      color: '#030712',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Continue
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
