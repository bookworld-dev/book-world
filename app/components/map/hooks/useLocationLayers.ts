import { useMemo } from 'react';
import { useNarrowView } from '@/app/components/narrow';
import { DIM_TRANSITION_MS } from '../constants';
import { isCountryCode } from '../geo';
import { buildCountryLayer, buildHighlightLayers, buildStateLayer, type MapLayers } from '../layers';
import type { LocationIndex } from '../locations';
import { useCrossfadeSlots } from './useCrossfadeSlots';

const HOVER_FADE_MS = 500;

export const useLocationLayers = (
  { countryCodes, stateCodes }: LocationIndex,
  selectedCode: string | null,
  hoveredCode: string | null,
): MapLayers => {
  const hoverSlots = useCrossfadeSlots(hoveredCode);
  const selectionSlots = useCrossfadeSlots(selectedCode);
  const narrow = useNarrowView();
  const dimCountries = selectedCode !== null;
  const dimStates = selectedCode !== null && !isCountryCode(selectedCode);

  const country = useMemo(() => buildCountryLayer(countryCodes, dimCountries), [countryCodes, dimCountries]);
  const state = useMemo(() => buildStateLayer(stateCodes, dimStates), [stateCodes, dimStates]);
  const selection = useMemo(
    () => buildHighlightLayers('selected', selectionSlots, DIM_TRANSITION_MS, true, narrow),
    [narrow, selectionSlots],
  );
  const hover = useMemo(
    () => buildHighlightLayers('hover', hoverSlots, HOVER_FADE_MS, false),
    [hoverSlots],
  );

  return { country, state, selection, hover };
};
