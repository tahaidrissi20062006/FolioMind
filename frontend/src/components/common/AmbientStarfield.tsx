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

    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animationFrameId = 0;
    let width = 0;
    let height = 0;

    const palette =
      variant === 'general'
        ? ['rgba(52, 211, 153, 0.55)', 'rgba(110, 231, 183, 0.4)', 'rgba(226, 232, 240, 0.35)']
        : ['rgba(167, 139, 250, 0.45)', 'rgba(52, 211, 153, 0.35)', 'rgba(226, 232, 240, 0.3)'];

    const starCount = variant === 'general' ? 42 : 28;
    const stars = Array.from({ length: starCount }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.7 + Math.random() * 1.6,
      speedY: (variant === 'general' ? 0.14 : 0.09) + Math.random() * 0.22,
      driftX: (Math.random() - 0.5) * 0.08,
      alpha: 0.2 + Math.random() * 0.65,
      twinkleSpeed: 0.008 + Math.random() * 0.015,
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

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // توهج علوي خفيف يلائم هوية التبويب
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.12,
        10,
        width * 0.5,
        height * 0.25,
        Math.max(width, height) * 0.65
      );
      if (variant === 'general') {
        glow.addColorStop(0, 'rgba(16, 185, 129, 0.09)');
        glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
      } else {
        glow.addColorStop(0, 'rgba(139, 92, 246, 0.07)');
        glow.addColorStop(1, 'rgba(139, 92, 246, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      for (const star of stars) {
        if (!prefersReducedMotion) {
          star.y += star.speedY / Math.max(400, height * 0.45);
          star.x += star.driftX / Math.max(400, width * 0.45);
          star.alpha += Math.sin(performance.now() * star.twinkleSpeed) * 0.008;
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

        // ذيل خفيف للنجوم المتساقطة
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - star.driftX * 26, py - star.speedY * 36);
        ctx.strokeStyle = star.color;
        ctx.globalAlpha = clampedAlpha * 0.45;
        ctx.lineWidth = Math.max(0.6, star.radius * 0.65);
        ctx.stroke();

        // نواة النجمة
        ctx.beginPath();
        ctx.arc(px, py, star.radius, 0, Math.PI * 2);
        ctx.fillStyle = star.color;
        ctx.globalAlpha = clampedAlpha;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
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