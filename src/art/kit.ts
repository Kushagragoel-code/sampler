/**
 * Drawing helpers for the object illustrations.
 *
 * Every object is drawn in a 100 x 100 box with one ink outline and flat fills from a small shared palette,
 * so the whole set reads as one hand. Highlights are thin white strokes at low opacity.
 */

export const INK = '#2a2420';

export const C = {
  paper: '#fbf6ea',
  cream: '#f1e6cf',
  sand: '#dcc9a3',
  woodLight: '#e0aa6e',
  wood: '#b97c46',
  woodDark: '#74492a',
  terra: '#cf6a3e',
  terraDark: '#a64a26',
  mustard: '#e6b044',
  sage: '#8aa688',
  green: '#4f8a5b',
  greenDark: '#2f5d3d',
  teal: '#3f858c',
  navy: '#34445c',
  sky: '#8fb4cf',
  rose: '#e39b8b',
  plum: '#7a5f96',
  steel: '#bcc3c6',
  steelDark: '#7f898e',
  black: '#2b2b30',
  red: '#c4452f',
  white: '#fffdf7',
  soil: '#5b4130',
} as const;

const line = (w: number): string => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

/** A filled, outlined path. */
export function p(d: string, fill: string, w = 2.2): string {
  return `<path d="${d}" fill="${fill}" ${line(w)}/>`;
}

/** A rectangle. */
export function r(x: number, y: number, w: number, h: number, fill: string, rx = 0, sw = 2.2): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${line(sw)}/>`;
}

/** A circle. */
export function c(cx: number, cy: number, rad: number, fill: string, sw = 2.2): string {
  return `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" ${line(sw)}/>`;
}

/** An ellipse. */
export function e(cx: number, cy: number, rx: number, ry: number, fill: string, sw = 2.2): string {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${line(sw)}/>`;
}

/** An unfilled outlined stroke. */
export function s(d: string, w = 2.2, stroke: string = INK): string {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** A thick stroke with an outline: a tube, a handle, a wire. */
export function tube(d: string, width: number, fill: string): string {
  return `${s(d, width + 4.4)}${s(d, width, fill)}`;
}

/** A soft highlight line. */
export function hl(d: string, w = 1.7, opacity = 0.55): string {
  return `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${opacity}" stroke-width="${w}" stroke-linecap="round"/>`;
}

/** A fill with no outline, for water, glints and form shading. */
export function f(d: string, fill: string, opacity = 1): string {
  return `<path d="${d}" fill="${fill}" fill-opacity="${opacity}"/>`;
}

/** A shade shape without outline, used for form shadows. */
export function shade(d: string, opacity = 0.16): string {
  return `<path d="${d}" fill="${INK}" fill-opacity="${opacity}"/>`;
}

/** Wrap markup in a transform. */
export function g(transform: string, inner: string): string {
  return `<g transform="${transform}">${inner}</g>`;
}
