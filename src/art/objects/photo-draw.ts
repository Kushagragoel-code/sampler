import { C, INK, c, e, f, g, hl, p, r, s, shade, tube } from '../kit';

const pencil = (fill: string, transform: string): string =>
  g(
    transform,
    p('M-5 -34 H5 V22 H-5 Z', fill) +
      p('M-5 22 L0 41 L5 22 Z', C.woodLight) +
      f('M-1.9 34.7 L0 41 L1.9 34.7 Z', INK) +
      r(-5, -41, 10, 7, C.steel, 0.8, 1.8) +
      r(-5, -48, 10, 7, C.rose, 3, 1.8) +
      hl('M-2.4 -29 V17', 1.4, 0.5),
  );

const brush = (bristle: string, transform: string): string =>
  g(
    transform,
    p('M-2.4 -46 H2.4 L3.4 10 H-3.4 Z', C.woodDark) +
      r(-3.6, 9, 7.2, 15, C.steel, 1, 1.8) +
      s('M-3.6 14H3.6', 1.2) +
      p('M-3.6 24 C-4.2 33 -1.4 41 0 48 C1.4 41 4.2 33 3.6 24 Z', bristle) +
      hl('M-1 -40 L-0.6 4', 1.2, 0.4),
  );

const tubePaint = (fill: string, transform: string): string =>
  g(
    transform,
    p('M-9 -30 H9 L8.4 28 H-8.4 Z', fill) +
      r(-8.4, 28, 16.8, 7, C.steel, 0.8, 1.8) +
      s('M-6 31.5H6', 1, INK) +
      r(-9.5, -14, 19, 15, C.paper, 0, 1.8) +
      s('M-5 -9H5M-5 -4H3', 1.1) +
      p('M-5.4 -30 V-39 H5.4 V-30 Z', C.white, 1.8) +
      hl('M-5.5 -26 L-5 22', 1.4, 0.45),
  );

export const photoDraw: Record<string, string> = {
  phone:
    r(30, 8, 40, 84, C.navy, 8) +
    r(35, 13, 24, 24, C.black, 6) +
    c(42, 21, 4.8, '#16222e', 1.6) +
    c(51, 30, 4.8, '#16222e', 1.6) +
    c(42, 21, 1.4, C.sky, 0) +
    c(51, 30, 1.4, C.sky, 0) +
    c(63, 18, 2.8, C.mustard, 1.4) +
    hl('M35 46 V82', 1.8, 0.3),

  cloth:
    p('M12 63 L50 51 L88 63 L50 75 Z', C.sky) +
    p('M12 63 L50 75 V83 L12 71 Z', '#6f98b4') +
    p('M50 75 L88 63 V71 L50 83 Z', '#5a82a0') +
    p('M18 50 L50 40 L82 50 L50 60 Z', C.cream) +
    p('M18 50 L50 60 V68 L18 58 Z', C.sand) +
    p('M50 60 L82 50 V58 L50 68 Z', '#cdb88a') +
    s('M26 50 L50 43 L74 50', 1.2, C.steelDark) +
    s('M78 18V32M71 25H85', 2, C.mustard) +
    s('M26 20V28M22 24H30', 1.6, C.mustard),

  tripod:
    tube('M50 36 L22 90', 3, C.black) +
    tube('M50 36 L78 90', 3, C.black) +
    tube('M50 36 L50 92', 3, C.black) +
    c(22, 90, 2.4, C.steel, 1.4) +
    c(78, 90, 2.4, C.steel, 1.4) +
    c(50, 33, 7, C.steelDark) +
    r(39, 18, 22, 8, C.steel, 2) +
    r(46, 25, 8, 8, C.black, 2) +
    r(34, 11, 32, 7, C.black, 2.5) +
    hl('M38 14 H58', 1.4, 0.35),

  camera:
    p('M36 34 L40 22 H62 L66 34 Z', C.black) +
    r(8, 33, 84, 48, C.black, 8) +
    r(10, 45, 17, 34, '#44444c', 5, 1.6) +
    r(70, 26, 12, 7, C.terra, 2) +
    c(20, 28, 5, C.steel, 1.8) +
    r(14, 38, 9, 4, C.mustard, 1.6, 1.4) +
    c(56, 58, 22, C.steelDark) +
    c(56, 58, 17.5, C.black) +
    c(56, 58, 12, '#1d2d3d', 1.6) +
    c(56, 58, 6, '#0f1822', 1.4) +
    c(50, 52, 3, C.sky, 0) +
    s('M84 44 H88', 2.2, C.white) +
    hl('M14 38 H64', 1.4, 0.18),

  pencils: pencil(C.teal, 'translate(66 54) rotate(24) scale(0.82)') + pencil(C.mustard, 'translate(34 54) rotate(-24) scale(0.82)') + pencil(C.terra, 'translate(50 50) rotate(0) scale(0.9)'),

  sketchbook:
    r(22, 10, 56, 80, C.sage, 4) +
    r(22, 10, 9, 80, C.greenDark, 3) +
    r(61, 10, 5, 80, C.black, 0, 1.8) +
    r(36, 22, 26, 22, C.paper, 2, 1.8) +
    s('M40 29H58M40 34H55M40 39H52', 1.3) +
    s('M78 14 V86', 1, C.paper) +
    hl('M27 16 V84', 1.4, 0.3),

  eraser:
    p('M12 62 C8 50 16 42 28 44 C34 36 50 36 56 46 C66 48 70 60 62 68 C54 78 22 78 12 62 Z', '#a9aeb0') +
    hl('M20 52 C24 48 30 47 36 48', 1.8, 0.55) +
    s('M30 62 C38 66 48 66 56 60', 1.2, C.steelDark) +
    p('M52 18 L82 12 L88 34 L58 40 Z', C.mustard) +
    c(70, 26, 4.6, INK, 1.4) +
    s('M58 40 L88 34', 2, C.steelDark) +
    hl('M56 22 L80 17', 1.4, 0.55),

  drawingBoard:
    r(20, 12, 60, 78, C.wood, 5) +
    r(28, 22, 44, 60, C.paper, 1.5) +
    r(36, 6, 28, 12, C.steel, 2.5) +
    c(50, 12, 2.4, C.steelDark, 1.4) +
    c(51, 40, 7, 'none', 1.7) +
    s('M34 70 C40 56 46 74 54 58 C58 52 64 56 66 64', 2) +
    hl('M24 20 V84', 1.4, 0.35),

  charcoal:
    g('translate(40 66) rotate(-18)', r(-24, -5, 48, 10, '#3b3632', 3)) +
    g('translate(46 52) rotate(8)', r(-24, -5, 48, 10, '#2f2b28', 3)) +
    g('translate(38 40) rotate(-6)', r(-22, -5, 44, 10, '#403a36', 3)) +
    f('M20 80 C30 74 50 76 62 80 C50 86 30 86 20 80 Z', INK, 0.18) +
    p('M60 26 L84 12 L90 18 L66 46 Z', C.sand) +
    p('M60 26 L52 32 L58 40 L66 46 Z', '#4d4741') +
    hl('M66 26 L82 16', 1.4, 0.6),

  paintPans:
    p('M18 38 L24 12 H76 L82 38 Z', C.steelDark) +
    f('M28 32 L31 18 H69 L72 32 Z', C.paper, 0.85) +
    r(10, 36, 80, 50, C.steel, 5) +
    [
      [16, 42, C.terra],
      [38, 42, C.mustard],
      [60, 42, C.green],
      [16, 62, C.teal],
      [38, 62, C.plum],
      [60, 62, C.rose],
    ]
      .map(([x, y, col]) => r(Number(x), Number(y), 22, 17, String(col), 2.5, 1.8))
      .join('') +
    hl('M14 40 H86', 1.4, 0.5),

  brushes: brush(C.terra, 'translate(35 52) rotate(-16) scale(0.9)') + brush(C.teal, 'translate(65 52) rotate(16) scale(0.9)'),

  paperPad:
    r(20, 18, 60, 70, C.paper, 2) +
    r(20, 12, 60, 10, C.cream, 2) +
    s('M23 91H77M26 94H74', 1.2, C.steelDark) +
    e(50, 52, 20, 13, C.sky, 1.8) +
    f('M36 52 C42 46 52 56 62 48 C60 56 50 62 40 58 Z', C.teal, 0.45) +
    p('M80 88 L66 88 C68 79 74 77 80 75 Z', C.cream, 1.8),

  tape:
    c(50, 50, 33, '#e3cd98') +
    c(50, 50, 17, C.paper) +
    c(50, 50, 17, 'none', 2.2) +
    s('M26 38 C30 30 38 24 48 22', 1.7, '#fff') +
    p('M70 72 L90 80 L84 90 L66 80 Z', '#e3cd98') +
    shade('M50 83 C70 83 83 68 83 50 C83 68 72 76 50 77 Z', 0.12),

  tubes: tubePaint(C.terra, 'translate(30 56) rotate(-20) scale(0.88)') + tubePaint(C.mustard, 'translate(70 56) rotate(20) scale(0.88)') + tubePaint(C.teal, 'translate(50 52) rotate(0) scale(0.95)'),
};
