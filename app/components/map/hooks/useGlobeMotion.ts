import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import type { Map as MapboxMap } from 'mapbox-gl';
import { INTRO_START_ZOOM } from '../constants';
import { easeOutCubic } from '../geo';

const SPIN_DEG_PER_SEC = 3.2;
const SPIN_STOP_LAMBDA = 2.8;
const INTRO_END_ZOOM = 2.1;
const INTRO_MIN_ZOOM = 1.95;
const INTRO_DURATION_MS = 1600;
const IDLE_RESUME_MS = 30_000;
const IDLE_ZOOM_MS = 1400;
const IDLE_CHECK_MS = 1000;

type Motion = {
  speed: number;
  target: number;
  intro: boolean;
  quietZoom: boolean;
  selected: boolean;
  lastActivity: number;
};

const createMotion = (): Motion => ({
  speed: 0,
  target: 0,
  intro: false,
  quietZoom: false,
  selected: false,
  lastActivity: 0,
});

const approach = (speed: number, target: number, dt: number) => {
  const next = speed + (target - speed) * (1 - Math.exp(-SPIN_STOP_LAMBDA * dt));
  return Math.abs(next) < 0.01 ? 0 : next;
};

const introZoomAt = (elapsedMs: number) =>
  INTRO_START_ZOOM
  + (INTRO_END_ZOOM - INTRO_START_ZOOM) * easeOutCubic(Math.min(1, elapsedMs / INTRO_DURATION_MS));

const rotate = (map: MapboxMap, degrees: number) => {
  const { lng, lat } = map.getCenter();
  map.setCenter([lng - degrees, lat]);
};

const clampMinZoom = (map: MapboxMap) => {
  map.setMinZoom(INTRO_MIN_ZOOM);
  if (map.getZoom() < INTRO_MIN_ZOOM) map.setZoom(INTRO_MIN_ZOOM);
};

const withQuietZoom = (motion: Motion, action: () => void, releaseAfterMs?: number) => {
  motion.quietZoom = true;
  action();
  const release = () => {
    motion.quietZoom = false;
  };
  if (releaseAfterMs === undefined) requestAnimationFrame(release);
  else window.setTimeout(release, releaseAfterMs);
};

const startSpin = (motion: Motion) => {
  motion.target = SPIN_DEG_PER_SEC;
  motion.speed = Math.max(motion.speed, 0.05);
};

const shouldResumeIdle = (motion: Motion, now: number) =>
  !motion.selected
  && !motion.intro
  && motion.target === 0
  && now - motion.lastActivity >= IDLE_RESUME_MS;

const resumeIdleSpin = (map: MapboxMap, motion: Motion) => {
  motion.lastActivity = performance.now();
  withQuietZoom(motion, () => {
    clampMinZoom(map);
    if (map.getZoom() > INTRO_END_ZOOM + 0.05) {
      map.easeTo({ zoom: INTRO_END_ZOOM, duration: IDLE_ZOOM_MS, easing: easeOutCubic, essential: true });
    }
  }, IDLE_ZOOM_MS + 100);
  startSpin(motion);
};

export const useGlobeMotion = (
  mapRef: RefObject<MapRef | null>,
  mapReady: boolean,
  selectedCode: string | null,
) => {
  const motion = useRef<Motion>(createMotion());
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    motion.current.selected = selectedCode !== null;
    if (selectedCode) {
      motion.current.target = 0;
      motion.current.speed = 0;
    }
  }, [selectedCode]);

  const noteActivity = useCallback(() => {
    motion.current.lastActivity = performance.now();
  }, []);

  const stopSpin = useCallback((immediate = false) => {
    motion.current.target = 0;
    if (immediate) motion.current.speed = 0;
  }, []);

  const haltSpin = useCallback(() => {
    motion.current.intro = false;
    setIntroDone(true);
    stopSpin(true);
    const map = mapRef.current?.getMap();
    if (map) withQuietZoom(motion.current, () => clampMinZoom(map));
  }, [mapRef, stopSpin]);

  const onZoomStart = useCallback(() => {
    if (motion.current.intro || motion.current.quietZoom) return;
    noteActivity();
    stopSpin();
  }, [noteActivity, stopSpin]);

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!mapReady || !map) return;

    const state = motion.current;
    let raf = 0;
    let lastFrame: number | null = null;
    let introStart: number | null = null;

    Object.assign(state, {
      intro: true,
      quietZoom: true,
      speed: SPIN_DEG_PER_SEC,
      target: SPIN_DEG_PER_SEC,
      lastActivity: performance.now(),
    });
    map.stop();
    map.setZoom(INTRO_START_ZOOM);

    const finishIntro = () => {
      state.intro = false;
      setIntroDone(true);
      map.setMinZoom(INTRO_MIN_ZOOM);
      requestAnimationFrame(() => {
        state.quietZoom = false;
      });
    };

    const tick = (now: number) => {
      const dt = lastFrame === null ? 0 : Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      if (state.intro) {
        introStart ??= now;
        map.setZoom(introZoomAt(now - introStart));
        if (now - introStart >= INTRO_DURATION_MS) finishIntro();
      }

      state.speed = state.selected ? 0 : approach(state.speed, state.target, dt);
      if (state.speed > 0 && (state.intro || !map.isMoving())) rotate(map, state.speed * dt);

      raf = requestAnimationFrame(tick);
    };

    const engage = () => {
      noteActivity();
      haltSpin();
    };

    const idleTimer = window.setInterval(() => {
      if (shouldResumeIdle(state, performance.now())) resumeIdleSpin(map, state);
    }, IDLE_CHECK_MS);

    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(tick);
    });
    map.on('mousedown', engage);
    map.on('touchstart', engage);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(idleTimer);
      map.off('mousedown', engage);
      map.off('touchstart', engage);
    };
  }, [haltSpin, mapReady, mapRef, noteActivity]);

  return { introDone, noteActivity, stopSpin, haltSpin, onZoomStart };
};
