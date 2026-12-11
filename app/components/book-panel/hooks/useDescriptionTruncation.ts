import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

const isClampedHeight = (el: HTMLParagraphElement) => {
  const { clientHeight } = el;
  if (clientHeight < 1) return false;
  if (el.scrollHeight > clientHeight + 1) return true;

  const clone = el.cloneNode(true) as HTMLParagraphElement;
  clone.removeAttribute('class');
  Object.assign(clone.style, {
    position: 'absolute',
    visibility: 'hidden',
    pointerEvents: 'none',
    inset: 'auto',
    left: '-9999px',
    top: '0',
    width: `${el.clientWidth}px`,
    height: 'auto',
    maxHeight: 'none',
    overflow: 'visible',
    display: 'block',
    webkitLineClamp: 'unset',
    lineClamp: 'unset',
    textOverflow: 'clip',
  });
  el.parentElement?.appendChild(clone);
  const fullHeight = clone.offsetHeight;
  clone.remove();
  return fullHeight > clientHeight + 1;
};

export const useDescriptionTruncation = (description: string, measureKey: number) => {
  const [truncated, setTruncated] = useState(false);
  const previewTextRef = useRef<HTMLParagraphElement>(null);
  const measuredFor = useRef('');

  const measureToken = `${measureKey}\0${description}`;
  if (measuredFor.current !== measureToken) {
    measuredFor.current = measureToken;
    if (truncated) setTruncated(false);
  }

  const measure = useEffectEvent(() => {
    const el = previewTextRef.current;
    if (!el) {
      setTruncated(false);
      return;
    }
    setTruncated(isClampedHeight(el));
  });

  useLayoutEffect(() => {
    setTruncated(false);
    measure();

    const el = previewTextRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => measure());
    observer.observe(el);

    const afterFonts = document.fonts?.ready.then(() => measure());
    const afterEnter = window.setTimeout(() => measure(), 720);

    return () => {
      observer.disconnect();
      window.clearTimeout(afterEnter);
      afterFonts?.catch(() => {});
    };
  }, [description, measureKey]);

  return { truncated, previewTextRef };
};