import { useEffect, useRef, useState } from 'react';
import type { HighlightSlot } from '../types';

export function useCrossfadeSlots(activeCode: string | null, fadeMs: number) {
  const [slots, setSlots] = useState<(HighlightSlot | null)[]>([null, null]);
  const activeRef = useRef<string | null>(null);
  const clearTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const fadeInRaf = useRef<number | null>(null);

  useEffect(() => {
    const code = activeCode;
    if (code === activeRef.current) return;
    activeRef.current = code;

    const scheduleClear = (index: number) => {
      const existing = clearTimers.current.get(index);
      if (existing) clearTimeout(existing);
      clearTimers.current.set(index, setTimeout(() => {
        setSlots((prev) => {
          const next = [...prev];
          if (next[index]?.opacity === 0) next[index] = null;
          return next;
        });
        clearTimers.current.delete(index);
      }, fadeMs));
    };

    if (fadeInRaf.current !== null) {
      cancelAnimationFrame(fadeInRaf.current);
      fadeInRaf.current = null;
    }

    if (!code) {
      setSlots((prev) => {
        prev.forEach((slot, index) => {
          if (slot && slot.opacity > 0) scheduleClear(index);
        });
        return prev.map((slot) => (slot ? { ...slot, opacity: 0 } : null));
      });
      return;
    }

    setSlots((prev) => {
      const existingIdx = prev.findIndex((slot) => slot?.code === code);
      if (existingIdx >= 0) {
        const existingTimer = clearTimers.current.get(existingIdx);
        if (existingTimer) {
          clearTimeout(existingTimer);
          clearTimers.current.delete(existingIdx);
        }
        return prev.map((slot, index) => {
          if (index === existingIdx) return { code, opacity: 1 };
          if (slot && slot.opacity > 0) {
            scheduleClear(index);
            return { ...slot, opacity: 0 };
          }
          return slot;
        });
      }

      let targetIdx = prev.findIndex((slot) => slot === null || slot.opacity === 0);
      if (targetIdx < 0) targetIdx = 0;

      const targetTimer = clearTimers.current.get(targetIdx);
      if (targetTimer) {
        clearTimeout(targetTimer);
        clearTimers.current.delete(targetIdx);
      }

      return prev.map((slot, index) => {
        if (index === targetIdx) return { code, opacity: 0 };
        if (slot && slot.code !== code && slot.opacity > 0) {
          scheduleClear(index);
          return { ...slot, opacity: 0 };
        }
        return slot;
      });
    });

    fadeInRaf.current = requestAnimationFrame(() => {
      fadeInRaf.current = requestAnimationFrame(() => {
        setSlots((prev) =>
          prev.map((slot) => (slot?.code === code ? { ...slot, opacity: 1 } : slot)),
        );
        fadeInRaf.current = null;
      });
    });
  }, [activeCode, fadeMs]);

  useEffect(() => () => {
    clearTimers.current.forEach(clearTimeout);
    if (fadeInRaf.current !== null) cancelAnimationFrame(fadeInRaf.current);
  }, []);

  return slots;
}
