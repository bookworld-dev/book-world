import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import { tintLand } from '../basemap';
import { focusLocation, recenterGlobe } from '../geo';
import type { LngLatTuple } from '../types';

export const useCountryFocus = (mapRef: RefObject<MapRef | null>, selectedCode: string | null) => {
  const focusCenter = useRef<LngLatTuple | null>(null);
  const wasFocused = useRef(false);
  const skipRecenter = useRef(false);

  const focus = useCallback((code: string, isCountry: boolean, fallback: { lng: number; lat: number }) => {
    const map = mapRef.current?.getMap();
    if (map) focusCenter.current = focusLocation(map, code, isCountry, fallback);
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

    wasFocused.current = false;
    if (skipRecenter.current) {
      skipRecenter.current = false;
      return;
    }
    recenterGlobe(map, focusCenter.current);
  }, [mapRef, selectedCode]);

  return { focus, releaseWithoutRecenter };
};
