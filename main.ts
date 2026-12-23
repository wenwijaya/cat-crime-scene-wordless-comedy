// Cat Crime Scene: a wordless comic illustration, drawn from scratch.
// A proud orange cat sits beside the flowerpot it clearly knocked over:
// chin lifted, eyes innocently averted, one paw still resting on the pot,
// soil paw-prints trailing back to it, chalk outline and evidence markers
// completing the scene. No captions, lettering or speech bubbles anywhere.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const px = new Uint8ClampedArray(W * H * 4);

type RGB = [number, number, number];
const C = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const INK = C("#4a2c1a");
const WALL_TOP = C("#f9ecd2");
const WALL_BOT = C("#f3d9ab");
const FLOOR = C("#b87b4f");
const FLOOR_D = C("#9c653c");
const RUG = C("#2e7f7a");
const RUG_IN = C("#37958e");
const ORANGE = C("#f59b3c");
const ORANGE_D = C("#d97c26");
const STRIPE = C("#b95f16");
const CREAM = C("#fff2da");
const PINK = C("#f2a0a8");
const TERRA = C("#c65d33");
const TERRA_D = C("#a34a27");
const TERRA_L = C("#dd7c4c");
const SOIL = C("#5a3a22");
const SOIL_D = C("#422a17");
const LEAF = C("#3f9e4d");
const LEAF_D = C("#2e7d3a");
const YELLOW = C("#ffd23e");
const WHITE = C("#ffffff");
const BLACK = C("#2b1c12");

function blend(x: number, y: number, col: RGB, a: number): void {
  if (a <= 0 || x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const t = a > 1 ? 1 : a;
  px[i] = px[i] * (1 - t) + col[0] * t;
  px[i + 1] = px[i + 1] * (1 - t) + col[1] * t;
  px[i + 2] = px[i + 2] * (1 - t) + col[2] * t;
  px[i + 3] = 255;
}

// Fill every pixel in a bounding box whose signed distance d(x,y) is inside,
// with analytic anti-aliasing from the distance value.
function shape(
  x0: number, y0: number, x1: number, y1: number,
  col: RGB, alpha: number,
  d: (x: number, y: number) => number,
): void {
  const xa = Math.max(0, Math.floor(x0));
  const xb = Math.min(W - 1, Math.ceil(x1));
  const ya = Math.max(0, Math.floor(y0));
  const yb = Math.min(H - 1, Math.ceil(y1));
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) {
      const dist = d(x + 0.5, y + 0.5);
      if (dist < 1.2) blend(x, y, col, alpha * Math.min(1, Math.max(0, 0.5 - dist / 1.7)));
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, col: RGB, alpha = 1): void {
  const r = Math.max(rx, ry) + 3;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  shape(cx - r, cy - r, cx + r, cy + r, col, alpha, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * cs + dy * sn) / rx;
    const v = (-dx * sn + dy * cs) / ry;
    return (Math.sqrt(u * u + v * v) - 1) * Math.min(rx, ry);
  });
}

function circle(cx: number, cy: number, r: number, col: RGB, alpha = 1): void {
  ellipse(cx, cy, r, r, 0, col, alpha);
}

// Tapered capsule from (x1,y1) radius r1 to (x2,y2) radius r2.
function capsule(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, col: RGB, alpha = 1): void {
  const pad = Math.max(r1, r2) + 3;
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy || 1;
  shape(Math.min(x1, x2) - pad, Math.min(y1, y2) - pad, Math.max(x1, x2) + pad, Math.max(y1, y2) + pad,
    col, alpha, (x, y) => {
      let t = ((x - x1) * vx + (y - y1) * vy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (x1 + vx * t);
      const dy = y - (y1 + vy * t);
      return Math.sqrt(dx * dx + dy * dy) - (r1 + (r2 - r1) * t);
    });
}

function segDist(x: number, y: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy || 1;
  let t = ((x - x1) * vx + (y - y1) * vy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = x - (x1 + vx * t);
  const dy = y - (y1 + vy * t);
  return Math.sqrt(dx * dx + dy * dy);
}

function poly(points: Array<[number, number]>, col: RGB, alpha = 1): void {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  shape(x0 - 3, y0 - 3, x1 + 3, y1 + 3, col, alpha, (x, y) => {
    let inside = false;
    let best = 1e9;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      best = Math.min(best, segDist(x, y, xi, yi, xj, yj));
    }
    return inside ? -best : best;
  });
}

// Stroke an arc / polyline through points with a round brush.
function stroke(points: Array<[number, number]>, r: number, col: RGB, alpha = 1): void {
  for (let i = 0; i + 1 < points.length; i++) {
    capsule(points[i][0], points[i][1], r, points[i + 1][0], points[i + 1][1], r, col, alpha);
  }
}

function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, r: number, col: RGB, alpha = 1): void {
  const pts: Array<[number, number]> = [];
  const steps = Math.max(8, Math.floor(Math.abs(a1 - a0) * 28));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  stroke(pts, r, col, alpha);
}

// Dashed chalk ellipse outline.
function chalk(cx: number, cy: number, rx: number, ry: number): void {
  shape(cx - rx - 8, cy - ry - 8, cx + rx + 8, cy + ry + 8, WHITE, 0.92, (x, y) => {
    const u = (x - cx) / rx;
    const v = (y - cy) / ry;
    const k = Math.sqrt(u * u + v * v);
    const ang = Math.atan2(v, u);
    const dash = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 34) % 2;
    if (dash === 0) return 99;
    return Math.abs(k - 1) * Math.min(rx, ry) - 4;
  });
}

function leaf(cx: number, cy: number, len: number, wid: number, rot: number, col: RGB): void {
  ellipse(cx, cy, len, wid, rot, INK);
  ellipse(cx, cy, len - 3, wid - 3, rot, col);
  const dx = Math.cos(rot);
  const dy = Math.sin(rot);
  capsule(cx - dx * (len - 8), cy - dy * (len - 8), 2, cx + dx * (len - 8), cy + dy * (len - 8), 2, LEAF_D, 0.7);
}

function pawPrint(cx: number, cy: number, s: number, rot: number): void {
  ellipse(cx, cy, 15 * s, 12 * s, rot, SOIL_D, 0.85);
  for (let i = -1; i <= 1; i++) {
    const a = rot - Math.PI / 2 + i * 0.55;
    ellipse(cx + Math.cos(a) * 21 * s, cy + Math.sin(a) * 21 * s, 6.5 * s, 8 * s, a, SOIL_D, 0.85);
  }
}

function drawScene(): void {
  // Room: warm wall over a wooden floor.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let col: RGB;
      if (y < 712) {
        const t = y / 712;
        col = [
          WALL_TOP[0] + (WALL_BOT[0] - WALL_TOP[0]) * t,
          WALL_TOP[1] + (WALL_BOT[1] - WALL_TOP[1]) * t,
          WALL_TOP[2] + (WALL_BOT[2] - WALL_TOP[2]) * t,
        ];
      } else {
        col = Math.floor((y - 712) / 52) % 2 === 0 ? FLOOR : FLOOR_D;
      }
      blend(x, y, col, 1);
    }
  }
  // Floor plank seams and baseboard.
  for (let y = 764; y < H; y += 52) capsule(0, y, 2, W, y, 2, C("#8a5732"), 0.8);
  for (let i = 0; i < 7; i++) capsule(90 + i * 150, 716 + (i % 3) * 52, 2, 90 + i * 150, 764 + (i % 3) * 52, 2, C("#8a5732"), 0.7);
  poly([[0, 692], [W, 692], [W, 714], [0, 714]], C("#e8cf9f"));
  capsule(0, 692, 3, W, 692, 3, INK, 0.55);

  // A picture frame knocked crooked on the wall, fish portrait inside.
  poly([[688, 92], [946, 138], [922, 330], [664, 284]], INK);
  poly([[700, 112], [928, 154], [906, 310], [678, 268]], C("#7a4a26"));
  poly([[716, 130], [910, 166], [892, 292], [696, 256]], C("#cfe8e2"));
  ellipse(800, 212, 62, 34, 0.16, C("#e2703a"));
  poly([[748, 196], [706, 168], [714, 232]], C("#e2703a"));
  circle(838, 200, 7, BLACK);
  arc(856, 222, 16, 12, 0.4, 2.4, 3, INK, 0.8);

  // Rug the whole crime took place on.
  ellipse(512, 856, 478, 152, 0, INK);
  ellipse(512, 856, 470, 145, 0, RUG);
  ellipse(512, 856, 408, 116, 0, RUG_IN);
  ellipse(512, 856, 330, 88, 0, RUG);

  // Chalk outline around the fallen pot and its soil.
  chalk(730, 828, 300, 152);

  // Soft shadows.
  ellipse(392, 902, 238, 44, 0, BLACK, 0.2);
  ellipse(760, 858, 210, 36, 0, BLACK, 0.2);

  // Spilled soil: a spreading mound trailing from the pot toward the cat.
  ellipse(668, 812, 150, 52, -0.08, SOIL);
  ellipse(590, 838, 118, 40, 0.05, SOIL);
  ellipse(700, 786, 104, 44, -0.15, SOIL_D);
  ellipse(620, 820, 72, 30, 0, SOIL_D);
  const clods: Array<[number, number, number]> = [
    [540, 806, 13], [566, 862, 10], [640, 866, 12], [716, 838, 11],
    [780, 806, 9], [596, 786, 8], [500, 846, 8], [820, 848, 8],
  ];
  for (const [x, y, r] of clods) circle(x, y, r, SOIL_D, 0.9);

  // The uprooted plant sprawling out of the soil, leaves everywhere.
  capsule(690, 790, 7, 612, 716, 5, LEAF_D);
  capsule(700, 796, 7, 792, 724, 5, LEAF_D);
  capsule(680, 800, 6, 596, 792, 4, LEAF_D);
  leaf(596, 700, 52, 20, -0.7, LEAF);
  leaf(640, 672, 46, 18, -1.25, LEAF_D);
  leaf(806, 706, 54, 21, 0.55, LEAF);
  leaf(852, 748, 44, 17, 0.15, LEAF_D);
  leaf(578, 788, 42, 16, 2.85, LEAF);
  leaf(742, 664, 40, 16, -0.35, LEAF);
  // One brave pink flower, still attached.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(742 + Math.cos(a) * 17, 640 + Math.sin(a) * 17, 15, C("#ef7fa5"));
  }
  circle(742, 640, 12, YELLOW);

  // Overturned terracotta pot, mouth tipped toward the cat.
  poly([[648, 618], [842, 606], [862, 786], [660, 838]], INK);
  poly([[656, 628], [836, 616], [854, 780], [668, 826]], TERRA);
  poly([[656, 628], [836, 616], [844, 672], [660, 690]], TERRA_L, 0.85);
  capsule(706, 622, 9, 716, 830, 9, TERRA_D, 0.75);
  capsule(782, 616, 8, 796, 800, 8, TERRA_D, 0.6);
  ellipse(856, 698, 34, 92, 0.06, INK);
  ellipse(856, 698, 27, 85, 0.06, TERRA_D);
  // Rim and dark mouth, soil still inside.
  ellipse(652, 728, 62, 122, 0.1, INK);
  ellipse(652, 728, 54, 114, 0.1, TERRA_L);
  ellipse(650, 730, 40, 96, 0.1, SOIL_D);
  ellipse(644, 764, 30, 52, 0.1, SOIL);
  // Crack running down the pot.
  stroke([[748, 638], [736, 676], [752, 700], [738, 734], [750, 772]], 3, INK, 0.7);
  // A broken shard that flew off.
  poly([[884, 842], [946, 826], [930, 878], [878, 876]], INK);
  poly([[888, 844], [938, 832], [926, 870], [884, 870]], TERRA);

  // Foreground spill: soil poured out of the mouth across the rug,
  // with the plant sprawled face-down in it.
  ellipse(648, 862, 168, 46, -0.04, SOIL);
  ellipse(586, 884, 112, 34, 0.04, SOIL_D);
  ellipse(712, 848, 96, 34, -0.1, SOIL_D);
  const spill: Array<[number, number, number]> = [
    [520, 862, 11], [556, 902, 9], [668, 896, 11], [758, 882, 9],
    [806, 852, 8], [606, 842, 8], [484, 892, 7],
  ];
  for (const [x, y, r] of spill) circle(x, y, r, SOIL_D, 0.95);
  capsule(652, 806, 7, 566, 856, 5, LEAF_D);
  capsule(660, 818, 6, 742, 866, 4, LEAF_D);
  leaf(540, 862, 50, 19, 2.9, LEAF);
  leaf(612, 896, 44, 17, 0.35, LEAF_D);
  leaf(764, 874, 46, 18, 0.5, LEAF);
  leaf(690, 908, 40, 15, -0.2, LEAF);
  // Leaves still poking up out of the mouth, and the flower on top.
  capsule(664, 668, 6, 706, 592, 4, LEAF_D);
  leaf(668, 612, 46, 18, -0.9, LEAF);
  leaf(748, 606, 44, 17, -0.25, LEAF_D);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(714 + Math.cos(a) * 16, 566 + Math.sin(a) * 16, 14, C("#ef7fa5"));
  }
  circle(714, 566, 11, YELLOW);

  // Evidence markers: plain yellow tents, no numbers, no words.
  const marker = (x: number, y: number, s: number): void => {
    poly([[x, y - 58 * s], [x + 44 * s, y], [x - 44 * s, y]], INK);
    poly([[x, y - 52 * s], [x + 38 * s, y - 4 * s], [x - 38 * s, y - 4 * s]], YELLOW);
    poly([[x, y - 52 * s], [x + 38 * s, y - 4 * s], [x + 8 * s, y - 4 * s]], C("#e8b92a"));
  };
  marker(452, 982, 1);
  marker(928, 902, 0.9);

  // Soil paw-prints: the trail leads straight back to the suspect.
  pawPrint(596, 946, 1, 2.5);
  pawPrint(520, 972, 1.05, 2.8);
  pawPrint(372, 958, 1.1, 2.4);

  drawCat();
}

function drawCat(): void {
  // Sitting body, chest puffed out like a statue of innocence.
  ellipse(392, 668, 198, 238, -0.04, INK);
  ellipse(392, 668, 190, 230, -0.04, ORANGE);
  ellipse(238, 806, 96, 104, 0.35, INK);
  ellipse(238, 806, 88, 96, 0.35, ORANGE);
  ellipse(548, 812, 92, 98, -0.35, INK);
  ellipse(548, 812, 84, 90, -0.35, ORANGE_D);
  ellipse(388, 692, 112, 176, -0.03, CREAM);
  // Side stripes.
  capsule(232, 606, 11, 292, 628, 9, STRIPE, 0.9);
  capsule(226, 676, 11, 288, 694, 9, STRIPE, 0.9);
  capsule(552, 612, 11, 496, 634, 9, STRIPE, 0.9);
  capsule(560, 684, 11, 500, 700, 9, STRIPE, 0.9);

  // Tail curled smugly around the front, tip flicking up at the end.
  arc(392, 812, 240, 100, 0.1, Math.PI * 0.96, 33, INK);
  arc(392, 812, 240, 100, 0.1, Math.PI * 0.96, 26, ORANGE);
  arc(392, 812, 240, 100, 0.5, 0.67, 26, STRIPE, 0.85);
  arc(392, 812, 240, 100, 1.12, 1.29, 26, STRIPE, 0.85);
  arc(392, 812, 240, 100, 1.78, 1.95, 26, STRIPE, 0.85);
  capsule(164, 842, 26, 132, 776, 19, INK);
  capsule(164, 842, 19, 132, 776, 13, ORANGE);
  circle(128, 766, 16, CREAM);

  // Left front leg planted straight and formal.
  capsule(322, 700, 40, 316, 866, 36, INK);
  capsule(322, 700, 33, 316, 866, 29, ORANGE);
  ellipse(314, 884, 52, 30, 0, INK);
  ellipse(314, 884, 45, 24, 0, CREAM);
  capsule(296, 868, 3, 296, 892, 3, INK, 0.7);
  capsule(330, 868, 3, 330, 892, 3, INK, 0.7);
  // Soil on the planted paw: Exhibit A.
  circle(292, 876, 9, SOIL_D, 0.85);
  circle(338, 892, 7, SOIL_D, 0.8);

  // Right front leg stretched out, paw resting possessively atop the pot.
  capsule(470, 672, 38, 636, 640, 32, INK);
  capsule(470, 672, 31, 636, 640, 25, ORANGE);
  ellipse(652, 638, 48, 32, 0.25, INK);
  ellipse(652, 638, 41, 25, 0.25, CREAM);
  capsule(632, 618, 3, 640, 642, 3, INK, 0.7);
  capsule(660, 616, 3, 666, 640, 3, INK, 0.7);
  circle(640, 650, 10, SOIL_D, 0.9);
  circle(672, 630, 7, SOIL_D, 0.85);

  // Ears, tall and unbothered.
  poly([[282, 318], [252, 138], [396, 224]], INK);
  poly([[288, 304], [266, 162], [384, 228]], ORANGE);
  poly([[292, 272], [282, 196], [350, 234]], PINK);
  poly([[470, 224], [584, 128], [548, 330]], INK);
  poly([[476, 230], [568, 152], [538, 314]], ORANGE);
  poly([[492, 238], [546, 186], [526, 282]], PINK);

  // Head held high.
  circle(402, 384, 158, INK);
  circle(402, 384, 150, ORANGE);
  ellipse(300, 452, 62, 52, 0.3, ORANGE);
  ellipse(504, 452, 62, 52, -0.3, ORANGE);
  // Forehead stripes.
  capsule(362, 252, 9, 358, 306, 8, STRIPE, 0.95);
  capsule(404, 244, 9, 404, 300, 8, STRIPE, 0.95);
  capsule(446, 252, 9, 450, 306, 8, STRIPE, 0.95);
  capsule(268, 404, 8, 318, 416, 7, STRIPE, 0.9);
  capsule(538, 404, 8, 488, 416, 7, STRIPE, 0.9);

  // Cream muzzle, chin lifted toward the ceiling.
  ellipse(402, 462, 86, 62, 0, CREAM);
  ellipse(402, 516, 52, 34, 0, CREAM);

  // Innocent eyes, gazing up and away from the scene of the crime.
  ellipse(336, 372, 37, 46, -0.08, INK);
  ellipse(336, 372, 31, 40, -0.08, WHITE);
  ellipse(468, 372, 37, 46, 0.08, INK);
  ellipse(468, 372, 31, 40, 0.08, WHITE);
  circle(352, 350, 17, BLACK);
  circle(484, 350, 17, BLACK);
  circle(358, 343, 6, WHITE);
  circle(490, 343, 6, WHITE);
  // Heavy, serene eyelids.
  arc(336, 366, 38, 44, Math.PI * 1.08, Math.PI * 1.92, 7, ORANGE_D);
  arc(468, 366, 38, 44, Math.PI * 1.08, Math.PI * 1.92, 7, ORANGE_D);
  // Raised brows: who, me?
  arc(336, 330, 34, 20, Math.PI * 1.15, Math.PI * 1.85, 6, STRIPE);
  arc(468, 330, 34, 20, Math.PI * 1.15, Math.PI * 1.85, 6, STRIPE);

  // Nose and a tiny, smug, asymmetric mouth.
  poly([[382, 430], [424, 430], [403, 456]], INK);
  poly([[386, 433], [420, 433], [403, 452]], PINK);
  capsule(403, 456, 4, 403, 472, 4, INK);
  arc(384, 466, 22, 16, 0.15, Math.PI * 0.85, 5, INK);
  arc(428, 462, 26, 18, 0.1, Math.PI * 0.8, 5, INK);
  // Blush of pure innocence.
  ellipse(292, 462, 30, 17, 0.2, PINK, 0.55);
  ellipse(514, 462, 30, 17, -0.2, PINK, 0.55);
  // Whiskers, perfectly composed.
  capsule(322, 448, 3, 196, 424, 2, INK, 0.75);
  capsule(320, 470, 3, 198, 478, 2, INK, 0.75);
  capsule(484, 448, 3, 610, 424, 2, INK, 0.75);
  capsule(486, 470, 3, 608, 478, 2, INK, 0.75);

  // A stray leaf landed on the suspect's head. It has not noticed.
  capsule(486, 252, 4, 520, 214, 3, LEAF_D);
  leaf(548, 198, 48, 19, -0.55, LEAF);
  // Soil smudge on one cheek.
  circle(516, 500, 8, SOIL_D, 0.75);
  circle(532, 486, 5, SOIL_D, 0.7);
}

// Minimal PNG encoder (RGBA, filter 0) using only node:zlib.
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, W);
  view.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const png = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

function main(): void {
  drawScene();
  const png = encodePng();
  const dirs = [process.env.MAKEFUN_OUTPUT_DIR, "/output", "output"].filter(
    (dir): dir is string => typeof dir === "string" && dir.length > 0,
  );
  let lastError: unknown = null;
  for (const dir of dirs) {
    try {
      mkdirSync(dir, { recursive: true, mode: 0o755 });
      const file = join(dir, "entry.png");
      writeFileSync(file, png, { mode: 0o644 });
      try {
        chmodSync(file, 0o644);
      } catch {
        // The write already succeeded; permissions are best-effort here.
      }
      return;
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) console.error("could not write entry.png:", String(lastError));
}

try {
  main();
} catch (error) {
  console.error("render failed:", String(error));
}
// Always exit 0: a partial or fallback output beats a crashed run.
process.exit(0);
