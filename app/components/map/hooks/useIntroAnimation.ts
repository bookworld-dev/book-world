import { useEffect, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import {
  INTRO_DURATION_MS,
  INTRO_END_ZOOM,
  INTRO_MIN_ZOOM,
  INTRO_START_ZOOM,
  SPIN_DEG_PER_SEC,
} from '../constants';
import { easeOutCubic } from '../geo';

type Options = {
  mapReady: boolean;
  mapRef: RefObject<MapRef | null>;
  introStartedAt: RefObject<number | null>;
  suppressZoomStopRef: RefObject<boolean>;
  spinTargetRef: RefObject<number>;
  spinSpeedRef: RefObject<number>;
  kickSpinLoopRef: RefObject<(() => void) | null>;
};

export function useIntroAnimation({
  mapReady,
  mapRef,
  introStartedAt,
  suppressZoomStopRef,
  spinTargetRef,
  spinSpeedRef,
  kickSpinLoopRef,
}: Options) {
  useEffect(() => {
    if (!mapReady) return;
    const map = mapRef.current?.getMap();
    if (!map) return;

    let cancelled = false;
    let raf = 0;
    let startAt: number | null = null;

    suppressZoomStopRef.current = true;
    map.stop();
    map.setZoom(INTRO_START_ZOOM);
    introStartedAt.current = -1;

    spinTargetRef.current = SPIN_DEG_PER_SEC;
    spinSpeedRef.current = SPIN_DEG_PER_SEC;
    kickSpinLoopRef.current?.();

    const finishIntro = () => {
      if (cancelled) return;
      map.setZoom(INTRO_END_ZOOM);
      map.setMinZoom(INTRO_MIN_ZOOM);
      introStartedAt.current = null;
      requestAnimationFrame(() => {
        suppressZoomStopRef.current = false;
      });
      spinTargetRef.current = SPIN_DEG_PER_SEC;
      spinSpeedRef.current = Math.max(spinSpeedRef.current, 0.05);
      kickSpinLoopRef.current?.();
    };

    const tickIntro = (now: number) => {
      if (cancelled) return;
      if (startAt === null) {
        startAt = now;
        map.setZoom(INTRO_START_ZOOM);
      }
      const t = Math.min(1, (now - startAt) / INTRO_DURATION_MS);
      map.setZoom(INTRO_START_ZOOM + (INTRO_END_ZOOM - INTRO_START_ZOOM) * easeOutCubic(t));
      if (t < 1) raf = requestAnimationFrame(tickIntro);
      else finishIntro();
    };

    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(tickIntro);
    });

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
    };
  }, [
    introStartedAt,
    kickSpinLoopRef,
    mapReady,
    mapRef,
    spinSpeedRef,
    spinTargetRef,
    suppressZoomStopRef,
  ]);
}
