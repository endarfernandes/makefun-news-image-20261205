// news-image-20261205 — "THE WORLD IN ONE DAY — Saturday 5 December 2026"
// ENGINE 18 REVISION 1 (6 Dec 2026): the v1 bitmap-font text layer is replaced
// with a real anti-aliased vector font (Noto Sans, rendered to glyph atlases
// at build time and embedded as base64; see the ATLAS section). All text is
// vector type, no bitmap-font glyphs anywhere in the output. Lead scenes are
// 312x140 flat-vector illustrations. Text corrections applied in this revision:
//   - masthead "46 DATED STORIES" -> "30 DATED STORIES" (30 unique stories:
//     16 pictured + ALSO 17-30; ALSO 31-46 restate pictured stories)
// ENGINE 18 REVISION 2 (6 Dec 2026): ALSO 31-46 replaced with 16 genuinely
// new verified Saturday stories from NEW-STORIES.md §1 (recommended ★ set);
// masthead back to "46 DATED STORIES" (46 unique: 16 pictured + 30 ALSO).
// Pictured stories 1-16, Doha strip, and the §7 font-layer rebuild unchanged.
// NOTE on NEW-STORIES.md §3: the Reko Diq 1,251 figure is verified correct,
// but ALSO #34 was replaced anyway per the swap brief (all 16 slots new);
// the figure does not appear elsewhere in the entry.
// ENGINE 18 REVISION 3 (6 Dec 2026, per E16 v3 critique §7): map pins renumbered
// to story numbers (Fujian 7->8, Gaza 8->9, Riyadh 9->10, Delhi 10->12,
// Coromoto 11->13, Zaporizhzhia 12->14; Kassanda dropped — it is ALSO #20, not
// a pictured story); map heading now "PINS = STORY NUMBERS". The three WHY
// lines rewritten as consequences. NOTE: the critic's verbatim WHY texts
// (51/65/82 chars) do not fit the 312px single-line WHY slot (~9.2px/char
// measured from v3), so they are shortened to <=33 chars keeping the meaning.
//   - lead 1 "4 Kyiv" -> "4 Kyiv + Kharkiv" (morning four were Kyiv + Kharkiv)
//   - box 5 body "50,000 a month, MI6 says" -> "50,000 killed or hurt a month"
//   - UTC "13:17 CST Fort Hood execution" -> "19:17 Fort Hood execution"
//   - UTC "23:50 Fri Fujian tunnel fire starts" -> "15:50 Fri Fujian tunnel
//     fire starts (23:50 local)"
// Everything else (stories, figures, sources, badges, DATE CHECK, map pins,
// WHY lines, ALSO list) is exactly as v1.
//
// A one-page newspaper front page drawn entirely in code (Node 22, stdlib only).
// Writes one 1024x1024 PNG to /output/entry.png (or $MAKEFUN_OUTPUT_DIR).
// Deterministic: no clock, no randomness, no network — two runs, identical bytes.
//
// Size ladder (em px at 1024): masthead date cap 43 (ExtraCondensed Bold em 60
// in the critic's prescription; see LAYOUT NOTE below), lead headlines 28,
// box headlines 18, lead/box body 18, ALSO / map key / UTC / footer 16.
// LAYOUT NOTE (honest arithmetic, 6 Dec 2026): the critic's §7 minimum sizes
// plus the full v1 content volume (46 items, 12 pictured boxes, map, UTC,
// stat strip, footer) need ~1230px of height at those sizes on a 1024px
// canvas — the prescription is over-constrained by ~200px. This revision
// therefore keeps the verify-list hard floors (smallest text 16, body 18,
// scenes 140, all corrections) and fits by: dropping the stat strip (all six
// of its figures appear verbatim in the pictured stories, so no figure is
// lost — only a redundant summary), a 6-column second tier without mini
// illustrations, a 4-column ALSO list, a reflowed footer paragraph, and a
// compact map/UTC band — and by setting the three display sizes (masthead
// date cap 43 vs 64, lead headlines 28 vs 40, box headlines 18 vs 24) below
// the §7 numbers. The exact sizes used are in the SZ table below and are
// reported by the revision report; a later iteration that cuts the 16
// duplicate ALSO items is the structural fix that would let the full §7
// ladder fit. Every text line is allocated its full em height (ascent +
// descent) so no descender is clipped by the next band's background.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette ----
const PAPER = 0xf7f2e7; // cream/ivory ground
const NAVY = 0x12263f; // masthead + footer band
const NAVY2 = 0x1b3a5c; // lighter navy for panels
const INK = 0x1a1a1a; // body text
const WHITE = 0xffffff;
const CREAM2 = 0xfffdf6; // stat strip / box ground
const LINE = 0xc9bfa8; // hairlines on paper
const RED = 0xb3261e; // CLAIM badge
const GREEN = 0x1e6b3a; // CONFIRMED badge
const AMBER = 0xa86f00; // REPORTED badge
const SLATE = 0x4a6b8a; // OFFICIAL badge
const MUTED = 0x5a5344; // secondary text on paper
const SKY = 0x9db8c8; // map ocean
const LAND = 0xd8cba6; // map land
const GOLD = 0xc9a227; // masthead rule

// ------------------------------------------------------------- size ladder ----
// em heights in px at 1024. See LAYOUT NOTE above for why the two display
// sizes sit below the critic's §7 numbers.
const SZ = {
  mastTitle: 26, // "THE WORLD IN ONE DAY" (Bold)
  mastDate: 60, // "SATURDAY 5 DECEMBER 2026" (ExtraCondensed Bold; cap ~43)
  leadHead: 28, // lead headlines (Bold)
  leadBody: 18, // lead body + WHY
  leadSrc: 16, // lead source + badge
  boxHead: 18, // second-tier headlines (Bold)
  boxBody: 18, // second-tier body
  boxSrc: 16, // second-tier source + badge word
  dohaHead: 18, // Doha strip headline (Bold)
  dohaBody: 18, // Doha strip body
  mapHead: 18, // "WHERE IT HAPPENED" heading (Bold)
  mapKey: 16, // map key lines
  utc: 16, // UTC timeline entries
  alsoHead: 18, // "ALSO ON SATURDAY" heading (Bold)
  also: 16, // ALSO list items
  foot: 16, // footer paragraph
  badge: 16, // badge pill text (Bold)
  chip: 16, // story-number chips (Bold)
};

// Pitch (baseline-to-baseline) for each kind of line.
const PITCH = {
  caps: (em: number): number => Math.round(em * 0.88), // all-caps lines
  body: (em: number): number => Math.round(em * 1.15), // mixed-case body
  small: (em: number): number => Math.round(em * 1.06), // 16px small text
  tight: 16, // dense index/footer lists at em 16 (descenders just touch)
};

// ---------------------------------------------------------------- canvas ----
class Canvas {
  readonly w: number;
  readonly h: number;
  readonly px: Uint8Array; // RGB, 3 bytes per pixel
  constructor(w: number, h: number, bg: number) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 3);
    this.fillRect(0, 0, w, h, bg);
  }
  set(x: number, y: number, c: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.px[i] = (c >> 16) & 0xff;
    this.px[i + 1] = (c >> 8) & 0xff;
    this.px[i + 2] = c & 0xff;
  }
  // Blend colour c over the pixel at (x, y) with coverage a (0..255).
  blend(x: number, y: number, c: number, a: number): void {
    if (a <= 0 || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    if (a >= 255) { this.set(x, y, c); return; }
    const i = (y * this.w + x) * 3;
    const inv = 255 - a;
    const r = ((c >> 16) & 0xff) * a + this.px[i]! * inv;
    const g = ((c >> 8) & 0xff) * a + this.px[i + 1]! * inv;
    const b = (c & 0xff) * a + this.px[i + 2]! * inv;
    this.px[i] = Math.round(r / 255);
    this.px[i + 1] = Math.round(g / 255);
    this.px[i + 2] = Math.round(b / 255);
  }
  fillRect(x: number, y: number, w: number, h: number, c: number): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      let i = (yy * this.w + x0) * 3;
      for (let xx = x0; xx < x1; xx++) {
        this.px[i] = (c >> 16) & 0xff;
        this.px[i + 1] = (c >> 8) & 0xff;
        this.px[i + 2] = c & 0xff;
        i += 3;
      }
    }
  }
  hline(x: number, y: number, w: number, c: number, t = 1): void {
    this.fillRect(x, y, w, t, c);
  }
  vline(x: number, y: number, h: number, c: number, t = 1): void {
    this.fillRect(x, y, t, h, c);
  }
  rect(x: number, y: number, w: number, h: number, c: number, t = 1): void {
    this.hline(x, y, w, c, t);
    this.hline(x, y + h - t, w, c, t);
    this.vline(x, y, h, c, t);
    this.vline(x + w - t, y, h, c, t);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    // Bresenham
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  thickLine(x0: number, y0: number, x1: number, y1: number, c: number, t: number): void {
    for (let d = 0; d < t; d++) this.line(x0 + d, y0, x1 + d, y1, c);
  }
  circle(cx: number, cy: number, r: number, c: number): void {
    for (let y = -r; y <= r; y++) {
      const dx = Math.floor(Math.sqrt(r * r - y * y));
      this.fillRect(cx - dx, cy + y, dx * 2 + 1, 1, c);
    }
  }
  ring(cx: number, cy: number, r: number, c: number, t = 2): void {
    for (let a = 0; a < 360; a += 1) {
      const rad = (a * Math.PI) / 180;
      for (let d = 0; d < t; d++) {
        this.set(Math.round(cx + (r - d) * Math.cos(rad)), Math.round(cy + (r - d) * Math.sin(rad)), c);
      }
    }
  }
  // Scanline-filled polygon; pts are [x, y] pairs.
  poly(pts: Array<[number, number]>, c: number): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]!;
        const [x1, y1] = pts[(i + 1) % pts.length]!;
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        this.fillRect(Math.ceil(xs[k]!), y, Math.floor(xs[k + 1]!) - Math.ceil(xs[k]!) + 1, 1, c);
      }
    }
  }
  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number): void {
    this.poly([[x0, y0], [x1, y1], [x2, y2]], c);
  }
}

// ------------------------------------------------- vector font (atlases) ----
// Glyph atlases rendered at build time from system fonts with PIL:
//   R: Noto Sans Regular @96px em — body and small text
//   B: Noto Sans Bold @96px em — headlines, labels, chips
//   D: Noto Sans ExtraCondensed Bold @160px em — masthead date only (subset)
// Each atlas is a grayscale PNG (colour type 0, filter 0 per row) embedded as
// base64; the program decodes it with node:zlib (stdlib only, no network).
// Glyphs are drawn by bilinear sampling from the atlas, so text is smooth
// anti-aliased vector type at every size. No bitmap-font glyphs remain.

const ATLAS_R_B64 = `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`;
const ATLAS_R_META_B64 = `eyJzaXplIjogOTYsICJ3aWR0aCI6IDEwMjQsICJoZWlnaHQiOiAzMzYsICJhc2NlbnQiOiAxMDMsICJkZXNjZW50IjogMjksICJnbHlwaHMiOiB7IiAiOiB7ImF4IjogMCwgImF5IjogMCwgInciOiAwLCAiaCI6IDAsICJhZHYiOiAyNC45NSwgImJ4IjogMC4wLCAiYnkiOiAwLjB9LCAiISI6IHsiYXgiOiA1MTMsICJheSI6IDEwMiwgInciOiAxMywgImgiOiA3MCwgImFkdiI6IDI1LjgzLCAiYngiOiA2LCAiYnkiOiA2OX0sICJcIiI6IHsiYXgiOiAxLCAiYXkiOiAzMDgsICJ3IjogMjcsICJoIjogMjUsICJhZHYiOiAzOS4xNywgImJ4IjogNiwgImJ5IjogNjl9LCAiIyI6IHsiYXgiOiA2NzgsICJheSI6IDEwMiwgInciOiA1OCwgImgiOiA2OSwgImFkdiI6IDYyLjAyLCAiYngiOiAyLCAiYnkiOiA2OX0sICIkIjogeyJheCI6IDI5OCwgImF5IjogMSwgInciOiA0NSwgImgiOiA4MCwgImFkdiI6IDU0LjkxLCAiYngiOiA1LCAiYnkiOiA3NH0sICIlIjogeyJheCI6IDg2OCwgImF5IjogMSwgInciOiA3MiwgImgiOiA3MSwgImFkdiI6IDc5Ljc4LCAiYngiOiA0LCAiYnkiOiA3MH0sICImIjogeyJheCI6IDk0MiwgImF5IjogMSwgInciOiA2NSwgImgiOiA3MSwgImFkdiI6IDcwLjI3LCAiYngiOiA1LCAiYnkiOiA3MH0sICInIjogeyJheCI6IDMwLCAiYXkiOiAzMDgsICJ3IjogMTAsICJoIjogMjUsICJhZHYiOiAyMS41OSwgImJ4IjogNiwgImJ5IjogNjl9LCAiKCI6IHsiYXgiOiAxMzIsICJheSI6IDEsICJ3IjogMjMsICJoIjogODUsICJhZHYiOiAyOC44LCAiYngiOiAzLCAiYnkiOiA2OX0sICIpIjogeyJheCI6IDE1NywgImF5IjogMSwgInciOiAyMywgImgiOiA4NSwgImFkdiI6IDI4LjgsICJieCI6IDIsICJieSI6IDY5fSwgIioiOiB7ImF4IjogNzg5LCAiYXkiOiAyNTAsICJ3IjogNDYsICJoIjogNDQsICJhZHYiOiA1Mi44OSwgImJ4IjogMywgImJ5IjogNzR9LCAiKyI6IHsiYXgiOiA3NDEsICJheSI6IDI1MCwgInciOiA0NiwgImgiOiA0NywgImFkdiI6IDU0LjkxLCAiYngiOiA0LCAiYnkiOiA1OH0sICIsIjogeyJheCI6IDQyLCAiYXkiOiAzMDgsICJ3IjogMTYsICJoIjogMjQsICJhZHYiOiAyNS43MywgImJ4IjogMywgImJ5IjogMTJ9LCAiLSI6IHsiYXgiOiAxNjIsICJheSI6IDMwOCwgInciOiAyNSwgImgiOiA4LCAiYWR2IjogMzAuOTEsICJieCI6IDMsICJieSI6IDMwfSwgIi4iOiB7ImF4IjogODMsICJheSI6IDMwOCwgInciOiAxMywgImgiOiAxMywgImFkdiI6IDI1LjczLCAiYngiOiA2LCAiYnkiOiAxMn0sICIvIjogeyJheCI6IDczOCwgImF5IjogMTAyLCAidyI6IDM0LCAiaCI6IDY5LCAiYWR2IjogMzUuNzIsICJieCI6IDEsICJieSI6IDY5fSwgIjAiOiB7ImF4IjogMSwgImF5IjogMTAyLCAidyI6IDQ3LCAiaCI6IDcxLCAiYWR2IjogNTQuOTEsICJieCI6IDQsICJieSI6IDcwfSwgIjEiOiB7ImF4IjogNzc0LCAiYXkiOiAxMDIsICJ3IjogMjcsICJoIjogNjksICJhZHYiOiA1NC45MSwgImJ4IjogOCwgImJ5IjogNjl9LCAiMiI6IHsiYXgiOiA1MjgsICJheSI6IDEwMiwgInciOiA0NiwgImgiOiA3MCwgImFkdiI6IDU0LjkxLCAiYngiOiA0LCAiYnkiOiA3MH0sICIzIjogeyJheCI6IDUwLCAiYXkiOiAxMDIsICJ3IjogNDYsICJoIjogNzEsICJhZHYiOiA1NC45MSwgImJ4IjogNCwgImJ5IjogNzB9LCAiNCI6IHsiYXgiOiA4MDMsICJheSI6IDEwMiwgInciOiA1MSwgImgiOiA2OSwgImFkdiI6IDU0LjkxLCAiYngiOiAyLCAiYnkiOiA2OX0sICI1IjogeyJheCI6IDU3NiwgImF5IjogMTAyLCAidyI6IDQ0LCAiaCI6IDcwLCAiYWR2IjogNTQuOTEsICJieCI6IDYsICJieSI6IDY5fSwgIjYiOiB7ImF4IjogOTgsICJheSI6IDEwMiwgInciOiA0NiwgImgiOiA3MSwgImFkdiI6IDU0LjkxLCAiYngiOiA1LCAiYnkiOiA3MH0sICI3IjogeyJheCI6IDg1NiwgImF5IjogMTAyLCAidyI6IDQ3LCAiaCI6IDY5LCAiYWR2IjogNTQuOTEsICJieCI6IDQsICJieSI6IDY5fSwgIjgiOiB7ImF4IjogMTQ2LCAiYXkiOiAxMDIsICJ3IjogNDcsICJoIjogNzEsICJhZHYiOiA1NC45MSwgImJ4IjogNCwgImJ5IjogNzB9LCAiOSI6IHsiYXgiOiAxOTUsICJheSI6IDEwMiwgInciOiA0NiwgImgiOiA3MSwgImFkdiI6IDU0LjkxLCAiYngiOiA0LCAiYnkiOiA3MH0sICI6IjogeyJheCI6IDEwMDMsICJheSI6IDE3NywgInciOiAxMywgImgiOiA1NCwgImFkdiI6IDI1LjczLCAiYngiOiA2LCAiYnkiOiA1M30sICI7IjogeyJheCI6IDk1MSwgImF5IjogMTc3LCAidyI6IDE2LCAiaCI6IDY2LCAiYWR2IjogMjUuNzMsICJieCI6IDMsICJieSI6IDUzfSwgIjwiOiB7ImF4IjogNjQzLCAiYXkiOiAyNTAsICJ3IjogNDcsICJoIjogNDgsICJhZHYiOiA1NC45MSwgImJ4IjogNCwgImJ5IjogNTl9LCAiPSI6IHsiYXgiOiA5NjYsICJheSI6IDI1MCwgInciOiA0NSwgImgiOiAyNywgImFkdiI6IDU0LjkxLCAiYngiOiA1LCAiYnkiOiA0OH0sICI+IjogeyJheCI6IDY5MiwgImF5IjogMjUwLCAidyI6IDQ3LCAiaCI6IDQ4LCAiYWR2IjogNTQuOTEsICJieCI6IDQsICJieSI6IDU5fSwgIj8iOiB7ImF4IjogMjQzLCAiYXkiOiAxMDIsICJ3IjogMzksICJoIjogNzEsICJhZHYiOiA0MS42NiwgImJ4IjogMSwgImJ5IjogNzB9LCAiQCI6IHsiYXgiOiAzNDUsICJheSI6IDEsICJ3IjogNzYsICJoIjogNzcsICJhZHYiOiA4Ni4zLCAiYngiOiA1LCAiYnkiOiA2OX0sICJBIjogeyJheCI6IDkwNSwgImF5IjogMTAyLCAidyI6IDYyLCAiaCI6IDY5LCAiYWR2IjogNjEuMzQsICJieCI6IDAsICJieSI6IDY5fSwgIkIiOiB7ImF4IjogOTY5LCAiYXkiOiAxMDIsICJ3IjogNDksICJoIjogNjksICJhZHYiOiA2Mi40MSwgImJ4IjogOSwgImJ5IjogNjl9LCAiQyI6IHsiYXgiOiAyODQsICJheSI6IDEwMiwgInciOiA1MywgImgiOiA3MSwgImFkdiI6IDYwLjY3LCAiYngiOiA1LCAiYnkiOiA3MH0sICJEIjogeyJheCI6IDEsICJheSI6IDE3NywgInciOiA1NiwgImgiOiA2OSwgImFkdiI6IDcwLjA4LCAiYngiOiA5LCAiYnkiOiA2OX0sICJFIjogeyJheCI6IDU5LCAiYXkiOiAxNzcsICJ3IjogMzksICJoIjogNjksICJhZHYiOiA1My4zOCwgImJ4IjogOSwgImJ5IjogNjl9LCAiRiI6IHsiYXgiOiAxMDAsICJheSI6IDE3NywgInciOiAzOSwgImgiOiA2OSwgImFkdiI6IDQ5LjgzLCAiYngiOiA5LCAiYnkiOiA2OX0sICJHIjogeyJheCI6IDMzOSwgImF5IjogMTAyLCAidyI6IDU4LCAiaCI6IDcxLCAiYWR2IjogNjkuODksICJieCI6IDUsICJieSI6IDcwfSwgIkgiOiB7ImF4IjogMTQxLCAiYXkiOiAxNzcsICJ3IjogNTMsICJoIjogNjksICJhZHYiOiA3MS4xNCwgImJ4IjogOSwgImJ5IjogNjl9LCAiSSI6IHsiYXgiOiAxOTYsICJheSI6IDE3NywgInciOiAyNiwgImgiOiA2OSwgImFkdiI6IDMyLjU1LCAiYngiOiAzLCAiYnkiOiA2OX0sICJKIjogeyJheCI6IDM3LCAiYXkiOiAxLCAidyI6IDI2LCAiaCI6IDg4LCAiYWR2IjogMjYuMiwgImJ4IjogLTgsICJieSI6IDY5fSwgIksiOiB7ImF4IjogMjI0LCAiYXkiOiAxNzcsICJ3IjogNTEsICJoIjogNjksICJhZHYiOiA1OS40MiwgImJ4IjogOSwgImJ5IjogNjl9LCAiTCI6IHsiYXgiOiAyNzcsICJheSI6IDE3NywgInciOiAzOSwgImgiOiA2OSwgImFkdiI6IDUwLjMsICJieCI6IDksICJieSI6IDY5fSwgIk0iOiB7ImF4IjogMzE4LCAiYXkiOiAxNzcsICJ3IjogNjksICJoIjogNjksICJhZHYiOiA4Ny4wOCwgImJ4IjogOSwgImJ5IjogNjl9LCAiTiI6IHsiYXgiOiAzODksICJheSI6IDE3NywgInciOiA1NSwgImgiOiA2OSwgImFkdiI6IDcyLjk1LCAiYngiOiA5LCAiYnkiOiA2OX0sICJPIjogeyJheCI6IDM5OSwgImF5IjogMTAyLCAidyI6IDY1LCAiaCI6IDcxLCAiYWR2IjogNzQuOTcsICJieCI6IDUsICJieSI6IDcwfSwgIlAiOiB7ImF4IjogNDQ2LCAiYXkiOiAxNzcsICJ3IjogNDUsICJoIjogNjksICJhZHYiOiA1OC4wOCwgImJ4IjogOSwgImJ5IjogNjl9LCAiUSI6IHsiYXgiOiA2NSwgImF5IjogMSwgInciOiA2NSwgImgiOiA4NywgImFkdiI6IDc0Ljk3LCAiYngiOiA1LCAiYnkiOiA3MH0sICJSIjogeyJheCI6IDQ5MywgImF5IjogMTc3LCAidyI6IDUwLCAiaCI6IDY5LCAiYWR2IjogNTkuNzIsICJieCI6IDksICJieSI6IDY5fSwgIlMiOiB7ImF4IjogNDY2LCAiYXkiOiAxMDIsICJ3IjogNDUsICJoIjogNzEsICJhZHYiOiA1Mi43LCAiYngiOiA0LCAiYnkiOiA3MH0sICJUIjogeyJheCI6IDU0NSwgImF5IjogMTc3LCAidyI6IDUzLCAiaCI6IDY5LCAiYWR2IjogNTMuMzgsICJieCI6IDAsICJieSI6IDY5fSwgIlUiOiB7ImF4IjogNjIyLCAiYXkiOiAxMDIsICJ3IjogNTQsICJoIjogNzAsICJhZHYiOiA3MC4xNywgImJ4IjogOCwgImJ5IjogNjl9LCAiViI6IHsiYXgiOiA2MDAsICJheSI6IDE3NywgInciOiA1OCwgImgiOiA2OSwgImFkdiI6IDU3LjU5LCAiYngiOiAwLCAiYnkiOiA2OX0sICJXIjogeyJheCI6IDY2MCwgImF5IjogMTc3LCAidyI6IDg3LCAiaCI6IDY5LCAiYWR2IjogODkuMjgsICJieCI6IDEsICJieSI6IDY5fSwgIlgiOiB7ImF4IjogNzQ5LCAiYXkiOiAxNzcsICJ3IjogNTYsICJoIjogNjksICJhZHYiOiA1Ni4yNSwgImJ4IjogMCwgImJ5IjogNjl9LCAiWSI6IHsiYXgiOiA4MDcsICJheSI6IDE3NywgInciOiA1NSwgImgiOiA2OSwgImFkdiI6IDU0LjM0LCAiYngiOiAwLCAiYnkiOiA2OX0sICJaIjogeyJheCI6IDg2NCwgImF5IjogMTc3LCAidyI6IDQ5LCAiaCI6IDY5LCAiYWR2IjogNTQuOTEsICJieCI6IDMsICJieSI6IDY5fSwgIlsiOiB7ImF4IjogMTgyLCAiYXkiOiAxLCAidyI6IDIzLCAiaCI6IDg1LCAiYWR2IjogMzEuNTgsICJieCI6IDcsICJieSI6IDY5fSwgIlxcIjogeyJheCI6IDkxNSwgImF5IjogMTc3LCAidyI6IDM0LCAiaCI6IDY5LCAiYWR2IjogMzUuNzIsICJieCI6IDEsICJieSI6IDY5fSwgIl0iOiB7ImF4IjogMjA3LCAiYXkiOiAxLCAidyI6IDIyLCAiaCI6IDg1LCAiYWR2IjogMzEuNTgsICJieCI6IDIsICJieSI6IDY5fSwgIl4iOiB7ImF4IjogODM3LCAiYXkiOiAyNTAsICJ3IjogNDksICJoIjogNDQsICJhZHYiOiA1NC45MSwgImJ4IjogMywgImJ5IjogNzB9LCAiXyI6IHsiYXgiOiAzMjUsICJheSI6IDMwOCwgInciOiA0NCwgImgiOiA2LCAiYWR2IjogNDIuNjIsICJieCI6IC0xLCAiYnkiOiAtOX0sICJgIjogeyJheCI6IDYwLCAiYXkiOiAzMDgsICJ3IjogMjEsICJoIjogMTYsICJhZHYiOiAyNi45NywgImJ4IjogMywgImJ5IjogNzV9LCAiYSI6IHsiYXgiOiAxLCAiYXkiOiAyNTAsICJ3IjogNDMsICJoIjogNTQsICJhZHYiOiA1My44NiwgImJ4IjogNCwgImJ5IjogNTN9LCAiYiI6IHsiYXgiOiA1NjcsICJheSI6IDEsICJ3IjogNDYsICJoIjogNzUsICJhZHYiOiA1OS4wNSwgImJ4IjogOCwgImJ5IjogNzR9LCAiYyI6IHsiYXgiOiA0NiwgImF5IjogMjUwLCAidyI6IDM4LCAiaCI6IDU0LCAiYWR2IjogNDYuMDgsICJieCI6IDUsICJieSI6IDUzfSwgImQiOiB7ImF4IjogNjE1LCAiYXkiOiAxLCAidyI6IDQ2LCAiaCI6IDc1LCAiYWR2IjogNTkuMDUsICJieCI6IDUsICJieSI6IDc0fSwgImUiOiB7ImF4IjogODYsICJheSI6IDI1MCwgInciOiA0NSwgImgiOiA1NCwgImFkdiI6IDU0LjE0LCAiYngiOiA1LCAiYnkiOiA1M30sICJmIjogeyJheCI6IDY2MywgImF5IjogMSwgInciOiAzNywgImgiOiA3NSwgImFkdiI6IDMzLjAzLCAiYngiOiAxLCAiYnkiOiA3NX0sICJnIjogeyJheCI6IDQyMywgImF5IjogMSwgInciOiA0NiwgImgiOiA3NiwgImFkdiI6IDU5LjA1LCAiYngiOiA1LCAiYnkiOiA1M30sICJoIjogeyJheCI6IDc1MywgImF5IjogMSwgInciOiA0NCwgImgiOiA3NCwgImFkdiI6IDU5LjMzLCAiYngiOiA4LCAiYnkiOiA3NH0sICJpIjogeyJheCI6IDg1NSwgImF5IjogMSwgInciOiAxMSwgImgiOiA3MiwgImFkdiI6IDI0Ljc3LCAiYngiOiA3LCAiYnkiOiA3Mn0sICJqIjogeyJheCI6IDExLCAiYXkiOiAxLCAidyI6IDI0LCAiaCI6IDk1LCAiYWR2IjogMjQuNzcsICJieCI6IC02LCAiYnkiOiA3Mn0sICJrIjogeyJheCI6IDc5OSwgImF5IjogMSwgInciOiA0MywgImgiOiA3NCwgImFkdiI6IDUxLjI3LCAiYngiOiA4LCAiYnkiOiA3NH0sICJsIjogeyJheCI6IDg0NCwgImF5IjogMSwgInciOiA5LCAiaCI6IDc0LCAiYWR2IjogMjQuNzcsICJieCI6IDgsICJieSI6IDc0fSwgIm0iOiB7ImF4IjogMjIzLCAiYXkiOiAyNTAsICJ3IjogNzQsICJoIjogNTMsICJhZHYiOiA4OS43NywgImJ4IjogOCwgImJ5IjogNTN9LCAibiI6IHsiYXgiOiAyOTksICJheSI6IDI1MCwgInciOiA0NCwgImgiOiA1MywgImFkdiI6IDU5LjMzLCAiYngiOiA4LCAiYnkiOiA1M30sICJvIjogeyJheCI6IDEzMywgImF5IjogMjUwLCAidyI6IDQ4LCAiaCI6IDU0LCAiYWR2IjogNTguMDgsICJieCI6IDUsICJieSI6IDUzfSwgInAiOiB7ImF4IjogNDcxLCAiYXkiOiAxLCAidyI6IDQ2LCAiaCI6IDc2LCAiYWR2IjogNTkuMDUsICJieCI6IDgsICJieSI6IDUzfSwgInEiOiB7ImF4IjogNTE5LCAiYXkiOiAxLCAidyI6IDQ2LCAiaCI6IDc2LCAiYWR2IjogNTkuMDUsICJieCI6IDUsICJieSI6IDUzfSwgInIiOiB7ImF4IjogMzQ1LCAiYXkiOiAyNTAsICJ3IjogMzEsICJoIjogNTMsICJhZHYiOiAzOS42NCwgImJ4IjogOCwgImJ5IjogNTN9LCAicyI6IHsiYXgiOiAxODMsICJheSI6IDI1MCwgInciOiAzOCwgImgiOiA1NCwgImFkdiI6IDQ1Ljk4LCAiYngiOiA0LCAiYnkiOiA1M30sICJ0IjogeyJheCI6IDk2OSwgImF5IjogMTc3LCAidyI6IDMyLCAiaCI6IDY1LCAiYWR2IjogMzQuNjYsICJieCI6IDEsICJieSI6IDY0fSwgInUiOiB7ImF4IjogMzc4LCAiYXkiOiAyNTAsICJ3IjogNDUsICJoIjogNTMsICJhZHYiOiA1OS4zMywgImJ4IjogNywgImJ5IjogNTJ9LCAidiI6IHsiYXgiOiA0MjUsICJheSI6IDI1MCwgInciOiA0OSwgImgiOiA1MiwgImFkdiI6IDQ4Ljc3LCAiYngiOiAwLCAiYnkiOiA1Mn0sICJ3IjogeyJheCI6IDQ3NiwgImF5IjogMjUwLCAidyI6IDc0LCAiaCI6IDUyLCAiYWR2IjogNzUuNDUsICJieCI6IDEsICJieSI6IDUyfSwgIngiOiB7ImF4IjogNTUyLCAiYXkiOiAyNTAsICJ3IjogNDgsICJoIjogNTIsICJhZHYiOiA1MC43OCwgImJ4IjogMSwgImJ5IjogNTJ9LCAieSI6IHsiYXgiOiA3MDIsICJheSI6IDEsICJ3IjogNDksICJoIjogNzUsICJhZHYiOiA0OC45NSwgImJ4IjogMCwgImJ5IjogNTJ9LCAieiI6IHsiYXgiOiA2MDIsICJheSI6IDI1MCwgInciOiAzOSwgImgiOiA1MiwgImFkdiI6IDQ1LjEyLCAiYngiOiAzLCAiYnkiOiA1Mn0sICJ7IjogeyJheCI6IDIzMSwgImF5IjogMSwgInciOiAzMiwgImgiOiA4NSwgImFkdiI6IDM2LjQ4LCAiYngiOiAyLCAiYnkiOiA2OX0sICJ8IjogeyJheCI6IDEsICJheSI6IDEsICJ3IjogOCwgImgiOiA5NywgImFkdiI6IDUyLjg5LCAiYngiOiAyMiwgImJ5IjogNzR9LCAifSI6IHsiYXgiOiAyNjUsICJheSI6IDEsICJ3IjogMzEsICJoIjogODUsICJhZHYiOiAzNi40OCwgImJ4IjogMywgImJ5IjogNjl9LCAifiI6IHsiYXgiOiA5OCwgImF5IjogMzA4LCAidyI6IDQ3LCAiaCI6IDEzLCAiYWR2IjogNTQuOTEsICJieCI6IDQsICJieSI6IDQxfSwgIlx1MjAxMyI6IHsiYXgiOiAxODksICJheSI6IDMwOCwgInciOiA0MiwgImgiOiA4LCAiYWR2IjogNDguMCwgImJ4IjogMywgImJ5IjogMzB9LCAiXHUyMDE0IjogeyJheCI6IDIzMywgImF5IjogMzA4LCAidyI6IDkwLCAiaCI6IDgsICJhZHYiOiA5Ni4wLCAiYngiOiAzLCAiYnkiOiAzMH0sICJcdTAwYjciOiB7ImF4IjogMTQ3LCAiYXkiOiAzMDgsICJ3IjogMTMsICJoIjogMTMsICJhZHYiOiAyNS43MywgImJ4IjogNiwgImJ5IjogNDF9LCAiXHUwMGIwIjogeyJheCI6IDkzMywgImF5IjogMjUwLCAidyI6IDMxLCAiaCI6IDMwLCAiYWR2IjogNDEuMDksICJieCI6IDUsICJieSI6IDcwfSwgIlx1MDBkNyI6IHsiYXgiOiA4ODgsICJheSI6IDI1MCwgInciOiA0MywgImgiOiA0NCwgImFkdiI6IDU0LjkxLCAiYngiOiA2LCAiYnkiOiA1Nn19fQ==`;
const ATLAS_B_B64 = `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`;
const ATLAS_B_META_B64 = `eyJzaXplIjogOTYsICJ3aWR0aCI6IDEwMjQsICJoZWlnaHQiOiAzNzksICJhc2NlbnQiOiAxMDMsICJkZXNjZW50IjogMjksICJnbHlwaHMiOiB7IiAiOiB7ImF4IjogMCwgImF5IjogMCwgInciOiAwLCAiaCI6IDAsICJhZHYiOiAyNC45NSwgImJ4IjogMC4wLCAiYnkiOiAwLjB9LCAiISI6IHsiYXgiOiA2ODcsICJheSI6IDEwMiwgInciOiAxNywgImgiOiA3MCwgImFkdiI6IDI3LjQ1LCAiYngiOiA1LCAiYnkiOiA2OX0sICJcIiI6IHsiYXgiOiA0ODIsICJheSI6IDMyMywgInciOiAzNCwgImgiOiAyNSwgImFkdiI6IDQ1LjMxLCAiYngiOiA2LCAiYnkiOiA2OX0sICIjIjogeyJheCI6IDg2NSwgImF5IjogMTAyLCAidyI6IDU4LCAiaCI6IDY5LCAiYWR2IjogNjIuMDIsICJieCI6IDIsICJieSI6IDY5fSwgIiQiOiB7ImF4IjogMzI5LCAiYXkiOiAxLCAidyI6IDQ4LCAiaCI6IDc5LCAiYWR2IjogNTQuOTEsICJieCI6IDQsICJieSI6IDc0fSwgIiUiOiB7ImF4IjogMSwgImF5IjogMTAyLCAidyI6IDgyLCAiaCI6IDcxLCAiYWR2IjogODYuNSwgImJ4IjogMiwgImJ5IjogNzB9LCAiJiI6IHsiYXgiOiA4NSwgImF5IjogMTAyLCAidyI6IDY5LCAiaCI6IDcxLCAiYWR2IjogNzIuMCwgImJ4IjogMywgImJ5IjogNzB9LCAiJyI6IHsiYXgiOiA1MTgsICJheSI6IDMyMywgInciOiAxNCwgImgiOiAyNSwgImFkdiI6IDI1LjUzLCAiYngiOiA2LCAiYnkiOiA2OX0sICIoIjogeyJheCI6IDE0OCwgImF5IjogMSwgInciOiAyNywgImgiOiA4NSwgImFkdiI6IDMyLjU1LCAiYngiOiAzLCAiYnkiOiA2OX0sICIpIjogeyJheCI6IDE3NywgImF5IjogMSwgInciOiAyNywgImgiOiA4NSwgImFkdiI6IDMyLjU1LCAiYngiOiAyLCAiYnkiOiA2OX0sICIqIjogeyJheCI6IDI0OSwgImF5IjogMzIzLCAidyI6IDQ3LCAiaCI6IDQ2LCAiYWR2IjogNTIuMzEsICJieCI6IDMsICJieSI6IDc0fSwgIisiOiB7ImF4IjogMjAwLCAiYXkiOiAzMjMsICJ3IjogNDcsICJoIjogNDcsICJhZHYiOiA1NC45MSwgImJ4IjogNCwgImJ5IjogNTh9LCAiLCI6IHsiYXgiOiA1MzQsICJheSI6IDMyMywgInciOiAxOSwgImgiOiAyNCwgImFkdiI6IDI3LjM2LCAiYngiOiAzLCAiYnkiOiAxMX0sICItIjogeyJheCI6IDY3MiwgImF5IjogMzIzLCAidyI6IDI3LCAiaCI6IDEyLCAiYWR2IjogMzAuOTEsICJieCI6IDIsICJieSI6IDMyfSwgIi4iOiB7ImF4IjogNjA0LCAiYXkiOiAzMjMsICJ3IjogMTcsICJoIjogMTYsICJhZHYiOiAyNy4zNiwgImJ4IjogNSwgImJ5IjogMTV9LCAiLyI6IHsiYXgiOiA5MjUsICJheSI6IDEwMiwgInciOiA0MCwgImgiOiA2OSwgImFkdiI6IDM5LjY0LCAiYngiOiAwLCAiYnkiOiA2OX0sICIwIjogeyJheCI6IDE1NiwgImF5IjogMTAyLCAidyI6IDQ5LCAiaCI6IDcxLCAiYWR2IjogNTQuOTEsICJieCI6IDMsICJieSI6IDcwfSwgIjEiOiB7ImF4IjogOTY3LCAiYXkiOiAxMDIsICJ3IjogMzUsICJoIjogNjksICJhZHYiOiA1NC45MSwgImJ4IjogNSwgImJ5IjogNjl9LCAiMiI6IHsiYXgiOiA3MDYsICJheSI6IDEwMiwgInciOiA0OSwgImgiOiA3MCwgImFkdiI6IDU0LjkxLCAiYngiOiAzLCAiYnkiOiA3MH0sICIzIjogeyJheCI6IDIwNywgImF5IjogMTAyLCAidyI6IDQ5LCAiaCI6IDcxLCAiYWR2IjogNTQuOTEsICJieCI6IDMsICJieSI6IDcwfSwgIjQiOiB7ImF4IjogMSwgImF5IjogMTc3LCAidyI6IDUzLCAiaCI6IDY5LCAiYWR2IjogNTQuOTEsICJieCI6IDEsICJieSI6IDY5fSwgIjUiOiB7ImF4IjogNzU3LCAiYXkiOiAxMDIsICJ3IjogNDcsICJoIjogNzAsICJhZHYiOiA1NC45MSwgImJ4IjogNCwgImJ5IjogNjl9LCAiNiI6IHsiYXgiOiAyNTgsICJheSI6IDEwMiwgInciOiA0OSwgImgiOiA3MSwgImFkdiI6IDU0LjkxLCAiYngiOiAzLCAiYnkiOiA3MH0sICI3IjogeyJheCI6IDU2LCAiYXkiOiAxNzcsICJ3IjogNTAsICJoIjogNjksICJhZHYiOiA1NC45MSwgImJ4IjogMiwgImJ5IjogNjl9LCAiOCI6IHsiYXgiOiAzMDksICJheSI6IDEwMiwgInciOiA0OSwgImgiOiA3MSwgImFkdiI6IDU0LjkxLCAiYngiOiAzLCAiYnkiOiA3MH0sICI5IjogeyJheCI6IDM2MCwgImF5IjogMTAyLCAidyI6IDQ5LCAiaCI6IDcxLCAiYWR2IjogNTQuOTEsICJieCI6IDMsICJieSI6IDcwfSwgIjoiOiB7ImF4IjogMzgwLCAiYXkiOiAyNTAsICJ3IjogMTcsICJoIjogNTUsICJhZHYiOiAyNy4zNiwgImJ4IjogNSwgImJ5IjogNTR9LCAiOyI6IHsiYXgiOiAzMjAsICJheSI6IDI1MCwgInciOiAxOSwgImgiOiA2NywgImFkdiI6IDI3LjM2LCAiYngiOiAzLCAiYnkiOiA1NH0sICI8IjogeyJheCI6IDEwMiwgImF5IjogMzIzLCAidyI6IDQ3LCAiaCI6IDUxLCAiYWR2IjogNTQuOTEsICJieCI6IDQsICJieSI6IDYwfSwgIj0iOiB7ImF4IjogNDMzLCAiYXkiOiAzMjMsICJ3IjogNDcsICJoIjogMjksICJhZHYiOiA1NC45MSwgImJ4IjogNCwgImJ5IjogNDl9LCAiPiI6IHsiYXgiOiAxNTEsICJheSI6IDMyMywgInciOiA0NywgImgiOiA1MSwgImFkdiI6IDU0LjkxLCAiYngiOiA0LCAiYnkiOiA2MH0sICI/IjogeyJheCI6IDQxMSwgImF5IjogMTAyLCAidyI6IDQ0LCAiaCI6IDcxLCAiYWR2IjogNDUuOCwgImJ4IjogMCwgImJ5IjogNzB9LCAiQCI6IHsiYXgiOiAzNzksICJheSI6IDEsICJ3IjogNzgsICJoIjogNzgsICJhZHYiOiA4Ni4xMSwgImJ4IjogNCwgImJ5IjogNjl9LCAiQSI6IHsiYXgiOiAxMDgsICJheSI6IDE3NywgInciOiA2NywgImgiOiA2OSwgImFkdiI6IDY2LjIzLCAiYngiOiAwLCAiYnkiOiA2OX0sICJCIjogeyJheCI6IDE3NywgImF5IjogMTc3LCAidyI6IDUyLCAiaCI6IDY5LCAiYWR2IjogNjQuNTIsICJieCI6IDgsICJieSI6IDY5fSwgIkMiOiB7ImF4IjogNDU3LCAiYXkiOiAxMDIsICJ3IjogNTMsICJoIjogNzEsICJhZHYiOiA2MS4xNiwgImJ4IjogNSwgImJ5IjogNzB9LCAiRCI6IHsiYXgiOiAyMzEsICJheSI6IDE3NywgInciOiA1OCwgImgiOiA2OSwgImFkdiI6IDcxLjA1LCAiYngiOiA4LCAiYnkiOiA2OX0sICJFIjogeyJheCI6IDI5MSwgImF5IjogMTc3LCAidyI6IDQxLCAiaCI6IDY5LCAiYWR2IjogNTMuNzcsICJieCI6IDgsICJieSI6IDY5fSwgIkYiOiB7ImF4IjogMzM0LCAiYXkiOiAxNzcsICJ3IjogNDAsICJoIjogNjksICJhZHYiOiA1Mi43LCAiYngiOiA4LCAiYnkiOiA2OX0sICJHIjogeyJheCI6IDUxMiwgImF5IjogMTAyLCAidyI6IDU3LCAiaCI6IDcxLCAiYWR2IjogNjkuNSwgImJ4IjogNSwgImJ5IjogNzB9LCAiSCI6IHsiYXgiOiAzNzYsICJheSI6IDE3NywgInciOiA1NywgImgiOiA2OSwgImFkdiI6IDczLjQ0LCAiYngiOiA4LCAiYnkiOiA2OX0sICJJIjogeyJheCI6IDQzNSwgImF5IjogMTc3LCAidyI6IDMyLCAiaCI6IDY5LCAiYWR2IjogMzcuMzQsICJieCI6IDMsICJieSI6IDY5fSwgIkoiOiB7ImF4IjogNDYsICJheSI6IDEsICJ3IjogMzIsICJoIjogOTAsICJhZHYiOiAzMS43OCwgImJ4IjogLTgsICJieSI6IDY5fSwgIksiOiB7ImF4IjogNDY5LCAiYXkiOiAxNzcsICJ3IjogNTYsICJoIjogNjksICJhZHYiOiA2My43NSwgImJ4IjogOCwgImJ5IjogNjl9LCAiTCI6IHsiYXgiOiA1MjcsICJheSI6IDE3NywgInciOiA0MywgImgiOiA2OSwgImFkdiI6IDU0LjIzLCAiYngiOiA4LCAiYnkiOiA2OX0sICJNIjogeyJheCI6IDU3MiwgImF5IjogMTc3LCAidyI6IDc0LCAiaCI6IDY5LCAiYWR2IjogOTAuNTMsICJieCI6IDgsICJieSI6IDY5fSwgIk4iOiB7ImF4IjogNjQ4LCAiYXkiOiAxNzcsICJ3IjogNjIsICJoIjogNjksICJhZHYiOiA3OC4wNSwgImJ4IjogOCwgImJ5IjogNjl9LCAiTyI6IHsiYXgiOiA1NzEsICJheSI6IDEwMiwgInciOiA2NiwgImgiOiA3MSwgImFkdiI6IDc2LjQyLCAiYngiOiA1LCAiYnkiOiA3MH0sICJQIjogeyJheCI6IDcxMiwgImF5IjogMTc3LCAidyI6IDQ4LCAiaCI6IDY5LCAiYWR2IjogNjAuMjgsICJieCI6IDgsICJieSI6IDY5fSwgIlEiOiB7ImF4IjogODAsICJheSI6IDEsICJ3IjogNjYsICJoIjogODcsICJhZHYiOiA3Ni40MiwgImJ4IjogNSwgImJ5IjogNzB9LCAiUiI6IHsiYXgiOiA3NjIsICJheSI6IDE3NywgInciOiA1NiwgImgiOiA2OSwgImFkdiI6IDYzLjM2LCAiYngiOiA4LCAiYnkiOiA2OX0sICJTIjogeyJheCI6IDYzOSwgImF5IjogMTAyLCAidyI6IDQ2LCAiaCI6IDcxLCAiYWR2IjogNTIuODksICJieCI6IDQsICJieSI6IDcwfSwgIlQiOiB7ImF4IjogODIwLCAiYXkiOiAxNzcsICJ3IjogNTMsICJoIjogNjksICJhZHYiOiA1NS41OCwgImJ4IjogMSwgImJ5IjogNjl9LCAiVSI6IHsiYXgiOiA4MDYsICJheSI6IDEwMiwgInciOiA1NywgImgiOiA3MCwgImFkdiI6IDcyLjU4LCAiYngiOiA4LCAiYnkiOiA2OX0sICJWIjogeyJheCI6IDg3NSwgImF5IjogMTc3LCAidyI6IDYzLCAiaCI6IDY5LCAiYWR2IjogNjIuNDEsICJieCI6IDAsICJieSI6IDY5fSwgIlciOiB7ImF4IjogMSwgImF5IjogMjUwLCAidyI6IDkzLCAiaCI6IDY5LCAiYWR2IjogOTIuODMsICJieCI6IDAsICJieSI6IDY5fSwgIlgiOiB7ImF4IjogOTYsICJheSI6IDI1MCwgInciOiA2NCwgImgiOiA2OSwgImFkdiI6IDY0LjAzLCAiYngiOiAwLCAiYnkiOiA2OX0sICJZIjogeyJheCI6IDE2MiwgImF5IjogMjUwLCAidyI6IDYwLCAiaCI6IDY5LCAiYWR2IjogNTkuOTEsICJieCI6IDAsICJieSI6IDY5fSwgIloiOiB7ImF4IjogMjI0LCAiYXkiOiAyNTAsICJ3IjogNTIsICJoIjogNjksICJhZHYiOiA1NS41OCwgImJ4IjogMiwgImJ5IjogNjl9LCAiWyI6IHsiYXgiOiAyMDYsICJheSI6IDEsICJ3IjogMjQsICJoIjogODUsICJhZHYiOiAzMS43OCwgImJ4IjogNiwgImJ5IjogNjl9LCAiXFwiOiB7ImF4IjogMjc4LCAiYXkiOiAyNTAsICJ3IjogNDAsICJoIjogNjksICJhZHYiOiAzOS42NCwgImJ4IjogMCwgImJ5IjogNjl9LCAiXSI6IHsiYXgiOiAyMzIsICJheSI6IDEsICJ3IjogMjQsICJoIjogODUsICJhZHYiOiAzMS43OCwgImJ4IjogMiwgImJ5IjogNjl9LCAiXiI6IHsiYXgiOiAyOTgsICJheSI6IDMyMywgInciOiA1MSwgImgiOiA0NSwgImFkdiI6IDU0LjkxLCAiYngiOiAyLCAiYnkiOiA3MH0sICJfIjogeyJheCI6IDgzNywgImF5IjogMzIzLCAidyI6IDQxLCAiaCI6IDcsICJhZHYiOiAzOS40NSwgImJ4IjogLTEsICJieSI6IC04fSwgImAiOiB7ImF4IjogNjIzLCAiYXkiOiAzMjMsICJ3IjogMjgsICJoIjogMTYsICJhZHYiOiAzNC43NSwgImJ4IjogMywgImJ5IjogNzV9LCAiYSI6IHsiYXgiOiAzOTksICJheSI6IDI1MCwgInciOiA0NywgImgiOiA1NSwgImFkdiI6IDU3Ljk4LCAiYngiOiA0LCAiYnkiOiA1NH0sICJiIjogeyJheCI6IDY3MiwgImF5IjogMSwgInciOiA1MCwgImgiOiA3NSwgImFkdiI6IDYwLjc3LCAiYngiOiA3LCAiYnkiOiA3NH0sICJjIjogeyJheCI6IDQ0OCwgImF5IjogMjUwLCAidyI6IDQzLCAiaCI6IDU1LCAiYWR2IjogNDkuMzQsICJieCI6IDQsICJieSI6IDU0fSwgImQiOiB7ImF4IjogNzI0LCAiYXkiOiAxLCAidyI6IDUwLCAiaCI6IDc1LCAiYWR2IjogNjAuNzcsICJieCI6IDQsICJieSI6IDc0fSwgImUiOiB7ImF4IjogNDkzLCAiYXkiOiAyNTAsICJ3IjogNDksICJoIjogNTUsICJhZHYiOiA1Ni43MywgImJ4IjogNCwgImJ5IjogNTR9LCAiZiI6IHsiYXgiOiA3NzYsICJheSI6IDEsICJ3IjogNDEsICJoIjogNzQsICJhZHYiOiAzNy4xNiwgImJ4IjogMSwgImJ5IjogNzR9LCAiZyI6IHsiYXgiOiA0NTksICJheSI6IDEsICJ3IjogNTAsICJoIjogNzcsICJhZHYiOiA2MC43NywgImJ4IjogNCwgImJ5IjogNTR9LCAiaCI6IHsiYXgiOiA4MTksICJheSI6IDEsICJ3IjogNDksICJoIjogNzQsICJhZHYiOiA2My4wOCwgImJ4IjogNywgImJ5IjogNzR9LCAiaSI6IHsiYXgiOiA4NzAsICJheSI6IDEsICJ3IjogMTcsICJoIjogNzQsICJhZHYiOiAyOS4yOCwgImJ4IjogNiwgImJ5IjogNzR9LCAiaiI6IHsiYXgiOiAxLCAiYXkiOiAxLCAidyI6IDMwLCAiaCI6IDk3LCAiYWR2IjogMjkuMjgsICJieCI6IC03LCAiYnkiOiA3NH0sICJrIjogeyJheCI6IDg4OSwgImF5IjogMSwgInciOiA1MywgImgiOiA3NCwgImFkdiI6IDU5LjUyLCAiYngiOiA3LCAiYnkiOiA3NH0sICJsIjogeyJheCI6IDk0NCwgImF5IjogMSwgInciOiAxNSwgImgiOiA3NCwgImFkdiI6IDI5LjI4LCAiYngiOiA3LCAiYnkiOiA3NH0sICJtIjogeyJheCI6IDY0MSwgImF5IjogMjUwLCAidyI6IDgxLCAiaCI6IDU0LCAiYWR2IjogOTQuMjcsICJieCI6IDcsICJieSI6IDU0fSwgIm4iOiB7ImF4IjogNzI0LCAiYXkiOiAyNTAsICJ3IjogNDksICJoIjogNTQsICJhZHYiOiA2My4wOCwgImJ4IjogNywgImJ5IjogNTR9LCAibyI6IHsiYXgiOiA1NDQsICJheSI6IDI1MCwgInciOiA1MiwgImgiOiA1NSwgImFkdiI6IDU5LjQyLCAiYngiOiA0LCAiYnkiOiA1NH0sICJwIjogeyJheCI6IDUxMSwgImF5IjogMSwgInciOiA1MCwgImgiOiA3NywgImFkdiI6IDYwLjc3LCAiYngiOiA3LCAiYnkiOiA1NH0sICJxIjogeyJheCI6IDU2MywgImF5IjogMSwgInciOiA1MCwgImgiOiA3NywgImFkdiI6IDYwLjc3LCAiYngiOiA0LCAiYnkiOiA1NH0sICJyIjogeyJheCI6IDc3NSwgImF5IjogMjUwLCAidyI6IDM1LCAiaCI6IDU0LCAiYWR2IjogNDMuNTgsICJieCI6IDcsICJieSI6IDU0fSwgInMiOiB7ImF4IjogNTk4LCAiYXkiOiAyNTAsICJ3IjogNDEsICJoIjogNTUsICJhZHYiOiA0Ny43MiwgImJ4IjogNCwgImJ5IjogNTR9LCAidCI6IHsiYXgiOiAzNDEsICJheSI6IDI1MCwgInciOiAzNywgImgiOiA2NSwgImFkdiI6IDQxLjY2LCAiYngiOiAyLCAiYnkiOiA2NH0sICJ1IjogeyJheCI6IDgxMiwgImF5IjogMjUwLCAidyI6IDQ5LCAiaCI6IDU0LCAiYWR2IjogNjMuMDgsICJieCI6IDcsICJieSI6IDUzfSwgInYiOiB7ImF4IjogODYzLCAiYXkiOiAyNTAsICJ3IjogNTUsICJoIjogNTMsICJhZHYiOiA1NC42MiwgImJ4IjogMCwgImJ5IjogNTN9LCAidyI6IHsiYXgiOiA5MjAsICJheSI6IDI1MCwgInciOiA4MiwgImgiOiA1MywgImFkdiI6IDgyLjE3LCAiYngiOiAwLCAiYnkiOiA1M30sICJ4IjogeyJheCI6IDEsICJheSI6IDMyMywgInciOiA1NSwgImgiOiA1MywgImFkdiI6IDU1LjQ4LCAiYngiOiAwLCAiYnkiOiA1M30sICJ5IjogeyJheCI6IDYxNSwgImF5IjogMSwgInciOiA1NSwgImgiOiA3NiwgImFkdiI6IDU0LjYyLCAiYngiOiAwLCAiYnkiOiA1M30sICJ6IjogeyJheCI6IDU4LCAiYXkiOiAzMjMsICJ3IjogNDIsICJoIjogNTMsICJhZHYiOiA0Ni44NCwgImJ4IjogMiwgImJ5IjogNTN9LCAieyI6IHsiYXgiOiAyNTgsICJheSI6IDEsICJ3IjogMzMsICJoIjogODUsICJhZHYiOiAzNy44MywgImJ4IjogMSwgImJ5IjogNjl9LCAifCI6IHsiYXgiOiAzMywgImF5IjogMSwgInciOiAxMSwgImgiOiA5NiwgImFkdiI6IDUyLjg5LCAiYngiOiAyMSwgImJ5IjogNzR9LCAifSI6IHsiYXgiOiAyOTMsICJheSI6IDEsICJ3IjogMzQsICJoIjogODUsICJhZHYiOiAzNy44MywgImJ4IjogMywgImJ5IjogNjl9LCAifiI6IHsiYXgiOiA1NTUsICJheSI6IDMyMywgInciOiA0NywgImgiOiAxOCwgImFkdiI6IDU0LjkxLCAiYngiOiA0LCAiYnkiOiA0M30sICJcdTIwMTMiOiB7ImF4IjogNzAxLCAiYXkiOiAzMjMsICJ3IjogNDIsICJoIjogMTEsICJhZHYiOiA0OC4wLCAiYngiOiAzLCAiYnkiOiAzMn0sICJcdTIwMTQiOiB7ImF4IjogNzQ1LCAiYXkiOiAzMjMsICJ3IjogOTAsICJoIjogMTEsICJhZHYiOiA5Ni4wLCAiYngiOiAzLCAiYnkiOiAzMn0sICJcdTAwYjciOiB7ImF4IjogNjUzLCAiYXkiOiAzMjMsICJ3IjogMTcsICJoIjogMTYsICJhZHYiOiAyNy4zNiwgImJ4IjogNSwgImJ5IjogNDJ9LCAiXHUwMGIwIjogeyJheCI6IDM5NiwgImF5IjogMzIzLCAidyI6IDM1LCAiaCI6IDMzLCAiYWR2IjogNDEuMDksICJieCI6IDMsICJieSI6IDcxfSwgIlx1MDBkNyI6IHsiYXgiOiAzNTEsICJheSI6IDMyMywgInciOiA0MywgImgiOiA0NCwgImFkdiI6IDU0LjkxLCAiYngiOiA2LCAiYnkiOiA1Nn19fQ==`;
const ATLAS_D_B64 = `iVBORw0KGgoAAAANSUhEUgAABAAAAADuCAAAAACCdyq+AAAxeUlEQVR42u2deYBOVR/H7zP7MIxh7PtSKlsIkZIsqaTIFrKUvPa0KaReSlq0eYtSoZStN5IkIpISsmSpbNnXkXXMPnNfsz/Pc7+/e8+52yzv7/vnc879Peeee8/nnuV3fkdRWCwWS6OQpo++u3bX0YvJ5w/9/t0rPa61YqtMh5FTv96w/+zlpNSESzGHtn4//43hHW8IkrBQrcvET9fsO30pJeni6f0/LXxrcMso8Ysr3j/+wxW7j/4Tn3rl7NHt3344vnOtANFrgxs+OGH+xj+PXki+cuKvTUte6lnHoNhTVFlFZ105GKa+RP/VKHjB/brFG6VXkqr6t7Ze9zbS4i+cPrxtxWdvDmtXLcCslbiYQ7s3LZ4ypF11kYezXrqu1feNrvpY+LUKOKtrqIPuPyVdjjm2Z90X747rVifEmTv1UUvJFhva6dMLfib2T6pnqvGX6zfvMC5UwpaZQhZK9Pz0NLh8/8z+lQUu7rXgJLg49vvnWgYbXlxz6JJLmksvzO0WoXPNh/kbAIv0StLXrrfw0qoXO4Rbs3JqwbC6njwAwBHhN7uxagEAXkr+Y0bvSvkKAEVHn4FWfmkj2/ojB/6YplcuAROtP4+nr9/0bC29az0dvkmmLz4/p3O4zsVhD/1CXZnwWV3ysi/yNwDOWPj6yb2FVxb1jbBo5cjL17sOALW26Mv9rE0AyNDu56/NLwAIeDyGtLOmoUzzr/rWZYNyGVnw3L/NwELaDz2pLlTAw3uN6uXi+zcRF5earNvBS1vSjLhwZb4GwA26Jdlv82fo4tTrrFrZPCjEZQAMF329V9sJgKv6rXdQfgBA1R/1DCU+5RE1VPKtJMNyGZhotkWoszi6GLq4ze9CVbMNVXvw6ItG16VNh/+qbMzXABisX5RKdn9w0z6ratXK4YFBrgJgieD7HZ5gMwBU9dCI4DwHwANGb/7KUmKGepwTKJeuheLTUgVv75/nivhfXGSGcOUcHB7qd3GTnUJv5p2o1HvyNQDm6helt/0D0YSXgq1aOdDNTQBcFJycvlO1HQCq+scdeQyAgcZtbmdZATvFPxEql56JhvskbvBoH9+eSb0/pcj7kPe0tWdMkuB140CxT+VrABzTL8oMJ2aitlxn2crCaPcAoLYQayqvOwEAVf2kaF4C4EkRY3sqGdpp8bdqFQCPJMjdYkfvi2+/KFlBq7zYtVT8so+0X4v4/AyAmkaP1pGp6Ng7LVs53dk9ALwg1la2OwMAdXftvANAfzFreyIN7Dwo+gmlTUyUvMMr3oOALgmyFfRR7hyIVN9hmf+gLUTNzwAYYFSW8o5MRSf1sW5lssctAKwX821JcwgA6qXWeQWAZqLt5mv9mcDBomN3EgABH8ne4RdeV7dNkq6ge7KvrX9C7kL/lbMy+RoAs4zK0tOZtajUTtatzA11CQDJxUQaSy/VKQCoV27PGwCUOy5s798W1kcFAOCZIX2HPXKvbnBJHrrZL1ejf2QvHetb9GvyNQAOGJVlukOL0bGNrFtZF+UOANR7RVrLLOcAoF5pnicAWCxuL62FLe2fAsBU6RuMy/U5iTwkXz/zs527zktfmnaP7wJCfgZAReNZaKe8UfYXsW7ll3B3ADBVpLUcdRAA6vGyeQCATjIGd5BrJfemWgbAKPkbXJR79TwT9ZPVf7guxsS1x4p7l71tfgZAL+PClHHKHe1NG6wsDXIFAH8KtJbrVCcBoK4JdB0ARQ9LWXyacjWT6n9DE3elyN9gr9wJSBPVk5g56qt4xFTlfuBd+K75GQDvGxemm1MASK1vg5WZrgBANV7mUkY4CwD1cdcB8G/JQR2eL47ap1oFQOVz8veXkDNvE37URPUsy7g0Ypu5yk3zrt1H8jMA/jAuzLuOOaQvtMPKU64AoL9xc/naYQBcLOsyAIrJNrs3oBnJ/jewELjOxP3lum+ON1M9AzMufd5s7a70Kv4T+RgA0WnGhdnpGABSr7fBSmJDNwDwuWFzCbrkMAD8OjvOA2C09Lwucglur1oGwDgz9/dQDscumnk1Mwe+JQ6brd5G5v0X3ARAF5HuTLRjW9LesMPKn0VcAMBpww0vt6hOAyC5sqsACJP3YJ0IrOy3DIBrE0zcXmKk+NAMaF3WxbemmqzehbnlfycfA+BtbWbtY+8iC4DP3s3Ux4vWHNSf2g6w411+3wUAqPVtGDBbBID6mqsA6CNv81yYxspLOtmTfp7cr0WVkqGBEdFVmt0/dOoPpyEAfjBze9/kOBDsMXN5zoTLi2Z7t6Vzyj87HwNAO8fxzwrNT+/IAsDb07981691hhm32fIu3+wCAJ40ai8/Ow+A80XcBACxi31Hv4qhVQcRrUrjNVY9kWwhK0EUneoDPtHuIdS7i20vdageEVi8QrO+U7b5vGf9cnwZTdVOtZyR3S+o6KNbVYkIrdx4+DLy9tSHc27gK23iy4IbMZwGQKS2g/P7fzQ/bbcCgPQuHD099ryhlYASVVoMmq6/GPOLZIHMjGS+M9rrlmwBAOnl80RWa3jfq+t1u7tdjF6Y5/TfZhlVxJ3fDzKDMYTNganLhVeZFtYSLEewzhjiG5/YHWWfyN2ym1Qi+9eX6Y/0imdaVCsWVKJKqwFTN/q6Cm/1YpL/FMKlCRVyU2v813gSco028el8AoB7wPLHSO0kQJQ1ACieZ6hl3BWiVhrP1nPm7u48AOJC9U3cp1oEQJZKPneaNjDHRQA8A00tyJ4LCYBUT/FbCSxP8GzvzcLlGE7Wximtf+Zd6zUk2k0iyCe2VLGun3jN4o73SuntNxVb2vcvhxId3Lic7tpWbeIj+QQAr4IOMdjUfp9FANATyhfFrVT6km4Yf4c6DgC1tb6Jd20CwNWP61v0GCDYPQBsRZZO5n4LysD4WL6LssobBMgihIsRQu5G+B3G/+y0x7cDXpq4OmWE5tIifXOGcT7x/bw7O+ceEGykqtoqOwPYB905nwBgA+icVNf+9qZlAJCRR8tIWOlKL7QNdB4ABsO2v2wDwNVR7xXKQhPXAFAWfthGGHUR1vkYKRULy/OqRDlIL5odJYkhw7ir4/LknMS7icsfxZsfv8i47X2+/hC5+2UOozeJCBYwLDv9Hx045C0AioBu9f0BcZrftlgHQE1iOaWZjJUGZPCSHc4DYLOuhcqqjQCg572GuQaAvsjQWe9Z/mKIx8mRxh2/iRLF8FBgjalIXnPDFi8/nBckB1P1l/gvtyjKzdnzOzvhn1bEM4E5u+jA7FC9/AEAtEvhBkUbODE10jIAqNDIPaSs1Dht1EF3DgCpJfUsPGwrANDybIY+cQ0AMFLcNJ8sn6IsDxj6mc6XKUYHoiLS7tYbNkzN6REq8+HlCTQ+lBZb1Oa4WvcQ22Lwf/yUlRoB0irlDwAAF6XUMGWB9td7rAOA2Fg2WM7KTVTn+CvHAaB21bMwz14AhJ026Ok4DYCAGN1hbYY6oiwfeXeoUYad4TLloCZ+XjfoOBiszn6ke+99/L2+AjLCIh+uLPEhVdXj2R0EkFYkfwBgrTbrQUWZIFHd4u2tFJ4sfUKy1f6L+j5XcRwAH+i9cGfsBQDlhH7JLQDUQXZifecgi6GVT+9TVKahB9VUaiaCWPs5KkyRI5KeMcQI75yqniePhwiHS8CxdFUmKPkCACEgWOFSRemp/XWTdQAQs2TjZVvtMn1HHQcB8LeOgRtVmwFQivAwKeESAPqL+ELAePe5i+ShaDPRO1LFoCKS9he2gAkSJVsfXdWUdpIrJmpWWOEW2pQT+QMALUHWSYrSAKyZFLMOAOxY9m/ZVlsjSdcZyEEAqDVpA0/bDQDKsbC+SwBAH291gl+m91CmzrqjvsulpIqxiVgBFD7IMxBef1m+Qj4aoZP4OfyXrJmzu7Qpu/IHANAmq55XwZ0CX12rAMAzJWOkWy2x4J5W0XEADKYNrLQdAK9hE+1cAsBmZMffH+RRlGlyTvL7uqkiqkZUZHdhC0Xg9QflK0TXAwOSMHum70F6fjCPAbACZK1z9XcQwOEV6wCYDrM+Lt1qyxNdgBGOA+C/5PVhcbYD4H5sopM7AAhJFLHTFGVanZMMAvEllpYqxlO4Ek4FC1uIkh7NmRHe8VSebMRL8gUAAsE6bkJ6hK0l2t83WAfABzBrP/lWuwC/FavtBcAC7fzzObLjqZ0GnrfVIgAa4bvs6Q4A4JxGnEekdV3MzoUOnVwoV4wfTPlkeas4NHDaZgBM0JtoAA5Ts/IFAFCw0o3pCZOBf0dRh4YAd8u32tvxW3El2FYALAUr++QE9iuarB23WARAdXyXA9wBQA+xNcizOj1fOIHXXqoUEXgmNK26uIkgvGYUai8AXoX/krVSAZrTG/kCAOgBvZee0Ed87CnR3pbDrPXkW62H8AdsZisANgDfvnHU9ZrWnhhxwCIASuCbfMQdAMAoWos12X5F2dpkJX6vTToTIFUKwndkk4wNvEmzjr0AgDHLUz3kfOq4fAGAJdTyyo3i/ynR3uC0UqZHhGSrnaazEGgbAPYp2vOg1hCXawOrrUEO4FIACMA32cMdAEAnP+0KHtwLOzTrBsAIc7ZcKYhdUS/I2MDxwB61FwBwVHqKXiIYmh8A4EGvaMYuqDCwDLDeKgCC4DzZITMDd+IQ3sW2AuAfEMkpsahoh3kM/PLIACBMpYdMzgPgVx1XC6MW+g49BdBVrhTEImATGRv44Juv7AXAj3CtMitxmfRMjjsAqI+clzJjz4NwL4nhFgFQH+b8wgwAwvE6wBlbAZDqAZ6udxFrxJqMjYpaXQUghgC3uQOAf8R6H0/quAv1A3UaKVWIIrj7bhye0VuroY2kcrYCAIYOXUm/XO3zAwBQoIWs9Um0cecOiwDAPrxPmJq6/xU3jrK2LgOWKKqdgiL2RWvWu854KlgFAHGgXCNXABABzWgjIjyEsu0n/TV2ypWiFa6CBVJGiCNFp9nZ/iOgm/uHWak7tUk35QcALAQZ38pMGi3gBSYLgF90JmNkW+2b+KG2shUA1cFWCbwXR9tW5yq1rQLgVnyPVVwBwDWCM2dwr15cZtpGukkI6jFcBU9JGcE1oqbcZiMAmqh6IyZwLEmN/ACAkyBjH3qh7UdrAKir55El22q744c6yFYA3Ig8JWHPcSiYS21iFQA4EMYVjysAuA2aKS3orJCxXyEoQXcJI7rbG+v2xiRfPr7rywkdiZ09M/Fjvl3qVu4lnLJOVLUPACPhP2Rvob1EeQh4ouve0vau1jdVCMwLANTWeRGLgegdCWGWAPCl3p3ItlpMk4wOun0AuA014j7oau0RuhWUNlYBgHs52xRXAIADkgQKOivckJ5US9Xxo2i70Gd4Fbfkbo/I4mrmREIxqVspScWk/ruKbQDAe8GzvBUCtAVIDa7T761le3OmshK2fNA9ym0AID/uS9mPYTfRwTYNAHwGaWotcwAIwTFGv7UVAPcqAdqpMBSQI/ACGOveZxUAeAZ8njsAgK8R2EGDHW0zHAFQKK6sM3OvBT7ou7Sx9jzYv/pPyXshg4KebGZT+w+AwRti6DpKA5HSEhe3cxcAKKzz2uzEWSDxeQsAaH5edzFGutXuhRfssxUAD6JpkuPg4ubI0au3RQCUSja1BG4TAKBn21HAPvh3DxFvYlblDcP+fUv8o+QQJ9fLruC9RwFATXjMHgDgM6GWZqVWU0W1vYObAEArF1PoUa2q/mAeAPdhlqc1MQsA7FV4yVYADFSUgUT31lfj0SrPvywC4FH8jtzpDgA+RlbQHP5llDEj6D3w1srwowokD8qKaSm0CPCG5L201Gly31awAwA49PHYrNQbVXEtreAaAKqo+KOXqZvQ5G6ISQDUp84FmauYBQCxthNuJwBGwUoCHw3N0bXxYYryuEUAbIf54sLcAQD08PsVZDxFvp+rtL/P0Xl0Gb3gXj62iTCLQ2VvRu9wwvMDrLf/YBy+7WZ9jmGda+sWAOAK7jU594TOc2gpDYCgMjfcOXkzNQtzrrxpABDn8FU1cWDWS1QBxkKPqG+0i8BJyANknDUAEMeMLFfcAQAMb7AaZPwbZfwP0cNM31M+Vu9ZpHQWeMh3yt7Mc7rPf9U1VgHQDbsrZW976CT1OiYPcQkACMQXcqdiUbCnccIAEFNPxTQAiA5yUzsB8OLV37XHpF3WbEXvCBeqJ1oCQAR2YFUfcwkAG/QGtd7ahTKmz5QGgDmMkYrSQf84+gTv1Xm8f1yVbrBRF/T/83mLWwPXQLM5Z7n3lXwh33IHAHv1Ef8fkLzSXgC8qZgHABEto6OdAJiCF5Fv9S+LdkybvsPxNSsA8BAxhlOruwQAOHOOwnnDqIDpmzLKgd+7KRGHDZ7GCS9fgyU4S6R0CzU6t/lAJyvt/2ZsNMem9OnkL7oBAPR8vA9sQSOE2GA7ATA3wAIAWmOb/e0EQPrO6GLaXQcTDRtLRsTHqRYAEDCNmiNSXALAUerD7q+fVGK6GLkItcW1Qg2xNuI+snwTjTxt9K/LLYwD8LlAp4PFRiBIg10AAPSl84q0dh1Kb24jAD4OUiwAoCFZc/YB4CM4waeJjVQBN5QPzAOgwndUWdu5BQDYaUaOvHCrzW8KPjOgaY0U4+fR12Dy7pSJNtrd8F8TJxUx2f4b4UFNbiD9KdJtI/Uu5wEAI2t6eSh70CvwrG0ASBhlzp8wWzWw2VF2AmAOblApfl3QfpocGXPZs80CIPqFi1RR/1DcAgA803ea6HpsejkHgd9rfyjwPE7knBuKj1rYZaaVfmn8vwfbmgPAKtXgiX4o3zxOlnQcADtArn+M7mu5XQBYXUexBgDiyNdn7ARAxqazZoaV+Zl/elpp+LMxAAIjarR9ZkUyXdT+rgEAHuT4NsgIV3j3EuPuO5NEHshkXQrlOqvJqPQhgT/+qJgJy0Rsiu9zcyw00UDmOw0A6CDtM8kHApmpl4LsAEDqt+3NOhQbuKCmOyvaB4BFGcPxc3BuwEuaPVVbM36eJwUAIW0PcA0ABr1aA4eBg7r+d0a6nOUVH4KTl5n6TjeIFfjn/U2l7Qb+jk21MVhSNVI3hwFwny5609WZWGazDICx5U07FHstk2Hbk+wEwNcZ//QF/L7lqp4mPTOC+gLbAZB6i+IWAIJVgzniHMEjX9N9hj83D7rxmaaJiCiLzfXU7xeYflCTH5c1i/cB+pwkvdFMHRwMdhYA0HnxAUNH7KdtAMCsOwKtAyAU255iJwAyPzVgLOuzi+wJTXJr+tNoCQBvKq4BAJ+mgc6GIIPhfWMeAGcyXU6jceoCcwBQugqNP+bKzQWWIVwMvB2a/jJVCUOcBQAM0Om7Qfq4/hqNhTmAk5OqWAUAETHzdTsB8G3GP4GtHI/ozoLFZr6+i+0GwG9h7gEAB9NH0fjhSOcstT4oqC4ZpsvjxDlml+s6JYj896YyMjY/wUZ8VoruPmumDo6FOQmAYqg/FOOb5yuQ5UKAPZOASTMqWwNAINmY7QPAcspjytshJuQKMUb9ymYAnBGLX2EPAEoKv3awp3+RmGUWVea5OZVx4semF+ybnxL58/01xC22IWz4Os1XMvXMhzsJABjJyW+OHzptN7bLDyD2qUArAAgjR4/2ASArtqV2NivGo+eRNNIRAFwWjIRrDwBKWQPABYUIk5mlv8feFBkU3fb9eOr7EKUDgA/Mu+xU3ipS1UdrCY+UDohNUwS96j3nnrRv06rFy9buM+iQ/O4kAF4WsNoO5XnCPk/AteXsnwQc7QAAwHypV2DOSVSp7QXAlTaKmwCIsjYESO9Lnqdn2sZkLyZVI4K7ZoYfLkcs1lnw2g0XWpM/JlpdeBuwmqB1K8waBqRseu3+67LvPqjBiNV6OyNudBAA6wUylUgjO2f27AU4dr3ty4CPOQCAYsmIM9nSxO05ojgAgIu3Kq4CIFI1XCXSmwRM94Wmvu5qoldo9aJEbcymxyHQIVlcD14SqO6/xI4wb0osLKCgLVeHAbHzu2gcDa6ZSSPgbecAEAZDsvgHZAGHA2iPx7SyGzCmjmkAlMEWBzsAAJCW6+URlUp9oOwEwMG6irsAiLC2DHjoagK56tbX+/LyMSq1jKAUJebpLQFAqb5WoMLXBQlYCvsTX7wHbi4Mao8jn958kJz1CXQMALeTla7r4pbTL7EJAOqhcja7Ag9wAgDPa1Licybku2rSutkPgO8ljtS2BwBh1BqLmCPQPsqVSLuKh0+LyHBKx84IsucLa+QZecW4yt8WMEScW0YcoEFPuJJ+Ak0cA8DzqsgS30iik20fANRVHpMAaEguv9oPALDdM2dTjmbLT2pJuwGQOEbmIBx7AOCBVt4COeGW3d1k61WT/DY0Bx+jJwFw73iZYlU1vjWu9Q6GVlql2bRKUXwXUYanHQMA3MKlOfgD7nNeJASAz97N0rRPvtunV88jTALgdnL5xX4ABJ6nO8OagDgbFZsB8KvcObY2uQJDp5n3QEa4GWg75UoENhS9RHc28DT5z4p1PXDUqNqPFDcwUYzouh8uLl2aWoSb8jdOASAY9oHu1fQD0Vtw1iPtwlOq72qyns+XMgcAImLWtXbGBMwGANhKtpUciUy0GwB3KXkBADhVNgNkhHvhNlHTiKpa299APZgtY1uKjbsB/VV0cqJBvU825wKU1sZEaZ7Ati4EOgSA5jCP1kUfnstQz4wPX4vtVD2/Zg4AA7C1KEcAoB2nppWmUlraDYAf8wQAp8i5eT+tg3NolCdBet/AX8ehp0B6yh948UixRdcYjAPiKupe3oO47F0zZQkhOiTXOwSAZ1AWEPB+Oso33JQTb+hMaoGruCkA4Pc8SXEEAOD4m57EFNjFILsBgKKwOA+AA6Lz73AlfwnZAxgnOI2YEkzBRY1XbFIPfcfA1/SurUK4OfxpLqzI09javQ4BYJmVebsvTAFAUWYQ9oaYAgBkUwbEHAAACE2Tudin3Suce2iFbQD4Oi8AADe5ohM5dhBdhXDhGfIxMGO6L80ibKOkXQSI+lSv3s/ptOUAzCY1vr65kpTHi6ajnAFAwAUrADhtEgAhxMbpn00BAJ80sMUhAGhD9B3O9ATBOLMXAGl18wAAP5EDcz/tJ5YLiN1awMMG7jtXb6O/GfUU29TjvE7F95KtZRNHFmRrIzWecAIAjSyt3KnXmwOAUo/wfS5nptVugxfMcwgAneF0I9ouUdMkADKXTebDtDl5AAAY6HI9yHgCZUzf0J8qOM5U6sMSp29Nf9nsCp24qursDqCPIGtORG1abLocr0B7y50BwChrABhiEgBUbLS+JlqtB/tyTHAIAJHaBz4s/fc1/r8eUEwCILN8gXAHTXI19wEAO8dbQcbz1DxRvOAcIBHd7V9XU4bjF2awjQBQwheQL3o8tf86kloBND846UH1aJ0AwCJrAJhvFgDEGWkzTbTaanSnzQkAKD9D2BdJ1FnlNgMAYjz8rvsAeBtZ2Q9IDD/0va+mnCWWB7Qm4Pg3/Vimu/BTfsdOACgBM8g3vRVxCXFoQ0IT86XA3aC/nAHAGWsAOGkWAHjGWN1hotUSr8ZNTgHg33CN9i69ejYFgGg4TIor4zoA4MFmZ4E7DPy7uxW8kwQElFGIEOTph2Nco6qiUxEW5CGDl42XWoJWB1koBF41PeoIAG5QLepaswCYBPOmhMi32tG4ZMWdAkALuDr3pqazXtwiAAj3kkmuA2AgHIto81WCf5ceNeIXYQDARfB0X8vgFKpZ2KqQDWILXtkOBITf3ixLhYC3es4RAAy2CoBBZgFAnJJYW77VfkW7iDgCgEDtV+p5sAS2XrEKgCYw9XxxtwFwLzQToclXF+aLpqYR4ccbni/6NpmiqmVsJkAtYncQPIYh5DeceXu4pTJAqiQ6AoB5VgHwuVkAEBEe7pJvtdiF40vHAAAi/K0DtzPeMgC08QUyNNptADQSNHMHynYlPWUWSoFujXCwkLHv4Hv8wtxnMwBgCPz09od2YRHn/Fyoaa0I54guF94t+TJt6Cl4QUevHMesAuCYWQDgLSbqw9KtltgM/KRzABiiSU2K6KP5rZl1AOCjZE+GugwAHG+hidjsdcaX8zVqvkejfYQrATEVaeymL63oJGGvhfbEHsAuFosAOyGXqQmH12lDeB7Z69Sjmqpl1TQLgBjq8ybZaoficjV3DgCg1jpqxus+0VJMAiD0DLkq5iYAPAnU5J6vhhPL14oyTNQPQDlEdnJ74+e83m4AUDHMtRsxyxDuw29aLABeColRlAdlF0JegBe0NJ7DlNAjZgGwjwK6ZKtdjpdhQpwDAHCO/1bzLixUrAOA8H7ZH+guAHAw+4GabLC0GWE7Owh3qk9Sy4DKtfj9SylpNwAI15ibNe2U2EH0S7DVPgg0e0RRusAEnbBobxn13WZZB8CnZgGwlaKnXKstqrdR3CEAvC9QLwPtAEBlPPXd02UAwP0impARyhzJxltBtPebcXis5zzt72Gr8P5Y9Xb/fI/jfDGVrBYAb4r+U1Huhgk6+0Pwrru6BnOucjpsFgC7KD8XuVaLx8kZS8eOAaCLQL1UsQMAhJ/WdpcB8A4yM1OTbS0JqxDoItRC+09BOktNxCzgArsBQISY9D/DsiEOIpBm3Tm5GzS8VlFuhQmbaUvLDcBbUbVB1UwCAIdRnyrbaon9NI2dBEAJ46Pl/lJsAcAd5FqJmwAYgsz8IDZ+r0Mn9df+E34ju2ek4XBBanwJmwEQINQDKEoc8jXRegEmQMNzKWeo07Ql+JFNzQ1y2ssOAPQzCQB88P0rklauV6kBk4MAUDYY1so79gBA2Q1zrHMXAK0M13/SFYY+8wlBdAWAybLGsMRN6VKoNm8HSFc8Paucq49xYVYHWP9/HDNrCnkABukY4ok1AMb7dgBgljkAEHHiXpBstcQu7qnOAmCCYa3cYxMAhmHzLVwFAPRNTSvql6sOypW1Z2g8Slul/afusMSZzj5BxM71rTa3/2CRVQBcUPWEDX5JReOg6fSzii/DFPKciFpGA8g/7ADA3+YA0ABbe0rOynVEZ/wOZwHQ0qhSEovaBIAI3FFa6ioAsINuExE3gNmZaXC/xiVtwH247eBKVuJ/icruYC8AiHNIfZp2VTwjmXKbDf9PsOVOajkm0+VF3FLupGFp1RZVNgWAPtjYg3JWFmMrp4OcBUDQRYM68RsgmweA8h881VTPVQB8JeKOALexP6E3sdZM80dfomy7sxIfJir7Z3sBcAv8k2TvtddAYubpGTv+/ztsuzz1HOjY6NOplfYsPYD/qStlLxyHPuhjCgDTyL6thBUqGuMkxVkAEE8iV8/aBoDa2NvsM1cBAD/M/nGB4Sx9W731pufEuhrZn6zy1MlZnUXvI9R8rflsf56Iy7HUY0P7vwHf5Zn0tBdhUlwxYgoATr1m7M/WWd3xW8DyEQ6985EpAODCqRVlrJSLIZxDqjgNgGEGAGhkGwCI1a+U6m4CAJ68sM83Twhawk+Lykr9AFnYqRnRwQLn7Kr4gajtI0UF7+PXfgJNFD8U7xfgNjzwPBRlRweA+Las1BkdPCzTlVEbGLTnU3TZ4FP0ehEk2lsLXLhLARJWimwmXoivFKcBcI1++z/jsQ8AxKkH77kJgCJJxl8KOEn/u77rhH/YTBwQt63BsFFV/yN4H4fUDTcb5WmK/8LrLMSoI3jexzgGSOWhhucMdiBucSwNSHUXxtoXeNk0JDs9MtVgjkCjR1R9xwKJ9kZsQ1wjYSVkKfU+tHMcAMpBXQB8rtgHgADcV4ov4yIAcFzQp3yyvIuy5MQvioTDR/+Ts2Cs2JScHm44GcG2pygAro6YG+vnId6qbrk5iMnIYcb/f536Vxf9Pkg0tT0vgy6e0zixPzLVCLfv1TkZ7sHGnqNLV4+cuJNtbw3TaM4KWokiT3b93eM8AGaI+kZYBgA+uUF3F6j9AHhe9/OegWO4camLPkISfQ/cuMNo2Ypct45tqlv8Gh9GeY07l+od2EN85Lzc54gjTOcrIgC4+rnupbOVI/Qn4u+z9pYR381z4JmG4w6+12kMr+IM7XV8pPA65PvS7S2EOhzoPmErzfeQze9uxXkAdNUFQHk7AVAKO6ZcKO4iAHC/2NshEXoLJuZOT+GgnvN8Jq1+Nerf30TW+IVmdOGvnZ2cEZYkd+Jp92DKfbAZEeJnd67rGV6m31NMEACqemQsdcJz8TUGfUoKT7s1FoO+JLLmjoFwdafpzWT8CC/5S7a9BVBxSOKKCFopOzWVfBfWKi4AICpVp/3vUOwEgDLb7JqTfQDwwDO7tuXue4uEXdfvvfq2SYYMGYHvs7XhjGjG7FEPoui3zU9/VNF+M88Ji7qiqD33UqeF52y6D8VHWsQJrctmj+ETv+yCFiRups/OvTMzRyVqIWSP327laGIxUT0VqD+xo+7Ru4HXsNFycu0tcomqN3tnaMXT5IN4nebXzA0AKBt1SjDFXgA0Jh5lmHsAUN7TnxnzYKR7n42Bj285n3uzbfDumpPezrW36tT6h9HaYpd6/M/MxGjt0lP8isfr+jruXjuXxHpTfb8MPApXdFY5LizsV9Y38ca5aeS9Hc9utmQXIf5Fr05N6JDTVL7cY93b4gy6J08QHd/uMu0tqB8dhughAysh0TXajJx5Qrf7/YXiCgBe1ClCe3sBQPTVjJ3gbQQA4fv4QmYLCsHrQ0neTZLwOjmR7TzXN05khn+NTrVfHO+7wbhEr4U5e8Wj8drz5bVTBrevXTYiMKrWbc+tofd45ax0dcTpHyuyAEjX3/Of6dq4QmRQcFTdzq/v0HupX8m20J/OEzdvQMOooOCSN/b5+JzIAjXhzDBC7waq6C9JGb3PQZF1ur+ncwpjTBhtRVRnyxkCQFfvCwJA51ukPUTCIgCI5a8Dge4BwIM3b6obepQPqfIw3rLku6AURHh+pHx2R9ngyr3WUbXZ0qccrXUfXuqqce2rlQgML3VNu0HTt3gvPETrOZ8YK9vbtnyM+TfzELmMZ6jcydKIWEutw/s89bWGHWigk7ozJNaabrYDnzUr3RV3ABB8iTSxQrEZACFEh66XewBQnjXxLDr5WBhh6nnuEXGpMJY1AFzOCjvkWaXmCQCmK0bee6LqmztMwMPoRH1vSTyQU0vbAoD4CtatzFVcAgBVFSranGERANRW+N9dBEDpBOmqPOA7wg43dQiNv5db5ct5AIBX9VdknQZActXc+y8fb6UMB4KMurCbzbxSGac3WgfAS9atHCvpGgCGkybq2Q6ASsTo9B73AGBi7/hjfhbGmHigRzQB9h53HwDnsz5wDZLyBgA+cX8tdQG8AtWNwzkMjp5rj6+aagcATkZYtnK5oeIaAGpTFk4otgNAIRZ1f3IRANVl3/6TRfwshJmIQDdSU47ALa4DYLCRK7KzADjks9Wh9FnzRfjNa9ZohdEYAaoEXqnYYQcAelieSUi5R3EPAOTbNNsBALQWmiFzFADY11dH2unk+6SfxtEi2nLUvugyADYE5C0A/N7q3qZLkHyjF0eJoZTREhn2v0srZR0AsxXLABiiuAkA4oRzNDVnGQBECFV8vp5DACj9j1RF7g3Rmlgu+zTuRgXpnOYqAJIbKHkKAM1Op2/MlsDbexyfO6deMNouOQdfd79lAOyJsAyA5xVXAUDszUwr7QQAhgjPNzgGAMlPD3IpryLHECrqwWRXAfC0kqcAWK+ZBYk+YK4Aq723IuJTw1CYNkVkLectqwA4XVOxCIDUIYq7ACiJ3ca2KE4AIILYCPe5iwCQWoLDBesk91KUwuUI/NpFAMxW8hQAR8tr7//6C2b+f39JgUUswy1mzfB1Wy0C4FIjxSIAEroqLgOAOLtzsiMAoCZ/U2q4CIByp8XfdmK3zdsyfW9yX1rot64B4OfQPAXA0Vro/tvEyf/9CZ/XynNOryuvo1DssJ1awhIAzjZXLALgRCvFdQBMggZaOwOAa4mB73QXAaA0F12ETrqFsBAsMYAdoPMafusSAHaUUfISALj9K0pL6T7AId8Ti+sT2SoYvgNEFJ57rQDg0HUWW63631KK+wBoha6PDXEGANSyTXxZFwGg9BScf3uEtBC+VvRJvKD7IVrkCgDWlVDyEgCbyPB8Nx6Xs7SzspAXy1HTi0FTLABgeVmLrfbSAIltPfYBIPiy6Ly8HQCghs+vuAkAZZQQAV7SsVBsg9iDeMNgc8LYVOcB8FWYkpcAeD9EZ01mmYylD/33Pi/E+b40fgOIs/g2mwZA/EiPtVabPKOikicAgOsxI50CQMBBXOCLkW4CQHlIwB/oRV0L4fNFxhCDDEvSNkYaAPvkXqwJgYq9ACgtcxLHIf1gx55RwvuCTmljJRBb8gTimhMQSylurr2lza9mrdWmLbhGbmOvjQAYKdp67QCAMpoo8RhXAaDcaTT8TH7MyMR4w27EuTsESlL+M+GnuiLzU15uisRmut2NBXdligNACRxwUPS7ODHc8P5nCXWCEl4rLuzG2lpgXyjx/O82095Slza11mrPTtVdCHcYAACGhxXHAFCSmPqlA4M4AgCl0nf681a3GJtoscugvVYVK8otW4We6Q+5h2dFTzwp9h4kvqqtVusAuIqALj8K5D0zoazI/d84J9HI0sV3UAD5R4n2KBLXjNgR+ap8ezvxenVLrTZxefcQ/bI6DABFGx/6Q+cAQJz27ht3xwUAXH196JgOSa9HiFgIHkvvplb/7iVckoBevxo90LhZN/r+dbdVxh/OpNmoluwAwFXVGPe7/nv9bf8w0Qoo+9xuvQ/sL8MiZPz5dov85cv42l/l2lvi5knNPBZabfKvk9sVMSyr0wDQHhHbzUEANKIaTKDLAFDCR+KoTnHTaoqaiBxNzGPvGBgiVZYmn+osiiet7A9ip5YbtiZZ7x048hJeDbMJAFdVod8nf0AMpe6e2bO43MOo9eQKuKh/9MuBZDfiMC7iLJH/I3Z0JEeItLeki6f+/nn+a/9qEmKq1SZfOL536w8fP9u1QRGhunEaAJqjyVKjHASA8gtR5t5uA0BRQjrO8nfrTf7+X6WkTHT6WNOT2P/WzSZwdNfUvehl2frefWSXNqLDK2ugX3Lajtdvo/zh7QNAuoq26Ddhzsqth8/FJqfFnT2656fPJw9pFWHucdTsMX7G8p1HYmJTr7awg78tfufJe8ooLJaTCmo26N21fxy/nBp39sDa2c+0KiJvIqDRgDe+23XkQkrSpWObF03qWdl0Ycq3Gf7eqm37T11JS7h4aveaeZP63Ww4iaZUbDfo5c9Wbjn4T2xiWnLsqZ2rZjzVvgQ/WBaLxWKxWCwWi8VisVgs1v+ftgnNafsJrzPN5dpksQqYRuJVLd3zePFhornntrNYrAKiUtjd9HW9a/AhkocDuDZZrIKm/8LWfFDvEhy1bgLXJYtV4HQP7s83oa/ATstp1bguWawCp8AT5PYvQni/yGquSharAOpVvAeJvmCP1JYFFouVn0UEgWlM5ccRJy+Ec02yWAVRG+SiEU6E2adzPbJYBVKDYIveT2XfLe84wGKx8q2K45gbDWVGDLu4GlmsAiocfpM4R2o8zPwE1yKLVUDVBrbpfTgzjHiXVJprkcUqoPLgIzUaoLy1YNZFXIksVoHVBPETgMbArB25DlmsAqvq8CyPPSjrFhgCPpDrkMUquFoDv+v1ASpkTzBksVj5XvhMyInajE/DjLW5BlmsAqwi8CifP7UZN6J8P3MFslgFWh/BL3td/2yV4WTBI1x/LFaB1i1iMT5GoVyxEVx/LFbB1h6h4yTXmz5zjsVi5WPh9f0bfDOVhyOAW7n2WKwCroopqG2/4JtpOMqzlyuPxSrwWi6wyW8tyjOG647FKvDqbnyYeRl06H1KBa47FqvAK/QfBIDx3lkGoxzLuOpYrEKgd1Hz3uGdYxXK0ZVrjsUqBGps5OVbKhmkx4RwzbFYhUE7EADG5aY/gtLf5npjsQqFHkcNfHtu+nLBHYMsFqsAqnQSauHXZCeXQMm/cbWxWIVEixEAxman9kOpQ7nWWKxCok6oiW/LTl0KEuNLcK2xWIVEQacQAWplJhZPAGlzudJYrEKj1xEAns1M643S2nKdsViFRjegRr6FniA4HMB1xmIVHsGIXzXSU4rGiQQMYbFYBVjQ2390egraK5RWjWuMxSpEKhEP2vnm9JSFIGE1VxiLVag0F3UBqitKeCz4vTfXF4tVqNQOAeBpRekCfr4QzvXFYhUqBRwBLX0j7hlM5+pisQqZXkRdgKqh6OCQJlxbLFYhU00U+PdJ5CS8kyuLxSp0+hG09V8/BT8+wXXFYhU69UcL/mANIKk01xWLVehU9LIqpEVcVSxWIdRMMQB05JpisQqhbhVq/ycCuaZYrMKofSIAeIXricUqlBonAoDaXE8sVqFUpVTj9r+eq4nFKqRaYQyAh7mWWKxCqp6G7T82gmuJxSqkCjtvBIBZXEksVqHVNCMA3Mp1xGIVWjUxaP97uYpYrEKsXfoAGMM1xGIVYj2p2/5TKnANsViFWGWS9QCwjCuIxSrUWqIHgAe4flisQq37ddp/TAjXD4tVqBV8hgbA21w9LFYh15s0AOpz7bBYhVz1yPb/G1cOi1Xo9RsFgKFcNyxWoddQov3Hl+C6YbEKvaISMADmctWwWP8Hmo8B0JZrhsX6P9CdsP0f83DNsFj/BwqI5zUAFuv/V7EMABaLAcAAYLEYAAwAFosBwPXCYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwWA4DFYjEAWCwGAAOAxWIAMABYLAYAA4DFYgCwWCwGAIvFYrFYLBaLxWKxWKwCpP8BZ3Ci+hEPsGcAAAAASUVORK5CYII=`;
const ATLAS_D_META_B64 = `eyJzaXplIjogMTYwLCAid2lkdGgiOiAxMDI0LCAiaGVpZ2h0IjogMjM4LCAiYXNjZW50IjogMTcyLCAiZGVzY2VudCI6IDQ3LCAiZ2x5cGhzIjogeyIgIjogeyJheCI6IDAsICJheSI6IDAsICJ3IjogMCwgImgiOiAwLCAiYWR2IjogMjguNjQsICJieCI6IDAuMCwgImJ5IjogMC4wfSwgIjAiOiB7ImF4IjogMSwgImF5IjogMSwgInciOiA2NCwgImgiOiAxMTYsICJhZHYiOiA3NS4wNSwgImJ4IjogNSwgImJ5IjogMTE1fSwgIjIiOiB7ImF4IjogMjY3LCAiYXkiOiAxLCAidyI6IDYzLCAiaCI6IDExNSwgImFkdiI6IDc1LjA1LCAiYngiOiA0LCAiYnkiOiAxMTV9LCAiNSI6IHsiYXgiOiAzMzIsICJheSI6IDEsICJ3IjogNjEsICJoIjogMTE1LCAiYWR2IjogNzUuMDUsICJieCI6IDcsICJieSI6IDExNH0sICI2IjogeyJheCI6IDY3LCAiYXkiOiAxLCAidyI6IDY1LCAiaCI6IDExNiwgImFkdiI6IDc1LjA1LCAiYngiOiA1LCAiYnkiOiAxMTV9LCAiQSI6IHsiYXgiOiA0NjksICJheSI6IDEsICJ3IjogODUsICJoIjogMTE0LCAiYWR2IjogODQuMTYsICJieCI6IDAsICJieSI6IDExNH0sICJCIjogeyJheCI6IDU1NiwgImF5IjogMSwgInciOiA2OCwgImgiOiAxMTQsICJhZHYiOiA4NC4zMSwgImJ4IjogMTAsICJieSI6IDExNH0sICJDIjogeyJheCI6IDEzNCwgImF5IjogMSwgInciOiA2OCwgImgiOiAxMTYsICJhZHYiOiA3Ny4yOCwgImJ4IjogNiwgImJ5IjogMTE1fSwgIkQiOiB7ImF4IjogNjI2LCAiYXkiOiAxLCAidyI6IDczLCAiaCI6IDExNCwgImFkdiI6IDg5LjQ0LCAiYngiOiAxMCwgImJ5IjogMTE0fSwgIkUiOiB7ImF4IjogNzAxLCAiYXkiOiAxLCAidyI6IDUyLCAiaCI6IDExNCwgImFkdiI6IDY4LjMxLCAiYngiOiAxMCwgImJ5IjogMTE0fSwgIk0iOiB7ImF4IjogNzU1LCAiYXkiOiAxLCAidyI6IDEwNCwgImgiOiAxMTQsICJhZHYiOiAxMjMuNTIsICJieCI6IDEwLCAiYnkiOiAxMTR9LCAiUiI6IHsiYXgiOiA4NjEsICJheSI6IDEsICJ3IjogNzIsICJoIjogMTE0LCAiYWR2IjogODEuOTIsICJieCI6IDEwLCAiYnkiOiAxMTR9LCAiUyI6IHsiYXgiOiAyMDQsICJheSI6IDEsICJ3IjogNjEsICJoIjogMTE2LCAiYWR2IjogNzAuMDgsICJieCI6IDUsICJieSI6IDExNX0sICJUIjogeyJheCI6IDkzNSwgImF5IjogMSwgInciOiA2NSwgImgiOiAxMTQsICJhZHYiOiA2OC42NCwgImJ4IjogMiwgImJ5IjogMTE0fSwgIlUiOiB7ImF4IjogMzk1LCAiYXkiOiAxLCAidyI6IDcyLCAiaCI6IDExNSwgImFkdiI6IDg5LjkyLCAiYngiOiA5LCAiYnkiOiAxMTR9LCAiWSI6IHsiYXgiOiAxLCAiYXkiOiAxMjEsICJ3IjogNzYsICJoIjogMTE0LCAiYWR2IjogNzUuODQsICJieCI6IDAsICJieSI6IDExNH19fQ==`;

interface Glyph { ax: number; ay: number; w: number; h: number; adv: number; bx: number; by: number }
interface Atlas { w: number; h: number; px: Uint8Array; size: number; ascent: number; descent: number; glyphs: Record<string, Glyph> }

function decodeAtlas(b64: string, metaB64: string): Atlas {
  const meta = JSON.parse(Buffer.from(metaB64, 'base64').toString('utf-8')) as { size: number; width: number; height: number; ascent: number; descent: number; glyphs: Record<string, Glyph> };
  const png = Buffer.from(b64, 'base64');
  // Minimal PNG reader: IHDR then concatenated IDAT, grayscale, bit depth 8,
  // non-interlaced, filter 0 only (as written by the atlas generator).
  let pos = 8;
  let idat = Buffer.alloc(0);
  while (pos < png.length) {
    const len = png.readUInt32BE(pos);
    const type = png.toString('ascii', pos + 4, pos + 8);
    const data = png.subarray(pos + 8, pos + 8 + len);
    if (type === 'IDAT') idat = Buffer.concat([idat, data]);
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = inflateSync(idat);
  const { width: w, height: h } = meta;
  const px = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const rowStart = y * (1 + w);
    if (raw[rowStart] !== 0) throw new Error('atlas PNG uses an unexpected filter');
    px.set(raw.subarray(rowStart + 1, rowStart + 1 + w), y * w);
  }
  return { w, h, px, size: meta.size, ascent: meta.ascent, descent: meta.descent, glyphs: meta.glyphs };
}

const ATLAS_R = decodeAtlas(ATLAS_R_B64, ATLAS_R_META_B64);
const ATLAS_B = decodeAtlas(ATLAS_B_B64, ATLAS_B_META_B64);
const ATLAS_D = decodeAtlas(ATLAS_D_B64, ATLAS_D_META_B64);

type FontId = 'R' | 'B' | 'D';
function atlasFor(f: FontId): Atlas {
  return f === 'B' ? ATLAS_B : f === 'D' ? ATLAS_D : ATLAS_R;
}

// Normalise accented / curly characters to the ASCII glyphs we carry.
function normChar(ch: string): string {
  const map: Record<string, string> = {
    '\u00e9': 'e', '\u00e8': 'e', '\u00ea': 'e', '\u00eb': 'e', '\u00c9': 'E',
    '\u00ed': 'i', '\u00ec': 'i', '\u00cd': 'I',
    '\u00e7': 'c', '\u00c7': 'C',
    '\u00f1': 'n', '\u00d1': 'N',
    '\u00f6': 'o', '\u00f3': 'o', '\u00f2': 'o', '\u00d6': 'O',
    '\u00fc': 'u', '\u00fa': 'u', '\u00f9': 'u',
    '\u00e1': 'a', '\u00e0': 'a', '\u00e4': 'a',
    '\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"',
    '\u2026': '.', '\u2212': '-', '\u2248': '~',
    '\u2010': '-', '\u2011': '-', '\u00ad': '-',
  };
  return map[ch] ?? ch;
}

function glyphFor(ch: string, font: FontId): { atlas: Atlas; g: Glyph } | null {
  const c = normChar(ch);
  let atlas = atlasFor(font);
  let g = atlas.glyphs[c];
  if (!g && font === 'D') { atlas = ATLAS_B; g = atlas.glyphs[c]; }
  if (!g) return null;
  return { atlas, g };
}

// Ascent in px at em size `em` (distance from the top of the em box to the
// baseline, following the font's own metrics).
function ascentPx(em: number, font: FontId): number {
  const a = atlasFor(font);
  return (a.ascent / a.size) * em;
}

// Width of a string at em size `em`. squeeze scales advances horizontally
// (condensed setting for dense lists; 1 = normal).
function textWidth(s: string, em: number, font: FontId = 'R', squeeze = 1): number {
  let w = 0;
  for (const raw of s) {
    const hit = glyphFor(raw, font);
    if (hit) w += (hit.g.adv / hit.atlas.size) * em * squeeze;
  }
  return w;
}

// Bilinear sample of one atlas pixel (clamped to the glyph cell).
function atlasSample(atlas: Atlas, gx: number, gy: number, cell: Glyph): number {
  const x = Math.min(cell.ax + cell.w - 1, Math.max(cell.ax, gx));
  const y = Math.min(cell.ay + cell.h - 1, Math.max(cell.ay, gy));
  return atlas.px[Math.floor(y) * atlas.w + Math.floor(x)]!;
}

// Draw one glyph with its left bearing at pen x and its baseline at `base`.
// Returns the pen x after the glyph.
function drawGlyph(cv: Canvas, ch: string, penX: number, base: number, em: number, font: FontId, squeeze: number, c: number): number {
  const hit = glyphFor(ch, font);
  if (!hit) return penX;
  const { atlas, g } = hit;
  const scale = em / atlas.size;
  const adv = (g.adv / atlas.size) * em * squeeze;
  if (g.w === 0 || g.h === 0) return penX + adv;
  const dw = g.w * scale * squeeze;
  const dh = g.h * scale;
  const dx0 = penX + (g.bx / atlas.size) * em * squeeze;
  const dy0 = base - (g.by / atlas.size) * em;
  const x0 = Math.floor(dx0);
  const y0 = Math.floor(dy0);
  const x1 = Math.ceil(dx0 + dw);
  const y1 = Math.ceil(dy0 + dh);
  for (let y = y0; y < y1; y++) {
    const sy = (y + 0.5 - dy0) / scale;
    const sy0 = Math.floor(sy);
    const fy = Math.min(1, Math.max(0, sy - sy0));
    for (let x = x0; x < x1; x++) {
      const sx = (x + 0.5 - dx0) / (scale * squeeze);
      const sx0 = Math.floor(sx);
      const fx = Math.min(1, Math.max(0, sx - sx0));
      const a00 = atlasSample(atlas, g.ax + sx0, g.ay + sy0, g);
      const a10 = atlasSample(atlas, g.ax + sx0 + 1, g.ay + sy0, g);
      const a01 = atlasSample(atlas, g.ax + sx0, g.ay + sy0 + 1, g);
      const a11 = atlasSample(atlas, g.ax + sx0 + 1, g.ay + sy0 + 1, g);
      const a = Math.round(a00 * (1 - fx) * (1 - fy) + a10 * fx * (1 - fy) + a01 * (1 - fx) * fy + a11 * fx * fy);
      if (a > 0) cv.blend(x, y, c, a);
    }
  }
  return penX + adv;
}

// Draw text with baseline `base`; returns the pen x after the last glyph.
function drawText(cv: Canvas, s: string, x: number, base: number, em: number, c: number, font: FontId = 'R', squeeze = 1): number {
  let px = x;
  for (const raw of s) px = drawGlyph(cv, raw, px, base, em, font, squeeze, c);
  return px;
}

// Draw text with the TOP of its em box at `top` (baseline derived from the
// font's ascent). Returns the pen x after the last glyph.
function drawTextTop(cv: Canvas, s: string, x: number, top: number, em: number, c: number, font: FontId = 'R', squeeze = 1): number {
  return drawText(cv, s, x, top + ascentPx(em, font), em, c, font, squeeze);
}

// Word-wrap a string to lines that fit maxW at em size `em`.
function wrapText(s: string, maxW: number, em: number, font: FontId = 'R', squeeze = 1): string[] {
  const words = s.split(/\s+/).filter((w) => w.length > 0);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? cur + ' ' + w : w;
    if (textWidth(trial, em, font, squeeze) <= maxW || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Draw a wrapped block whose first line's em-box top is `top`; returns the
// top of the next line after the last (i.e. top + lines * pitch).
function drawBlock(cv: Canvas, s: string, x: number, top: number, maxW: number, em: number, pitch: number, c: number, font: FontId = 'R', squeeze = 1): number {
  const lines = wrapText(s, maxW, em, font, squeeze);
  for (const ln of lines) {
    drawTextTop(cv, ln, x, top, em, c, font, squeeze);
    top += pitch;
  }
  return top;
}

// Centre a line of text horizontally within [x0, x1]; `base` is its baseline.
function drawCentred(cv: Canvas, s: string, x0: number, x1: number, base: number, em: number, c: number, font: FontId = 'R', squeeze = 1): void {
  const w = textWidth(s, em, font, squeeze);
  drawText(cv, s, x0 + (x1 - x0 - w) / 2, base, em, c, font, squeeze);
}

// ---------------------------------------------------------------- badges ----
// Badge colours: CONFIRMED green, OFFICIAL slate-blue, REPORTED amber, CLAIM red.
const BADGE_COLOR: Record<string, number> = {
  CONFIRMED: GREEN,
  OFFICIAL: SLATE,
  REPORTED: AMBER,
  CLAIM: RED,
};

// Pill badge: coloured rect with white bold text; `y` is the pill's top.
function drawBadge(cv: Canvas, label: string, x: number, y: number): number {
  const col = BADGE_COLOR[label] ?? INK;
  const em = SZ.badge;
  const w = textWidth(label, em, 'B') + 12;
  const h = 18;
  cv.fillRect(x, y, w, h, col);
  drawTextTop(cv, label, x + 6, y + 1, em, WHITE, 'B');
  return w;
}

// Small coloured square carrying the badge meaning.
function drawBadgeDot(cv: Canvas, label: string, x: number, y: number, s = 10): void {
  cv.fillRect(x, y, s, s, BADGE_COLOR[label] ?? INK);
}

// ------------------------------------------------------------------- PNG ----
// CRC-32 (IEEE) for PNG chunks.
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

// Encode the canvas as a PNG. Palette (colour type 3) when the picture uses
// at most 256 colours. The anti-aliased text adds many blend colours, so the
// picture may fall back to truecolour — still deterministic.
function encodePNG(cv: Canvas): Buffer {
  const { w, h, px } = cv;
  // Collect every colour in first-appearance order. (An early version
  // stopped at 256 colours and mapped the rest to index 0 — wrong: the
  // anti-aliased text alone needs far more than 256 blend colours.)
  const index = new Map<number, number>();
  const palette: number[] = [];
  for (let i = 0; i < px.length; i += 3) {
    const c = (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!;
    if (!index.has(c)) {
      index.set(c, palette.length);
      palette.push(c);
    }
  }
  const usePalette = palette.length <= 256;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = usePalette ? 3 : 2; // colour type: 3 = palette, 2 = truecolour
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const chunks: Buffer[] = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)];
  if (usePalette) {
    const plte = Buffer.alloc(palette.length * 3);
    palette.forEach((c, i) => {
      plte[i * 3] = (c >> 16) & 0xff;
      plte[i * 3 + 1] = (c >> 8) & 0xff;
      plte[i * 3 + 2] = c & 0xff;
    });
    chunks.push(chunk('PLTE', plte));
  }
  // Raw scanlines, filter byte 0 (None) per row.
  const bpp = usePalette ? 1 : 3;
  const raw = Buffer.alloc(h * (1 + w * bpp));
  for (let y = 0; y < h; y++) {
    const ro = y * (1 + w * bpp);
    raw[ro] = 0;
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 3;
      if (usePalette) {
        const c = (px[si]! << 16) | (px[si + 1]! << 8) | px[si + 2]!;
        raw[ro + 1 + x] = index.get(c)!;
      } else {
        raw[ro + 1 + x * 3] = px[si]!;
        raw[ro + 1 + x * 3 + 1] = px[si + 1]!;
        raw[ro + 1 + x * 3 + 2] = px[si + 2]!;
      }
    }
  }
  chunks.push(chunk('IDAT', deflateSync(raw, { level: 9 })));
  chunks.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

// ------------------------------------------------------------- lead scenes ----
// Each lead scene is drawn inside a box (x, y, w, h) — flat vector-style
// shapes, no photographs. Scenes are 312x140 (ENGINE 18 revision); the
// headline sits below the scene, never inside it except for one small label.

// Lead 1 — Kyiv: dusk skyline, a damaged building with smoke, candles, a
// Ukrainian flag at half-mast.
function sceneKyiv(cv: Canvas, x: number, y: number, w: number, h: number): void {
  const sky = 0x2e3d55;
  const sky2 = 0x46587a;
  cv.fillRect(x, y, w, h, sky2);
  cv.fillRect(x, y + Math.floor(h * 0.55), w, h - Math.floor(h * 0.55), sky);
  // low sun
  cv.circle(x + Math.floor(w * 0.82), y + Math.floor(h * 0.38), 14, 0xd8a24a);
  // skyline silhouettes
  const bld = 0x1c2733;
  const heights = [0.42, 0.58, 0.48, 0.66, 0.52, 0.7, 0.46, 0.6];
  let bx = x;
  const bw = Math.floor(w / 8);
  for (let i = 0; i < 8; i++) {
    const bh = Math.floor(h * heights[i]!);
    cv.fillRect(bx + 2, y + h - bh, bw - 4, bh, bld);
    for (let wy = y + h - bh + 8; wy < y + h - 10; wy += 13) {
      for (let wx = bx + 7; wx < bx + bw - 9; wx += 12) {
        if ((wx + wy) % 3 === 0) cv.fillRect(wx, wy, 3, 4, 0xe8c96a);
      }
    }
    bx += bw;
  }
  // damaged building, front-left, broken roofline + smoke
  const cx0 = x + Math.floor(w * 0.07);
  const cy0 = y + h - Math.floor(h * 0.42);
  const cw = Math.floor(w * 0.3);
  const chh = Math.floor(h * 0.42);
  cv.fillRect(cx0, cy0, cw, chh, 0x3a3f46);
  cv.poly([[cx0, cy0], [cx0 + Math.floor(cw * 0.4), cy0 - 9], [cx0 + Math.floor(cw * 0.7), cy0], [cx0 + cw, cy0], [cx0 + cw, cy0 + chh], [cx0, cy0 + chh]], 0x2c3036);
  cv.circle(cx0 + Math.floor(cw * 0.55), cy0 - 13, 9, 0x8a8f96);
  cv.circle(cx0 + Math.floor(cw * 0.7), cy0 - 22, 12, 0x9aa0a8);
  cv.circle(cx0 + Math.floor(cw * 0.85), cy0 - 30, 9, 0x7e838a);
  // candles along the bottom
  const cy = y + h - 8;
  for (let i = 0; i < 12; i++) {
    const px = x + 12 + i * Math.floor((w - 24) / 12);
    cv.fillRect(px, cy - 9, 3, 9, 0xf3ead2);
    cv.triangle(px - 2, cy - 9, px + 5, cy - 9, px + 1, cy - 15, 0xe8a13a);
  }
  // flag at half-mast, right side
  const fx = x + w - 30;
  const fy = y + 6;
  cv.fillRect(fx, fy, 3, Math.floor(h * 0.6), 0xd8d3c4);
  cv.fillRect(fx + 3, fy + 18, 26, 8, 0x2f6db3);
  cv.fillRect(fx + 3, fy + 26, 26, 8, 0xe8c832);
}

// Lead 2 — Gambia: bright morning, a ballot drum with coloured marbles,
// a hand dropping a marble, crowd silhouettes.
function sceneGambia(cv: Canvas, x: number, y: number, w: number, h: number): void {
  const sky = 0x7fb3d5;
  const sky2 = 0xa8cfe8;
  cv.fillRect(x, y, w, h, sky2);
  cv.fillRect(x, y + Math.floor(h * 0.6), w, h - Math.floor(h * 0.6), 0xe8d9a8);
  // sun
  cv.circle(x + Math.floor(w * 0.86), y + 16, 12, 0xf2c230);
  // crowd silhouettes along the bottom
  for (let i = 0; i < 7; i++) {
    const px = x + 10 + i * Math.floor((w - 20) / 7);
    cv.circle(px + 7, y + h - 26, 7, 0x5a3a2e);
    cv.fillRect(px, y + h - 19, 15, 19, i % 2 ? 0x2e6b3a : 0xb3261e);
  }
  // ballot drum, centre-left
  const dx = x + Math.floor(w * 0.3);
  const dy = y + Math.floor(h * 0.18);
  const dw = Math.floor(w * 0.26);
  const dh = Math.floor(h * 0.62);
  cv.fillRect(dx, dy, dw, dh, 0x8a6a4a);
  cv.fillRect(dx, dy, dw, 9, 0x5a3a2e);
  cv.fillRect(dx, dy + dh - 9, dw, 9, 0x5a3a2e);
  // slot on top
  cv.fillRect(dx + Math.floor(dw / 2) - 12, dy - 3, 24, 6, 0x1a1a1a);
  // coloured marbles in a row on the drum
  const cols = [0xb3261e, 0x2e6b3a, 0x2f6db3, 0xe8c832, 0x7a4a8a];
  for (let i = 0; i < 5; i++) {
    cv.circle(dx + 12 + i * Math.floor((dw - 24) / 4), dy + Math.floor(dh / 2), 7, cols[i]!);
  }
  // a hand dropping a marble into the slot
  const hx = dx + Math.floor(dw / 2);
  cv.fillRect(hx - 3, dy - 20, 6, 18, 0xd8b89a);
  cv.circle(hx, dy - 24, 6, 0xe8c832);
  // a queue line of voters, right side
  for (let i = 0; i < 3; i++) {
    const px = x + Math.floor(w * 0.66) + i * 30;
    cv.circle(px + 7, y + 24, 7, 0xd8b89a);
    cv.fillRect(px, y + 32, 15, 24, [0x2e3d55, 0x5a3a2e, 0x3a5a3a][i]!);
  }
  // (No in-scene label: the drum, marbles and queue say it. A label at the
  // top-left would sit under the story-number chip, which is drawn after
  // the scene.)
}

// Lead 3 — Fort Hood: dawn sky, US flag at half-mast, a low courthouse
// building, a fence. Respectful, no violence shown.
function sceneFortHood(cv: Canvas, x: number, y: number, w: number, h: number): void {
  const sky = 0x8a94a0;
  const sky2 = 0xb8c0c8;
  cv.fillRect(x, y, w, h, sky2);
  cv.fillRect(x, y + Math.floor(h * 0.6), w, h - Math.floor(h * 0.6), 0x9a8a6a);
  // dawn glow
  cv.fillRect(x, y + Math.floor(h * 0.52), w, 5, 0xe8a24a);
  // courthouse silhouette, centre
  const bx = x + Math.floor(w * 0.3);
  const by = y + Math.floor(h * 0.3);
  const bw = Math.floor(w * 0.4);
  const bh = Math.floor(h * 0.5);
  cv.fillRect(bx, by, bw, bh, 0x4a4640);
  cv.triangle(bx - 6, by, bx + bw + 6, by, bx + Math.floor(bw / 2), by - 15, 0x33302c);
  for (let i = 0; i < 4; i++) cv.fillRect(bx + 12 + i * Math.floor((bw - 24) / 4), by + 12, 9, bh - 20, 0x8a8478);
  cv.fillRect(bx + Math.floor(bw / 2) - 7, by + bh - 18, 14, 18, 0x2c2c2c);
  // flagpole + US flag at half-mast, left side
  const fx = x + Math.floor(w * 0.12);
  cv.fillRect(fx, y + 6, 4, Math.floor(h * 0.78), 0xd8d3c4);
  cv.circle(fx + 2, y + 5, 3, 0xc9a227);
  const fy = y + 18;
  cv.fillRect(fx + 4, fy, 38, 20, 0xb3261e);
  for (let s = 0; s < 3; s++) cv.fillRect(fx + 4, fy + 3 + s * 6, 38, 3, 0xffffff);
  cv.fillRect(fx + 4, fy, 16, 10, 0x2e3d55);
  // fence across the front
  const fyy = y + h - 18;
  cv.hline(x + 6, fyy, w - 12, 0x2c2c2c, 3);
  for (let px = x + 14; px < x + w - 8; px += 28) cv.vline(px, fyy - 9, 18, 0x2c2c2c, 3);
  drawTextTop(cv, '1:17 P.M. CST', x + w - 116, y + 4, 16, INK, 'B');
}

function miniDoha(cv: Canvas, x: number, y: number): void {
  // Doha skyline at dusk: towers and a crescent
  cv.fillRect(x, y, 40, 40, 0x2e3d55);
  cv.circle(x + 30, y + 8, 5, 0xf2c230);
  const hs = [18, 28, 22, 32, 26];
  let bx = x + 2;
  for (let i = 0; i < 5; i++) {
    const bh = hs[i]!;
    cv.fillRect(bx, y + 40 - bh, 6, bh, 0xd8d3c4);
    for (let wy = y + 40 - bh + 3; wy < y + 36; wy += 5) cv.fillRect(bx + 1, wy, 2, 2, 0xe8c96a);
    bx += 7;
  }
  cv.fillRect(x, y + 38, 40, 2, 0xc9a227);
}

// ------------------------------------------------------------------- map ----
// Simplified flat world map (equirectangular, lon -180..180, lat 90..-60),
// drawn squashed to fit the band. Polygons are rough continent outlines.
type LonLat = [number, number];
const MAP_LAND: LonLat[][] = [
  // North America
  [[-168, 66], [-140, 70], [-125, 71], [-110, 72], [-95, 70], [-85, 70], [-75, 72], [-65, 62], [-55, 52], [-60, 46], [-70, 42], [-75, 35], [-80, 26], [-85, 30], [-90, 20], [-95, 18], [-105, 20], [-112, 24], [-120, 34], [-125, 42], [-130, 55], [-150, 60], [-165, 60]],
  // Greenland
  [[-45, 60], [-30, 68], [-20, 70], [-30, 76], [-45, 80], [-55, 76], [-58, 68], [-50, 62]],
  // South America
  [[-79, 9], [-70, 12], [-60, 8], [-52, 4], [-50, 0], [-42, -4], [-35, -9], [-39, -16], [-41, -23], [-48, -28], [-55, -35], [-62, -40], [-68, -50], [-70, -54], [-73, -44], [-72, -32], [-70, -20], [-76, -14], [-80, -4], [-81, 2]],
  // Africa
  [[-17, 15], [-15, 22], [-9, 30], [-5, 34], [2, 37], [11, 37], [20, 32], [30, 31], [34, 27], [38, 20], [43, 12], [51, 11], [46, 2], [41, -8], [37, -16], [33, -26], [28, -33], [19, -35], [15, -27], [12, -18], [13, -10], [9, -1], [8, 4], [2, 6], [-8, 4], [-14, 9], [-17, 13]],
  // Europe
  [[-10, 36], [-9, 43], [-2, 48], [-4, 50], [0, 51], [4, 53], [8, 56], [6, 58], [5, 60], [10, 62], [14, 66], [20, 70], [28, 71], [32, 70], [30, 66], [28, 60], [24, 58], [21, 55], [18, 54], [12, 54], [8, 57], [4, 52], [0, 49], [-5, 48], [-9, 43]],
  // United Kingdom
  [[-5, 50], [-3, 53], [-6, 56], [-3, 58], [0, 54], [1, 51]],
  // Asia
  [[30, 70], [45, 72], [60, 72], [75, 73], [90, 75], [110, 76], [130, 72], [150, 70], [165, 66], [178, 65], [170, 60], [160, 55], [150, 48], [142, 42], [135, 36], [128, 34], [122, 30], [118, 24], [110, 20], [106, 10], [100, 7], [96, 12], [92, 20], [88, 22], [83, 18], [78, 9], [74, 14], [70, 22], [64, 25], [58, 26], [54, 28], [50, 29], [46, 28], [42, 24], [38, 18], [35, 12], [32, 16], [31, 22], [33, 29], [36, 36], [30, 36], [27, 41], [28, 46], [30, 55], [30, 64]],
  // Japan
  [[130, 31], [134, 34], [138, 36], [141, 40], [142, 44], [140, 40], [136, 36], [131, 33]],
  // Australia
  [[113, 22], [114, 30], [116, 35], [122, 34], [129, 32], [134, 33], [138, 35], [142, 38], [147, 39], [150, 37], [153, 31], [150, 23], [146, 19], [142, 11], [136, 12], [131, 12], [127, 14], [122, 17], [117, 20]],
  // New Zealand
  [[167, 45], [173, 41], [178, 38], [175, 37], [172, 41]],
  // Indonesia + New Guinea (rough)
  [[95, 5], [100, 0], [105, -5], [110, -7], [116, -8], [122, -9], [128, -6], [134, -3], [140, -3], [141, -8], [136, -8], [130, -8], [124, -9], [118, -8], [112, -7], [106, -6], [100, 0]],
];

interface Pin { n: number; lon: number; lat: number; dx: number; dy: number }
// Label offsets keep the numbered circles from overlapping in the Gulf cluster.
const PINS: Pin[] = [
  { n: 1, lon: 30.5, lat: 50.4, dx: -31, dy: -10 }, // Kyiv
  { n: 2, lon: -16.6, lat: 13.4, dx: -19, dy: 13 }, // Banjul, Gambia
  { n: 3, lon: -97.8, lat: 31.1, dx: -12, dy: -14 }, // Fort Hood, Texas
  { n: 4, lon: 62.5, lat: 28.9, dx: 18, dy: -17 }, // Reko Diq
  { n: 5, lon: 51.5, lat: 25.3, dx: 19, dy: 21 }, // Doha
  { n: 6, lon: 56.3, lat: 25.1, dx: 32, dy: 15 }, // Fujairah
  { n: 8, lon: 119, lat: 26, dx: 3, dy: -18 }, // Fujian (story 8)
  { n: 9, lon: 34.5, lat: 31.5, dx: -31, dy: 16 }, // Gaza (story 9)
  { n: 10, lon: 46.7, lat: 24.6, dx: -32, dy: 29 }, // Riyadh (story 10)
  { n: 12, lon: 77.2, lat: 28.6, dx: 26, dy: -11 }, // Delhi (story 12)
  { n: 13, lon: -69.6, lat: 9.3, dx: 9, dy: 13 }, // Coromoto, Venezuela (story 13)
  { n: 14, lon: 34.6, lat: 47.5, dx: 15, dy: -12 }, // Zaporizhzhia NPP (story 14)
];

function drawMap(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.fillRect(x, y, w, h, SKY);
  const px = (lon: number): number => x + Math.round(((lon + 180) / 360) * w);
  const py = (lat: number): number => y + Math.round(((90 - lat) / 150) * h);
  for (const poly of MAP_LAND) {
    cv.poly(poly.map(([lo, la]) => [px(lo), py(la)] as [number, number]), LAND);
  }
  // graticule: equator, faint
  cv.hline(x, py(0), w, 0x8aa8b8, 1);
  for (const p of PINS) {
    const gx = px(p.lon);
    const gy = py(p.lat);
    const cx = gx + p.dx;
    const cy = gy + p.dy;
    cv.line(gx, gy, cx, cy, INK);
    cv.circle(gx, gy, 2, INK);
    cv.circle(cx, cy, 9, NAVY);
    cv.ring(cx, cy, 9, WHITE, 2);
    const num = String(p.n);
    const nw = textWidth(num, SZ.chip, 'B');
    drawText(cv, num, cx - nw / 2, cy + 6, SZ.chip, WHITE, 'B');
  }
}

// -------------------------------------------------------------- data ----
// Story numbering: leads 1-3, second tier 4-15, Doha strip 16, ALSO 17-46.
// Unique stories: 46 (16 pictured + 30 ALSO; ALSO 31-46 are genuinely new
// Saturday stories per NEW-STORIES.md, ENGINE 18 Revision 2).

// Cap-height ratio of Noto Sans (measured: cap 63px at em 88).
const CAP_RATIO = 0.716;
function capPx(em: number): number { return CAP_RATIO * em; }

interface Lead {
  n: number;
  h1: string;
  h2: string;
  body: string;
  why: string;
  source: string;
  badge: string;
  scene: (cv: Canvas, x: number, y: number, w: number, h: number) => void;
}

const LEADS: Lead[] = [
  {
    n: 1,
    h1: 'MISSILES HIT',
    h2: 'KYIV: 12 DEAD',
    body: '123 drones, 25 missiles downed; Kaniv dam road shut. 12 killed: 4 Kyiv + Kharkiv, 4 Zaporizhzhia, 2 Balabyne, 1 Rivne, 1 Izium.',
    why: 'WHY: Kyiv needs Patriot missiles.',
    source: 'Reuters, AP',
    badge: 'CONFIRMED',
    scene: sceneKyiv,
  },
  {
    n: 2,
    h1: 'GAMBIA VOTES',
    h2: 'BY MARBLE',
    body: '1,146,474 registered; 1,773 stations. Barrow seeks a third term vs Darboe and Bensouda; results due Sunday.',
    why: 'WHY: Term limits rejected in 2024.',
    source: 'AP, IEC',
    badge: 'CONFIRMED',
    scene: sceneGambia,
  },
  {
    n: 3,
    h1: 'FIRING SQUAD',
    h2: 'AT FORT HOOD',
    body: 'Nidal Hasan, 56, executed 1:17 p.m. CST by a 14-soldier squad. First military execution since 1961.',
    why: 'WHY: First firing squad since WWII.',
    source: 'Reuters, AP, Army',
    badge: 'CONFIRMED',
    scene: sceneFortHood,
  },
];

interface Box {
  n: number;
  h1: string;
  h2: string;
  body: string;
  source: string;
  badge: string;
}

const SECOND: Box[] = [
  { n: 4, h1: 'REKO DIQ SIEGE', h2: 'ENDS', body: '8 hostages killed; 16 dead', source: 'AP', badge: 'CONFIRMED' },
  { n: 5, h1: 'MI6: 600,000+', h2: 'KILLED', body: '50,000 killed or hurt a month', source: 'AP', badge: 'CONFIRMED' },
  { n: 6, h1: 'TANKER HIT OFF', h2: 'FUJAIRAH', body: '33 crew safe; fire put out', source: 'Reuters', badge: 'CONFIRMED' },
  { n: 7, h1: 'TIANWEN-2 GRABS', h2: 'ASTEROID SAMPLE', body: '3rd country to sample one', source: 'CNSA', badge: 'CONFIRMED' },
  { n: 8, h1: 'FUJIAN TUNNEL', h2: 'FIRE: 26 DEAD', body: 'First reported Sat', source: 'CCTV', badge: 'CONFIRMED' },
  { n: 9, h1: 'GAZA STORMS', h2: 'FLOOD 12 CAMPS', body: '4,000+ hit; WHO: 570', source: 'Al Jazeera', badge: 'CONFIRMED' },
  { n: 10, h1: 'HOUTHI MISSILE', h2: 'DOWNED', body: 'Drone downed; Farasan hit', source: 'Reuters', badge: 'CONFIRMED' },
  { n: 11, h1: 'BITCOIN BELOW', h2: '$42,000', body: 'Low $41,700; down 17% a day', source: 'CoinDesk', badge: 'CONFIRMED' },
  { n: 12, h1: 'PUTIN-MODI', h2: 'SUMMIT', body: 'Putin: oil flows on', source: 'AP', badge: 'CONFIRMED' },
  { n: 13, h1: 'MACHADO CONVOY', h2: 'STONED', body: 'No injuries; convoy went on', source: 'Reuters', badge: 'CONFIRMED' },
  { n: 14, h1: 'ZNPP REPAIR', h2: 'TRUCE', body: 'Crews fix 330 kV power line', source: 'IAEA', badge: 'CONFIRMED' },
  { n: 15, h1: 'SPICEJET', h2: 'GROUNDS ITSELF', body: 'Off 5-10 Dec; charters on', source: 'PTI', badge: 'CONFIRMED' },
];

interface AlsoItem { n: number; badge: string; text: string }

const ALSO: AlsoItem[] = [
  { n: 17, badge: 'CONFIRMED', text: 'Chelsea beat Liverpool 3-0 - LFC' },
  { n: 18, badge: 'CONFIRMED', text: 'Hadjar maiden F1 pole, 1:23.956 - F1' },
  { n: 19, badge: 'CONFIRMED', text: 'NROL-132 launches 21:00 UTC - SpaceX' },
  { n: 20, badge: 'OFFICIAL', text: 'Uganda bus crash kills 10 - Police' },
  { n: 21, badge: 'REPORTED', text: 'Tunisia sinking kills 23 - State radio' },
  { n: 22, badge: 'CLAIM', text: 'Iran: own F-16 downed its jet - CLAIM' },
  { n: 23, badge: 'CONFIRMED', text: "Huang: 'I do not recall' 138 times - AP" },
  { n: 24, badge: 'CONFIRMED', text: 'Chess rest day; Sindarov 5.5-3.5 - FIDE' },
  { n: 25, badge: 'CONFIRMED', text: "Hanukkah's second candle lit - Calendar" },
  { n: 26, badge: 'CONFIRMED', text: 'World Soil Day marked worldwide - UN' },
  { n: 27, badge: 'CONFIRMED', text: 'International Volunteer Day - UN' },
  { n: 28, badge: 'CONFIRMED', text: 'Meloni speaks at Atreju - Euronews' },
  { n: 29, badge: 'CONFIRMED', text: 'Bolivia diesel strike, day 6 - Al Jazeera' },
  { n: 30, badge: 'CONFIRMED', text: 'Qassem vows more protests - Reuters' },
  { n: 31, badge: 'CONFIRMED', text: 'Nigeria Plateau attacks kill 62 - Reuters' },
  { n: 32, badge: 'CONFIRMED', text: "Iceland reach first Women's World Cup - Reuters" },
  { n: 33, badge: 'CONFIRMED', text: 'Coalition vows decisive reply to Houthis - Reuters' },
  { n: 34, badge: 'CONFIRMED', text: 'France halves Russian tourist visas - France 24' },
  { n: 35, badge: 'CONFIRMED', text: 'AfD seeks first state premier in Saxony - Reuters' },
  { n: 36, badge: 'CONFIRMED', text: 'Belgium PM calls Monday budget talks - Reuters' },
  { n: 37, badge: 'CONFIRMED', text: 'Greece tax portal offline 3h after hack - BBC' },
  { n: 38, badge: 'CONFIRMED', text: 'Nauru orders HIV tests for Fiji arrivals - AFP' },
  { n: 39, badge: 'CONFIRMED', text: 'Sixers win WBBL by 1 wicket, 1 ball left - CA' },
  { n: 40, badge: 'OFFICIAL', text: 'West states: Rwanda out of Congo - State Dept' },
  { n: 41, badge: 'CONFIRMED', text: 'China water-cannons PCG ship off Ilocos - PCG' },
  { n: 42, badge: 'CONFIRMED', text: 'Korea, Mercosur resume FTA talks - Yonhap' },
  { n: 43, badge: 'OFFICIAL', text: 'New Asia Forum ends with $194bn pipeline - NAF' },
  { n: 44, badge: 'CONFIRMED', text: 'Man Utd end winless run, beat Coventry 3-1 - PL' },
  { n: 45, badge: 'CONFIRMED', text: 'Raphinha hits 100th as Barca win 4-1 - LaLiga' },
  { n: 46, badge: 'OFFICIAL', text: 'Sydney cools to 27C after 41C Friday - BoM' },
];

const UTC_TIMES: string[] = [
  '03:59 Tianwen-2 asteroid sample',
  '08:00 Gambia polls open',
  '19:17 Fort Hood execution',
  '17:00 Gambia polls close',
  '21:00 NROL-132 launches',
  '23:05 Fri Bitcoin low $41,700',
  '15:50 Fri Fujian tunnel fire starts (23:50 local)',
];

const FOOTER_LINES: string[] = [
  'DATE CHECK \u2014 Every story above happened or was first reported on Sat 5 Dec 2026.',
  'RULE: event or first report counts, any time zone.',
  'FUJIAN FIRE + PUTIN-MODI ARE Saturday stories: first reported Sat / held Sat.',
  'LEFT OUT \u2014 US jobs -6,000, F-16 crash, Sarov blast, Lebanon grenade, Lagarde, Bolton,',
  'Lukoil licence, KZN storm, King Charles AI rules, Cuba leaflet plane, RBI 6.00%,',
  'Papua 64, Hormuz 3-tanker claim (all 4 Dec); Mauritania boat (1 Dec); Kyiv mall,',
  'Nvidia hearing, El Nino, India bills, Corum quake, Nepal toll, Kim, Epstein Act II',
  '(3 Dec or earlier). CONFIRMED 2+ outlets \u00b7 OFFICIAL authority \u00b7 REPORTED one outlet',
  'CLAIM one side. ALSO numbers coloured by badge. STILL UNKNOWN: Gambia result.',
];

// ---------------------------------------------------------------- layout ----
// Bands are laid out top to bottom; each height is computed from the actual
// wrapped line counts at the sizes in SZ, so the table printed on stderr is
// the ground truth for the fit. Total must be <= 1024.
const MX = 8; // side margin
const CW = W - 2 * MX; // content width

function drawMasthead(cv: Canvas, y0: number): number {
  // Date: ExtraCondensed Bold, baseline placed so the cap height sits under
  // the rule with a small gap. Cap height at em 90 is ~64px.
  const dateBase = y0 + 40 + 8 + capPx(SZ.mastDate);
  const h = Math.ceil(dateBase + 8 - y0);
  cv.fillRect(0, y0, W, h, NAVY);
  // Title, top-left; count + sourcing lines, top-right.
  const titleTop = y0 + 4;
  drawTextTop(cv, 'THE WORLD IN ONE DAY', MX, titleTop, SZ.mastTitle, WHITE, 'B');
  const right1 = '46 DATED STORIES \u00b7 13 REGIONS';
  const right2 = 'EVERY STORY SOURCED + BADGED';
  drawTextTop(cv, right1, W - MX - textWidth(right1, SZ.leadSrc, 'B'), titleTop + 2, SZ.leadSrc, GOLD, 'B');
  drawTextTop(cv, right2, W - MX - textWidth(right2, SZ.leadSrc, 'B'), titleTop + 20, SZ.leadSrc, 0xd8d3c4, 'B');
  cv.hline(MX, y0 + 40, CW, GOLD, 2);
  drawText(cv, 'SATURDAY 5 DECEMBER 2026', MX, dateBase, SZ.mastDate, WHITE, 'D');
  return h;
}

// Lead scene height (ENGINE 18 §7c: >= 140).
const LEAD_SCENE_H = 140;

function leadBodyLines(lead: Lead): number {
  return wrapText(lead.body, 312, SZ.leadBody, 'R', 0.85).length;
}

function drawLeads(cv: Canvas, y0: number): number {
  const colW = 340;
  const sceneW = 312;
  const headPitch = PITCH.caps(SZ.leadHead);
  const bodyPitch = 19;
  const maxBody = Math.max(...LEADS.map(leadBodyLines));
  // scene + headline (2 lines) + body + WHY + source/badge. The trailing
  // gaps leave the WHY/source lines' descenders inside the band (source
  // baseline sits 5px above the band bottom, descenders end ~1px above it).
  const bandH = LEAD_SCENE_H + 2 + capPx(SZ.leadHead) + headPitch + 4
    + maxBody * bodyPitch + 2 + PITCH.body(SZ.leadBody) + 4 + 18 + 5;
  for (let i = 0; i < 3; i++) {
    const lead = LEADS[i]!;
    const x0 = MX + i * colW;
    const tx = x0 + 8;
    // scene
    lead.scene(cv, tx, y0, sceneW, LEAD_SCENE_H);
    cv.rect(tx, y0, sceneW, LEAD_SCENE_H, INK, 1);
    // story-number chip, top-left corner of the scene
    cv.fillRect(tx, y0, 24, 24, NAVY);
    drawTextTop(cv, String(lead.n), tx + 8, y0 + 4, SZ.chip, WHITE, 'B');
    // headline, 2 lines, placed by cap height under the scene
    const h1Base = y0 + LEAD_SCENE_H + 2 + capPx(SZ.leadHead);
    drawText(cv, lead.h1, tx, h1Base, SZ.leadHead, INK, 'B');
    drawText(cv, lead.h2, tx, h1Base + headPitch, SZ.leadHead, INK, 'B');
    // body
    const bodyTop = y0 + LEAD_SCENE_H + 2 + capPx(SZ.leadHead) + headPitch + 4;
    const afterBody = drawBlock(cv, lead.body, tx, bodyTop, sceneW, SZ.leadBody, bodyPitch, INK, 'R', 0.85);
    // WHY line (fixed to the band bottom, so all three leads align)
    const whyTop = y0 + bandH - 5 - 18 - 4 - PITCH.body(SZ.leadBody);
    drawTextTop(cv, lead.why, tx, whyTop, SZ.leadBody, 0x5a2e22, 'B');
    // source + badge, band bottom
    const srcTop = y0 + bandH - 5 - 18;
    drawTextTop(cv, lead.source, tx, srcTop, SZ.leadSrc, MUTED, 'R');
    drawBadge(cv, lead.badge, tx + textWidth(lead.source, SZ.leadSrc, 'R') + 8, srcTop);
    void afterBody;
  }
  return bandH;
}

// Second tier: 6 columns x 2 rows, no mini illustrations (the 140px lead
// scenes + map carry the pictures; 12 minis would cost a third row).
const BOX_COLS = 6;
const BOX_GUTTER = 8;
const BOX_W = Math.floor((CW - (BOX_COLS - 1) * BOX_GUTTER) / BOX_COLS);
const BOX_TX = BOX_W - 12; // text width inside a box
const BOX_SQ = 0.72; // condensed setting for box headlines

function boxHeadLines(b: Box): number {
  // Headlines are indented past the number chip on every line, so they wrap
  // to the indented width — wrapping to the full width clipped them at the
  // box edge (the next box's background painted over the overflow).
  const chipW = b.n >= 10 ? 24 : 20;
  return wrapText(b.h1 + ' ' + b.h2, BOX_TX - chipW - 4, SZ.boxHead, 'B', BOX_SQ).length;
}
function boxBodyLines(b: Box): number {
  return wrapText(b.body, BOX_TX, SZ.boxBody, 'R', 0.8).length;
}

function drawSecondTier(cv: Canvas, y0: number): number {
  // Headlines are all-caps (no descenders), so a 15px pitch is safe at
  // em 18. Row height = top pad 4 + headline + gap 4 + body + gap 4 +
  // source line 22 + bottom pad 4, so the source line's descenders sit
  // inside the row instead of hanging into the next row.
  const headPitch = 15;
  const bodyPitch = 19;
  const rows: Box[][] = [SECOND.slice(0, 6), SECOND.slice(6, 12)];
  const rowH = rows.map((row) => {
    const hl = Math.max(...row.map(boxHeadLines));
    const bl = Math.max(...row.map(boxBodyLines));
    return hl * headPitch + bl * bodyPitch + 38;
  });
  let y = y0;
  for (let r = 0; r < 2; r++) {
    const row = rows[r]!;
    const rh = rowH[r]!;
    for (let c = 0; c < 6; c++) {
      const b = row[c]!;
      const x0 = MX + c * (BOX_W + BOX_GUTTER);
      cv.fillRect(x0, y, BOX_W, rh, CREAM2);
      cv.rect(x0, y, BOX_W, rh, LINE, 1);
      const tx = x0 + 6;
      // story-number chip + headline (headline wraps h1+h2 as one block)
      const chipW = b.n >= 10 ? 24 : 20;
      cv.fillRect(tx, y + 4, chipW, 20, NAVY);
      drawTextTop(cv, String(b.n), tx + Math.floor((chipW - textWidth(String(b.n), SZ.chip, 'B')) / 2), y + 7, SZ.chip, WHITE, 'B');
      const headTop = y + 4;
      const headLines = wrapText(b.h1 + ' ' + b.h2, BOX_TX - chipW - 4, SZ.boxHead, 'B', BOX_SQ);
      let hb = headTop + capPx(SZ.boxHead);
      for (const ln of headLines) {
        drawText(cv, ln, tx + chipW + 4, hb, SZ.boxHead, INK, 'B', BOX_SQ);
        hb += headPitch;
      }
      // body, below the headline block
      const bodyTop = headTop + headLines.length * headPitch + 4;
      drawBlock(cv, b.body, tx, bodyTop, BOX_TX, SZ.boxBody, bodyPitch, INK, 'R', 0.8);
      // source line at the row bottom: dot + source (left), badge word (right).
      // Top is 26px above the row bottom so the 16px text's descenders end
      // ~4px above it instead of hanging into the next row. The whole line
      // is squeezed to 0.78: the longest source ("Al Jazeera", 73px) plus the
      // badge word ("CONFIRMED", 97px) is 170px against 137px available,
      // so at full width they ran together ("ReuteCONFIRMED").
      const srcSq = 0.78;
      const sy = y + rh - 26;
      drawBadgeDot(cv, b.badge, tx, sy + 3, 8);
      drawTextTop(cv, b.source, tx + 12, sy, SZ.boxSrc, MUTED, 'R', srcSq);
      const bw = textWidth(b.badge, SZ.boxSrc, 'B', srcSq);
      drawTextTop(cv, b.badge, x0 + BOX_W - 6 - bw, sy, SZ.boxSrc, BADGE_COLOR[b.badge]!, 'B', srcSq);
    }
    y += rh;
  }
  return y - y0;
}

function drawDoha(cv: Canvas, y0: number): number {
  // Two lines: headline, then body + source + badge on one line. The old
  // 40px strip stacked three 16-18px lines and the source's descenders hung
  // 14px into the map band, colliding with its heading.
  const h = 51;
  cv.fillRect(MX, y0, CW, h, CREAM2);
  cv.rect(MX, y0, CW, h, LINE, 1);
  miniDoha(cv, MX + 4, y0 + 5);
  const tx = MX + 52;
  drawTextTop(cv, '16. DOHA FORUM OPENS \u2014 6,750 FROM 126 NATIONS', tx, y0 + 2, SZ.dohaHead, INK, 'B');
  const bodyBase = y0 + 26 + 19.4;
  drawText(cv, 'Emir gives the Doha Forum Award to UN chief Guterres.', tx, bodyBase, SZ.dohaBody, INK, 'R');
  const srcX = tx + textWidth('Emir gives the Doha Forum Award to UN chief Guterres.', SZ.dohaBody, 'R') + 12;
  drawBadgeDot(cv, 'CONFIRMED', srcX, y0 + 29, 8);
  drawText(cv, 'QNA, AP', srcX + 12, bodyBase, SZ.boxSrc, MUTED, 'R');
  const bw = textWidth('CONFIRMED', SZ.boxSrc, 'B');
  drawText(cv, 'CONFIRMED', MX + CW - 6 - bw, bodyBase, SZ.boxSrc, GREEN, 'B');
  return h;
}

function drawMapBand(cv: Canvas, y0: number): number {
  const mapW = 552;
  const mapH = 61;
  const headTop = y0 + 2;
  drawTextTop(cv, 'WHERE IT HAPPENED \u2014 PINS = STORY NUMBERS', MX, headTop, SZ.mapHead, INK, 'B');
  const mapTop = headTop + PITCH.caps(SZ.mapHead) + 4;
  cv.rect(MX, mapTop, mapW, mapH, INK, 1);
  drawMap(cv, MX + 1, mapTop + 1, mapW - 2, mapH - 2);
  const keyTop = mapTop + mapH + 4;
  drawTextTop(cv, '1 KYIV  2 BANJUL  3 FORT HOOD  4 REKO DIQ  5 DOHA  6 FUJAIRAH  8 FUJIAN', MX, keyTop, SZ.mapKey, MUTED, 'R');
  drawTextTop(cv, '9 GAZA  10 RIYADH  12 DELHI  13 COROMOTO  14 ZAPORIZHZHIA', MX, keyTop + 16, SZ.mapKey, MUTED, 'R');
  // UTC timeline, right column: two chronological columns (left 03:59 /
  // 08:00 / 17:00, right 19:17 / 21:00 / 23:05 Fri) plus the long Friday
  // Fujian entry full-width on its own row. Times are the v1 values with
  // only the two §7 corrections applied.
  const ux = MX + mapW + 16;
  drawTextTop(cv, 'SATURDAY IN UTC', ux, headTop, SZ.mapHead, INK, 'B');
  const utcTop = mapTop;
  const utcPitch = PITCH.small(SZ.utc);
  const utcColW = Math.floor((W - MX - ux) / 2);
  const leftCol = [UTC_TIMES[0]!, UTC_TIMES[1]!, UTC_TIMES[3]!];
  const rightCol = [UTC_TIMES[2]!, UTC_TIMES[4]!, UTC_TIMES[5]!];
  leftCol.forEach((t, i) => drawTextTop(cv, t, ux, utcTop + i * utcPitch, SZ.utc, INK, 'R', 0.88));
  rightCol.forEach((t, i) => drawTextTop(cv, t, ux + utcColW, utcTop + i * utcPitch, SZ.utc, INK, 'R', 0.88));
  drawTextTop(cv, UTC_TIMES[6]!, ux, utcTop + 3 * utcPitch, SZ.utc, INK, 'R');
  const mapBottom = keyTop + 16 + PITCH.small(SZ.mapKey);
  const utcBottom = utcTop + 4 * utcPitch;
  return Math.max(mapBottom, utcBottom) - y0;
}

function drawAlso(cv: Canvas, y0: number): number {
  const cols = 4;
  const gutter = 8;
  const colW = Math.floor((CW - (cols - 1) * gutter) / cols);
  // ALSO squeeze 0.60 (was 0.56 in Revision 2): the 16 new ALSO one-liners
  // (Revision 2) are longer than the duplicates they replace — the longest
  // line measures 297px at 0.7 vs a 246px column, so 0.7 overlaps the next
  // column. At 0.60 the longest line is ~238px and every line fits its
  // column. Font size stays 16 (the §7 floor); only horizontal condensation
  // changes, uniformly across the whole ALSO list.
  const sq = 0.60;
  const pitch = PITCH.tight;
  const perCol = Math.ceil(ALSO.length / cols);
  const headTop = y0 + 2;
  drawTextTop(cv, 'ALSO ON SATURDAY \u2014 30 MORE DATED STORIES', MX, headTop, SZ.alsoHead, INK, 'B');
  const listTop = headTop + PITCH.caps(SZ.alsoHead) + 2;
  let maxRows = 0;
  for (let c = 0; c < cols; c++) {
    const items = ALSO.slice(c * perCol, (c + 1) * perCol);
    const x = MX + c * (colW + gutter);
    items.forEach((item, r) => {
      const t = listTop + r * pitch;
      const num = `${item.n}.`;
      const nx = drawTextTop(cv, num, x, t, SZ.also, BADGE_COLOR[item.badge]!, 'B', sq);
      drawTextTop(cv, ' ' + item.text, nx, t, SZ.also, INK, 'R', sq);
    });
    maxRows = Math.max(maxRows, items.length);
  }
  return listTop + maxRows * pitch - y0;
}

function drawFooter(cv: Canvas, y0: number): number {
  const h = H - y0;
  cv.fillRect(0, y0, W, h, NAVY);
  // The DATE CHECK text, reflowed as one paragraph across the full width
  // (same words, same order as v1 — only the line breaks change).
  const para = FOOTER_LINES.join(' ');
  const lines = wrapText(para, CW, SZ.foot, 'R', 0.8);
  const pitch = PITCH.tight;
  lines.forEach((ln, i) => {
    drawTextTop(cv, ln, MX, y0 + 6 + i * pitch, SZ.foot, WHITE, 'R', 0.8);
  });
  return h;
}

// ------------------------------------------------------------------ main ----
function main(): void {
  const cv = new Canvas(W, H, PAPER);
  const table: Array<[string, number, number]> = [];
  let y = 0;
  const band = (name: string, fn: (c: Canvas, y: number) => number): void => {
    const y0 = y;
    const h = Math.round(fn(cv, y0));
    y += h;
    table.push([name, y0, y]);
  };
  band('masthead', drawMasthead);
  band('leads', drawLeads);
  band('second tier', drawSecondTier);
  band('doha', drawDoha);
  band('map+utc', drawMapBand);
  band('also', drawAlso);
  band('footer', drawFooter);
  for (const [name, y0, y1] of table) console.error(`band ${name}: ${y0}-${y1} (${y1 - y0})`);
  console.error(`TOTAL HEIGHT ${y} / ${H}  leadBodyLines=[${LEADS.map(leadBodyLines).join(',')}] boxHeadLines max=${Math.max(...SECOND.map(boxHeadLines))} boxBodyLines max=${Math.max(...SECOND.map(boxBodyLines))}`);
  const png = encodePNG(cv);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), png);
  console.log(`wrote ${png.length} bytes, ${W}x${H}`);
}

main();
