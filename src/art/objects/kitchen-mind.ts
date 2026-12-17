import { C, INK, c, e, f, g, hl, p, r, s, shade, tube } from '../kit';

/** Chess pieces are drawn upright with the origin at the centre of the base. */
const king = (fill: string, transform: string): string =>
  g(
    transform,
    p('M-10 0 C-10 -3 -8 -4 -6.5 -5 H6.5 C8 -4 10 -3 10 0 Z', fill) +
      p('M-5.5 -5 C-5.5 -12 -3.4 -18 -2.4 -22 H2.4 C3.4 -18 5.5 -12 5.5 -5 Z', fill) +
      r(-7, -25, 14, 3.4, fill, 1, 1.8) +
      p('M-6.4 -25 C-9 -31 -4.4 -35 0 -35 C4.4 -35 9 -31 6.4 -25 Z', fill) +
      s('M0 -45V-35M-3.4 -41H3.4', 2) +
      hl('M-3.6 -20 C-4 -14 -4 -9 -3.6 -6', 1.2, 0.5),
  );

const pawn = (fill: string, transform: string): string =>
  g(
    transform,
    p('M-8 0 C-8 -2.4 -6.4 -3.4 -5.2 -4 H5.2 C6.4 -3.4 8 -2.4 8 0 Z', fill) +
      p('M-4 -4 C-4 -9 -2.2 -11 -2 -13.4 H2 C2.2 -11 4 -9 4 -4 Z', fill) +
      r(-5, -15.6, 10, 2.8, fill, 1, 1.6) +
      c(0, -20, 4.6, fill, 1.8) +
      hl('M-2.4 -22 C-3.6 -20.6 -3.4 -19 -2.4 -18', 1, 0.55),
  );

const sprout = (x: number, y: number): string =>
  s(`M${x} ${y} V${y - 9}`, 1.6, C.green) +
  g(`rotate(-35 ${x} ${y - 9})`, e(x - 3.4, y - 11, 3.6, 2, C.green, 1.2)) +
  g(`rotate(35 ${x} ${y - 9})`, e(x + 3.4, y - 11, 3.6, 2, C.green, 1.2));

export const kitchenMind: Record<string, string> = {
  loaf:
    p('M8 66 C8 38 28 24 50 24 C72 24 92 38 92 66 C92 79 74 86 50 86 C26 86 8 79 8 66 Z', '#d99a54') +
    shade('M92 66 C92 79 74 86 50 86 C26 86 8 79 8 66 C20 74 40 76 62 72 C80 69 90 66 92 60 Z', 0.16) +
    p('M30 44 C40 36 58 36 72 44 C60 42 48 44 38 52 Z', '#f6dcaa', 1.8) +
    p('M22 60 C30 52 42 50 52 52 C44 56 38 62 36 68 Z', '#f6dcaa', 1.8) +
    p('M56 58 C64 54 74 54 82 60 C74 60 68 64 66 70 Z', '#f6dcaa', 1.8) +
    [
      [30, 34],
      [64, 32],
      [46, 76],
      [76, 72],
      [20, 52],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#fff6e0"/>`)
      .join('') +
    hl('M20 44 C26 36 34 31 44 29', 1.9, 0.5),

  scale:
    e(50, 40, 34, 8, C.steel) +
    r(14, 44, 72, 40, C.sage, 9) +
    r(30, 53, 40, 18, '#d5e8c6', 3.5, 1.8) +
    s('M37 62H43M48 62H54M59 62H65', 2.2) +
    c(22, 64, 3.2, C.cream, 1.4) +
    c(78, 64, 3.2, C.cream, 1.4) +
    hl('M20 50 C30 46 44 46 56 47', 1.7, 0.5) +
    hl('M20 42 C28 38 36 37 44 37', 1.6, 0.6),

  jar:
    r(24, 12, 52, 15, C.steel, 3.5) +
    s('M30 12V27M38 12V27M46 12V27M54 12V27M62 12V27M70 12V27', 1, C.steelDark) +
    p('M28 27 H72 V80 C72 87 68 90 62 90 H38 C32 90 28 87 28 80 Z', '#e6f1f0', 2.2) +
    f('M29.5 46 H70.5 V80 C70.5 86 67 88.6 62 88.6 H38 C33 88.6 29.5 86 29.5 80 Z', C.cream) +
    [
      [38, 56, 2.6],
      [52, 64, 3.2],
      [62, 52, 2.2],
      [44, 76, 3.4],
      [60, 74, 2.4],
      [36, 68, 1.8],
    ]
      .map(([x, y, rad]) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="#fff" fill-opacity=".8" stroke="${INK}" stroke-opacity=".5" stroke-width="1"/>`)
      .join('') +
    s('M28 50 H72', 3.4, C.terra) +
    hl('M33 32 V78', 1.8, 0.7),

  flour:
    p('M20 24 H80 L84 90 H16 Z', C.cream) +
    p('M20 24 L24 14 H76 L80 24 Z', C.sand) +
    s('M26 19H74', 1, C.steelDark) +
    r(31, 40, 38, 36, C.paper, 3, 1.8) +
    s('M50 70V47', 1.8, C.wood) +
    [0, 1, 2, 3]
      .map((i) => g(`rotate(-32 49 ${50 + i * 5})`, e(46, 50 + i * 5, 4.2, 2, C.mustard, 1.2)) + g(`rotate(32 51 ${50 + i * 5})`, e(54, 50 + i * 5, 4.2, 2, C.mustard, 1.2)))
      .join('') +
    e(50, 44, 2, 3.2, C.mustard, 1.2) +
    hl('M24 30 L27 84', 1.6, 0.6),

  dutchOven:
    r(6, 54, 14, 9, C.black, 4) +
    r(80, 54, 14, 9, C.black, 4) +
    p('M16 52 H84 V74 C84 86 70 92 50 92 C30 92 16 86 16 74 Z', C.red) +
    p('M14 52 C14 36 30 30 50 30 C70 30 86 36 86 52 Z', C.red) +
    s('M14 52 H86', 2.4) +
    r(44, 22, 12, 9, C.black, 3.5) +
    shade('M70 33 C80 37 86 44 86 52 V74 C86 84 76 90 62 92 C74 86 80 78 80 66 C80 50 78 38 70 33 Z', 0.13) +
    hl('M24 44 C28 38 34 35 42 33', 1.8, 0.55) +
    hl('M23 62 V74', 1.8, 0.45),

  banneton:
    p('M14 46 H86 L76 90 H24 Z', C.sand) +
    s('M18 58H82M20 68H80M22 78H78', 1.4, C.wood) +
    p('M20 46 C20 22 80 22 80 46 Z', '#f3dfb4') +
    s('M38 34 C46 30 56 30 64 36', 2, C.paper) +
    s('M34 40 C44 36 58 36 68 42', 1.4, C.paper) +
    e(50, 46, 38, 7, C.cream) +
    tube('M78 62 L92 30', 3.2, C.woodDark) +
    p('M78 62 C72 62 69 66 70 70 L82 66 Z', C.steel, 1.8) +
    hl('M20 52 L25 86', 1.6, 0.4),

  phoneBoard:
    r(26, 8, 48, 84, C.black, 9) +
    r(31, 15, 38, 70, C.paper, 3.5, 1.6) +
    [0, 1, 2, 3]
      .map((row) => [0, 1, 2, 3].map((col) => `<rect x="${34 + col * 8}" y="${22 + row * 8}" width="8" height="8" fill="${(row + col) % 2 === 0 ? '#ead9b4' : C.sage}"/>`).join(''))
      .join('') +
    r(34, 22, 32, 32, 'none', 0, 1.6) +
    pawn(C.paper, 'translate(46 38) scale(0.48)') +
    king(C.black, 'translate(58 46) scale(0.34)') +
    s('M36 62H64', 1.8, C.steelDark) +
    r(36, 68, 28, 10, C.green, 4, 1.6) +
    s('M42 73H58', 1.6, C.white),

  chessboard:
    g(
      'translate(44 56) matrix(1 0 -0.55 0.42 0 0)',
      [0, 1, 2, 3, 4, 5].map((row) => [0, 1, 2, 3, 4, 5].map((col) => `<rect x="${col * 10}" y="${row * 10}" width="10" height="10" fill="${(row + col) % 2 === 0 ? '#ecdcb8' : C.terra}"/>`).join('')).join('') +
        `<rect x="0" y="0" width="60" height="60" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`,
    ) +
    p('M17 81.2 L71 81.2 L71 86 L17 86 Z', C.woodDark) +
    pawn(C.paper, 'translate(34 74) scale(0.95)') +
    king(INK, 'translate(60 66) scale(0.95)') +
    pawn(INK, 'translate(74 60) scale(0.8)') +
    hl('M64 66 C65 60 66 54 66 50', 1.2, 0.35),

  book:
    r(24, 10, 52, 80, C.greenDark, 3.5) +
    r(24, 10, 9, 80, C.green, 3) +
    r(37, 22, 30, 34, C.cream, 2.5, 1.8) +
    pawn(INK, 'translate(52 50) scale(0.95)') +
    s('M39 62H65M39 68H58', 1.6, C.sand) +
    p('M76 12 H81 V88 H76 Z', C.paper, 1.8) +
    s('M78.5 14V86', 0.8, C.steelDark) +
    hl('M29 16 V84', 1.4, 0.25),

  clock:
    r(8, 34, 84, 48, C.woodDark, 7) +
    r(18, 24, 22, 10, C.terra, 3.4) +
    r(60, 24, 22, 10, C.terra, 3.4) +
    c(29, 58, 16, C.paper) +
    c(71, 58, 16, C.paper) +
    s('M29 58V48M29 58L36 62', 2) +
    s('M71 58V47M71 58L65 54', 2) +
    [0, 90, 180, 270].map((a) => g(`rotate(${a} 29 58)`, s('M29 44.4V46.6', 1.4)) + g(`rotate(${a} 71 58)`, s('M71 44.4V46.6', 1.4))).join('') +
    r(46, 40, 8, 22, C.mustard, 2.4) +
    hl('M12 40 H86', 1.4, 0.25),

  tray:
    p('M18 50 H86 L78 66 H10 Z', C.soil) +
    [24, 36, 48, 60, 72].map((x, i) => sprout(x + (i % 2 ? -2 : 4), 57 + (i % 2 ? 3 : 0))).join('') +
    p('M10 66 H78 V80 H10 Z', C.terra) +
    p('M78 66 L86 50 V62 L78 80 Z', C.terraDark) +
    [20, 34, 48, 62].map((x) => `<ellipse cx="${x}" cy="73" rx="3.6" ry="1.8" fill="${INK}" fill-opacity=".55"/>`).join('') +
    hl('M13 69 H74', 1.4, 0.4),

  soil:
    p('M20 22 H80 L85 90 H15 Z', '#6e4d37') +
    p('M20 22 L22 12 H78 L80 22 Z', '#8e6b4f') +
    s('M25 17H75', 1, C.soil) +
    r(30, 38, 40, 36, C.paper, 3, 1.8) +
    s('M50 66V52', 1.8, C.green) +
    g('rotate(-40 50 54)', e(44, 53, 6, 3, C.green, 1.4)) +
    g('rotate(40 50 54)', e(56, 53, 6, 3, C.green, 1.4)) +
    s('M40 70H60', 1.4, C.soil) +
    [24, 33, 70, 78].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 80 : 84}" r="2" fill="${C.soil}"/>`).join('') +
    hl('M24 30 L27 82', 1.6, 0.25),

  seeds:
    p('M24 12 H76 V90 H24 Z', C.paper) +
    s('M24 20H76', 1.4) +
    '<path d="M24 12 L28 16 L32 12 L36 16 L40 12 L44 16 L48 12 L52 16 L56 12 L60 16 L64 12 L68 16 L72 12 L76 16" fill="none" stroke="#2a2420" stroke-width="1.4" stroke-linejoin="round"/>' +
    c(50, 46, 12, C.rose) +
    s('M50 58 L50 68', 2) +
    g('rotate(-28 50 34)', e(45, 31, 4, 9, C.green, 1.6)) +
    g('rotate(28 50 34)', e(55, 31, 4, 9, C.green, 1.6)) +
    r(24, 72, 52, 18, C.green, 0) +
    s('M32 79H68M32 84H58', 1.6, C.paper) +
    hl('M28 24 V68', 1.4, 0.7),

  pots:
    [-50, -25, 0, 25, 50]
      .map((a) => g(`rotate(${a} 50 56)`, e(50, 38, 9, 17, C.green, 1.8) + s('M50 26V50', 1.1, C.greenDark)))
      .join('') +
    r(46, 50, 8, 10, C.greenDark, 1, 1.6) +
    p('M26 62 H74 L68 92 H32 Z', C.terra) +
    r(22, 54, 56, 11, C.terra, 3) +
    shade('M66 65 H74 L68 92 H60 Z', 0.12) +
    hl('M28 58 H70', 1.4, 0.5) +
    hl('M34 72 L36 86', 1.6, 0.4),

  spray:
    p('M34 46 H68 V82 C68 88 64 90 58 90 H44 C38 90 34 88 34 82 Z', C.sky) +
    f('M35.6 62 H66.4 V82 C66.4 86.6 63 88.4 58 88.4 H44 C39 88.4 35.6 86.6 35.6 82 Z', C.teal, 0.5) +
    r(42, 34, 18, 13, C.steel, 2.5) +
    p('M38 28 C38 20 46 16 56 16 H72 V30 H60 V36 H42 V30 Z', C.terra) +
    r(72, 18, 10, 9, C.black, 2.5) +
    p('M56 36 L65 40 L63 54 L56 49 Z', C.black) +
    s('M86 16 L90 14M86 22 H91M86 28 L90 30', 1.6, C.teal) +
    hl('M38 52 V80', 1.7, 0.6),

  growLamp:
    r(16, 86, 40, 7, C.steelDark, 2.5) +
    tube('M36 86 V44 C36 30 48 24 60 24', 4, C.steel) +
    f('M52 38 H90 L100 76 H42 Z', C.mustard, 0.22) +
    p('M48 20 H92 L86 32 H54 Z', C.black) +
    [58, 66, 74, 82].map((x) => `<circle cx="${x}" cy="29" r="2" fill="#fff4cf" stroke="${INK}" stroke-width="1"/>`).join('') +
    sprout(62, 88) +
    sprout(76, 90) +
    sprout(88, 87) +
    hl('M52 23 H86', 1.4, 0.3),
};
