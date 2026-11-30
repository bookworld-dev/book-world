import { useMemo } from 'react';
import type { Location } from '@/app/lib/types';
import { DIM_TRANSITION_MS, HOVER_FADE_MS } from '../constants';
import { isCountryCode } from '../geo';
import { buildCountryLayer, buildHighlightLayers, buildStateLayer } from '../layers';
import type { HighlightSlot } from '../types';

export function useLocationLayers(
  activeLocations: Location[],
  selectedCode: string | null,
  hoverSlots: (HighlightSlot | null)[],
  selectionSlots: (HighlightSlot | null)[],
) {
  const countryCodes = useMemo(
    () => activeLocations.filter((l) => !l.code.includes('-')).map((l) => l.code),
    [activeLocations],
  );
  const stateCodes = useMemo(
    () => activeLocations.filter((l) => l.code.includes('-')).map((l) => l.code),
    [activeLocations],
  );
  const allCodes = useMemo(() => new Set([...countryCodes, ...stateCodes]), [countryCodes, stateCodes]);
  const locationNames = useMemo(
    () => Object.fromEntries(activeLocations.map((l) => [l.code, l.name])),
    [activeLocations],
  );

  const selectedState = selectedCode && !isCountryCode(selectedCode) ? selectedCode : null;
  const hasSelectionVisual = selectionSlots.some((slot) => slot !== null);
  const dimCountries = !!selectedCode || hasSelectionVisual;
  const dimStates = !!selectedState || selectionSlots.some(
    (slot) => slot !== null && !isCountryCode(slot.code),
  );

  const countryLayer = useMemo(
    () => buildCountryLayer(countryCodes, dimCountries),
    [countryCodes, dimCountries],
  );
  const stateLayer = useMemo(
    () => buildStateLayer(stateCodes, dimStates),
    [stateCodes, dimStates],
  );
  const selectionLayers = useMemo(
    () => buildHighlightLayers('selected', selectionSlots, DIM_TRANSITION_MS, true),
    [selectionSlots],
  );
  const hoverLayers = useMemo(
    () => buildHighlightLayers('hover', hoverSlots, HOVER_FADE_MS, false),
    [hoverSlots],
  );

  return {
    allCodes,
    locationNames,
    countryLayer,
    stateLayer,
    selectionLayers,
    hoverLayers,
  };
}
