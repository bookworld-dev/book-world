import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import { tintLand } from '../basemap';
import { MAP_MAX_ZOOM } from '../constants';
import { isNarrowView } from '@/app/components/narrow';
import { focusLocation, recenterGlobe } from '../geo';
import type { LngLatTuple } from '../types';

export const useCountryFocus = (mapRef: RefObject<MapRef | null>, selectedCode: string | null) => {
  const focusCenter = useRef<LngLatTuple | null>(null);
  const wasFocused = useRef(false);
  const skipRecenter = useRef(false);
  const returnZoom = useRef<number | null>(null);
  const savedMinZoom = useRef<number | null>(null);
  const [zoomCap, setZoomCap] = useState<number | null>(null);

  const rememberZoom = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (map && returnZoom.current === null) returnZoom.current = map.getZoom();
  }, [mapRef]);

  const focus = useCallback((code: string, isCountry: boolean, fallback: { lng: number; lat: number }) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    if (isNarrowView() && savedMinZoom.current == null) savedMinZoom.current = map.getMinZoom();
    const frame = focusLocation(map, code, isCountry, fallback);
    focusCenter.current = frame.center;
    setZoomCap(frame.zoomCap);
    if (frame.zoomCap == null) map.setMaxZoom(MAP_MAX_ZOOM);
  }, [mapRef]);

  const releaseWithoutRecenter = useCallback(() => {
    skipRecenter.current = true;
  }, []);

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;

    tintLand(map, selectedCode !== null);

    if (selectedCode) {
      wasFocused.current = true;
      skipRecenter.current = false;
      return;
    }
    if (!wasFocused.current) return;

    const zoom = returnZoom.current;
    wasFocused.current = false;
    returnZoom.current = null;
    map.setMaxZoom(MAP_MAX_ZOOM);
    if (savedMinZoom.current != null) {
      map.setMinZoom(savedMinZoom.current);
      savedMinZoom.current = null;
    }
    if (skipRecenter.current) {
      skipRecenter.current = false;
      return;
    }
    recenterGlobe(map, focusCenter.current, zoom);
  }, [mapRef, selectedCode]);

  return { focus, rememberZoom, releaseWithoutRecenter, zoomCap };
};
