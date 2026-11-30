"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMap from 'react-map-gl/mapbox';
import type { MapRef } from 'react-map-gl/mapbox';
import type { Map as MapboxMap, MapMouseEvent } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './map/map.css';
import { Location } from '@/app/lib/types';
import BookDetails from './BookDetails';
import { configureGlobeBasemap } from './map/basemap';
import {
  DIM_TRANSITION_MS,
  HOVER_FADE_MS,
  INTRO_MIN_ZOOM,
  INTRO_START_ZOOM,
} from './map/constants';
import { focusLocation } from './map/geo';
import { useCrossfadeSlots } from './map/hooks/useCrossfadeSlots';
import { useGlobeSpin } from './map/hooks/useGlobeSpin';
import { useIntroAnimation } from './map/hooks/useIntroAnimation';
import { useLocationLayers } from './map/hooks/useLocationLayers';
import { useSelectionCamera } from './map/hooks/useSelectionCamera';
import MapHoverLabel from './map/MapHoverLabel';
import MapVectorSources from './map/MapVectorSources';
import type { HoverInfo } from './map/types';

type Props = {
  activeLocations: Location[];
};

export default function WorldMap({ activeLocations }: Props) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo>(null);
  const [mapReady, setMapReady] = useState(false);

  const hoverSlots = useCrossfadeSlots(hoveredCode, HOVER_FADE_MS);
  const selectionSlots = useCrossfadeSlots(selectedCode, DIM_TRANSITION_MS);

  const mapRef = useRef<MapRef>(null);
  const skipPanBackRef = useRef(false);
  const lastFocusCenterRef = useRef<[number, number] | null>(null);
  const introStartedAt = useRef<number | null>(null);
  const suppressZoomStopRef = useRef(false);
  const lastActivityRef = useRef(0);
  const selectedCodeRef = useRef<string | null>(null);
  const kickSpinLoopRef = useRef<(() => void) | null>(null);

  selectedCodeRef.current = selectedCode;

  const {
    spinSpeedRef,
    spinTargetRef,
    noteActivity,
    stopSpin,
    haltIntroAndSpin,
  } = useGlobeSpin({
    mapRef,
    selectedCodeRef,
    introStartedAt,
    suppressZoomStopRef,
    lastActivityRef,
    kickSpinLoopRef,
  });

  useIntroAnimation({
    mapReady,
    mapRef,
    introStartedAt,
    suppressZoomStopRef,
    spinTargetRef,
    spinSpeedRef,
    kickSpinLoopRef,
  });

  useSelectionCamera({
    selectedCode,
    mapRef,
    spinTargetRef,
    spinSpeedRef,
    lastFocusCenterRef,
    skipPanBackRef,
  });

  const {
    allCodes,
    locationNames,
    countryLayer,
    stateLayer,
    selectionLayers,
    hoverLayers,
  } = useLocationLayers(activeLocations, selectedCode, hoverSlots, selectionSlots);

  const onDragStart = useCallback(() => {
    noteActivity();
    haltIntroAndSpin();
    skipPanBackRef.current = true;
    setSelectedCode(null);
  }, [haltIntroAndSpin, noteActivity]);

  useEffect(() => {
    noteActivity();
  }, [selectedCode, noteActivity]);

  const onZoomStart = useCallback(() => {
    if (introStartedAt.current !== null || suppressZoomStopRef.current) return;
    noteActivity();
    stopSpin();
  }, [noteActivity, stopSpin]);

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
    configureGlobeBasemap(map);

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
  }, [spinSpeedRef, spinTargetRef]);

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
          <MapVectorSources
            countryLayer={countryLayer}
            stateLayer={stateLayer}
            selectionLayers={selectionLayers}
            hoverLayers={hoverLayers}
          />
        </ReactMap>
      </div>

      {hoverInfo && !selectedCode && <MapHoverLabel hoverInfo={hoverInfo} />}

      {selectedCode && (
        <>
          <div className="book-panel-backdrop" onClick={() => setSelectedCode(null)} />
          <BookDetails locationCode={selectedCode} onClose={() => setSelectedCode(null)} />
        </>
      )}
    </div>
  );
}
