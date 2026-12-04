import { useCallback, useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import { countryCenter, hasFocusBounds, previewCountry } from '../geo';

const PREVIEW_DELAY_MS = 300;
const SEED_ZOOM = 3.6;

type Actions = {
  noteActivity: () => void;
  stopSpin: (immediate?: boolean) => void;
  haltSpin: () => void;
  select: (code: string) => void;
  focus: (code: string, isCountry: boolean, fallback: { lng: number; lat: number }) => void;
};

export const useCountrySearch = (
  mapRef: RefObject<MapRef | null>,
  bookCodes: Set<string>,
  selectedCode: string | null,
  { noteActivity, stopSpin, haltSpin, select, focus }: Actions,
) => {
  const [searchHover, setSearchHover] = useState<string | null>(null);
  const selectedRef = useRef(selectedCode);

  useEffect(() => {
    selectedRef.current = selectedCode;
  }, [selectedCode]);

  const preview = useEffectEvent((code: string) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    stopSpin(true);
    previewCountry(map, code);
  });

  useEffect(() => {
    if (!searchHover) return;
    const id = window.setTimeout(() => preview(searchHover), PREVIEW_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [searchHover]);

  const onSearchHover = useCallback((code: string | null) => {
    noteActivity();
    setSearchHover(code);
  }, [noteActivity]);

  const onSearchSelect = useCallback((code: string) => {
    noteActivity();
    haltSpin();
    setSearchHover(null);

    const map = mapRef.current?.getMap();
    const center = countryCenter(code);
    if (!map || !center) return;
    if (!bookCodes.has(code)) return previewCountry(map, code);

    select(code);
    const fallback = { lng: center[0], lat: center[1] };
    if (hasFocusBounds(map, code, true)) return focus(code, true, fallback);

    map.stop();
    map.jumpTo({ center, zoom: Math.max(map.getZoom(), SEED_ZOOM) });
    map.once('idle', () => {
      if (selectedRef.current === code) focus(code, true, fallback);
    });
  }, [bookCodes, focus, haltSpin, mapRef, noteActivity, select]);

  return { searchHover, onSearchHover, onSearchSelect };
};
