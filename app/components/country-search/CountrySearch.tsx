import { useEffect, useRef, useState } from 'react';
import type { Country } from '@/app/lib/countries';
import { cx } from '@/app/lib/utils/cx';
import SearchInput from './SearchInput';
import SearchResults from './SearchResults';
import SearchToggle from './SearchToggle';
import { searchCountries } from './search';
import './country-search.css';

type Props = {
  countries: Country[];
  activeCode: string | null;
  ready: boolean;
  hidden: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHover: (code: string | null) => void;
  onSelect: (code: string) => void;
};

const CountrySearch = ({
  countries,
  activeCode,
  ready,
  hidden,
  open,
  onOpenChange,
  onHover,
  onSelect,
}: Props) => {
  const [query, setQuery] = useState('');
  const [openSeen, setOpenSeen] = useState(open);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wasOpen = useRef(open);
  const results = searchCountries(countries, query);
  const concealed = hidden || !ready;

  if (open !== openSeen) {
    setOpenSeen(open);
    if (!open) setQuery('');
  }

  useEffect(() => {
    if (wasOpen.current && !open) onHover(null);
    wasOpen.current = open;
  }, [open, onHover]);

  const close = () => {
    onOpenChange(false);
    setQuery('');
    onHover(null);
  };

  const toggle = () => {
    if (open) return close();
    onOpenChange(true);
    inputRef.current?.focus();
  };

  const choose = (code: string) => {
    close();
    onSelect(code);
  };

  return (
    <div
      className={cx('country-search', open && 'is-open', concealed && 'is-hidden')}
      aria-hidden={concealed}
    >
      <SearchResults
        ref={listRef}
        results={results}
        activeCode={activeCode}
        onHover={onHover}
        onChoose={choose}
      />
      <div className="country-search-bar">
        <SearchToggle open={open} onToggle={toggle} />
        <SearchInput
          ref={inputRef}
          open={open}
          query={query}
          firstCode={results[0]?.code ?? null}
          onQueryChange={setQuery}
          onChoose={choose}
          onClose={close}
          onTabToResults={() => listRef.current?.querySelector('button')?.focus()}
        />
      </div>
    </div>
  );
};

export default CountrySearch;
