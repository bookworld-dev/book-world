import { useEffect, useState } from 'react';
import type { HighlightSlot } from '../types';

type Slots = (HighlightSlot | null)[];

const EMPTY_SLOTS: Slots = [null, null];

const fadeOut = (slots: Slots): Slots => slots.map((slot) => slot && { ...slot, opacity: 0 });

const stageIncoming = (slots: Slots, code: string): Slots => {
  const existing = slots.findIndex((slot) => slot?.code === code);
  const free = slots.findIndex((slot) => !slot || slot.opacity === 0);
  const target = existing >= 0 ? existing : Math.max(free, 0);

  return slots.map((slot, index) => {
    if (index !== target) return slot && { ...slot, opacity: 0 };
    return { code, opacity: slot?.code === code ? slot.opacity : 0 };
  });
};

const reveal = (slots: Slots, code: string): Slots =>
  slots.map((slot) => (slot?.code === code ? { ...slot, opacity: 1 } : slot));

export const useCrossfadeSlots = (activeCode: string | null) => {
  const [slots, setSlots] = useState(EMPTY_SLOTS);

  useEffect(() => {
    let raf = requestAnimationFrame(() => {
      if (!activeCode) {
        setSlots(fadeOut);
        return;
      }
      setSlots((prev) => stageIncoming(prev, activeCode));
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => setSlots((prev) => reveal(prev, activeCode)));
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [activeCode]);

  return slots;
};
