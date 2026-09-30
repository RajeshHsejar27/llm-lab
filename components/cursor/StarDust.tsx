"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
  decay: number;
  isStar: boolean;
  rotation: number;
  rotSpeed: number;
}

export function StarDustCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -100, y: -100 });
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const spawnParticles = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2.5 + 0.5;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - Math.random() * 1.5,
          alpha: Math.random() * 0.8 + 0.2,
          size: Math.random() * 2.5 + 0.5,
          decay: Math.random() * 0.018 + 0.008,
          isStar: Math.random() > 0.45,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.15,
        });
      }
    };

    const drawStar = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      rot: number
    ) => {
      const spikes = 4;
      const inner = r * 0.38;
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = rot + (i * Math.PI) / spikes;
        const len = i % 2 === 0 ? r : inner;
        if (i === 0) c.moveTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        else c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      }
      c.closePath();
    };

    const drawCursor = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number
    ) => {
      // Outer ring
      c.beginPath();
      c.arc(x, y, 10, 0, Math.PI * 2);
      c.strokeStyle = "rgba(255,255,255,0.35)";
      c.lineWidth = 1;
      c.stroke();

      // Inner dot
      c.beginPath();
      c.arc(x, y, 2.5, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.95)";
      c.shadowColor = "rgba(255,255,255,0.8)";
      c.shadowBlur = 8;
      c.fill();
      c.shadowBlur = 0;
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw cursor
      drawCursor(ctx, mouseRef.current.x, mouseRef.current.y);

      // Filter dead particles
      particlesRef.current = particlesRef.current.filter((p) => p.alpha > 0);

      // Draw & update particles
      for (const p of particlesRef.current) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = `rgba(255,255,255,${p.alpha})`;
        ctx.shadowColor = "rgba(255,255,255,0.9)";
        ctx.shadowBlur = 4 + p.size * 2;

        if (p.isStar) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          drawStar(ctx, 0, 0, p.size * 1.6, 0);
          ctx.fill();
          ctx.translate(-p.x, -p.y);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.alpha -= p.decay;
        p.rotation += p.rotSpeed;
        p.vx *= 0.98;
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    animate();

    let lastX = -100;
    let lastY = -100;

    const onMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 4) {
        spawnParticles(e.clientX, e.clientY, Math.min(Math.floor(dist / 4), 4));
        lastX = e.clientX;
        lastY = e.clientY;
      }
    };

    const onClick = (e: MouseEvent) => {
      spawnParticles(e.clientX, e.clientY, 22);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("click", onClick);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("click", onClick);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[9999] pointer-events-none"
      style={{ mixBlendMode: "screen" }}
    />
  );
}
