import { useEffect, useState } from 'react';

export const useExitPresence = <T,>(value: T | null, exitMs: number) => {
  const [shown, setShown] = useState(value);

  if (value !== null && value !== shown) setShown(value);

  useEffect(() => {
    if (value !== null || shown === null) return;
    const id = window.setTimeout(() => setShown(null), exitMs);
    return () => window.clearTimeout(id);
  }, [value, shown, exitMs]);

  return { shown, leaving: value === null && shown !== null };
};
