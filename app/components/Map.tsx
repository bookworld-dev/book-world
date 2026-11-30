"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import ReactMap, { Source, Layer } from 'react-map-gl/mapbox';
import type { MapRef } from 'react-map-gl/mapbox';
import { LngLatBounds } from 'mapbox-gl';
import type { FillLayerSpecification, Map as MapboxMap, MapMouseEvent } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Location } from '@/app/lib/types';
import BookDetails from './BookDetails';

type Props = {
  activeLocations: Location[];
};

type HoverInfo = { x: number; y: number; name: string } | null;
type HighlightSlot = { code: string; opacity: number };

const ZOOM_THRESHOLD = 4;
const HOVER_FADE_MS = 500;
const SPIN_DEG_PER_SEC = 3.2;
const SPIN_STOP_LAMBDA = 2.8;
const INTRO_START_ZOOM = 0.55;
const INTRO_END_ZOOM = 2.1;
const INTRO_MIN_ZOOM = 1.95;
const INTRO_DURATION_MS = 1600;
const FOCUS_DURATION_MS = 1400;
const COUNTRY_FOCUS_ZOOM = 5.2;
const COUNTRY_FOCUS_MAX_ZOOM = 5.8;
const IDLE_RESUME_MS = 30_000;
const IDLE_ZOOM_MS = 1400;
const REGIONS_TILESET = process.env.NEXT_PUBLIC_MAPBOX_REGIONS_TILESET ?? 'ewansheldon.regions';

const OCEAN_COLOR = '#b8d8e8';
const LAND_COLOR = '#e8f2e0';
const LAND_DIM_COLOR = '#f3f6f0';
const COUNTRY_COLOR = '#c5ddb0';
const STATE_COLOR = '#9ec887';
const HOVER_COLOR = '#72a85a';
const DIM_FILL_OPACITY = 0.22;
const DIM_TRANSITION_MS = 450;
const FOCUS_EDGE_FRAC = 0.14;

const EMPTY_COUNTRY_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_1'], ''];
const EMPTY_STATE_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_2'], ''];

/** Contiguous US — full geometry includes AK/HI and pulls fitBounds north. */
const FOCUS_BOUNDS_OVERRIDES: Record<string, [[number, number], [number, number]]> = {
  US: [[-124.8, 24.4], [-66.9, 49.4]],
};

const isCountryCode = (code: string) => !code.includes('-');
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const countryFilterFor = (code: string): FillLayerSpecification['filter'] => [
  'all',
  ['==', ['get', 'iso_3166_1'], code],
  ['any', ['==', ['get', 'worldview'], 'all'], ['in', 'US', ['get', 'worldview']]],
];

const extendBounds = (bounds: LngLatBounds, coordinates: unknown): void => {
  if (!Array.isArray(coordinates) || coordinates.length === 0) return;
  if (typeof coordinates[0] === 'number') {
    bounds.extend(coordinates as [number, number]);
    return;
  }
  for (const part of coordinates) extendBounds(bounds, part);
};

const boundsCenter = (bounds: [[number, number], [number, number]]): [number, number] => [
  (bounds[0][0] + bounds[1][0]) / 2,
  (bounds[0][1] + bounds[1][1]) / 2,
];

const bookFocusLayout = (map: MapboxMap) => {
  const w = map.getContainer().clientWidth;
  const h = map.getContainer().clientHeight;
  const edgeX = Math.round(w * FOCUS_EDGE_FRAC);
  const edgeY = Math.round(h * FOCUS_EDGE_FRAC);
  return {
    offset: [0, 0] as [number, number],
    padding: { top: edgeY, bottom: edgeY, left: edgeX, right: edgeX },
  };
};

/** Focus camera on a location; returns the unpadded center used for exit re-center. */
const focusLocation = (
  map: MapboxMap,
  code: string,
  isCountry: boolean,
  fallback: { lng: number; lat: number },
): [number, number] => {
  map.stop();
  const { offset, padding } = bookFocusLayout(map);
  const easeOpts = { duration: FOCUS_DURATION_MS, easing: easeOutCubic, essential: true };

  const boundsOverride = FOCUS_BOUNDS_OVERRIDES[code];
  if (boundsOverride) {
    map.fitBounds(boundsOverride, { padding, maxZoom: COUNTRY_FOCUS_MAX_ZOOM, ...easeOpts });
    return boundsCenter(boundsOverride);
  }

  const features = isCountry
    ? map.querySourceFeatures('country-boundaries', {
        sourceLayer: 'country_boundaries',
        filter: countryFilterFor(code),
      })
    : map.querySourceFeatures('states', {
        sourceLayer: 'regions',
        filter: ['==', ['get', 'iso_3166_2'], code],
      });

  const bounds = new LngLatBounds();
  for (const feature of features) {
    if (feature.geometry.type !== 'Point' && 'coordinates' in feature.geometry) {
      extendBounds(bounds, feature.geometry.coordinates);
    }
  }

  if (!bounds.isEmpty()) {
    map.fitBounds(bounds, {
      padding,
      maxZoom: isCountry ? COUNTRY_FOCUS_MAX_ZOOM : 6.0,
      ...easeOpts,
    });
    const c = bounds.getCenter();
    return [c.lng, c.lat];
  }

  const center: [number, number] = [fallback.lng, fallback.lat];
  map.easeTo({
    center,
    zoom: Math.max(map.getZoom(), isCountry ? COUNTRY_FOCUS_ZOOM : 5.8),
    offset,
    ...easeOpts,
  });
  return center;
};

const hideBasemapLabels = (map: MapboxMap) => {
  const style = map.getStyle();
  if (!style?.layers) return;
  for (const layer of style.layers) {
    if (layer.type === 'symbol') {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
  }
};

const highlightPaint = (opacity: number, fadeMs: number, outline: string) => ({
  'fill-color': HOVER_COLOR,
  'fill-opacity': opacity,
  'fill-opacity-transition': { duration: fadeMs, delay: 0 },
  'fill-outline-color': outline,
});

const buildHighlightLayers = (
  prefix: string,
  slots: (HighlightSlot | null)[],
  fadeMs: number,
  includeParentCountry: boolean,
) => {
  const outline = includeParentCountry ? 'rgba(100, 140, 80, 0.35)' : 'rgba(100, 140, 80, 0.2)';
  const countries: FillLayerSpecification[] = [];
  const states: FillLayerSpecification[] = [];

  for (const index of [0, 1] as const) {
    const slot = slots[index];
    const countryCode = slot && isCountryCode(slot.code) ? slot.code : null;
    const stateCode = slot && !isCountryCode(slot.code) ? slot.code : null;
    const parentCountry = includeParentCountry && stateCode ? stateCode.split('-')[0] : null;
    const opacity = slot?.opacity ?? 0;

    countries.push({
      id: `${prefix}-countries-${index}`,
      type: 'fill',
      source: 'country-boundaries',
      'source-layer': 'country_boundaries',
      filter: countryCode ? countryFilterFor(countryCode) : EMPTY_COUNTRY_FILTER,
      paint: highlightPaint(countryCode ? opacity : 0, fadeMs, outline),
    });

    if (includeParentCountry) {
      countries.push({
        id: `${prefix}-countries-parent-${index}`,
        type: 'fill',
        source: 'country-boundaries',
        'source-layer': 'country_boundaries',
        maxzoom: ZOOM_THRESHOLD,
        filter: parentCountry ? countryFilterFor(parentCountry) : EMPTY_COUNTRY_FILTER,
        paint: highlightPaint(parentCountry ? opacity : 0, fadeMs, outline),
      });
    }

    states.push({
      id: `${prefix}-states-${index}`,
      type: 'fill',
      source: 'states',
      'source-layer': 'regions',
      minzoom: ZOOM_THRESHOLD,
      filter: stateCode ? ['==', ['get', 'iso_3166_2'], stateCode] : EMPTY_STATE_FILTER,
      paint: highlightPaint(stateCode ? opacity : 0, fadeMs, outline),
    });
  }

  return { countries, states };
};

/** Dual-slot crossfade so the previous highlight eases out while the next eases in. */
function useCrossfadeSlots(activeCode: string | null, fadeMs: number) {
  const [slots, setSlots] = useState<(HighlightSlot | null)[]>([null, null]);
  const activeRef = useRef<string | null>(null);
  const clearTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const fadeInRaf = useRef<number | null>(null);

  useEffect(() => {
    const code = activeCode;
    if (code === activeRef.current) return;
    activeRef.current = code;

    const scheduleClear = (index: number) => {
      const existing = clearTimers.current.get(index);
      if (existing) clearTimeout(existing);
      clearTimers.current.set(index, setTimeout(() => {
        setSlots((prev) => {
          const next = [...prev];
          if (next[index]?.opacity === 0) next[index] = null;
          return next;
        });
        clearTimers.current.delete(index);
      }, fadeMs));
    };

    if (fadeInRaf.current !== null) {
      cancelAnimationFrame(fadeInRaf.current);
      fadeInRaf.current = null;
    }

    if (!code) {
      setSlots((prev) => {
        prev.forEach((slot, index) => {
          if (slot && slot.opacity > 0) scheduleClear(index);
        });
        return prev.map((slot) => (slot ? { ...slot, opacity: 0 } : null));
      });
      return;
    }

    setSlots((prev) => {
      const existingIdx = prev.findIndex((slot) => slot?.code === code);
      if (existingIdx >= 0) {
        const existingTimer = clearTimers.current.get(existingIdx);
        if (existingTimer) {
          clearTimeout(existingTimer);
          clearTimers.current.delete(existingIdx);
        }
        return prev.map((slot, index) => {
          if (index === existingIdx) return { code, opacity: 1 };
          if (slot && slot.opacity > 0) {
            scheduleClear(index);
            return { ...slot, opacity: 0 };
          }
          return slot;
        });
      }

      let targetIdx = prev.findIndex((slot) => slot === null || slot.opacity === 0);
      if (targetIdx < 0) targetIdx = 0;

      const targetTimer = clearTimers.current.get(targetIdx);
      if (targetTimer) {
        clearTimeout(targetTimer);
        clearTimers.current.delete(targetIdx);
      }

      return prev.map((slot, index) => {
        if (index === targetIdx) return { code, opacity: 0 };
        if (slot && slot.code !== code && slot.opacity > 0) {
          scheduleClear(index);
          return { ...slot, opacity: 0 };
        }
        return slot;
      });
    });

    fadeInRaf.current = requestAnimationFrame(() => {
      fadeInRaf.current = requestAnimationFrame(() => {
        setSlots((prev) =>
          prev.map((slot) => (slot?.code === code ? { ...slot, opacity: 1 } : slot)),
        );
        fadeInRaf.current = null;
      });
    });
  }, [activeCode, fadeMs]);

  useEffect(() => () => {
    clearTimers.current.forEach(clearTimeout);
    if (fadeInRaf.current !== null) cancelAnimationFrame(fadeInRaf.current);
  }, []);

  return slots;
}

export default function WorldMap({ activeLocations }: Props) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [readingMore, setReadingMore] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo>(null);
  const [mapReady, setMapReady] = useState(false);

  const slots = useCrossfadeSlots(hoveredCode, HOVER_FADE_MS);
  const selectionSlots = useCrossfadeSlots(selectedCode, DIM_TRANSITION_MS);

  const mapRef = useRef<MapRef>(null);
  const spinRaf = useRef<number | null>(null);
  const spinSpeedRef = useRef(SPIN_DEG_PER_SEC);
  const spinTargetRef = useRef(SPIN_DEG_PER_SEC);
  const lastSpinTs = useRef<number | null>(null);
  const bookShiftApplied = useRef(false);
  const skipPanBackRef = useRef(false);
  const lastFocusCenterRef = useRef<[number, number] | null>(null);
  const introStartedAt = useRef<number | null>(null);
  const suppressZoomStopRef = useRef(false);
  const lastActivityRef = useRef(performance.now());
  const selectedCodeRef = useRef<string | null>(null);
  const kickSpinLoopRef = useRef<(() => void) | null>(null);

  selectedCodeRef.current = selectedCode;

  const noteActivity = useCallback(() => {
    lastActivityRef.current = performance.now();
  }, []);

  const stopSpin = useCallback((immediate = false) => {
    spinTargetRef.current = 0;
    if (immediate) spinSpeedRef.current = 0;
  }, []);

  const lockMinZoom = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    // setMinZoom / clamp can emit zoomstart — don't treat that as user zoom.
    suppressZoomStopRef.current = true;
    map.setMinZoom(INTRO_MIN_ZOOM);
    if (map.getZoom() < INTRO_MIN_ZOOM) map.setZoom(INTRO_MIN_ZOOM);
    requestAnimationFrame(() => {
      suppressZoomStopRef.current = false;
    });
  }, []);

  const haltIntroAndSpin = useCallback(() => {
    introStartedAt.current = null;
    stopSpin(true);
    lockMinZoom();
  }, [lockMinZoom, stopSpin]);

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
  }, [lockMinZoom, noteActivity]);

  const onDragStart = useCallback(() => {
    noteActivity();
    haltIntroAndSpin();
    skipPanBackRef.current = true;
    setReadingMore(false);
    setSelectedCode(null);
  }, [haltIntroAndSpin, noteActivity]);

  const onExpandedChange = useCallback((expanded: boolean) => {
    noteActivity();
    setReadingMore(expanded);
  }, [noteActivity]);

  useEffect(() => {
    if (!selectedCode) setReadingMore(false);
    noteActivity();
  }, [selectedCode, noteActivity]);

  const onZoomStart = useCallback(() => {
    if (introStartedAt.current !== null || suppressZoomStopRef.current) return;
    noteActivity();
    stopSpin();
  }, [noteActivity, stopSpin]);

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;

    if (selectedCode) {
      bookShiftApplied.current = true;
      skipPanBackRef.current = false;
      spinTargetRef.current = 0;
      spinSpeedRef.current = 0;
      const boundsOverride = FOCUS_BOUNDS_OVERRIDES[selectedCode];
      if (boundsOverride) lastFocusCenterRef.current = boundsCenter(boundsOverride);
    } else if (bookShiftApplied.current) {
      bookShiftApplied.current = false;
      if (skipPanBackRef.current) {
        skipPanBackRef.current = false;
      } else {
        const center = lastFocusCenterRef.current
          ?? ([map.getCenter().lng, map.getCenter().lat] as [number, number]);
        map.stop();
        map.easeTo({
          center,
          zoom: map.getZoom(),
          offset: [0, 0],
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          duration: FOCUS_DURATION_MS,
          easing: easeOutCubic,
          essential: true,
        });
      }
    }

    // Wash basemap land so selection reads clearly (country layer is book-locations only).
    if (!map.isStyleLoaded() || !map.getLayer('land')) return;
    try {
      map.setPaintProperty('land', 'fill-color', selectedCode ? LAND_DIM_COLOR : LAND_COLOR);
    } catch {
      // Paint can be briefly unavailable during camera animations.
    }
  }, [selectedCode]);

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

      // Don't rewrite center while the user pans or intro ease runs.
      if (map && spinSpeedRef.current > 0 && !map.isMoving()) {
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
        // Clear so Strict Mode remount restarts the loop.
        spinRaf.current = null;
      }
      lastSpinTs.current = null;
    };
  }, [noteActivity, resumeIdleGlobe]);

  const countryCodes = useMemo(
    () => activeLocations.filter(l => !l.code.includes('-')).map(l => l.code),
    [activeLocations],
  );
  const stateCodes = useMemo(
    () => activeLocations.filter(l => l.code.includes('-')).map(l => l.code),
    [activeLocations],
  );
  const allCodes = useMemo(() => new Set([...countryCodes, ...stateCodes]), [countryCodes, stateCodes]);
  const locationNames = useMemo(
    () => Object.fromEntries(activeLocations.map(l => [l.code, l.name])),
    [activeLocations],
  );

  const selectedState = selectedCode && !isCountryCode(selectedCode) ? selectedCode : null;
  const hasSelectionVisual = selectionSlots.some((slot) => slot !== null);
  const dimCountries = !!selectedCode || hasSelectionVisual;
  const dimStates = !!selectedState || selectionSlots.some(
    (slot) => slot !== null && !isCountryCode(slot.code),
  );

  const countryLayer: FillLayerSpecification = useMemo(() => ({
    id: 'countries-fill',
    type: 'fill',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    filter: [
      'all',
      ['in', ['get', 'iso_3166_1'], ['literal', countryCodes]],
      ['any', ['==', ['get', 'worldview'], 'all'], ['in', 'US', ['get', 'worldview']]],
    ],
    paint: {
      'fill-color': COUNTRY_COLOR,
      'fill-opacity': dimCountries ? DIM_FILL_OPACITY : 1,
      'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
      'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
    },
  }), [countryCodes, dimCountries]);

  const stateLayer: FillLayerSpecification = useMemo(() => ({
    id: 'states-fill',
    type: 'fill',
    source: 'states',
    'source-layer': 'regions',
    minzoom: ZOOM_THRESHOLD,
    filter: ['in', ['get', 'iso_3166_2'], ['literal', stateCodes]],
    paint: {
      'fill-color': STATE_COLOR,
      'fill-opacity': dimStates ? DIM_FILL_OPACITY : 1,
      'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
      'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
    },
  }), [stateCodes, dimStates]);

  const selectionLayers = useMemo(
    () => buildHighlightLayers('selected', selectionSlots, DIM_TRANSITION_MS, true),
    [selectionSlots],
  );
  const hoverLayers = useMemo(
    () => buildHighlightLayers('hover', slots, HOVER_FADE_MS, false),
    [slots],
  );

  const onMouseMove = useCallback((e: MapMouseEvent) => {
    const feature = e.features?.[0];
    if (!feature) {
      setHoverInfo(null);
      setHoveredCode(null);
      return;
    }
    const isCountry = feature.layer?.id === 'countries-fill';
    const code = isCountry ? feature.properties?.iso_3166_1 : feature.properties?.iso_3166_2;
    const name = locationNames[code] ?? (isCountry ? feature.properties?.name_en : feature.properties?.name);
    setHoverInfo(name ? { x: e.point.x, y: e.point.y, name } : null);
    setHoveredCode(code ?? null);
  }, [locationNames]);

  const onClick = useCallback((e: MapMouseEvent) => {
    noteActivity();
    stopSpin(true);
    const feature = e.features?.[0];
    if (!feature) { setSelectedCode(null); return; }

    const isCountry = feature.layer?.id === 'countries-fill';
    const code = isCountry
      ? feature.properties?.iso_3166_1
      : feature.properties?.iso_3166_2;

    if (!code || !allCodes.has(code)) return;

    setSelectedCode(code);
    const map = mapRef.current?.getMap();
    if (map) lastFocusCenterRef.current = focusLocation(map, code, isCountry, e.lngLat);
  }, [allCodes, noteActivity, stopSpin]);

  const onLoad = useCallback((e: { target: MapboxMap }) => {
    const map = e.target;
    map.setProjection('globe');
    map.setFog({
      color: 'rgba(255, 255, 255, 0)',
      'high-color': 'rgba(255, 255, 255, 0)',
      'horizon-blend': 0.015,
      'space-color': 'rgba(255, 255, 255, 0)',
      'star-intensity': 0,
    });

    hideBasemapLabels(map);
    map.on('styledata', () => hideBasemapLabels(map));

    map.getStyle().layers.forEach(layer => {
      if (layer.type === 'background') {
        map.setPaintProperty(layer.id, 'background-opacity', 0);
      }
      if (layer.type === 'fill' && layer.id === 'land') {
        map.setPaintProperty(layer.id, 'fill-color', LAND_COLOR);
      }
      if (layer.type === 'fill' && (layer.id === 'water' || layer.id === 'water-shadow')) {
        map.setPaintProperty(layer.id, 'fill-color', OCEAN_COLOR);
      }
    });

    // First grab/click: stop spin immediately so setCenter isn't fighting the gesture.
    const onPointerEngage = () => {
      lastActivityRef.current = performance.now();
      introStartedAt.current = null;
      spinTargetRef.current = 0;
      spinSpeedRef.current = 0;
      suppressZoomStopRef.current = true;
      map.setMinZoom(INTRO_MIN_ZOOM);
      if (map.getZoom() < INTRO_MIN_ZOOM) map.setZoom(INTRO_MIN_ZOOM);
      requestAnimationFrame(() => {
        suppressZoomStopRef.current = false;
      });
    };
    map.on('mousedown', onPointerEngage);
    map.on('touchstart', onPointerEngage);

    suppressZoomStopRef.current = true;
    map.setZoom(INTRO_START_ZOOM);
    requestAnimationFrame(() => {
      suppressZoomStopRef.current = false;
    });
    setMapReady(true);
  }, []);

  // Grow-in after canvas is visible — RAF + setZoom only so spin setCenter can't fight it.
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
    spinTargetRef.current = 0;
    spinSpeedRef.current = 0;
    introStartedAt.current = -1; // pending/running — blocks zoomstop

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
  }, [mapReady]);

  const clearHover = useCallback(() => {
    setHoverInfo(null);
    setHoveredCode(null);
  }, []);

  return (
    <div className="map-stage">
      <div className={`map-stage-canvas${mapReady ? ' is-ready' : ''}`}>
        <ReactMap
          ref={mapRef}
          mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
          initialViewState={{
            longitude: 14.423,
            latitude: 10,
            zoom: INTRO_START_ZOOM,
            pitch: 0,
            bearing: 0,
          }}
          style={{ width: '100%', height: '100%', background: 'transparent' }}
          mapStyle="mapbox://styles/mapbox/light-v11"
          logoPosition="bottom-left"
          attributionControl={true}
          interactiveLayerIds={['countries-fill', 'states-fill']}
          onClick={onClick}
          onMouseMove={onMouseMove}
          onMouseLeave={clearHover}
          onDragStart={onDragStart}
          onZoomStart={onZoomStart}
          cursor="crosshair"
          onLoad={onLoad}
          minZoom={0.5}
          maxZoom={7}
          maxPitch={0}
          dragRotate={false}
          touchPitch={false}
          pitchWithRotate={false}
        >
          <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
            <Layer {...countryLayer} />
            {selectionLayers.countries.map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
            {hoverLayers.countries.map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
          </Source>

          <Source id="states" type="vector" url={`mapbox://${REGIONS_TILESET}`}>
            <Layer {...stateLayer} />
            {selectionLayers.states.map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
            {hoverLayers.states.map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
          </Source>
        </ReactMap>
      </div>

      {hoverInfo && !selectedCode && (
        <div className="map-hover-label" style={{ left: hoverInfo.x + 12, top: hoverInfo.y - 8 }}>
          {hoverInfo.name}
        </div>
      )}

      <div
        className={`map-frost-overlay${readingMore ? ' is-active' : ''}`}
        onClick={() => readingMore && setReadingMore(false)}
      />

      {selectedCode && (
        <BookDetails
          locationCode={selectedCode}
          expanded={readingMore}
          onExpandedChange={onExpandedChange}
        />
      )}
    </div>
  );
}
