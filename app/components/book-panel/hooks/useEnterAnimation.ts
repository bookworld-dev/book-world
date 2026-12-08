import { useEffect, useState } from 'react';

export const useEnterAnimation = (cycleKey = 0) => {
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    setEntering(false);
    const id = requestAnimationFrame(() => setEntering(true));
    return () => cancelAnimationFrame(id);
  }, [cycleKey]);

  return entering;
};
