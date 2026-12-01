import type { MapMouseEvent } from 'mapbox-gl';
import type { Location } from '@/app/lib/types';
import { COUNTRY_LAYER_ID } from './constants';
import { isCountryCode } from './geo';

type MapFeature = NonNullable<MapMouseEvent['features']>[number];

export type LocationIndex = {
  countryCodes: string[];
  stateCodes: string[];
  codes: Set<string>;
  names: Record<string, string>;
};

export type FeatureHit = { code: string; isCountry: boolean; fallbackName?: string };

export const indexLocations = (locations: Location[]): LocationIndex => {
  const codes = locations.map((location) => location.code);
  return {
    countryCodes: codes.filter(isCountryCode),
    stateCodes: codes.filter((code) => !isCountryCode(code)),
    codes: new Set(codes),
    names: Object.fromEntries(locations.map((location) => [location.code, location.name])),
  };
};

export const readFeature = (feature?: MapFeature): FeatureHit | null => {
  if (!feature) return null;
  const isCountry = feature.layer?.id === COUNTRY_LAYER_ID;
  const props = feature.properties ?? {};
  const code: string | undefined = isCountry ? props.iso_3166_1 : props.iso_3166_2;
  if (!code) return null;
  return { code, isCountry, fallbackName: isCountry ? props.name_en : props.name };
};
