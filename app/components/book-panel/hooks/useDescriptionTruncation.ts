import { useEffect, useRef, useState } from 'react';

export function useDescriptionTruncation(description: string | null | undefined, bookId: string) {
  const [truncated, setTruncated] = useState(false);
  const previewTextRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = previewTextRef.current;
    if (!el) {
      const clear = requestAnimationFrame(() => setTruncated(false));
      return () => cancelAnimationFrame(clear);
    }

    const measure = () => setTruncated(el.scrollHeight > el.clientHeight + 1);
    const initial = requestAnimationFrame(measure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(initial);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [description, bookId]);

  return { truncated, previewTextRef };
}
