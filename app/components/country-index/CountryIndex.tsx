import type { Country } from '@/app/lib/countries';
import './country-index.css';

const MAX_STAGGER = 48;

type Props = {
  countries: Country[];
  activeCode: string | null;
  ready: boolean;
  hidden: boolean;
  onHover: (code: string | null) => void;
  onSelect: (code: string) => void;
};

const cx = (...parts: Array<string | false>) => parts.filter(Boolean).join(' ');

const CountryIndex = ({ countries, activeCode, ready, hidden, onHover, onSelect }: Props) => {
  const inactive = hidden || !ready;

  return (
    <nav
      className={cx('country-index', ready && 'is-entering', hidden && 'is-hidden', !ready && 'is-pending')}
      aria-label="Countries"
      aria-hidden={inactive}
      onMouseLeave={() => onHover(null)}
    >
      <ul className="country-index-list">
        {countries.map(({ code, name }, index) => (
          <li key={code} style={{ ['--enter-i' as string]: Math.min(index, MAX_STAGGER) }}>
            <button
              type="button"
              className={cx('country-index-item', activeCode === code && 'is-active')}
              onMouseEnter={() => onHover(code)}
              onFocus={() => onHover(code)}
              onBlur={() => onHover(null)}
              onClick={() => onSelect(code)}
              tabIndex={inactive ? -1 : 0}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default CountryIndex;
