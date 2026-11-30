import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import {
  IDLE_RESUME_MS,
  IDLE_ZOOM_MS,
  INTRO_END_ZOOM,
  INTRO_MIN_ZOOM,
  SPIN_DEG_PER_SEC,
  SPIN_STOP_LAMBDA,
} from '../constants';
import { easeOutCubic } from '../geo';

type Options = {
  mapRef: RefObject<MapRef | null>;
  selectedCodeRef: RefObject<string | null>;
  introStartedAt: RefObject<number | null>;
  suppressZoomStopRef: RefObject<boolean>;
  lastActivityRef: RefObject<number>;
  kickSpinLoopRef: RefObject<(() => void) | null>;
};

export function useGlobeSpin({
  mapRef,
  selectedCodeRef,
  introStartedAt,
  suppressZoomStopRef,
  lastActivityRef,
  kickSpinLoopRef,
}: Options) {
  const spinRaf = useRef<number | null>(null);
  const spinSpeedRef = useRef(SPIN_DEG_PER_SEC);
  const spinTargetRef = useRef(SPIN_DEG_PER_SEC);
  const lastSpinTs = useRef<number | null>(null);

  const noteActivity = useCallback(() => {
    lastActivityRef.current = performance.now();
  }, [lastActivityRef]);

  const stopSpin = useCallback((immediate = false) => {
    spinTargetRef.current = 0;
    if (immediate) spinSpeedRef.current = 0;
  }, []);

  const lockMinZoom = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    suppressZoomStopRef.current = true;
    map.setMinZoom(INTRO_MIN_ZOOM);
    if (map.getZoom() < INTRO_MIN_ZOOM) map.setZoom(INTRO_MIN_ZOOM);
    requestAnimationFrame(() => {
      suppressZoomStopRef.current = false;
    });
  }, [mapRef, suppressZoomStopRef]);

  const haltIntroAndSpin = useCallback(() => {
    introStartedAt.current = null;
    stopSpin(true);
    lockMinZoom();
  }, [introStartedAt, lockMinZoom, stopSpin]);

  const resumeIdleGlobe = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map || selectedCodeRef.current) return;

    noteActivity();
    suppressZoomStopRef.current = true;
    lockMinZoom();

    if (map.getZoom() > INTRO_END_ZOOM + 0.05) {
      map.easeTo({
        zoom: INTRO_END_ZOOM,
        duration: IDLE_ZOOM_MS,
        easing: easeOutCubic,
        essential: true,
      });
    }

    spinTargetRef.current = SPIN_DEG_PER_SEC;
    if (spinSpeedRef.current < 0.05) spinSpeedRef.current = 0.05;
    kickSpinLoopRef.current?.();

    window.setTimeout(() => {
      suppressZoomStopRef.current = false;
    }, IDLE_ZOOM_MS + 100);
  }, [kickSpinLoopRef, lockMinZoom, mapRef, noteActivity, selectedCodeRef, suppressZoomStopRef]);

  useEffect(() => {
    const tick = (now: number) => {
      const last = lastSpinTs.current ?? now;
      const dt = Math.min(0.05, (now - last) / 1000);
      lastSpinTs.current = now;

      const speed = spinSpeedRef.current;
      const target = spinTargetRef.current;
      const nextSpeed = speed + (target - speed) * (1 - Math.exp(-SPIN_STOP_LAMBDA * dt));
      spinSpeedRef.current = Math.abs(nextSpeed) < 0.01 ? 0 : nextSpeed;

      const map = mapRef.current?.getMap();

      if (selectedCodeRef.current) {
        spinTargetRef.current = 0;
        spinSpeedRef.current = 0;
        spinRaf.current = null;
        lastSpinTs.current = null;
        return;
      }

      const canSpin = spinSpeedRef.current > 0
        && (introStartedAt.current !== null || (map && !map.isMoving()));
      if (map && canSpin) {
        const center = map.getCenter();
        map.setCenter([center.lng - spinSpeedRef.current * dt, center.lat]);
      }

      if (spinSpeedRef.current > 0 || spinTargetRef.current > 0 || introStartedAt.current !== null) {
        spinRaf.current = requestAnimationFrame(tick);
      } else {
        spinRaf.current = null;
        lastSpinTs.current = null;
      }
    };

    const kickSpinLoop = () => {
      if (spinRaf.current !== null) return;
      lastSpinTs.current = null;
      spinRaf.current = requestAnimationFrame(tick);
    };
    kickSpinLoopRef.current = kickSpinLoop;
    kickSpinLoop();

    const idleTimer = window.setInterval(() => {
      if (selectedCodeRef.current) {
        spinTargetRef.current = 0;
        spinSpeedRef.current = 0;
        return;
      }
      if (performance.now() - lastActivityRef.current < IDLE_RESUME_MS) return;
      if (spinTargetRef.current > 0 && spinSpeedRef.current > 0.5) {
        const map = mapRef.current?.getMap();
        if (!map || map.getZoom() <= INTRO_END_ZOOM + 0.05) {
          noteActivity();
          return;
        }
      }
      resumeIdleGlobe();
    }, 1000);

    return () => {
      kickSpinLoopRef.current = null;
      window.clearInterval(idleTimer);
      if (spinRaf.current !== null) {
        cancelAnimationFrame(spinRaf.current);
        spinRaf.current = null;
      }
      lastSpinTs.current = null;
    };
  }, [
    introStartedAt,
    kickSpinLoopRef,
    lastActivityRef,
    mapRef,
    noteActivity,
    resumeIdleGlobe,
    selectedCodeRef,
  ]);

  return {
    spinSpeedRef,
    spinTargetRef,
    noteActivity,
    stopSpin,
    lockMinZoom,
    haltIntroAndSpin,
  };
}
