import type { Country } from '@/app/lib/countries';

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const matchesQuery = (name: string, query: string) =>
  normalize(name).split(/[\s-]+/).some((word) => word.startsWith(query));

export const searchCountries = (countries: Country[], rawQuery: string) => {
  const query = normalize(rawQuery.trim());
  return query ? countries.filter(({ name }) => matchesQuery(name, query)) : [];
};
