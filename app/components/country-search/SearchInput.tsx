import type { KeyboardEvent, Ref } from 'react';
import './search-input.css';

type Props = {
  ref: Ref<HTMLInputElement>;
  open: boolean;
  query: string;
  firstCode: string | null;
  onQueryChange: (query: string) => void;
  onChoose: (code: string) => void;
  onClose: () => void;
  onTabToResults: () => void;
};

const SearchInput = ({ ref, open, query, firstCode, onQueryChange, onChoose, onClose, onTabToResults }: Props) => {
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'Enter' && firstCode) onChoose(firstCode);
    if (e.key === 'Tab' && !e.shiftKey && firstCode) {
      e.preventDefault();
      onTabToResults();
    }
  };

  return (
    <input
      ref={ref}
      className="country-search-input"
      value={query}
      onChange={(e) => onQueryChange(e.target.value)}
      onKeyDown={onKeyDown}
      tabIndex={open ? 0 : -1}
      aria-label="Search countries"
      autoComplete="off"
      autoCapitalize="words"
      spellCheck={false}
    />
  );
};

export default SearchInput;
