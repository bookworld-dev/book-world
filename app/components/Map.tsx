"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import ReactMap, { Source, Layer } from 'react-map-gl/mapbox';
import type { MapRef } from 'react-map-gl/mapbox';
import type { FillLayerSpecification, MapMouseEvent } from 'mapbox-gl';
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
const INTRO_START_ZOOM = 0.85;
const INTRO_END_ZOOM = 1.9;
const INTRO_DURATION_MS = 1100;
const STAGE_BG = '#d8eaf5';
const REGIONS_TILESET = process.env.NEXT_PUBLIC_MAPBOX_REGIONS_TILESET ?? 'ewansheldon.regions';

const OCEAN_COLOR  = '#b8d8e8';
const LAND_COLOR   = '#e8f2e0';
const COUNTRY_COLOR = '#c5ddb0';
const STATE_COLOR   = '#9ec887';
const HOVER_COLOR   = '#72a85a';

const EMPTY_COUNTRY_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_1'], ''];
const EMPTY_STATE_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_2'], ''];

const isCountryCode = (code: string) => !code.includes('-');

const countryFilterFor = (code: string): FillLayerSpecification['filter'] => [
  'all',
  ['==', ['get', 'iso_3166_1'], code],
  ['any', ['==', ['get', 'worldview'], 'all'], ['in', 'US', ['get', 'worldview']]],
];

export default function WorldMap({ activeLocations }: Props) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [cursor, setCursor] = useState('grab');
  const [hoverInfo, setHoverInfo] = useState<HoverInfo>(null);
  const [slots, setSlots] = useState<(HighlightSlot | null)[]>([null, null]);

  const mapRef = useRef<MapRef>(null);
  const activeHoverRef = useRef<string | null>(null);
  const clearTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const fadeInRaf = useRef<number | null>(null);
  const spinRaf = useRef<number | null>(null);
  const spinSpeedRef = useRef(SPIN_DEG_PER_SEC);
  const spinTargetRef = useRef(SPIN_DEG_PER_SEC);
  const lastSpinTs = useRef<number | null>(null);

  const stopSpin = useCallback(() => {
    spinTargetRef.current = 0;
  }, []);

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
      if (map && spinSpeedRef.current > 0 && !map.isMoving()) {
        const center = map.getCenter();
        map.setCenter([center.lng - spinSpeedRef.current * dt, center.lat]);
      }

      if (spinSpeedRef.current > 0 || spinTargetRef.current > 0) {
        spinRaf.current = requestAnimationFrame(tick);
      } else {
        spinRaf.current = null;
        lastSpinTs.current = null;
      }
    };

    spinRaf.current = requestAnimationFrame(tick);

    return () => {
      if (spinRaf.current !== null) cancelAnimationFrame(spinRaf.current);
      clearTimers.current.forEach(clearTimeout);
      if (fadeInRaf.current !== null) cancelAnimationFrame(fadeInRaf.current);
    };
  }, []);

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
      'fill-opacity': 1,
      'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
    },
  }), [countryCodes]);

  const stateLayer: FillLayerSpecification = useMemo(() => ({
    id: 'states-fill',
    type: 'fill',
    source: 'states',
    'source-layer': 'regions',
    minzoom: ZOOM_THRESHOLD,
    filter: ['in', ['get', 'iso_3166_2'], ['literal', stateCodes]],
    paint: {
      'fill-color': STATE_COLOR,
      'fill-opacity': 1,
      'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
    },
  }), [stateCodes]);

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
    stopSpin();

    const feature = e.features?.[0];
    if (feature) {
      setCursor('pointer');
      const isCountry = feature.layer?.id === 'countries-fill';
      const code = isCountry ? feature.properties?.iso_3166_1 : feature.properties?.iso_3166_2;
      const name = locationNames[code] ?? (isCountry ? feature.properties?.name_en : feature.properties?.name);
      setHoverInfo(name ? { x: e.point.x, y: e.point.y, name } : null);
      setHoveredCode(code ?? null);
    } else {
      setCursor('grab');
      setHoverInfo(null);
      setHoveredCode(null);
    }
  }, [locationNames, setHoveredCode, stopSpin]);

  const onClick = useCallback((e: MapMouseEvent) => {
    stopSpin();
    const feature = e.features?.[0];
    if (!feature) { setSelectedCode(null); return; }

    const code = feature.layer?.id === 'countries-fill'
      ? feature.properties?.iso_3166_1
      : feature.properties?.iso_3166_2;

    if (code && allCodes.has(code)) setSelectedCode(code);
  }, [allCodes, stopSpin]);

  const onLoad = useCallback((e: { target: mapboxgl.Map }) => {
    const map = e.target;
    map.setProjection('globe');
    map.setFog({
      color: 'rgb(184, 216, 232)',
      'high-color': 'rgb(200, 224, 238)',
      'horizon-blend': 0.05,
      'space-color': STAGE_BG,
      'star-intensity': 0,
    });

    map.getStyle().layers.forEach(layer => {
      if (layer.type === 'symbol') {
        map.setLayoutProperty(layer.id, 'visibility', 'none');
      }
      if (layer.type === 'background') {
        map.setPaintProperty(layer.id, 'background-color', STAGE_BG);
      }
      if (layer.type === 'fill' && layer.id === 'land') {
        map.setPaintProperty(layer.id, 'fill-color', LAND_COLOR);
      }
      if (layer.type === 'fill' && (layer.id === 'water' || layer.id === 'water-shadow')) {
        map.setPaintProperty(layer.id, 'fill-color', OCEAN_COLOR);
      }
    });

    map.easeTo({
      zoom: INTRO_END_ZOOM,
      duration: INTRO_DURATION_MS,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  }, []);

  const clearHover = useCallback(() => {
    setCursor('grab');
    setHoverInfo(null);
    setHoveredCode(null);
  }, [setHoveredCode]);

  return (
    <div className="map-stage">
      <div className="map-stage-canvas">
        <ReactMap
          ref={mapRef}
          mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
          initialViewState={{ longitude: 14.423, latitude: 10, zoom: INTRO_START_ZOOM }}
          style={{ width: '100%', height: '100%', background: STAGE_BG }}
          mapStyle="mapbox://styles/mapbox/light-v11"
          interactiveLayerIds={['countries-fill', 'states-fill']}
          onClick={onClick}
          onMouseMove={onMouseMove}
          onMouseLeave={clearHover}
          onDragStart={stopSpin}
          cursor={cursor}
          onLoad={onLoad}
          minZoom={0.8}
          maxZoom={7}
        >
          <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
            <Layer {...countryLayer} />
            {hoverLayers.filter((layer) => layer.id.startsWith('countries-hover-')).map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
          </Source>

          <Source id="states" type="vector" url={`mapbox://${REGIONS_TILESET}`}>
            <Layer {...stateLayer} />
            {hoverLayers.filter((layer) => layer.id.startsWith('states-hover-')).map((layer) => (
              <Layer key={layer.id} {...layer} />
            ))}
          </Source>
        </ReactMap>
      </div>

      {hoverInfo && (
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

      {selectedCode && (
        <>
          <div className="book-panel-backdrop" onClick={() => setSelectedCode(null)} />
          <BookDetails locationCode={selectedCode} onClose={() => setSelectedCode(null)} />
        </>
      )}
    </div>
  );
}
