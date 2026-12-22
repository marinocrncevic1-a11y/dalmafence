/* ============================================================================
 * geometry.js — Parametric Welding Table Sheet-Metal CAD Engine
 *
 * Single source of truth for:
 *  - Exact 2D cut contours (LINE + native circular ARC primitives)
 *  - Corner dog-bone reliefs (native 270° circular ARCs, clamped safely)
 *  - Internal tab/slot cutouts & lifting pill slots
 *  - Fixture holes (D16 / D28 / Custom, Square / Staggered), Leg Mount holes,
 *    Custom holes, Removed holes
 *  - Engraving lines (Grid lines + StrokeFont part name marking)
 *  - 3D assembly transforms & explosion vectors
 *  - Production analytics (net steel weight, cut length, engraving, sheet fit)
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6; // 7850 kg/m^3

  // Official Siegmund Modular Welding Table Presets
  const SIEGMUND_PRESETS = {
    S16: {
      code: 'S16',
      holeDiameter: 16,
      pitch: 50,
      margin: 25,       // pitch / 2 -> seamless 50 mm grid when joining two tables
      skirtHeight: 200,
      metalThickness: 8,
      holePattern: 'square',
      skirtPattern: 'square',
      skirtPitchX: 50,
      skirtPitchY: 50,
    },
    S22: {
      code: 'S22',
      holeDiameter: 22,
      pitch: 100,
      margin: 50,       // pitch / 2 -> seamless 100 mm grid when joining two tables
      skirtHeight: 200,
      metalThickness: 10,
      holePattern: 'diagonal', // Default diagonal 50 mm grid for Sys 22
      skirtPattern: 'diagonal50',
      skirtPitchX: 100,
      skirtPitchY: 50,
    },
    S28: {
      code: 'S28',
      holeDiameter: 28,
      pitch: 100,
      margin: 50,       // pitch / 2 -> seamless 100 mm grid when joining two tables
      skirtHeight: 200,
      metalThickness: 16,
      holePattern: 'diagonal', // Default diagonal 50 mm grid for Sys 28
      skirtPattern: 'diagonal50',
      skirtPitchX: 100,
      skirtPitchY: 50,
    },
  };

  const DEFAULT_STATE = {
    unit: 'mm',
    lang: 'hr',
    theme: 'dark',
    viewMode: '3d',
    fixturePreset: 'S16', // 'S16' | 'S22' | 'S28' | 'Custom'
    holeDiameter: 16,
    pitch: 50,
    margin: 25,
    holePattern: 'square', // 'square' | 'diagonal' | 'staggered'
    enableSkirtHoles: true,
    enableEngraving: false,
    engravingLayout: 'between', // Always between cells (između ćelija)
    enableNameEngraving: false,
    length: 2000,
    width: 1000,
    skirtHeight: 200,
    enableRibs: true,
    enableRibTruss: false, // Warren-truss rounded triangular cutouts in ribs (saves weight without sacrificing stiffness)
    ribSpacing: 400,
    longRibAuto: true,    // true = auto from ribSpacing, false = manual longRibCount
    longRibCount: 2,      // manual count of Long Ribs (along Length L, placed across Width W)
    shortRibAuto: true,   // true = auto from ribSpacing, false = manual shortRibCount
    shortRibCount: 4,     // manual count of Short Ribs (across Width W, placed along Length L)
    metalThickness: 8,
    tabWidth: 50,
    jointClearance: 0.2,
    enableRelief: true,
    reliefDiameter: 2,
    enableLegMounts: false,
    boltSize: 16,
    legPatternX: 60,
    legPatternY: 60,
    legHolesPerRow: 2,
    legRows: 2,
    legFromEdge: 60,
    legFromBottom: 40,
    enableLiftingHoles: false,
    enableLegPlates: false,
    enableLegs: false,
    tableWorkHeight: 850, // Total working height from floor to top of table (mm)
    legTubeWall: 4,        // Wall thickness of square leg tube (mm) — Admin controlled
    legTubeOuterRadius: 8, // Outer corner radius R of square leg tube (mm) — Admin controlled
    legFootType: 'combo', // 'leveling' | 'castor' | 'combo' (separate leveling foot + side screw-down castor)
    levelingFootHeight: 65, // Client-entered height of M20 leveling foot (mm)
    castorHeight: 135,      // Client-entered overall height of swivel castor (mm)
    comboLiftMode: 'feet', // 'feet' (Na stopama - rad) | 'wheels' (Na kotačima - seljenje)
    legAutoMode: true,
    legPairs: 2, // number of leg pairs along Length (total legs = legPairs * 2: 4, 6, 8, 10, 12)
    legTubePreset: '80x80', // '60x60' | '80x80' | '100x100' (preset-only!)
    legTubeW: 80,
    legTubeD: 80,
    legTubeTolerance: 0.4, // Fixed 0.2 mm per side (+0.4 mm total)
    legPlateSize: 160,
    exploded: 0, // 0..100
    showDimensions: true,
    renderHoles3D: true,
    highlightParts3D: true,
    sheetFormat: 'auto', // 'auto' | '2x1' | '2.5x1.25' | '3x1.5' | 'custom'
    nestGap: 8,          // mm laser kerf/web spacing between nested parts
    sheetEdgeMargin: 0,  // mm border margin inset from all 4 edges of each raw steel sheet (Admin-editable)
    customSheets: [      // User-defined sheet inventory (width mm, height mm, available qty)
      { w: 1000, h: 2000, qty: 2 },
      { w: 1250, h: 2500, qty: 2 },
      { w: 1500, h: 3000, qty: 1 },
    ],
    tubeBarFormat: 'auto', // 'auto' | '3m' | '6m'
    tubeDeadZone: 300,     // mm (30 cm) rear chuck dead zone uncuttable by tube laser
    tubeKerf: 0,           // mm cutting gap between tube pieces (0 = common-line cut / bez razmaka!)
    sheetWidth: 1500,
    sheetHeight: 3000,
    accessories: {},     // { stop_150: qty, sq3d_175: qty, ... }
  };

  function calcBoltClearanceHole(boltM) {
    const m = Number(boltM) || 16;
    if (m <= 6) return +(m + 0.6).toFixed(1);
    if (m <= 10) return +(m + 1.0).toFixed(1);
    if (m <= 16) return +(m + 1.5).toFixed(1);
    if (m <= 24) return +(m + 2.0).toFixed(1);
    return +(m + 3.0).toFixed(1);
  }

  /**
   * Recommend optimal number of leg pairs along table length L so the table
   * doesn't sag in the middle (total legs = pairs * 2: 4, 6, 8, 10, 12).
   */
  function recommendLegPairs(L, t, H, lpSize) {
    const maxBay = (t < 6 || H < 120) ? 1200 : 1500;
    const maxPhys = Math.max(2, Math.floor((L - 2 * t) / (lpSize + 80)));
    if (L <= 2050 && t >= 6 && H >= 120) {
      return 2; // 4 legs
    }
    const needed = Math.max(2, Math.ceil((L - 300) / maxBay) + 1);
    return Math.min(Math.min(6, maxPhys), needed);
  }

  function holeKey(partId, x, y) {
    return `${partId}:${Math.round(x * 10)}:${Math.round(y * 10)}`;
  }

  function distPt(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function normalizeAngle(a) {
    const TWO_PI = Math.PI * 2;
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  }

  /**
   * Compute tab center positions evenly distributed along an interval [a, b],
   * avoiding any forbidden X/Y intervals (like rib intersections).
   */
  function distributeTabsInSpan(a, b, tabW, maxGap, minEdgeMargin) {
    const start = a + minEdgeMargin;
    const end = b - minEdgeMargin;
    const avail = end - start;
    if (avail < tabW * 1.1) {
      if (b - a >= tabW + 8) {
        return [(a + b) / 2];
      }
      return [];
    }
    const targetPitch = Math.max(tabW * 2.2, Math.min(maxGap, 320));
    const count = Math.max(1, Math.round(avail / targetPitch));
    const centers = [];
    if (count === 1) {
      centers.push((a + b) / 2);
    } else {
      const step = (end - start - tabW) / (count - 1);
      for (let i = 0; i < count; i++) {
        centers.push(start + tabW / 2 + i * step);
      }
    }
    return centers;
  }

  /**
   * Distribute tabs along multiple clear sub-spans separated by obstacle coordinates
   * (e.g. ribs meeting top plate between cross-ribs, or skirts between ribs).
   */
  function distributeTabsAcrossBays(spanStart, spanEnd, obstacles, clearanceHalf, tabW, maxTabsPerBay) {
    const cuts = [spanStart, ...obstacles.filter(v => v > spanStart + 10 && v < spanEnd - 10).sort((a, b) => a - b), spanEnd];
    const centers = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const lo = cuts[i] + (i === 0 ? clearanceHalf : clearanceHalf);
      const hi = cuts[i + 1] - (i === cuts.length - 2 ? clearanceHalf : clearanceHalf);
      const bay = hi - lo;
      if (bay < tabW + 4) continue;
      const n = Math.min(maxTabsPerBay || 3, Math.max(1, Math.floor(bay / Math.max(tabW * 2.5, 220))));
      if (n === 1) {
        centers.push((lo + hi) / 2);
      } else {
        const margin = Math.min(bay * 0.22, tabW * 0.9);
        const usable = bay - 2 * margin;
        for (let k = 0; k < n; k++) {
          centers.push(lo + margin + (usable * k) / (n - 1));
        }
      }
    }
    return centers;
  }

  /**
   * Snap ideal internal rib positions symmetrically between grid holes
   * (0.5*pitch for Square grid, 0.25*pitch for Siegmund Diagonal grid on 100mm pitch)
   * so internal support ribs never block clamping holes!
   */
  function computeRibPositions(totalSpan, ribSpacing, pitch, margin, t, holeDia, holePattern) {
    const nRibs = Math.max(0, Math.ceil(totalSpan / ribSpacing) - 1);
    if (nRibs <= 0) return [];

    // Grid hole coordinates along this axis (symmetric)
    const usable = totalSpan - 2 * margin;
    const hasGrid = usable >= 0 && pitch > 0;
    let firstHole = 0;
    if (hasGrid) {
      const count = Math.floor(usable / pitch) + 1;
      const actualSpan = (count - 1) * pitch;
      firstHole = -actualSpan / 2;
    }

    const raw = [];
    for (let i = 1; i <= nRibs; i++) {
      raw.push(-totalSpan / 2 + (totalSpan * i) / (nRibs + 1));
    }

    const minBound = -totalSpan / 2 + t + Math.max(25, holeDia);
    const maxBound = totalSpan / 2 - t - Math.max(25, holeDia);
    const result = [];

    // On Siegmund Diagonal grid (100mm pitch), holes sit at k*pitch AND (k+0.5)*pitch,
    // so quarter-pitch lines (k + 0.25)*pitch & (k + 0.75)*pitch stay clear of ALL holes!
    const useQuarterSnap = holePattern === 'diagonal' && pitch >= 80;

    // Symmetric half-away-from-zero rounding: when a rib falls halfway between two safe lanes,
    // negative ribs round left (-∞) and positive ribs round right (+∞) so mirrored rib pairs
    // (-pos, +pos) ALWAYS land on exact mirror-symmetric lanes (-s, +s)!
    const symRound = (u, posSign) => {
      const fl = Math.floor(u);
      const frac = u - fl;
      if (Math.abs(frac - 0.5) < 1e-6) {
        return posSign < 0 ? fl : fl + 1;
      }
      return Math.round(u);
    };

    for (let i = 0; i < raw.length; i++) {
      let pos = raw[i];
      if (hasGrid && useQuarterSnap) {
        const k = symRound((pos - firstHole) / (pitch / 2) - 0.5, pos);
        const snapped = firstHole + (k + 0.5) * (pitch / 2);
        if (snapped >= minBound && snapped <= maxBound && Math.abs(snapped - pos) <= pitch * 0.4) {
          pos = snapped;
        }
      } else if (hasGrid && pitch > t + holeDia + 4) {
        const k = symRound((pos - firstHole) / pitch - 0.5, pos);
        const snapped = firstHole + (k + 0.5) * pitch;
        if (snapped >= minBound && snapped <= maxBound && Math.abs(snapped - pos) <= pitch * 0.6) {
          pos = snapped;
        }
      }
      pos = Math.round(pos * 100) / 100;
      if (pos >= minBound && pos <= maxBound) {
        result.push(pos);
      }
    }

    // Deduplicate any collisions
    const unique = [];
    for (const p of result.sort((a, b) => a - b)) {
      if (unique.length === 0 || p - unique[unique.length - 1] > t * 3 + 10) {
        unique.push(p);
      }
    }
    return unique;
  }

  /**
   * Convert a closed CCW orthogonal polygon into LINE + native ARC primitives,
   * placing 270° corner-centered circular dog-bone reliefs at concave corners
   * (where reliefR > 0 and adjacent edges are long enough).
   */
  function polygonToPrimitives(pts, reliefR) {
    // Clean collinear / near-duplicate points
    const clean = [];
    const EPS = 1e-4;
    for (let i = 0; i < pts.length; i++) {
      const prev = clean[clean.length - 1];
      const cur = pts[i];
      if (!prev || distPt(prev.x, prev.y, cur.x, cur.y) > EPS) {
        clean.push({ x: cur.x, y: cur.y });
      }
    }
    if (clean.length > 1 && distPt(clean[0].x, clean[0].y, clean[clean.length - 1].x, clean[clean.length - 1].y) <= EPS) {
      clean.pop();
    }
    // Remove collinear middle vertices
    const verts = [];
    for (let i = 0; i < clean.length; i++) {
      const p0 = clean[(i - 1 + clean.length) % clean.length];
      const p1 = clean[i];
      const p2 = clean[(i + 1) % clean.length];
      const dx1 = p1.x - p0.x, dy1 = p1.y - p0.y;
      const dx2 = p2.x - p1.x, dy2 = p2.y - p1.y;
      const cross = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(cross) > EPS) {
        verts.push(p1);
      }
    }

    const n = verts.length;
    if (n < 3) return [];

    // Compute per-vertex relief radius (only for concave corners: cross < 0 on CCW polygon)
    const cornerR = new Array(n).fill(0);
    if (reliefR > 0.05) {
      for (let i = 0; i < n; i++) {
        const pPrev = verts[(i - 1 + n) % n];
        const pCur = verts[i];
        const pNext = verts[(i + 1) % n];
        const lenIn = distPt(pPrev.x, pPrev.y, pCur.x, pCur.y);
        const lenOut = distPt(pCur.x, pCur.y, pNext.x, pNext.y);
        const ux1 = (pCur.x - pPrev.x) / lenIn;
        const uy1 = (pCur.y - pPrev.y) / lenIn;
        const ux2 = (pNext.x - pCur.x) / lenOut;
        const uy2 = (pNext.y - pCur.y) / lenOut;
        const cross = ux1 * uy2 - uy1 * ux2;
        if (cross < -0.5) {
          // Concave 90° corner
          const maxSafe = Math.min(lenIn, lenOut) * 0.35;
          if (maxSafe >= 0.2) {
            cornerR[i] = Math.min(reliefR, maxSafe);
          }
        }
      }
    }

    const prims = [];
    for (let i = 0; i < n; i++) {
      const pCur = verts[i];
      const pNext = verts[(i + 1) % n];
      const len = distPt(pCur.x, pCur.y, pNext.x, pNext.y);
      const ux = (pNext.x - pCur.x) / len;
      const uy = (pNext.y - pCur.y) / len;

      const rStart = cornerR[i];
      const rEnd = cornerR[(i + 1) % n];

      const x1 = pCur.x + ux * rStart;
      const y1 = pCur.y + uy * rStart;
      const x2 = pNext.x - ux * rEnd;
      const y2 = pNext.y - uy * rEnd;

      if (distPt(x1, y1, x2, y2) > 1e-4) {
        prims.push({ type: 'LINE', x1, y1, x2, y2 });
      }

      // If next vertex has a concave dog-bone relief, append its 270° CW arc
      if (rEnd > 0) {
        const pAfter = verts[(i + 2) % n];
        const lenOut = distPt(pNext.x, pNext.y, pAfter.x, pAfter.y);
        const ox = (pAfter.x - pNext.x) / lenOut;
        const oy = (pAfter.y - pNext.y) / lenOut;
        const aStart = normalizeAngle(Math.atan2(-uy, -ux));
        const aEnd = normalizeAngle(Math.atan2(oy, ox));
        // CW 270° arc cutting into material
        prims.push({
          type: 'ARC',
          cx: pNext.x,
          cy: pNext.y,
          r: rEnd,
          startAngle: aStart,
          endAngle: aEnd,
          ccw: false,
        });
      }
    }

    return prims;
  }

  /**
   * Build a closed rectangular slot cutout centered at (cx, cy) with width w, height h
   * and optional corner-centered 270° CCW dog-bone arcs at all 4 corners.
   */
  function buildRectSlotPrimitives(cx, cy, w, h, reliefR) {
    const hw = w / 2;
    const hh = h / 2;
    const r = reliefR > 0.05 ? Math.min(reliefR, Math.min(w, h) * 0.35) : 0;

    const bl = { x: cx - hw, y: cy - hh };
    const br = { x: cx + hw, y: cy - hh };
    const tr = { x: cx + hw, y: cy + hh };
    const tl = { x: cx - hw, y: cy + hh };

    const prims = [];
    // Bottom edge: BL -> BR
    prims.push({ type: 'LINE', x1: bl.x + r, y1: bl.y, x2: br.x - r, y2: br.y });
    if (r > 0) {
      prims.push({ type: 'ARC', cx: br.x, cy: br.y, r, startAngle: Math.PI, endAngle: Math.PI / 2, ccw: true });
    }
    // Right edge: BR -> TR
    prims.push({ type: 'LINE', x1: br.x, y1: br.y + r, x2: tr.x, y2: tr.y - r });
    if (r > 0) {
      prims.push({ type: 'ARC', cx: tr.x, cy: tr.y, r, startAngle: 1.5 * Math.PI, endAngle: Math.PI, ccw: true });
    }
    // Top edge: TR -> TL
    prims.push({ type: 'LINE', x1: tr.x - r, y1: tr.y, x2: tl.x + r, y2: tl.y });
    if (r > 0) {
      prims.push({ type: 'ARC', cx: tl.x, cy: tl.y, r, startAngle: 0, endAngle: 1.5 * Math.PI, ccw: true });
    }
    // Left edge: TL -> BL
    prims.push({ type: 'LINE', x1: tl.x, y1: tl.y - r, x2: bl.x, y2: bl.y + r });
    if (r > 0) {
      prims.push({ type: 'ARC', cx: bl.x, cy: bl.y, r, startAngle: Math.PI / 2, endAngle: 0, ccw: true });
    }
    return prims;
  }

  /**
   * Build a stadium / pill lifting slot cutout centered at (cx, cy).
   */
  function buildPillSlotPrimitives(cx, cy, pillW, pillH) {
    const r = pillH / 2;
    const straightHalf = Math.max(1, (pillW - pillH) / 2);
    const lx = cx - straightHalf;
    const rx = cx + straightHalf;
    return [
      { type: 'LINE', x1: lx, y1: cy - r, x2: rx, y2: cy - r },
      { type: 'ARC', cx: rx, cy, r, startAngle: 1.5 * Math.PI, endAngle: 0.5 * Math.PI, ccw: true },
      { type: 'LINE', x1: rx, y1: cy + r, x2: lx, y2: cy + r },
      { type: 'ARC', cx: lx, cy, r, startAngle: 0.5 * Math.PI, endAngle: 1.5 * Math.PI, ccw: true },
    ];
  }

  /**
   * Build a smooth rounded-rectangle cutout centered at (cx, cy) for ANY aspect ratio
   * (horizontal, square, or tall vertical) with native 90° CCW circular ARC corners.
   */
  function buildRoundedRectSlotPrimitives(cx, cy, w, h, cornerR) {
    const hw = w / 2;
    const hh = h / 2;
    const r = Math.max(1, Math.min(cornerR, hw - 0.5, hh - 0.5));
    const xL = cx - hw + r;
    const xR = cx + hw - r;
    const yB = cy - hh + r;
    const yT = cy + hh - r;
    return [
      { type: 'LINE', x1: xL, y1: cy - hh, x2: xR, y2: cy - hh },
      { type: 'ARC', cx: xR, cy: yB, r, startAngle: 1.5 * Math.PI, endAngle: 0, ccw: true },
      { type: 'LINE', x1: cx + hw, y1: yB, x2: cx + hw, y2: yT },
      { type: 'ARC', cx: xR, cy: yT, r, startAngle: 0, endAngle: 0.5 * Math.PI, ccw: true },
      { type: 'LINE', x1: xR, y1: cy + hh, x2: xL, y2: cy + hh },
      { type: 'ARC', cx: xL, cy: yT, r, startAngle: 0.5 * Math.PI, endAngle: Math.PI, ccw: true },
      { type: 'LINE', x1: cx - hw, y1: yT, x2: cx - hw, y2: yB },
      { type: 'ARC', cx: xL, cy: yB, r, startAngle: Math.PI, endAngle: 1.5 * Math.PI, ccw: true },
    ];
  }

  /**
   * Build a closed CCW rounded-corner triangle cutout (3 LINEs + 3 tangential circular ARCs)
   * for structural Warren-truss rib lightening without stress-concentrating sharp corners.
   */
  function buildRoundedTrianglePrimitives(verts, cornerR) {
    const n = verts.length;
    if (n !== 3) return [];
    const data = [];
    for (let i = 0; i < 3; i++) {
      const pPrev = verts[(i + 2) % 3];
      const pCur = verts[i];
      const pNext = verts[(i + 1) % 3];
      const lenIn = distPt(pPrev.x, pPrev.y, pCur.x, pCur.y);
      const lenOut = distPt(pCur.x, pCur.y, pNext.x, pNext.y);
      if (lenIn < 1e-3 || lenOut < 1e-3) return [];
      const uInX = (pCur.x - pPrev.x) / lenIn;
      const uInY = (pCur.y - pPrev.y) / lenIn;
      const uOutX = (pNext.x - pCur.x) / lenOut;
      const uOutY = (pNext.y - pCur.y) / lenOut;

      // Unit vectors pointing AWAY from vertex along both adjacent sides
      const v1x = -uInX, v1y = -uInY;
      const v2x = uOutX, v2y = uOutY;
      const dot = Math.max(-0.999, Math.min(0.999, v1x * v2x + v1y * v2y));
      const alpha = Math.acos(dot) / 2; // half interior angle
      const tanA = Math.tan(alpha);
      const sinA = Math.sin(alpha);

      const maxD = Math.min(lenIn, lenOut) * 0.34;
      const rSafe = Math.min(cornerR, maxD * tanA);
      const d = rSafe / tanA;

      const t1 = { x: pCur.x + v1x * d, y: pCur.y + v1y * d };
      const t2 = { x: pCur.x + v2x * d, y: pCur.y + v2y * d };

      const bisX = v1x + v2x;
      const bisY = v1y + v2y;
      const bisLen = Math.hypot(bisX, bisY) || 1;
      const distO = rSafe / sinA;
      const ox = pCur.x + (bisX / bisLen) * distO;
      const oy = pCur.y + (bisY / bisLen) * distO;

      data.push({
        t1,
        t2,
        ox,
        oy,
        r: rSafe,
        a1: normalizeAngle(Math.atan2(t1.y - oy, t1.x - ox)),
        a2: normalizeAngle(Math.atan2(t2.y - oy, t2.x - ox)),
      });
    }

    const prims = [];
    for (let i = 0; i < 3; i++) {
      const cur = data[i];
      const nxt = data[(i + 1) % 3];
      prims.push({ type: 'LINE', x1: cur.t2.x, y1: cur.t2.y, x2: nxt.t1.x, y2: nxt.t1.y });
      if (nxt.r > 0.25) {
        prims.push({
          type: 'ARC',
          cx: nxt.ox,
          cy: nxt.oy,
          r: nxt.r,
          startAngle: nxt.a1,
          endAngle: nxt.a2,
          ccw: true,
        });
      }
    }
    return prims;
  }

  /**
   * Compute structural truss openness factor [0.18 .. 0.88] from steel thickness t and rib span:
   *  - Thicker steel (t ↑) -> higher buckling & bending reserve -> larger cutouts allowed
   *  - Longer rib span (L ↑) -> higher bending moment -> smaller cutouts, beefier flanges & struts
   */
  function computeRibTrussParams(ribWebH, t, span) {
    const tNorm = Math.max(0, Math.min(1, (t - 6) / 10));         // 6mm=0 .. 16mm=1
    const spanNorm = Math.max(0, Math.min(1, (span - 1000) / 2500)); // 1000mm=0 .. 3500mm=1
    const openness = Math.max(0.18, Math.min(0.88, 0.45 + 0.42 * tNorm - 0.34 * spanNorm));

    // Continuous top & bottom bending chords (32% down to 25% of web height on each side!)
    const flangeFrac = 0.34 - 0.10 * openness;
    const flangeH = Math.max(28, Math.round(ribWebH * flangeFrac));
    const triH = ribWebH - 2 * flangeH;

    // Beefy diagonal shear struts (40 mm on long thin ribs, slimmer on short thick ribs)
    const strutW = Math.round(Math.max(26, (44 - 16 * openness) + Math.max(0, t - 10) * 0.6));
    const slotPad = Math.round(Math.max(24, 36 - 12 * openness + t * 0.8));
    const endPad = Math.round(Math.max(28, 42 - 12 * openness + t * 0.8));

    return { openness, flangeH, triH, strutW, slotPad, endPad };
  }

  /**
   * Generate structural Warren-truss alternating triangular cutouts inside a rib bay [xLo, xHi]
   * sized dynamically by thickness t and rib span so load-bearing stiffness is never compromised.
   */
  function buildWarrenTrussBayCutouts(xLo, xHi, yBot, yTop, t, trussParams) {
    const clearW = xHi - xLo;
    const triH = yTop - yBot;
    if (t < 5 || triH < 32 || clearW < 56) return [];

    const strutW = trussParams ? trussParams.strutW : Math.max(28, t * 3.5);
    const cornerR = Math.max(6, Math.min(12, triH * 0.14));
    const minBase = Math.max(42, triH * 0.72);
    const maxBase = Math.max(120, triH * 1.55);
    const targetAng = (58 * Math.PI) / 180;

    let best = null;
    for (let n = 1; n <= 15; n++) {
      let hGap = strutW * 1.15;
      let baseW = (clearW - (n - 1) * hGap) / ((n + 1) / 2);
      if (baseW <= 10) break;
      // 2 fixed-point iterations for exact diagonal strut perpendicular width = strutW
      for (let it = 0; it < 2; it++) {
        const sinTh = triH / Math.hypot(baseW / 2, triH);
        hGap = strutW / Math.max(0.35, sinTh);
        baseW = (clearW - (n - 1) * hGap) / ((n + 1) / 2);
      }
      if (baseW < minBase || baseW > maxBase) continue;
      const ang = Math.atan2(triH, baseW / 2);
      // Slight preference for odd N (symmetric ▲ ▼ ▲ bay)
      const score = Math.abs(ang - targetAng) + (n % 2 === 0 ? 0.04 : 0);
      if (!best || score < best.score) {
        best = { n, baseW, hGap, score };
      }
    }

    // Fallback: single centered triangle if bay is narrow but still fits
    if (!best) {
      const bW = Math.min(clearW, maxBase);
      if (bW >= minBase) {
        best = { n: 1, baseW: bW, hGap: 0, score: 0 };
      } else {
        return [];
      }
    }

    const { n, baseW, hGap } = best;
    const stepX = baseW / 2 + hGap;
    const totalSpan = baseW + (n - 1) * stepX;
    const startX = (xLo + xHi) / 2 - totalSpan / 2;

    const out = [];
    for (let k = 0; k < n; k++) {
      const tx = startX + k * stepX;
      const verts = (k % 2 === 0)
        ? [
            { x: tx,             y: yBot },
            { x: tx + baseW,     y: yBot },
            { x: tx + baseW / 2, y: yTop },
          ]
        : [
            { x: tx + baseW / 2, y: yBot },
            { x: tx + baseW,     y: yTop },
            { x: tx,             y: yTop },
          ];
      const tri = buildRoundedTrianglePrimitives(verts, cornerR);
      if (tri.length > 0) {
        tri.areaMm2 = 0.5 * baseW * triH;
        out.push(tri);
      }
    }
    return out;
  }

  /**
   * Helper: compute exact length of a primitive array (LINE + ARC)
   */
  function primitivesLength(prims) {
    let total = 0;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      if (p.type === 'LINE') {
        total += distPt(p.x1, p.y1, p.x2, p.y2);
      } else if (p.type === 'ARC') {
        let sweep = p.ccw
          ? normalizeAngle(p.endAngle - p.startAngle)
          : normalizeAngle(p.startAngle - p.endAngle);
        if (sweep < 1e-6) sweep = Math.PI * 2;
        total += p.r * sweep;
      }
    }
    return total;
  }

  /**
   * Helper: check if a circle (x, y, r) collides with any rectangular cutout {cx, cy, w, h}
   */
  function circleCollidesRects(x, y, r, rects, pad) {
    const p = pad || 0;
    for (let i = 0; i < rects.length; i++) {
      const rc = rects[i];
      const dx = Math.max(0, Math.abs(x - rc.cx) - rc.w / 2);
      const dy = Math.max(0, Math.abs(y - rc.cy) - rc.h / 2);
      if (dx * dx + dy * dy < (r + p) * (r + p)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Append a protruding tab with 45° weld chamfers on both outer tip corners.
   * Walks in CCW order from root start (ax, ay) to root end (bx, by),
   * protruding outward along the CCW right-hand normal (ty, -tx) by `depth`.
   * Inner root corners remain crisp 90° concave corners so dog-bone ARCs still apply cleanly.
   */
  function pushChamferedTab(pts, ax, ay, bx, by, depth, chamfer) {
    const len = distPt(ax, ay, bx, by);
    if (len < 0.2 || depth <= 0.1) return;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    const nx = ty;
    const ny = -tx;
    const ch = Math.max(0, Math.min(Number(chamfer) || 0, depth * 0.45, len * 0.28));

    pts.push({ x: ax, y: ay });
    if (ch > 0.15) {
      pts.push({ x: ax + nx * (depth - ch), y: ay + ny * (depth - ch) });
      pts.push({ x: ax + tx * ch + nx * depth, y: ay + ty * ch + ny * depth });
      pts.push({ x: bx - tx * ch + nx * depth, y: by - ty * ch + ny * depth });
      pts.push({ x: bx + nx * (depth - ch), y: by + ny * (depth - ch) });
    } else {
      pts.push({ x: ax + nx * depth, y: ay + ny * depth });
      pts.push({ x: bx + nx * depth, y: by + ny * depth });
    }
    pts.push({ x: bx, y: by });
  }

  /**
   * Build stepped edge points along a horizontal or vertical side with notches or tabs.
   * Direction is along the edge from start to end; outNx, outNy is unit outward normal.
   * When featureDepth > 0 and tipChamfer > 0, adds 45° weld chamfers on both outer tab tip corners.
   */
  function appendNotchedEdge(pts, x1, y1, x2, y2, features, baseOffset, featureDepth, tipChamfer) {
    // features: sorted array of { lo, hi } measured as distance along segment from (x1,y1) to (x2,y2)
    const len = distPt(x1, y1, x2, y2);
    const tx = (x2 - x1) / len;
    const ty = (y2 - y1) / len;
    // Outward normal for CCW contour is right of tangent: (ty, -tx)
    const nx = ty;
    const ny = -tx;

    const pt = (s, off) => ({
      x: x1 + tx * s + nx * off,
      y: y1 + ty * s + ny * off,
    });

    pts.push(pt(0, baseOffset));
    for (let i = 0; i < features.length; i++) {
      const f = features[i];
      if (f.lo <= 0.1 || f.hi >= len - 0.1 || f.hi <= f.lo + 0.1) continue;
      const featW = f.hi - f.lo;
      const ch = (featureDepth > 0 && tipChamfer > 0.15)
        ? Math.min(tipChamfer, featureDepth * 0.45, featW * 0.28)
        : 0;
      pts.push(pt(f.lo, baseOffset));
      if (ch > 0.15) {
        pts.push(pt(f.lo, baseOffset + featureDepth - ch));
        pts.push(pt(f.lo + ch, baseOffset + featureDepth));
        pts.push(pt(f.hi - ch, baseOffset + featureDepth));
        pts.push(pt(f.hi, baseOffset + featureDepth - ch));
      } else {
        pts.push(pt(f.lo, baseOffset + featureDepth));
        pts.push(pt(f.hi, baseOffset + featureDepth));
      }
      pts.push(pt(f.hi, baseOffset));
    }
    pts.push(pt(len, baseOffset));
  }

  /**
   * Generate all parts, 2D layout coordinates, 3D placements, and production estimates
   */
  function generateModel(rawState, opts) {
    const skipNesting = !!(opts && opts.skipNesting);
    const cfg = Object.assign({}, DEFAULT_STATE, rawState || {});
    // Unified Leg System: bottom leg plates and square tube legs are ALWAYS one coupled option!
    const unifiedLegsOn = !!(cfg.enableLegPlates || cfg.enableLegs);
    cfg.enableLegPlates = unifiedLegsOn;
    cfg.enableLegs = unifiedLegsOn;
    const L = Math.max(300, Math.min(6000, Number(cfg.length) || 2000));
    const W = Math.max(300, Math.min(6000, Number(cfg.width) || 1000));
    const H = Math.max(40, Math.min(600, Number(cfg.skirtHeight) || 200));
    const t = Math.max(2, Math.min(30, Number(cfg.metalThickness) || 8));
    const c = Math.max(0, Math.min(2.5, Number(cfg.jointClearance) || 0));
    const tabW = Math.max(15, Math.min(150, Number(cfg.tabWidth) || 50));
    // Thickness-scaled tab weld-prep geometry:
    //  - tabRecess: tabs stop short of the outer surface (25% of t, clamped 0.8..4.0 mm) so welds fill flush & grind easily!
    //  - tabChamfer: 45° bevel on both outer tip corners (20% of t, clamped 0.6..3.5 mm) for weld bite & self-guiding assembly!
    const tabRecess = Math.round(Math.max(0.8, Math.min(4.0, t * 0.25)) * 10) / 10;
    const tabProtrusion = Math.round(Math.max(t * 0.55, t - tabRecess) * 10) / 10;
    const tabChamfer = Math.round(Math.max(0.6, Math.min(3.5, t * 0.20, tabProtrusion * 0.42)) * 10) / 10;
    const reliefR = Math.max(0.25, Math.min(5, Number(cfg.reliefDiameter) || 2)) / 2;
    const holeDia = Math.max(2, Math.min(80, Number(cfg.holeDiameter) || 16));
    const pitch = Math.max(holeDia + 4, Number(cfg.pitch) || 50);
    // Allow authentic Siegmund pitch/2 edge margin (e.g. 25 mm on S16 with 8-12 mm plate!)
    const margin = Math.max(t + holeDia / 2 + 1, Number(cfg.margin) || 25);

    const removedSet = new Set((cfg.removedHoles || []).map(h => h.key));

    // ---- Precompute Top Plate Hole Grid Coordinates (so Leg Box walls & Ribs NEVER cross over holes!) ----
    const usableL = L - 2 * margin;
    const usableW = W - 2 * margin;
    const colXs = [];
    const rowYs = [];
    const plannedTopHoles = [];
    if (usableL >= 0 && usableW >= 0) {
      const nCols = Math.floor(usableL / pitch) + 1;
      const nRows = Math.floor(usableW / pitch) + 1;
      const spanX = (nCols - 1) * pitch;
      const spanY = (nRows - 1) * pitch;
      for (let i = 0; i < nCols; i++) colXs.push(-spanX / 2 + i * pitch);
      for (let j = 0; j < nRows; j++) rowYs.push(-spanY / 2 + j * pitch);

      for (let j = 0; j < rowYs.length; j++) {
        const y = rowYs[j];
        const stagger = cfg.holePattern === 'staggered' && (j % 2 === 1) ? pitch / 2 : 0;
        for (let i = 0; i < colXs.length; i++) {
          const x = colXs[i] + stagger;
          if (x > L / 2 - margin + 0.01) continue;
          plannedTopHoles.push({ x, y });
        }
      }
      if (cfg.holePattern === 'diagonal' && colXs.length > 1 && rowYs.length > 1) {
        const diagDist = (pitch / 2) * Math.SQRT2;
        if (diagDist > holeDia + 3) {
          for (let j = 0; j < rowYs.length - 1; j++) {
            const dy = (rowYs[j] + rowYs[j + 1]) / 2;
            for (let i = 0; i < colXs.length - 1; i++) {
              const dx = (colXs[i] + colXs[i + 1]) / 2;
              plannedTopHoles.push({ x: dx, y: dy });
            }
          }
        }
      }
    }

    // Helper: compute exact minimum gap (in mm) between a vertical wall footprint [x1..x2] x [y1..y2]
    // and the edge of EVERY Top Plate hole (negative = wall crosses into hole!).
    const holeR = holeDia / 2;
    function minWallHoleGap(wxMin, wxMax, wyMin, wyMax) {
      let minGap = Infinity;
      for (let i = 0; i < plannedTopHoles.length; i++) {
        const h = plannedTopHoles[i];
        const dx = Math.max(wxMin - h.x, 0, h.x - wxMax);
        const dy = Math.max(wyMin - h.y, 0, h.y - wyMax);
        const gap = Math.hypot(dx, dy) - holeR;
        if (gap < minGap) minGap = gap;
      }
      return minGap;
    }

    // ---- Leg Plates & Optimal Leg Count ----
    // Only preset tube sizes (60x60, 80x80, 100x100) are permitted; cutout tolerance is fixed at 0.2 mm per side (+0.4 mm total).
    const ALLOWED_LEG_TUBES = { '60x60': 60, '80x80': 80, '100x100': 100 };
    const tubeDim = ALLOWED_LEG_TUBES[cfg.legTubePreset]
      || ([60, 80, 100].includes(Number(cfg.legTubeW)) ? Number(cfg.legTubeW) : 80);
    const legTubeW = tubeDim;
    const legTubeD = tubeDim;
    const rawTolTotal = (cfg.legTubeTolerance != null && !isNaN(Number(cfg.legTubeTolerance)))
      ? Number(cfg.legTubeTolerance)
      : 0.4;
    const legTubeTol = Math.round(Math.max(0, Math.min(10, rawTolTotal)) * 100) / 100; // total mm (2 × per-side; default 0.2 mm/side = 0.4 mm total)
    const cutoutW = Math.round((legTubeW + legTubeTol) * 100) / 100;
    const cutoutD = Math.round((legTubeD + legTubeTol) * 100) / 100;
    const minPlateSize = Math.max(cutoutW, cutoutD) + 30;
    const reqLegPlateSize = Math.max(minPlateSize, Math.min(400, Number(cfg.legPlateSize) || 160));

    // Auto-center legPlateSize so Corner & Middle Leg Box walls sit DEAD CENTER in the steel lanes
    // BETWEEN Top Plate holes (maximizing clearance on both sides of every wall — zero blocked holes!)
    const preMaxPairs = Math.max(2, Math.min(6, Math.floor((L - 2 * t) / (reqLegPlateSize + 60))));
    const preRecPairs = recommendLegPairs(L, t, H, reqLegPlateSize);
    const prePairs = cfg.enableLegPlates
      ? Math.max(2, Math.min(preMaxPairs, cfg.legAutoMode ? preRecPairs : (parseInt(cfg.legPairs, 10) || 2)))
      : 0;
    const hasCenterLeg = prePairs >= 3 && (prePairs % 2 === 1);

    let legPlateSize = reqLegPlateSize;
    if (cfg.enableLegPlates && plannedTopHoles.length > 0) {
      let bestSize = reqLegPlateSize;
      let bestScore = -Infinity;
      const searchLo = Math.max(minPlateSize, Math.round(reqLegPlateSize - Math.min(40, pitch * 0.8)));
      const searchHi = Math.min(400, Math.round(reqLegPlateSize + Math.min(60, pitch * 1.1)));
      for (let cand = searchLo; cand <= searchHi; cand++) {
        const cSideX = L / 2 - t - cand - t / 2;
        const cBridgeY = W / 2 - t - cand - t / 2;
        if (cSideX < t + 20 || cBridgeY < t + 20) continue;
        const gapSide = minWallHoleGap(cSideX - t / 2, cSideX + t / 2, cBridgeY - t / 2, W / 2 - t);
        const gapBridge = minWallHoleGap(cSideX - t / 2, L / 2 - t, cBridgeY - t / 2, cBridgeY + t / 2);
        let minGap = Math.min(gapSide, gapBridge);
        if (hasCenterLeg) {
          const hw = cand / 2 + t / 2;
          const gapMidSide = minWallHoleGap(hw - t / 2, hw + t / 2, cBridgeY - t / 2, W / 2 - t);
          const gapMidBridge = minWallHoleGap(-hw, hw, cBridgeY - t / 2, cBridgeY + t / 2);
          minGap = Math.min(minGap, gapMidSide, gapMidBridge);
        }
        // Maximize minimum gap (capped at 14 mm so once nicely centered we prefer size closest to user request!)
        const effectiveGap = Math.min(minGap, 14);
        const clearBonus = minGap >= 3 ? 5000 : 0;
        const score = clearBonus + effectiveGap * 120 - Math.abs(cand - reqLegPlateSize) * 1.5;
        if (score > bestScore) {
          bestScore = score;
          bestSize = cand;
        }
      }
      legPlateSize = bestSize;
    }

    const hasAnyLegs = !!(cfg.enableLegPlates || cfg.enableLegs);
    const maxLegPairs = Math.max(2, Math.min(6, Math.floor((L - 2 * t) / (legPlateSize + 60))));
    const recommendedLegPairs = recommendLegPairs(L, t, H, legPlateSize);
    const activeLegPairs = hasAnyLegs
      ? Math.max(2, Math.min(maxLegPairs, cfg.legAutoMode ? recommendedLegPairs : (parseInt(cfg.legPairs, 10) || 2)))
      : 0;

    // Leg Plate & Drop-In Boxed Stiffeners (Assembled LAST from the open bottom z = 0!)
    // - 6 LEG PLATE sits flush at bottom z in [0, t] (center z = t/2)
    // - 7 LEG BOX SIDE & 8 LEG BOX BRIDGE drop straight up from z = 0 to underside of Top Plate (z = H - t)
    // - Open bottom notches on Skirts let the entire pre-assembled leg box slide in AFTER table welding!
    const legPlateZBot = 0;
    const legPlateZCenter = t / 2;
    const legBoxH = Math.max(24, H - t); // Full web height from skirt bottom (z=0) to underside of Top Plate (z=H-t)
    const legTabW = Math.min(tabW, Math.max(24, Math.round(legPlateSize * 0.44)));
    const legDropTabH = Math.min(tabW, Math.max(20, Math.round(legBoxH * 0.28)));

    // Compute corner & middle leg X/Y centers (centering middle leg walls cleanly between Top Plate holes too!)
    const cornerLegX = Math.max(0, L / 2 - t - legPlateSize / 2);
    const cornerLegY = Math.max(0, W / 2 - t - legPlateSize / 2);
    const legBoxBridgeY = Math.max(0, W / 2 - t - legPlateSize - t / 2);
    const cornerSideWallX = Math.max(0, L / 2 - t - legPlateSize - t / 2);
    const midLegXs = [];
    if (hasAnyLegs && activeLegPairs > 2) {
      const nMid = activeLegPairs - 2;
      const halfWallOff = legPlateSize / 2 + t / 2;
      for (let k = 1; k <= nMid; k++) {
        const rawMx = -cornerLegX + (2 * cornerLegX * k) / (activeLegPairs - 1);
        let bestMx = Math.round(rawMx);
        if (plannedTopHoles.length > 0 && Math.abs(rawMx) > 1) {
          let bestSc = -Infinity;
          const rLo = Math.round(rawMx - pitch * 0.6);
          const rHi = Math.round(rawMx + pitch * 0.6);
          for (let cx = rLo; cx <= rHi; cx++) {
            if (Math.abs(cx) > cornerSideWallX - halfWallOff - 20) continue;
            const gL = minWallHoleGap(cx - halfWallOff - t / 2, cx - halfWallOff + t / 2, legBoxBridgeY - t / 2, W / 2 - t);
            const gR = minWallHoleGap(cx + halfWallOff - t / 2, cx + halfWallOff + t / 2, legBoxBridgeY - t / 2, W / 2 - t);
            const mg = Math.min(gL, gR);
            const sc = (mg >= 3 ? 5000 : 0) + Math.min(mg, 14) * 120 - Math.abs(cx - rawMx);
            if (sc > bestSc) {
              bestSc = sc;
              bestMx = cx;
            }
          }
        }
        midLegXs.push(bestMx);
      }
      // Enforce exact mirror symmetry for left/right pairs
      for (let i = 0; i < Math.floor(midLegXs.length / 2); i++) {
        const j = midLegXs.length - 1 - i;
        const avgAbs = Math.round((Math.abs(midLegXs[i]) + Math.abs(midLegXs[j])) / 2);
        midLegXs[i] = -avgAbs;
        midLegXs[j] = avgAbs;
      }
    }

    // Track minimum steel gap between leg-box walls and Top Plate holes
    let legWallBlockedHoles = 0;
    if (cfg.enableLegPlates && plannedTopHoles.length > 0) {
      if (minWallHoleGap(cornerSideWallX - t / 2, cornerSideWallX + t / 2, legBoxBridgeY - t / 2, W / 2 - t) < 0) legWallBlockedHoles++;
      if (minWallHoleGap(cornerSideWallX - t / 2, L / 2 - t, legBoxBridgeY - t / 2, legBoxBridgeY + t / 2) < 0) legWallBlockedHoles++;
      const halfWallOff = legPlateSize / 2 + t / 2;
      for (const mx of midLegXs) {
        if (minWallHoleGap(mx - halfWallOff - t / 2, mx - halfWallOff + t / 2, legBoxBridgeY - t / 2, W / 2 - t) < 0) legWallBlockedHoles++;
        if (minWallHoleGap(mx + halfWallOff - t / 2, mx + halfWallOff + t / 2, legBoxBridgeY - t / 2, W / 2 - t) < 0) legWallBlockedHoles++;
        if (minWallHoleGap(mx - halfWallOff, mx + halfWallOff, legBoxBridgeY - t / 2, legBoxBridgeY + t / 2) < 0) legWallBlockedHoles++;
      }
    }

    // ---- Internal Rib Positions (Auto from ribSpacing OR Manual per-axis Long/Short Rib counts!) ----
    let longRibYs = [];
    let shortRibXs = [];
    let maxLongRibs = 0;
    let maxShortRibs = 0;

    // Helper: snap a single rib coordinate symmetrically to the nearest safe steel lane between Top Plate holes
    const snapRibToHoleLane = (rawPos, loBound, hiBound, axisSpan) => {
      const usable = axisSpan - 2 * margin;
      if (usable < 0 || pitch <= 0) return Math.max(loBound, Math.min(hiBound, rawPos));
      const count = Math.floor(usable / pitch) + 1;
      const firstHole = -((count - 1) * pitch) / 2;
      const useQuarter = cfg.holePattern === 'diagonal' && pitch >= 80;
      const step = useQuarter ? (pitch / 2) : pitch;
      if (step <= t + holeDia * 0.5 && !useQuarter) {
        return Math.max(loBound, Math.min(hiBound, rawPos));
      }
      const u = (rawPos - firstHole) / step - 0.5;
      const fl = Math.floor(u);
      const k = Math.abs((u - fl) - 0.5) < 1e-6 ? (rawPos < 0 ? fl : fl + 1) : Math.round(u);
      let best = Math.max(loBound, Math.min(hiBound, rawPos));
      let bestDist = Infinity;
      for (let dk = -3; dk <= 3; dk++) {
        const cand = Math.round((firstHole + (k + dk + 0.5) * step) * 100) / 100;
        if (cand < loBound || cand > hiBound) continue;
        const dist = Math.abs(cand - rawPos);
        if (dist < bestDist - 1e-6 || (Math.abs(dist - bestDist) <= 1e-6 && Math.abs(cand) > Math.abs(best))) {
          bestDist = dist;
          best = cand;
        }
      }
      return best;
    };

    // Helper: place an exact requested count `n` of ribs symmetrically across [loBound, hiBound],
    // snapping each rib to a safe steel lane between Top Plate holes without colliding!
    const placeExactRibsInSpan = (n, spanLo, spanHi, loBound, hiBound, axisSpan) => {
      if (n <= 0 || hiBound < loBound) return [];
      const minSep = Math.max(t * 2 + 12, Math.min(pitch * 0.45, 36));
      const out = [];
      for (let i = 1; i <= n; i++) {
        const rawPos = spanLo + ((spanHi - spanLo) * i) / (n + 1);
        const snapped = snapRibToHoleLane(rawPos, loBound, hiBound, axisSpan);
        out.push(snapped);
      }
      out.sort((a, b) => a - b);
      // Deduplicate only true overlaps (two ribs snapped to the exact same lane); try shifting neighbor lane if needed
      const dedup = [];
      for (let idx = 0; idx < out.length; idx++) {
        const val = out[idx];
        if (dedup.length === 0 || val - dedup[dedup.length - 1] >= minSep) {
          dedup.push(val);
        }
      }
      return dedup;
    };

    // Compute physical corridor bounds & max rib counts for UI steppers
    const minRibPitchMm = Math.max(t * 3 + 28, Math.min(pitch, 55));
    const maxLongRibAbsY = cfg.enableLegPlates
      ? (W / 2 - t - legPlateSize - t - 10)
      : (W / 2 - t - Math.max(25, holeDia));
    maxLongRibs = maxLongRibAbsY >= 12
      ? Math.max(1, Math.min(12, Math.floor((2 * maxLongRibAbsY) / minRibPitchMm) + 1))
      : 0;

    // Build Short Rib open bays (between Corner & Middle Leg Boxes when enabled, else full table length L)
    const shortBays = [];
    if (cfg.enableLegPlates) {
      const halfMidBox = legPlateSize / 2 + t + 10;
      const cornerClear = L / 2 - t - legPlateSize - t - 10;
      const sortedMids = [...midLegXs].sort((a, b) => a - b);
      for (let i = 0; i <= sortedMids.length; i++) {
        const leftIsMid = i > 0;
        const rightIsMid = i < sortedMids.length;
        const mxL = leftIsMid ? sortedMids[i - 1] : null;
        const mxR = rightIsMid ? sortedMids[i] : null;
        const bayLo = leftIsMid ? (mxL + halfMidBox) : -cornerClear;
        const bayHi = rightIsMid ? (mxR - halfMidBox) : cornerClear;
        if (bayHi - bayLo >= t * 2 + 12) {
          shortBays.push({ bayLo, bayHi, leftIsMid, rightIsMid, mxL, mxR });
        }
      }
    } else {
      const clearL = L / 2 - t - Math.max(25, holeDia);
      if (clearL >= 12) {
        shortBays.push({ bayLo: -clearL, bayHi: clearL, leftIsMid: false, rightIsMid: false, mxL: null, mxR: null });
      }
    }
    const totalShortBayWidth = shortBays.reduce((acc, b) => acc + Math.max(0, b.bayHi - b.bayLo), 0);
    maxShortRibs = totalShortBayWidth >= 24
      ? Math.max(shortBays.length, Math.min(18, Math.floor(totalShortBayWidth / minRibPitchMm) + shortBays.length))
      : 0;

    if (cfg.enableRibs) {
      const ribSp = Number(cfg.ribSpacing) || 400;

      // 1. LONG RIBS (running along L, positioned along Width W)
      if (cfg.longRibAuto === false) {
        const reqLong = Math.max(0, Math.min(maxLongRibs, parseInt(cfg.longRibCount, 10) || 0));
        if (reqLong > 0 && maxLongRibAbsY >= 12) {
          const spanHalf = cfg.enableLegPlates ? (maxLongRibAbsY + 25) : (W / 2);
          longRibYs = placeExactRibsInSpan(reqLong, -spanHalf, spanHalf, -maxLongRibAbsY + 4, maxLongRibAbsY - 4, W);
        }
      } else {
        longRibYs = computeRibPositions(W, ribSp, pitch, margin, t, holeDia, cfg.holePattern);
        if (cfg.enableLegPlates) {
          longRibYs = longRibYs.filter(ry => Math.abs(ry) < maxLongRibAbsY);
          if (longRibYs.length === 0 && maxLongRibAbsY >= 20) {
            longRibYs = [snapRibToHoleLane(0, -maxLongRibAbsY + 5, maxLongRibAbsY - 5, W)];
          }
        }
      }

      // 2. SHORT RIBS (running along W, positioned along Length L)
      if (cfg.shortRibAuto === false) {
        const reqShort = Math.max(0, Math.min(maxShortRibs, parseInt(cfg.shortRibCount, 10) || 0));
        if (reqShort > 0 && shortBays.length > 0) {
          if (shortBays.length === 1) {
            const b = shortBays[0];
            const spanHalf = cfg.enableLegPlates ? (Math.abs(b.bayHi) + 25) : (L / 2);
            shortRibXs = placeExactRibsInSpan(reqShort, -spanHalf, spanHalf, b.bayLo + 4, b.bayHi - 4, L);
          } else {
            // Distribute exact `reqShort` ribs across open bays (widest bay-per-rib first, keeping mirror symmetry!)
            const bayCounts = new Array(shortBays.length).fill(0);
            let rem = reqShort;
            while (rem > 0) {
              let bestIdx = 0;
              let bestScore = -1;
              for (let i = 0; i < shortBays.length; i++) {
                const bw = shortBays[i].bayHi - shortBays[i].bayLo;
                const sc = bw / (bayCounts[i] + 1);
                if (sc > bestScore + 1e-6) {
                  bestScore = sc;
                  bestIdx = i;
                }
              }
              const mirrorIdx = shortBays.length - 1 - bestIdx;
              if (mirrorIdx !== bestIdx && rem >= 2 && bayCounts[mirrorIdx] === bayCounts[bestIdx]) {
                bayCounts[bestIdx]++;
                bayCounts[mirrorIdx]++;
                rem -= 2;
              } else {
                bayCounts[bestIdx]++;
                rem -= 1;
              }
            }
            const placed = [];
            for (let i = 0; i < shortBays.length; i++) {
              const cnt = bayCounts[i];
              if (cnt <= 0) continue;
              const b = shortBays[i];
              const sub = placeExactRibsInSpan(cnt, b.bayLo, b.bayHi, b.bayLo + 4, b.bayHi - 4, L);
              for (const rx of sub) placed.push(rx);
            }
            placed.sort((a, b) => a - b);
            for (const rx of placed) {
              if (shortRibXs.length === 0 || rx - shortRibXs[shortRibXs.length - 1] > t * 2 + 12) {
                shortRibXs.push(rx);
              }
            }
          }
        }
      } else if (cfg.enableLegPlates) {
        if (midLegXs.length === 0) {
          const rawShort = computeRibPositions(L, ribSp, pitch, margin, t, holeDia, cfg.holePattern);
          const maxShortRibAbsX = L / 2 - t - legPlateSize - t - 10;
          shortRibXs = rawShort.filter(rx => Math.abs(rx) < maxShortRibAbsX);
        } else {
          const halfMidBox = legPlateSize / 2 + t + 10;
          const placed = [];
          for (const bay of shortBays) {
            const targetFirst = bay.leftIsMid
              ? Math.max(bay.bayLo + 10, bay.mxL + Math.max(halfMidBox + 12, ribSp * 0.5))
              : Math.max(bay.bayLo + 10, -L / 2 + ribSp);
            const targetLast = bay.rightIsMid
              ? Math.min(bay.bayHi - 10, bay.mxR - Math.max(halfMidBox + 12, ribSp * 0.5))
              : Math.min(bay.bayHi - 10, L / 2 - ribSp);

            if (targetLast <= targetFirst + 20) {
              placed.push(snapRibToHoleLane((bay.bayLo + bay.bayHi) / 2, bay.bayLo + 4, bay.bayHi - 4, L));
            } else {
              const segs = Math.max(1, Math.ceil((targetLast - targetFirst) / ribSp));
              for (let s = 0; s <= segs; s++) {
                const rawX = targetFirst + ((targetLast - targetFirst) * s) / segs;
                placed.push(snapRibToHoleLane(rawX, bay.bayLo + 4, bay.bayHi - 4, L));
              }
            }
          }

          placed.sort((a, b) => a - b);
          for (const rx of placed) {
            if (shortRibXs.length === 0 || rx - shortRibXs[shortRibXs.length - 1] > t * 3 + 12) {
              shortRibXs.push(rx);
            }
          }
        }
      } else {
        shortRibXs = computeRibPositions(L, ribSp, pitch, margin, t, holeDia, cfg.holePattern);
      }
    }

    // ---- Shared Tab Centers (guaranteed 100% mating between parts!) ----
    // 1. Long Skirt <-> Top Plate top tabs (along X in [-L/2, +L/2])
    const longSkirtTabXs = distributeTabsInSpan(-L / 2, L / 2, tabW, 280, Math.max(t + 35, tabW));
    // 2. Short Skirt <-> Top Plate top tabs (along Y in [-W/2, +W/2])
    const shortSkirtTabYs = distributeTabsInSpan(-W / 2, W / 2, tabW, 280, Math.max(t + 35, tabW));

    // 3. Corner finger joints between Long Skirt & Short Skirt (along vertical web z in [0, H - t])
    const skirtWebH = Math.max(20, H - t);
    const cornerTabH = Math.min(tabW, Math.max(14, skirtWebH * 0.34));
    const cornerTabCount = skirtWebH >= cornerTabH * 4.2 ? 2 : 1;
    // Centers measured from skirt bottom (z = 0) to skirt shoulder (z = H - t)
    const cornerTabZs = [];
    if (cornerTabCount === 1) {
      cornerTabZs.push(skirtWebH / 2);
    } else {
      cornerTabZs.push(skirtWebH * 0.3);
      cornerTabZs.push(skirtWebH * 0.7);
    }

    // 4. Rib geometry constants
    const ribTotalH = Math.max(20, H - t); // Recessed by t from skirt bottom; top tabs reach z = H
    const ribWebH = Math.max(12, ribTotalH - t); // z in [t, H - t]
    const ribHalfLapH = ribWebH / 2;
    const ribEndTabH = Math.min(tabW, Math.max(14, ribWebH * 0.45));
    // Vertical center of rib end tab in global Z: z = t + ribWebH/2 = H/2
    const ribEndTabZ = t + ribWebH / 2;

    // 5. Long Rib top tabs (along X, avoiding shortRibXs)
    const longRibTopTabXs = distributeTabsAcrossBays(
      -L / 2 + t,
      L / 2 - t,
      shortRibXs,
      Math.max(t + 16, tabW * 0.35),
      tabW,
      2
    );
    // 6. Short Rib top tabs (along Y, avoiding longRibYs)
    const shortRibTopTabYs = distributeTabsAcrossBays(
      -W / 2 + t,
      W / 2 - t,
      longRibYs,
      Math.max(t + 16, tabW * 0.35),
      tabW,
      2
    );

    // ========================================================================
    // PART 1: TOP PLATE (L x W, centered at 0,0)
    // ========================================================================
    const topPts = [];
    const halfNotchW = (tabW + c) / 2;
    const notchDepth = t + c * 0.5;

    // Bottom edge (y = -W/2, going +X from -L/2 to +L/2)
    appendNotchedEdge(
      topPts, -L / 2, -W / 2, L / 2, -W / 2,
      longSkirtTabXs.map(x => ({ lo: x + L / 2 - halfNotchW, hi: x + L / 2 + halfNotchW })),
      0, -notchDepth
    );
    // Right edge (x = +L/2, going +Y from -W/2 to +W/2)
    appendNotchedEdge(
      topPts, L / 2, -W / 2, L / 2, W / 2,
      shortSkirtTabYs.map(y => ({ lo: y + W / 2 - halfNotchW, hi: y + W / 2 + halfNotchW })),
      0, -notchDepth
    );
    // Top edge (y = +W/2, going -X from +L/2 to -L/2)
    appendNotchedEdge(
      topPts, L / 2, W / 2, -L / 2, W / 2,
      [...longSkirtTabXs].reverse().map(x => ({ lo: L / 2 - x - halfNotchW, hi: L / 2 - x + halfNotchW })),
      0, -notchDepth
    );
    // Left edge (x = -L/2, going -Y from +W/2 to -W/2)
    appendNotchedEdge(
      topPts, -L / 2, W / 2, -L / 2, -W / 2,
      [...shortSkirtTabYs].reverse().map(y => ({ lo: W / 2 - y - halfNotchW, hi: W / 2 - y + halfNotchW })),
      0, -notchDepth
    );

    const topOuter = polygonToPrimitives(topPts, reliefR);

    // Internal rib slots in Top Plate
    const topSlotRects = [];
    const topCutouts = [];
    for (const ry of longRibYs) {
      for (const tx of longRibTopTabXs) {
        const rc = { cx: tx, cy: ry, w: tabW + c, h: t + c };
        topSlotRects.push(rc);
        topCutouts.push(buildRectSlotPrimitives(rc.cx, rc.cy, rc.w, rc.h, reliefR));
      }
    }
    for (const rx of shortRibXs) {
      for (const ty of shortRibTopTabYs) {
        const rc = { cx: rx, cy: ty, w: t + c, h: tabW + c };
        topSlotRects.push(rc);
        topCutouts.push(buildRectSlotPrimitives(rc.cx, rc.cy, rc.w, rc.h, reliefR));
      }
    }

    // Fixture grid holes on Top Plate (reusing precomputed colXs, rowYs, plannedTopHoles!)
    const topHoles = [];
    for (let i = 0; i < plannedTopHoles.length; i++) {
      const h = plannedTopHoles[i];
      const key = holeKey('top', h.x, h.y);
      if (removedSet.has(key)) continue;
      if (circleCollidesRects(h.x, h.y, holeDia / 2, topSlotRects, 1.5)) continue;
      topHoles.push({ x: h.x, y: h.y, d: holeDia, kind: 'fixture', key });
    }

    // Grid engraving lines on Top Plate — ALWAYS between cells (između ćelija)
    const topEngrave = [];
    if (cfg.enableEngraving && colXs.length > 0 && rowYs.length > 0) {
      const xMin = -L / 2 + t + 4;
      const xMax = L / 2 - t - 4;
      const yMin = -W / 2 + t + 4;
      const yMax = W / 2 - t - 4;

      for (let j = 0; j < rowYs.length - 1; j++) {
        const ym = (rowYs[j] + rowYs[j + 1]) / 2;
        topEngrave.push({ x1: xMin, y1: ym, x2: xMax, y2: ym });
      }
      if (cfg.holePattern !== 'staggered') {
        for (let i = 0; i < colXs.length - 1; i++) {
          const xm = (colXs[i] + colXs[i + 1]) / 2;
          topEngrave.push({ x1: xm, y1: yMin, x2: xm, y2: yMax });
        }
      }
    }

    // ========================================================================
    // HELPER: Build Skirt (Long or Short)
    // Coordinate system: X in [-span/2, +span/2], Y in [-H/2, +H/2]
    //   y = -H/2 corresponds to global z = 0 (bottom of table)
    //   y = +H/2 - t corresponds to global z = H - t (underside of top plate)
    //   y = +H/2 corresponds to global z = H (top surface of table)
    // ========================================================================
    function buildSkirtPart(partId, codeName, span, topTabPos, ribPos, isLong) {
      const yBot = -H / 2;
      const yShoulder = H / 2 - t;
      const halfTab = tabW / 2;
      const pts = [];

      // Corner joint features along vertical ends (z from 0 to skirtWebH)
      // Long skirt has outward finger tabs at cornerTabZs (protruding to ±span/2, recessed elsewhere by t)
      // Short skirt has mating notches at cornerTabZs (recessed by t at cornerTabZs, extending to ±span/2 elsewhere)
      const cHalfTab = cornerTabH / 2;
      const cHalfNotch = (cornerTabH + c) / 2;

      // Bottom edge: (-span/2 + baseEndInset, yBot) -> (+span/2 - baseEndInset, yBot)
      // Includes OPEN bottom-entry notches for Drop-In Leg Box Sub-Assemblies (assembled LAST!)
      const baseEndInset = isLong ? t : 0;
      const bottomNotches = [];
      if (cfg.enableLegPlates) {
        const plateNotchH = t + c * 0.5;
        const wallNotchH = legDropTabH + c * 0.5;
        if (isLong) {
          for (const side of [-1, 1]) {
            bottomNotches.push({
              lo: side * cornerLegX - (legTabW + c) / 2,
              hi: side * cornerLegX + (legTabW + c) / 2,
              depth: plateNotchH,
            });
            bottomNotches.push({
              lo: side * cornerSideWallX - (t + c) / 2,
              hi: side * cornerSideWallX + (t + c) / 2,
              depth: wallNotchH,
            });
          }
          for (const mx of midLegXs) {
            bottomNotches.push({
              lo: mx - (legTabW + c) / 2,
              hi: mx + (legTabW + c) / 2,
              depth: plateNotchH,
            });
            for (const sSide of [-1, 1]) {
              const wx = mx + sSide * (legPlateSize / 2 + t / 2);
              bottomNotches.push({
                lo: wx - (t + c) / 2,
                hi: wx + (t + c) / 2,
                depth: wallNotchH,
              });
            }
          }
        } else {
          for (const side of [-1, 1]) {
            bottomNotches.push({
              lo: side * cornerLegY - (legTabW + c) / 2,
              hi: side * cornerLegY + (legTabW + c) / 2,
              depth: plateNotchH,
            });
            bottomNotches.push({
              lo: side * legBoxBridgeY - (t + c) / 2,
              hi: side * legBoxBridgeY + (t + c) / 2,
              depth: wallNotchH,
            });
          }
        }
        bottomNotches.sort((a, b) => a.lo - b.lo);
      }

      pts.push({ x: -span / 2 + baseEndInset, y: yBot });
      for (const bn of bottomNotches) {
        if (bn.lo <= -span / 2 + baseEndInset + 2 || bn.hi >= span / 2 - baseEndInset - 2) continue;
        pts.push({ x: bn.lo, y: yBot });
        pts.push({ x: bn.lo, y: yBot + bn.depth });
        pts.push({ x: bn.hi, y: yBot + bn.depth });
        pts.push({ x: bn.hi, y: yBot });
      }
      pts.push({ x: span / 2 - baseEndInset, y: yBot });

      // Right edge: going UP from yBot (z=0) to yShoulder (z=skirtWebH)
      if (isLong) {
        appendNotchedEdge(
          pts, span / 2, yBot, span / 2, yShoulder,
          cornerTabZs.map(z => ({ lo: z - cHalfTab, hi: z + cHalfTab })),
          -t, +tabProtrusion, tabChamfer
        );
      } else {
        appendNotchedEdge(
          pts, span / 2, yBot, span / 2, yShoulder,
          cornerTabZs.map(z => ({ lo: z - cHalfNotch, hi: z + cHalfNotch })),
          0, -(t + c * 0.5)
        );
      }

      // Top edge: going LEFT from +span/2 to -span/2 at yShoulder with recessed chamfered weld tabs protruding UP by tabProtrusion
      // Note: start/end at x = ±(span/2 - baseEndInset)
      const topFeatures = [...topTabPos].reverse().map(p => ({
        lo: span / 2 - p - halfTab,
        hi: span / 2 - p + halfTab,
      }));
      // Build top edge carefully without duplicating corner vertex
      const topRightX = span / 2 - baseEndInset;
      const topLeftX = -span / 2 + baseEndInset;
      pts.push({ x: topRightX, y: yShoulder });
      for (let i = 0; i < topFeatures.length; i++) {
        const f = topFeatures[i];
        const fx1 = span / 2 - f.lo; // larger X
        const fx2 = span / 2 - f.hi; // smaller X
        if (fx1 >= topRightX - 1 || fx2 <= topLeftX + 1) continue;
        pushChamferedTab(pts, fx1, yShoulder, fx2, yShoulder, tabProtrusion, tabChamfer);
      }
      pts.push({ x: topLeftX, y: yShoulder });

      // Left edge: going DOWN from yShoulder (z=skirtWebH) to yBot (z=0)
      if (isLong) {
        appendNotchedEdge(
          pts, -span / 2, yShoulder, -span / 2, yBot,
          [...cornerTabZs].reverse().map(z => ({ lo: skirtWebH - z - cHalfTab, hi: skirtWebH - z + cHalfTab })),
          -t, +tabProtrusion, tabChamfer
        );
      } else {
        appendNotchedEdge(
          pts, -span / 2, yShoulder, -span / 2, yBot,
          [...cornerTabZs].reverse().map(z => ({ lo: skirtWebH - z - cHalfNotch, hi: skirtWebH - z + cHalfNotch })),
          0, -(t + c * 0.5)
        );
      }

      const outer = polygonToPrimitives(pts, reliefR);
      const cutouts = [];
      const blockedRects = [];

      // Internal vertical slots for intersecting rib end tabs
      const slotCenterY = yBot + ribEndTabZ;
      for (const rx of ribPos) {
        const rc = { cx: rx, cy: slotCenterY, w: t + c, h: ribEndTabH + c };
        blockedRects.push(rc);
        cutouts.push(buildRectSlotPrimitives(rc.cx, rc.cy, rc.w, rc.h, reliefR));
      }

      // Keep side skirt fixture holes clear of bottom-entry Leg Box notches (actual notch box; pad applied in collision check)
      for (const bn of bottomNotches) {
        blockedRects.push({
          cx: (bn.lo + bn.hi) / 2,
          cy: yBot + bn.depth / 2,
          w: bn.hi - bn.lo,
          h: bn.depth,
        });
      }

      // Optional lifting pill slot (Long skirts only)
      if (isLong && cfg.enableLiftingHoles && skirtWebH >= 70) {
        const pillH = Math.min(44, Math.max(26, skirtWebH * 0.24));
        const pillW = Math.min(130, Math.max(pillH * 2.2, span * 0.08));
        const pillY = yBot + skirtWebH * 0.5;
        // Only place if it doesn't collide with a center rib slot (shift slightly if needed)
        let pillX = 0;
        if (circleCollidesRects(pillX, pillY, pillW / 2, blockedRects, 8)) {
          // Try shifting into the middle of the bay nearest 0
          const sortedRibs = [...ribPos].sort((a, b) => a - b);
          const edges = [-span / 2 + t, ...sortedRibs, span / 2 - t];
          let bestX = null, bestDist = Infinity;
          for (let i = 0; i < edges.length - 1; i++) {
            if (edges[i + 1] - edges[i] >= pillW + 24) {
              const mid = (edges[i] + edges[i + 1]) / 2;
              if (Math.abs(mid) < bestDist) {
                bestDist = Math.abs(mid);
                bestX = mid;
              }
            }
          }
          if (bestX !== null) pillX = bestX;
        }
        blockedRects.push({ cx: pillX, cy: pillY, w: pillW, h: pillH });
        cutouts.push(buildPillSlotPrimitives(pillX, pillY, pillW, pillH));
      }

      const holes = [];

      // Optional Leg Mount Holes (both ends of every skirt!)
      if (cfg.enableLegMounts) {
        const boltDia = calcBoltClearanceHole(cfg.boltSize);
        const cols = Math.max(1, Math.min(4, parseInt(cfg.legHolesPerRow, 10) || 2));
        const rows = Math.max(1, Math.min(4, parseInt(cfg.legRows, 10) || 2));
        const px = Math.max(boltDia + 4, Number(cfg.legPatternX) || 60);
        const py = Math.max(boltDia + 4, Number(cfg.legPatternY) || 60);
        const fromEdge = Math.max(t + boltDia, Number(cfg.legFromEdge) || 60);
        const fromBot = Math.max(boltDia, Number(cfg.legFromBottom) || 40);

        for (const side of [-1, 1]) {
          for (let rIdx = 0; rIdx < rows; rIdx++) {
            const hy = yBot + fromBot + rIdx * py;
            if (hy + boltDia / 2 > yShoulder - 6) continue;
            for (let cIdx = 0; cIdx < cols; cIdx++) {
              const hx = side < 0
                ? (-span / 2 + fromEdge + cIdx * px)
                : (span / 2 - fromEdge - cIdx * px);
              if (Math.abs(hx) + boltDia / 2 > span / 2 - t - 4) continue;
              const key = holeKey(partId, hx, hy);
              if (removedSet.has(key)) continue;
              holes.push({ x: hx, y: hy, d: boltDia, kind: 'leg', key });
              // Keep fixture holes away from leg mount holes
              blockedRects.push({ cx: hx, cy: hy, w: boltDia + 10, h: boltDia + 10 });
            }
          }
        }
      }

      // Optional Fixture Holes on skirts — EXACT SAME pitch, edge margin & hole pattern as Top Plate!
      // Horizontal columns align 1:1 with Top Plate colXs (Long Skirt) / rowYs (Short Skirt),
      // and vertical rows use exact margin from table top (+H/2) and bottom (-H/2) with exact pitch!
      if (cfg.enableSkirtHoles) {
        const skColXs = isLong ? colXs : rowYs;
        const usableH = H - 2 * margin;
        const skRowYs = [];
        if (usableH >= 0) {
          const nRows = Math.floor(usableH / pitch) + 1;
          const spanY = (nRows - 1) * pitch;
          for (let rIdx = 0; rIdx < nRows; rIdx++) {
            skRowYs.push(-spanY / 2 + rIdx * pitch);
          }
        }

        const tryAddSkirtHole = (hx, hy) => {
          // Physical clearance against vertical end joints, bottom edge, and underside of Top Plate
          if (Math.abs(hx) + holeDia / 2 > span / 2 - t - 1) return;
          if (hy - holeDia / 2 < yBot + 1) return;
          if (hy + holeDia / 2 > yShoulder - 1) return;
          if (circleCollidesRects(hx, hy, holeDia / 2, blockedRects, 3)) return;
          const key = holeKey(partId, hx, hy);
          if (removedSet.has(key)) return;
          holes.push({ x: hx, y: hy, d: holeDia, kind: 'fixture', key });
        };

        if (skColXs.length > 0 && skRowYs.length > 0) {
          for (let rIdx = 0; rIdx < skRowYs.length; rIdx++) {
            const hy = skRowYs[rIdx];
            const stagger = cfg.holePattern === 'staggered' && (rIdx % 2 === 1) ? pitch / 2 : 0;
            for (let cIdx = 0; cIdx < skColXs.length; cIdx++) {
              const hx = skColXs[cIdx] + stagger;
              if (hx > span / 2 - margin + 0.01) continue;
              tryAddSkirtHole(hx, hy);
            }
          }

          // Match Top Plate diagonal center holes when Diagonal pattern is active
          if (cfg.holePattern === 'diagonal' && skColXs.length > 1 && skRowYs.length > 1) {
            const diagDist = (pitch / 2) * Math.SQRT2;
            if (diagDist > holeDia + 3) {
              for (let rIdx = 0; rIdx < skRowYs.length - 1; rIdx++) {
                const dy = (skRowYs[rIdx] + skRowYs[rIdx + 1]) / 2;
                for (let cIdx = 0; cIdx < skColXs.length - 1; cIdx++) {
                  const dx = (skColXs[cIdx] + skColXs[cIdx + 1]) / 2;
                  tryAddSkirtHole(dx, dy);
                }
              }
            }
          }
        }
      }

      return {
        id: partId,
        codeName,
        width: span,
        height: H,
        qty: 2,
        outer,
        cutouts,
        holes,
        engrave: [],
        cutoutAreas: blockedRects.length, // refined below
      };
    }

    const longSkirt = buildSkirtPart('long', '2 LONG SKIRT', L, longSkirtTabXs, shortRibXs, true);
    const shortSkirt = buildSkirtPart('short', '3 SHORT SKIRT', W, shortSkirtTabYs, longRibYs, false);

    // ========================================================================
    // HELPER: Build Internal Support Rib (Long Rib or Short Rib)
    // Coordinate system: X in [-span/2, +span/2], Y in [-ribTotalH/2, +ribTotalH/2]
    //   yBot = -ribTotalH/2           -> global z = t
    //   yShoulder = ribTotalH/2 - t   -> global z = H - t
    //   yTop = ribTotalH/2            -> global z = H
    //   End tabs protrude outward by t at X = ±span/2 (body X in [-(span/2 - t), +(span/2 - t)])
    //   Half-lap slots:
    //     Long Rib: upward from yBot to yMid + c/2 at each shortRibX
    //     Short Rib: downward from yShoulder to yMid - c/2 at each longRibY
    // ========================================================================
    function buildRibPart(partId, codeName, span, qty, topTabPos, crossPos, slotsFromBottom) {
      const yBot = -ribTotalH / 2;
      const yShoulder = ribTotalH / 2 - t;
      const yMid = yBot + ribHalfLapH;
      const xBody = span / 2 - t;
      const endTabMidY = yBot + ribWebH / 2;
      const halfEndTab = ribEndTabH / 2;
      const halfTopTab = tabW / 2;
      const halfSlotW = (t + c) / 2;

      const pts = [];

      // Bottom edge: (-xBody, yBot) -> (+xBody, yBot)
      if (slotsFromBottom) {
        const sortedCross = [...crossPos].sort((a, b) => a - b);
        pts.push({ x: -xBody, y: yBot });
        for (const cx of sortedCross) {
          const sx1 = cx - halfSlotW;
          const sx2 = cx + halfSlotW;
          if (sx1 <= -xBody + 2 || sx2 >= xBody - 2) continue;
          pts.push({ x: sx1, y: yBot });
          pts.push({ x: sx1, y: yMid + c / 2 });
          pts.push({ x: sx2, y: yMid + c / 2 });
          pts.push({ x: sx2, y: yBot });
        }
        pts.push({ x: xBody, y: yBot });
      } else {
        pts.push({ x: -xBody, y: yBot });
        pts.push({ x: xBody, y: yBot });
      }

      // Right end with centered recessed chamfered end tab protruding outward by tabProtrusion
      pushChamferedTab(pts, xBody, endTabMidY - halfEndTab, xBody, endTabMidY + halfEndTab, tabProtrusion, tabChamfer);
      pts.push({ x: xBody, y: yShoulder });

      // Top edge: (+xBody, yShoulder) -> (-xBody, yShoulder)
      // Contains recessed chamfered top tabs protruding UP (+tabProtrusion) AND (if !slotsFromBottom) half-lap slots
      const topEvents = [];
      for (const tx of topTabPos) {
        topEvents.push({ type: 'tab', lo: tx - halfTopTab, hi: tx + halfTopTab });
      }
      if (!slotsFromBottom) {
        for (const cx of crossPos) {
          topEvents.push({ type: 'slot', lo: cx - halfSlotW, hi: cx + halfSlotW });
        }
      }
      // Sort descending by hi since we walk from +xBody to -xBody
      topEvents.sort((a, b) => b.hi - a.hi);

      for (const ev of topEvents) {
        if (ev.hi >= xBody - 1 || ev.lo <= -xBody + 1) continue;
        if (ev.type === 'tab') {
          pushChamferedTab(pts, ev.hi, yShoulder, ev.lo, yShoulder, tabProtrusion, tabChamfer);
        } else {
          pts.push({ x: ev.hi, y: yShoulder });
          pts.push({ x: ev.hi, y: yMid - c / 2 });
          pts.push({ x: ev.lo, y: yMid - c / 2 });
          pts.push({ x: ev.lo, y: yShoulder });
        }
      }
      pts.push({ x: -xBody, y: yShoulder });

      // Left end with centered recessed chamfered end tab protruding outward by tabProtrusion
      pushChamferedTab(pts, -xBody, endTabMidY + halfEndTab, -xBody, endTabMidY - halfEndTab, tabProtrusion, tabChamfer);

      const outer = polygonToPrimitives(pts, reliefR);

      // Structural Warren-truss triangular cutouts scaled dynamically by rib span & steel thickness t:
      //  - Longer ribs & thinner steel -> smaller cutouts, wider top/bottom chords & diagonal struts
      //  - Shorter ribs & thicker steel -> proportionally larger cutouts while preserving full stiffness
      const ribCutouts = [];
      if (cfg.enableRibTruss !== false && t >= 5) {
        const tp = computeRibTrussParams(ribWebH, t, span);
        const triYBot = yBot + tp.flangeH;
        const triYTop = yShoulder - tp.flangeH;
        const endClear = tp.endPad;
        const slotClear = halfSlotW + tp.slotPad;

        const sortedCross = [...crossPos]
          .filter(cx => cx > -xBody + 10 && cx < xBody - 10)
          .sort((a, b) => a - b);

        // Split rib span into clear bays between ends and cross-rib half-lap slots
        const bays = [];
        let curStart = -xBody + endClear;
        for (const cx of sortedCross) {
          const bayEnd = cx - slotClear;
          if (bayEnd > curStart + 56) {
            bays.push([curStart, bayEnd]);
          }
          curStart = cx + slotClear;
        }
        const finalEnd = xBody - endClear;
        if (finalEnd > curStart + 56) {
          bays.push([curStart, finalEnd]);
        }

        for (const [bLo, bHi] of bays) {
          const tris = buildWarrenTrussBayCutouts(bLo, bHi, triYBot, triYTop, t, tp);
          for (const tr of tris) ribCutouts.push(tr);
        }
      }

      return {
        id: partId,
        codeName,
        width: span,
        height: ribTotalH,
        qty,
        outer,
        cutouts: ribCutouts,
        holes: [],
        engrave: [],
      };
    }

    const parts = [
      {
        id: 'top',
        codeName: '1 TOP PLATE',
        width: L,
        height: W,
        qty: 1,
        outer: topOuter,
        cutouts: topCutouts,
        holes: topHoles,
        engrave: topEngrave,
      },
      longSkirt,
      shortSkirt,
    ];

    if (cfg.enableRibs && longRibYs.length > 0) {
      parts.push(buildRibPart('long_rib', '4 LONG RIB', L, longRibYs.length, longRibTopTabXs, shortRibXs, true));
    }
    if (cfg.enableRibs && shortRibXs.length > 0) {
      parts.push(buildRibPart('short_rib', '5 SHORT RIB', W, shortRibXs.length, shortRibTopTabYs, longRibYs, false));
    }

    // ========================================================================
    // PARTS 6, 7, 8: DROP-IN 4-SIDED LEG POCKET SUB-ASSEMBLY (ASSEMBLED LAST!)
    //   Assemble 6 + 7 + 8 on the bench, then slide straight in from the open
    //   bottom (z = 0 -> +Z) AFTER the entire table box is already welded!
    // ========================================================================
    if (cfg.enableLegPlates) {
      const totalLegs = activeLegPairs * 2;
      const midLegsCount = midLegXs.length * 2;
      const hp = legPlateSize / 2;
      const hlt = legTabW / 2;
      const hbh = legBoxH / 2;
      const lpCutout = buildRectSlotPrimitives(0, 0, cutoutW, cutoutD, reliefR);

      // 6 LEG PLATE: flush at bottom z in [0, t], 1 recessed chamfered tab on ALL 4 edges
      //   + 4 corner clean-out / debris drain holes so welding spatter & dust drop right out!
      const pPts = [{ x: -hp, y: -hp }];
      // Bottom edge (-Y) going +X
      pushChamferedTab(pPts, -hlt, -hp, hlt, -hp, tabProtrusion, tabChamfer);
      pPts.push({ x: hp, y: -hp });
      // Right edge (+X) going +Y
      pushChamferedTab(pPts, hp, -hlt, hp, hlt, tabProtrusion, tabChamfer);
      pPts.push({ x: hp, y: hp });
      // Top edge (+Y) going -X
      pushChamferedTab(pPts, hlt, hp, -hlt, hp, tabProtrusion, tabChamfer);
      pPts.push({ x: -hp, y: hp });
      // Left edge (-X) going -Y
      pushChamferedTab(pPts, -hp, hlt, -hp, -hlt, tabProtrusion, tabChamfer);
      const legPlateHoles = [];
      const cornerBand = (legPlateSize - Math.max(cutoutW, cutoutD)) / 2;
      if (cornerBand >= 28) {
        const drainDia = Math.min(18, Math.max(10, Math.round(cornerBand * 0.42)));
        const dOff = hp - cornerBand / 2;
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const hx = sx * dOff;
            const hy = sy * dOff;
            legPlateHoles.push({ x: hx, y: hy, d: drainDia, kind: 'drain', key: holeKey('leg_plate', hx, hy) });
          }
        }
      }
      parts.push({
        id: 'leg_plate',
        codeName: '6 LEG PLATE',
        width: legPlateSize + 2 * t,
        height: legPlateSize + 2 * t,
        bodySize: legPlateSize,
        qty: totalLegs,
        outer: polygonToPrimitives(pPts, reliefR),
        cutouts: [lpCutout],
        holes: legPlateHoles,
        engrave: [],
        tubeCutout: { w: cutoutW, d: cutoutD },
      });

      // Full-height Rounded-Rectangle Clean-Out / Access Window for vertical stiffener walls (7 & 8):
      // Keeps a fixed low bottom lip (t + 16 mm) right above the Leg Plate so you can ALWAYS reach
      // the bottom of the leg pocket for cleaning/welding even on tall 300-500 mm tables,
      // while preserving beefy vertical end posts + top/bottom structural chords!
      const winBotFlange = t + 16; // Fixed low lip above Leg Plate regardless of table height!
      const winTopFlange = Math.max(20, Math.min(44, Math.round(legBoxH * 0.14)));
      const winSidePost = Math.max(22, Math.round(legPlateSize * 0.16));
      const winW = legPlateSize - 2 * winSidePost;
      const winH = legBoxH - winTopFlange - winBotFlange;
      const hasAccessWindow = winW >= 34 && winH >= 24;
      const winCornerR = Math.min(26, winW * 0.34, winH * 0.44);
      const winCenterY = -hbh + winBotFlange + winH / 2;

      // 7 LEG BOX SIDE: body X in [-(lpSize+t)/2, +(lpSize+t)/2]
      //   - Bottom-left (-X, z in [0, legDropTabH]): drop-in tab into Long Skirt open bottom notch
      //   - Bottom center (x = -t/2, z in [0, t]): open bottom notch over Leg Plate tab
      //   - Bottom-right (+X, z in [0, legDropTabH]): recessed 90° corner step receiving Bridge end tab
      //   - Center stadium clean-out access window (x = -t/2)
      const sideBodyLen = legPlateSize + t;
      const hsb = sideBodyLen / 2;
      const plateNotchH = t + c * 0.5;
      const plateHalfNotch = (legTabW + c) / 2;
      const cornerStepX = hsb - t - c * 0.5;
      const cornerStepY = -hbh + legDropTabH + c * 0.5;

      const sideTabCh = Math.min(tabChamfer, tabProtrusion * 0.45, legDropTabH * 0.28);
      const sidePts = [
        { x: -hsb - tabProtrusion + sideTabCh, y: -hbh },
        { x: -t / 2 - plateHalfNotch, y: -hbh },
        { x: -t / 2 - plateHalfNotch, y: -hbh + plateNotchH },
        { x: -t / 2 + plateHalfNotch, y: -hbh + plateNotchH },
        { x: -t / 2 + plateHalfNotch, y: -hbh },
        { x: cornerStepX, y: -hbh },
        { x: cornerStepX, y: cornerStepY },
        { x: hsb, y: cornerStepY },
        { x: hsb, y: hbh },
        { x: -hsb, y: hbh },
        { x: -hsb, y: -hbh + legDropTabH },
        { x: -hsb - tabProtrusion + sideTabCh, y: -hbh + legDropTabH },
        { x: -hsb - tabProtrusion, y: -hbh + legDropTabH - sideTabCh },
        { x: -hsb - tabProtrusion, y: -hbh + sideTabCh },
      ];
      const sideCutouts = hasAccessWindow
        ? [buildRoundedRectSlotPrimitives(-t / 2, winCenterY, winW, winH, winCornerR)]
        : [];
      parts.push({
        id: 'leg_box_side',
        codeName: '7 LEG BOX SIDE',
        width: sideBodyLen + t,
        height: legBoxH,
        bodyLen: sideBodyLen,
        qty: 4 + midLegsCount * 2,
        outer: polygonToPrimitives(sidePts, reliefR),
        cutouts: sideCutouts,
        holes: [],
        engrave: [],
      });

      // 8 LEG BOX BRIDGE: body X in [-lpSize/2, +lpSize/2]
      //   - Both bottom ends (±X, z in [0, legDropTabH]): drop-in tabs into Short Skirt / Side Wall steps
      //   - Bottom center (x = 0, z in [0, t]): open bottom notch over Leg Plate inner tab
      //   - Center stadium clean-out access window (x = 0)
      const bridgePts = [
        { x: -hp - tabProtrusion + sideTabCh, y: -hbh },
        { x: -plateHalfNotch, y: -hbh },
        { x: -plateHalfNotch, y: -hbh + plateNotchH },
        { x: plateHalfNotch, y: -hbh + plateNotchH },
        { x: plateHalfNotch, y: -hbh },
        { x: hp + tabProtrusion - sideTabCh, y: -hbh },
        { x: hp + tabProtrusion, y: -hbh + sideTabCh },
        { x: hp + tabProtrusion, y: -hbh + legDropTabH - sideTabCh },
        { x: hp + tabProtrusion - sideTabCh, y: -hbh + legDropTabH },
        { x: hp, y: -hbh + legDropTabH },
        { x: hp, y: hbh },
        { x: -hp, y: hbh },
        { x: -hp, y: -hbh + legDropTabH },
        { x: -hp - tabProtrusion + sideTabCh, y: -hbh + legDropTabH },
        { x: -hp - tabProtrusion, y: -hbh + legDropTabH - sideTabCh },
        { x: -hp - tabProtrusion, y: -hbh + sideTabCh },
      ];
      const bridgeCutouts = hasAccessWindow
        ? [buildRoundedRectSlotPrimitives(0, winCenterY, winW, winH, winCornerR)]
        : [];
      parts.push({
        id: 'leg_box_bridge',
        codeName: '8 LEG BOX BRIDGE',
        width: legPlateSize + 2 * t,
        height: legBoxH,
        bodyLen: legPlateSize,
        qty: totalLegs,
        outer: polygonToPrimitives(bridgePts, reliefR),
        cutouts: bridgeCutouts,
        holes: [],
        engrave: [],
      });
    }

    // 9 LEG END CAP, 10 CASTOR BRACKET & 11 CASTOR GUSSET: generated whenever Tube Legs are enabled
    // (independent of Bottom Leg Plates so tube legs & IGES export ALWAYS work!)
    if (cfg.enableLegs && activeLegPairs > 0) {
      const totalLegs = activeLegPairs * 2;
      {
        const fpW = legTubeW;
        const fpD = legTubeD;
        const hfw = fpW / 2;
        const hfd = fpD / 2;
        const fpPts = [
          { x: -hfw, y: -hfd },
          { x:  hfw, y: -hfd },
          { x:  hfw, y:  hfd },
          { x: -hfw, y:  hfd },
        ];
        const fpHoles = [
          { x: 0, y: 0, d: 21, kind: 'leg', key: holeKey('leg_foot_plate', 0, 0) },
        ];
        parts.push({
          id: 'leg_foot_plate',
          codeName: '9 LEG END CAP',
          width: fpW,
          height: fpD,
          qty: totalLegs,
          outer: polygonToPrimitives(fpPts, 0),
          cutouts: [],
          holes: fpHoles,
          engrave: [],
        });

        // 10 CASTOR BRACKET & 11 CASTOR GUSSET: Separate side-mounted screw-down castor bracket
        //   interlocking directly INTO the corner leg tube wall with laser-cut tabs & slots
        //   (exact same tab-and-slot + dog-bone joint system as the table plates!)
        if ((cfg.legFootType || 'combo') === 'combo') {
          const legTubeWall = Math.max(1.5, Math.min(12, Number(cfg.legTubeWall) || 4));
          const legTubeOuterRadius = Math.max(0.5, Math.min(Math.min(legTubeW, legTubeD) * 0.42, cfg.legTubeOuterRadius != null ? Number(cfg.legTubeOuterRadius) : legTubeWall * 2));
          const tubeTabD = legTubeWall; // Tab depth matches tube wall thickness (flush with inner bore!)
          const brkLen = 115; // Horizontal outrigger projection from leg tube outer face
          const brkW = legTubeD; // Matches tube side face cleanly
          const hbl = brkLen / 2;
          const hbw = brkW / 2;
          const gW = 90;
          const gH = 85;
          const gTabW = Math.min(34, Math.max(18, Math.round(gW * 0.36)));
          const gTubeTabH = Math.min(34, Math.max(18, Math.round(gH * 0.36)));
          const gussetEdgePad = Math.max(5, Math.min(8, Math.round(t * 0.75)));
          // Keep both gusset slots strictly inside the flat face of the tube wall (clear of outer corner radius R!)
          const tubeFlatHalf = Math.max(10, hbw - legTubeOuterRadius - 2);
          const maxFlatGussetOff = Math.max(10, tubeFlatHalf - (t + c) / 2);
          const gussetSideOff = Math.round(Math.min(Math.max(14, hbw - t / 2 - gussetEdgePad), maxFlatGussetOff) * 10) / 10;
          const brkTubeTabW = Math.min(Math.round(brkW * 0.44), Math.max(18, Math.round(tubeFlatHalf * 1.5)));
          const hBrkTab = brkTubeTabW / 2;
          const gussetSlotLocalX = -hbl + gW / 2;

          // 10 CASTOR BRACKET outer contour with centered chamfered interlocking tab on tube-facing left edge
          const tubeTabCh = Math.round(Math.min(tabChamfer, tubeTabD * 0.38) * 10) / 10;
          const brkPts = [
            { x: -hbl, y: -hbw },
            { x:  hbl, y: -hbw },
            { x:  hbl, y:  hbw },
            { x: -hbl, y:  hbw },
          ];
          pushChamferedTab(brkPts, -hbl, hBrkTab, -hbl, -hBrkTab, tubeTabD, tubeTabCh);
          // 2 closed slots with dog-bone reliefs locking the 2 triangular gusset bottom tabs!
          const brkCutouts = [
            buildRectSlotPrimitives(gussetSlotLocalX, -gussetSideOff, gTabW + c, t + c, reliefR),
            buildRectSlotPrimitives(gussetSlotLocalX,  gussetSideOff, gTabW + c, t + c, reliefR),
          ];
          // M20 threaded lifting spindle hole centered 78 mm out from tube face (clear of Ø100 wheel swivel!)
          const holeLocalX = -hbl + 78;
          parts.push({
            id: 'castor_bracket',
            codeName: '10 CASTOR BRACKET',
            width: brkLen + 2 * tubeTabD,
            height: brkW,
            bodyLen: brkLen,
            tubeTabD,
            brkTubeTabW,
            stemOffsetFromTube: 78,
            gussetSideOff,
            qty: 4, // Corner legs ONLY in combo mode (middle legs use leveling feet only!)
            outer: polygonToPrimitives(brkPts, reliefR),
            cutouts: brkCutouts,
            holes: [{ x: holeLocalX, y: 0, d: 21, kind: 'leg', key: holeKey('castor_bracket', holeLocalX, 0) }],
            engrave: [],
          });

          // 11 CASTOR GUSSET: 2 triangular reinforcement ribs per corner leg with:
          //   - Bottom recessed chamfered tab protruding down by `tabProtrusion` into 10 CASTOR BRACKET slot
          //   - Left vertical chamfered tab protruding into corner leg tube wall by `tubeTabD` (`legTubeWall`)!
          const hgTab = gTabW / 2;
          const hGTubeTab = gTubeTabH / 2;
          const gPts = [{ x: -gW / 2, y: -gH / 2 }];
          pushChamferedTab(gPts, -hgTab, -gH / 2, hgTab, -gH / 2, tabProtrusion, tabChamfer);
          gPts.push({ x: gW / 2, y: -gH / 2 }, { x: -gW / 2, y: gH / 2 });
          pushChamferedTab(gPts, -gW / 2, hGTubeTab, -gW / 2, -hGTubeTab, tubeTabD, tubeTabCh);
          parts.push({
            id: 'castor_gusset',
            codeName: '11 CASTOR GUSSET',
            width: gW + 2 * tubeTabD,
            height: gH + 2 * t,
            bodyLen: gW,
            bodyH: gH,
            tubeTabD,
            gTubeTabH,
            qty: 8, // 2 gussets × 4 corner legs ONLY in combo mode
            outer: polygonToPrimitives(gPts, reliefR),
            cutouts: [],
            holes: [],
            engrave: [],
          });
        }
      }
    }

    // ========================================================================
    // Generate Clamping & Fixturing Tools (Accessories — same t, c, dog-bones!)
    // ========================================================================
    let accessories = {
      activePackage: 'none',
      params: null,
      catalogDetails: [],
      activeParts: [],
      active3DTools: [],
      totalToolCount: 0,
      totalLaserParts: 0,
      totalWeightKg: 0,
      totalCutLengthMm: 0,
      totalHolesCount: 0,
    };
    if (global.WTG && global.WTG.Accessories) {
      accessories = global.WTG.Accessories.generateAccessories(cfg, {
        polygonToPrimitives,
        buildRectSlotPrimitives,
        buildPillSlotPrimitives,
        buildRoundedRectSlotPrimitives,
        primitivesLength,
      });
    }

    const tableParts = [...parts];
    if (accessories.activeParts.length > 0) {
      for (const ap of accessories.activeParts) {
        parts.push(ap);
      }
    }

    // ========================================================================
    // Apply Part Name Engraving (ENGRAVE layer using StrokeFont)
    // ========================================================================
    if (cfg.enableNameEngraving && global.WTG && global.WTG.StrokeFont) {
      const SF = global.WTG.StrokeFont;
      for (const part of parts) {
        const txtH = Math.max(8, Math.min(22, part.height * 0.14));
        const tx = -part.width / 2 + t + 10;
        const ty = part.id === 'top'
          ? (part.height / 2 - t - txtH - 12)
          : (-part.height / 2 + 10);
        const segs = SF.textToSegments(part.codeName, tx, ty, txtH);
        for (const s of segs) {
          part.engrave.push(s);
        }
      }
    }

    // ========================================================================
    // Compute per-part & aggregate production metrics
    // ========================================================================
    let totalWeightKg = 0;
    let totalCutLengthMm = 0;
    let totalEngraveMm = 0;
    let totalHolesCount = 0;
    let tableSheetWeightKg = 0;
    let tableCutLengthMm = 0;
    let tableEngraveMm = 0;
    let tableHolesCount = 0;
    let accessoriesWeightKg = 0;
    let accessoriesCutLengthMm = 0;
    let accessoriesEngraveMm = 0;
    let accessoriesHolesCount = 0;

    for (const part of parts) {
      if (part.isAccessory) {
        let engLen = 0;
        for (const e of part.engrave) {
          engLen += distPt(e.x1, e.y1, e.x2, e.y2);
        }
        part.unitEngraveMm = engLen;
        const wtTot = part.unitWeightKg * part.qty;
        const cutTot = part.unitCutLengthMm * part.qty;
        const engTot = engLen * part.qty;
        const holTot = part.holes.length * part.qty;

        accessoriesWeightKg += wtTot;
        accessoriesCutLengthMm += cutTot;
        accessoriesEngraveMm += engTot;
        accessoriesHolesCount += holTot;

        totalWeightKg += wtTot;
        totalCutLengthMm += cutTot;
        totalEngraveMm += engTot;
        totalHolesCount += holTot;
        continue;
      }

      // Gross area approx - slots - holes
      const grossArea = part.width * part.height;
      let holeArea = 0;
      let holePerim = 0;
      for (const h of part.holes) {
        const r = h.d / 2;
        holeArea += Math.PI * r * r;
        holePerim += Math.PI * h.d;
      }
      let cutoutPerim = 0;
      let cutoutAreaEst = 0;
      for (const co of part.cutouts) {
        cutoutPerim += primitivesLength(co);
        if (typeof co.areaMm2 === 'number' && co.areaMm2 > 0) {
          cutoutAreaEst += co.areaMm2;
          continue;
        }
        // Approximate area of cutout from bounding box
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const pr of co) {
          if (pr.type === 'LINE') {
            minX = Math.min(minX, pr.x1, pr.x2);
            maxX = Math.max(maxX, pr.x1, pr.x2);
            minY = Math.min(minY, pr.y1, pr.y2);
            maxY = Math.max(maxY, pr.y1, pr.y2);
          }
        }
        if (isFinite(minX)) cutoutAreaEst += (maxX - minX) * (maxY - minY);
      }

      const outerPerim = primitivesLength(part.outer);
      let engLen = 0;
      for (const e of part.engrave) {
        engLen += distPt(e.x1, e.y1, e.x2, e.y2);
      }

      const netArea = Math.max(grossArea * 0.2, grossArea - holeArea - cutoutAreaEst);
      const unitWeightKg = netArea * t * STEEL_DENSITY_KG_PER_MM3;
      const unitCutLen = outerPerim + cutoutPerim + holePerim;

      part.netAreaMm2 = netArea;
      part.unitWeightKg = unitWeightKg;
      part.totalWeightKg = unitWeightKg * part.qty;
      part.unitCutLengthMm = unitCutLen;
      part.unitEngraveMm = engLen;

      tableSheetWeightKg += unitWeightKg * part.qty;
      tableCutLengthMm += unitCutLen * part.qty;
      tableEngraveMm += engLen * part.qty;
      tableHolesCount += part.holes.length * part.qty;

      totalWeightKg += unitWeightKg * part.qty;
      totalCutLengthMm += unitCutLen * part.qty;
      totalEngraveMm += engLen * part.qty;
      totalHolesCount += part.holes.length * part.qty;
    }

    // ========================================================================
    // Leg Tubes Engineering & Weight Calculation (SHS / RHS hollow profile)
    // ========================================================================
    const enableLegs = !!cfg.enableLegs;
    const legFootType = cfg.legFootType || 'combo'; // 'leveling' | 'castor' | 'combo'
    const comboLiftMode = cfg.comboLiftMode === 'wheels' ? 'wheels' : 'feet';
    const levelingFootHeight = Math.max(20, Math.min(200, Number(cfg.levelingFootHeight) || 65));
    const castorHeight = Math.max(50, Math.min(260, Number(cfg.castorHeight) || 135));
    // In 'combo' mode, table stands on its M20 leveling foot (levelingFootHeight) during normal work;
    // in 'castor' mode, table stands directly on the castor (castorHeight)!
    const footHardwareH = legFootType === 'castor' ? castorHeight : levelingFootHeight;
    const tableWorkHeight = Math.max(H + footHardwareH + 120, Math.min(1200, Number(cfg.tableWorkHeight) || 850));
    const legTubeWall = Math.max(1.5, Math.min(12, Number(cfg.legTubeWall) || 4));
    const legTubeOuterRadius = Math.max(0.5, Math.min(Math.min(legTubeW, legTubeD) * 0.42, cfg.legTubeOuterRadius != null ? Number(cfg.legTubeOuterRadius) : legTubeWall * 2));
    // Tube runs from top of bottom foot plate (y = footHardwareH + t) up through leg plate to underside of Top Plate (y = tableWorkHeight - t)
    const legTubeCutLength = enableLegs ? Math.max(100, Math.round(tableWorkHeight - t - (footHardwareH + t))) : 0;
    const totalLegsCount = hasAnyLegs ? activeLegPairs * 2 : 0;
    const innerW = Math.max(0, legTubeW - 2 * legTubeWall);
    const innerD = Math.max(0, legTubeD - 2 * legTubeWall);
    const tubeSectionAreaMm2 = Math.max(10, legTubeW * legTubeD - innerW * innerD);
    const legTubeUnitWeightKg = enableLegs ? (tubeSectionAreaMm2 * legTubeCutLength * STEEL_DENSITY_KG_PER_MM3) : 0;
    const legTubesTotalWeightKg = legTubeUnitWeightKg * totalLegsCount;
    totalWeightKg += legTubesTotalWeightKg;

    // Compute exact matching laser-cut tube wall slots for the 4 CORNER legs in 'combo' mode
    // (1 horizontal slot for 10 CASTOR BRACKET tab + 2 vertical slots for 11 CASTOR GUSSET tabs!)
    let cornerLegTubeSlots = [];
    let castorBracketSlotX = 0;
    if (enableLegs && legFootType === 'combo' && legTubeCutLength > 0) {
      const brkPart = parts.find(p => p.id === 'castor_bracket');
      const gusPart = parts.find(p => p.id === 'castor_gusset');
      if (brkPart && gusPart) {
        const gBodyH = gusPart.bodyH || 85;
        const baseTableY = tableWorkHeight - H;
        const brkWorldY = Math.min(baseTableY - gBodyH - 12, castorHeight + 25);
        castorBracketSlotX = Math.max(t + 16, Math.min(legTubeCutLength - gBodyH - 16, Math.round(brkWorldY - (footHardwareH + t))));
        const brkSlotW = (brkPart.brkTubeTabW || 34) + c;
        const brkSlotH = t + c;
        const gSlotH = (gusPart.gTubeTabH || 30) + c;
        const gSlotW = t + c;
        const gSideOff = brkPart.gussetSideOff || 24;
        const gSlotCenterX = castorBracketSlotX + t / 2 + gBodyH / 2;

        cornerLegTubeSlots = [
          { kind: 'bracket', cx: castorBracketSlotX, cz: 0,         lenX: brkSlotH, lenZ: brkSlotW },
          { kind: 'gusset',  cx: gSlotCenterX,       cz: -gSideOff, lenX: gSlotH,   lenZ: gSlotW },
          { kind: 'gusset',  cx: gSlotCenterX,       cz:  gSideOff, lenX: gSlotH,   lenZ: gSlotW },
        ];
      }
    }

    // 1D Tube Laser Nesting (3 m / 6 m bars with 300 mm = 30 cm rear chuck dead zone + 0 mm common-line default!)
    let tubeNesting = null;
    if (!skipNesting && global.WTG && global.WTG.TubeNesting) {
      const tubePieces = [];
      if (enableLegs && totalLegsCount > 0 && legTubeCutLength > 0) {
        for (let i = 0; i < totalLegsCount; i++) {
          const isCorner = i < 4;
          const hasSlots = isCorner && cornerLegTubeSlots.length > 0;
          tubePieces.push({
            id: `leg_${i + 1}`,
            label: hasSlots ? `KUTNA #${i + 1}` : `NOGA #${i + 1}`,
            isCorner,
            lengthMm: legTubeCutLength,
            slots: hasSlots ? cornerLegTubeSlots : [],
          });
        }
      }
      tubeNesting = global.WTG.TubeNesting.nestTubes(
        tubePieces,
        cfg.tubeBarFormat || 'auto',
        cfg.tubeDeadZone != null ? cfg.tubeDeadZone : 300,
        cfg.tubeKerf != null ? cfg.tubeKerf : 0,
        { w: legTubeW, d: legTubeD, wall: legTubeWall }
      );
    }

    // ========================================================================
    // Optimal Portrait Multi-Sheet 2D Laser Nesting (2x1, 2.5x1.25, 3x1.5 m)
    // ========================================================================
    let nesting;
    if (skipNesting) {
      nesting = {
        sheets: [],
        instances2D: [],
        nonFittingParts: [],
        totalSheets: 0,
        totalSheetAreaM2: 0,
        totalPartsAreaM2: 0,
        utilizationPct: 0,
        scrapPct: 0,
        formatSummary: '—',
        layoutBounds: { width: 1000, height: 1000, minX: 0, maxX: 1000, minY: 0, maxY: 1000 },
      };
    } else if (global.WTG && global.WTG.Nesting) {
      nesting = global.WTG.Nesting.nestParts(
        parts,
        cfg.sheetFormat || 'auto',
        cfg.nestGap != null ? cfg.nestGap : 8,
        cfg.customSheets,
        cfg.sheetEdgeMargin != null ? cfg.sheetEdgeMargin : 0
      );
    } else {
      // Fallback vertical stack if nesting module is unavailable
      const layoutGap = 40;
      const fallbackInstances = [];
      let curY = 0;
      let maxLayoutW = 0;
      for (const part of parts) {
        for (let copyIdx = 0; copyIdx < part.qty; copyIdx++) {
          fallbackInstances.push({
            instanceId: `${part.id}_${copyIdx}`,
            part,
            copyIdx,
            sheetIdx: 0,
            rot: 0,
            localCx: part.width / 2,
            localCy: curY + part.height / 2,
            cx: part.width / 2,
            cy: curY + part.height / 2,
            placedW: part.width,
            placedH: part.height,
          });
          curY += part.height + layoutGap;
          if (part.width > maxLayoutW) maxLayoutW = part.width;
        }
      }
      const totalH = Math.max(1000, curY - layoutGap);
      nesting = {
        sheets: [],
        instances2D: fallbackInstances,
        nonFittingParts: [],
        totalSheets: 0,
        totalSheetAreaM2: 0,
        totalPartsAreaM2: 0,
        utilizationPct: 0,
        scrapPct: 0,
        formatSummary: '—',
        layoutBounds: {
          width: Math.max(1000, maxLayoutW),
          height: totalH,
          minX: 0,
          maxX: Math.max(1000, maxLayoutW),
          minY: 0,
          maxY: totalH,
        },
      };
    }

    return {
      cfg,
      dims: {
        L, W, H, t, c, tabRecess, tabProtrusion, tabChamfer, ribTotalH, ribWebH,
        legPlateSize, reqLegPlateSize, legTubeW, legTubeD, legTubeTol, cutoutW, cutoutD,
        legPlateZBot, legPlateZCenter, legBoxH, cornerLegX, cornerLegY,
        activeLegPairs, recommendedLegPairs, maxLegPairs, legWallBlockedHoles,
        enableLegs, legFootType, comboLiftMode, levelingFootHeight, castorHeight, footHardwareH, tableWorkHeight, legTubeWall, legTubeOuterRadius, legTubeCutLength, totalLegsCount,
        castorBracketSlotX, cornerLegTubeSlots,
      },
      ribPositions: {
        longRibYs,
        shortRibXs,
        maxLongRibs,
        maxShortRibs,
        longRibAuto: cfg.longRibAuto !== false,
        shortRibAuto: cfg.shortRibAuto !== false,
      },
      legPositions: { cornerLegX, cornerLegY, cornerSideWallX, legBoxBridgeY, midLegXs, legPlateZCenter, legBoxH },
      parts,
      tableParts,
      accessories,
      nesting,
      tubeNesting,
      instances2D: nesting.instances2D,
      layoutBounds: nesting.layoutBounds,
      metrics: {
        totalWeightKg,
        sheetWeightKg: totalWeightKg - legTubesTotalWeightKg,
        tableSheetWeightKg,
        tableCutLengthMm,
        tableEngraveMm,
        tableHolesCount,
        accessoriesWeightKg,
        accessoriesCutLengthMm,
        accessoriesEngraveMm,
        accessoriesHolesCount,
        legTubeUnitWeightKg,
        legTubesTotalWeightKg,
        totalCutLengthMm,
        totalEngraveMm,
        totalHolesCount,
        nonFittingParts: nesting.nonFittingParts,
      },
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Geometry = {
    SIEGMUND_PRESETS,
    DEFAULT_STATE,
    calcBoltClearanceHole,
    recommendLegPairs,
    holeKey,
    generateModel,
  };
})(window);
