'use client';

import React, { useEffect, useRef, type CSSProperties } from 'react';

export interface RisingLinesProps {
  color?: string;
  glowColor?: string;
  lineCount?: number;
  particleCount?: number;
  speed?: number;
  className?: string;
  style?: CSSProperties;
}

interface Streak {
  x: number;
  y: number;
  len: number;
  vy: number;
  width: number;
  alpha: number;
}

interface Particle {
  x: number;
  y: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export const RisingLines: React.FC<RisingLinesProps> = ({
  color = '#D946EF',
  glowColor = '#A855F7',
  lineCount = 58,
  particleCount = 34,
  speed = 1,
  className = '',
  style,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let alive = true;

    const streaks: Streak[] = [];
    const particles: Particle[] = [];

    const spawnStreak = (randomY = false): Streak => {
      const horizonY = height - 2;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * horizonY : horizonY + Math.random() * 12,
        len: 55 + Math.random() * 190,
        vy: (0.45 + Math.random() * 1.15) * speed,
        width: Math.random() > 0.78 ? 1.8 : 1.0,
        alpha: 0.25 + Math.random() * 0.65,
      };
    };

    const spawnParticle = (randomY = false): Particle => {
      const horizonY = height - 2;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * horizonY : horizonY - Math.random() * 12,
        vy: (0.25 + Math.random() * 0.55) * speed,
        size: 1 + Math.random() * 1.6,
        alpha: 0.2 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      const parent = canvas.parentElement;
      width = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
      height = Math.max(1, parent ? parent.clientHeight : window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      streaks.length = 0;
      particles.length = 0;
      for (let i = 0; i < lineCount; i++) streaks.push(spawnStreak(true));
      for (let i = 0; i < particleCount; i++) particles.push(spawnParticle(true));
    };

    const draw = (now: number) => {
      if (!alive) return;
      ctx.clearRect(0, 0, width, height);

      const horizonY = height - 2;

      // Ambient purple radial bloom rising from the bottom edge
      const bloom = ctx.createRadialGradient(
        width * 0.5,
        horizonY,
        10,
        width * 0.5,
        horizonY,
        Math.max(width * 0.48, 300)
      );
      bloom.addColorStop(0, 'rgba(217, 70, 239, 0.30)');
      bloom.addColorStop(0.35, 'rgba(168, 85, 247, 0.16)');
      bloom.addColorStop(0.75, 'rgba(88, 28, 135, 0.05)');
      bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, Math.max(0, horizonY - height * 0.7), width, height);

      // Horizontal glowing horizon line pinned at bottom
      const lineGrad = ctx.createLinearGradient(width * 0.04, horizonY, width * 0.96, horizonY);
      lineGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
      lineGrad.addColorStop(0.2, 'rgba(192, 132, 252, 0.55)');
      lineGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
      lineGrad.addColorStop(0.8, 'rgba(192, 132, 252, 0.55)');
      lineGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');

      ctx.save();
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = color;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(width * 0.04, horizonY);
      ctx.lineTo(width * 0.96, horizonY);
      ctx.stroke();
      ctx.restore();

      // Vertical rising light streaks
      for (let i = 0; i < streaks.length; i++) {
        const s = streaks[i];
        if (!reduceMotion) {
          s.y -= s.vy;
          if (s.y + s.len < 0) {
            streaks[i] = spawnStreak(false);
            continue;
          }
        }

        const heightFade = Math.max(0, Math.min(1, s.y / (horizonY * 0.95)));
        const opacity = s.alpha * (0.35 + 0.65 * heightFade);

        const grad = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.len);
        grad.addColorStop(0, `rgba(255, 255, 255, ${opacity.toFixed(3)})`);
        grad.addColorStop(0.18, `rgba(232, 121, 249, ${(opacity * 0.75).toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(168, 85, 247, ${(opacity * 0.25).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, Math.min(horizonY, s.y + s.len));
        ctx.stroke();

        // Bright tip speck
        ctx.fillStyle = `rgba(255, 255, 255, ${(opacity * 0.9).toFixed(3)})`;
        ctx.fillRect(s.x - s.width * 0.5, s.y - 1, s.width, 2);
      }

      // Floating dust particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reduceMotion) {
          p.y -= p.vy;
          if (p.y < 0) {
            particles[i] = spawnParticle(false);
            continue;
          }
        }
        const twinkle = 0.55 + 0.45 * Math.sin(now * 0.002 + p.phase);
        const a = p.alpha * twinkle;
        ctx.fillStyle = `rgba(232, 121, 249, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduceMotion) {
        raf = requestAnimationFrame(draw);
      }
    };

    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    resize();
    raf = requestAnimationFrame(draw);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [color, glowColor, lineCount, particleCount, speed]);

  return (
    <div
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        ...style,
      }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
};

export default RisingLines;
