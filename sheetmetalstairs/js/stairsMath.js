/* ============================================================================
 * stairsMath.js — DALMAFENCE Sheet Metal Stairs Parametric Engineering Engine
 * Modeled after SteelCalcPro Stair Geometry + SolidWorks master (skale aut dalmafence.SLDPRT)
 * Supports:
 *   - 3 Stair Layouts: Straight ('straight'), L-Shaped ('l_shaped'), U-Shaped ('u_shaped')
 *   - Flip Left-Right, Use Upper Floor as Top Step, Top Concrete Slab Thickness
 *   - Exact SolidWorks sheet metal physics: t = 4/5/6 mm, R = 1.5*t (6/7.5/9 mm), K = 0.50
 *   - Rectangular auto-relief (0.5*t), Tab & Slot (2x 30mm, ±0.20 mm laser clearance)
 *   - Modular stringer splitting every <=1980 mm along slope + folded steel landing for L/U
 *   - Live Blondel comfort check (600-640 mm), Stringer fit clearance check + Auto-fix, Headroom
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_M3 = 7850;
  const RAD2DEG = 180 / Math.PI;

  const DEFAULT_CONFIG = {
    // Shape & orientation (SteelCalcPro style)
    shape: 'straight',         // 'straight' | 'l_shaped' | 'u_shaped'
    flipLR: false,             // Flip stair left-right
    useUpperFloorAsTopStep: true, // SW hides top tread (16 visible treads for 17 rises)
    topSlabThickness: 220,     // Top concrete slab thickness (mm)

    // Primary Straight Dimensions (SolidWorks master defaults)
    totalHeight: 2918,         // Y — Height of opening (mm)
    totalRun: 4542,            // X — Length of opening (mm)
    totalWidth: 1000,          // W — Outside width bar-to-bar (mm)

    // L-Shaped / U-Shaped Plan Dimensions & Flight Distribution
    planLengthA: 3400,         // A — Upper leg total plan length including landing (mm)
    planDepthB: 2400,          // B — Lower leg total plan depth (L) or total U width (U) (mm)
    uGap: 140,                 // Well gap between flights in U-shaped stair (mm)
    lowerFlightTreads: 6,      // Number of treads on lower flight (L/U)
    upperFlightTreads: 9,      // Number of treads on upper flight (L/U)

    // Step count mode (Straight)
    stepCountMode: 'auto',     // 'auto' (SW equation 170..190 mm) | 'manual'
    manualRises: 17,           // Vertical rises (brojs - 1)

    // Sheet Metal & Stringer Profile (SolidWorks master)
    thickness: 4,              // 4 | 5 | 6 mm
    autoBendRadius: true,      // R = 1.5 * t
    bendRadius: 6.0,           // mm
    kFactor: 0.50,             // K-Factor
    reliefRatio: 0.50,         // Rectangular auto-relief ratio
    stringerHeight: 300,       // Bar / C-channel height (240..320 mm)
    stringerFlange: 80,        // C-channel flange width (mm)
    stepFrontLip: 50,          // Folded tread front/rear lip (mm)
    stepReturnLip: 20,         // Folded tread lower return flange (mm)

    // Tab & Slot & Modular Splitting
    tabCount: 2,
    tabLength: 30,
    tabEdgeOffset: 20,
    tabClearance: 0.20,        // ±0.20 mm laser clearance
    tabWeldPocket: 1.0,        // Leaves 1 mm weld pocket on outside face
    enableSplit: true,
    maxSegmentLen: 1980,       // Modular split every 1980 mm (Plane30..35)
    mountingHoleDia: 13.0,     // Ø13 mm for M12 anchors
    cornerFillet: 10.0,        // R10 mm

    // Finish & Options
    treadSurface: 'smooth',    // 'smooth' | 'checkered' | 'wood_inlay'
    railing: 'none',           // 'none' | 'left' | 'right' | 'both'
    finish: 'ral9005',

    // Nesting & DXF
    sheetFormat: 'auto',
    partSpacing: 8,
    sheetMargin: 10,
    dxfLayerMode: 'cypcut2',
  };

  const FINISH_CATALOG = {
    raw:        { labelHr: 'Sirovi čelik (S235/S355)',        color: 0x727b82, metalness: 0.78, roughness: 0.42, eurPerM2: 0 },
    galvanized: { labelHr: 'Vruće cinčanje (HDG)',            color: 0xb6bfc6, metalness: 0.72, roughness: 0.34, eurPerM2: 24 },
    ral9005:    { labelHr: 'Plastifikacija RAL 9005 Crna',    color: 0x22262a, metalness: 0.28, roughness: 0.46, eurPerM2: 28 },
    ral7016:    { labelHr: 'Plastifikacija RAL 7016 Antracit',color: 0x383f45, metalness: 0.32, roughness: 0.45, eurPerM2: 28 },
    ral7035:    { labelHr: 'Plastifikacija RAL 7035 Siva',    color: 0xc8cdd0, metalness: 0.22, roughness: 0.48, eurPerM2: 28 },
    ral9003:    { labelHr: 'Plastifikacija RAL 9003 Bijela',  color: 0xebeef0, metalness: 0.16, roughness: 0.44, eurPerM2: 30 },
  };

  const SHEET_FORMATS = [
    { id: '2000x1000', label: '2000 × 1000 mm (Mali format)',    w: 2000, h: 1000 },
    { id: '2500x1250', label: '2500 × 1250 mm (Srednji format)', w: 2500, h: 1250 },
    { id: '3000x1500', label: '3000 × 1500 mm (Veliki format)',  w: 3000, h: 1500 },
  ];

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, dec = 2) { const p = Math.pow(10, dec); return Math.round(v * p) / p; }

  /**
   * SolidWorks Equation auto step count solver: keeps riser in [170, 190] mm.
   */
  function solveAutoRises(H) {
    const minR = Math.max(3, Math.ceil(H / 190));
    const maxR = Math.max(minR, Math.floor(H / 170));
    if (minR <= maxR) {
      let best = maxR, bestErr = Infinity;
      for (let r = minR; r <= maxR; r++) {
        const err = Math.abs((H / r) - 175);
        if (err < bestErr) { bestErr = err; best = r; }
      }
      return best;
    }
    return Math.max(3, Math.round(H / 180));
  }

  /**
   * Suggest ideal lower / upper tread split for L-Shaped or U-Shaped stairs
   * so both flights have similar going (~260-285 mm) and Blondel comfort!
   */
  function suggestIdealDistribution(cfg) {
    const totalRises = solveAutoRises(cfg.totalHeight);
    const landingCountsAsStep = 1; // 1 rise onto landing
    const topStepAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
    const totalTreadsToSplit = Math.max(4, totalRises - landingCountsAsStep - topStepAdj);

    const W = cfg.totalWidth;
    if (cfg.shape === 'l_shaped') {
      const availUpper = Math.max(600, cfg.planLengthA - W);
      const availLower = Math.max(600, cfg.planDepthB - W);
      const ratioLower = availLower / (availLower + availUpper);
      const lower = clamp(Math.round(totalTreadsToSplit * ratioLower), 2, totalTreadsToSplit - 2);
      const upper = Math.max(2, totalTreadsToSplit - lower);
      return { lowerFlightTreads: lower, upperFlightTreads: upper, totalRises };
    } else {
      // U-shaped: both legs share planLengthA - landingDepth (W)
      const lower = Math.floor(totalTreadsToSplit / 2);
      const upper = totalTreadsToSplit - lower;
      return { lowerFlightTreads: Math.max(2, lower), upperFlightTreads: Math.max(2, upper), totalRises };
    }
  }

  /* ==================== 2D PRIMITIVE HELPERS ==================== */
  function polygonToPrimitives(pts) {
    const prims = [];
    const n = pts.length;
    if (n < 3) return prims;
    const corners = pts.map((p, i) => {
      const prev = pts[(i - 1 + n) % n];
      const next = pts[(i + 1) % n];
      const r = p.r || 0;
      if (r <= 0.05) return { p, hasArc: false, start: p, end: p };
      const v1x = prev.x - p.x, v1y = prev.y - p.y;
      const v2x = next.x - p.x, v2y = next.y - p.y;
      const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-4 || l2 < 1e-4) return { p, hasArc: false, start: p, end: p };
      const u1x = v1x / l1, u1y = v1y / l1;
      const u2x = v2x / l2, u2y = v2y / l2;
      const halfA = Math.acos(clamp(u1x * u2x + u1y * u2y, -0.9999, 0.9999)) / 2;
      const tanH = Math.tan(halfA);
      if (tanH < 1e-4) return { p, hasArc: false, start: p, end: p };
      const dist = Math.min(r / tanH, l1 * 0.45, l2 * 0.45);
      const effR = dist * tanH;
      const t1 = { x: p.x + u1x * dist, y: p.y + u1y * dist };
      const t2 = { x: p.x + u2x * dist, y: p.y + u2y * dist };
      const bx = u1x + u2x, by = u1y + u2y, bl = Math.hypot(bx, by);
      if (bl < 1e-6) return { p, hasArc: false, start: p, end: p };
      const cd = effR / Math.sin(halfA);
      const cx = p.x + (bx / bl) * cd, cy = p.y + (by / bl) * cd;
      const a1 = Math.atan2(t1.y - cy, t1.x - cx);
      const a2 = Math.atan2(t2.y - cy, t2.x - cx);
      const ccw = ((t1.x - cx) * (t2.y - cy) - (t1.y - cy) * (t2.x - cx)) > 0;
      return { p, hasArc: true, start: t1, end: t2, cx, cy, r: effR, a1, a2, ccw };
    });
    for (let i = 0; i < n; i++) {
      const c = corners[i], nx = corners[(i + 1) % n];
      if (c.hasArc) prims.push({ type: 'ARC', cx: c.cx, cy: c.cy, r: c.r, startAngle: c.a1, endAngle: c.a2, ccw: c.ccw });
      if (Math.hypot(nx.start.x - c.end.x, nx.start.y - c.end.y) > 0.01) {
        prims.push({ type: 'LINE', x1: c.end.x, y1: c.end.y, x2: nx.start.x, y2: nx.start.y });
      }
    }
    return prims;
  }

  function rectSlotPrimitives(cx, cy, w, h, angleRad = 0) {
    const hw = w / 2, hh = h / 2;
    const c = Math.cos(angleRad), s = Math.sin(angleRad);
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([lx, ly]) => ({
      x: cx + lx * c - ly * s, y: cy + lx * s + ly * c,
    }));
    const prims = [];
    for (let i = 0; i < 4; i++) {
      const a = pts[i], b = pts[(i + 1) % 4];
      prims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    return prims;
  }

  /* ==================== FLAT PATTERN BUILDERS ==================== */
  /**
   * Build the flat pattern for 1 folded Sheet Metal Tread (Gazište — Convert-Solid5: 2 bends of 90°).
   * Exact SolidWorks cross-section (D3@Sketch7 + D1@Sketch7 + D2@Sketch7):
   *   [Return Lip 20 mm] --90°-- [Front Lip 50 mm] --90°-- [Main Horizontal Tread Depth]
   * Left & Right edges of the main tread carry `tabCount` (2) protruding tabs (30 mm × tabDepth).
   */
  function buildTreadFlatPattern(m, treadDepthMm, qty, idSuffix = '', labelExtra = '') {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const reliefW = round(m.reliefWidth, 2);
    const tabD = m.tabDepth;
    const tabL = m.tabLength;
    const tabOff = m.tabEdgeOffset;

    const seg1 = m.stepReturnLip - BD / 2;                // 20 mm lower return lip
    const seg2 = m.stepFrontLip - BD;                     // 50 mm front vertical lip
    const seg3 = Math.max(120, treadDepthMm - BD / 2);    // Main horizontal tread

    const yB1 = seg1;
    const yB2 = yB1 + seg2;
    const flatH = yB2 + seg3;

    const bodyW = m.clearWidth;
    const totalW = bodyW + 2 * tabD;

    const usableSpan = seg3 - 2 * tabOff;
    const tabsY = [];
    const nTabs = Math.max(1, Math.min(4, Math.round(m.tabCount)));
    if (usableSpan >= nTabs * tabL + (nTabs - 1) * 10) {
      if (nTabs === 1) {
        const mid = (yB2 + flatH) / 2;
        tabsY.push([mid - tabL / 2, mid + tabL / 2]);
      } else {
        const startY = yB2 + tabOff;
        const endY = flatH - tabOff - tabL;
        for (let i = 0; i < nTabs; i++) {
          const ty0 = startY + (i / (nTabs - 1)) * (endY - startY);
          tabsY.push([ty0, ty0 + tabL]);
        }
      }
    } else {
      const mid = (yB2 + flatH) / 2;
      const safeL = Math.min(tabL, Math.max(15, seg3 - 20));
      tabsY.push([mid - safeL / 2, mid + safeL / 2]);
    }

    const xL = tabD, xR = tabD + bodyW;
    const pts = [
      { x: xL + reliefW, y: 0 }, { x: xR - reliefW, y: 0 },
      { x: xR - reliefW, y: yB1 }, { x: xR, y: yB1 }, { x: xR, y: yB2 },
    ];
    for (const [ty0, ty1] of tabsY) {
      pts.push({ x: xR, y: ty0 }, { x: totalW, y: ty0 }, { x: totalW, y: ty1 }, { x: xR, y: ty1 });
    }
    pts.push({ x: xR, y: flatH }, { x: xL, y: flatH });
    for (let i = tabsY.length - 1; i >= 0; i--) {
      const [ty0, ty1] = tabsY[i];
      pts.push({ x: xL, y: ty1 }, { x: 0, y: ty1 }, { x: 0, y: ty0 }, { x: xL, y: ty0 });
    }
    pts.push({ x: xL, y: yB2 }, { x: xL, y: yB1 }, { x: xL + reliefW, y: yB1 });

    const outer = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 0.01) outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }

    const bendLines = [yB1, yB2].map(yb => ({
      x1: xL, y1: yb, x2: xR, y2: yb, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}`,
    }));

    const cutLengthMm = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
    const areaMm2 = bodyW * flatH + 2 * tabsY.length * tabL * tabD;

    return {
      id: `GAZISTE${idSuffix}`,
      nameHr: `Savijeno gazište${labelExtra} (2×90°, Tab & Slot)`,
      category: 'tread',
      qty,
      flatW: round(totalW, 2),
      flatH: round(flatH, 2),
      thickness: t,
      bends: 2,
      outer,
      cutouts: [],
      holes: [],
      bendLines,
      tabsYLocal: tabsY.map(([a, b]) => [a - yB2, b - yB2]),
      cutLengthMm: round(cutLengthMm, 1),
      pierces: 1,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  /**
   * Build modular L-Profile Left & Right Stringer segments (Convert-Solid1 / Mirror1: 1 bend of 90°).
   * Cross-section: [Bottom Inward Flange 80 mm] --90°-- [Vertical Web 300 mm] (NO top flange!)
   */
  function buildFlightStringerSegments(m, flight, treadPart) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const webH = m.stringerHeight;
    const flangeW = m.stringerFlange;
    const totalSlope = flight.slopeLength;

    // L-profile developed width: single 90° bend between bottom flange and vertical web!
    const fBot = flangeW - BD / 2;
    const webFlat = webH - BD / 2;
    const flatH = fBot + webFlat;
    const yBendBot = fBot;
    const yBendTop = flatH; // Top edge of vertical web (no top flange)

    const segBounds = [0];
    if (m.enableSplit && m.maxSegmentLen >= 600 && totalSlope > m.maxSegmentLen) {
      const nSegs = Math.ceil(totalSlope / m.maxSegmentLen);
      let cur = m.maxSegmentLen;
      while (cur < totalSlope - 150) {
        segBounds.push(round(cur, 2));
        cur += m.maxSegmentLen;
      }
      if (totalSlope - segBounds[segBounds.length - 1] < 400 && nSegs >= 2) {
        segBounds.length = 1;
        for (let i = 1; i < nSegs; i++) segBounds.push(round((totalSlope * i) / nSegs, 2));
      }
    }
    segBounds.push(round(totalSlope, 2));

    const segments = [];
    const alpha = flight.angleRad;
    const cosA = Math.cos(alpha), sinA = Math.sin(alpha);
    const slotW = m.tabLength + 2 * m.tabClearance;
    const slotH = t + 2 * m.tabClearance;

    const treadMidS = [];
    for (let i = 1; i <= flight.treads; i++) {
      const sCenter = ((i - 0.5) * flight.treadDepth) * cosA + (i * flight.riserHeight) * sinA;
      const nCenter = -((i - 0.5) * flight.treadDepth) * sinA + (i * flight.riserHeight) * cosA;
      treadMidS.push({ idx: i, sCenter, nCenter });
    }
    const avgN = treadMidS.length > 0 ? treadMidS.reduce((a, p) => a + p.nCenter, 0) / treadMidS.length : 0;

    const prefix = flight.tag ? `${flight.tag}_` : '';
    const titlePrefix = flight.labelHr ? ` (${flight.labelHr})` : '';

    for (let si = 0; si < segBounds.length - 1; si++) {
      const s0 = segBounds[si], s1 = segBounds[si + 1];
      const segLen = round(s1 - s0, 2);
      const isFirst = si === 0, isLast = si === segBounds.length - 2;
      const relief = round(m.reliefWidth, 2);

      // Clean L-profile blank: bottom flange [0..yBendBot] notched by relief, vertical web [yBendBot..flatH] full width
      const pts = [
        { x: relief, y: 0 }, { x: segLen - relief, y: 0 },
        { x: segLen - relief, y: yBendBot }, { x: segLen, y: yBendBot },
        { x: segLen, y: flatH }, { x: 0, y: flatH },
        { x: 0, y: yBendBot }, { x: relief, y: yBendBot },
      ];
      const outer = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 0.01) outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }

      const cutouts = [];
      const holes = [];
      const webMidY = yBendBot + webFlat / 2;

      for (const st of treadMidS) {
        const halfG = flight.treadDepth / 2;
        const tabOffs = treadPart.tabsYLocal.map(([a, b]) => ((a + b) / 2) - halfG);
        for (const u of tabOffs) {
          const sx = st.sCenter + u * cosA;
          const ny = (st.nCenter - avgN) - u * sinA;
          const localX = sx - s0;
          const localY = webMidY + ny;
          if (localX > 18 && localX < segLen - 18 && localY > yBendBot + 14 && localY < yBendTop - 14) {
            cutouts.push({
              kind: 'slot', cx: round(localX, 2), cy: round(localY, 2),
              w: round(slotW, 2), h: round(slotH, 2), angleRad: -alpha,
              primitives: rectSlotPrimitives(localX, localY, slotW, slotH, -alpha),
            });
          }
        }
      }

      const spliceR = m.mountingHoleDia / 2;
      if (!isFirst) {
        holes.push({ cx: 30, cy: round(yBendBot + 45, 2), r: spliceR });
        holes.push({ cx: 30, cy: round(yBendTop - 45, 2), r: spliceR });
      }
      if (!isLast) {
        holes.push({ cx: round(segLen - 30, 2), cy: round(yBendBot + 45, 2), r: spliceR });
        holes.push({ cx: round(segLen - 30, 2), cy: round(yBendTop - 45, 2), r: spliceR });
      }

      // SINGLE 90° bend line (L-profile!)
      const bendLines = [
        { x1: 0, y1: yBendBot, x2: segLen, y2: yBendBot, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      ];

      const outerLen = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
      const slotsLen = cutouts.length * 2 * (slotW + slotH);
      const holesLen = holes.length * 2 * Math.PI * spliceR;
      const areaMm2 = segLen * flatH - cutouts.length * slotW * slotH - holes.length * Math.PI * spliceR * spliceR;

      segments.push({
        id: `OBR_${prefix}L_S${si + 1}`,
        nameHr: `Lijeva L-obrazina${titlePrefix} — Segm. ${si + 1}/${segBounds.length - 1}`,
        category: 'stringer',
        side: 'L', segIndex: si, sStart: s0, sEnd: s1, qty: 1,
        flatW: round(segLen, 2), flatH: round(flatH, 2), thickness: t, bends: 1,
        outer, cutouts, holes, bendLines,
        cutLengthMm: round(outerLen + slotsLen + holesLen, 1),
        pierces: 1 + cutouts.length + holes.length,
        areaMm2: round(areaMm2, 1),
        massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
      });

      // Mirror across Y for Right L-stringer (bend line moves to top of flat blank so both fold UP into mirror L-profiles!)
      const mirrorOuter = [
        { x: 0, y: 0 }, { x: segLen, y: 0 },
        { x: segLen, y: webFlat }, { x: segLen - relief, y: webFlat },
        { x: segLen - relief, y: flatH }, { x: relief, y: flatH },
        { x: relief, y: webFlat }, { x: 0, y: webFlat },
      ];
      const mirrorOuterPrims = [];
      for (let i = 0; i < mirrorOuter.length; i++) {
        const a = mirrorOuter[i], b = mirrorOuter[(i + 1) % mirrorOuter.length];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 0.01) mirrorOuterPrims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
      const mirrorCutouts = cutouts.map(c => {
        const my = round(flatH - c.cy, 2);
        return { kind: 'slot', cx: c.cx, cy: my, w: c.w, h: c.h, angleRad: -c.angleRad, primitives: rectSlotPrimitives(c.cx, my, c.w, c.h, -c.angleRad) };
      });
      const mirrorHoles = holes.map(h => ({ cx: h.cx, cy: round(flatH - h.cy, 2), r: h.r }));
      const mirrorBends = [
        { x1: 0, y1: webFlat, x2: segLen, y2: webFlat, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      ];

      segments.push({
        id: `OBR_${prefix}D_S${si + 1}`,
        nameHr: `Desna L-obrazina${titlePrefix} — Segm. ${si + 1}/${segBounds.length - 1}`,
        category: 'stringer',
        side: 'R', segIndex: si, sStart: s0, sEnd: s1, qty: 1,
        flatW: round(segLen, 2), flatH: round(flatH, 2), thickness: t, bends: 1,
        outer: mirrorOuterPrims, cutouts: mirrorCutouts, holes: mirrorHoles,
        bendLines: mirrorBends,
        cutLengthMm: round(outerLen + slotsLen + holesLen, 1),
        pierces: 1 + cutouts.length + holes.length,
        areaMm2: round(areaMm2, 1),
        massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
      });
    }
    return { segments, segBounds };
  }

  /**
   * Build folded sheet metal Landing Tray (Podest) for L-Shaped or U-Shaped stairs.
   */
  function buildLandingTray(m, lw, ld) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const lip = 60; // 60 mm perimeter stiffening bend all 4 sides
    const flatW = round(lw + 2 * (lip - BD / 2), 2);
    const flatH = round(ld + 2 * (lip - BD / 2), 2);
    const notch = round(lip - BD / 2, 2);

    // 4-sided tray blank with corner cutouts so all 4 edges fold down 90°
    const pts = [
      { x: notch, y: 0 }, { x: flatW - notch, y: 0 },
      { x: flatW - notch, y: notch }, { x: flatW, y: notch },
      { x: flatW, y: flatH - notch }, { x: flatW - notch, y: flatH - notch },
      { x: flatW - notch, y: flatH }, { x: notch, y: flatH },
      { x: notch, y: flatH - notch }, { x: 0, y: flatH - notch },
      { x: 0, y: notch }, { x: notch, y: notch },
    ];
    const outer = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    const bendLines = [
      { x1: notch, y1: notch, x2: flatW - notch, y2: notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: notch, y1: flatH - notch, x2: flatW - notch, y2: flatH - notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: notch, y1: notch, x2: notch, y2: flatH - notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: flatW - notch, y1: notch, x2: flatW - notch, y2: flatH - notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
    ];
    const cutLen = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
    const areaMm2 = flatW * flatH - 4 * notch * notch;
    return {
      id: 'PODEST',
      nameHr: `Savijeni čelični podest (${round(lw,0)}×${round(ld,0)} mm)`,
      category: 'landing',
      qty: 1,
      flatW, flatH, thickness: t, bends: 4,
      outer, cutouts: [], holes: [], bendLines,
      cutLengthMm: round(cutLen, 1),
      pierces: 1,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  function buildMountingPlates(m, topAngleRad, botTreadDepth) {
    const t = m.thickness;
    const plateW = m.stringerFlange;
    const topH = round(Math.max(180, (m.stringerHeight / Math.cos(topAngleRad)) * 0.688), 2);
    const r = Math.min(m.cornerFillet, plateW * 0.25);
    const holeR = m.mountingHoleDia / 2;
    const d12 = Math.max(60, m.riserHeight - 50);
    const yTop1 = topH - 30;
    const yBot1 = Math.max(30, yTop1 - d12);
    const topHoles = [
      { cx: 25, cy: round(yBot1, 2), r: holeR },
      { cx: round(plateW - 25, 2), cy: round(yBot1, 2), r: holeR },
      { cx: 25, cy: round(yTop1, 2), r: holeR },
      { cx: round(plateW - 25, 2), cy: round(yTop1, 2), r: holeR },
    ];
    const topOuter = polygonToPrimitives([
      { x: 0, y: 0, r }, { x: plateW, y: 0, r }, { x: plateW, y: topH, r }, { x: 0, y: topH, r },
    ]);
    const topPerim = 2 * (plateW + topH) - (8 - 2 * Math.PI) * r + topHoles.length * 2 * Math.PI * holeR;
    const topArea = plateW * topH - topHoles.length * Math.PI * holeR * holeR;

    const topPlate = {
      id: 'PL_GORNJA',
      nameHr: 'Gornja priključna ploča (4×Ø13 M12)',
      category: 'plate', qty: 2,
      flatW: round(plateW, 2), flatH: round(topH, 2), thickness: t, bends: 0,
      outer: topOuter, cutouts: [], holes: topHoles, bendLines: [],
      cutLengthMm: round(topPerim, 1), pierces: 1 + topHoles.length,
      areaMm2: round(topArea, 1),
      massKgEach: round((topArea * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };

    const botL = round(Math.max(180, botTreadDepth * 0.95), 2);
    const botHoles = [
      { cx: round(plateW / 2, 2), cy: 35, r: holeR },
      { cx: round(plateW / 2, 2), cy: round(botL - 35, 2), r: holeR },
    ];
    const botOuter = polygonToPrimitives([
      { x: 0, y: 0, r }, { x: plateW, y: 0, r }, { x: plateW, y: botL, r }, { x: 0, y: botL, r },
    ]);
    const botPerim = 2 * (plateW + botL) - (8 - 2 * Math.PI) * r + botHoles.length * 2 * Math.PI * holeR;
    const botArea = plateW * botL - botHoles.length * Math.PI * holeR * holeR;

    const botPlate = {
      id: 'PL_DONJA',
      nameHr: 'Donja podna sidrena ploča (2×Ø13 M12)',
      category: 'plate', qty: 2,
      flatW: round(plateW, 2), flatH: round(botL, 2), thickness: t, bends: 0,
      outer: botOuter, cutouts: [], holes: botHoles, bendLines: [],
      cutLengthMm: round(botPerim, 1), pierces: 1 + botHoles.length,
      areaMm2: round(botArea, 1),
      massKgEach: round((botArea * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };

    return [topPlate, botPlate];
  }

  /* ==================== MASTER MODEL SOLVER ==================== */
  function computeStairsModel(userCfg) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, userCfg || {});
    cfg.shape = ['straight', 'l_shaped', 'u_shaped'].includes(cfg.shape) ? cfg.shape : 'straight';
    cfg.totalHeight = clamp(Number(cfg.totalHeight) || 2918, 900, 5000);
    cfg.totalRun = clamp(Number(cfg.totalRun) || 4542, 1200, 9000);
    cfg.totalWidth = clamp(Number(cfg.totalWidth) || 1000, 600, 1600);
    cfg.planLengthA = clamp(Number(cfg.planLengthA) || 3400, cfg.totalWidth + 700, 7500);
    cfg.planDepthB = clamp(Number(cfg.planDepthB) || 2400, cfg.shape === 'u_shaped' ? cfg.totalWidth * 2 + 60 : cfg.totalWidth + 600, 6500);
    cfg.uGap = clamp(Number(cfg.uGap) || 140, 40, 1000);
    cfg.topSlabThickness = clamp(Number(cfg.topSlabThickness) || 220, 100, 400);
    cfg.thickness = clamp(Number(cfg.thickness) || 4, 4, 6);
    cfg.kFactor = clamp(Number(cfg.kFactor) || 0.5, 0.25, 0.55);
    cfg.reliefRatio = clamp(Number(cfg.reliefRatio) || 0.5, 0.1, 1.5);
    cfg.bendRadius = cfg.autoBendRadius ? round(cfg.thickness * 1.5, 2) : clamp(Number(cfg.bendRadius) || 6, 2, 16);
    cfg.stringerHeight = clamp(Number(cfg.stringerHeight) || 300, 200, 420);
    cfg.stringerFlange = clamp(Number(cfg.stringerFlange) || 80, 50, 130);
    cfg.stepFrontLip = clamp(Number(cfg.stepFrontLip) || 50, 30, 80);
    cfg.stepReturnLip = clamp(Number(cfg.stepReturnLip) || 20, 12, 45);
    cfg.tabCount = clamp(Math.round(Number(cfg.tabCount) || 2), 1, 4);
    cfg.tabLength = clamp(Number(cfg.tabLength) || 30, 15, 60);
    cfg.tabClearance = clamp(Number(cfg.tabClearance) || 0.2, 0.05, 0.5);
    cfg.maxSegmentLen = clamp(Number(cfg.maxSegmentLen) || 1980, 1000, 2980);
    cfg.partSpacing = clamp(Number(cfg.partSpacing) || 8, 2, 25);
    cfg.sheetMargin = clamp(Number(cfg.sheetMargin) || 10, 5, 30);

    // Sheet metal bending formulas
    const bendAllowance90 = (Math.PI / 2) * (cfg.bendRadius + cfg.kFactor * cfg.thickness);
    const ossb90 = cfg.bendRadius + cfg.thickness;
    const bendDeduction90 = 2 * ossb90 - bendAllowance90;
    const reliefWidth = cfg.reliefRatio * cfg.thickness;
    const clearWidth = cfg.totalWidth - 2 * cfg.thickness;
    const tabDepth = Math.max(1.5, cfg.thickness - cfg.tabWeldPocket);

    // Compute flights based on shape
    const flights = [];
    let landing = null;
    let totalRises = 17;
    let totalVisibleTreads = 16;

    if (cfg.shape === 'straight') {
      totalRises = cfg.stepCountMode === 'auto'
        ? solveAutoRises(cfg.totalHeight)
        : clamp(Math.round(Number(cfg.manualRises) || 17), 3, 30);
      const riserHeight = cfg.totalHeight / totalRises;
      totalVisibleTreads = cfg.useUpperFloorAsTopStep ? (totalRises - 1) : totalRises;
      const treadDepth = cfg.totalRun / (cfg.useUpperFloorAsTopStep ? totalRises : totalRises);
      const slopeLength = Math.hypot(cfg.totalRun, cfg.totalHeight);
      const angleRad = Math.atan2(cfg.totalHeight, cfg.totalRun);

      flights.push({
        id: 'main', tag: '', labelHr: '',
        rises: totalRises, treads: totalVisibleTreads,
        run: cfg.totalRun, riseTotal: cfg.totalHeight,
        riserHeight, treadDepth, slopeLength, angleRad,
        angleDeg: round(angleRad * RAD2DEG, 2),
        blondel: round(2 * riserHeight + treadDepth, 1),
        startY: 0,
      });
    } else if (cfg.shape === 'l_shaped') {
      const nLow = clamp(Math.round(Number(cfg.lowerFlightTreads) || 6), 2, 16);
      const nUp = clamp(Math.round(Number(cfg.upperFlightTreads) || 9), 2, 16);
      cfg.lowerFlightTreads = nLow;
      cfg.upperFlightTreads = nUp;
      const topAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
      totalRises = nLow + 1 + nUp + topAdj; // lower treads + rise onto landing + upper treads + optional top rise
      const riserHeight = cfg.totalHeight / totalRises;
      const landingY = (nLow + 1) * riserHeight;

      const landW = cfg.totalWidth;
      const landD = cfg.totalWidth;
      const lowRun = Math.max(600, cfg.planDepthB - landD);
      const upRun = Math.max(600, cfg.planLengthA - landW);
      const lowRise = landingY;
      const upRise = cfg.totalHeight - landingY;
      const lowTread = lowRun / nLow;
      const upTread = upRun / (nUp + topAdj);

      const lowAngle = Math.atan2(lowRise, lowRun);
      const upAngle = Math.atan2(upRise, upRun);

      flights.push({
        id: 'lower', tag: 'DONJI', labelHr: 'Donji krak',
        rises: nLow + 1, treads: nLow,
        run: lowRun, riseTotal: lowRise,
        riserHeight, treadDepth: lowTread,
        slopeLength: Math.hypot(lowRun, lowRise),
        angleRad: lowAngle, angleDeg: round(lowAngle * RAD2DEG, 2),
        blondel: round(2 * riserHeight + lowTread, 1),
        startY: 0,
      });
      flights.push({
        id: 'upper', tag: 'GORNJI', labelHr: 'Gornji krak',
        rises: nUp + topAdj, treads: nUp,
        run: upRun, riseTotal: upRise,
        riserHeight, treadDepth: upTread,
        slopeLength: Math.hypot(upRun, upRise),
        angleRad: upAngle, angleDeg: round(upAngle * RAD2DEG, 2),
        blondel: round(2 * riserHeight + upTread, 1),
        startY: landingY,
      });
      landing = { width: landW, depth: landD, elevationY: round(landingY, 1) };
      totalVisibleTreads = nLow + nUp;
    } else {
      // U-Shaped (180° return with full-width landing)
      const nLow = clamp(Math.round(Number(cfg.lowerFlightTreads) || 7), 2, 16);
      const nUp = clamp(Math.round(Number(cfg.upperFlightTreads) || 8), 2, 16);
      cfg.lowerFlightTreads = nLow;
      cfg.upperFlightTreads = nUp;
      const topAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
      totalRises = nLow + 1 + nUp + topAdj;
      const riserHeight = cfg.totalHeight / totalRises;
      const landingY = (nLow + 1) * riserHeight;

      const landDepth = cfg.totalWidth; // depth along A
      const landWidth = Math.max(cfg.totalWidth * 2 + cfg.uGap, cfg.planDepthB); // total U width
      cfg.planDepthB = landWidth;
      cfg.uGap = round(landWidth - cfg.totalWidth * 2, 0);

      const flightRun = Math.max(600, cfg.planLengthA - landDepth);
      const lowRise = landingY;
      const upRise = cfg.totalHeight - landingY;
      const lowTread = flightRun / nLow;
      const upTread = flightRun / (nUp + topAdj);
      const lowAngle = Math.atan2(lowRise, flightRun);
      const upAngle = Math.atan2(upRise, flightRun);

      flights.push({
        id: 'lower', tag: 'DONJI', labelHr: 'Donji krak',
        rises: nLow + 1, treads: nLow,
        run: flightRun, riseTotal: lowRise,
        riserHeight, treadDepth: lowTread,
        slopeLength: Math.hypot(flightRun, lowRise),
        angleRad: lowAngle, angleDeg: round(lowAngle * RAD2DEG, 2),
        blondel: round(2 * riserHeight + lowTread, 1),
        startY: 0,
      });
      flights.push({
        id: 'upper', tag: 'GORNJI', labelHr: 'Gornji krak',
        rises: nUp + topAdj, treads: nUp,
        run: flightRun, riseTotal: upRise,
        riserHeight, treadDepth: upTread,
        slopeLength: Math.hypot(flightRun, upRise),
        angleRad: upAngle, angleDeg: round(upAngle * RAD2DEG, 2),
        blondel: round(2 * riserHeight + upTread, 1),
        startY: landingY,
      });
      landing = { width: landWidth, depth: landDepth, elevationY: round(landingY, 1) };
      totalVisibleTreads = nLow + nUp;
    }

    // Primary reference flight (upper or main)
    const mainFl = flights[flights.length - 1];
    const riserHeight = mainFl.riserHeight;
    const treadDepth = mainFl.treadDepth;
    const angleRad = mainFl.angleRad;
    const angleDeg = mainFl.angleDeg;
    const blondel = mainFl.blondel;
    const totalSlopeLength = flights.reduce((s, f) => s + f.slopeLength, 0);

    // Stringer throat / vertical fit clearance check (SteelCalcPro style!)
    // Projected perpendicular thickness needed by step (treadDepth*sin(a) + stepFrontLip*cos(a))
    const stepPerpProjection = treadDepth * Math.sin(angleRad) + cfg.stepFrontLip * Math.cos(angleRad);
    const stringerClearanceMm = round(cfg.stringerHeight - stepPerpProjection - 2 * cfg.thickness, 1);
    const minRecommendedStringerH = Math.ceil((stepPerpProjection + 2 * cfg.thickness + 36) / 20) * 20;

    // Headroom check assuming opening length = X (or planLengthA) and slab thickness
    const headroomMm = round(cfg.totalHeight - cfg.topSlabThickness - riserHeight * 1.5, 0);

    const statusOf = (val, okLo, okHi, warnLo, warnHi) => {
      if (val >= okLo && val <= okHi) return 'ok';
      if (val >= warnLo && val <= warnHi) return 'warn';
      return 'bad';
    };

    const metrics = {
      shape: cfg.shape,
      totalHeight: cfg.totalHeight,
      totalRun: cfg.shape === 'straight' ? cfg.totalRun : cfg.planLengthA,
      planLengthA: cfg.planLengthA,
      planDepthB: cfg.planDepthB,
      uGap: cfg.uGap,
      totalWidth: cfg.totalWidth,
      clearWidth: round(clearWidth, 2),
      topSlabThickness: cfg.topSlabThickness,
      thickness: cfg.thickness,
      bendRadius: cfg.bendRadius,
      kFactor: cfg.kFactor,
      reliefRatio: cfg.reliefRatio,
      reliefWidth: round(reliefWidth, 2),
      bendAllowance90: round(bendAllowance90, 3),
      ossb90: round(ossb90, 3),
      bendDeduction90: round(bendDeduction90, 3),
      rises: totalRises,
      brojs: totalRises + 1,
      visibleTreads: totalVisibleTreads,
      riserHeight: round(riserHeight, 2),
      treadDepth: round(treadDepth, 2),
      slopeStep: round(Math.hypot(treadDepth, riserHeight), 2),
      slopeLength: round(totalSlopeLength, 2),
      angleRad,
      angleDeg,
      blondel,
      blondelStatus: statusOf(blondel, 600, 640, 570, 670),
      riserStatus: statusOf(riserHeight, 165, 192, 150, 208),
      angleStatus: statusOf(angleDeg, 26, 38, 22, 43),
      stringerClearanceMm,
      stringerFitOk: stringerClearanceMm >= 20,
      minRecommendedStringerH,
      headroomMm,
      stringerHeight: cfg.stringerHeight,
      stringerFlange: cfg.stringerFlange,
      stepFrontLip: cfg.stepFrontLip,
      stepReturnLip: cfg.stepReturnLip,
      tabCount: cfg.tabCount,
      tabLength: cfg.tabLength,
      tabDepth: round(tabDepth, 2),
      tabEdgeOffset: cfg.tabEdgeOffset,
      tabClearance: cfg.tabClearance,
      tabWeldPocket: cfg.tabWeldPocket,
      maxSegmentLen: cfg.maxSegmentLen,
      enableSplit: cfg.enableSplit,
      mountingHoleDia: cfg.mountingHoleDia,
      cornerFillet: cfg.cornerFillet,
      d12Offset: round(Math.max(60, riserHeight - 50), 2),
    };

    // Build all sheet metal parts across flights + optional landing + mounting plates
    const parts = [];
    const flightSegBounds = [];

    if (cfg.shape === 'straight') {
      const treadPart = buildTreadFlatPattern(metrics, mainFl.treadDepth, mainFl.treads);
      const { segments, segBounds } = buildFlightStringerSegments(metrics, mainFl, treadPart);
      flightSegBounds.push(segBounds);
      parts.push(treadPart, ...segments);
    } else {
      // Check if lower & upper treads have nearly identical depth -> combine into 1 BOM line if within 1 mm
      const flLow = flights[0], flUp = flights[1];
      let lowTreadPart, upTreadPart;
      if (Math.abs(flLow.treadDepth - flUp.treadDepth) < 1.5) {
        lowTreadPart = buildTreadFlatPattern(metrics, (flLow.treadDepth + flUp.treadDepth) / 2, flLow.treads + flUp.treads);
        upTreadPart = lowTreadPart;
        parts.push(lowTreadPart);
      } else {
        lowTreadPart = buildTreadFlatPattern(metrics, flLow.treadDepth, flLow.treads, '_D', ' (Donji krak)');
        upTreadPart = buildTreadFlatPattern(metrics, flUp.treadDepth, flUp.treads, '_G', ' (Gornji krak)');
        parts.push(lowTreadPart, upTreadPart);
      }

      const sLow = buildFlightStringerSegments(metrics, flLow, lowTreadPart);
      const sUp = buildFlightStringerSegments(metrics, flUp, upTreadPart);
      flightSegBounds.push(sLow.segBounds, sUp.segBounds);
      parts.push(...sLow.segments, ...sUp.segments);

      // Folded steel landing tray
      const landingPart = buildLandingTray(metrics, landing.width, landing.depth);
      parts.push(landingPart);
    }

    const plateParts = buildMountingPlates(metrics, flights[flights.length - 1].angleRad, flights[0].treadDepth);
    parts.push(...plateParts);

    // Aggregate totals
    let totalPieces = 0, totalNetWeightKg = 0, totalAreaM2 = 0, totalCutLengthM = 0, totalPierces = 0, totalBends = 0;
    for (const p of parts) {
      totalPieces += p.qty;
      totalNetWeightKg += p.massKgEach * p.qty;
      totalAreaM2 += (p.areaMm2 * 1e-6) * p.qty;
      totalCutLengthM += (p.cutLengthMm / 1000) * p.qty;
      totalPierces += p.pierces * p.qty;
      totalBends += p.bends * p.qty;
    }

    // Add landing support leg steel mass if L or U shaped (2× SHS 80×80×4 posts)
    const landingPostWeightKg = landing ? round(((landing.elevationY / 1000) * 2 * 9.4), 1) : 0;

    // 2D Nesting
    const nesting = (global.SMS && global.SMS.Nesting)
      ? global.SMS.Nesting.nestParts(parts, {
          sheetFormat: cfg.sheetFormat,
          partSpacing: cfg.partSpacing,
          sheetMargin: cfg.sheetMargin,
          thickness: cfg.thickness,
        })
      : null;

    // Pricing (EUR)
    const grossWeightKg = nesting ? nesting.grossWeightKg : totalNetWeightKg * 1.28;
    const finishInfo = FINISH_CATALOG[cfg.finish] || FINISH_CATALOG.ral9005;

    const steelEurPerKg = 1.65;
    const laserEurPerM = cfg.thickness === 4 ? 1.45 : (cfg.thickness === 5 ? 1.75 : 2.15);
    const pierceEur = 0.08;
    const bendEur = cfg.thickness >= 5 ? 1.80 : 1.40;
    const landingWeldBonus = landing ? 240 : 0;
    const totalStringerSegments = flightSegBounds.reduce((s, b) => s + (b.length - 1), 0);
    const weldAssemblyEur = 220 + totalVisibleTreads * 14 + Math.max(0, totalStringerSegments - 1) * 35 + landingWeldBonus;

    const materialCost = (grossWeightKg + landingPostWeightKg) * steelEurPerKg;
    const laserCost = totalCutLengthM * laserEurPerM + totalPierces * pierceEur;
    const bendingCost = totalBends * bendEur;
    const surfaceAreaBothSidesM2 = totalAreaM2 * 2;
    const finishCost = surfaceAreaBothSidesM2 * finishInfo.eurPerM2;

    let railingSides = cfg.railing === 'both' ? 2 : (cfg.railing === 'none' ? 0 : 1);
    const railingLengthM = ((totalSlopeLength + (landing ? landing.width : 0)) / 1000) * railingSides;
    const railingCost = railingLengthM * 135;
    const railingWeightKg = railingLengthM * 9.5;

    let treadSurfaceCost = 0;
    if (cfg.treadSurface === 'checkered') treadSurfaceCost = totalVisibleTreads * 12 + (landing ? 65 : 0);
    if (cfg.treadSurface === 'wood_inlay') treadSurfaceCost = totalVisibleTreads * 48 + (landing ? 190 : 0);

    const directCost = materialCost + laserCost + bendingCost + weldAssemblyEur + finishCost + railingCost + treadSurfaceCost;
    const priceNet = Math.round((directCost * 1.32) / 10) * 10;
    const vatPct = 25;
    const vatAmount = round(priceNet * (vatPct / 100), 2);
    const priceGross = round(priceNet + vatAmount, 2);

    const quote = {
      materialCost: round(materialCost, 2),
      laserCost: round(laserCost, 2),
      bendingCost: round(bendingCost, 2),
      weldAssemblyEur: round(weldAssemblyEur, 2),
      finishCost: round(finishCost, 2),
      railingCost: round(railingCost, 2),
      treadSurfaceCost: round(treadSurfaceCost, 2),
      directCost: round(directCost, 2),
      priceNet, vatPct, vatAmount, priceGross,
      netWeightKg: round(totalNetWeightKg + landingPostWeightKg + railingWeightKg, 1),
      sheetNetWeightKg: round(totalNetWeightKg, 1),
      grossWeightKg: round(grossWeightKg, 1),
      railingWeightKg: round(railingWeightKg, 1),
      surfaceAreaM2: round(surfaceAreaBothSidesM2, 2),
      totalCutLengthM: round(totalCutLengthM, 1),
      totalPierces, totalBends, totalPieces,
      stringerSegmentsPerSide: totalStringerSegments,
    };

    return {
      cfg, metrics, flights, landing,
      segBounds: flightSegBounds[0],
      flightSegBounds,
      parts, nesting, quote, finishInfo,
    };
  }

  global.SMS = global.SMS || {};
  global.SMS.Math = {
    DEFAULT_CONFIG, FINISH_CATALOG, SHEET_FORMATS, STEEL_DENSITY_KG_M3,
    solveAutoRises, suggestIdealDistribution, computeStairsModel, round, clamp,
  };
})(window);
