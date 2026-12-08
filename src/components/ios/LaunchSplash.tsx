import { useEffect } from 'react';

export interface LaunchSplashProps {
  onRevealApp: () => void;
  onFinish: () => void;
}

const REVEAL_MS = 1640;
const FINISH_MS = 2720;
const REDUCED_FINISH_MS = 260;

/**
 * Transición de entrada "Respiración de Cristal" en cámara lenta (0.5×):
 * - Corre 100% en GPU (transform, opacity, blur) sin bloquear la carga de tasas.
 * - Tocar en cualquier punto la omite al instante.
 * - Respeta prefers-reduced-motion con un fundido corto y limpio.
 */
export function LaunchSplash({ onRevealApp, onFinish }: LaunchSplashProps) {
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      onRevealApp();
      const t = window.setTimeout(onFinish, REDUCED_FINISH_MS);
      return () => window.clearTimeout(t);
    }

    const revealTimer = window.setTimeout(onRevealApp, REVEAL_MS);
    const finishTimer = window.setTimeout(onFinish, FINISH_MS);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish, onRevealApp]);

  const handleSkip = () => {
    onRevealApp();
    onFinish();
  };

  return (
    <div
      role="presentation"
      onClick={handleSkip}
      className="launch-overlay fixed inset-0 z-50 flex flex-col items-center justify-center select-none"
      style={{ backgroundColor: 'var(--ios-bg-grouped)' }}
    >
      {/* Halo azul sutil respirando detrás del ícono */}
      <div
        aria-hidden="true"
        className="launch-halo pointer-events-none absolute h-[230px] w-[230px] rounded-full blur-2xl"
        style={{
          background:
            'radial-gradient(circle, rgba(10, 132, 255, 0.34) 0%, transparent 70%)',
        }}
      />

      {/* Squircle oficial de CuantoVE */}
      <div
        className="launch-icon relative flex h-[92px] w-[92px] items-center justify-center rounded-[26px]"
        style={{
          background: 'linear-gradient(180deg, #1A90FF 0%, #006BE6 100%)',
          boxShadow:
            '0 20px 44px -10px rgba(0, 122, 255, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
        }}
      >
        <svg
          width="56"
          height="56"
          viewBox="0 0 108 108"
          fill="none"
          aria-hidden="true"
        >
          <g className="launch-arrow-top">
            <path
              d="M30 43 L76 43 M64 31 L76 43 L64 55"
              stroke="#FFFFFF"
              strokeWidth="7.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <g className="launch-arrow-bottom">
            <path
              d="M78 65 L32 65 M44 53 L32 65 L44 77"
              stroke="#FFFFFF"
              strokeWidth="7.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      {/* Marca con enfoque sedoso */}
      <div
        className="launch-wordmark mt-[18px] text-[24px] leading-none font-bold tracking-[-0.03em]"
        style={{ color: 'var(--ios-label-primary)' }}
      >
        CuantoVE
      </div>
      <div
        className="launch-wordmark mt-1.5 text-[12px] font-medium tracking-[0.02em]"
        style={{ color: 'var(--ios-label-secondary)' }}
      >
        BCV · USDT · Euro
      </div>
    </div>
  );
}
