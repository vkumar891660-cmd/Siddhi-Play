import { useEffect, useRef } from 'react';
import type { SiddhiAudioEngine } from '../utils/audioEngine';

interface SoundWaveVisualizerProps {
  engine: SiddhiAudioEngine;
  isPlaying: boolean;
  height?: number;
}

export function SoundWaveVisualizer({
  engine,
  isPlaying,
  height = 56,
}: SoundWaveVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const bins = new Uint8Array(new ArrayBuffer(64));
    let rafId = 0;
    let phase = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth || 280;
      const h = canvas.clientHeight || height;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, h);

      const barCount = 32;
      const gap = 4;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

      const hasLive = isPlaying && engine.getFrequencyData(bins);
      if (isPlaying && !prefersReducedMotion) {
        phase += 0.08;
      }

      for (let i = 0; i < barCount; i++) {
        let ratio = 0.08;
        if (isPlaying) {
          if (hasLive) {
            const val = bins[Math.min(bins.length - 1, Math.floor((i / barCount) * 44))];
            ratio = Math.max(0.1, val / 255);
          } else {
            // Smooth fallback wave when cross-origin audio stream blocks WebAudio FFT
            ratio =
              0.24 +
              0.38 *
                Math.abs(
                  Math.sin(phase + i * 0.35) * Math.cos(phase * 0.5 - i * 0.18)
                );
          }
        } else {
          ratio = 0.08 + 0.04 * Math.sin(i * 0.5);
        }

        const barHeight = Math.max(4, ratio * (h - 6));
        const x = i * (barWidth + gap);
        const y = (h - barHeight) / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
        grad.addColorStop(0, '#7DD3FC');
        grad.addColorStop(0.5, '#2563EB');
        grad.addColorStop(1, '#38BDF8');

        ctx.fillStyle = grad;
        ctx.beginPath();
        const radius = Math.min(barWidth / 2, 4);
        ctx.roundRect(x, y, barWidth, barHeight, radius);
        ctx.fill();
      }

      ctx.restore();
      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [engine, isPlaying, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      className="w-full block"
      aria-label="Audio frequency visualizer"
    />
  );
}
