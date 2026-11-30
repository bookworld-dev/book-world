import { useEffect, useState } from 'react';

export function useEnterAnimation() {
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntering(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return entering;
}
