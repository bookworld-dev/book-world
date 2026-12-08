import { COUNTRIES } from '@/app/lib/countries';
import { isCountryCode } from '../map/geo';

const countryName = (code: string, names: Record<string, string>) =>
  names[code] ?? COUNTRIES.find((entry) => entry.code === code)?.name;

export const locationTags = (code: string, names: Record<string, string>) => {
  if (isCountryCode(code)) {
    const name = countryName(code, names);
    return name ? [name] : [];
  }
  const parent = code.split('-')[0];
  const tags = [countryName(parent, names), names[code]].filter(Boolean) as string[];
  return tags;
};