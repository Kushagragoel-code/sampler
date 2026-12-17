import type { Hobby } from '../types';
import { badgeSvg, objectSvg, sceneSvg } from './scenes';

/** Which drawing stands for each piece of gear. Keyed by hobby id and gear id. */
const GEAR_ART: Record<string, string> = {
  'sketching/pencils': 'pencils',
  'sketching/sketchbook': 'sketchbook',
  'sketching/eraser': 'eraser',
  'sketching/board': 'drawingBoard',
  'sketching/charcoal': 'charcoal',
  'watercolour/paints': 'paintPans',
  'watercolour/brushes': 'brushes',
  'watercolour/paper': 'paperPad',
  'watercolour/tape': 'tape',
  'watercolour/tubes': 'tubes',
  'calligraphy/brushpens': 'brushPens',
  'calligraphy/practicepad': 'practicePad',
  'calligraphy/guides': 'guides',
  'calligraphy/nibs': 'dipPen',
  'embroidery/hoop': 'hoop',
  'embroidery/floss': 'floss',
  'embroidery/needles': 'needles',
  'embroidery/fabric': 'fabric',
  'embroidery/scissors': 'scissors',
  'embroidery/stand': 'stand',
  'crochet/hooks': 'hooks',
  'crochet/yarn': 'yarn',
  'crochet/needle': 'needles',
  'crochet/markers': 'markers',
  'crochet/hookset': 'hookset',
  'photography/phone': 'phone',
  'photography/cloth': 'cloth',
  'photography/tripod': 'tripod',
  'photography/camera': 'camera',
  'guitar/guitar': 'guitar',
  'guitar/tuner': 'tuner',
  'guitar/picks': 'picks',
  'guitar/capo': 'capo',
  'guitar/strings': 'strings',
  'bouldering/pass': 'ticket',
  'bouldering/shoes': 'climbingShoe',
  'bouldering/chalk': 'chalkBag',
  'bouldering/clothes': 'tee',
  'running/shoes': 'runningShoe',
  'running/clothes': 'tee',
  'running/socks': 'socks',
  'running/bottle': 'bottle',
  'sourdough/scale': 'scale',
  'sourdough/jar': 'jar',
  'sourdough/flour': 'flour',
  'sourdough/pot': 'dutchOven',
  'sourdough/banneton': 'banneton',
  'chess/account': 'phoneBoard',
  'chess/board': 'chessboard',
  'chess/book': 'book',
  'chess/clock': 'clock',
  'herbs/tray': 'tray',
  'herbs/soil': 'soil',
  'herbs/seeds': 'seeds',
  'herbs/pots': 'pots',
  'herbs/spray': 'spray',
  'herbs/growlight': 'growLamp',
};

export function gearArtKey(hobbyId: string, gearId: string): string | undefined {
  return GEAR_ART[`${hobbyId}/${gearId}`];
}

/** The scene for a hobby: its real objects on a table. */
export function hobbyArt(hobby: Hobby, className = 'art'): SVGElement {
  return sceneSvg(hobby.id, `Illustration: objects for ${hobby.name}`, className);
}

/** A small square picture of a hobby's main object. */
export function hobbyBadge(hobby: Hobby, className = 'art'): SVGElement {
  return badgeSvg(hobby.id, `Illustration: ${hobby.name}`, className);
}

/** The drawing of one piece of gear. */
export function gearArt(hobbyId: string, gearId: string, name: string, className = 'object'): SVGElement {
  const key = gearArtKey(hobbyId, gearId);
  if (!key) throw new Error(`No drawing for ${hobbyId}/${gearId}`);
  return objectSvg(key, name, className);
}

export { OBJECTS } from './objects';
export { SCENE_IDS } from './scenes';
