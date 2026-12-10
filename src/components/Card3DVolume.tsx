import React, { useState } from 'react';
import { motion } from 'framer-motion';

interface Card3DVolumeProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  thickness?: 'sm' | 'md';
  disabled?: boolean;
}

/**
 * Envuelve una carta conservando intacto su arte original (/cards/<id>.png)
 * y agregando volumen 3D interactivo: inclinación tilt por puntero/toque,
 * grosor lateral tipo cartón/madera, sombra proyectada dinámica y brillo especular suave.
 */
export const Card3DVolume: React.FC<Card3DVolumeProps> = ({
  children,
  className = '',
  maxTilt = 14,
  thickness = 'sm',
  disabled = false,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const updateFromClientPoint = (
    clientX: number,
    clientY: number,
    el: HTMLDivElement,
  ) => {
    if (disabled) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 2 * maxTilt;
    const rx = (0.5 - py) * 2 * maxTilt;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100, active: true });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updateFromClientPoint(e.clientX, e.clientY, e.currentTarget);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (touch) {
      updateFromClientPoint(touch.clientX, touch.clientY, e.currentTarget);
    }
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const depthPx = thickness === 'md' ? 4 : 2.5;
  const shadowX = -tilt.ry * 0.9;
  const shadowY = 10 + tilt.rx * 0.7;

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onTouchMove={handleTouchMove}
      onTouchEnd={resetTilt}
      style={{ perspective: 900 }}
      className={`relative select-none ${className}`}
    >
      <motion.div
        animate={{
          rotateX: tilt.rx,
          rotateY: tilt.ry,
          scale: tilt.active ? 1.03 : 1,
        }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
        style={{
          transformStyle: 'preserve-3d',
          boxShadow: `${shadowX}px ${shadowY}px ${tilt.active ? 26 : 16}px rgba(0, 0, 0, ${
            tilt.active ? 0.58 : 0.42
          })`,
        }}
        className="relative h-full w-full rounded-xl"
      >
        {/* Grosor lateral sutil tipo cartón/madera detrás de la carta */}
        <div
          aria-hidden="true"
          style={{
            transform: `translateZ(-${depthPx}px) translateY(${depthPx * 0.6}px)`,
          }}
          className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-[#7c4d26] via-[#4a2b14] to-[#2a1609] ring-1 ring-[#1a0d05]"
        />

        {/* Arte original intacto */}
        <div className="relative h-full w-full overflow-hidden rounded-xl">
          {children}

          {/* Destello de brillo especular suave al pasar el cursor/toque */}
          <div
            aria-hidden="true"
            style={{
              opacity: tilt.active ? 0.42 : 0,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,250,230,0.85) 0%, rgba(255,235,180,0.22) 32%, transparent 68%)`,
            }}
            className="pointer-events-none absolute inset-0 rounded-xl mix-blend-overlay transition-opacity duration-200"
          />
        </div>
      </motion.div>
    </div>
  );
};
