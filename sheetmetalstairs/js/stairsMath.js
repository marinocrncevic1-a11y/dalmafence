/* ============================================================================
 * stairsMath.js — DALMAFENCE Sheet Metal Stairs Parametric Engineering Engine
 * Derived directly from SolidWorks master model: skale aut dalmafence.SLDPRT
 *   - Default H = 2918 mm, L = 4542 mm, W = 1000 mm (clear 992 mm)
 *   - Sheet thickness t = 4 / 5 / 6 mm (default 4 mm), R = 6 mm (1.5*t), K = 0.50
 *   - Rectangular auto-relief ratio = 0.5 (0.5*t)
 *   - Auto step count solver: 170 mm <= riser <= 190 mm (brojs = 18 -> 17 rises, 16 visible treads)
 *   - Stringer C-profile: 300 mm web x 80 mm flanges, auto-split every 1980 mm along slope
 *   - Folded tread: treadDepth x 50 mm front/rear lip x 20 mm return lip
 *   - Tab & Slot: 2 tabs/side, 30 mm long, (t - 1 mm) protrusion (1 mm outer weld pocket),
 *                 0.20 mm laser clearance per side, 20 mm edge offset
 *   - Mounting plates: 80 mm wide x 4/5/6 mm thick, 4x Ø13 mm (M12) holes, R10 corners
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_M3 = 7850;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  const DEFAULT_CONFIG = {
    totalHeight: 2918,       // D6@Sketch7 (mm)
    totalRun: 4542,          // D1@Sketch105 (mm)
    totalWidth: 1000,        // Overall outer width (mm), clear = W - 2*t
    thickness: 4,            // 4, 5, or 6 mm
    autoBendRadius: true,    // R = 1.5 * t (6.0 mm @ 4mm, 7.5 mm @ 5mm, 9.0 mm @ 6mm)
    bendRadius: 6.0,         // D1@Sheet-Metal3 (mm)
    kFactor: 0.50,           // Sheet-Metal3 K-Factor
    reliefRatio: 0.50,       // Rectangular auto-relief ratio
    stepCountMode: 'auto',   // 'auto' (170..190 mm SW equation) | 'manual'
    manualRises: 17,         // brojs - 1 (number of vertical rises; visible treads = rises - 1)
    includeTopTread: false,  // SW hides LPattern4[17] & Tab4[0] -> 16 visible treads for 17 rises
    stringerHeight: 300,     // D4@Sketch7 (mm)
    stringerFlange: 80,      // D1@Boss-Extrude2 (mm)
    stepFrontLip: 50,        // D1@Sketch7 (mm)
    stepReturnLip: 20,       // D2@Sketch7 (mm)
    tabCount: 2,             // D11@Tab and Slot (per side)
    tabLength: 30,           // D10@Tab and Slot (mm)
    tabEdgeOffset: 20,       // D18/D19@Tab and Slot (mm)
    tabClearance: 0.20,      // D17/D111@Tab and Slot (mm per side)
    tabWeldPocket: 1.0,      // Leaves 1 mm pocket from outer stringer face (tabDepth = t - 1)
    maxSegmentLen: 1980,     // Plane30..35 modular split spacing (mm)
    enableSplit: true,       // Modular stringer splitting for laser/press-brake
    mountingHoleDia: 13.0,   // Ø13 mm for M12 anchors
    cornerFillet: 10.0,      // R10 mm (Fillet3/Fillet4)
    treadSurface: 'smooth',  // 'smooth' | 'checkered' | 'wood_inlay'
    railing: 'none',         // 'none' | 'left' | 'right' | 'both'
    finish: 'ral9005',       // 'raw' | 'galvanized' | 'ral9005' | 'ral7016' | 'ral9003' | 'ral7035'
    sheetFormat: 'auto',     // 'auto' | '2000x1000' | '2500x1250' | '3000x1500'
    partSpacing: 8,          // mm between nested parts
    sheetMargin: 10,         // mm sheet edge margin
    dxfLayerMode: 'cypcut2', // 'cypcut2' (CUT + ENGRAVE) | 'cad3' (CUT + BEND + ENGRAVE)
  };

  const FINISH_CATALOG = {
    raw:        { labelHr: 'Sirovi čelik (S235/S355)',    labelEn: 'Raw Steel (S235/S355)',        color: 0x6e767d, metalness: 0.78, roughness: 0.42, eurPerM2: 0 },
    galvanized: { labelHr: 'Vruće cinčanje (HDG)',        labelEn: 'Hot-Dip Galvanized (HDG)',     color: 0xb6bfc6, metalness: 0.72, roughness: 0.34, eurPerM2: 24 },
    ral9005:    { labelHr: 'Plastifikacija RAL 9005 Crna',labelEn: 'Powder Coat RAL 9005 Black',   color: 0x1e2124, metalness: 0.28, roughness: 0.48, eurPerM2: 28 },
    ral7016:    { labelHr: 'Plastifikacija RAL 7016 Antracit', labelEn: 'Powder Coat RAL 7016 Anthracite', color: 0x353b40, metalness: 0.32, roughness: 0.46, eurPerM2: 28 },
    ral7035:    { labelHr: 'Plastifikacija RAL 7035 Siva',labelEn: 'Powder Coat RAL 7035 Light Grey', color: 0xc8cdd0, metalness: 0.22, roughness: 0.48, eurPerM2: 28 },
    ral9003:    { labelHr: 'Plastifikacija RAL 9003 Bijela', labelEn: 'Powder Coat RAL 9003 Signal White', color: 0xebeef0, metalness: 0.16, roughness: 0.44, eurPerM2: 30 },
  };

  const SHEET_FORMATS = [
    { id: '2000x1000', label: '2000 × 1000 mm (Mali format)',    w: 2000, h: 1000 },
    { id: '2500x1250', label: '2500 × 1250 mm (Srednji format)', w: 2500, h: 1250 },
    { id: '3000x1500', label: '3000 × 1500 mm (Veliki format)',  w: 3000, h: 1500 },
  ];

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function round(v, dec = 2) {
    const p = Math.pow(10, dec);
    return Math.round(v * p) / p;
  }

  /**
   * Solve optimal number of vertical rises using the SolidWorks equation rule:
   * keep riser height (visinas = H / rises) strictly inside 170..190 mm if possible.
   */
  function solveAutoRises(H) {
    // Target ~178 mm riser, constrained to [170, 190] where mathematically possible
    const minRises = Math.max(3, Math.ceil(H / 190));
    const maxRises = Math.max(minRises, Math.floor(H / 170));
    if (minRises <= maxRises) {
      // Pick the rise count closest to SolidWorks default behavior (~172-180 mm)
      // For H = 2918: minRises = ceil(15.35)=16 (182.4mm), maxRises = floor(17.16)=17 (171.65mm) -> SW uses 17 (brojs=18)!
      let best = maxRises;
      let bestErr = Infinity;
      for (let r = minRises; r <= maxRises; r++) {
        const h = H / r;
        const err = Math.abs(h - 175);
        if (err < bestErr) {
          bestErr = err;
          best = r;
        }
      }
      return best;
    }
    return Math.max(3, Math.round(H / 180));
  }

  /**
   * Build a 2D closed polygon with rounded corners (fillets) as LINE + ARC primitives.
   * Points are CCW in mm. Each point can optionally have `r` (fillet radius at that vertex).
   */
  function polygonToPrimitives(pts) {
    const prims = [];
    const n = pts.length;
    if (n < 3) return prims;

    const corners = pts.map((p, i) => {
      const prev = pts[(i - 1 + n) % n];
      const next = pts[(i + 1) % n];
      const r = p.r || 0;
      if (r <= 0.05) {
        return { p, hasArc: false, start: p, end: p };
      }
      const v1x = prev.x - p.x, v1y = prev.y - p.y;
      const v2x = next.x - p.x, v2y = next.y - p.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-4 || l2 < 1e-4) return { p, hasArc: false, start: p, end: p };
      const u1x = v1x / l1, u1y = v1y / l1;
      const u2x = v2x / l2, u2y = v2y / l2;
      const dot = clamp(u1x * u2x + u1y * u2y, -0.9999, 0.9999);
      const halfAngle = Math.acos(dot) / 2;
      const tanHalf = Math.tan(halfAngle);
      if (tanHalf < 1e-4) return { p, hasArc: false, start: p, end: p };
      const dist = Math.min(r / tanHalf, l1 * 0.45, l2 * 0.45);
      const effR = dist * tanHalf;
      const t1 = { x: p.x + u1x * dist, y: p.y + u1y * dist };
      const t2 = { x: p.x + u2x * dist, y: p.y + u2y * dist };

      // Bisector direction toward center
      const bx = u1x + u2x, by = u1y + u2y;
      const bl = Math.hypot(bx, by);
      if (bl < 1e-6) return { p, hasArc: false, start: p, end: p };
      const centerDist = effR / Math.sin(halfAngle);
      const cx = p.x + (bx / bl) * centerDist;
      const cy = p.y + (by / bl) * centerDist;

      const a1 = Math.atan2(t1.y - cy, t1.x - cx);
      const a2 = Math.atan2(t2.y - cy, t2.x - cx);
      const cross = u1x * u2y - u1y * u2x; // >0 => convex left turn in CCW => arc goes CW? Let's check:
      // Vector from center to t1 cross vector from t1 to t2:
      const c1x = t1.x - cx, c1y = t1.y - cy;
      const c2x = t2.x - cx, c2y = t2.y - cy;
      const ccw = (c1x * c2y - c1y * c2x) > 0;

      return { p, hasArc: true, start: t1, end: t2, cx, cy, r: effR, a1, a2, ccw };
    });

    for (let i = 0; i < n; i++) {
      const curr = corners[i];
      const next = corners[(i + 1) % n];
      if (curr.hasArc) {
        prims.push({
          type: 'ARC',
          cx: curr.cx, cy: curr.cy, r: curr.r,
          startAngle: curr.a1, endAngle: curr.a2, ccw: curr.ccw,
        });
      }
      if (Math.hypot(next.start.x - curr.end.x, next.start.y - curr.end.y) > 0.01) {
        prims.push({
          type: 'LINE',
          x1: curr.end.x, y1: curr.end.y,
          x2: next.start.x, y2: next.start.y,
        });
      }
    }
    return prims;
  }

  function rectSlotPrimitives(cx, cy, w, h, angleRad = 0) {
    const hw = w / 2, hh = h / 2;
    const c = Math.cos(angleRad), s = Math.sin(angleRad);
    const local = [
      { x: -hw, y: -hh },
      { x:  hw, y: -hh },
      { x:  hw, y:  hh },
      { x: -hw, y:  hh },
    ];
    const pts = local.map(pt => ({
      x: cx + pt.x * c - pt.y * s,
      y: cy + pt.x * s + pt.y * c,
    }));
    const prims = [];
    for (let i = 0; i < 4; i++) {
      const a = pts[i], b = pts[(i + 1) % 4];
      prims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    return prims;
  }

  /**
   * Build the flat pattern for 1 folded Sheet Metal Tread (Gazište)
   * Cross-section (4 bends of 90°):
   *   [Return Lip 20] --90°-- [Front Lip 50] --90°-- [Tread Depth] --90°-- [Rear Lip 50] --90°-- [Return Lip 20]
   * Left & Right edges of main tread zone carry `tabCount` (2) protruding tabs (30 mm × tabDepth)
   * with rectangular relief cutouts (reliefRatio * t) at the bend lines!
   */
  function buildTreadFlatPattern(m) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const reliefW = round(m.reliefWidth, 2); // 0.5*t = 2 mm
    const tabD = m.tabDepth;                 // t - 1 mm = 3 mm
    const tabL = m.tabLength;                // 30 mm
    const tabOff = m.tabEdgeOffset;          // 20 mm

    // Developed segment heights along Y (unfolded cross-section)
    const seg1 = m.stepReturnLip - BD / 2;          // Front lower return
    const seg2 = m.stepFrontLip - BD;               // Front vertical riser lip
    const seg3 = m.treadDepth - BD;                 // Main horizontal tread
    const seg4 = m.stepFrontLip - BD;               // Rear vertical lip
    const seg5 = m.stepReturnLip - BD / 2;          // Rear lower return

    const yB1 = seg1;
    const yB2 = yB1 + seg2;
    const yB3 = yB2 + seg3;
    const yB4 = yB3 + seg4;
    const flatH = yB4 + seg5;

    const bodyW = m.clearWidth;                     // W - 2*t (992 mm)
    const totalW = bodyW + 2 * tabD;                // 998 mm (with tabs protruding tabD each side)

    // Compute tab intervals along Y within the main horizontal tread [yB2, yB3]
    const usableTreadSpan = seg3 - 2 * tabOff;
    const tabsY = [];
    const nTabs = Math.max(1, Math.min(4, Math.round(m.tabCount)));
    if (usableTreadSpan >= nTabs * tabL + (nTabs - 1) * 10) {
      if (nTabs === 1) {
        const mid = (yB2 + yB3) / 2;
        tabsY.push([mid - tabL / 2, mid + tabL / 2]);
      } else {
        const startY = yB2 + tabOff;
        const endY = yB3 - tabOff - tabL;
        for (let i = 0; i < nTabs; i++) {
          const ty0 = startY + (i / (nTabs - 1)) * (endY - startY);
          tabsY.push([ty0, ty0 + tabL]);
        }
      }
    } else {
      const mid = (yB2 + yB3) / 2;
      const safeL = Math.min(tabL, Math.max(15, seg3 - 20));
      tabsY.push([mid - safeL / 2, mid + safeL / 2]);
    }

    // Build CCW outer contour starting at bottom-left of front return flange (x = tabD, y = 0)
    // X runs from 0 (left tab tip) to totalW (right tab tip); main body is [tabD .. tabD + bodyW]
    const xL = tabD;
    const xR = tabD + bodyW;
    const pts = [];

    // Bottom edge (front return lip, slightly notched inward at corners by reliefW for clean folding)
    pts.push({ x: xL + reliefW, y: 0 });
    pts.push({ x: xR - reliefW, y: 0 });
    // Right edge going UP from y=0 to y=flatH
    pts.push({ x: xR - reliefW, y: yB1 });
    pts.push({ x: xR, y: yB1 });
    pts.push({ x: xR, y: yB2 });
    // Right tabs inside [yB2 .. yB3]
    for (const [ty0, ty1] of tabsY) {
      pts.push({ x: xR, y: ty0 });
      pts.push({ x: totalW, y: ty0 });
      pts.push({ x: totalW, y: ty1 });
      pts.push({ x: xR, y: ty1 });
    }
    pts.push({ x: xR, y: yB3 });
    pts.push({ x: xR, y: yB4 });
    pts.push({ x: xR - reliefW, y: yB4 });
    pts.push({ x: xR - reliefW, y: flatH });

    // Top edge (rear return lip)
    pts.push({ x: xL + reliefW, y: flatH });

    // Left edge going DOWN from y=flatH to y=0
    pts.push({ x: xL + reliefW, y: yB4 });
    pts.push({ x: xL, y: yB4 });
    pts.push({ x: xL, y: yB3 });
    for (let i = tabsY.length - 1; i >= 0; i--) {
      const [ty0, ty1] = tabsY[i];
      pts.push({ x: xL, y: ty1 });
      pts.push({ x: 0, y: ty1 });
      pts.push({ x: 0, y: ty0 });
      pts.push({ x: xL, y: ty0 });
    }
    pts.push({ x: xL, y: yB2 });
    pts.push({ x: xL, y: yB1 });
    pts.push({ x: xL + reliefW, y: yB1 });

    // Convert clean polygon to LINE primitives
    const outer = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 0.01) {
        outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }

    const bendLines = [
      { x1: xL, y1: yB1, x2: xR, y2: yB1, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: xL, y1: yB2, x2: xR, y2: yB2, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: xL, y1: yB3, x2: xR, y2: yB3, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: xL, y1: yB4, x2: xR, y2: yB4, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
    ];

    const cutLengthMm = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
    const areaMm2 = bodyW * flatH + 2 * tabsY.length * tabL * tabD;

    return {
      id: 'GAZISTE',
      nameHr: 'Savijeno gazište (Tab & Slot)',
      nameEn: 'Folded Tread (Tab & Slot)',
      category: 'tread',
      qty: m.visibleTreads,
      flatW: round(totalW, 2),
      flatH: round(flatH, 2),
      thickness: t,
      bends: 4,
      outer,
      cutouts: [],
      holes: [],
      bendLines,
      tabsYLocal: tabsY.map(([a, b]) => [a - yB2, b - yB2]), // relative to tread front edge
      cutLengthMm: round(cutLengthMm, 1),
      pierces: 1,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  /**
   * Build the flat patterns for modular Left & Right Stringer C-channel segments.
   * Unfolded C-profile across Y:
   *   [Bottom Flange 80 - BD/2] --90°-- [Web 300 - BD] --90°-- [Top Flange 80 - BD/2]
   * Cut along the slope into modular segments <= maxSegmentLen (default 1980 mm).
   * Includes Tab & Slot cutouts for every tread falling inside each segment + Ø13 splice holes!
   */
  function buildStringerSegments(m, treadPart) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const webH = m.stringerHeight;
    const flangeW = m.stringerFlange;
    const totalSlope = m.slopeLength;

    // Developed cross-section height of C-channel stringer
    const fBot = flangeW - BD / 2;
    const webFlat = webH - BD;
    const fTop = flangeW - BD / 2;
    const flatH = fBot + webFlat + fTop;
    const yBendBot = fBot;
    const yBendTop = fBot + webFlat;

    // Split boundaries along slope S in [0 .. totalSlope]
    const segBounds = [0];
    if (m.enableSplit && m.maxSegmentLen >= 600 && totalSlope > m.maxSegmentLen) {
      const nSegs = Math.ceil(totalSlope / m.maxSegmentLen);
      // Match SolidWorks Plane30..Plane35: fixed steps of maxSegmentLen from bottom (or balanced if last < 450mm)
      let cur = m.maxSegmentLen;
      while (cur < totalSlope - 150) {
        segBounds.push(round(cur, 2));
        cur += m.maxSegmentLen;
      }
      // If remainder is tiny (< 400 mm), rebalance evenly across nSegs
      if (totalSlope - segBounds[segBounds.length - 1] < 400 && nSegs >= 2) {
        segBounds.length = 1;
        for (let i = 1; i < nSegs; i++) {
          segBounds.push(round((totalSlope * i) / nSegs, 2));
        }
      }
    }
    segBounds.push(round(totalSlope, 2));

    const segments = [];
    const alpha = m.angleRad;
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);
    const slotW = m.tabLength + 2 * m.tabClearance;   // 30.4 mm
    const slotH = t + 2 * m.tabClearance;             // 4.4 mm for t=4

    // Precompute all tread positions along slope coordinate (s along pitch line, n perpendicular to pitch line)
    // Pitch line runs through the center of the 300 mm stringer web (n = 0 -> y = yBendBot + webFlat/2)
    // Each tread i (1..visibleTreads) sits at world (x = i*treadDepth, y = i*riserHeight)
    // Horizontal tread top surface is along +X; in stringer local (s, n) coordinates:
    //   ds/dx = cos(alpha), dn/dx = -sin(alpha)
    //   ds/dy = sin(alpha), dn/dy = cos(alpha)
    const treadMidS = [];
    for (let i = 1; i <= m.visibleTreads; i++) {
      // Tread i spans world X from (i-1)*g to i*g at Y = i*h
      // Its front nose is at ( (i-1)*g, i*h ), rear edge at ( i*g, i*h )
      // Distance along slope from origin (0,0):
      const sCenter = ((i - 0.5) * m.treadDepth) * cosA + (i * m.riserHeight) * sinA;
      const nCenter = -((i - 0.5) * m.treadDepth) * sinA + (i * m.riserHeight) * cosA;
      // Offset so steps sit centered inside the 300 mm stringer web
      treadMidS.push({ idx: i, sCenter, nCenter });
    }
    // Average nCenter of steps relative to pitch line (so slots sit cleanly inside web)
    const avgN = treadMidS.length > 0
      ? treadMidS.reduce((acc, p) => acc + p.nCenter, 0) / treadMidS.length
      : 0;

    for (let si = 0; si < segBounds.length - 1; si++) {
      const s0 = segBounds[si];
      const s1 = segBounds[si + 1];
      const segLen = round(s1 - s0, 2);
      const isFirst = si === 0;
      const isLast = si === segBounds.length - 2;

      // Outer contour of segment in local coords [0..segLen] x [0..flatH]
      // Note: bottom floor cut & top landing cut trim the web ends cleanly while keeping flanges foldable
      const relief = round(m.reliefWidth, 2);
      const pts = [
        { x: relief, y: 0 },
        { x: segLen - relief, y: 0 },
        { x: segLen - relief, y: yBendBot },
        { x: segLen, y: yBendBot },
        { x: segLen, y: yBendTop },
        { x: segLen - relief, y: yBendTop },
        { x: segLen - relief, y: flatH },
        { x: relief, y: flatH },
        { x: relief, y: yBendTop },
        { x: 0, y: yBendTop },
        { x: 0, y: yBendBot },
        { x: relief, y: yBendBot },
      ];
      const outer = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 0.01) {
          outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
      }

      // Tab & Slot cutouts inside the web zone for every tread whose tabs lie in [s0..s1]
      const cutouts = [];
      const holes = [];
      const webMidY = yBendBot + webFlat / 2;

      for (const st of treadMidS) {
        // Compute local tab centers along the tread (world horizontal line angled at -alpha in stringer frame!)
        const halfG = m.treadDepth / 2;
        const tabCentersOffsetFromMid = treadPart.tabsYLocal.map(([a, b]) => ((a + b) / 2) - halfG);
        for (const u of tabCentersOffsetFromMid) {
          const sx = st.sCenter + u * cosA;
          const ny = (st.nCenter - avgN) - u * sinA;
          const localX = sx - s0;
          const localY = webMidY + ny;
          // Include slot if center is safely inside this segment and inside web
          if (localX > 18 && localX < segLen - 18 && localY > yBendBot + 14 && localY < yBendTop - 14) {
            cutouts.push({
              kind: 'slot',
              cx: round(localX, 2),
              cy: round(localY, 2),
              w: round(slotW, 2),
              h: round(slotH, 2),
              angleRad: -alpha,
              primitives: rectSlotPrimitives(localX, localY, slotW, slotH, -alpha),
            });
          }
        }
      }

      // Modular splice bolt holes (Ø13 mm) near internal segment joints so segments bolt/align cleanly
      const spliceR = m.mountingHoleDia / 2;
      if (!isFirst) {
        holes.push({ cx: 30, cy: round(yBendBot + 45, 2), r: spliceR });
        holes.push({ cx: 30, cy: round(yBendTop - 45, 2), r: spliceR });
      }
      if (!isLast) {
        holes.push({ cx: round(segLen - 30, 2), cy: round(yBendBot + 45, 2), r: spliceR });
        holes.push({ cx: round(segLen - 30, 2), cy: round(yBendTop - 45, 2), r: spliceR });
      }

      const bendLines = [
        { x1: 0, y1: yBendBot, x2: segLen, y2: yBendBot, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
        { x1: 0, y1: yBendTop, x2: segLen, y2: yBendTop, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      ];

      const outerLen = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
      const slotsLen = cutouts.length * 2 * (slotW + slotH);
      const holesLen = holes.length * 2 * Math.PI * spliceR;
      const areaMm2 = segLen * flatH - cutouts.length * slotW * slotH - holes.length * Math.PI * spliceR * spliceR;

      // Left & Right stringers are mirror pairs -> qty = 2 per segment index (or listed separately L & D for clarity!)
      // Let's list Left and Right explicitly (qty = 1 each, or mirrored slots for D!) so laser operator gets exact L & R!
      segments.push({
        id: `OBRAZINA_L_S${si + 1}`,
        nameHr: `Lijeva obrazina — Segment ${si + 1}/${segBounds.length - 1}`,
        nameEn: `Left Stringer — Segment ${si + 1}/${segBounds.length - 1}`,
        category: 'stringer',
        side: 'L',
        segIndex: si,
        sStart: s0,
        sEnd: s1,
        qty: 1,
        flatW: round(segLen, 2),
        flatH: round(flatH, 2),
        thickness: t,
        bends: 2,
        outer,
        cutouts,
        holes,
        bendLines,
        cutLengthMm: round(outerLen + slotsLen + holesLen, 1),
        pierces: 1 + cutouts.length + holes.length,
        areaMm2: round(areaMm2, 1),
        massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
      });

      // Mirror cutouts & holes across Y for Right stringer (so when folded UP, both flanges face inward!)
      const mirrorCutouts = cutouts.map(c => {
        const my = round(flatH - c.cy, 2);
        return {
          kind: 'slot',
          cx: c.cx,
          cy: my,
          w: c.w,
          h: c.h,
          angleRad: -c.angleRad,
          primitives: rectSlotPrimitives(c.cx, my, c.w, c.h, -c.angleRad),
        };
      });
      const mirrorHoles = holes.map(h => ({ cx: h.cx, cy: round(flatH - h.cy, 2), r: h.r }));

      segments.push({
        id: `OBRAZINA_D_S${si + 1}`,
        nameHr: `Desna obrazina — Segment ${si + 1}/${segBounds.length - 1}`,
        nameEn: `Right Stringer — Segment ${si + 1}/${segBounds.length - 1}`,
        category: 'stringer',
        side: 'R',
        segIndex: si,
        sStart: s0,
        sEnd: s1,
        qty: 1,
        flatW: round(segLen, 2),
        flatH: round(flatH, 2),
        thickness: t,
        bends: 2,
        outer: outer.map(p => ({ ...p })),
        cutouts: mirrorCutouts,
        holes: mirrorHoles,
        bendLines: bendLines.map(b => ({ ...b })),
        cutLengthMm: round(outerLen + slotsLen + holesLen, 1),
        pierces: 1 + cutouts.length + holes.length,
        areaMm2: round(areaMm2, 1),
        massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
      });
    }

    return { segments, segBounds };
  }

  /**
   * Build Top Mounting Plates (Convert-Solid8 & 9, Sketch121) and Bottom Anchor Plates (Sketch141).
   * Top plate: stringerFlange (80 mm) x plateH (~245.4 mm), R10 corners, 4x Ø13 mm holes (M12)
   *   Sketch121 equation: D12 = visinas - 50
   */
  function buildMountingPlates(m) {
    const t = m.thickness;
    const plateW = m.stringerFlange; // 80 mm
    // Top plate vertical height from SolidWorks body bbox: 245.42 mm (~ stringerHeight / cos(alpha) * 0.7)
    const topH = round(Math.max(180, (m.stringerHeight / Math.cos(m.angleRad)) * 0.688), 2);
    const r = Math.min(m.cornerFillet, plateW * 0.25);
    const holeR = m.mountingHoleDia / 2;

    // 4 holes Ø13 mm from Sketch121: edge offsets 25 mm & 40 mm, vertical span linked to visinas - 50
    const d12 = Math.max(60, m.riserHeight - 50); // D12@Sketch121 = visinas - 50 = 121.65 mm
    const yTop1 = topH - 30;
    const yBot1 = Math.max(30, yTop1 - d12);
    const topHoles = [
      { cx: 25, cy: round(yBot1, 2), r: holeR },
      { cx: round(plateW - 25, 2), cy: round(yBot1, 2), r: holeR },
      { cx: 25, cy: round(yTop1, 2), r: holeR },
      { cx: round(plateW - 25, 2), cy: round(yTop1, 2), r: holeR },
    ];

    const topOuter = polygonToPrimitives([
      { x: 0, y: 0, r },
      { x: plateW, y: 0, r },
      { x: plateW, y: topH, r },
      { x: 0, y: topH, r },
    ]);
    const topPerim = 2 * (plateW + topH) - (8 - 2 * Math.PI) * r + topHoles.length * 2 * Math.PI * holeR;
    const topArea = plateW * topH - topHoles.length * Math.PI * holeR * holeR;

    const topPlate = {
      id: 'NOSAC_GORNJI',
      nameHr: 'Gornja priključna ploča (4×Ø13 M12)',
      nameEn: 'Top Mounting Plate (4×Ø13 M12)',
      category: 'plate',
      qty: 2,
      flatW: round(plateW, 2),
      flatH: round(topH, 2),
      thickness: t,
      bends: 0,
      outer: topOuter,
      cutouts: [],
      holes: topHoles,
      bendLines: [],
      cutLengthMm: round(topPerim, 1),
      pierces: 1 + topHoles.length,
      areaMm2: round(topArea, 1),
      massKgEach: round((topArea * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };

    // Bottom floor anchor plate (Sketch141: 80 x 260 mm, 2x Ø13 mm holes at 30 mm offset)
    const botL = round(Math.max(180, m.treadDepth * 0.95), 2);
    const botHoles = [
      { cx: round(plateW / 2, 2), cy: 35, r: holeR },
      { cx: round(plateW / 2, 2), cy: round(botL - 35, 2), r: holeR },
    ];
    const botOuter = polygonToPrimitives([
      { x: 0, y: 0, r },
      { x: plateW, y: 0, r },
      { x: plateW, y: botL, r },
      { x: 0, y: botL, r },
    ]);
    const botPerim = 2 * (plateW + botL) - (8 - 2 * Math.PI) * r + botHoles.length * 2 * Math.PI * holeR;
    const botArea = plateW * botL - botHoles.length * Math.PI * holeR * holeR;

    const botPlate = {
      id: 'NOSAC_DONJI',
      nameHr: 'Donja podna sidrena ploča (2×Ø13 M12)',
      nameEn: 'Bottom Floor Anchor Plate (2×Ø13 M12)',
      category: 'plate',
      qty: 2,
      flatW: round(plateW, 2),
      flatH: round(botL, 2),
      thickness: t,
      bends: 0,
      outer: botOuter,
      cutouts: [],
      holes: botHoles,
      bendLines: [],
      cutLengthMm: round(botPerim, 1),
      pierces: 1 + botHoles.length,
      areaMm2: round(botArea, 1),
      massKgEach: round((botArea * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };

    return [topPlate, botPlate];
  }

  /**
   * Master calculation function — returns full model, geometry specs, flat patterns,
   * sheet nesting, BOM, engineering checks, and EUR quote.
   */
  function computeStairsModel(userCfg) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, userCfg || {});

    // Sanitize numeric bounds
    cfg.totalHeight = clamp(Number(cfg.totalHeight) || 2918, 900, 5000);
    cfg.totalRun = clamp(Number(cfg.totalRun) || 4542, 1000, 9000);
    cfg.totalWidth = clamp(Number(cfg.totalWidth) || 1000, 600, 1800);
    cfg.thickness = clamp(Number(cfg.thickness) || 4, 4, 6);
    cfg.kFactor = clamp(Number(cfg.kFactor) || 0.5, 0.25, 0.55);
    cfg.reliefRatio = clamp(Number(cfg.reliefRatio) || 0.5, 0.1, 1.5);
    cfg.bendRadius = cfg.autoBendRadius
      ? round(cfg.thickness * 1.5, 2)
      : clamp(Number(cfg.bendRadius) || 6, 2, 16);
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

    // 1. Step count solver (SolidWorks Equations: brojs & visinas)
    const rises = cfg.stepCountMode === 'auto'
      ? solveAutoRises(cfg.totalHeight)
      : clamp(Math.round(Number(cfg.manualRises) || 17), 3, 30);
    const brojs = rises + 1; // SW LPattern4 count (18 for 17 rises)
    const visibleTreads = cfg.includeTopTread ? rises : (rises - 1);

    const riserHeight = cfg.totalHeight / rises;      // visinas (171.65 mm default)
    const treadDepth = cfg.totalRun / rises;          // D3@Sketch7 (267.18 mm default)
    const slopeStep = Math.hypot(treadDepth, riserHeight); // D3@LPattern4 (317.56 mm)
    const slopeLength = Math.hypot(cfg.totalRun, cfg.totalHeight); // ~5398.6 mm
    const angleRad = Math.atan2(cfg.totalHeight, cfg.totalRun);
    const angleDeg = angleRad * RAD2DEG;
    const blondel = 2 * riserHeight + treadDepth;     // Ideal: 600..640 mm

    // Ergonomic status
    let blondelStatus = 'ok';
    if (blondel < 580 || blondel > 660) blondelStatus = 'warn';
    if (blondel < 540 || blondel > 700) blondelStatus = 'bad';

    let riserStatus = 'ok';
    if (riserHeight < 165 || riserHeight > 195) riserStatus = 'warn';
    if (riserHeight < 145 || riserHeight > 215) riserStatus = 'bad';

    let angleStatus = 'ok';
    if (angleDeg < 26 || angleDeg > 38) angleStatus = 'warn';
    if (angleDeg < 20 || angleDeg > 45) angleStatus = 'bad';

    // 2. Sheet metal bending formulas (exact 90° K-factor physics)
    const bendAllowance90 = (Math.PI / 2) * (cfg.bendRadius + cfg.kFactor * cfg.thickness);
    const ossb90 = cfg.bendRadius + cfg.thickness;
    const bendDeduction90 = 2 * ossb90 - bendAllowance90;
    const reliefWidth = cfg.reliefRatio * cfg.thickness;
    const clearWidth = cfg.totalWidth - 2 * cfg.thickness;
    const tabDepth = Math.max(1.5, cfg.thickness - cfg.tabWeldPocket);

    const metrics = {
      totalHeight: cfg.totalHeight,
      totalRun: cfg.totalRun,
      totalWidth: cfg.totalWidth,
      clearWidth: round(clearWidth, 2),
      thickness: cfg.thickness,
      bendRadius: cfg.bendRadius,
      kFactor: cfg.kFactor,
      reliefRatio: cfg.reliefRatio,
      reliefWidth: round(reliefWidth, 2),
      bendAllowance90: round(bendAllowance90, 3),
      ossb90: round(ossb90, 3),
      bendDeduction90: round(bendDeduction90, 3),
      rises,
      brojs,
      visibleTreads,
      riserHeight: round(riserHeight, 2),
      treadDepth: round(treadDepth, 2),
      slopeStep: round(slopeStep, 2),
      slopeLength: round(slopeLength, 2),
      angleRad,
      angleDeg: round(angleDeg, 2),
      blondel: round(blondel, 1),
      blondelStatus,
      riserStatus,
      angleStatus,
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

    // 3. Build all flat patterns
    const treadPart = buildTreadFlatPattern(metrics);
    const { segments: stringerParts, segBounds } = buildStringerSegments(metrics, treadPart);
    const plateParts = buildMountingPlates(metrics);
    const parts = [treadPart, ...stringerParts, ...plateParts];

    // Totals
    let totalPieces = 0;
    let totalNetWeightKg = 0;
    let totalAreaM2 = 0;
    let totalCutLengthM = 0;
    let totalPierces = 0;
    let totalBends = 0;

    for (const p of parts) {
      totalPieces += p.qty;
      totalNetWeightKg += p.massKgEach * p.qty;
      totalAreaM2 += (p.areaMm2 * 1e-6) * p.qty;
      totalCutLengthM += (p.cutLengthMm / 1000) * p.qty;
      totalPierces += p.pierces * p.qty;
      totalBends += p.bends * p.qty;
    }

    // 4. Run 2D Sheet Nesting
    const nesting = (global.SMS && global.SMS.Nesting)
      ? global.SMS.Nesting.nestParts(parts, {
          sheetFormat: cfg.sheetFormat,
          partSpacing: cfg.partSpacing,
          sheetMargin: cfg.sheetMargin,
          thickness: cfg.thickness,
        })
      : null;

    // 5. Compute Pricing (EUR)
    const grossWeightKg = nesting ? nesting.grossWeightKg : totalNetWeightKg * 1.28;
    const finishInfo = FINISH_CATALOG[cfg.finish] || FINISH_CATALOG.ral9005;

    // Realistic Croatian steel fabrication cost model
    const steelEurPerKg = 1.65;
    const laserEurPerM = cfg.thickness === 4 ? 1.45 : (cfg.thickness === 5 ? 1.75 : 2.15);
    const pierceEur = 0.08;
    const bendEur = cfg.thickness >= 5 ? 1.80 : 1.40;
    const weldAssemblyEur = 220 + visibleTreads * 14 + (segBounds.length - 2) * 35;

    const materialCost = grossWeightKg * steelEurPerKg;
    const laserCost = totalCutLengthM * laserEurPerM + totalPierces * pierceEur;
    const bendingCost = totalBends * bendEur;
    const surfaceAreaBothSidesM2 = totalAreaM2 * 2;
    const finishCost = surfaceAreaBothSidesM2 * finishInfo.eurPerM2;

    // Optional extras
    let railingSides = 0;
    if (cfg.railing === 'left' || cfg.railing === 'right') railingSides = 1;
    if (cfg.railing === 'both') railingSides = 2;
    const railingLengthM = (slopeLength / 1000) * railingSides;
    const railingCost = railingLengthM * 135; // €/m steel handrail + posts
    const railingWeightKg = railingLengthM * 9.5;

    let treadSurfaceCost = 0;
    if (cfg.treadSurface === 'checkered') treadSurfaceCost = visibleTreads * 12;
    if (cfg.treadSurface === 'wood_inlay') treadSurfaceCost = visibleTreads * 48; // oak 30mm treads

    const directCost = materialCost + laserCost + bendingCost + weldAssemblyEur + finishCost + railingCost + treadSurfaceCost;
    const marginMultiplier = 1.32; // 32% margin + engineering
    const priceNet = Math.round((directCost * marginMultiplier) / 10) * 10;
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
      priceNet,
      vatPct,
      vatAmount,
      priceGross,
      netWeightKg: round(totalNetWeightKg + railingWeightKg, 1),
      sheetNetWeightKg: round(totalNetWeightKg, 1),
      grossWeightKg: round(grossWeightKg, 1),
      railingWeightKg: round(railingWeightKg, 1),
      surfaceAreaM2: round(surfaceAreaBothSidesM2, 2),
      totalCutLengthM: round(totalCutLengthM, 1),
      totalPierces,
      totalBends,
      totalPieces,
      stringerSegmentsPerSide: segBounds.length - 1,
    };

    return {
      cfg,
      metrics,
      segBounds,
      parts,
      nesting,
      quote,
      finishInfo,
    };
  }

  global.SMS = global.SMS || {};
  global.SMS.Math = {
    DEFAULT_CONFIG,
    FINISH_CATALOG,
    SHEET_FORMATS,
    STEEL_DENSITY_KG_M3,
    solveAutoRises,
    computeStairsModel,
    round,
    clamp,
  };
})(window);
