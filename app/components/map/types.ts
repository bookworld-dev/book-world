export type LngLatTuple = [number, number];
export type BoundsTuple = [LngLatTuple, LngLatTuple];
export type HighlightSlot = { code: string; opacity: number };
export type HoverInfo = { code: string; name?: string; x: number; y: number } | null;
