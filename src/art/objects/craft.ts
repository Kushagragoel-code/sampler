import { C, INK, c, e, f, g, hl, p, r, s, shade, tube } from '../kit';

const brushPen = (body: string, transform: string): string =>
  g(
    transform,
    r(-5.2, -38, 10.4, 58, body, 4) +
      r(-5.2, 6, 10.4, 16, C.black, 3) +
      p('M-3.4 22 C-3.4 30 -1.4 36 0 42 C1.4 36 3.4 30 3.4 22 Z', C.black) +
      s('M3 -34 V-6', 1.8, C.steel) +
      hl('M-2.6 -30 V0', 1.2, 0.45),
  );

const skein = (fill: string, band: string, transform: string): string =>
  g(
    transform,
    p('M-9 -32 C-13 -10 -13 10 -9 32 H9 C13 10 13 -10 9 -32 Z', fill) +
      s('M-6 -28 L6 28M0 -30 L9 20M-9 -16 L3 30', 0.9, INK) +
      r(-10, -8, 20, 15, C.paper, 0, 1.8) +
      r(-10, -3, 20, 5, band, 0, 1.4),
  );

const ring = (cx: number, cy: number, fill: string): string =>
  tube(`M${cx - 8} ${cy} A8 8 0 1 0 ${cx + 8} ${cy} A8 8 0 1 0 ${cx - 8} ${cy}`, 4, fill);

export const craft: Record<string, string> = {
  brushPens: brushPen(C.navy, 'translate(34 52) rotate(-22) scale(0.92)') + brushPen(C.terra, 'translate(64 50) rotate(18) scale(0.92)'),

  practicePad:
    r(18, 16, 64, 72, C.paper, 3) +
    [28, 36, 44, 52, 60, 68, 76].map((x) => `<circle cx="${x}" cy="16" r="1.6" fill="${INK}"/>`).join('') +
    s('M23 36H77M23 56H77M23 76H77', 1, '#d99a8c') +
    s('M30 66 C34 46 44 30 56 32 C64 34 60 46 50 56 C44 62 46 70 58 68', 4.6, INK) +
    s('M58 68 C64 67 68 62 72 56', 1.4, INK),

  guides:
    p('M18 12 H80 V70 H18 Z', C.paper, 2) +
    s('M30 70 L40 12M46 70 L56 12M62 70 L72 12', 1.3, C.terra) +
    s('M18 28H80M18 46H80', 1, C.steelDark) +
    r(10, 66, 82, 18, C.mustard, 2.5) +
    s('M18 66V74M26 66V71M34 66V74M42 66V71M50 66V74M58 66V71M66 66V74M74 66V71M82 66V74', 1.4) +
    hl('M14 80 H88', 1.3, 0.5),

  dipPen:
    g(
      'translate(36 46) rotate(32) scale(0.9)',
      p('M-2.6 -42 H2.6 L3.2 16 H-3.2 Z', C.woodDark) +
        r(-3.8, 16, 7.6, 7, C.mustard, 0.8, 1.8) +
        p('M-3.2 23 L3.2 23 L0.7 42 H-0.7 Z', C.steel) +
        s('M0 29V42', 0.9) +
        hl('M-1 -36 L-0.8 10', 1.2, 0.4),
    ) +
    r(52, 56, 34, 32, C.black, 7) +
    r(61, 47, 16, 10, C.black, 2.5) +
    r(59, 41, 20, 8, C.terra, 2.5) +
    r(57, 66, 24, 14, C.paper, 2, 1.6) +
    s('M61 71H77M61 75H73', 1.1) +
    hl('M56 62 V82', 1.6, 0.3),

  hoop:
    c(50, 52, 38, C.woodLight) +
    c(50, 52, 31, C.cream) +
    c(50, 52, 31, 'none', 2) +
    r(43, 6, 14, 12, C.steel, 2.5) +
    c(50, 12, 2.6, C.steelDark, 1.4) +
    s('M50 60 C50 68 54 72 62 74', 2.4, C.green) +
    f('M54 70 C60 66 66 68 68 74 C62 76 57 75 54 70 Z', C.green) +
    [0, 72, 144, 216, 288].map((a) => g(`rotate(${a} 50 52)`, e(50, 43, 5.4, 9, C.terra, 1.6))).join('') +
    c(50, 52, 4.6, C.mustard, 1.6) +
    `<path d="M26 52 A24 24 0 0 1 36 33" fill="none" stroke="${INK}" stroke-width="1.4" stroke-dasharray="2.6 2.6" stroke-linecap="round"/>` +
    hl('M18 40 C20 30 28 22 38 18', 1.8, 0.5),

  floss: skein(C.terra, C.mustard, 'translate(30 54) rotate(-18) scale(0.9)') + skein(C.teal, C.sky, 'translate(70 54) rotate(18) scale(0.9)') + skein(C.mustard, C.terra, 'translate(50 50) scale(0.98)'),

  needles:
    p('M16 70 C16 56 32 52 42 52 C58 52 70 58 70 70 C70 82 56 88 42 88 C28 88 16 82 16 70 Z', C.red) +
    shade('M16 70 C16 82 28 88 42 88 C56 88 70 82 70 70 C66 78 54 80 42 80 C30 80 20 78 16 70 Z', 0.14) +
    s('M42 52 V70M42 70 L22 62M42 70 L62 62M42 70 L28 86M42 70 L58 86', 1.1, '#8f2c1c') +
    tube('M46 58 L80 14', 1.6, C.steel) +
    e(81.2, 12.6, 1.5, 3.4, C.paper, 1.2) +
    s('M81 11 C94 8 94 32 80 34 C66 36 62 52 70 62', 1.8, C.mustard) +
    hl('M20 64 C26 60 32 58 38 58', 1.6, 0.5),

  fabric:
    g('rotate(-5 50 72)', r(14, 56, 68, 30, C.terra, 2)) +
    g(
      'rotate(3 50 58)',
      r(18, 42, 64, 28, C.cream, 2) + s('M24 42V70M34 42V70M44 42V70M54 42V70M64 42V70M74 42V70', 1.3, C.sky),
    ) +
    g(
      'rotate(-3 50 40)',
      r(22, 22, 56, 28, C.sage, 2) +
        [30, 42, 54, 66].map((x) => [30, 42].map((y) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${C.paper}"/>`).join('')).join(''),
    ),

  scissors:
    p('M47 56 L62 8 L67 10 L55 59 Z', C.steel) +
    p('M53 56 L38 8 L33 10 L45 59 Z', C.steel) +
    tube('M49 58 L37 70', 3.2, C.mustard) +
    tube('M51 58 L63 70', 3.2, C.mustard) +
    tube('M26 76 A10 10 0 1 0 46 76 A10 10 0 1 0 26 76', 3.4, C.mustard) +
    tube('M54 76 A10 10 0 1 0 74 76 A10 10 0 1 0 54 76', 3.4, C.mustard) +
    c(50, 57, 2.6, C.steelDark, 1.4) +
    hl('M62 14 L55 46', 1.3, 0.7),

  stand:
    r(16, 86, 68, 7, C.woodDark, 2) +
    r(46, 46, 8, 42, C.steelDark, 1.8) +
    c(50, 28, 25, C.woodLight) +
    c(50, 28, 19.5, C.cream) +
    c(50, 28, 19.5, 'none', 1.8) +
    r(44, 44, 12, 8, C.steel, 2) +
    c(62, 82, 3.4, C.terra, 1.6) +
    [0, 72, 144, 216, 288].map((a) => g(`rotate(${a} 50 28)`, e(50, 21, 3.4, 5.6, C.terra, 1.4))).join('') +
    c(50, 28, 3, C.mustard, 1.4),

  hooks:
    g(
      'translate(50 56) rotate(30) scale(0.92)',
      p('M-4 -34 H4 V-8 C4 -2 7.5 0 7.5 6 V22 C7.5 31 -7.5 31 -7.5 22 V6 C-7.5 0 -4 -2 -4 -8 Z', C.terra) +
        r(-1.8, -52, 3.6, 18, C.steel, 1.4, 1.8) +
        p('M-1.8 -52 C-1.8 -62 6.4 -62 6.4 -55 L3.2 -55 C3.2 -58 1.8 -57.5 1.8 -52 Z', C.steel, 1.8) +
        hl('M-1.5 -8 C-1.5 4 -2 14 -2 24', 1.5, 0.5),
    ) +
    s('M44 78 C50 90 70 90 84 80 C92 72 86 62 76 66', 2.6, C.mustard),

  yarn:
    c(36, 58, 26, C.terra) +
    s('M16 50 C26 62 42 66 56 52M14 60 C26 72 44 76 58 62M22 40 C32 48 46 48 56 40', 1.5, C.terraDark) +
    hl('M20 46 C24 38 30 34 38 33', 1.8, 0.45) +
    c(70, 72, 19, C.teal) +
    s('M54 70 C62 80 74 82 84 74M56 62 C64 70 76 72 86 66', 1.4, '#2c6168') +
    s('M70 53 C74 40 84 36 92 40', 2.6, C.teal) +
    hl('M58 64 C60 60 64 57 68 56', 1.6, 0.4),

  markers: ring(32, 34, C.terra) + ring(68, 34, C.teal) + ring(32, 68, C.mustard) + ring(68, 68, C.plum) + r(28, 24, 8, 4, C.steel, 1, 1.4) + r(64, 58, 8, 4, C.steel, 1, 1.4),

  hookset:
    [24, 36, 48, 60, 72]
      .map((x, i) => {
        const col = [C.terra, C.mustard, C.teal, C.rose, C.plum][i] ?? C.terra;
        return r(x - 3, 12, 6, 28, col, 2.4, 1.8) + p(`M${x - 3} 12 C${x - 3} 5 ${x + 4.4} 5 ${x + 4.4} 10 L${x + 2} 10 C${x + 2} 8.4 ${x} 9 ${x} 12 Z`, C.steel, 1.4);
      })
      .join('') +
    r(12, 36, 76, 48, C.navy, 7) +
    s('M12 54H88', 1.6, C.paper) +
    s('M24 36V54M36 36V54M48 36V54M60 36V54M72 36V54', 1.2, C.paper) +
    p('M62 60 H92 V72 H62 Z', C.cream, 2) +
    c(86, 66, 2, C.terra, 1.2),
};
