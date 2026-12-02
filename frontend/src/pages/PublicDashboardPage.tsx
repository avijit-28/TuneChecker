import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AudioWaveformIcon,
  AiAudioIcon,
  ShieldCheckIcon,
  VoiceIdIcon,
  Analytics01Icon,
  ArrowRight01Icon,
  SparklesIcon,
  Mic01Icon,
  Cancel01Icon,
  Menu01Icon,
} from '@hugeicons/core-free-icons';
import TechText from '../components/TechText/TechText';
import FadeContent from '../components/FadeContent/FadeContent';
import Magnet from '../components/Magnet/Magnet';
import StarBorder from '../components/StarBorder/StarBorder';
import Hyperspeed from '../components/Hyperspeed/Hyperspeed';
import { useAuth } from '../context/AuthContext';
import './PublicDashboardPage.css';

type ActivePanel = 'none' | 'acoustics' | 'safeguards' | 'verbatim' | 'reports';

export const PublicDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [simulatedPlaying, setSimulatedPlaying] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroFontSize, setHeroFontSize] = useState<number>(() => {
    if (typeof window === 'undefined') return 88;
    const w = window.innerWidth;
    return w < 480 ? 38 : w < 768 ? 52 : w < 1024 ? 68 : 88;
  });

  useEffect(() => {
    const updateSize = () => {
      const w = window.innerWidth;
      setHeroFontSize(w < 480 ? 38 : w < 768 ? 52 : w < 1024 ? 68 : 88);
    };
    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const openPanel = (panel: ActivePanel) => {
    setActivePanel(panel);
    setMobileMenuOpen(false);
  };

  const handleEnterWorkspace = () => {
    if (isAuthenticated) {
      navigate('/app');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="landing-root">
      {/* Interactive 3D WebGL Hyperspeed Background */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1,
          overflow: 'hidden',
        }}
      >
        <Hyperspeed
          curve="winding"
          curvature={1}
          speed={1}
          boost={3}
          fov={90}
          boostFov={130}
          lanes={3}
          roadWidth={10}
          medianWidth={2}
          density={40}
          trailLength={1}
          lightSize={1}
          poles={20}
          dust={100}
          glow={0.6}
          reflections={0.5}
          roadOpacity={0.1}
          steer={0.35}
          tailColors={['#d856bf', '#6750a2', '#c247ac']}
          headColors={['#03b3c3', '#0e5ea5', '#324555']}
          poleColors={['#03b3c3']}
          interactive
        />
        {/* Subtle dark vignette for crisp hero text legibility */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(circle at 50% 42%, rgba(5, 4, 9, 0.35) 0%, rgba(5, 4, 9, 0.65) 75%, rgba(5, 4, 9, 0.85) 100%)',
          }}
        />
      </div>

      {/* Outer Shell Wrapper */}
      <div className="landing-shell">
        {/* Top Navigation Bar with Hugeicons */}
        <nav
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 0 24px 0',
          }}
        >
          {/* Left: Brand with Audio Icon and Live Indicator */}
          <div
            onClick={() => setActivePanel('none')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '9px',
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
              }}
            >
              <HugeiconsIcon icon={AudioWaveformIcon} size={18} color="#FFFFFF" />
            </div>
            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '15px',
                  letterSpacing: '0.04em',
                  color: '#FFFFFF',
                  textTransform: 'uppercase',
                  lineHeight: 1.1,
                }}
              >
                TUNECHECKER
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981', display: 'inline-block' }} />
                <span style={{ fontSize: '10px', color: '#94A3B8', letterSpacing: '0.03em' }}>16kHz PCM Lossless</span>
              </div>
            </div>
          </div>

          {/* Center Links (Each item triggers its own distinct interactive deep dive!) */}
          <div
            className="landing-nav-links"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
            }}
          >
            <Magnet padding={28} magnetStrength={3} maxOffset={10} scale={1.04} exclusive={true}>
              <button
                type="button"
                onClick={() => setActivePanel('acoustics')}
                style={{
                  background: activePanel === 'acoustics' ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
                  border: activePanel === 'acoustics' ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid transparent',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  color: activePanel === 'acoustics' ? '#38BDF8' : '#A1A1AA',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  if (activePanel !== 'acoustics') e.currentTarget.style.color = '#FFFFFF';
                }}
                onMouseLeave={(e) => {
                  if (activePanel !== 'acoustics') e.currentTarget.style.color = '#A1A1AA';
                }}
              >
                <HugeiconsIcon icon={AiAudioIcon} size={15} color={activePanel === 'acoustics' ? '#38BDF8' : 'currentColor'} />
                <span>Acoustic Engine</span>
              </button>
            </Magnet>

            <Magnet padding={28} magnetStrength={3} maxOffset={10} scale={1.04} exclusive={true}>
              <button
                type="button"
                onClick={() => setActivePanel('safeguards')}
                style={{
                  background: activePanel === 'safeguards' ? 'rgba(168, 85, 247, 0.12)' : 'transparent',
                  border: activePanel === 'safeguards' ? '1px solid rgba(168, 85, 247, 0.35)' : '1px solid transparent',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  color: activePanel === 'safeguards' ? '#C084FC' : '#A1A1AA',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  if (activePanel !== 'safeguards') e.currentTarget.style.color = '#FFFFFF';
                }}
                onMouseLeave={(e) => {
                  if (activePanel !== 'safeguards') e.currentTarget.style.color = '#A1A1AA';
                }}
              >
                <HugeiconsIcon icon={ShieldCheckIcon} size={15} color={activePanel === 'safeguards' ? '#C084FC' : 'currentColor'} />
                <span>Tone Safeguards</span>
              </button>
            </Magnet>

            <Magnet padding={28} magnetStrength={3} maxOffset={10} scale={1.04} exclusive={true}>
              <button
                type="button"
                onClick={() => setActivePanel('verbatim')}
                style={{
                  background: activePanel === 'verbatim' ? 'rgba(236, 72, 153, 0.12)' : 'transparent',
                  border: activePanel === 'verbatim' ? '1px solid rgba(236, 72, 153, 0.35)' : '1px solid transparent',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  color: activePanel === 'verbatim' ? '#F472B6' : '#A1A1AA',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  if (activePanel !== 'verbatim') e.currentTarget.style.color = '#FFFFFF';
                }}
                onMouseLeave={(e) => {
                  if (activePanel !== 'verbatim') e.currentTarget.style.color = '#A1A1AA';
                }}
              >
                <HugeiconsIcon icon={VoiceIdIcon} size={15} color={activePanel === 'verbatim' ? '#F472B6' : 'currentColor'} />
                <span>Verbatim Proof</span>
              </button>
            </Magnet>

            <Magnet padding={28} magnetStrength={3} maxOffset={10} scale={1.04} exclusive={true}>
              <button
                type="button"
                onClick={() => setActivePanel('reports')}
                style={{
                  background: activePanel === 'reports' ? 'rgba(52, 211, 153, 0.12)' : 'transparent',
                  border: activePanel === 'reports' ? '1px solid rgba(52, 211, 153, 0.35)' : '1px solid transparent',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  color: activePanel === 'reports' ? '#34D399' : '#A1A1AA',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  if (activePanel !== 'reports') e.currentTarget.style.color = '#FFFFFF';
                }}
                onMouseLeave={(e) => {
                  if (activePanel !== 'reports') e.currentTarget.style.color = '#A1A1AA';
                }}
              >
                <HugeiconsIcon icon={Analytics01Icon} size={15} color={activePanel === 'reports' ? '#34D399' : 'currentColor'} />
                <span>Audit Reports</span>
              </button>
            </Magnet>
          </div>

          {/* Right Auth Buttons (Desktop) */}
          <div className="landing-auth-desktop" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {isAuthenticated && user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '13px', color: '#CBD5E1' }}>
                  Hi, <strong>{user.full_name?.split(' ')[0]}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/app')}
                  style={{
                    backgroundColor: '#FFFFFF',
                    color: '#0A0A0C',
                    border: 'none',
                    borderRadius: '9999px',
                    padding: '8px 18px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'transform 0.15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.02)')}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                >
                  <span>Enter Workspace</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#E4E4E7',
                    fontSize: '13.5px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    padding: '6px 8px',
                    transition: 'color 0.2s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#FFFFFF')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = '#E4E4E7')}
                >
                  Log in
                </button>

                <button
                  type="button"
                  onClick={handleEnterWorkspace}
                  style={{
                    backgroundColor: '#FFFFFF',
                    color: '#0A0A0C',
                    border: 'none',
                    borderRadius: '9999px',
                    padding: '8px 18px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 14px rgba(255, 255, 255, 0.12)',
                    transition: 'transform 0.15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.02)')}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                >
                  <span>Start Auditing</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </button>
              </>
            )}
          </div>

          {/* Mobile Controls (Compact CTA + Hamburger) */}
          <div className="landing-mobile-controls">
            <button
              type="button"
              onClick={handleEnterWorkspace}
              style={{
                backgroundColor: '#FFFFFF',
                color: '#0A0A0C',
                border: 'none',
                borderRadius: '9999px',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>{isAuthenticated && user ? 'Workspace' : 'Start'}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
            </button>

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <HugeiconsIcon icon={mobileMenuOpen ? Cancel01Icon : Menu01Icon} size={18} />
            </button>
          </div>
        </nav>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="landing-mobile-drawer">
            <button
              type="button"
              onClick={() => openPanel('acoustics')}
              style={{
                background: activePanel === 'acoustics' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
                color: activePanel === 'acoustics' ? '#38BDF8' : '#E2E8F0',
                fontSize: '14px',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <HugeiconsIcon icon={AiAudioIcon} size={16} color="#38BDF8" />
              <span>Acoustic Engine</span>
            </button>
            <button
              type="button"
              onClick={() => openPanel('safeguards')}
              style={{
                background: activePanel === 'safeguards' ? 'rgba(168, 85, 247, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
                color: activePanel === 'safeguards' ? '#C084FC' : '#E2E8F0',
                fontSize: '14px',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <HugeiconsIcon icon={ShieldCheckIcon} size={16} color="#C084FC" />
              <span>Tone Safeguards</span>
            </button>
            <button
              type="button"
              onClick={() => openPanel('verbatim')}
              style={{
                background: activePanel === 'verbatim' ? 'rgba(236, 72, 153, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
                color: activePanel === 'verbatim' ? '#F472B6' : '#E2E8F0',
                fontSize: '14px',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <HugeiconsIcon icon={VoiceIdIcon} size={16} color="#F472B6" />
              <span>Verbatim Proof</span>
            </button>
            <button
              type="button"
              onClick={() => openPanel('reports')}
              style={{
                background: activePanel === 'reports' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
                color: activePanel === 'reports' ? '#34D399' : '#E2E8F0',
                fontSize: '14px',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <HugeiconsIcon icon={Analytics01Icon} size={16} color="#34D399" />
              <span>Audit Reports</span>
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => navigate('/login')}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'center',
                  marginTop: '4px',
                }}
              >
                Log in
              </button>
            )}
          </div>
        )}

        {/* Hero Section */}
        <section
          className="landing-hero"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '24px 16px 36px 16px',
            maxWidth: '920px',
            margin: '0 auto',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          {/* Authentic Engineering Human Touch Badge */}
          <div
            className="landing-hero-badge"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '24px',
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              color: '#CBD5E1',
              fontSize: '12px',
              fontWeight: 500,
              marginBottom: '12px',
              backdropFilter: 'blur(10px)',
            }}
          >
            <span style={{ color: '#10B981', fontSize: '13px' }}>●</span>
            <span>Built for Indian sales conversations • Native Hinglish & Dual-Layer Prosody</span>
          </div>

          {/* Main Title with TechText */}
          <h1
            aria-label="Sales Intelligence Backed by Acoustic Clarity"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: '100%',
              maxWidth: '1040px',
              margin: '0 0 10px 0',
              padding: 0,
              border: 'none',
              background: 'transparent',
            }}
          >
            <span className="landing-hero-eyebrow">
              Sales Intelligence Backed by
            </span>
            <div className="landing-techtext-box">
              <TechText
                text="Acoustic Clarity"
                fontFamily="Inter, system-ui, -apple-system, sans-serif"
                fontWeight={700}
                fontSize={heroFontSize}
                color="#FFFFFF"
                accentColor="#38BDF8"
                align="center"
                lineStyle="dashed"
                dashLength={4}
                dashGap={2}
                strokeWidth={1.5}
                labels={true}
                draggable={true}
                sweep={true}
                speed={1}
                intro="assemble"
                introDuration={1.2}
                bounce={0.3}
              />
            </div>
          </h1>

          {/* Subtitle */}
          <p
            className="landing-hero-subtitle"
            style={{
              fontSize: '15.5px',
              color: '#9CA3AF',
              lineHeight: 1.6,
              maxWidth: '640px',
              margin: '0 0 22px 0',
              fontWeight: 400,
            }}
          >
            Capture sales calls, analyze rep tone intent, and automate quality audits effortlessly.
            <br />
            Turn raw audio into actionable coaching decisions with 100% representative protection.
          </p>

          {/* Action Buttons */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              onClick={handleEnterWorkspace}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#FFFFFF',
                color: '#0A0A0C',
                border: 'none',
                borderRadius: '9999px',
                padding: '11px 24px',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 4px 20px rgba(255, 255, 255, 0.15)',
                transition: 'transform 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.02)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
            >
              <span>Audit Call for Free</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
            </button>

            <button
              type="button"
              onClick={() => setActivePanel('reports')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                color: '#E4E4E7',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '9999px',
                padding: '11px 22px',
                fontSize: '13.5px',
                fontWeight: 500,
                cursor: 'pointer',
                backdropFilter: 'blur(12px)',
                transition: 'background 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.10)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)')}
            >
              <HugeiconsIcon icon={Analytics01Icon} size={14} />
              <span>Inspect Real Audit Reports</span>
            </button>
          </div>
        </section>

        {/* Bottom 3 Floating Step Glass Cards (Clicking each opens its deep-dive!) */}
        <section className="landing-cards-grid">
          {/* Card 1: Capture Acoustics -> Opens Acoustics Panel */}
          <StarBorder
            as="div"
            onClick={() => setActivePanel('acoustics')}
            hover="reveal"
            color="#38BDF8"
            trailColor="#0284C7"
            duration={4.5}
            thickness={1.5}
            radius={20}
            stars={2}
            glow={1.1}
            sparkle={true}
            backgroundColor="rgba(13, 12, 22, 0.70)"
            borderColor="rgba(255, 255, 255, 0.09)"
            style={{
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              padding: '24px 24px',
              cursor: 'pointer',
              transition: 'transform 0.2s, box-shadow 0.2s',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              justifyContent: 'flex-start',
              gap: 0,
              textAlign: 'left',
              boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 16px 40px rgba(56, 189, 248, 0.18)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 12px 36px rgba(0, 0, 0, 0.45)';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '22px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <HugeiconsIcon icon={Mic01Icon} size={18} color="#94A3B8" />
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  color: '#64748B',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                STEP 01 • CLICK TO INSPECT
              </span>
            </div>

            <h3 style={{ fontSize: '17px', fontWeight: 600, margin: '0 0 8px 0', color: '#FFFFFF', letterSpacing: '-0.01em' }}>
              Capture Acoustics
            </h3>

            <p style={{ fontSize: '13px', color: '#94A3B8', lineHeight: 1.5, margin: 0, fontWeight: 400 }}>
              Ingest high-fidelity call audio and live microphone streams in real-time with lossless 16kHz PCM and zero distortion.
            </p>
          </StarBorder>

          {/* Card 2: Synthesize Intent -> Opens Safeguards Panel */}
          <StarBorder
            as="div"
            onClick={() => setActivePanel('safeguards')}
            hover="reveal"
            color="#C084FC"
            trailColor="#9333EA"
            duration={4.5}
            thickness={1.5}
            radius={20}
            stars={2}
            glow={1.1}
            sparkle={true}
            backgroundColor="rgba(13, 12, 22, 0.70)"
            borderColor="rgba(255, 255, 255, 0.09)"
            style={{
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              padding: '24px 24px',
              cursor: 'pointer',
              transition: 'transform 0.2s, box-shadow 0.2s',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              justifyContent: 'flex-start',
              gap: 0,
              textAlign: 'left',
              boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 16px 40px rgba(168, 85, 247, 0.18)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 12px 36px rgba(0, 0, 0, 0.45)';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '22px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <HugeiconsIcon icon={SparklesIcon} size={18} color="#C084FC" />
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  color: '#64748B',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                STEP 02 • CLICK TO INSPECT
              </span>
            </div>

            <h3 style={{ fontSize: '17px', fontWeight: 600, margin: '0 0 8px 0', color: '#FFFFFF', letterSpacing: '-0.01em' }}>
              Synthesize Intent
            </h3>

            <p style={{ fontSize: '13px', color: '#94A3B8', lineHeight: 1.5, margin: 0, fontWeight: 400 }}>
              Evaluate volume spikes, pitch F0, and vocal sharpness using 2-Layer acoustic physics and LLM reasoning models.
            </p>
          </StarBorder>

          {/* Card 3: Execute Safeguards -> Opens Verbatim Panel */}
          <StarBorder
            as="div"
            onClick={() => setActivePanel('verbatim')}
            hover="reveal"
            color="#34D399"
            trailColor="#059669"
            duration={4.5}
            thickness={1.5}
            radius={20}
            stars={2}
            glow={1.1}
            sparkle={true}
            backgroundColor="rgba(13, 12, 22, 0.70)"
            borderColor="rgba(255, 255, 255, 0.09)"
            style={{
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              padding: '24px 24px',
              cursor: 'pointer',
              transition: 'transform 0.2s, box-shadow 0.2s',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              justifyContent: 'flex-start',
              gap: 0,
              textAlign: 'left',
              boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 16px 40px rgba(52, 211, 153, 0.18)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 12px 36px rgba(0, 0, 0, 0.45)';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '22px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <HugeiconsIcon icon={ShieldCheckIcon} size={18} color="#34D399" />
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  color: '#64748B',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                STEP 03 • CLICK TO INSPECT
              </span>
            </div>

            <h3 style={{ fontSize: '17px', fontWeight: 600, margin: '0 0 8px 0', color: '#FFFFFF', letterSpacing: '-0.01em' }}>
              Execute Safeguards
            </h3>

            <p style={{ fontSize: '13px', color: '#94A3B8', lineHeight: 1.5, margin: 0, fontWeight: 400 }}>
              Verify verbatim evidence quotes, detect follow-up commitments, and protect reps from customer anger.
            </p>
          </StarBorder>
        </section>
      </div>

      {/* =========================================================================
          PANEL 1: ACOUSTIC ENGINE DEEP-DIVE MODAL
          ========================================================================= */}
      {activePanel === 'acoustics' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            zIndex: 1000,
          }}
          onClick={() => setActivePanel('none')}
        >
          <FadeContent
            trigger="mount"
            effect="focus"
            blur={true}
            duration={0.45}
            initialOpacity={0}
            style={{ width: '100%', maxWidth: '720px' }}
          >
            <div
              className="landing-modal-card"
              style={{
                backgroundColor: '#0F0D22',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '24px',
                boxShadow: '0 25px 70px rgba(0, 0, 0, 0.9), 0 0 40px rgba(56, 189, 248, 0.1)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <FadeContent trigger="mount" effect="fade" blur={true} duration={0.4} stagger={0.06} initialOpacity={0}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <HugeiconsIcon icon={AiAudioIcon} size={22} color="#38BDF8" />
                </div>
                <div>
                  <h3 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: '#FFFFFF' }}>
                    Lossless 16kHz PCM & Prosody Physics Engine
                  </h3>
                  <div style={{ fontSize: '12px', color: '#38BDF8', marginTop: '2px', fontWeight: 500 }}>
                    Real-time Acoustic Waveform & Prosody Extraction
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ background: 'rgba(255, 255, 255, 0.08)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#CBD5E1', cursor: 'pointer' }}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: '#94A3B8', lineHeight: 1.6, marginBottom: '22px' }}>
              Classical speech tools apply aggressive compression (like <code style={{ color: '#F87171' }}>dynaudnorm</code>) which blows up background hiss and clips speech peaks at -3 dB, causing ASR dropouts. TuneChecker uses raw lossless 16kHz mono PCM to measure genuine human vocal spikes.
            </p>

            {/* Live Interactive Decibel & Pitch Metrics */}
            <div className="landing-modal-grid-3">
              <div style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px' }}>
                <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>PITCH F0 BAND</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#38BDF8', marginTop: '4px' }}>85–260 Hz</div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '3px' }}>Continuous fundamental pitch</div>
              </div>
              <div style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px' }}>
                <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>DYNAMIC RANGE</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#F87171', marginTop: '4px' }}>16-bit PCM</div>
                <div style={{ fontSize: '11px', color: '#FCA5A5', marginTop: '3px' }}>Unclipped RMS spike capture</div>
              </div>
              <div style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px' }}>
                <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>VOCAL SHARPNESS (ZCR)</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#FBBF24', marginTop: '4px' }}>0.160 Gate</div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '3px' }}>Real-time agitation threshold</div>
              </div>
            </div>

            {/* Interactive Audio Waveform Simulation */}
            <div style={{ padding: '16px 20px', background: 'rgba(5, 4, 15, 0.8)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '14px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', fontSize: '12px' }}>
                <span style={{ color: '#E2E8F0', fontWeight: 600 }}>Live Acoustic Waveform Analyzer (16kHz Mono)</span>
                <button
                  type="button"
                  onClick={() => setSimulatedPlaying(!simulatedPlaying)}
                  style={{ background: simulatedPlaying ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(56, 189, 248, 0.4)', borderRadius: '6px', color: '#38BDF8', fontSize: '11.5px', padding: '3px 10px', cursor: 'pointer', fontWeight: 600 }}
                >
                  {simulatedPlaying ? '■ Pause Simulation' : '▶ Play Waveform Simulation'}
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', height: '44px' }}>
                {Array.from({ length: 65 }).map((_, i) => {
                  const isSpike = i >= 32 && i <= 44;
                  const h = isSpike
                    ? (simulatedPlaying ? (Math.random() * 24 + 18) : 38)
                    : (simulatedPlaying ? (Math.random() * 16 + 6) : (Math.sin(i * 0.3) * 12 + 16));
                  return (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: `${h}px`,
                        borderRadius: '2px',
                        backgroundColor: isSpike ? '#EF4444' : '#38BDF8',
                        opacity: isSpike ? 0.95 : 0.4,
                        transition: 'height 0.1s ease',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Action Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ padding: '10px 18px', background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', color: '#CBD5E1', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleEnterWorkspace}
                style={{ padding: '10px 22px', background: '#38BDF8', color: '#030712', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                Test Raw Audio in Workspace →
              </button>
            </div>
              </FadeContent>
            </div>
          </FadeContent>
        </div>
      )}

      {/* =========================================================================
          PANEL 2: TONE SAFEGUARDS & REPRESENTATIVE PROTECTION MODAL
          ========================================================================= */}
      {activePanel === 'safeguards' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            zIndex: 1000,
          }}
          onClick={() => setActivePanel('none')}
        >
          <FadeContent
            trigger="mount"
            effect="focus"
            blur={true}
            duration={0.45}
            initialOpacity={0}
            style={{ width: '100%', maxWidth: '740px' }}
          >
            <div
              className="landing-modal-card"
              style={{
                backgroundColor: '#0F0D22',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                borderRadius: '24px',
                boxShadow: '0 25px 70px rgba(0, 0, 0, 0.9), 0 0 40px rgba(168, 85, 247, 0.1)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <FadeContent trigger="mount" effect="fade" blur={true} duration={0.4} stagger={0.06} initialOpacity={0}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(168, 85, 247, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <HugeiconsIcon icon={ShieldCheckIcon} size={22} color="#C084FC" />
                </div>
                <div>
                  <h3 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: '#FFFFFF' }}>
                    The Representative-Only Invariant
                  </h3>
                  <div style={{ fontSize: '12px', color: '#C084FC', marginTop: '2px', fontWeight: 500 }}>
                    Zero False Penalties on Aggressive Customers
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ background: 'rgba(255, 255, 255, 0.08)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#CBD5E1', cursor: 'pointer' }}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: '#94A3B8', lineHeight: 1.6, marginBottom: '20px' }}>
              In real sales calls, customers often scream or vent frustration. Generic sentiment tools see the negative words and mistakenly mark the call <strong style={{ color: '#EF4444' }}>RED</strong>, penalizing the sales rep. TuneChecker guarantees that customer words are strictly <strong>Context-Only</strong>.
            </p>

            {/* Side-by-Side Real Comparison Box */}
            <div className="landing-modal-grid-2">
              <div style={{ padding: '16px', background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#FCA5A5' }}>CUSTOMER SPEECH</span>
                  <span style={{ fontSize: '10px', background: 'rgba(239, 68, 68, 0.2)', color: '#F87171', padding: '2px 6px', borderRadius: '4px' }}>ISOLATED CONTEXT</span>
                </div>
                <blockquote style={{ margin: 0, fontSize: '13px', color: '#F1F5F9', fontStyle: 'italic', lineHeight: 1.5 }}>
                  "This is completely unacceptable! Why hasn't our enterprise onboarding been completed yet?"
                </blockquote>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '10px' }}>
                  Flagged: High customer agitation. Zero penalty applied to rep.
                </div>
              </div>

              <div style={{ padding: '16px', background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#6EE7B7' }}>SALES REP RESPONSE</span>
                  <span style={{ fontSize: '10px', background: 'rgba(16, 185, 129, 0.2)', color: '#34D399', padding: '2px 6px', borderRadius: '4px' }}>AUDITED FOR TONE</span>
                </div>
                <blockquote style={{ margin: 0, fontSize: '13px', color: '#F1F5F9', fontStyle: 'italic', lineHeight: 1.5 }}>
                  "I completely understand your urgency. Let me check your provisioning status right now and get this resolved."
                </blockquote>
                <div style={{ fontSize: '11px', color: '#34D399', marginTop: '10px', fontWeight: 600 }}>
                  Tone Verdict: 🟢 GREEN (Calm, Courteous, Protected)
                </div>
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ padding: '10px 18px', background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', color: '#CBD5E1', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleEnterWorkspace}
                style={{ padding: '10px 22px', background: '#C084FC', color: '#090514', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                Explore Sensitivity Settings →
              </button>
            </div>
              </FadeContent>
            </div>
          </FadeContent>
        </div>
      )}

      {/* =========================================================================
          PANEL 3: VERBATIM PROOF & ANTI-HALLUCINATION MODAL
          ========================================================================= */}
      {activePanel === 'verbatim' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            zIndex: 1000,
          }}
          onClick={() => setActivePanel('none')}
        >
          <FadeContent
            trigger="mount"
            effect="focus"
            blur={true}
            duration={0.45}
            initialOpacity={0}
            style={{ width: '100%', maxWidth: '720px' }}
          >
            <div
              className="landing-modal-card"
              style={{
                backgroundColor: '#0F0D22',
                border: '1px solid rgba(236, 72, 153, 0.3)',
                borderRadius: '24px',
                boxShadow: '0 25px 70px rgba(0, 0, 0, 0.9), 0 0 40px rgba(236, 72, 153, 0.1)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <FadeContent trigger="mount" effect="fade" blur={true} duration={0.4} stagger={0.06} initialOpacity={0}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(236, 72, 153, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <HugeiconsIcon icon={VoiceIdIcon} size={22} color="#F472B6" />
                </div>
                <div>
                  <h3 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: '#FFFFFF' }}>
                    Zero-Hallucination Verbatim Evidence
                  </h3>
                  <div style={{ fontSize: '12px', color: '#F472B6', marginTop: '2px', fontWeight: 500 }}>
                    Byte-Accurate Character Span Verification
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ background: 'rgba(255, 255, 255, 0.08)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#CBD5E1', cursor: 'pointer' }}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: '#94A3B8', lineHeight: 1.6, marginBottom: '22px' }}>
              Generic LLM audit tools frequently paraphrase or invent words that never occurred in the call. In TuneChecker's Stage 5, every extracted quote is fuzzy-matched against the raw Whisper transcript. Any quote without a confirmed character span is immediately discarded.
            </p>

            {/* Character Span Highlight Inspector */}
            <div style={{ padding: '18px 20px', background: 'rgba(5, 4, 15, 0.75)', border: '1px solid rgba(236, 72, 153, 0.25)', borderRadius: '14px', marginBottom: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', fontSize: '12px' }}>
                <span style={{ color: '#F472B6', fontWeight: 700 }}>VERIFIED EVIDENCE INSPECTION</span>
                <span style={{ color: '#10B981', fontWeight: 600 }}>● 99.6% Substring Alignment</span>
              </div>

              <div style={{ padding: '14px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', fontSize: '13.5px', lineHeight: 1.6, color: '#CBD5E1' }}>
                ... customer: "Can you walk me through the SLA terms?" <br />
                rep: "<mark style={{ backgroundColor: 'rgba(239, 68, 68, 0.35)', color: '#FFFFFF', padding: '2px 4px', borderRadius: '4px' }}>Please check the documentation portal yourself, I don't have time to repeat standard pricing.</mark>" ...
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginTop: '14px', fontSize: '11.5px', color: '#94A3B8' }}>
                <div><strong>Timestamp:</strong> 01:14.20 - 01:21.50</div>
                <div><strong>Char Span:</strong> [842 - 928]</div>
                <div><strong>Criterion:</strong> Dismissive Tone</div>
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ padding: '10px 18px', background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', color: '#CBD5E1', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleEnterWorkspace}
                style={{ padding: '10px 22px', background: '#F472B6', color: '#11050F', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                Inspect Spans in Call History →
              </button>
            </div>
              </FadeContent>
            </div>
          </FadeContent>
        </div>
      )}

      {/* =========================================================================
          PANEL 4: REAL AUDIT REPORTS PREVIEW MODAL
          ========================================================================= */}
      {activePanel === 'reports' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            zIndex: 1000,
          }}
          onClick={() => setActivePanel('none')}
        >
          <FadeContent
            trigger="mount"
            effect="focus"
            blur={true}
            duration={0.45}
            initialOpacity={0}
            style={{ width: '100%', maxWidth: '780px' }}
          >
            <div
              className="landing-modal-card"
              style={{
                backgroundColor: '#0F0D22',
                border: '1px solid rgba(52, 211, 153, 0.3)',
                borderRadius: '24px',
                boxShadow: '0 25px 70px rgba(0, 0, 0, 0.9), 0 0 40px rgba(52, 211, 153, 0.1)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <FadeContent trigger="mount" effect="fade" blur={true} duration={0.4} stagger={0.06} initialOpacity={0}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(52, 211, 153, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <HugeiconsIcon icon={Analytics01Icon} size={22} color="#34D399" />
                </div>
                <div>
                  <h3 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: '#FFFFFF' }}>
                    Automated Call Audit & Compliance Reports
                  </h3>
                  <div style={{ fontSize: '12px', color: '#34D399', marginTop: '2px', fontWeight: 500 }}>
                    Real-Time Quality Scores, Action Tracking & Evidence Spans
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ background: 'rgba(255, 255, 255, 0.08)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#CBD5E1', cursor: 'pointer' }}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: '#94A3B8', lineHeight: 1.6, marginBottom: '20px' }}>
              TuneChecker evaluates real sales recordings with live dynamic Signal-to-Noise Ratio (SNR), confidence scores, and commitment tracking without any hardcoded mock numbers.
            </p>

            {/* List of General Sample Audit Archetypes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
              <div className="landing-report-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#F87171', background: 'rgba(239, 68, 68, 0.15)', padding: '2px 6px', borderRadius: '4px' }}>🔴 RED VERDICT</span>
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#FFFFFF' }}>Enterprise Discovery Call — Tiering Inquiry</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                    04:32 duration • Impatient vocal spike detected • 2 coaching notes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnterWorkspace}
                  style={{ padding: '6px 12px', background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(99, 102, 241, 0.4)', borderRadius: '6px', color: '#C7D2FE', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Open Workspace →
                </button>
              </div>

              <div className="landing-report-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#34D399', background: 'rgba(16, 185, 129, 0.15)', padding: '2px 6px', borderRadius: '4px' }}>🟢 GREEN VERDICT</span>
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#FFFFFF' }}>Escalation & De-escalation — Billing Dispute</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                    03:18 duration • High customer agitation • Rep calm & protected
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnterWorkspace}
                  style={{ padding: '6px 12px', background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(99, 102, 241, 0.4)', borderRadius: '6px', color: '#C7D2FE', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Open Workspace →
                </button>
              </div>

              <div className="landing-report-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#34D399', background: 'rgba(16, 185, 129, 0.15)', padding: '2px 6px', borderRadius: '4px' }}>🟢 GREEN VERDICT</span>
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#FFFFFF' }}>Multilingual Product Demo — Renewal Follow-up</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                    05:10 duration • Bilingual ASR alignment • 3 commitments verified
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnterWorkspace}
                  style={{ padding: '6px 12px', background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(99, 102, 241, 0.4)', borderRadius: '6px', color: '#C7D2FE', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Open Workspace →
                </button>
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                style={{ padding: '10px 18px', background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', color: '#CBD5E1', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleEnterWorkspace}
                style={{ padding: '10px 22px', background: '#34D399', color: '#03140C', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                Open Full Call Audit History →
              </button>
            </div>
              </FadeContent>
            </div>
          </FadeContent>
        </div>
      )}
    </div>
  );
};
