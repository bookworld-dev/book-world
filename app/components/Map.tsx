"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMap from 'react-map-gl/mapbox';
import type { MapRef } from 'react-map-gl/mapbox';
import type { Map as MapboxMap, MapMouseEvent } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './map/map.css';
import { COUNTRIES } from '@/app/lib/countries';
import { Location } from '@/app/lib/types';
import BookDetails from './BookDetails';
import CountrySearch from './country-search/CountrySearch';
import { isNarrowView, useNarrowView } from './narrow';
import { configureGlobeBasemap } from './map/basemap';
import { COUNTRY_LAYER_ID, INTRO_START_ZOOM, MAP_MAX_ZOOM, STATE_LAYER_ID } from './map/constants';
import { isCountryCode } from './map/geo';
import { useCountryFocus } from './map/hooks/useCountryFocus';
import { useCountrySearch } from './map/hooks/useCountrySearch';
import { useGlobeMotion } from './map/hooks/useGlobeMotion';
import { useLocationLayers } from './map/hooks/useLocationLayers';
import { useMapHover } from './map/hooks/useMapHover';
import { indexLocations, readFeature } from './map/locations';
import MapHoverLabel from './map/MapHoverLabel';
import MapVectorSources from './map/MapVectorSources';

const INTERACTIVE_LAYER_IDS = [COUNTRY_LAYER_ID, STATE_LAYER_ID];

const INITIAL_VIEW = {
  longitude: 14.423,
  latitude: 10,
  zoom: INTRO_START_ZOOM,
  pitch: 0,
  bearing: 0,
};

type Props = {
  activeLocations: Location[];
};

const WorldMap = ({ activeLocations }: Props) => {
  const mapRef = useRef<MapRef>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [readingMore, setReadingMore] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const narrow = useNarrowView();

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const viewport = window.visualViewport;
      if (!isNarrowView() || !viewport) {
        root.style.removeProperty('--app-height');
        root.style.removeProperty('--app-top');
        return;
      }
      root.style.setProperty('--app-height', `${viewport.height}px`);
      root.style.setProperty('--app-top', `${viewport.offsetTop}px`);
      mapRef.current?.getMap()?.resize();
    };
    sync();
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      root.style.removeProperty('--app-height');
      root.style.removeProperty('--app-top');
    };
  }, []);

  const locations = useMemo(() => indexLocations(activeLocations), [activeLocations]);
  const { hover, onMouseMove, clearHover } = useMapHover(locations.names);
  const { introDone, noteActivity, stopSpin, haltSpin, onZoomStart } = useGlobeMotion(mapRef, mapReady, selectedCode);
  const { focus, rememberZoom, releaseWithoutRecenter, zoomCap } = useCountryFocus(mapRef, selectedCode);

  const select = useCallback((code: string | null) => {
    noteActivity();
    if (code) rememberZoom();
    setSearchOpen(false);
    setReadingMore(code !== null && isNarrowView());
    setSelectedCode(code);
  }, [noteActivity, rememberZoom]);

  const { searchHover, onSearchHover, onSearchSelect } = useCountrySearch(
    mapRef,
    locations.codes,
    selectedCode,
    { noteActivity, stopSpin, haltSpin, select, focus },
  );
  const layers = useLocationLayers(locations, selectedCode, searchHover ?? hover?.code ?? null);
  const selectedCountry = selectedCode && isCountryCode(selectedCode) ? selectedCode : null;
  const frosted = readingMore || (searchOpen && narrow);

  const onExpandedChange = useCallback((expanded: boolean) => {
    noteActivity();
    setReadingMore(expanded);
  }, [noteActivity]);

  const onClick = useCallback((e: MapMouseEvent) => {
    noteActivity();
    stopSpin(true);
    const hit = readFeature(e.features?.[0]);
    if (!hit) return select(null);
    if (!locations.codes.has(hit.code)) return;
    select(hit.code);
    focus(hit.code, hit.isCountry, e.lngLat);
  }, [focus, locations.codes, noteActivity, select, stopSpin]);

  const onDragStart = useCallback(() => {
    haltSpin();
    releaseWithoutRecenter();
    select(null);
  }, [haltSpin, releaseWithoutRecenter, select]);

  const onLoad = useCallback((e: { target: MapboxMap }) => {
    configureGlobeBasemap(e.target);
    setMapReady(true);
  }, []);

  return (
    <div className="map-stage">
      <div className={`map-stage-canvas${mapReady ? ' is-ready' : ''}`}>
        <ReactMap
          ref={mapRef}
          mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
          initialViewState={INITIAL_VIEW}
          style={{ width: '100%', height: '100%', background: 'transparent' }}
          mapStyle="mapbox://styles/mapbox/light-v11"
          logoPosition="bottom-left"
          attributionControl={true}
          interactiveLayerIds={INTERACTIVE_LAYER_IDS}
          onClick={onClick}
          onMouseMove={onMouseMove}
          onMouseLeave={clearHover}
          onDragStart={onDragStart}
          onZoomStart={onZoomStart}
          cursor="crosshair"
          onLoad={onLoad}
          minZoom={0.5}
          maxZoom={selectedCode && zoomCap != null ? zoomCap : MAP_MAX_ZOOM}
          maxPitch={0}
          dragRotate={false}
          touchPitch={false}
          pitchWithRotate={false}
        >
          <MapVectorSources layers={layers} />
        </ReactMap>
      </div>

      {hover?.name && !selectedCode && <MapHoverLabel hover={hover} />}

      <div
        className={`map-frost-overlay${frosted ? ' is-active' : ''}`}
        onClick={() => {
          if (searchOpen && isNarrowView()) return setSearchOpen(false);
          if (isNarrowView()) select(null);
          else setReadingMore(false);
        }}
      />

      <BookDetails
        locationCode={selectedCode}
        expanded={readingMore}
        onExpandedChange={onExpandedChange}
      />

      <CountrySearch
        countries={COUNTRIES}
        activeCode={searchHover ?? selectedCountry}
        ready={introDone}
        hidden={selectedCode !== null}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onHover={onSearchHover}
        onSelect={onSearchSelect}
      />
    </div>
  );
};

export default WorldMap;
