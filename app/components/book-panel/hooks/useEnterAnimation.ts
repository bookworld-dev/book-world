import { useEffect, useState } from 'react';

export const useEnterAnimation = () => {
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntering(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return entering;
};
