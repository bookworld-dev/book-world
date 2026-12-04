import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Country } from '@/app/lib/countries';
import { cx } from '@/app/lib/utils/cx';
import './country-search.css';

const STAGGER_MS = 18;
const MAX_STAGGER = 20;

type Props = {
  countries: Country[];
  activeCode: string | null;
  ready: boolean;
  hidden: boolean;
  onHover: (code: string | null) => void;
  onSelect: (code: string) => void;
};

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const matchesQuery = (name: string, query: string) =>
  normalize(name).split(/[\s-]+/).some((word) => word.startsWith(query));

const searchCountries = (countries: Country[], rawQuery: string) => {
  const query = normalize(rawQuery.trim());
  return query ? countries.filter(({ name }) => matchesQuery(name, query)) : [];
};

const Icon = ({ className, children }: { className: string; children: ReactNode }) => (
  <svg className={className} viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const SearchIcon = () => (
  <Icon className="country-search-icon is-search">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Icon>
);

const CloseIcon = () => (
  <Icon className="country-search-icon is-close">
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Icon>
);

const CountrySearch = ({ countries, activeCode, ready, hidden, onHover, onSelect }: Props) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const results = searchCountries(countries, query);

  const close = () => {
    setOpen(false);
    setQuery('');
    onHover(null);
  };

  const toggle = () => {
    if (open) return close();
    setOpen(true);
    inputRef.current?.focus();
  };

  const choose = (code: string) => {
    close();
    onSelect(code);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Enter' && results[0]) choose(results[0].code);
    if (e.key === 'Tab' && !e.shiftKey && results[0]) {
      e.preventDefault();
      listRef.current?.querySelector('button')?.focus();
    }
  };

  return (
    <div
      className={cx('country-search', open && 'is-open', (hidden || !ready) && 'is-hidden')}
      aria-hidden={hidden || !ready}
    >
      <div className={cx('country-search-panel', results.length > 0 && 'has-results')}>
        <ul ref={listRef} className="country-search-results" onMouseLeave={() => onHover(null)}>
          {results.map(({ code, name }, index) => (
            <li
              key={code}
              className="country-search-result"
              style={{ animationDelay: `${Math.min(index, MAX_STAGGER) * STAGGER_MS}ms` }}
            >
              <button
                type="button"
                className={cx('country-search-item', activeCode === code && 'is-active')}
                onMouseEnter={() => onHover(code)}
                onFocus={() => onHover(code)}
                onBlur={() => onHover(null)}
                onClick={() => choose(code)}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="country-search-bar">
        <button
          type="button"
          className="country-search-toggle"
          onClick={toggle}
          aria-label={open ? 'Close search' : 'Search countries'}
          aria-expanded={open}
        >
          <SearchIcon />
          <CloseIcon />
        </button>
        <input
          ref={inputRef}
          className="country-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          tabIndex={open ? 0 : -1}
          aria-label="Search countries"
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
        />
      </div>
    </div>
  );
};

export default CountrySearch;
