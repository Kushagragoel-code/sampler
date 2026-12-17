import { svgFrom } from '../lib/dom';
import { INK } from './kit';
import { OBJECTS } from './objects';

/** A scene is a wall, a table, and a few real objects arranged on it. Size is the side of the object's box in scene pixels. */
interface Placement {
  key: string;
  x: number;
  y: number;
  size: number;
  rot?: number;
  flip?: boolean;
  /** Set false when the object is leaning or lying and needs its own shadow. */
  shadow?: boolean;
}

interface SceneSpec {
  wall: [string, string];
  table: [string, string];
  /** Where the wall meets the table. */
  horizon?: number;
  /** Extra wall or table decoration, drawn behind the objects. */
  deco?: string;
  items: Placement[];
  /** Hand-placed shadows: centre x, y and half width. */
  shadows?: [number, number, number][];
}

const W = 420;
const H = 300;

const holds = (): string =>
  [
    [52, 40, 15, '#d4673a'],
    [120, 70, 12, '#e6b044'],
    [188, 36, 17, '#3f858c'],
    [250, 84, 13, '#d4673a'],
    [318, 44, 16, '#e6b044'],
    [372, 96, 12, '#3f858c'],
    [84, 120, 10, '#3f858c'],
    [214, 126, 11, '#d4673a'],
    [330, 140, 14, '#2f4a3d'],
    [28, 150, 12, '#e6b044'],
  ]
    .map(([x, y, r, fill]) => `<g><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${Number(r) * 0.78}" fill="${fill}" stroke="${INK}" stroke-opacity=".55" stroke-width="1.6"/><ellipse cx="${Number(x) - Number(r) * 0.3}" cy="${Number(y) - Number(r) * 0.25}" rx="${Number(r) * 0.35}" ry="${Number(r) * 0.2}" fill="#fff" fill-opacity=".35"/></g>`)
    .join('');

const bokeh = (): string =>
  [
    [60, 50, 26],
    [130, 96, 16],
    [310, 44, 30],
    [372, 110, 18],
    [230, 36, 12],
    [26, 128, 14],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".16"/>`)
    .join('');

const laneLines = (): string =>
  `<path d="M0 238 H420" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-dasharray="26 18"/>` +
  `<path d="M0 282 H420" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-dasharray="26 18"/>`;

const windowLight = (): string =>
  `<rect x="236" y="22" width="150" height="124" rx="3" fill="#fff" fill-opacity=".34" stroke="${INK}" stroke-opacity=".35" stroke-width="3"/>` +
  `<path d="M311 22V146M236 84H386" stroke="${INK}" stroke-opacity=".35" stroke-width="3"/>`;

const shelf = (): string =>
  `<rect x="0" y="118" width="190" height="7" fill="${INK}" fill-opacity=".25"/>` +
  `<rect x="26" y="70" width="14" height="48" fill="#c4452f" fill-opacity=".8"/><rect x="42" y="64" width="12" height="54" fill="#e6b044" fill-opacity=".8"/><rect x="56" y="76" width="16" height="42" fill="#3f858c" fill-opacity=".8"/>`;

const SCENES: Record<string, SceneSpec> = {
  guitar: {
    wall: ['#efd9b4', '#e4c696'],
    table: ['#b9804f', '#9a653a'],
    deco: windowLight(),
    shadows: [[214, 276, 70]],
    items: [
      { key: 'guitar', x: 84, y: 22, size: 262, rot: -12, shadow: false },
      { key: 'tuner', x: 16, y: 178, size: 84 },
      { key: 'picks', x: 296, y: 200, size: 74 },
      { key: 'capo', x: 322, y: 128, size: 84 },
    ],
  },
  sketching: {
    wall: ['#d9dfd2', '#cbd3c3'],
    table: ['#b8996f', '#9d7f58'],
    deco: shelf(),
    items: [
      { key: 'sketchbook', x: 138, y: 56, size: 200, rot: -5 },
      { key: 'pencils', x: 20, y: 140, size: 150, rot: 66, shadow: false },
      { key: 'eraser', x: 300, y: 176, size: 92 },
      { key: 'drawingBoard', x: 292, y: 52, size: 112, rot: 8 },
    ],
    shadows: [[96, 256, 64]],
  },
  watercolour: {
    wall: ['#d3e5e3', '#c0d8d6'],
    table: ['#ece2cd', '#d9cdb2'],
    items: [
      { key: 'paperPad', x: 214, y: 36, size: 196, rot: 7 },
      { key: 'paintPans', x: 30, y: 96, size: 200 },
      { key: 'brushes', x: 212, y: 152, size: 112, rot: 78, shadow: false },
      { key: 'tubes', x: 308, y: 160, size: 104 },
    ],
    shadows: [[236, 266, 56]],
  },
  calligraphy: {
    wall: ['#ecddd3', '#dfc9bb'],
    table: ['#3b3531', '#2b2623'],
    items: [
      { key: 'practicePad', x: 128, y: 40, size: 208, rot: -4 },
      { key: 'dipPen', x: 22, y: 112, size: 160 },
      { key: 'guides', x: 304, y: 150, size: 112, rot: 6 },
      { key: 'brushPens', x: 262, y: 56, size: 110, rot: 70, shadow: false },
    ],
    shadows: [],
  },
  embroidery: {
    wall: ['#efd8cc', '#e5c4b4'],
    table: ['#d9bb96', '#bf9f78'],
    items: [
      { key: 'hoop', x: 108, y: 30, size: 226 },
      { key: 'floss', x: 14, y: 140, size: 118, rot: -6 },
      { key: 'needles', x: 312, y: 142, size: 100 },
      { key: 'scissors', x: 316, y: 40, size: 84, rot: 24, shadow: false },
    ],
  },
  crochet: {
    wall: ['#f1dfc4', '#e6cfae'],
    table: ['#7c6890', '#665475'],
    items: [
      { key: 'yarn', x: 96, y: 62, size: 230 },
      { key: 'hooks', x: 14, y: 98, size: 160, rot: 52, shadow: false },
      { key: 'markers', x: 312, y: 176, size: 84 },
      { key: 'hookset', x: 304, y: 50, size: 100 },
    ],
    shadows: [[78, 262, 40]],
  },
  photography: {
    wall: ['#dadfe3', '#c8d0d6'],
    table: ['#3c4b5e', '#2d3a4a'],
    deco: bokeh(),
    items: [
      { key: 'camera', x: 92, y: 64, size: 226 },
      { key: 'phone', x: 318, y: 120, size: 112, rot: 8 },
      { key: 'tripod', x: 0, y: 96, size: 112 },
      { key: 'cloth', x: 300, y: 214, size: 70 },
    ],
  },
  bouldering: {
    wall: ['#ddd2bb', '#cfc3a9'],
    table: ['#3f5e4c', '#2f4a3d'],
    horizon: 176,
    deco: holds(),
    items: [
      { key: 'chalkBag', x: 214, y: 74, size: 176 },
      { key: 'climbingShoe', x: 40, y: 112, size: 182 },
      { key: 'ticket', x: 334, y: 214, size: 70, rot: -10 },
    ],
  },
  running: {
    wall: ['#d6e2ec', '#c3d4e2'],
    table: ['#7e8794', '#6a7280'],
    horizon: 178,
    deco: laneLines(),
    items: [
      { key: 'runningShoe', x: 92, y: 50, size: 240 },
      { key: 'bottle', x: 324, y: 74, size: 112 },
      { key: 'socks', x: 6, y: 128, size: 88, rot: -14 },
      { key: 'tee', x: 322, y: 196, size: 72, rot: 8 },
    ],
  },
  sourdough: {
    wall: ['#f1e2c3', '#e6d2a8'],
    table: ['#d8b27c', '#bf9561'],
    items: [
      { key: 'loaf', x: 100, y: 64, size: 220 },
      { key: 'flour', x: 12, y: 112, size: 130 },
      { key: 'jar', x: 316, y: 104, size: 110 },
      { key: 'banneton', x: 292, y: 196, size: 90 },
    ],
  },
  chess: {
    wall: ['#58626d', '#46505b'],
    table: ['#2b3138', '#1f2429'],
    items: [
      { key: 'chessboard', x: 80, y: 40, size: 270 },
      { key: 'clock', x: 14, y: 156, size: 112 },
      { key: 'book', x: 316, y: 110, size: 108, rot: 6 },
    ],
  },
  herbs: {
    wall: ['#dde8d5', '#cbdcc1'],
    table: ['#cdaa7d', '#b38f63'],
    deco: windowLight(),
    items: [
      { key: 'pots', x: 128, y: 48, size: 220 },
      { key: 'tray', x: 12, y: 150, size: 130 },
      { key: 'spray', x: 316, y: 108, size: 112 },
      { key: 'seeds', x: 322, y: 196, size: 72, rot: -8 },
    ],
  },
};

function place(p: Placement): string {
  const markup = OBJECTS[p.key];
  if (!markup) throw new Error(`Unknown object: ${p.key}`);
  const cx = p.x + p.size / 2;
  const shadow = p.shadow === false ? '' : `<ellipse cx="${cx}" cy="${p.y + p.size * 0.94}" rx="${p.size * 0.38}" ry="${p.size * 0.055}" fill="${INK}" fill-opacity=".17"/>`;
  const transform = [p.rot ? `rotate(${p.rot} 50 50)` : '', p.flip ? 'translate(100 0) scale(-1 1)' : ''].filter(Boolean).join(' ');
  return `${shadow}<svg x="${p.x}" y="${p.y}" width="${p.size}" height="${p.size}" viewBox="0 0 100 100" overflow="visible"><g${transform ? ` transform="${transform}"` : ''}>${markup}</g></svg>`;
}

/** The scene for a hobby: a few of its real objects on a table. */
export function sceneSvg(hobbyId: string, label: string, className = 'scene'): SVGElement {
  const spec = SCENES[hobbyId];
  if (!spec) throw new Error(`No scene for ${hobbyId}`);
  const horizon = spec.horizon ?? 190;
  const [w1, w2] = spec.wall;
  const [t1, t2] = spec.table;
  const id = `sc-${hobbyId}`;
  const shadows = (spec.shadows ?? []).map(([x, y, rx]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.14}" fill="${INK}" fill-opacity=".17"/>`).join('');
  const markup =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">` +
    `<defs><linearGradient id="${id}-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w1}"/><stop offset="1" stop-color="${w2}"/></linearGradient>` +
    `<linearGradient id="${id}-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t1}"/><stop offset="1" stop-color="${t2}"/></linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#${id}-w)"/>` +
    (spec.deco ?? '') +
    `<rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#${id}-t)"/>` +
    `<rect y="${horizon}" width="${W}" height="3" fill="${INK}" fill-opacity=".18"/>` +
    shadows +
    spec.items.map(place).join('') +
    `</svg>`;
  return svgFrom(markup, className);
}

/** A single object on its own, for gear rows and small tiles. */
export function objectSvg(key: string, label: string, className = 'object'): SVGElement {
  const markup = OBJECTS[key];
  if (!markup) throw new Error(`Unknown object: ${key}`);
  return svgFrom(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="${label}">${markup}</svg>`, className);
}

/** The one object that best stands for each hobby, used for small square pictures. */
const PRIMARY: Record<string, string> = {
  guitar: 'guitar',
  sketching: 'pencils',
  watercolour: 'paintPans',
  calligraphy: 'dipPen',
  embroidery: 'hoop',
  crochet: 'yarn',
  photography: 'camera',
  bouldering: 'climbingShoe',
  running: 'runningShoe',
  sourdough: 'loaf',
  chess: 'chessboard',
  herbs: 'pots',
};

/** A small square picture: the hobby's main object on its own wall and table colours. */
export function badgeSvg(hobbyId: string, label: string, className = 'art'): SVGElement {
  const spec = SCENES[hobbyId];
  const key = PRIMARY[hobbyId];
  const markup = key ? OBJECTS[key] : undefined;
  if (!spec || !markup) throw new Error(`No badge for ${hobbyId}`);
  const id = `bd-${hobbyId}`;
  const [w1, w2] = spec.wall;
  const [t1, t2] = spec.table;
  const body =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">` +
    `<defs><linearGradient id="${id}-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w1}"/><stop offset="1" stop-color="${w2}"/></linearGradient>` +
    `<linearGradient id="${id}-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t1}"/><stop offset="1" stop-color="${t2}"/></linearGradient></defs>` +
    `<rect width="100" height="100" fill="url(#${id}-w)"/><rect y="74" width="100" height="26" fill="url(#${id}-t)"/><rect y="74" width="100" height="1.4" fill="${INK}" fill-opacity=".18"/>` +
    `<ellipse cx="50" cy="86" rx="32" ry="4.5" fill="${INK}" fill-opacity=".17"/>` +
    `<svg x="9" y="6" width="82" height="82" viewBox="0 0 100 100" overflow="visible">${markup}</svg></svg>`;
  return svgFrom(body, className);
}

export const SCENE_IDS = Object.keys(SCENES);
