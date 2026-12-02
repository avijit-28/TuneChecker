import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AudioWaveformIcon,
  AiAudioIcon,
  ShieldCheckIcon,
  VoiceIdIcon,
  Analytics01Icon,
} from '@hugeicons/core-free-icons';
import FadeContent from '../FadeContent/FadeContent';

const SIDE_FEATURES = [
  {
    icon: AiAudioIcon,
    color: '#38BDF8',
    title: 'Lossless 16kHz Prosody Engine',
    description:
      'Captures genuine pitch F0, RMS volume surges, and vocal sharpness without destructive audio compression.',
  },
  {
    icon: ShieldCheckIcon,
    color: '#C084FC',
    title: 'Representative-Only Safeguard',
    description:
      'Isolates customer frustration as context-only so sales reps are never penalized for client agitation.',
  },
  {
    icon: VoiceIdIcon,
    color: '#F472B6',
    title: 'Zero-Hallucination Verbatim Proof',
    description:
      'Every flagged quote is fuzzy-verified against exact character spans and timestamps in the transcript.',
  },
  {
    icon: Analytics01Icon,
    color: '#34D399',
    title: 'PostgreSQL & JWT Protected',
    description:
      'Unified user workspace with encrypted session tokens, commitment tracking, and dynamic call metrics.',
  },
];

export const AuthSideContent: React.FC = () => {
  return (
    <FadeContent
      className="auth-side-left-wrap"
      trigger="mount"
      effect="fade"
      blur={true}
      duration={0.45}
      initialOpacity={0}
    >
      <div className="auth-side-content">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '11px',
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 100%)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
            }}
          >
            <HugeiconsIcon icon={AudioWaveformIcon} size={20} color="#FFFFFF" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '16px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              TUNECHECKER
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981' }} />
              <span style={{ fontSize: '11px', color: '#94A3B8' }}>Acoustic Quality Intelligence</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {SIDE_FEATURES.map((item) => (
            <div key={item.title} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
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
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              >
                <HugeiconsIcon icon={item.icon} size={18} color={item.color} />
              </div>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 600, margin: '0 0 4px 0', color: '#F8FAFC' }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: '13px', color: '#94A3B8', margin: 0, lineHeight: 1.5 }}>
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </FadeContent>
  );
};
