import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import { isNarrowView } from '@/app/components/narrow';
import { countryCenter, hasFocusBounds, previewCountry } from '../geo';
import type { LngLatTuple } from '../types';

const PREVIEW_DELAY_MS = 300;
const SEED_ZOOM = 3.6;

const toLngLat = ([lng, lat]: LngLatTuple) => ({ lng, lat });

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

  const onSearchHover = (code: string | null) => {
    noteActivity();
    setSearchHover(code);
  };

  const onSearchSelect = (code: string) => {
    noteActivity();
    haltSpin();
    setSearchHover(null);

    const map = mapRef.current?.getMap();
    const center = countryCenter(code);
    if (!map || !center) return;
    if (!bookCodes.has(code)) return previewCountry(map, code);

    select(code);
    const fallback = toLngLat(center);
    if (hasFocusBounds(map, code, true)) return focus(code, true, fallback);

    map.stop();
    map.jumpTo(isNarrowView() ? { center } : { center, zoom: Math.max(map.getZoom(), SEED_ZOOM) });
    map.once('idle', () => {
      if (selectedRef.current === code) focus(code, true, fallback);
    });
  };

  return { searchHover, onSearchHover, onSearchSelect };
};
