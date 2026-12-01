import { useEffect, useRef, useState } from 'react';

export const useDescriptionTruncation = () => {
  const [truncated, setTruncated] = useState(false);
  const previewTextRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = previewTextRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setTruncated(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { truncated, previewTextRef };
};
