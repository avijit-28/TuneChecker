import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Mail, Lock, User as UserIcon, Eye, EyeOff, ArrowLeft, ShieldCheck } from 'lucide-react';
import FadeContent from '../components/FadeContent/FadeContent';
import Hyperspeed from '../components/Hyperspeed/Hyperspeed';
import { AuthSideContent } from '../components/Auth/AuthSideContent';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register, error, clearError, isLoading } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [allowUpdates, setAllowUpdates] = useState(false);

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const validateInputs = () => {
    let valid = true;

    if (!fullName.trim()) {
      setNameError('Name is required.');
      valid = false;
    } else {
      setNameError(null);
    }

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

    if (password !== confirmPassword) {
      setConfirmError('Passwords do not match.');
      valid = false;
    } else {
      setConfirmError(null);
    }

    return valid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!validateInputs()) return;

    const success = await register(fullName.trim(), email.trim(), password);
    if (success) {
      navigate('/app');
    }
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

      {/* Sign-Up Split Container */}
      <div className="auth-side-container">
        {/* Left Column: Product Highlights (Hidden on mobile) */}
        <AuthSideContent />

        {/* Right Column: SignUp Card */}
        <FadeContent trigger="mount" effect="focus" blur={true} duration={0.45} initialOpacity={0}>
          <div className="auth-card" style={{ maxWidth: '460px' }}>
            {/* Back to Dashboard Link */}
            <div style={{ marginBottom: '16px' }}>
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

            <h1 style={{ fontSize: '26px', fontWeight: 700, margin: '0 0 6px 0', letterSpacing: '-0.025em' }}>
              Sign up
            </h1>
            <p style={{ fontSize: '13.5px', color: '#94A3B8', margin: '0 0 20px 0' }}>
              Create your account to start auditing sales calls
            </p>

          {/* Server Error Alert */}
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

          {/* Register Form */}
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div>
              <label
                htmlFor="register-name"
                style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#CBD5E1', marginBottom: '6px' }}
              >
                Full name
              </label>
              <div style={{ position: 'relative' }}>
                <UserIcon
                  size={16}
                  color="#64748B"
                  style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (nameError) setNameError(null);
                    clearError();
                  }}
                  placeholder="Jon Snow"
                  className={`auth-input${nameError ? ' auth-input-error' : ''}`}
                />
              </div>
              {nameError && <div style={{ fontSize: '12px', color: '#F87171', marginTop: '5px' }}>{nameError}</div>}
            </div>

            <div>
              <label
                htmlFor="register-email"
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
                  id="register-email"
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
              {emailError && <div style={{ fontSize: '12px', color: '#F87171', marginTop: '5px' }}>{emailError}</div>}
            </div>

            <div>
              <label
                htmlFor="register-password"
                style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#CBD5E1', marginBottom: '6px' }}
              >
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  color="#64748B"
                  style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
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

            <div>
              <label
                htmlFor="register-confirm"
                style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#CBD5E1', marginBottom: '6px' }}
              >
                Confirm password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  color="#64748B"
                  style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="register-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (confirmError) setConfirmError(null);
                    clearError();
                  }}
                  placeholder="Re-enter password"
                  className={`auth-input${confirmError ? ' auth-input-error' : ''}`}
                />
              </div>
              {confirmError && (
                <div style={{ fontSize: '12px', color: '#F87171', marginTop: '5px' }}>{confirmError}</div>
              )}
            </div>

            {/* Optional Updates Checkbox (from MUI SignUp template) */}
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'flex-start',
                gap: '8px',
                fontSize: '12.5px',
                color: '#94A3B8',
                cursor: 'pointer',
                userSelect: 'none',
                lineHeight: 1.4,
              }}
            >
              <input
                type="checkbox"
                checked={allowUpdates}
                onChange={(e) => setAllowUpdates(e.target.checked)}
                style={{ accentColor: '#38BDF8', width: '15px', height: '15px', marginTop: '2px', cursor: 'pointer' }}
              />
              <span>I want to receive product &amp; quality audit updates via email.</span>
            </label>

            <button type="submit" disabled={isLoading} className="auth-submit-btn" style={{ marginTop: '4px' }}>
              <span>{isLoading ? 'Creating account...' : 'Sign up'}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
            </button>
          </form>

          {/* Footer Link */}
          <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: '#94A3B8' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#38BDF8', fontWeight: 600, textDecoration: 'none' }}>
              Sign in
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
    </div>
  );
};
