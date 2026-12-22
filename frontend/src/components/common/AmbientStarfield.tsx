import React, { useEffect, useRef } from 'react';

interface AmbientStarfieldProps {
  variant?: 'assistant' | 'general';
  className?: string;
}

export const AmbientStarfield: React.FC<AmbientStarfieldProps> = ({
  variant = 'assistant',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = motionQuery?.matches ?? false;

    let animationFrameId = 0;
    let width = 1;
    let height = 1;

    const palette =
      variant === 'general'
        ? ['rgba(52, 211, 153, 0.55)', 'rgba(56, 189, 248, 0.42)', 'rgba(226, 232, 240, 0.34)']
        : ['rgba(148, 163, 255, 0.48)', 'rgba(125, 211, 252, 0.36)', 'rgba(226, 232, 240, 0.3)'];

    const starCount = variant === 'general' ? 40 : 26;
    const stars = Array.from({ length: starCount }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.7 + Math.random() * 1.5,
      speedY: (variant === 'general' ? 0.14 : 0.09) + Math.random() * 0.22,
      driftX: (Math.random() - 0.5) * 0.07,
      alpha: 0.2 + Math.random() * 0.65,
      twinkleSpeed: 0.008 + Math.random() * 0.014,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      // Soft top ambient radial glow matching active workspace identity
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.12,
        10,
        width * 0.5,
        height * 0.3,
        Math.max(width, height) * 0.65
      );
      if (variant === 'general') {
        glow.addColorStop(0, 'rgba(16, 185, 129, 0.09)');
        glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
      } else {
        glow.addColorStop(0, 'rgba(99, 102, 241, 0.075)');
        glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      for (const star of stars) {
        if (!reducedMotion) {
          star.y += star.speedY / Math.max(420, height * 0.45);
          star.x += star.driftX / Math.max(420, width * 0.45);
          star.alpha += Math.sin(now * star.twinkleSpeed) * 0.007;
        }

        if (star.y > 1.03) {
          star.y = -0.03;
          star.x = Math.random();
        }
        if (star.x > 1.03) star.x = -0.03;
        if (star.x < -0.03) star.x = 1.03;

        const px = star.x * width;
        const py = star.y * height;
        const clampedAlpha = Math.max(0.12, Math.min(0.85, star.alpha));

        // Subtle falling star trail
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - star.driftX * 28, py - star.speedY * 38);
        ctx.strokeStyle = star.color;
        ctx.globalAlpha = clampedAlpha * 0.45;
        ctx.lineWidth = Math.max(0.6, star.radius * 0.65);
        ctx.stroke();

        // Star core
        ctx.beginPath();
        ctx.arc(px, py, star.radius, 0, Math.PI * 2);
        ctx.fillStyle = star.color;
        ctx.globalAlpha = clampedAlpha;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      drawFrame(now);
      if (!reducedMotion && !document.hidden) {
        animationFrameId = requestAnimationFrame(tick);
      }
    };

    const startOrStop = () => {
      cancelAnimationFrame(animationFrameId);
      drawFrame(performance.now());
      if (!reducedMotion && !document.hidden) {
        animationFrameId = requestAnimationFrame(tick);
      }
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      startOrStop();
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    startOrStop();
    document.addEventListener('visibilitychange', startOrStop);
    if (motionQuery && typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionChange);
    }

    return () => {
      cancelAnimationFrame(animationFrameId);
      document.removeEventListener('visibilitychange', startOrStop);
      if (motionQuery && typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', handleMotionChange);
      }
      observer.disconnect();
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full z-0 ${className}`}
    />
  );
};