/* ============================================================================
 * patterns.js — DALMAFENCE Laser-Cut Fence Pattern Library (TIPOVI 1–11)
 *
 * Each pattern defines normalized closed cutout loops in [0..1, 0..1]
 * inside the safe laser-cut zone of the folded sheet-metal cassette panel
 * (45 mm solid perimeter frame around the front face).
 *
 * All 11 presets (Tip 1 – Tip 11) scale parametrically to any panel width
 * DLIM and height HLIM driven by the SolidWorks assembly equations!
 * ========================================================================== */
(function (global) {
  'use strict';

  function rect(x, y, w, h) {
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  }

  function roundedRect(x, y, w, h, r, segs = 4) {
    const rr = Math.min(r, w * 0.45, h * 0.45);
    if (rr < 0.002) return rect(x, y, w, h);
    const pts = [];
    const corners = [
      { cx: x + w - rr, cy: y + rr, a0: -Math.PI / 2, a1: 0 },
      { cx: x + w - rr, cy: y + h - rr, a0: 0, a1: Math.PI / 2 },
      { cx: x + rr, cy: y + h - rr, a0: Math.PI / 2, a1: Math.PI },
      { cx: x + rr, cy: y + rr, a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    for (const c of corners) {
      for (let i = 0; i <= segs; i++) {
        const a = c.a0 + (c.a1 - c.a0) * (i / segs);
        pts.push([+(c.cx + Math.cos(a) * rr).toFixed(4), +(c.cy + Math.sin(a) * rr).toFixed(4)]);
      }
    }
    return pts;
  }

  function circle(cx, cy, rx, ry, segs = 16) {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([+(cx + Math.cos(a) * rx).toFixed(4), +(cy + Math.sin(a) * ry).toFixed(4)]);
    }
    return pts;
  }

  function poly(coords) {
    return coords.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);
  }

  // TIP 1 — Horizontalni razigrani prorezi (matches live 1.SLDPRT viewport!)
  function buildTip1() {
    const loops = [];
    const rows = 9;
    const rowH = 1 / rows;
    const slotH = rowH * 0.34;
    const layouts = [
      [[0.02, 0.24], [0.34, 0.22], [0.64, 0.33]],
      [[0.08, 0.30], [0.48, 0.18], [0.74, 0.24]],
      [[0.02, 0.16], [0.26, 0.34], [0.68, 0.28]],
      [[0.12, 0.24], [0.44, 0.28], [0.80, 0.18]],
      [[0.03, 0.32], [0.43, 0.20], [0.70, 0.27]],
      [[0.06, 0.20], [0.34, 0.30], [0.72, 0.24]],
      [[0.02, 0.28], [0.38, 0.24], [0.69, 0.29]],
      [[0.10, 0.22], [0.40, 0.32], [0.79, 0.19]],
      [[0.02, 0.26], [0.36, 0.26], [0.68, 0.30]],
    ];
    for (let r = 0; r < rows; r++) {
      const cy = (r + 0.5) * rowH - slotH / 2;
      for (const [x, w] of layouts[r % layouts.length]) {
        loops.push(rect(x, cy, w, slotH));
      }
    }
    return loops;
  }

  // TIP 2 — Moderne lamele (čiste horizontalne linije)
  function buildTip2() {
    const loops = [];
    const rows = 10;
    const gap = 0.036;
    const slotH = (1 - gap * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      const y = gap + r * (slotH + gap);
      loops.push(roundedRect(0.02, y, 0.455, slotH, 0.008, 3));
      loops.push(roundedRect(0.525, y, 0.455, slotH, 0.008, 3));
    }
    return loops;
  }

  // TIP 3 — Dijagonalni geometrijski trokuti (Architectural Facets)
  function buildTip3() {
    const loops = [];
    const cols = 7, rows = 4;
    const cw = 1 / cols, ch = 1 / rows;
    const padX = cw * 0.12, padY = ch * 0.14;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const x0 = c * cw, y0 = r * ch;
        const flip = (c + r) % 2 === 0;
        if (flip) {
          loops.push(poly([[x0 + padX, y0 + padY], [x0 + cw - padX * 1.4, y0 + padY], [x0 + padX, y0 + ch - padY * 1.4]]));
          loops.push(poly([[x0 + cw - padX, y0 + ch - padY], [x0 + padX * 1.4, y0 + ch - padY], [x0 + cw - padX, y0 + padY * 1.4]]));
        } else {
          loops.push(poly([[x0 + padX, y0 + ch - padY], [x0 + cw - padX * 1.4, y0 + ch - padY], [x0 + padX, y0 + padY * 1.4]]));
          loops.push(poly([[x0 + cw - padX, y0 + padY], [x0 + padX * 1.4, y0 + padY], [x0 + cw - padX, y0 + ch - padY * 1.4]]));
        }
      }
    }
    return loops;
  }

  // TIP 4 — 3D Kubusi / Heksagonalna saća (Hexagon HoneyComb)
  function buildTip4() {
    const loops = [];
    const cols = 8, rows = 4;
    const dx = 1 / (cols + 0.5);
    const dy = 1 / (rows + 0.35);
    const rx = dx * 0.39;
    const ry = dy * 0.43;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + (r % 2 === 0 ? 0.52 : 1.02)) * dx;
        const cy = (r + 0.65) * dy;
        if (cx - rx < 0.015 || cx + rx > 0.985 || cy - ry < 0.02 || cy + ry > 0.98) continue;
        const hex = [];
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 6) + (k * Math.PI) / 3;
          hex.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
        }
        loops.push(poly(hex));
      }
    }
    return loops;
  }

  // TIP 5 — Mediteranski valoviti krugovi (Perforated Circles)
  function buildTip5() {
    const loops = [];
    const cols = 10, rows = 5;
    const dx = 1 / cols, dy = 1 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * dx;
        const cy = (r + 0.5) * dy;
        const wave = 0.5 + 0.5 * Math.sin((c / cols) * Math.PI * 2 + (r / rows) * Math.PI);
        const rad = 0.18 + 0.17 * wave;
        loops.push(circle(cx, cy, dx * rad * 0.95, dy * rad * 1.45, 14));
      }
    }
    return loops;
  }

  // TIP 6 — Organski Voronoi / Koralj (Dalmacija Organic)
  function buildTip6() {
    const cells = [
      [[0.03,0.06],[0.15,0.04],[0.19,0.22],[0.11,0.34],[0.03,0.26]],
      [[0.21,0.05],[0.36,0.04],[0.39,0.19],[0.27,0.27],[0.20,0.18]],
      [[0.41,0.04],[0.58,0.05],[0.60,0.24],[0.46,0.28],[0.40,0.16]],
      [[0.62,0.04],[0.78,0.06],[0.81,0.21],[0.69,0.30],[0.61,0.20]],
      [[0.82,0.05],[0.97,0.06],[0.97,0.28],[0.86,0.31],[0.81,0.18]],
      [[0.03,0.35],[0.14,0.39],[0.21,0.58],[0.12,0.68],[0.03,0.60]],
      [[0.19,0.32],[0.34,0.28],[0.41,0.48],[0.31,0.62],[0.21,0.50]],
      [[0.39,0.32],[0.55,0.31],[0.61,0.52],[0.48,0.63],[0.38,0.50]],
      [[0.61,0.34],[0.76,0.31],[0.82,0.51],[0.71,0.64],[0.60,0.51]],
      [[0.82,0.35],[0.97,0.34],[0.97,0.61],[0.85,0.63],[0.80,0.48]],
      [[0.03,0.69],[0.16,0.72],[0.22,0.94],[0.03,0.95]],
      [[0.21,0.67],[0.38,0.66],[0.42,0.94],[0.24,0.95]],
      [[0.43,0.68],[0.59,0.65],[0.63,0.95],[0.45,0.94]],
      [[0.64,0.68],[0.79,0.67],[0.82,0.94],[0.65,0.95]],
      [[0.83,0.68],[0.97,0.67],[0.97,0.95],[0.84,0.94]],
    ];
    return cells.map(poly);
  }

  // TIP 7 — Dijamantna romb rešetka (Diamond Lattice)
  function buildTip7() {
    const loops = [];
    const cols = 9, rows = 4;
    const dx = 1 / cols, dy = 1 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * dx;
        const cy = (r + 0.5) * dy;
        const rx = dx * 0.36, ry = dy * 0.38;
        loops.push(poly([[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]]));
      }
    }
    return loops;
  }

  // TIP 8 — L-Kvadrat / Labirint blokovi (Modern Squares)
  function buildTip8() {
    const loops = [];
    const cols = 8, rows = 4;
    const dx = 1 / cols, dy = 1 / rows;
    const gapX = dx * 0.14, gapY = dy * 0.16;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * dx + gapX, y = r * dy + gapY;
        const w = dx - 2 * gapX, h = dy - 2 * gapY;
        if ((c + r) % 3 === 0) {
          loops.push(rect(x, y, w * 0.44, h));
          loops.push(rect(x + w * 0.56, y, w * 0.44, h));
        } else if ((c + r) % 3 === 1) {
          loops.push(rect(x, y, w, h * 0.44));
          loops.push(rect(x, y + h * 0.56, w, h * 0.44));
        } else {
          loops.push(rect(x, y, w, h));
        }
      }
    }
    return loops;
  }

  // TIP 9 — Dijagonalne zrake / Sunburst pruge (Slanted Louvers)
  function buildTip9() {
    const loops = [];
    const count = 11;
    const step = 0.88 / count;
    const w = step * 0.48;
    const skew = 0.10;
    for (let i = 0; i < count; i++) {
      const x0 = 0.02 + i * step;
      loops.push(poly([
        [x0, 0.04],
        [x0 + w, 0.04],
        [x0 + w + skew, 0.96],
        [x0 + skew, 0.96],
      ]));
    }
    return loops;
  }

  // TIP 10 — Vertikalne ritmičke letvice (Vertical Barcode)
  function buildTip10() {
    const loops = [];
    const cols = 14;
    const dx = 0.96 / cols;
    const widths = [0.42, 0.62, 0.34, 0.56, 0.48, 0.64, 0.38];
    const splits = [0.42, 0.62, 0.32, 0.55, 0.46, 0.66, 0.36];
    for (let c = 0; c < cols; c++) {
      const w = dx * widths[c % widths.length];
      const x = 0.02 + c * dx + (dx - w) / 2;
      const sp = splits[c % splits.length];
      loops.push(rect(x, 0.04, w, sp - 0.08));
      loops.push(rect(x, sp + 0.04, w, 0.92 - sp));
    }
    return loops;
  }

  // TIP 11 — Maslina / Mediteransko lišće (Botanical Leaves)
  function buildTip11() {
    const loops = [];
    const cols = 6, rows = 4;
    const dx = 1 / cols, dy = 1 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * dx;
        const cy = (r + 0.5) * dy;
        const dir = (c + r) % 2 === 0 ? 1 : -1;
        const lx = dx * 0.36;
        const ly = dy * 0.36;
        loops.push(poly([
          [cx - lx * 0.85, cy - dir * ly * 0.65],
          [cx - lx * 0.15, cy - dir * ly * 0.95],
          [cx + lx * 0.85, cy + dir * ly * 0.65],
          [cx + lx * 0.15, cy + dir * ly * 0.95],
        ]));
      }
    }
    return loops;
  }

  const CATALOG = [
    ...(global.SMF && global.SMF.DxfPattern && global.SMF.DxfPattern.BUILTIN_DEZEN_1
      ? [global.SMF.DxfPattern.BUILTIN_DEZEN_1]
      : []),
    { id: '1',  name: 'Linear Stagger',   descHr: 'Razigrani horizontalni prorezi (SW Tip 1)',    loops: buildTip1() },
    { id: '2',  name: 'Modern Lamele',    descHr: 'Dvoredne čiste horizontalne lamele',           loops: buildTip2() },
    { id: '3',  name: 'Geo Trokuti',      descHr: 'Arhitektonska dijagonalna geometrija',         loops: buildTip3() },
    { id: '4',  name: 'Hexagon Saća',     descHr: 'Šesterokutni moderni paneli',                  loops: buildTip4() },
    { id: '5',  name: 'Valoviti Krugovi', descHr: 'Perforirani ritmični krugovi',                 loops: buildTip5() },
    { id: '6',  name: 'Koralj Organic',   descHr: 'Organski Voronoi mediteranski uzorak',         loops: buildTip6() },
    { id: '7',  name: 'Dijamant Romb',    descHr: 'Klasična moderna romb rešetka',                loops: buildTip7() },
    { id: '8',  name: 'Kvadrat Blok',     descHr: 'Geometrijski L-kvadrati i blokovi',            loops: buildTip8() },
    { id: '9',  name: 'Kose Pruge',       descHr: 'Dinamične dijagonalne zrake',                  loops: buildTip9() },
    { id: '10', name: 'Vertikal Ritam',   descHr: 'Vertikalne ritmičke letvice (Barcode)',        loops: buildTip10() },
    { id: '11', name: 'Maslina List',     descHr: 'Stilizirani mediteranski listovi',             loops: buildTip11() },
  ];

  // Compute approximate open area % for thumbnail badges
  function polyArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      a += x1 * y2 - x2 * y1;
    }
    return Math.abs(a) * 0.5;
  }
  for (const p of CATALOG) {
    if (p.kind === 'dxf_mm') {
      let sum = 0;
      for (const lp of (p.holesMm || [])) sum += polyArea(lp);
      p.openAreaPct = Math.round(Math.min(82, (sum / Math.max(1, (p.w || 2000) * (p.h || 1000))) * 100));
    } else {
      let sum = 0;
      for (const lp of (p.loops || [])) sum += polyArea(lp);
      p.openAreaPct = Math.round(Math.min(80, sum * 100));
    }
  }

  // In-memory runtime cache synced from Cloudflare KV (/api/patterns) or localStorage
  let runtimeCustomPatterns = null;
  let runtimePublishedIds = null;

  function setRuntimeStore(customPatterns, publishedIds) {
    if (Array.isArray(customPatterns)) runtimeCustomPatterns = customPatterns;
    if (publishedIds === null || Array.isArray(publishedIds)) {
      runtimePublishedIds = publishedIds ? publishedIds.map(String) : null;
    }
  }

  function getCustomPatterns() {
    if (Array.isArray(runtimeCustomPatterns)) return runtimeCustomPatterns;
    return (global.SMF && global.SMF.DxfPattern)
      ? global.SMF.DxfPattern.loadCustomPatterns()
      : [];
  }

  function getPublishedIds() {
    if (runtimePublishedIds !== null) return runtimePublishedIds;
    return (global.SMF && global.SMF.DxfPattern && global.SMF.DxfPattern.loadPublishedIds)
      ? global.SMF.DxfPattern.loadPublishedIds()
      : null;
  }

  function isPatternPublished(pat, pubIds) {
    const ids = pubIds !== undefined ? pubIds : getPublishedIds();
    if (ids === null) {
      // Default before admin customizes publish list: built-in patterns published, newly uploaded custom DXFs stay Admin-only!
      return !pat.isCustom;
    }
    return ids.includes(String(pat.id));
  }

  function getAllPatterns(opts) {
    const includeDrafts = !opts || opts.includeDrafts !== false;
    const custom = getCustomPatterns();
    // Put newly uploaded custom DXFs first for Admin visibility, or merge cleanly with built-in catalog
    const all = [...custom, ...CATALOG];
    if (includeDrafts) return all;
    const pubIds = getPublishedIds();
    const visible = all.filter(p => isPatternPublished(p, pubIds));
    // Safety fallback: never leave Client Mode with 0 patterns
    return visible.length ? visible : [CATALOG[0]];
  }

  function renderThumbnailSvg(pattern) {
    const w = 148, h = 80, pad = 7;
    const iw = w - pad * 2, ih = h - pad * 2;
    let holes = '';
    if (pattern.kind === 'dxf_mm' && global.SMF && global.SMF.DxfPattern) {
      const refW = 2000, refH = 900;
      const res = global.SMF.DxfPattern.clipPatternToWindow(pattern, refW, refH, 40, {
        enabled: true, minBorderAreaCm2: 18, minBorderDimMm: 25,
      });
      const sx = (x) => (2 + (x / refW) * (w - 4)).toFixed(1);
      const sy = (y) => (2 + (1 - y / refH) * (h - 4)).toFixed(1);
      if (res.curveLoopsLocal && res.curveLoopsLocal.length) {
        holes = res.curveLoopsLocal.map(clp => {
          let d = '';
          for (let i = 0; i < clp.length; i++) {
            const s = clp[i];
            if (i === 0) d += `M${sx(s[1])},${sy(s[2])}`;
            if (s[0] === 'C') d += `C${sx(s[3])},${sy(s[4])} ${sx(s[5])},${sy(s[6])} ${sx(s[7])},${sy(s[8])}`;
            else d += `L${sx(s[3])},${sy(s[4])}`;
          }
          return `<path d="${d}Z" />`;
        }).join('');
      } else {
        holes = res.loopsLocal.map(lp => {
          const pts = lp.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ');
          return `<polygon points="${pts}" />`;
        }).join('');
      }
    } else {
      holes = (pattern.loops || []).map(lp => {
        const pts = lp.map(([u, v]) => `${(pad + u * iw).toFixed(1)},${(pad + (1 - v) * ih).toFixed(1)}`).join(' ');
        return `<polygon points="${pts}" />`;
      }).join('');
    }
    return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="2" fill="#30383b" stroke="#c4a464" stroke-opacity="0.45" stroke-width="1.2"/>
      <g fill="#0a1110">${holes}</g>
    </svg>`;
  }

  global.SMF = global.SMF || {};
  global.SMF.Patterns = {
    CATALOG,
    getAllPatterns,
    getCustomPatterns,
    getPublishedIds,
    isPatternPublished,
    setRuntimeStore,
    renderThumbnailSvg,
  };
})(window);
