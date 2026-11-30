"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import ReactMap, { Source, Layer } from 'react-map-gl/mapbox';
import type { MapRef } from 'react-map-gl/mapbox';
import { LngLatBounds } from 'mapbox-gl';
import type { FillLayerSpecification, Map as MapboxMap, MapMouseEvent } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Location } from '@/app/lib/types';
import { ALL_COUNTRIES } from '@/app/lib/allCountries';
import { getCountryCenter } from '@/app/lib/countryCenters';
import BookDetails from './BookDetails';
import CountryIndex from './CountryIndex';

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
/** Fallback when country tiles aren’t loaded yet (e.g. list click). */
const COUNTRY_FOCUS_ZOOM = 5.2;
/** Soft ceiling — small countries can pull in; large ones are limited by fitBounds. */
const COUNTRY_FOCUS_MAX_ZOOM = 5.8;
const PREVIEW_DURATION_MS = 750;
const PREVIEW_ZOOM = 2.55;
/** Wait before flying so scrubbing the list doesn’t thrash the camera. */
const INDEX_PREVIEW_DELAY_MS = 300;
const IDLE_RESUME_MS = 30_000;
const IDLE_ZOOM_MS = 1400;
const REGIONS_TILESET = process.env.NEXT_PUBLIC_MAPBOX_REGIONS_TILESET ?? 'ewansheldon.regions';

const OCEAN_COLOR  = '#b8d8e8';
const LAND_COLOR   = '#e8f2e0';
const LAND_DIM_COLOR = '#f3f6f0';
const COUNTRY_COLOR = '#c5ddb0';
const STATE_COLOR   = '#9ec887';
const HOVER_COLOR   = '#72a85a';
const DIM_FILL_OPACITY = 0.22;
const DIM_TRANSITION_MS = 450;

const EMPTY_COUNTRY_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_1'], ''];
const EMPTY_STATE_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_2'], ''];

const isCountryCode = (code: string) => !code.includes('-');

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

/**
 * Contiguous bounds for countries where full geometry (e.g. US + AK/HI)
 * makes fitBounds land in a bad place.
 * [[west, south], [east, north]]
 */
const FOCUS_BOUNDS_OVERRIDES: Record<string, [[number, number], [number, number]]> = {
  US: [[-124.8, 24.4], [-66.9, 49.4]],
};

/** Symmetric inset so the country sits centered with room around it. */
const FOCUS_EDGE_FRAC = 0.14;

/** Centered padding derived from the live map size — scales with the viewport. */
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

const focusLocation = (
  map: MapboxMap,
  code: string,
  isCountry: boolean,
  fallback: { lng: number; lat: number },
) => {
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  map.stop();
  const { offset, padding } = bookFocusLayout(map);

  const boundsOverride = FOCUS_BOUNDS_OVERRIDES[code];
  if (boundsOverride) {
    map.fitBounds(boundsOverride, {
      padding,
      maxZoom: COUNTRY_FOCUS_MAX_ZOOM,
      duration: FOCUS_DURATION_MS,
      easing: ease,
      essential: true,
    });
    return;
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
      // Soft cap — large countries stay pulled back; small ones don’t go extreme.
      maxZoom: isCountry ? COUNTRY_FOCUS_MAX_ZOOM : 6.0,
      duration: FOCUS_DURATION_MS,
      easing: ease,
      essential: true,
    });
    return;
  }

  const center: [number, number] = isCountry
    ? (getCountryCenter(code) ?? [fallback.lng, fallback.lat])
    : [fallback.lng, fallback.lat];

  map.easeTo({
    center,
    zoom: Math.max(map.getZoom(), isCountry ? COUNTRY_FOCUS_ZOOM : 5.8),
    offset,
    duration: FOCUS_DURATION_MS,
    easing: ease,
    essential: true,
  });
};

const previewCountryCenter = (
  map: MapboxMap,
  code: string,
) => {
  const boundsOverride = FOCUS_BOUNDS_OVERRIDES[code];
  const center = boundsOverride
    ? [
        (boundsOverride[0][0] + boundsOverride[1][0]) / 2,
        (boundsOverride[0][1] + boundsOverride[1][1]) / 2,
      ] as [number, number]
    : getCountryCenter(code);
  if (!center) return;

  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  // Stop any in-flight camera so rapid list scrubbing always retargets cleanly.
  map.stop();
  map.easeTo({
    center,
    // Keep list-hover previews pulled back — ignore click-focus zoom overrides.
    zoom: PREVIEW_ZOOM,
    offset: [0, 0],
    duration: PREVIEW_DURATION_MS,
    easing: ease,
    essential: true,
  });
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

export default function WorldMap({ activeLocations }: Props) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [readingMore, setReadingMore] = useState(false);
  const [cursor, setCursor] = useState('crosshair');
  const [hoverInfo, setHoverInfo] = useState<HoverInfo>(null);
  const [indexHoverCode, setIndexHoverCode] = useState<string | null>(null);
  const [slots, setSlots] = useState<(HighlightSlot | null)[]>([null, null]);
  const [selectionSlots, setSelectionSlots] = useState<(HighlightSlot | null)[]>([null, null]);
  const [mapReady, setMapReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);

  const mapRef = useRef<MapRef>(null);
  const activeHoverRef = useRef<string | null>(null);
  const activeSelectionRef = useRef<string | null>(null);
  const clearTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const selectionClearTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const fadeInRaf = useRef<number | null>(null);
  const selectionFadeInRaf = useRef<number | null>(null);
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
  const indexPreviewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const indexPreviewCodeRef = useRef<string | null>(null);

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
    setIntroDone(true);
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
        easing: (t) => 1 - Math.pow(1 - t, 3),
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
    // Don't animate the camera back — that fights the user's drag.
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
    // Ignore intro / min-zoom lock / idle zoom-out; only real user zoom should stop spin.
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
      // Book focus must stay still — kill any idle/coast spin immediately.
      spinTargetRef.current = 0;
      spinSpeedRef.current = 0;
      const boundsOverride = FOCUS_BOUNDS_OVERRIDES[selectedCode];
      const center = boundsOverride
        ? [
            (boundsOverride[0][0] + boundsOverride[1][0]) / 2,
            (boundsOverride[0][1] + boundsOverride[1][1]) / 2,
          ] as [number, number]
        : (isCountryCode(selectedCode) ? getCountryCenter(selectedCode) : null);
      if (center) lastFocusCenterRef.current = center;
    } else if (bookShiftApplied.current) {
      bookShiftApplied.current = false;
      if (skipPanBackRef.current) {
        skipPanBackRef.current = false;
      } else {
        // Animate padding + center together — setPadding() would jump first.
        const center = lastFocusCenterRef.current
          ?? ([map.getCenter().lng, map.getCenter().lat] as [number, number]);
        const zoom = map.getZoom();
        map.stop();
        map.easeTo({
          center,
          zoom,
          offset: [0, 0],
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          duration: FOCUS_DURATION_MS,
          easing: (t) => 1 - Math.pow(1 - t, 3),
          essential: true,
        });
      }
    }

    // Most of the globe is the basemap `land` fill, not our country layer
    // (which only includes locations that have books). Wash land color so the
    // selection read is obvious. Avoid fill-opacity — it can throw on this style.
    if (!map.isStyleLoaded() || !map.getLayer('land')) return;
    try {
      map.setPaintProperty('land', 'fill-color', selectedCode ? LAND_DIM_COLOR : LAND_COLOR);
    } catch {
      // Style paint state can be briefly unavailable during camera animations.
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

      // Freeze completely while a book country is focused.
      if (selectedCodeRef.current) {
        spinTargetRef.current = 0;
        spinSpeedRef.current = 0;
        spinRaf.current = null;
        lastSpinTs.current = null;
        return;
      }

      // Never rewrite the center while the user is panning — that fights the drag.
      // Also skip while the intro easeTo is running (isMoving).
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
      // Never auto-rotate / zoom-out while a book country is focused.
      if (selectedCodeRef.current) {
        spinTargetRef.current = 0;
        spinSpeedRef.current = 0;
        return;
      }
      if (performance.now() - lastActivityRef.current < IDLE_RESUME_MS) return;
      // Already back in the idle orbit.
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
        // Must clear — otherwise Strict Mode remount sees a stale id and never
        // restarts the loop, so the globe grow/spin never runs.
        spinRaf.current = null;
      }
      lastSpinTs.current = null;
      if (indexPreviewTimer.current) clearTimeout(indexPreviewTimer.current);
      clearTimers.current.forEach(clearTimeout);
      selectionClearTimers.current.forEach(clearTimeout);
      if (fadeInRaf.current !== null) cancelAnimationFrame(fadeInRaf.current);
      if (selectionFadeInRaf.current !== null) cancelAnimationFrame(selectionFadeInRaf.current);
    };
  }, [noteActivity, resumeIdleGlobe]);

  const scheduleSlotClear = useCallback((index: number) => {
    const existing = clearTimers.current.get(index);
    if (existing) clearTimeout(existing);

    clearTimers.current.set(index, setTimeout(() => {
      setSlots((prev) => {
        const next = [...prev];
        if (next[index]?.opacity === 0) next[index] = null;
        return next;
      });
      clearTimers.current.delete(index);
    }, HOVER_FADE_MS));
  }, []);

  const scheduleSelectionSlotClear = useCallback((index: number) => {
    const existing = selectionClearTimers.current.get(index);
    if (existing) clearTimeout(existing);

    selectionClearTimers.current.set(index, setTimeout(() => {
      setSelectionSlots((prev) => {
        const next = [...prev];
        if (next[index]?.opacity === 0) next[index] = null;
        return next;
      });
      selectionClearTimers.current.delete(index);
    }, DIM_TRANSITION_MS));
  }, []);

  // Crossfade selection overlays so the previous country eases out.
  useEffect(() => {
    const code = selectedCode;
    if (code === activeSelectionRef.current) return;
    activeSelectionRef.current = code;

    if (selectionFadeInRaf.current !== null) {
      cancelAnimationFrame(selectionFadeInRaf.current);
      selectionFadeInRaf.current = null;
    }

    if (!code) {
      setSelectionSlots((prev) => {
        prev.forEach((slot, index) => {
          if (slot && slot.opacity > 0) scheduleSelectionSlotClear(index);
        });
        return prev.map((slot) => (slot ? { ...slot, opacity: 0 } : null));
      });
      return;
    }

    setSelectionSlots((prev) => {
      const existingIdx = prev.findIndex((slot) => slot?.code === code);
      if (existingIdx >= 0) {
        const existingTimer = selectionClearTimers.current.get(existingIdx);
        if (existingTimer) {
          clearTimeout(existingTimer);
          selectionClearTimers.current.delete(existingIdx);
        }

        return prev.map((slot, index) => {
          if (index === existingIdx) return { code, opacity: 1 };
          if (slot && slot.opacity > 0) {
            scheduleSelectionSlotClear(index);
            return { ...slot, opacity: 0 };
          }
          return slot;
        });
      }

      let targetIdx = prev.findIndex((slot) => slot === null || slot.opacity === 0);
      if (targetIdx < 0) targetIdx = 0;

      const targetTimer = selectionClearTimers.current.get(targetIdx);
      if (targetTimer) {
        clearTimeout(targetTimer);
        selectionClearTimers.current.delete(targetIdx);
      }

      return prev.map((slot, index) => {
        if (index === targetIdx) return { code, opacity: 0 };
        if (slot && slot.code !== code && slot.opacity > 0) {
          scheduleSelectionSlotClear(index);
          return { ...slot, opacity: 0 };
        }
        return slot;
      });
    });

    selectionFadeInRaf.current = requestAnimationFrame(() => {
      selectionFadeInRaf.current = requestAnimationFrame(() => {
        setSelectionSlots((prev) =>
          prev.map((slot) => (slot?.code === code ? { ...slot, opacity: 1 } : slot)),
        );
        selectionFadeInRaf.current = null;
      });
    });
  }, [selectedCode, scheduleSelectionSlotClear]);

  const setHoveredCode = useCallback((code: string | null) => {
    if (code === activeHoverRef.current) return;
    activeHoverRef.current = code;

    if (fadeInRaf.current !== null) {
      cancelAnimationFrame(fadeInRaf.current);
      fadeInRaf.current = null;
    }

    if (!code) {
      setSlots((prev) => {
        prev.forEach((slot, index) => {
          if (slot && slot.opacity > 0) scheduleSlotClear(index);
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
            scheduleSlotClear(index);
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
          scheduleSlotClear(index);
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
  }, [scheduleSlotClear]);

  const countryCodes = useMemo(
    () => activeLocations.filter(l => !l.code.includes('-')).map(l => l.code),
    [activeLocations]
  );

  const stateCodes = useMemo(
    () => activeLocations.filter(l => l.code.includes('-')).map(l => l.code),
    [activeLocations]
  );

  const allCodes = useMemo(() => new Set([...countryCodes, ...stateCodes]), [countryCodes, stateCodes]);

  const locationNames = useMemo(
    () => Object.fromEntries(activeLocations.map(l => [l.code, l.name])),
    [activeLocations]
  );

  const selectedState = selectedCode && !isCountryCode(selectedCode) ? selectedCode : null;
  const hasSelectionVisual = selectionSlots.some((slot) => slot !== null);
  const dimCountries = !!selectedCode || hasSelectionVisual;
  // Only dim sibling regions when a state is selected — a country selection
  // shouldn't wash out the region layer once zoom crosses ZOOM_THRESHOLD.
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

  const selectionLayers = useMemo(() => {
    return [0, 1].flatMap((index) => {
      const slot = selectionSlots[index];
      const countryCode = slot && isCountryCode(slot.code) ? slot.code : null;
      const stateCode = slot && !isCountryCode(slot.code) ? slot.code : null;
      // Region tiles start at ZOOM_THRESHOLD — keep a parent-country highlight
      // when zoomed out so a selected state stays visibly green.
      const parentCountry = stateCode ? stateCode.split('-')[0] : null;

      const countrySelected: FillLayerSpecification = {
        id: `countries-selected-${index}`,
        type: 'fill',
        source: 'country-boundaries',
        'source-layer': 'country_boundaries',
        filter: countryCode ? countryFilterFor(countryCode) : EMPTY_COUNTRY_FILTER,
        paint: {
          'fill-color': HOVER_COLOR,
          'fill-opacity': countryCode ? slot!.opacity : 0,
          'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
          'fill-outline-color': 'rgba(100, 140, 80, 0.35)',
        },
      };

      const parentCountrySelected: FillLayerSpecification = {
        id: `countries-selected-parent-${index}`,
        type: 'fill',
        source: 'country-boundaries',
        'source-layer': 'country_boundaries',
        maxzoom: ZOOM_THRESHOLD,
        filter: parentCountry ? countryFilterFor(parentCountry) : EMPTY_COUNTRY_FILTER,
        paint: {
          'fill-color': HOVER_COLOR,
          'fill-opacity': parentCountry ? slot!.opacity : 0,
          'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
          'fill-outline-color': 'rgba(100, 140, 80, 0.35)',
        },
      };

      const stateSelected: FillLayerSpecification = {
        id: `states-selected-${index}`,
        type: 'fill',
        source: 'states',
        'source-layer': 'regions',
        minzoom: ZOOM_THRESHOLD,
        filter: stateCode ? ['==', ['get', 'iso_3166_2'], stateCode] : EMPTY_STATE_FILTER,
        paint: {
          'fill-color': HOVER_COLOR,
          'fill-opacity': stateCode ? slot!.opacity : 0,
          'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
          'fill-outline-color': 'rgba(100, 140, 80, 0.35)',
        },
      };

      return [countrySelected, parentCountrySelected, stateSelected];
    });
  }, [selectionSlots]);

  const hoverLayers = useMemo(() => {
    return [0, 1].flatMap((index) => {
      const slot = slots[index];
      const countryCode = slot && isCountryCode(slot.code) ? slot.code : null;
      const stateCode = slot && !isCountryCode(slot.code) ? slot.code : null;

      const countryHover: FillLayerSpecification = {
        id: `countries-hover-${index}`,
        type: 'fill',
        source: 'country-boundaries',
        'source-layer': 'country_boundaries',
        filter: countryCode ? countryFilterFor(countryCode) : EMPTY_COUNTRY_FILTER,
        paint: {
          'fill-color': HOVER_COLOR,
          'fill-opacity': countryCode ? slot!.opacity : 0,
          'fill-opacity-transition': { duration: HOVER_FADE_MS, delay: 0 },
          'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
        },
      };

      const stateHover: FillLayerSpecification = {
        id: `states-hover-${index}`,
        type: 'fill',
        source: 'states',
        'source-layer': 'regions',
        minzoom: ZOOM_THRESHOLD,
        filter: stateCode ? ['==', ['get', 'iso_3166_2'], stateCode] : EMPTY_STATE_FILTER,
        paint: {
          'fill-color': HOVER_COLOR,
          'fill-opacity': stateCode ? slot!.opacity : 0,
          'fill-opacity-transition': { duration: HOVER_FADE_MS, delay: 0 },
          'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
        },
      };

      return [countryHover, stateHover];
    });
  }, [slots]);

  const onMouseMove = useCallback((e: MapMouseEvent) => {
    const feature = e.features?.[0];
    if (feature) {
      setCursor('crosshair');
      const isCountry = feature.layer?.id === 'countries-fill';
      const code = isCountry ? feature.properties?.iso_3166_1 : feature.properties?.iso_3166_2;
      const name = locationNames[code] ?? (isCountry ? feature.properties?.name_en : feature.properties?.name);
      setHoverInfo(name ? { x: e.point.x, y: e.point.y, name } : null);
      setHoveredCode(code ?? null);
    } else {
      setCursor('crosshair');
      setHoverInfo(null);
      setHoveredCode(null);
    }
  }, [locationNames, setHoveredCode]);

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
    if (map) focusLocation(map, code, isCountry, e.lngLat);
  }, [allCodes, noteActivity, stopSpin]);

  const runIndexPreview = useCallback((code: string) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    stopSpin(true);
    previewCountryCenter(map, code);
  }, [stopSpin]);

  const onIndexHover = useCallback((code: string | null) => {
    noteActivity();
    setIndexHoverCode(code);

    if (indexPreviewTimer.current) {
      clearTimeout(indexPreviewTimer.current);
      indexPreviewTimer.current = null;
    }

    if (!code) {
      indexPreviewCodeRef.current = null;
      setHoveredCode(null);
      return;
    }

    setHoveredCode(code);

    // Queue while the globe is still growing — applied in finishIntro / when ready.
    if (introStartedAt.current !== null) {
      indexPreviewCodeRef.current = code;
      return;
    }

    indexPreviewCodeRef.current = code;

    indexPreviewTimer.current = setTimeout(() => {
      indexPreviewTimer.current = null;
      if (indexPreviewCodeRef.current !== code) return;
      runIndexPreview(code);
    }, INDEX_PREVIEW_DELAY_MS);
  }, [noteActivity, runIndexPreview, setHoveredCode]);

  const onIndexSelect = useCallback((code: string) => {
    noteActivity();
    haltIntroAndSpin();

    if (indexPreviewTimer.current) {
      clearTimeout(indexPreviewTimer.current);
      indexPreviewTimer.current = null;
    }
    indexPreviewCodeRef.current = null;
    setIndexHoverCode(null);

    const map = mapRef.current?.getMap();
    const center = getCountryCenter(code);

    if (!allCodes.has(code)) {
      // Still preview countries that aren't book-populated.
      if (map) previewCountryCenter(map, code);
      return;
    }

    setSelectedCode(code);
    if (!map || !center) return;

    const fallback = { lng: center[0], lat: center[1] };
    const hasCountryGeom = map.querySourceFeatures('country-boundaries', {
      sourceLayer: 'country_boundaries',
      filter: countryFilterFor(code),
    }).some((feature) => feature.geometry.type !== 'Point');

    if (hasCountryGeom) {
      focusLocation(map, code, true, fallback);
      return;
    }

    // Seed the camera so country tiles load, then fitBounds can size the zoom.
    map.stop();
    map.jumpTo({ center, zoom: Math.max(map.getZoom(), 3.6) });
    map.once('idle', () => {
      if (selectedCodeRef.current !== code) return;
      focusLocation(map, code, true, fallback);
    });
  }, [allCodes, haltIntroAndSpin, noteActivity]);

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
      setIntroDone(true);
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

    // Stay at the small start zoom until the canvas is visible, then grow.
    suppressZoomStopRef.current = true;
    map.setZoom(INTRO_START_ZOOM);
    requestAnimationFrame(() => {
      suppressZoomStopRef.current = false;
    });
    setMapReady(true);
  }, []);

  // Grow-in after the canvas is visible. Dedicated RAF + setZoom only (no
  // easeTo / jumpTo center) so spin setCenter can't fight the animation.
  // introStartedAt is stamped on the first frame — never earlier.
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
    // Hold spin until grow finishes so setCenter isn't competing.
    spinTargetRef.current = 0;
    spinSpeedRef.current = 0;
    introStartedAt.current = -1; // sentinel: intro pending/running (blocks zoomstop)

    const finishIntro = () => {
      if (cancelled) return;
      map.setZoom(INTRO_END_ZOOM);
      map.setMinZoom(INTRO_MIN_ZOOM);
      introStartedAt.current = null;
      setIntroDone(true);
      requestAnimationFrame(() => {
        suppressZoomStopRef.current = false;
      });
      // Cursor may already be on a list row — play that move now.
      const pending = indexPreviewCodeRef.current;
      if (pending) {
        stopSpin(true);
        previewCountryCenter(map, pending);
        return;
      }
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
      const eased = 1 - Math.pow(1 - t, 3);
      map.setZoom(INTRO_START_ZOOM + (INTRO_END_ZOOM - INTRO_START_ZOOM) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tickIntro);
      } else {
        finishIntro();
      }
    };

    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(tickIntro);
    });

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
    };
  }, [mapReady, stopSpin]);

  const clearHover = useCallback(() => {
    setCursor('crosshair');
    setHoverInfo(null);
    setHoveredCode(null);
  }, [setHoveredCode]);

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
          style={{
            width: '100%',
            height: '100%',
            background: 'transparent',
          }}
          mapStyle="mapbox://styles/mapbox/light-v11"
          logoPosition="bottom-left"
          attributionControl={true}
          interactiveLayerIds={['countries-fill', 'states-fill']}
          onClick={onClick}
          onMouseMove={onMouseMove}
          onMouseLeave={clearHover}
          onDragStart={onDragStart}
          onZoomStart={onZoomStart}
          cursor={cursor}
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
            {selectionLayers
              .filter((layer) => layer.id.startsWith('countries-selected-'))
              .map((layer) => (
                <Layer key={layer.id} {...layer} />
              ))}
            {hoverLayers.filter((layer) => layer.id.startsWith('countries-hover-')).map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
          </Source>

          <Source id="states" type="vector" url={`mapbox://${REGIONS_TILESET}`}>
            <Layer {...stateLayer} />
            {selectionLayers.filter((layer) => layer.id.startsWith('states-selected-')).map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
            {hoverLayers.filter((layer) => layer.id.startsWith('states-hover-')).map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
          </Source>
        </ReactMap>
      </div>

      {hoverInfo && !selectedCode && (
        <div style={{
          position: 'absolute',
          left: hoverInfo.x + 12,
          top: hoverInfo.y - 8,
          background: 'white',
          padding: '4px 8px',
          borderRadius: 4,
          fontSize: 13,
          pointerEvents: 'none',
          boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
        }}>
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

      <CountryIndex
        countries={ALL_COUNTRIES}
        activeCode={indexHoverCode ?? (selectedCode && isCountryCode(selectedCode) ? selectedCode : null)}
        ready={introDone}
        hidden={!!selectedCode}
        onHover={onIndexHover}
        onSelect={onIndexSelect}
      />
    </div>
  );
}
