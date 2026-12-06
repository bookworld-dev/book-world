import type { Ref } from 'react';
import type { Country } from '@/app/lib/countries';
import { cx } from '@/app/lib/utils/cx';
import './search-results.css';

const STAGGER_MS = 18;
const MAX_STAGGER = 20;

type Props = {
  ref: Ref<HTMLUListElement>;
  results: Country[];
  activeCode: string | null;
  onHover: (code: string | null) => void;
  onChoose: (code: string) => void;
};

const staggerDelay = (index: number) => `${Math.min(index, MAX_STAGGER) * STAGGER_MS}ms`;

const SearchResults = ({ ref, results, activeCode, onHover, onChoose }: Props) => (
  <div className={cx('country-search-panel', results.length > 0 && 'has-results')}>
    <ul ref={ref} className="country-search-results" onMouseLeave={() => onHover(null)}>
      {results.map(({ code, name }, index) => (
        <li key={code} className="country-search-result" style={{ animationDelay: staggerDelay(index) }}>
          <button
            type="button"
            className={cx('country-search-item', activeCode === code && 'is-active')}
            onMouseEnter={() => onHover(code)}
            onFocus={() => onHover(code)}
            onBlur={() => onHover(null)}
            onClick={() => onChoose(code)}
          >
            {name}
          </button>
        </li>
      ))}
    </ul>
  </div>
);

export default SearchResults;
