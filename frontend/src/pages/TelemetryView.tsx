import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Play,
  Pause,
  RotateCcw,
  Database,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import type { TelemetryPoint, TelemetrySummary } from '../types/enterprise';

// Generate realistic 100ms telemetry samples for a 30-second call snippet
const generateMockTelemetry = (callId: string): TelemetrySummary => {
  const points: TelemetryPoint[] = [];
  const durationSec = 30;
  const sampleRateHz = 10; // 10 samples per second = 100ms per point
  const totalSamples = durationSec * sampleRateHz;

  const isStressCall = callId === 'CL-9024';

  let currentPitch = isStressCall ? 180 : 160;
  let currentRms = -28;

  for (let i = 0; i < totalSamples; i++) {
    const timeSec = Math.round((i * 0.1) * 10) / 10;

    // Speaker turn switching
    let speaker: 'rep' | 'customer' | 'silence' = 'silence';
    if (timeSec < 2) speaker = 'silence';
    else if (timeSec < 12) speaker = 'rep';
    else if (timeSec < 13.5) speaker = 'silence';
    else if (timeSec < 26) speaker = 'customer';
    else speaker = 'rep';

    // Stress / agitation spikes
    let isAnomaly = false;
    let anomalyLabel: string | undefined = undefined;

    if (isStressCall && timeSec >= 15 && timeSec <= 17.5) {
      // Customer angry pitch spike
      currentPitch += (Math.random() * 20 - 6);
      currentPitch = Math.min(320, Math.max(220, currentPitch));
      currentRms = -14 + Math.random() * 6;
      isAnomaly = true;
      anomalyLabel = 'Pitch Surge (+48Hz Vocal Agitation)';
    } else if (isStressCall && timeSec >= 22 && timeSec <= 23.5) {
      currentPitch = 240 + Math.random() * 30;
      currentRms = -11 + Math.random() * 4;
      isAnomaly = true;
      anomalyLabel = 'Volume Climax (-8.2 dBFS Interruption)';
    } else if (speaker === 'silence') {
      currentPitch = 0;
      currentRms = -54 + Math.random() * 4;
    } else {
      // Natural speech variation
      currentPitch += (Math.random() * 12 - 6);
      currentPitch = Math.min(230, Math.max(130, currentPitch));
      currentRms += (Math.random() * 6 - 3);
      currentRms = Math.min(-16, Math.max(-42, currentRms));
    }

    const zcr = speaker === 'silence' ? 0.02 : Math.round((0.08 + Math.random() * 0.18) * 100) / 100;
    const stress = isAnomaly ? 0.85 : speaker === 'silence' ? 0.05 : Math.round((0.2 + Math.random() * 0.25) * 100) / 100;

    points.push({
      time_sec: timeSec,
      pitch_hz: Math.round(currentPitch),
      rms_db: Math.round(currentRms * 10) / 10,
      zcr,
      speaker,
      stress_score: stress,
      is_anomaly: isAnomaly,
      anomaly_label: anomalyLabel,
    });
  }

  return {
    call_id: callId,
    cassandra_keyspace: 'tunechecker_telemetry',
    partition_key: `call_id = '${callId}' AND bucket = '202611'`,
    sample_rate_hz: sampleRateHz,
    read_latency_ms: 1.8,
    total_samples: totalSamples,
    duration_sec: durationSec,
    mean_pitch_hz: isStressCall ? 204.6 : 168.2,
    pitch_drift_hz: isStressCall ? 46.8 : 14.2,
    dynamic_range_db: isStressCall ? 44.2 : 28.6,
    jitter_percent: isStressCall ? 2.14 : 0.82,
    shimmer_percent: isStressCall ? 3.48 : 1.45,
    stress_level: isStressCall ? 'Critical' : 'Low',
    points,
  };
};

export const TelemetryView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCallId = searchParams.get('call_id') || 'CL-9024';

  const [selectedCallId, setSelectedCallId] = useState<string>(initialCallId);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const playbackTimerRef = useRef<number | null>(null);

  const telemetryData = useMemo(() => {
    return generateMockTelemetry(selectedCallId);
  }, [selectedCallId]);

  // Handle Play / Pause animation
  useEffect(() => {
    if (isPlaying) {
      playbackTimerRef.current = window.setInterval(() => {
        setCurrentTimeSec((prev) => {
          if (prev >= telemetryData.duration_sec) {
            setIsPlaying(false);
            return 0;
          }
          return Math.round((prev + 0.1) * 10) / 10;
        });
      }, 100);
    } else {
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    }
    return () => {
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    };
  }, [isPlaying, telemetryData.duration_sec]);

  const handleCallChange = (newCallId: string) => {
    setSelectedCallId(newCallId);
    setSearchParams({ call_id: newCallId });
    setCurrentTimeSec(0);
    setIsPlaying(false);
  };

  const jumpToTime = (time: number) => {
    setCurrentTimeSec(time);
  };

  const activeSample = useMemo(() => {
    return (
      telemetryData.points.find((p) => Math.abs(p.time_sec - currentTimeSec) < 0.05) ||
      telemetryData.points[0]
    );
  }, [telemetryData, currentTimeSec]);

  const anomalies = useMemo(() => {
    return telemetryData.points.filter((p) => p.is_anomaly && p.anomaly_label);
  }, [telemetryData]);

  // Distinct unique anomalies
  const distinctAnomalies = useMemo(() => {
    const list: TelemetryPoint[] = [];
    let lastTime = -10;
    for (const p of anomalies) {
      if (p.time_sec - lastTime > 2) {
        list.push(p);
        lastTime = p.time_sec;
      }
    }
    return list;
  }, [anomalies]);

  const chartWidth = 960;
  const chartHeight = 220;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header Banner */}
      <div
        style={{
          borderRadius: '16px',
          padding: '24px 28px',
          background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.8) 0%, rgba(17, 24, 39, 0.9) 100%)',
          border: '1px solid rgba(139, 92, 246, 0.3)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #0EA5E9 0%, #6366F1 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: '0 4px 16px rgba(14, 165, 233, 0.45)',
              }}
            >
              <Activity size={20} />
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#FFFFFF', margin: 0, letterSpacing: '-0.02em' }}>
              Cassandra Acoustic Telemetry Viewer
            </h1>
          </div>
          <p style={{ color: '#94A3B8', fontSize: '13px', marginTop: '6px', maxWidth: '720px', lineHeight: 1.4 }}>
            High-throughput 100ms time-series partitions tracking vocal pitch frequency (F0), RMS loudness dynamic range, and vocal stress jitter.
          </p>
        </div>

        {/* Cassandra Cluster Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgba(14, 165, 233, 0.15)',
              border: '1px solid rgba(14, 165, 233, 0.35)',
              color: '#38BDF8',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            <Database size={14} />
            <span>Cassandra 4.1 • Port 9042</span>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#10B981',
                boxShadow: '0 0 6px #10B981',
              }}
            />
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              fontSize: '11px',
              color: '#CBD5E1',
            }}
          >
            Latency: <strong>{telemetryData.read_latency_ms} ms</strong> LOCAL_QUORUM
          </div>
        </div>
      </div>

      {/* Control Bar & Call Selector */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 18px',
          borderRadius: '12px',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          {/* Call Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#94A3B8' }}>
            <span>Target Call:</span>
            <select
              value={selectedCallId}
              onChange={(e) => handleCallChange(e.target.value)}
              style={{
                backgroundColor: 'rgba(15, 13, 36, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#FFFFFF',
                borderRadius: '6px',
                padding: '5px 10px',
                fontSize: '12px',
                outline: 'none',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              <option value="CL-9024">Call #CL-9024 - Acme Cloud Churn Escalation (High Stress)</option>
              <option value="CL-8841">Call #CL-8841 - Initech Annual Renewal (Stable / Low Stress)</option>
              <option value="CL-7712">Call #CL-7712 - Starlight Health Compliance Review</option>
            </select>
          </div>

          {/* Partition metadata badge */}
          <div
            style={{
              fontSize: '11px',
              color: '#818CF8',
              backgroundColor: 'rgba(99, 102, 241, 0.1)',
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              fontFamily: 'monospace',
            }}
          >
            {telemetryData.partition_key}
          </div>
        </div>

        {/* Playback Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '8px',
              background: isPlaying ? '#EF4444' : 'linear-gradient(135deg, #0EA5E9 0%, #6366F1 100%)',
              border: 'none',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 10px rgba(14, 165, 233, 0.3)',
            }}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? 'Pause Playhead' : 'Play Audio Stream'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentTimeSec(0);
            }}
            aria-label="Restart Playhead"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              padding: '7px 10px',
              color: '#CBD5E1',
              cursor: 'pointer',
              fontSize: '11px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <RotateCcw size={13} />
            <span>00:00</span>
          </button>

          {/* Current Timestamp */}
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: '14px',
              fontWeight: 700,
              color: '#FFFFFF',
              padding: '4px 10px',
              borderRadius: '6px',
              backgroundColor: 'rgba(0,0,0,0.4)',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            00:{currentTimeSec.toFixed(1).padStart(4, '0')}s
          </div>
        </div>
      </div>

      {/* KPI Acoustic Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(23, 20, 48, 0.65)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Mean Fundamental Pitch (F0)</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#38BDF8', marginTop: '4px' }}>
            {telemetryData.mean_pitch_hz} <span style={{ fontSize: '13px', fontWeight: 500, color: '#94A3B8' }}>Hz</span>
          </div>
          <div style={{ fontSize: '11px', color: '#A5B4FC', marginTop: '2px' }}>
            ±{telemetryData.pitch_drift_hz} Hz drift range
          </div>
        </div>

        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(23, 20, 48, 0.65)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Dynamic Loudness Range</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#818CF8', marginTop: '4px' }}>
            {telemetryData.dynamic_range_db} <span style={{ fontSize: '13px', fontWeight: 500, color: '#94A3B8' }}>dBFS</span>
          </div>
          <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
            Floor: -54 dBFS • Peak: -8.2 dBFS
          </div>
        </div>

        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(23, 20, 48, 0.65)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Vocal Jitter & Shimmer</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: telemetryData.jitter_percent > 1.5 ? '#F87171' : '#34D399', marginTop: '4px' }}>
            {telemetryData.jitter_percent}% <span style={{ fontSize: '12px', fontWeight: 500, color: '#94A3B8' }}>/ {telemetryData.shimmer_percent}%</span>
          </div>
          <div style={{ fontSize: '11px', color: telemetryData.jitter_percent > 1.5 ? '#F87171' : '#34D399', marginTop: '2px' }}>
            {telemetryData.jitter_percent > 1.5 ? '⚠️ Elevated micro-tremors' : '✓ Normal voice stability'}
          </div>
        </div>

        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(23, 20, 48, 0.65)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Agitation & Stress Severity</div>
          <div
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: telemetryData.stress_level === 'Critical' ? '#EF4444' : '#10B981',
              marginTop: '4px',
            }}
          >
            {telemetryData.stress_level}
          </div>
          <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
            {telemetryData.stress_level === 'Critical' ? 'Customer escalation cues' : 'Professional negotiation tone'}
          </div>
        </div>
      </div>

      {/* Main Synchronized Time-Series Chart */}
      <div
        style={{
          borderRadius: '16px',
          backgroundColor: '#0E0C22',
          border: '1px solid rgba(139, 92, 246, 0.3)',
          padding: '24px',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* Track 1: Fundamental Pitch (F0 Track in Hz) */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#38BDF8' }}>
                Track 1: Fundamental Frequency F0 (Pitch in Hz)
              </span>
              <span style={{ fontSize: '11px', color: '#94A3B8' }}>Range: 80 - 360 Hz</span>
            </div>
            {activeSample && (
              <div style={{ fontSize: '12px', color: '#E2E8F0', fontFamily: 'monospace' }}>
                At {currentTimeSec.toFixed(1)}s: <strong style={{ color: '#38BDF8' }}>{activeSample.pitch_hz} Hz</strong> (Speaker: {activeSample.speaker.toUpperCase()})
              </div>
            )}
          </div>

          <div
            style={{
              position: 'relative',
              height: '160px',
              backgroundColor: 'rgba(17, 14, 38, 0.8)',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              overflow: 'hidden',
              cursor: 'crosshair',
            }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const ratio = Math.max(0, Math.min(1, clickX / rect.width));
              jumpToTime(Math.round(ratio * telemetryData.duration_sec * 10) / 10);
            }}
          >
            {/* Horizontal Grid lines */}
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '10px 0', pointerEvents: 'none' }}>
              <div style={{ borderTop: '1px dashed rgba(255,255,255,0.06)', width: '100%', position: 'relative' }}>
                <span style={{ position: 'absolute', right: '6px', top: '-14px', fontSize: '9px', color: '#64748B' }}>300 Hz</span>
              </div>
              <div style={{ borderTop: '1px dashed rgba(255,255,255,0.06)', width: '100%', position: 'relative' }}>
                <span style={{ position: 'absolute', right: '6px', top: '-14px', fontSize: '9px', color: '#64748B' }}>200 Hz</span>
              </div>
              <div style={{ borderTop: '1px dashed rgba(255,255,255,0.06)', width: '100%', position: 'relative' }}>
                <span style={{ position: 'absolute', right: '6px', top: '-14px', fontSize: '9px', color: '#64748B' }}>100 Hz</span>
              </div>
            </div>

            {/* Pitch SVG Curve */}
            <svg width="100%" height="100%" viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none">
              <defs>
                <linearGradient id="pitchGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Render Pitch path */}
              <path
                d={telemetryData.points
                  .map((p, idx) => {
                    const x = (p.time_sec / telemetryData.duration_sec) * chartWidth;
                    // Scale 0-350 Hz to chartHeight
                    const y = chartHeight - (p.pitch_hz / 360) * chartHeight;
                    return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.4"
              />

              {/* Anomaly markers */}
              {distinctAnomalies.map((anom, idx) => {
                const ax = (anom.time_sec / telemetryData.duration_sec) * chartWidth;
                const ay = chartHeight - (anom.pitch_hz / 360) * chartHeight;
                return (
                  <g key={idx}>
                    <circle cx={ax} cy={ay} r="6" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.5" />
                    <text x={ax} y={ay - 10} fill="#F87171" fontSize="10" fontWeight="700" textAnchor="middle">
                      Spike
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Playhead Scrubber Line */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${(currentTimeSec / telemetryData.duration_sec) * 100}%`,
                width: '2px',
                backgroundColor: '#FFFFFF',
                boxShadow: '0 0 10px #FFFFFF',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '-4px',
                  width: '10px',
                  height: '10px',
                  backgroundColor: '#FFFFFF',
                  borderRadius: '50%',
                }}
              />
            </div>
          </div>
        </div>

        {/* Track 2: RMS Loudness dBFS Curve */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#A855F7' }}>
                Track 2: RMS Loudness (dBFS Amplitude)
              </span>
              <span style={{ fontSize: '11px', color: '#94A3B8' }}>Dynamic: -60 dB to 0 dBFS</span>
            </div>
            {activeSample && (
              <div style={{ fontSize: '12px', color: '#E2E8F0', fontFamily: 'monospace' }}>
                At {currentTimeSec.toFixed(1)}s: <strong style={{ color: '#A855F7' }}>{activeSample.rms_db} dBFS</strong> (ZCR: {activeSample.zcr})
              </div>
            )}
          </div>

          <div
            style={{
              position: 'relative',
              height: '120px',
              backgroundColor: 'rgba(17, 14, 38, 0.8)',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              overflow: 'hidden',
              cursor: 'crosshair',
            }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const ratio = Math.max(0, Math.min(1, clickX / rect.width));
              jumpToTime(Math.round(ratio * telemetryData.duration_sec * 10) / 10);
            }}
          >
            <svg width="100%" height="100%" viewBox={`0 0 ${chartWidth} 160`} preserveAspectRatio="none">
              <defs>
                <linearGradient id="rmsGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#A855F7" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity="0.1" />
                </linearGradient>
              </defs>

              {/* Waveform Bars */}
              {telemetryData.points.map((p, idx) => {
                const x = (p.time_sec / telemetryData.duration_sec) * chartWidth;
                // Normalize dB (-60 to 0) to height (0 to 140)
                const normH = Math.max(4, ((p.rms_db + 60) / 60) * 140);
                const isOverThreshold = p.rms_db > -14;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={150 - normH}
                    width={chartWidth / telemetryData.total_samples - 0.4}
                    height={normH}
                    fill={isOverThreshold ? '#EF4444' : 'url(#rmsGrad)'}
                    opacity="0.85"
                  />
                );
              })}
            </svg>

            {/* Playhead Scrubber Line */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${(currentTimeSec / telemetryData.duration_sec) * 100}%`,
                width: '2px',
                backgroundColor: '#FFFFFF',
                boxShadow: '0 0 10px #FFFFFF',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>

        {/* Track 3: Voice Activity Detection (VAD) Timeline Bands */}
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#94A3B8', marginBottom: '6px' }}>
            Track 3: Voice Activity Detection (VAD) Active Speaker Diarization
          </div>
          <div
            style={{
              display: 'flex',
              height: '24px',
              borderRadius: '6px',
              overflow: 'hidden',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <div style={{ flex: '2', backgroundColor: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#94A3B8' }}>
              Silence (0-2s)
            </div>
            <div style={{ flex: '10', backgroundColor: '#4338CA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#FFFFFF', fontWeight: 600 }}>
              Sales Rep (2-12s)
            </div>
            <div style={{ flex: '1.5', backgroundColor: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#94A3B8' }}>
              Pause
            </div>
            <div style={{ flex: '12.5', backgroundColor: selectedCallId === 'CL-9024' ? '#DC2626' : '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#FFFFFF', fontWeight: 600 }}>
              Customer {selectedCallId === 'CL-9024' ? '(Agitated)' : '(Normal)'} (13.5-26s)
            </div>
            <div style={{ flex: '4', backgroundColor: '#4338CA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#FFFFFF', fontWeight: 600 }}>
              Sales Rep (26-30s)
            </div>
          </div>
        </div>
      </div>

      {/* Time-coded Acoustic Anomaly Log */}
      <div
        style={{
          borderRadius: '16px',
          backgroundColor: 'rgba(23, 20, 48, 0.65)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldAlert size={18} color="#F87171" />
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF', margin: 0 }}>
              Cassandra Acoustic Event & Anomaly Log ({distinctAnomalies.length} detected)
            </h2>
          </div>
          <span style={{ fontSize: '11px', color: '#94A3B8' }}>Click any event to seek playhead</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {distinctAnomalies.length === 0 ? (
            <div style={{ padding: '16px', textAlign: 'center', color: '#10B981', fontSize: '12px' }}>
              ✓ No acoustic anomalies or vocal distress detected in this partition.
            </div>
          ) : (
            distinctAnomalies.map((anom, idx) => (
              <div
                key={idx}
                onClick={() => jumpToTime(anom.time_sec)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  cursor: 'pointer',
                  transition: 'background-color 0.12s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#FCA5A5',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      backgroundColor: 'rgba(0,0,0,0.3)',
                    }}
                  >
                    00:{anom.time_sec.toFixed(1).padStart(4, '0')}s
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#FFFFFF' }}>
                    {anom.anomaly_label}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px', color: '#CBD5E1' }}>
                  <span>Pitch: <strong style={{ color: '#38BDF8' }}>{anom.pitch_hz} Hz</strong></span>
                  <span>Volume: <strong style={{ color: '#F87171' }}>{anom.rms_db} dBFS</strong></span>
                  <ArrowRight size={13} color="#F87171" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
