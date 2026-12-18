import { memo, useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../types/dashboard';

const CROSSFADE_DURATION_MS = 400;

interface AtmosphericLayerProps {
  backdropTheme: ThemeMode;
  isActive: boolean;
  isTransitioning: boolean;
}

const AtmosphericLayer = memo(function AtmosphericLayer({
  backdropTheme,
  isActive,
  isTransitioning,
}: AtmosphericLayerProps) {
  const shouldPauseAmbient = !isActive || isTransitioning;

  return (
    <div
      data-backdrop-theme={backdropTheme}
      data-testid={`backdrop-layer-${backdropTheme}`}
      className={`exflow-backdrop-layer pointer-events-none fixed inset-0 overflow-hidden ${
        shouldPauseAmbient ? 'exflow-layer-paused' : ''
      }`}
      style={{ opacity: isActive ? 1 : 0 }}
    >
      <div className="exflow-ambient-base absolute inset-0" />
      <div className="exflow-flow-undercurrent absolute -inset-[22%]" />
      <div className="exflow-flow-turquoise absolute -inset-[24%]" />
      <div className="exflow-flow-emerald absolute -inset-[22%]" />
      <div className="exflow-flow-negative-space absolute inset-0" />
      <div className="exflow-ambient-grain absolute inset-0" />
    </div>
  );
});

interface BackgroundStageProps {
  theme: ThemeMode;
}

export const BackgroundStage = memo(function BackgroundStage({
  theme,
}: BackgroundStageProps) {
  const [isTransitioning, setIsTransitioning] = useState(false);
  const isFirstRenderRef = useRef(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setIsTransitioning(false);
      return;
    }

    setIsTransitioning(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setIsTransitioning(false);
      timerRef.current = null;
    }, CROSSFADE_DURATION_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [theme]);

  return (
    <div
      aria-hidden="true"
      data-testid="ambient-backdrop"
      data-transitioning={isTransitioning ? 'true' : 'false'}
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${
        isTransitioning ? 'exflow-backdrop-transitioning' : ''
      }`}
    >
      <AtmosphericLayer
        backdropTheme="dark"
        isActive={theme === 'dark'}
        isTransitioning={isTransitioning}
      />
      <AtmosphericLayer
        backdropTheme="light"
        isActive={theme === 'light'}
        isTransitioning={isTransitioning}
      />
    </div>
  );
});
