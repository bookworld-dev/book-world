import type { ReactNode } from 'react';
import './search-toggle.css';

type Props = {
  open: boolean;
  onToggle: () => void;
};

const Icon = ({ className, children }: { className: string; children: ReactNode }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    width="26"
    height="26"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const SearchToggle = ({ open, onToggle }: Props) => (
  <button
    type="button"
    className="country-search-toggle"
    onClick={onToggle}
    aria-label={open ? 'Close search' : 'Search countries'}
    aria-expanded={open}
  >
    <Icon className="country-search-icon is-search">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </Icon>
    <Icon className="country-search-icon is-close">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </Icon>
  </button>
);

export default SearchToggle;
