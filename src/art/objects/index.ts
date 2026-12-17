import { craft } from './craft';
import { kitchenMind } from './kitchen-mind';
import { musicMove } from './music-move';
import { photoDraw } from './photo-draw';

/** Every object drawing, as inner SVG markup for a 100 x 100 box. */
export const OBJECTS: Record<string, string> = {
  ...musicMove,
  ...photoDraw,
  ...craft,
  ...kitchenMind,
};

export type ObjectKey = string;
