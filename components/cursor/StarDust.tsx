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
  let animating = false;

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
      // Wake up the animation loop if it was paused
      if (!animating) {
        animating = true;
        animate();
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

    const isLight = () =>
      document.documentElement.getAttribute("data-theme") === "light";

    const drawCursor = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      light: boolean
    ) => {
      const ring  = light ? "rgba(0,0,0,0.25)"  : "rgba(255,255,255,0.35)";
      const dot   = light ? "rgba(0,0,0,0.90)"  : "rgba(255,255,255,0.95)";
      const glow  = light ? "rgba(0,0,0,0.5)"   : "rgba(255,255,255,0.8)";

      c.beginPath();
      c.arc(x, y, 10, 0, Math.PI * 2);
      c.strokeStyle = ring;
      c.lineWidth = 1;
      c.stroke();

      c.beginPath();
      c.arc(x, y, 2.5, 0, Math.PI * 2);
      c.fillStyle = dot;
      c.shadowColor = glow;
      c.shadowBlur = 6;   // reduced from 8
      c.fill();
      c.shadowBlur = 0;
    };

    const animate = () => {
      if (!animating) return;

      const light = isLight();

      // Set blend mode once per frame only when particles exist or cursor moved
      canvas.style.mixBlendMode = light ? "multiply" : "screen";

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw cursor immediately at current mouse position (zero lag)
      drawCursor(ctx, mouseRef.current.x, mouseRef.current.y, light);

      // Filter out dead particles
      const particles = particlesRef.current;
      let alive = 0;
      for (let i = 0; i < particles.length; i++) {
        if (particles[i].alpha > 0) {
          particles[alive++] = particles[i];
        }
      }
      particles.length = alive;

      if (alive === 0) {
        // Nothing to draw besides cursor — pause the loop until next interaction
        animating = false;
        return;
      }

      const particleColor = light
        ? (a: number) => `rgba(0,0,0,${a})`
        : (a: number) => `rgba(255,255,255,${a})`;
      const particleGlow = light ? "rgba(0,0,0,0.6)" : "rgba(255,255,255,0.9)";

      // Batch-draw particles without save/restore per particle
      for (const p of particles) {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = particleColor(p.alpha);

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

        // Physics update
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
      animating = false;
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
