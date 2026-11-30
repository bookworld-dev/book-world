import { useEffect, useRef, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import {
  FOCUS_BOUNDS_OVERRIDES,
  FOCUS_DURATION_MS,
  LAND_COLOR,
  LAND_DIM_COLOR,
} from '../constants';
import { boundsCenter, easeOutCubic } from '../geo';

type Options = {
  selectedCode: string | null;
  mapRef: RefObject<MapRef | null>;
  spinTargetRef: RefObject<number>;
  spinSpeedRef: RefObject<number>;
  lastFocusCenterRef: RefObject<[number, number] | null>;
  skipPanBackRef: RefObject<boolean>;
};

export function useSelectionCamera({
  selectedCode,
  mapRef,
  spinTargetRef,
  spinSpeedRef,
  lastFocusCenterRef,
  skipPanBackRef,
}: Options) {
  const bookShiftApplied = useRef(false);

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

    if (!map.isStyleLoaded() || !map.getLayer('land')) return;
    try {
      map.setPaintProperty('land', 'fill-color', selectedCode ? LAND_DIM_COLOR : LAND_COLOR);
    } catch {
    }
  }, [lastFocusCenterRef, mapRef, selectedCode, skipPanBackRef, spinSpeedRef, spinTargetRef]);
}
