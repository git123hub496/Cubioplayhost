import React, { useEffect, useRef } from 'react';
import { PetEggId } from '../types';
import { drawEggOnCanvas, drawPetOnCanvas } from '../services/petRenderer';

interface PetVisualProps {
  petId?: string;
  eggId?: PetEggId;
  size?: number;
  animate?: boolean;
  facing?: 'left' | 'right';
  className?: string;
}

export const PetVisual: React.FC<PetVisualProps> = ({
  petId,
  eggId,
  size = 56,
  animate = true,
  facing = 'right',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = animate ? (now - start) / 1000 : 0;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      if (eggId) {
        drawEggOnCanvas(ctx, eggId, size / 2, size / 2 + 1, size * 0.85, t);
      } else if (petId) {
        const rollAngle = petId === 'lava_rock' && animate ? t * 2.2 : 0;
        drawPetOnCanvas(
          ctx,
          petId,
          size / 2,
          size / 2 + 2,
          size * 0.86,
          facing,
          t,
          rollAngle
        );
      }
      ctx.restore();

      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [petId, eggId, size, animate, facing]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`shrink-0 pointer-events-none select-none ${className}`}
    />
  );
};
