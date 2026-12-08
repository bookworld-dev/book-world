import { COUNTRIES } from '@/app/lib/countries';
import { isCountryCode } from '../map/geo';

const countryName = (code: string, names: Record<string, string>) =>
  names[code] ?? COUNTRIES.find((entry) => entry.code === code)?.name;

const childLocationNames = (
  countryCode: string,
  names: Record<string, string>,
  bookLocationCodes: string[] | undefined,
) =>
  (bookLocationCodes ?? [])
    .filter((bookCode) => bookCode !== countryCode && bookCode.startsWith(`${countryCode}-`))
    .map((bookCode) => names[bookCode])
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b)) as string[];

export const locationTags = (
  code: string,
  names: Record<string, string>,
  bookLocationCodes?: string[],
) => {
  if (isCountryCode(code)) {
    const name = countryName(code, names);
    if (!name) return [];
    return [name, ...childLocationNames(code, names, bookLocationCodes)];
  }
  const parent = code.split('-')[0];
  const tags = [countryName(parent, names), names[code]].filter(Boolean) as string[];
  return tags;
};