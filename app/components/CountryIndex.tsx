"use client";

import { useEffect, useState } from "react";
import type { CountryListItem } from "@/app/lib/allCountries";

type Props = {
  countries?: CountryListItem[];
  activeCode: string | null;
  ready?: boolean;
  hidden?: boolean;
  onHover: (code: string | null) => void;
  onSelect?: (code: string) => void;
};

export default function CountryIndex({
  countries = [],
  activeCode,
  ready = false,
  hidden = false,
  onHover,
  onSelect,
}: Props) {
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    if (!ready || entering) return;
    const id = requestAnimationFrame(() => setEntering(true));
    return () => cancelAnimationFrame(id);
  }, [ready, entering]);

  useEffect(() => {
    if (hidden || !ready) onHover(null);
  }, [hidden, ready, onHover]);

  const inactive = hidden || !ready;

  return (
    <nav
      className={[
        "country-index",
        entering ? "is-entering" : "",
        hidden ? "is-hidden" : "",
        !ready ? "is-pending" : "",
      ].filter(Boolean).join(" ")}
      aria-label="Countries"
      aria-hidden={inactive}
      onMouseLeave={() => onHover(null)}
    >
      <ul className="country-index-list">
        {countries.map((country, index) => {
          const isActive = activeCode === country.code;
          return (
            <li
              key={country.code}
              style={{ ["--enter-i" as string]: Math.min(index, 48) }}
            >
              <button
                type="button"
                className={`country-index-item${isActive ? " is-active" : ""}`}
                onMouseEnter={() => onHover(country.code)}
                onFocus={() => onHover(country.code)}
                onBlur={() => onHover(null)}
                onClick={() => onSelect?.(country.code)}
                tabIndex={inactive ? -1 : 0}
              >
                {country.name}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
