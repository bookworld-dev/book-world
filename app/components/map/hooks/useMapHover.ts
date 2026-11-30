import { useCallback, useState } from 'react';
import type { MapMouseEvent } from 'mapbox-gl';
import { readFeature } from '../locations';
import type { HoverInfo } from '../types';

export const useMapHover = (names: Record<string, string>) => {
  const [hover, setHover] = useState<HoverInfo>(null);

  const onMouseMove = useCallback((e: MapMouseEvent) => {
    const hit = readFeature(e.features?.[0]);
    setHover(hit && {
      code: hit.code,
      name: names[hit.code] ?? hit.fallbackName,
      x: e.point.x,
      y: e.point.y,
    });
  }, [names]);

  const clearHover = useCallback(() => setHover(null), []);

  return { hover, onMouseMove, clearHover };
};
