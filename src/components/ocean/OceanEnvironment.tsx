import React, { Suspense, useEffect, useRef } from 'react';
import { ExperienceMode } from '../../services/oceanAudio';
import { ChatRoom, DirectConversation } from '../../types/chat.types';
import { ErrorBoundary } from '../common/ErrorBoundary';

const LazyOcean3DScene = React.lazy(() => import('./Ocean3DScene'));

interface OceanEnvironmentProps {
  mode: ExperienceMode;
  theme: 'dark' | 'light';
  pulseSignal?: number;
  rooms?: ChatRoom[];
  directConversations?: DirectConversation[];
  onSelectRoom?: (roomId: string) => void;
  onSelectDirectConversation?: (conv: DirectConversation) => void;
  interactiveReef?: boolean;
}

type TimePhase = 'morning' | 'afternoon' | 'evening' | 'night';

function getTimePhase(): TimePhase {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function getLightingColors(phase: TimePhase, theme: 'dark' | 'light') {
  if (theme === 'light') {
    return {
      top: '#0ea5e9',
      mid: '#0369a1',
      bottom: '#0c4a6e',
      ray: 'rgba(229, 247, 255, 0.16)',
      jelly: '#71EDDF',
      jellyAlt: '#B19CFF'
    };
  }
  switch (phase) {
    case 'morning':
      return {
        top: '#0c4a6e',
        mid: '#072a47',
        bottom: '#020B18',
        ray: 'rgba(253, 224, 71, 0.11)',
        jelly: '#71EDDF',
        jellyAlt: '#FF7597'
      };
    case 'afternoon':
      return {
        top: '#145D78',
        mid: '#09243D',
        bottom: '#020B18',
        ray: 'rgba(113, 237, 223, 0.12)',
        jelly: '#71EDDF',
        jellyAlt: '#B19CFF'
      };
    case 'evening':
      return {
        top: '#1e1b4b',
        mid: '#09243D',
        bottom: '#020B18',
        ray: 'rgba(177, 156, 255, 0.10)',
        jelly: '#B19CFF',
        jellyAlt: '#FF7597'
      };
    case 'night':
    default:
      return {
        top: '#041427',
        mid: '#031021',
        bottom: '#020B18',
        ray: 'rgba(113, 237, 223, 0.07)',
        jelly: '#71EDDF',
        jellyAlt: '#B19CFF'
      };
  }
}

export const OceanEnvironment: React.FC<OceanEnvironmentProps> = ({
  mode,
  theme,
  pulseSignal = 0,
  rooms = [],
  directConversations = [],
  onSelectRoom,
  onSelectDirectConversation,
  interactiveReef = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseGlowRef = useRef(0);
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (pulseSignal > 0) {
      pulseGlowRef.current = 1;
    }
  }, [pulseSignal]);

  useEffect(() => {
    if (mode === 'lite') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, mode === 'immersive' ? 1.75 : 1.25);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const isMobile = width < 768;
    const bubbleCount = mode === 'immersive' ? (isMobile ? 22 : 42) : (isMobile ? 12 : 20);
    const fishCount = mode === 'immersive' ? (isMobile ? 10 : 18) : (isMobile ? 5 : 9);
    const jellyCount = mode === 'immersive' ? (isMobile ? 3 : 5) : 2;

    const bubbles = Array.from({ length: bubbleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 3.4,
      speed: 0.25 + Math.random() * 0.55,
      sway: Math.random() * Math.PI * 2,
      alpha: 0.15 + Math.random() * 0.35
    }));

    const fishes = Array.from({ length: fishCount }, (_, idx) => ({
      x: Math.random() * width,
      y: height * (0.18 + Math.random() * 0.62),
      vx: (0.45 + Math.random() * 0.55) * (idx % 2 === 0 ? 1 : -1),
      size: 6 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2
    }));

    const jellies = Array.from({ length: jellyCount }, (_, idx) => ({
      x: width * (0.15 + (idx / Math.max(jellyCount, 1)) * 0.72),
      y: height * (0.2 + Math.random() * 0.5),
      scale: 0.75 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      driftX: (Math.random() - 0.5) * 0.18,
      driftY: -0.12 - Math.random() * 0.12,
      alt: idx % 2 === 1
    }));

    const ripples: Array<{ x: number; y: number; r: number; alpha: number }> = [];
    const whale = {
      x: -240,
      y: height * 0.32,
      active: mode === 'immersive',
      speed: 0.35
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ripples.length > 6) ripples.shift();
      ripples.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.45 });
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let time = 0;

    const draw = () => {
      if (document.hidden) {
        animId = requestAnimationFrame(draw);
        return;
      }

      time += 0.016;
      if (pulseGlowRef.current > 0) {
        pulseGlowRef.current = Math.max(0, pulseGlowRef.current - 0.015);
      }

      const lighting = getLightingColors(getTimePhase(), theme);
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, lighting.top);
      grad.addColorStop(0.5, lighting.mid);
      grad.addColorStop(1, lighting.bottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Volumetric sunlight rays
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const baseX = width * (0.15 + i * 0.24) + Math.sin(time * 0.3 + i) * 30;
        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + 120, height * 0.85);
        rayGrad.addColorStop(0, lighting.ray);
        rayGrad.addColorStop(1, 'rgba(2, 11, 24, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX - 30, 0);
        ctx.lineTo(baseX + 60, 0);
        ctx.lineTo(baseX + 210, height * 0.85);
        ctx.lineTo(baseX + 10, height * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Distant whale silhouette in Immersive mode
      if (whale.active) {
        whale.x += whale.speed;
        if (whale.x > width + 260) {
          whale.x = -260;
          whale.y = height * (0.2 + Math.random() * 0.38);
        }
        ctx.save();
        ctx.translate(whale.x, whale.y + Math.sin(time * 0.7) * 10);
        ctx.fillStyle = 'rgba(113, 237, 223, 0.05)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 95, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-88, 0);
        ctx.lineTo(-125, -18 + Math.sin(time * 2) * 5);
        ctx.lineTo(-115, 0);
        ctx.lineTo(-125, 18 + Math.sin(time * 2) * 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Schools of fish
      ctx.save();
      fishes.forEach((f) => {
        f.x += f.vx;
        f.y += Math.sin(time * 1.4 + f.phase) * 0.22;
        if (f.x > width + 30) f.x = -30;
        if (f.x < -30) f.x = width + 30;
        const dir = f.vx >= 0 ? 1 : -1;
        ctx.fillStyle = 'rgba(229, 247, 255, 0.14)';
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.size, f.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(f.x - dir * f.size * 0.9, f.y);
        ctx.lineTo(f.x - dir * f.size * 1.5, f.y - f.size * 0.4);
        ctx.lineTo(f.x - dir * f.size * 1.5, f.y + f.size * 0.4);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();

      // Bioluminescent jellyfish
      jellies.forEach((j) => {
        j.x += j.driftX + Math.sin(time * 0.5 + j.phase) * 0.15;
        j.y += j.driftY + Math.sin(time * 1.2 + j.phase) * 0.18;
        if (j.y < -80) {
          j.y = height + 70;
          j.x = width * (0.1 + Math.random() * 0.8);
        }
        if (j.x < -60) j.x = width + 60;
        if (j.x > width + 60) j.x = -60;

        const baseColor = j.alt ? lighting.jellyAlt : lighting.jelly;
        const glowBoost = 0.2 + pulseGlowRef.current * 0.35;
        ctx.save();
        ctx.translate(j.x, j.y);
        ctx.scale(j.scale, j.scale);

        // Bell
        const bellGrad = ctx.createRadialGradient(0, -6, 2, 0, 0, 26);
        bellGrad.addColorStop(0, baseColor);
        bellGrad.addColorStop(1, 'rgba(113, 237, 223, 0.04)');
        ctx.globalAlpha = glowBoost;
        ctx.fillStyle = bellGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 22 + Math.sin(time * 2 + j.phase) * 2, Math.PI, 0);
        ctx.quadraticCurveTo(10, 6, 0, 4);
        ctx.quadraticCurveTo(-10, 6, -22, 0);
        ctx.fill();

        // Tentacles
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = glowBoost * 0.8;
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(t * 6, 4);
          const wave = Math.sin(time * 2.5 + j.phase + t) * 7;
          ctx.quadraticCurveTo(t * 6 + wave, 22, t * 5 - wave * 0.6, 42);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Rising bubbles
      ctx.save();
      bubbles.forEach((b) => {
        b.y -= b.speed;
        b.x += Math.sin(time + b.sway) * 0.25;
        if (b.y < -12) {
          b.y = height + 12;
          b.x = Math.random() * width;
        }
        ctx.strokeStyle = `rgba(229, 247, 255, ${b.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();

      // Interactive water ripples
      ctx.save();
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 2.2;
        rp.alpha -= 0.014;
        if (rp.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(113, 237, 223, ${rp.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mode, theme]);

  if (mode === 'lite') {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          background:
            theme === 'light'
              ? 'linear-gradient(180deg, #0ea5e9 0%, #0369a1 55%, #0c4a6e 100%)'
              : 'radial-gradient(circle at 25% 15%, #145D78 0%, #09243D 45%, #020B18 100%)'
        }}
      />
    );
  }

  if (mode === 'immersive' && !prefersReduced) {
    const fallbackCanvas = (
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          background:
            theme === 'light'
              ? 'linear-gradient(180deg, #0ea5e9 0%, #0369a1 55%, #0c4a6e 100%)'
              : 'radial-gradient(circle at 25% 15%, #145D78 0%, #09243D 45%, #020B18 100%)'
        }}
      />
    );
    return (
      <ErrorBoundary fallback={fallbackCanvas}>
        <Suspense fallback={fallbackCanvas}>
          <LazyOcean3DScene
            theme={theme}
            pulseSignal={pulseSignal}
            rooms={rooms}
            directConversations={directConversations}
            onSelectRoom={onSelectRoom}
            onSelectDirectConversation={onSelectDirectConversation}
            interactiveReef={interactiveReef}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none'
      }}
    />
  );
};
