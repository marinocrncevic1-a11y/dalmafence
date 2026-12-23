/* ============================================================================
 * accessories.js — BP Tables Tab-and-Slot & Fireball-Inspired Fixturing Arsenal
 *
 * Every tool uses the EXACT same:
 *  - Sheet thickness (t = metalThickness)
 *  - Interlocking tab-and-slot joint clearance (c = jointClearance)
 *  - Native circular ARC dog-bone reliefs (reliefR = reliefDiameter / 2)
 *  - Siegmund fixture hole diameter & grid pitch (holeDiameter, pitch)
 * as the configured welding table!
 *
 * Joint architecture modeled directly on Blackdown Precision Tables (BP Tables):
 *  - Through-slot mortise & tenon perimeter tabs (self-squaring 90° box squares)
 *  - Stepped external corner finger tabs & base-to-wall center notches (V-Block & Risers)
 *  - Creative Fireball Tool-inspired problem solvers:
 *      * Open-corner "Mutant" 3D square (weld all 4 sides of a corner!)
 *      * 30°/60°/90° "Minion" picket/fence layout square
 *      * Pivoting 0°–90° "Magic" protractor square (curved ARC-slot + pink ENGRAVE ticks!)
 *      * Multi-height stepped tooth block + fence stop + universal vice mount
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6;

  // ==========================================================================
  // 7-Tool Modular Interlocking Fixturing Catalog (No bulky blocks;
  // EVERY flat 2D tool auto-upgrades to a 45 mm tall 3D tab-and-slot
  // assembly whenever sheet thickness t < 10 mm so tubes never ride over!)
  // ==========================================================================
  const CATALOG = [
    {
      id: 'bp_vblock_100',
      code: 'A1',
      kind: '3d',
      nameHr: 'BP 3D V-Blok Prizma 100×100',
      nameEn: 'BP 3D V-Block Cradle 100×100',
      funcHr: '5-dijelni 3D box spoj sa zupcima i 131° V-utorom za cijevi Ø16–150 mm + 5 rupa u bazi',
      funcEn: '5-part interlocking box with 131° self-centering pipe V-notch & 5-hole base',
      subPartsCount: 5,
      dimsLabel: () => '100 × 100 × 90 mm',
    },
    {
      id: 'bp_sq3d_200',
      code: 'A2',
      kind: '3d',
      nameHr: 'BP 3D Kutnik 200×200 (Box)',
      nameEn: 'BP 3D Box Square 200×200',
      funcHr: '4-dijelni BP box spoj s prolaznim utorima, otvoren za stege i prorezima na licu',
      funcEn: '4-part BP through-slot box square, open hypotenuse for clamps, holes + slots',
      subPartsCount: 4,
      dimsLabel: (d) => `200 × 200 × ${d.sqSmallW} mm`,
    },
    {
      id: 'bp_sq3d_300',
      code: 'A3',
      kind: '3d',
      nameHr: 'BP 3D Veliki Kutnik 300×300',
      nameEn: 'BP 3D Monster Box Square 300×300',
      funcHr: '4-dijelni teški BP 300×300 box kutnik s 3 zupca po rubu, mrežom rupa i 4 proreza',
      funcEn: '4-part heavy-duty 300×300 BP box square with 3 tabs/edge, hole grid & 4 slots',
      subPartsCount: 4,
      dimsLabel: () => '300 × 300 × 100 mm',
    },
    {
      id: 'fb_mutant_250',
      code: 'A4',
      kind: '3d',
      nameHr: 'Mutant 3D Otvoreni Kutnik 250',
      nameEn: 'Mutant Open-Corner 3D Square 250',
      funcHr: 'Fireball pristup: izrezani 90° vrh (55×55) za zavarivanje svih 4 strana kuta bez skidanja!',
      funcEn: 'Fireball-style open 90° apex (55×55 cutout) — weld all 4 sides of corner in place!',
      subPartsCount: 4,
      dimsLabel: (d) => `250 × 250 × ${d.sqLargeW} mm`,
    },
    {
      id: 'fb_magic_angle',
      code: 'A5',
      kind: '3d',
      nameHr: 'BP 3D Podesivi Kutnik (Otvoreni/Zatvoreni)',
      nameEn: 'BP 3D Adjustable Welding Square (Acute/Obtuse)',
      funcHr: '2-krilni 3D podesivi kutnik 100% od lima s lučnom longo rupom na prstenu i longo prorezima na krilima — za otvorene (>90°) i zatvorene (<90°) kutove',
      funcEn: '2-wing 100% sheet-metal 3D adjustable square with continuous curved arc-slot & slotted wings — locks any acute (<90°) or obtuse (>90°) angle',
      subPartsCount: 7,
      dimsLabel: () => '220 × 220 × 48 mm (2 krila)',
    },
    {
      id: 'fb_step_stop',
      code: 'A6',
      kind: 'flat',
      nameHr: 'Klizni Graničnik 200 mm',
      nameEn: 'Slotted Fence Stop 200 mm',
      funcHr: (d) => d.auto3D
        ? '2-dijelni 3D L-graničnik s 45 mm okomitim zidom sa zupcima (t < 10 mm) da cijev ne prelazi preko njega'
        : 'Ravni masivni graničnik 200 mm s dugim kliznim prorezom i 2 rupe za serijsko pozicioniranje',
      funcEn: (d) => d.auto3D
        ? '2-part 3D L-fence stop with 45 mm interlocked upright wall (t < 10 mm) so tubes never ride over'
        : '200 mm flat heavy fence stop with long adjustment slot & 2 fixture holes',
      subPartsCount: 1,
      dimsLabel: (d) => d.auto3D ? `200 × ${Math.max(d.stripW + d.t + 8, 62)} × 45 mm (3D)` : `200 × ${d.stripW} × ${d.t} mm`,
    },
    {
      id: 'bp_flat_lsq',
      code: 'A7',
      kind: 'flat',
      nameHr: 'L-Kutnik 300×200 (Vanjski + Unutarnji 90°)',
      nameEn: '90° L-Square 300×200 (Outer + Inner 90°)',
      funcHr: (d) => d.auto3D
        ? '5-dijelni 3D L-kutnik s 45 mm okomitim zidovima na vanjskom I unutarnjem 90° kutu (t < 10 mm)'
        : 'Plošni masivni 90° L-kutnik s rupama i kliznim prorezom za vanjski i unutarnji pravi kut',
      funcEn: (d) => d.auto3D
        ? '5-part 3D 90° L-square with 45 mm tall walls on BOTH outer and inner 90° corners (t < 10 mm)'
        : 'Flat heavy 90° L-square with fixture holes & adjustment slot for outer & inner 90° corners',
      subPartsCount: 1,
      dimsLabel: (d) => d.auto3D ? `300 × 200 × 45 mm (3D, 5 dij.)` : `300 × 200 × ${d.t} mm`,
    },
    {
      id: 'bp_flat_lsq_small',
      code: 'A8',
      kind: 'flat',
      nameHr: 'Mali L-Kutnik 180×180 (Vanjski + Unutarnji 90°)',
      nameEn: 'Compact 90° L-Square 180×180 (Outer + Inner 90°)',
      funcHr: (d) => d.auto3D
        ? 'Kompaktni 5-dijelni 3D L-kutnik 180×180 s 45 mm zidovima na vanjskom i unutarnjem 90° kutu (t < 10 mm)'
        : 'Kompaktni plošni 90° L-kutnik 180×180 s rupama i longo prorezom za uske prostore i manje okvire',
      funcEn: (d) => d.auto3D
        ? 'Compact 5-part 3D 90° L-square 180×180 with 45 mm tall outer & inner walls (t < 10 mm)'
        : 'Compact flat 90° L-square 180×180 with fixture holes & longo slot for tight spaces',
      subPartsCount: 1,
      dimsLabel: (d) => d.auto3D ? `180 × 180 × 45 mm (3D, 5 dij.)` : `180 × 180 × ${d.t} mm`,
    },
  ];

  // ==========================================================================
  // Ready-Made Packages (Paketi alata)
  // ==========================================================================
  const PACKAGES = {
    none: {
      id: 'none',
      nameHr: 'Bez pribora',
      nameEn: 'No tools',
      items: {},
    },
    starter: {
      id: 'starter',
      nameHr: 'Start paket',
      nameEn: 'Starter Pack',
      items: {
        bp_vblock_100: 2,
        bp_sq3d_200: 2,
        fb_step_stop: 2,
        bp_flat_lsq: 2,
        bp_flat_lsq_small: 2,
      },
    },
    pro: {
      id: 'pro',
      nameHr: 'Pro paket',
      nameEn: 'Pro Pack',
      items: {
        bp_vblock_100: 2,
        bp_sq3d_200: 2,
        bp_sq3d_300: 2,
        fb_mutant_250: 2,
        fb_magic_angle: 1,
        fb_step_stop: 3,
        bp_flat_lsq_small: 2,
      },
    },
    master: {
      id: 'master',
      nameHr: 'Majstor paket',
      nameEn: 'Master Pack',
      items: {
        bp_vblock_100: 4,
        bp_sq3d_200: 2,
        bp_sq3d_300: 4,
        fb_mutant_250: 2,
        fb_magic_angle: 2,
        fb_step_stop: 4,
        bp_flat_lsq: 2,
        bp_flat_lsq_small: 2,
      },
    },
  };

  function getDefaultQuantities() {
    const out = {};
    for (const item of CATALOG) out[item.id] = 0;
    return out;
  }

  function detectActivePackage(qtyMap) {
    const q = qtyMap || {};
    for (const pkgKey of Object.keys(PACKAGES)) {
      const pkg = PACKAGES[pkgKey].items;
      let match = true;
      for (const item of CATALOG) {
        const cur = Math.max(0, parseInt(q[item.id], 10) || 0);
        const exp = pkg[item.id] || 0;
        if (cur !== exp) {
          match = false;
          break;
        }
      }
      if (match) return pkgKey;
    }
    return 'custom';
  }

  function getAccessoryParams(cfg) {
    const t = Math.max(2, Math.min(30, Number(cfg.metalThickness) || 8));
    const c = Math.max(0, Math.min(2.5, Number(cfg.jointClearance) || 0.2));
    const reliefR = Math.max(0.5, (Number(cfg.reliefDiameter) || 2) / 2);
    const holeDia = Math.max(6, Math.min(40, Number(cfg.holeDiameter) || 16));
    const pitch = Math.max(25, Math.min(200, Number(cfg.pitch) || 50));
    const stripW = Math.max(50, Math.ceil((holeDia + 28) / 5) * 5);
    const sqSmallW = Math.max(60, stripW + 10);
    const sqLargeW = Math.max(70, stripW + 15);
    const slotW = +(holeDia + 0.5).toFixed(2);
    const tabRecess = Math.round(Math.max(0.8, Math.min(4.0, t * 0.25)) * 10) / 10;
    const tabProtrusion = Math.round(Math.max(t * 0.55, t - tabRecess) * 10) / 10;
    const tabChamfer = Math.round(Math.max(0.6, Math.min(3.5, t * 0.20, tabProtrusion * 0.42)) * 10) / 10;
    const auto3D = t < 10; // Below 10 mm plate, EVERY 2D flat tool auto-converts to a 45 mm tall 3D tab-and-slot assembly!
    const wall3DH = 45;
    return { t, c, reliefR, holeDia, pitch, stripW, sqSmallW, sqLargeW, slotW, tabRecess, tabProtrusion, tabChamfer, auto3D, wall3DH };
  }

  function pushAccChamferedTab(pts, ax, ay, bx, by, depth, chamfer) {
    const len = Math.hypot(bx - ax, by - ay);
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

  // Append open inward perimeter notches along a CCW edge (x1,y1)->(x2,y2) to a polygon point array
  // features: array of { lo, hi } distances measured from (x1,y1) toward (x2,y2)
  function appendOpenNotchedEdgePts(pts, x1, y1, x2, y2, features, notchDepth) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1e-4) return;
    const tx = (x2 - x1) / len, ty = (y2 - y1) / len;
    // Inward normal for CCW polygon is left of tangent: (-ty, tx)
    const inX = -ty, inY = tx;
    const pt = (s, d) => ({ x: x1 + tx * s + inX * d, y: y1 + ty * s + inY * d });
    const sorted = (features || [])
      .filter(f => f.lo > 0.5 && f.hi < len - 0.5 && f.hi > f.lo + 0.5)
      .sort((a, b) => a.lo - b.lo);
    pts.push(pt(0, 0));
    for (const f of sorted) {
      pts.push(pt(f.lo, 0), pt(f.lo, notchDepth), pt(f.hi, notchDepth), pt(f.hi, 0));
    }
    pts.push(pt(len, 0));
  }

  // Push open inward perimeter notches as exact watertight LINE primitives (for mixed LINE+ARC contours!)
  function pushOpenNotchedLinePrims(prims, x1, y1, x2, y2, features, notchDepth) {
    const tmp = [];
    appendOpenNotchedEdgePts(tmp, x1, y1, x2, y2, features, notchDepth);
    for (let i = 0; i < tmp.length - 1; i++) {
      const a = tmp[i], b = tmp[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-4) {
        prims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
  }

  // Exact vertical stadium/pill slot cutout (CCW)
  function buildVertPillSlotPrimitives(cx, cy, w, h) {
    const r = Math.max(1, w / 2);
    const halfStraight = Math.max(0.5, (h - w) / 2);
    const xL = cx - r, xR = cx + r;
    const yB = cy - halfStraight, yT = cy + halfStraight;
    return [
      { type: 'LINE', x1: xR, y1: yB, x2: xR, y2: yT },
      { type: 'ARC',  cx, cy: yT, r, startAngle: 0, endAngle: Math.PI, ccw: true },
      { type: 'LINE', x1: xL, y1: yT, x2: xL, y2: yB },
      { type: 'ARC',  cx, cy: yB, r, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
    ];
  }

  // Exact curved circular arc-slot cutout (4 native CCW/CW circular ARCs — 100% watertight!)
  function buildArcSlotPrimitives(cx, cy, R, halfW, aStart, aEnd) {
    const rOut = R + halfW;
    const rIn = Math.max(2, R - halfW);
    const capEndX = cx + R * Math.cos(aEnd);
    const capEndY = cy + R * Math.sin(aEnd);
    const capStartX = cx + R * Math.cos(aStart);
    const capStartY = cy + R * Math.sin(aStart);
    return [
      { type: 'ARC', cx, cy, r: rOut, startAngle: aStart, endAngle: aEnd, ccw: true },
      { type: 'ARC', cx: capEndX, cy: capEndY, r: halfW, startAngle: aEnd, endAngle: aEnd + Math.PI, ccw: true },
      { type: 'ARC', cx, cy, r: rIn, startAngle: aEnd, endAngle: aStart, ccw: false },
      { type: 'ARC', cx: capStartX, cy: capStartY, r: halfW, startAngle: aStart + Math.PI, endAngle: aStart + Math.PI * 2, ccw: true },
    ];
  }

  // Build a CCW rounded triangle cutout (for open BP triangular flange weight/clamp windows)
  function buildRoundedTriWindow(verts, cornerR) {
    const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
    const normA = (a) => { const T = Math.PI * 2; let r = a % T; return r < 0 ? r + T : r; };
    const data = [];
    for (let i = 0; i < 3; i++) {
      const pPrev = verts[(i + 2) % 3], pCur = verts[i], pNext = verts[(i + 1) % 3];
      const lIn = dist(pPrev, pCur), lOut = dist(pCur, pNext);
      if (lIn < 5 || lOut < 5) return [];
      const v1x = (pPrev.x - pCur.x) / lIn, v1y = (pPrev.y - pCur.y) / lIn;
      const v2x = (pNext.x - pCur.x) / lOut, v2y = (pNext.y - pCur.y) / lOut;
      const alpha = Math.acos(Math.max(-0.999, Math.min(0.999, v1x * v2x + v1y * v2y))) / 2;
      const tanA = Math.tan(alpha), sinA = Math.sin(alpha);
      const rSafe = Math.min(cornerR, Math.min(lIn, lOut) * 0.32 * tanA);
      const d = rSafe / tanA;
      const t1 = { x: pCur.x + v1x * d, y: pCur.y + v1y * d };
      const t2 = { x: pCur.x + v2x * d, y: pCur.y + v2y * d };
      const bx = v1x + v2x, by = v1y + v2y, bl = Math.hypot(bx, by) || 1;
      const ox = pCur.x + (bx / bl) * (rSafe / sinA);
      const oy = pCur.y + (by / bl) * (rSafe / sinA);
      data.push({ t1, t2, ox, oy, r: rSafe, a1: normA(Math.atan2(t1.y - oy, t1.x - ox)), a2: normA(Math.atan2(t2.y - oy, t2.x - ox)) });
    }
    const prims = [];
    for (let i = 0; i < 3; i++) {
      const cur = data[i], nxt = data[(i + 1) % 3];
      prims.push({ type: 'LINE', x1: cur.t2.x, y1: cur.t2.y, x2: nxt.t1.x, y2: nxt.t1.y });
      if (nxt.r > 0.3) {
        prims.push({ type: 'ARC', cx: nxt.ox, cy: nxt.oy, r: nxt.r, startAngle: nxt.a1, endAngle: nxt.a2, ccw: true });
      }
    }
    return prims;
  }

  /**
   * Helper: build a 4-Plate BP Tables Interlocking Triangular Box Square (BPT-WS-90 / S / Mutant!)
   *  - 2× Triangular side flanges (with perimeter through-slots + central clamp window)
   *  - 1× Bottom horizontal working wall (tabs locking into BOTH flanges + corner lock + slots)
   *  - 1× Vertical working wall (tabs locking into BOTH flanges + corner lock + Siegmund holes)
   *  - Optional `openApex` (Fireball Mutant style 55×55 corner weld-access cutout!)
   */
  function buildBPBoxSquare(opts, p, helpers) {
    const { idPref, prefix, L, H, W, tabCount, openApex } = opts;
    const { t, c, reliefR, holeDia, pitch, slotW, tabProtrusion, tabChamfer } = p;
    const { polygonToPrimitives, buildRectSlotPrimitives, buildPillSlotPrimitives } = helpers;

    const subParts = [];
    const assembly3D = [];

    const apexCut = openApex ? 55 : 0; // Fireball Mutant open weld-access corner!
    const tabLen = Math.min(28, Math.max(16, Math.round((L - apexCut) / (tabCount * 3.1))));
    const halfT = tabLen / 2;
    const halfN = (tabLen + c) / 2;
    const cornerTabW = Math.min(22, Math.max(14, Math.round((W - 2 * t) * 0.38)));

    // Tab positions along bottom wall X in [-L/2 + apexCut + 26 .. +L/2 - 34]
    const botTabXs = [];
    const xStart = -L / 2 + apexCut + Math.max(26, t + 16);
    const xEnd = L / 2 - 36;
    for (let i = 0; i < tabCount; i++) {
      botTabXs.push(tabCount === 1 ? (xStart + xEnd) / 2 : xStart + (xEnd - xStart) * (i / (tabCount - 1)));
    }
    // Tab positions along vertical wall Z in [apexCut + 26 .. H - 36]
    const wallTabZs = [];
    const zStart = apexCut + Math.max(26, t + 16);
    const zEnd = H - 36;
    for (let i = 0; i < tabCount; i++) {
      wallTabZs.push(tabCount === 1 ? (zStart + zEnd) / 2 : zStart + (zEnd - zStart) * (i / (tabCount - 1)));
    }

    // 1) TRIANGULAR SIDE FLANGES (×2, local X in [-L/2, +L/2], local Y in [-H/2, +H/2])
    //    Uses clean OPEN perimeter edge notches (never closed holes touching outer edge!)
    const notchDepth = t + c * 0.5;
    const fPts = [];
    const botLeftX = -L / 2 + apexCut;
    appendOpenNotchedEdgePts(
      fPts, botLeftX, -H / 2, L / 2, -H / 2,
      botTabXs.map(bx => ({ lo: bx - botLeftX - halfN, hi: bx - botLeftX + halfN })),
      notchDepth
    );
    fPts.push(
      { x:  L / 2,      y: -H / 2 + 22 },
      { x: -L / 2 + 22, y:  H / 2 }
    );
    const leftBotY = -H / 2 + apexCut;
    appendOpenNotchedEdgePts(
      fPts, -L / 2, H / 2, -L / 2, leftBotY,
      [...wallTabZs].reverse().map(wz => ({ lo: H / 2 - (wz - H / 2) - halfN, hi: H / 2 - (wz - H / 2) + halfN })),
      notchDepth
    );
    if (apexCut > 0) {
      fPts.push({ x: -L / 2 + apexCut, y: -H / 2 + apexCut });
    }

    const flangeCutouts = [];
    // Central triangular clamp-access & weight-reduction window
    const padWin = Math.max(38, apexCut > 0 ? apexCut + 18 : 38);
    if (L >= 190 && H >= 190) {
      const wA = { x: -L / 2 + padWin, y: -H / 2 + (apexCut > 0 ? padWin * 0.65 : 36) };
      const wB = { x:  L / 2 - 58,     y: -H / 2 + (apexCut > 0 ? padWin * 0.65 : 36) };
      const wC = { x: -L / 2 + padWin, y:  H / 2 - 58 };
      if (wB.x - wA.x >= 55 && wC.y - wA.y >= 55) {
        const triWin = buildRoundedTriWindow([wA, wB, wC], 12);
        if (triWin.length > 0) {
          triWin.areaMm2 = 0.5 * (wB.x - wA.x) * (wC.y - wA.y);
          flangeCutouts.push(triWin);
        }
      }
    }

    subParts.push({
      subId: `${idPref}_flange`,
      codeName: `${prefix} FLANGE`,
      width: L,
      height: H,
      perToolQty: 2,
      areaFactor: 0.54,
      outer: polygonToPrimitives(fPts, reliefR),
      cutouts: flangeCutouts,
      holes: [],
      engrave: [],
    });

    // 2) BOTTOM WORKING FACE (×1, spans X in [-L/2 + apexCut, +L/2 - 12], Y in [-W/2, +W/2])
    const bStart = -L / 2 + apexCut;
    const bEnd = L / 2 - 10;
    const bLen = bEnd - bStart;
    const bMidX = (bStart + bEnd) / 2;
    const yIn = W / 2 - t;
    const bPts = [{ x: -bLen / 2, y: -yIn }];
    // Bottom (-Y) edge recessed chamfered tabs protruding by tabProtrusion
    for (const bx of botTabXs) {
      const lx = bx - bMidX;
      if (lx - halfT <= -bLen / 2 + 2 || lx + halfT >= bLen / 2 - 2) continue;
      pushAccChamferedTab(bPts, lx - halfT, -yIn, lx + halfT, -yIn, tabProtrusion, tabChamfer);
    }
    bPts.push({ x: bLen / 2, y: -yIn }, { x: bLen / 2, y: yIn });
    // Top (+Y) edge recessed chamfered tabs protruding by tabProtrusion (reversed)
    for (const bx of [...botTabXs].reverse()) {
      const lx = bx - bMidX;
      if (lx - halfT <= -bLen / 2 + 2 || lx + halfT >= bLen / 2 - 2) continue;
      pushAccChamferedTab(bPts, lx + halfT, yIn, lx - halfT, yIn, tabProtrusion, tabChamfer);
    }
    // Left heel corner notch if closed apex (interlocks cleanly with Vertical Wall)
    if (apexCut === 0) {
      bPts.push(
        { x: -bLen / 2, y: yIn },
        { x: -bLen / 2, y: cornerTabW / 2 + c / 2 },
        { x: -bLen / 2 + t + c * 0.5, y: cornerTabW / 2 + c / 2 },
        { x: -bLen / 2 + t + c * 0.5, y: -(cornerTabW / 2 + c / 2) },
        { x: -bLen / 2, y: -(cornerTabW / 2 + c / 2) }
      );
    } else {
      bPts.push({ x: -bLen / 2, y: yIn });
    }

    const baseCutouts = [];
    const baseHoles = [];
    const innerW = W - 2 * t;
    let anchorHole = [bMidX, 0];
    if (bLen >= 140) {
      const sLen = Math.min(72, bLen * 0.34);
      if (innerW >= slotW * 2 + 18) {
        // Two parallel rows of slots spaced cleanly at 50 mm (rowOff = 25) whenever width allows so BOTH rows hit 50 mm grid holes!
        const rowOff = (innerW >= 50 + slotW + 4) ? 25 : Math.min(25, innerW * 0.27);
        baseCutouts.push(
          buildPillSlotPrimitives(-bLen * 0.16, -rowOff, sLen, slotW),
          buildPillSlotPrimitives(-bLen * 0.16,  rowOff, sLen, slotW),
          buildPillSlotPrimitives( bLen * 0.24, -rowOff, sLen, slotW),
          buildPillSlotPrimitives( bLen * 0.24,  rowOff, sLen, slotW)
        );
        anchorHole = [bMidX - bLen * 0.16, -rowOff];
      } else {
        baseCutouts.push(buildPillSlotPrimitives(bLen * 0.12, 0, sLen, slotW));
        baseHoles.push({ x: -bLen * 0.26, y: 0, d: holeDia, kind: 'fixture' });
        anchorHole = [bMidX - bLen * 0.26, 0];
      }
    } else {
      baseCutouts.push(buildPillSlotPrimitives(0, 0, Math.min(62, bLen * 0.5), slotW));
      anchorHole = [bMidX, 0];
    }

    subParts.push({
      subId: `${idPref}_base`,
      codeName: `${prefix} BASE`,
      width: bLen,
      height: W,
      perToolQty: 1,
      outer: polygonToPrimitives(bPts, reliefR),
      cutouts: baseCutouts,
      holes: baseHoles,
      engrave: [],
    });

    // 3) VERTICAL WORKING FACE (×1, spans Z in [apexCut .. H - 10], local X = global Y in [-W/2, +W/2])
    const wStartZ = apexCut;
    const wEndZ = H - 10;
    const wH = wEndZ - wStartZ;
    const wMidZ = (wStartZ + wEndZ) / 2;
    const xInW = W / 2 - t;
    const wPts = [];
    // Bottom edge with centered recessed chamfered corner tab dropping into Base heel notch (if closed apex)
    if (apexCut === 0) {
      wPts.push({ x: -xInW, y: -wH / 2 + t });
      pushAccChamferedTab(wPts, -cornerTabW / 2, -wH / 2 + t, cornerTabW / 2, -wH / 2 + t, tabProtrusion, tabChamfer);
      wPts.push({ x: xInW, y: -wH / 2 + t });
    } else {
      wPts.push({ x: -xInW, y: -wH / 2 }, { x: xInW, y: -wH / 2 });
    }
    // Right (+X) edge recessed chamfered tabs protruding by tabProtrusion
    for (const wz of wallTabZs) {
      const ly = wz - wMidZ;
      if (ly - halfT <= -wH / 2 + t + 1 || ly + halfT >= wH / 2 - 2) continue;
      pushAccChamferedTab(wPts, xInW, ly - halfT, xInW, ly + halfT, tabProtrusion, tabChamfer);
    }
    wPts.push({ x: xInW, y: wH / 2 }, { x: -xInW, y: wH / 2 });
    // Left (-X) edge recessed chamfered tabs protruding by tabProtrusion (reversed)
    for (const wz of [...wallTabZs].reverse()) {
      const ly = wz - wMidZ;
      if (ly - halfT <= -wH / 2 + t + 1 || ly + halfT >= wH / 2 - 2) continue;
      pushAccChamferedTab(wPts, -xInW, ly + halfT, -xInW, ly - halfT, tabProtrusion, tabChamfer);
    }

    // Dense Siegmund hole grid on vertical working face
    const wallHoles = [];
    const hStep = Math.min(pitch, 50);
    const colXs = innerW >= holeDia * 2 + 24 ? [-Math.min(25, innerW * 0.27), Math.min(25, innerW * 0.27)] : [0];
    for (let z = wStartZ + Math.max(25, t + holeDia * 0.9); z <= wEndZ - Math.max(22, holeDia * 0.8); z += hStep) {
      const ly = z - wMidZ;
      for (const hx of colXs) {
        wallHoles.push({ x: hx, y: ly, d: holeDia, kind: 'fixture' });
      }
    }

    subParts.push({
      subId: `${idPref}_wall`,
      codeName: `${prefix} WALL`,
      width: W,
      height: wH,
      perToolQty: 1,
      outer: polygonToPrimitives(wPts, reliefR),
      cutouts: [],
      holes: wallHoles,
      engrave: [],
    });

    // Exact 3D interlocked assembly transforms
    assembly3D.push({ subId: `${idPref}_flange`, orient: 'wallXZ', pos: [0, -W / 2 + t / 2, H / 2], explode: [0, -34, 24] });
    assembly3D.push({ subId: `${idPref}_flange`, orient: 'wallXZ', pos: [0,  W / 2 - t / 2, H / 2], explode: [0,  34, 24] });
    assembly3D.push({ subId: `${idPref}_base`,   orient: 'flat',   pos: [bMidX, 0, t / 2],          explode: [0,   0,  6] });
    assembly3D.push({ subId: `${idPref}_wall`,   orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wMidZ], explode: [-34, 0, 24] });

    return { subParts, assembly3D, anchorHole };
  }

  /**
   * Build exact laser-cut sub-part templates & 3D assemblies for any tool in CATALOG
   */
  function buildToolTemplate(toolId, cfg, helpers) {
    const p = getAccessoryParams(cfg);
    const { t, c, reliefR, holeDia, pitch, stripW, sqSmallW, sqLargeW, slotW } = p;
    const { polygonToPrimitives, buildRectSlotPrimitives, buildPillSlotPrimitives } = helpers;

    let subParts = [];
    let assembly3D = [];
    let anchorHole = [0, 0];

    const rectPoly = (w, h) => [
      { x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 },
      { x:  w / 2, y:  h / 2 }, { x: -w / 2, y:  h / 2 },
    ];

    if (toolId === 'bp_vblock_100') {
      // ======================================================================
      // A1: BP 3D V-BLOCK 100×100 (Exact BPT-VB-100 5-part tab-and-slot box!)
      //   - 1× 5-hole square base with 4 centered perimeter tabs
      //   - 2× V-notch walls (131° self-centering pipe cradle + bottom notch + stepped corner tabs)
      //   - 2× Side walls (bottom notch + matching corner finger notches + central hole)
      // ======================================================================
      const S = 100, H = 90, Hs = 68;
      const baseTabW = 24;
      const hbt = baseTabW / 2;
      const hbn = (baseTabW + c) / 2;
      const bIn = S / 2 - t;
      const bOut = S / 2;

      // 1) BASE PLATE (×1) with 4 perimeter tabs + 5 Siegmund holes
      const bPts = [
        { x: -bIn, y: -bIn }, { x: -hbt, y: -bIn }, { x: -hbt, y: -bOut }, { x: hbt, y: -bOut }, { x: hbt, y: -bIn }, { x: bIn, y: -bIn },
        { x: bIn, y: -hbt }, { x: bOut, y: -hbt }, { x: bOut, y: hbt }, { x: bIn, y: hbt }, { x: bIn, y: bIn },
        { x: hbt, y: bIn }, { x: hbt, y: bOut }, { x: -hbt, y: bOut }, { x: -hbt, y: bIn }, { x: -bIn, y: bIn },
        { x: -bIn, y: hbt }, { x: -bOut, y: hbt }, { x: -bOut, y: -hbt }, { x: -bIn, y: -hbt },
      ];
      const bHoles = [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }];
      if (bIn >= 25 + holeDia / 2 + 2) {
        for (const sx of [-25, 25]) {
          for (const sy of [-25, 25]) bHoles.push({ x: sx, y: sy, d: holeDia, kind: 'fixture' });
        }
      }
      subParts.push({
        subId: 'acc_vb_base', codeName: 'A1 V-BLK BASE', width: S, height: S, perToolQty: 1,
        outer: polygonToPrimitives(bPts, reliefR), cutouts: [], holes: bHoles, engrave: [],
      });

      // 2) V-NOTCH WALLS (×2): 131° V-notch on top, bottom center notch for base tab, stepped corner finger tabs
      const vDrop = Math.round((S / 2 - 12) / Math.tan((131 / 2) * Math.PI / 180)); // exact 131° V-angle (~18 mm drop)
      const cTabZLo = -H / 2 + 22, cTabZHi = -H / 2 + 48;
      const vPts = [
        { x: -bIn, y: -H / 2 }, { x: -hbn, y: -H / 2 }, { x: -hbn, y: -H / 2 + t + c * 0.5 },
        { x:  hbn, y: -H / 2 + t + c * 0.5 }, { x: hbn, y: -H / 2 }, { x: bIn, y: -H / 2 },
        // Right stepped corner finger tab
        { x: bIn, y: cTabZLo }, { x: bOut, y: cTabZLo }, { x: bOut, y: cTabZHi }, { x: bIn, y: cTabZHi },
        { x: bIn, y: H / 2 },
        // 131° self-centering V-notch across top edge
        { x:  bIn - 4, y: H / 2 }, { x: 0, y: H / 2 - vDrop }, { x: -bIn + 4, y: H / 2 },
        { x: -bIn, y: H / 2 },
        // Left stepped corner finger tab
        { x: -bIn, y: cTabZHi }, { x: -bOut, y: cTabZHi }, { x: -bOut, y: cTabZLo }, { x: -bIn, y: cTabZLo },
      ];
      subParts.push({
        subId: 'acc_vb_vwall', codeName: 'A1 V-BLK CRADLE', width: S, height: H, perToolQty: 2,
        outer: polygonToPrimitives(vPts, reliefR), cutouts: [], holes: [{ x: 0, y: -6, d: holeDia, kind: 'fixture' }], engrave: [],
      });

      // 3) SIDE WALLS (×2): bottom center notch + matching corner finger notches + central locating hole
      const sOffY = -Hs / 2;
      const nLo = sOffY + 22 - c / 2, nHi = sOffY + 48 + c / 2;
      const sNotchX = bOut - (t + c * 0.5);
      const sPts = [
        { x: -bOut, y: sOffY }, { x: -hbn, y: sOffY }, { x: -hbn, y: sOffY + t + c * 0.5 },
        { x:  hbn, y: sOffY + t + c * 0.5 }, { x: hbn, y: sOffY }, { x: bOut, y: sOffY },
        { x: bOut, y: nLo }, { x: sNotchX, y: nLo }, { x: sNotchX, y: nHi }, { x: bOut, y: nHi },
        { x: bOut, y: Hs / 2 }, { x: -bOut, y: Hs / 2 },
        { x: -bOut, y: nHi }, { x: -sNotchX, y: nHi }, { x: -sNotchX, y: nLo }, { x: -bOut, y: nLo },
      ];
      subParts.push({
        subId: 'acc_vb_side', codeName: 'A1 V-BLK SIDE', width: S, height: Hs, perToolQty: 2,
        outer: polygonToPrimitives(sPts, reliefR), cutouts: [], holes: [{ x: 0, y: 4, d: holeDia, kind: 'fixture' }], engrave: [],
      });

      assembly3D.push({ subId: 'acc_vb_base',  orient: 'flat',   pos: [0, 0, t / 2],              explode: [0, 0, 6] });
      assembly3D.push({ subId: 'acc_vb_vwall', orient: 'wallXZ', pos: [0, -S / 2 + t / 2, H / 2], explode: [0, -28, 22] });
      assembly3D.push({ subId: 'acc_vb_vwall', orient: 'wallXZ', pos: [0,  S / 2 - t / 2, H / 2], explode: [0,  28, 22] });
      assembly3D.push({ subId: 'acc_vb_side',  orient: 'wallYZ', pos: [-S / 2 + t / 2, 0, Hs / 2], explode: [-28, 0, 22] });
      assembly3D.push({ subId: 'acc_vb_side',  orient: 'wallYZ', pos: [ S / 2 - t / 2, 0, Hs / 2], explode: [ 28, 0, 22] });
    } else if (toolId === 'bp_sq3d_200') {
      const res = buildBPBoxSquare({ idPref: 'acc_bpsq200', prefix: 'A2 BP-SQ200', L: 200, H: 200, W: sqSmallW, tabCount: 2, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'bp_sq3d_300') {
      const res = buildBPBoxSquare({ idPref: 'acc_bpsq300', prefix: 'A3 BP-SQ300', L: 300, H: 300, W: 100, tabCount: 3, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'fb_mutant_250') {
      const res = buildBPBoxSquare({ idPref: 'acc_mutant250', prefix: 'A4 MUTANT', L: 250, H: 250, W: sqLargeW, tabCount: 2, openApex: true }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'fb_magic_angle') {
      // ======================================================================
      // A5: BP 3D ADJUSTABLE WELDING SQUARE (100% Laser-Cut Sheet Metal!)
      //   Two concentric pivoting 3D L-channel wings (Wing A outer C-ring with
      //   CONTINUOUS CURVED LONGO ARC-SLOT + Wing B mating inner pivot disc +
      //   top circular clamping disc) that lock cleanly at ANY acute (<90°) OR
      //   obtuse (>90°) angle, with 48 mm tall slotted walls & end caps!
      //   - All perimeter wall/cap joints use clean OPEN EDGE NOTCHES so ZERO
      //     cutout holes ever cross an outer contour (100% clean polygons + DXF)!
      //   - Pivot center (0,0), Wing A horizontal slot (y=0), AND Wing B
      //     vertical slot (x=0) ALL lie on exact orthogonal table hole axes!
      // ======================================================================
      const H = 48;
      const notchD = t + c * 0.5;
      const rIn = 34;
      const rInHole = rIn + Math.max(0.2, c);
      const rOut = Math.max(72, Math.ceil(rInHole + slotW + 20)); // always >= 10 mm solid steel on both sides of curved longo slot!
      const rRingMid = (rInHole + rOut) / 2;
      const armReach = 220;
      const armYTop = 36;
      const innerHalfChan = Math.max(24, armYTop - t); // keeps slot center dead on y = 0 / x = 0!
      const armYBot = -innerHalfChan;
      const armW = armYTop - armYBot;
      const armXLeft = -36;
      const armXRight = innerHalfChan;
      const yBody = -H / 2 + t;
      const cornerZLo = yBody + 8;
      const cornerZHi = Math.min(H / 2 - 6, yBody + 26);

      // --- WING A (Horizontal left arm + concentric outer C-ring with CONTINUOUS CURVED LONGO SLOT!) ---
      const xOutBot = -Math.sqrt(Math.max(100, rOut * rOut - armYBot * armYBot));
      let aOutBot = Math.atan2(armYBot, xOutBot);
      if (aOutBot < 0) aOutBot += Math.PI * 2;        // e.g. ~202° in [0..2π)
      const aRingEnd = (6 * Math.PI) / 180;           // +6° on right side
      const aInLeft = (172 * Math.PI) / 180;          // +172° on left side (~194° concentric wrap!)
      const pOutEndX = rOut * Math.cos(aRingEnd), pOutEndY = rOut * Math.sin(aRingEnd);
      const pInEndX = rInHole * Math.cos(aRingEnd), pInEndY = rInHole * Math.sin(aRingEnd);
      const pInLeftX = rInHole * Math.cos(aInLeft), pInLeftY = rInHole * Math.sin(aInLeft);

      const wingAChanY = 0; // Exact alignment with pivot (0,0) & table hole row!
      const wingATabXs = [-168, -88];
      const hTabNotch = (26 + c) / 2;
      const hCapNotch = (24 + c) / 2;

      const wingABaseOuter = [
        { type: 'LINE', x1: -armReach, y1: armYBot, x2: xOutBot, y2: armYBot },
        { type: 'ARC',  cx: 0, cy: 0, r: rOut, startAngle: aOutBot, endAngle: aRingEnd, ccw: true },
        { type: 'LINE', x1: pOutEndX, y1: pOutEndY, x2: pInEndX, y2: pInEndY },
        { type: 'ARC',  cx: 0, cy: 0, r: rInHole, startAngle: aRingEnd, endAngle: aInLeft, ccw: false },
        { type: 'LINE', x1: pInLeftX, y1: pInLeftY, x2: -38, y2: armYTop },
      ];
      // Top edge (-38, armYTop) -> (-armReach, armYTop) with clean OPEN edge notches for Wing A Wall tabs!
      pushOpenNotchedLinePrims(
        wingABaseOuter, -38, armYTop, -armReach, armYTop,
        [...wingATabXs].reverse().map(tx => ({ lo: -38 - tx - hTabNotch, hi: -38 - tx + hTabNotch })),
        notchD
      );
      // Left end (-armReach, armYTop) -> (-armReach, armYBot) with clean OPEN edge notch for Wing A Cap tab!
      pushOpenNotchedLinePrims(
        wingABaseOuter, -armReach, armYTop, -armReach, armYBot,
        [{ lo: armYTop - wingAChanY - hCapNotch, hi: armYTop - wingAChanY + hCapNotch }],
        notchD
      );

      // Continuous curved longo arc-slot around C-ring (218°..352° = 134° continuous locking!) + 110 mm arm longo slot
      const wingACutouts = [
        buildPillSlotPrimitives(-134, wingAChanY, 110, slotW),
        buildArcSlotPrimitives(0, 0, rRingMid, slotW / 2, (218 * Math.PI) / 180, (352 * Math.PI) / 180),
      ];
      subParts.push({
        subId: 'acc_adj_a_base', codeName: 'A5 WING-A BASE', width: armReach + rOut, height: rOut + armYTop, perToolQty: 1, areaFactor: 0.62,
        outer: wingABaseOuter, cutouts: wingACutouts, holes: [], engrave: [],
      });

      // Wing A Upright Wall (spans x from -armReach to -38, H=48 mm, continuous 110 mm longo slot + left corner tab)
      const wallALen = armReach - 38;
      const wallAMidX = (-armReach + (-38)) / 2;
      const waPts = [{ x: -wallALen / 2 + t, y: yBody }];
      for (const tx of wingATabXs) {
        const lx = tx - wallAMidX;
        pushAccChamferedTab(waPts, lx - 13, yBody, lx + 13, yBody, p.tabProtrusion, p.tabChamfer);
      }
      waPts.push(
        { x: wallALen / 2, y: yBody },
        { x: wallALen / 2, y: H / 2 },
        { x: -wallALen / 2 + t, y: H / 2 }
      );
      pushAccChamferedTab(waPts, -wallALen / 2 + t, cornerZHi, -wallALen / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);
      const wallACutouts = [buildPillSlotPrimitives(0, 5, 116, slotW)];
      subParts.push({
        subId: 'acc_adj_a_wall', codeName: 'A5 WING-A WALL', width: wallALen, height: H, perToolQty: 1,
        outer: polygonToPrimitives(waPts, reliefR), cutouts: wallACutouts, holes: [], engrave: [],
      });

      // Wing A End Cap Gusset (at x = -armReach + t/2, local x maps to y_flat in [armYBot..armYTop])
      const wingACapMidY = (armYBot + armYTop) / 2;
      const caTabLX = wingAChanY - wingACapMidY;
      const caPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(caPts, caTabLX - 12, yBody, caTabLX + 12, yBody, p.tabProtrusion, p.tabChamfer);
      caPts.push(
        { x: armW / 2, y: yBody },
        { x: armW / 2, y: cornerZLo - c / 2 },
        { x: armW / 2 - notchD, y: cornerZLo - c / 2 },
        { x: armW / 2 - notchD, y: cornerZHi + c / 2 },
        { x: armW / 2, y: cornerZHi + c / 2 },
        { x: armW / 2, y: H / 2 },
        { x: -armW / 2, y: H / 2 }
      );
      subParts.push({
        subId: 'acc_adj_a_cap', codeName: 'A5 WING-A CAP', width: armW, height: H, perToolQty: 1,
        outer: polygonToPrimitives(caPts, reliefR), cutouts: [], holes: [], engrave: [],
      });

      // --- WING B (Vertical upper arm + mating concentric inner disc R=34 mm centered at 0,0) ---
      const yBJoinR = Math.sqrt(Math.max(25, rIn * rIn - armXRight * armXRight));
      const aBRight = Math.atan2(yBJoinR, armXRight);
      const aBLeft = (145 * Math.PI) / 180;
      const pBLeftX = rIn * Math.cos(aBLeft), pBLeftY = rIn * Math.sin(aBLeft);

      const wingBChanX = 0; // Exact alignment with pivot (0,0) & table hole column!
      const wingBTabYs = [88, 168];

      const wingBBaseOuter = [];
      // Left edge (armXLeft, armReach) -> (armXLeft, 38) with clean OPEN edge notches for Wing B Wall tabs!
      pushOpenNotchedLinePrims(
        wingBBaseOuter, armXLeft, armReach, armXLeft, 38,
        [...wingBTabYs].reverse().map(ty => ({ lo: armReach - ty - hTabNotch, hi: armReach - ty + hTabNotch })),
        notchD
      );
      wingBBaseOuter.push(
        { type: 'LINE', x1: armXLeft, y1: 38, x2: pBLeftX, y2: pBLeftY },
        { type: 'ARC',  cx: 0, cy: 0, r: rIn, startAngle: aBLeft, endAngle: aBRight, ccw: true },
        { type: 'LINE', x1: armXRight, y1: yBJoinR, x2: armXRight, y2: armReach }
      );
      // Top end (armXRight, armReach) -> (armXLeft, armReach) with clean OPEN edge notch for Wing B Cap tab!
      pushOpenNotchedLinePrims(
        wingBBaseOuter, armXRight, armReach, armXLeft, armReach,
        [{ lo: armXRight - wingBChanX - hCapNotch, hi: armXRight - wingBChanX + hCapNotch }],
        notchD
      );

      const wingBCutouts = [
        buildVertPillSlotPrimitives(wingBChanX, 134, slotW, 110),
      ];
      const wingBHoles = [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }]; // Concentric center pivot bolt hole!
      subParts.push({
        subId: 'acc_adj_b_base', codeName: 'A5 WING-B BASE', width: armW + rIn, height: armReach + rIn, perToolQty: 1, areaFactor: 0.65,
        outer: wingBBaseOuter, cutouts: wingBCutouts, holes: wingBHoles, engrave: [],
      });

      // Wing B Upright Wall (spans y from 38 to armReach, H=48 mm, continuous 116 mm longo slot + top end corner tab)
      const wallBLen = armReach - 38;
      const wallBMidY = (38 + armReach) / 2;
      const wbPts = [{ x: -wallBLen / 2, y: yBody }];
      for (const ty of wingBTabYs) {
        const lx = ty - wallBMidY;
        pushAccChamferedTab(wbPts, lx - 13, yBody, lx + 13, yBody, p.tabProtrusion, p.tabChamfer);
      }
      wbPts.push({ x: wallBLen / 2 - t, y: yBody });
      pushAccChamferedTab(wbPts, wallBLen / 2 - t, cornerZLo, wallBLen / 2 - t, cornerZHi, p.tabProtrusion, p.tabChamfer);
      wbPts.push(
        { x: wallBLen / 2 - t, y: H / 2 },
        { x: -wallBLen / 2, y: H / 2 }
      );
      const wallBCutouts = [buildPillSlotPrimitives(0, 5, 116, slotW)];
      subParts.push({
        subId: 'acc_adj_b_wall', codeName: 'A5 WING-B WALL', width: wallBLen, height: H, perToolQty: 1,
        outer: polygonToPrimitives(wbPts, reliefR), cutouts: wallBCutouts, holes: [], engrave: [],
      });

      // Wing B End Cap Gusset (at y = armReach - t/2, local x maps to world x in [armXLeft..armXRight])
      const wingBCapMidX = (armXLeft + armXRight) / 2;
      const cbTabLX = wingBChanX - wingBCapMidX;
      const cbPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(cbPts, cbTabLX - 12, yBody, cbTabLX + 12, yBody, p.tabProtrusion, p.tabChamfer);
      cbPts.push(
        { x: armW / 2, y: yBody },
        { x: armW / 2, y: H / 2 },
        { x: -armW / 2, y: H / 2 },
        { x: -armW / 2, y: cornerZHi + c / 2 },
        { x: -armW / 2 + notchD, y: cornerZHi + c / 2 },
        { x: -armW / 2 + notchD, y: cornerZLo - c / 2 },
        { x: -armW / 2, y: cornerZLo - c / 2 }
      );
      subParts.push({
        subId: 'acc_adj_b_cap', codeName: 'A5 WING-B CAP', width: armW, height: H, perToolQty: 1,
        outer: polygonToPrimitives(cbPts, reliefR), cutouts: [], holes: [], engrave: [],
      });

      // --- TOP CONCENTRIC CLAMPING DISC (clamps Wing A + Wing B co-planar while leaving curved longo slot 100% open!) ---
      const rDisc = Math.min(43, Math.floor(rRingMid - slotW / 2 - 1.5));
      const discOuter = [
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: 0, endAngle: Math.PI, ccw: true },
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
      ];
      subParts.push({
        subId: 'acc_adj_disc', codeName: 'A5 LOCK DISC', width: rDisc * 2, height: rDisc * 2, perToolQty: 1, areaFactor: 0.785,
        outer: discOuter, cutouts: [], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: [],
      });

      // Shift whole 3D assembly slightly (+55, -55) so it centers nicely inside its tabletop spot;
      // anchorHole = [sx, sy] snaps pivot (0,0) + BOTH arm slots DEAD-CENTER onto table holes!
      const sx = 55, sy = -55;
      anchorHole = [sx, sy];
      assembly3D.push({ subId: 'acc_adj_a_base', orient: 'flat',   pos: [sx, sy, t / 2],                                explode: [-16, -16, 8] });
      assembly3D.push({ subId: 'acc_adj_a_wall', orient: 'wallXZ', pos: [sx + wallAMidX, sy + armYTop - t / 2, H / 2],  explode: [-24,  10, 32] });
      assembly3D.push({ subId: 'acc_adj_a_cap',  orient: 'wallYZ', pos: [sx - armReach + t / 2, sy + wingACapMidY, H / 2], explode: [-42, -10, 32] });
      assembly3D.push({ subId: 'acc_adj_b_base', orient: 'flat',   pos: [sx, sy, t / 2],                                explode: [ 16,  16, 14] });
      assembly3D.push({ subId: 'acc_adj_b_wall', orient: 'wallYZ', pos: [sx + armXLeft + t / 2, sy + wallBMidY, H / 2], explode: [-10,  24, 38] });
      assembly3D.push({ subId: 'acc_adj_b_cap',  orient: 'wallXZ', pos: [sx + wingBCapMidX, sy + armReach - t / 2, H / 2], explode: [ 10,  42, 38] });
      assembly3D.push({ subId: 'acc_adj_disc',   orient: 'flat',   pos: [sx, sy, t * 1.52],                             explode: [  0,   0, 62] });
    } else if (toolId === 'fb_step_stop') {
      // ======================================================================
      // A6: SLOTTED FENCE STOP 200 mm
      //   - t >= 10 mm: 1-part heavy flat slotted stop (200×stripW×t)
      //   - t <  10 mm: 2-part 3D L-Stop (Base with clean OPEN edge notches + 45 mm upright wall!)
      // ======================================================================
      const auto3D = p.auto3D;
      const wallH = p.wall3DH;
      const L = 200;
      const W = auto3D ? Math.max(stripW + t + 8, 62) : stripW;
      const featY = auto3D ? (-t / 2 - 4) : 0;
      const holeStep = pitch <= 100 ? pitch : 50;
      const h1x = -L / 2 + 26;
      const baseHoles = [{ x: h1x, y: featY, d: holeDia, kind: 'fixture' }];
      if (h1x + holeStep <= -10) {
        baseHoles.push({ x: h1x + holeStep, y: featY, d: holeDia, kind: 'fixture' });
      }
      const baseCutouts = [buildPillSlotPrimitives(36, featY, Math.min(86, L * 0.43), slotW)];
      anchorHole = [h1x, featY];

      if (auto3D) {
        const tabW = 28;
        const hNotch = (tabW + c) / 2;
        const notchD = t + c * 0.5;
        const tabXs = [-54, 54];
        // Build Base outer contour with clean OPEN perimeter edge notches along top (+Y) edge!
        const fbPts = [
          { x: -L / 2, y: -W / 2 },
          { x:  L / 2, y: -W / 2 },
        ];
        appendOpenNotchedEdgePts(
          fbPts, L / 2, W / 2, -L / 2, W / 2,
          [...tabXs].reverse().map(tx => ({ lo: L / 2 - tx - hNotch, hi: L / 2 - tx + hNotch })),
          notchD
        );
        const yBody = -wallH / 2 + t;
        const wPts = [{ x: -L / 2, y: yBody }];
        for (const tx of tabXs) {
          pushAccChamferedTab(wPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        wPts.push({ x: L / 2, y: yBody }, { x: L / 2, y: wallH / 2 }, { x: -L / 2, y: wallH / 2 });

        subParts.push({
          subId: 'acc_fence_200', codeName: 'A6 FENCE BASE', width: L, height: W, perToolQty: 1,
          outer: polygonToPrimitives(fbPts, reliefR), cutouts: baseCutouts, holes: baseHoles, engrave: [],
        });
        subParts.push({
          subId: 'acc_fence_wall', codeName: 'A6 FENCE WALL', width: L, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(wPts, reliefR), cutouts: [], holes: [], engrave: [],
        });
        assembly3D.push({ subId: 'acc_fence_200',  orient: 'flat',   pos: [0, 0, t / 2],              explode: [0, 0, 10] });
        assembly3D.push({ subId: 'acc_fence_wall', orient: 'wallXZ', pos: [0, W / 2 - t / 2, wallH / 2], explode: [0, 22, 34] });
      } else {
        subParts.push({
          subId: 'acc_fence_200', codeName: 'A6 FENCE 200', width: L, height: W, perToolQty: 1,
          outer: polygonToPrimitives(rectPoly(L, W), 0), cutouts: baseCutouts, holes: baseHoles, engrave: [],
        });
        assembly3D.push({ subId: 'acc_fence_200', orient: 'flat', pos: [0, 0, t / 2], explode: [0, 0, 16] });
      }
    } else if (toolId === 'bp_flat_lsq' || toolId === 'bp_flat_lsq_small') {
      // ======================================================================
      // A7: 90° L-SQUARE 300×200 (OUTER + INNER 90° CORNER SUPPORT!)
      // A8: COMPACT 90° L-SQUARE 180×180 (OUTER + INNER 90° CORNER SUPPORT!)
      //   - t >= 10 mm: 1-part heavy flat L-square (L×H×t)
      //   - t <  10 mm: 5-part 3D L-Channel Square (L-Base with clean OPEN edge
      //                 notches + 2 OUTER 45 mm walls + 2 INNER 45 mm walls!)
      // ======================================================================
      const isSmall = toolId === 'bp_flat_lsq_small';
      const idPref = isSmall ? 'acc_flsq180' : 'acc_flsq';
      const codePref = isSmall ? 'A8' : 'A7';
      const auto3D = p.auto3D;
      const wallH = p.wall3DH;
      const L = isSmall ? 180 : 300;
      const H = isSmall ? 180 : 200;
      const legW = auto3D ? Math.max(stripW + 2 * t + 14, 78) : stripW;
      const xIn = -L / 2 + legW;
      const yIn = -H / 2 + legW;
      const lPtsFlat = [
        { x: -L / 2, y: -H / 2 }, { x: L / 2, y: -H / 2 }, { x: L / 2, y: yIn },
        { x: xIn, y: yIn }, { x: xIn, y: H / 2 }, { x: -L / 2, y: H / 2 },
      ];
      // Holes & longo slot sit dead-center inside the dual-wall channel on exact table `pitch` spacing!
      const cx0 = -L / 2 + legW / 2;
      const cy0 = -H / 2 + legW / 2;
      const lStep = pitch <= 100 ? pitch : 50;
      const lHoles = [{ x: cx0, y: cy0, d: holeDia, kind: 'fixture' }];
      if (cy0 + lStep <= H / 2 - 20) lHoles.push({ x: cx0, y: cy0 + lStep, d: holeDia, kind: 'fixture' });
      if (lStep <= 60 && cy0 + 2 * lStep <= H / 2 - 20) lHoles.push({ x: cx0, y: cy0 + 2 * lStep, d: holeDia, kind: 'fixture' });
      const lCutouts = [];
      if (isSmall) {
        // Compact 180×180: horizontal longo slot spans BOTH +50 mm (Sys 16) and +100 mm (Sys 22/28) holes!
        const slotCenter = Math.min(L / 2 - 44, cx0 + 76);
        lCutouts.push(buildPillSlotPrimitives(slotCenter, cy0, 68, slotW));
      } else {
        if (cx0 + lStep <= L / 2 - 110) lHoles.push({ x: cx0 + lStep, y: cy0, d: holeDia, kind: 'fixture' });
        lCutouts.push(buildPillSlotPrimitives(L / 2 - 65, cy0, 84, slotW));
      }
      anchorHole = [cx0, cy0];

      if (auto3D) {
        const tabW = isSmall ? 22 : 26;
        const hNotch = (tabW + c) / 2;
        const notchD = t + c * 0.5;
        const yBody = -wallH / 2 + t;
        const cornerZLo = yBody + 8, cornerZHi = Math.min(wallH / 2 - 6, yBody + 26);

        const outerLongTabXs = isSmall ? [-42, 42] : [-80, 10, 100];
        const outerShortTabYs = isSmall ? [-42, 42] : [-20, 60];
        const innerLongLen = L / 2 - (xIn - t);
        const innerLongMidX = ((xIn - t) + L / 2) / 2;
        const innerLongTabXs = isSmall
          ? [xIn + Math.max(24, (L / 2 - xIn) * 0.28), L / 2 - Math.max(24, (L / 2 - xIn) * 0.26)]
          : [xIn + 46, L / 2 - 44];
        const innerShortLen = H / 2 - (yIn - t);
        const innerShortMidY = ((yIn - t) + H / 2) / 2;
        const innerShortTabYs = [
          yIn + Math.max(22, (H / 2 - yIn) * 0.28),
          H / 2 - Math.max(22, (H / 2 - yIn) * 0.26),
        ];

        // Build L-Base CCW contour with clean OPEN perimeter edge notches on ALL 4 wall edges!
        const lPts = [];
        appendOpenNotchedEdgePts(
          lPts, -L / 2, -H / 2, L / 2, -H / 2,
          outerLongTabXs.map(tx => ({ lo: tx + L / 2 - hNotch, hi: tx + L / 2 + hNotch })),
          notchD
        );
        appendOpenNotchedEdgePts(
          lPts, L / 2, yIn, xIn, yIn,
          [...innerLongTabXs].reverse().map(tx => ({ lo: L / 2 - tx - hNotch, hi: L / 2 - tx + hNotch })),
          notchD
        );
        appendOpenNotchedEdgePts(
          lPts, xIn, yIn, xIn, H / 2,
          innerShortTabYs.map(ty => ({ lo: ty - yIn - hNotch, hi: ty - yIn + hNotch })),
          notchD
        );
        appendOpenNotchedEdgePts(
          lPts, -L / 2, H / 2, -L / 2, -H / 2,
          [...outerShortTabYs].reverse().map(ty => ({ lo: H / 2 - ty - hNotch, hi: H / 2 - ty + hNotch })),
          notchD
        );

        // OUTER LONG WALL
        const lwPts = [{ x: -L / 2 + t, y: yBody }];
        for (const tx of outerLongTabXs) {
          pushAccChamferedTab(lwPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        lwPts.push({ x: L / 2, y: yBody }, { x: L / 2, y: wallH / 2 }, { x: -L / 2 + t, y: wallH / 2 });
        pushAccChamferedTab(lwPts, -L / 2 + t, cornerZHi, -L / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);

        // OUTER SHORT WALL
        const swPts = [{ x: -H / 2, y: yBody }];
        for (const ty of outerShortTabYs) {
          pushAccChamferedTab(swPts, ty - tabW / 2, yBody, ty + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        swPts.push(
          { x: H / 2, y: yBody }, { x: H / 2, y: wallH / 2 }, { x: -H / 2, y: wallH / 2 },
          { x: -H / 2, y: cornerZHi + c / 2 },
          { x: -H / 2 + notchD, y: cornerZHi + c / 2 },
          { x: -H / 2 + notchD, y: cornerZLo - c / 2 },
          { x: -H / 2, y: cornerZLo - c / 2 }
        );

        // INNER LONG WALL
        const ilwPts = [{ x: -innerLongLen / 2 + t, y: yBody }];
        for (const tx of innerLongTabXs) {
          const lx = tx - innerLongMidX;
          pushAccChamferedTab(ilwPts, lx - tabW / 2, yBody, lx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        ilwPts.push(
          { x: innerLongLen / 2, y: yBody },
          { x: innerLongLen / 2, y: wallH / 2 },
          { x: -innerLongLen / 2 + t, y: wallH / 2 }
        );
        pushAccChamferedTab(ilwPts, -innerLongLen / 2 + t, cornerZHi, -innerLongLen / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);

        // INNER SHORT WALL
        const iswPts = [{ x: -innerShortLen / 2, y: yBody }];
        for (const ty of innerShortTabYs) {
          const lx = ty - innerShortMidY;
          pushAccChamferedTab(iswPts, lx - tabW / 2, yBody, lx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        iswPts.push(
          { x: innerShortLen / 2, y: yBody },
          { x: innerShortLen / 2, y: wallH / 2 },
          { x: -innerShortLen / 2, y: wallH / 2 },
          { x: -innerShortLen / 2, y: cornerZHi + c / 2 },
          { x: -innerShortLen / 2 + notchD, y: cornerZHi + c / 2 },
          { x: -innerShortLen / 2 + notchD, y: cornerZLo - c / 2 },
          { x: -innerShortLen / 2, y: cornerZLo - c / 2 }
        );

        subParts.push({
          subId: `${idPref}_300`, codeName: `${codePref} L-SQ BASE`, width: L, height: H, perToolQty: 1, areaFactor: isSmall ? 0.66 : 0.54,
          outer: polygonToPrimitives(lPts, reliefR), cutouts: lCutouts, holes: lHoles, engrave: [],
        });
        subParts.push({
          subId: `${idPref}_wall_l`, codeName: `${codePref} OUT WALL L`, width: L, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(lwPts, reliefR), cutouts: [], holes: [], engrave: [],
        });
        subParts.push({
          subId: `${idPref}_wall_s`, codeName: `${codePref} OUT WALL S`, width: H, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(swPts, reliefR), cutouts: [], holes: [], engrave: [],
        });
        subParts.push({
          subId: `${idPref}_in_l`, codeName: `${codePref} IN WALL L`, width: Math.round(innerLongLen), height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(ilwPts, reliefR), cutouts: [], holes: [], engrave: [],
        });
        subParts.push({
          subId: `${idPref}_in_s`, codeName: `${codePref} IN WALL S`, width: Math.round(innerShortLen), height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(iswPts, reliefR), cutouts: [], holes: [], engrave: [],
        });

        assembly3D.push({ subId: `${idPref}_300`,    orient: 'flat',   pos: [0, 0, t / 2],                      explode: [  0,   0, 10] });
        assembly3D.push({ subId: `${idPref}_wall_l`, orient: 'wallXZ', pos: [0, -H / 2 + t / 2, wallH / 2],     explode: [  0, -26, 34] });
        assembly3D.push({ subId: `${idPref}_wall_s`, orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wallH / 2],     explode: [-26,   0, 34] });
        assembly3D.push({ subId: `${idPref}_in_l`,   orient: 'wallXZ', pos: [innerLongMidX, yIn - t / 2, wallH / 2], explode: [ 14,  24, 38] });
        assembly3D.push({ subId: `${idPref}_in_s`,   orient: 'wallYZ', pos: [xIn - t / 2, innerShortMidY, wallH / 2], explode: [ 24,  14, 38] });
      } else {
        subParts.push({
          subId: `${idPref}_300`, codeName: `${codePref} L-SQ ${L}`, width: L, height: H, perToolQty: 1, areaFactor: isSmall ? 0.56 : 0.48,
          outer: polygonToPrimitives(lPtsFlat, reliefR), cutouts: lCutouts, holes: lHoles, engrave: [],
        });
        assembly3D.push({ subId: `${idPref}_300`, orient: 'flat', pos: [0, 0, t / 2], explode: [0, 0, 14] });
      }
    }

    // Compute exact per-tool steel weight, cut length, holes
    let unitWeightKg = 0;
    let unitCutLengthMm = 0;
    let unitHolesCount = 0;
    let totalSubParts = 0;

    for (const sp of subParts) {
      const grossArea = sp.width * sp.height * (sp.areaFactor || 1);
      let holeArea = 0, holePerim = 0;
      for (const h of sp.holes) {
        const r = h.d / 2;
        holeArea += Math.PI * r * r;
        holePerim += Math.PI * h.d;
      }
      let cutoutPerim = 0, cutoutArea = 0;
      for (const co of sp.cutouts) {
        cutoutPerim += helpers.primitivesLength(co);
        if (typeof co.areaMm2 === 'number' && co.areaMm2 > 0) {
          cutoutArea += co.areaMm2;
          continue;
        }
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const pr of co) {
          if (pr.type === 'LINE') {
            minX = Math.min(minX, pr.x1, pr.x2); maxX = Math.max(maxX, pr.x1, pr.x2);
            minY = Math.min(minY, pr.y1, pr.y2); maxY = Math.max(maxY, pr.y1, pr.y2);
          } else if (pr.type === 'ARC') {
            minX = Math.min(minX, pr.cx - pr.r); maxX = Math.max(maxX, pr.cx + pr.r);
            minY = Math.min(minY, pr.cy - pr.r); maxY = Math.max(maxY, pr.cy + pr.r);
          }
        }
        if (isFinite(minX)) cutoutArea += (maxX - minX) * (maxY - minY) * 0.65;
      }
      const outerPerim = helpers.primitivesLength(sp.outer);
      const netArea = Math.max(grossArea * 0.22, grossArea - holeArea - cutoutArea);
      const spWeightKg = netArea * t * STEEL_DENSITY_KG_PER_MM3;
      const spCutMm = outerPerim + cutoutPerim + holePerim;

      sp.netAreaMm2 = netArea;
      sp.unitWeightKg = spWeightKg;
      sp.unitCutLengthMm = spCutMm;
      sp.unitEngraveMm = 0;

      unitWeightKg += spWeightKg * sp.perToolQty;
      unitCutLengthMm += spCutMm * sp.perToolQty;
      unitHolesCount += sp.holes.length * sp.perToolQty;
      totalSubParts += sp.perToolQty;
    }

    return {
      toolId,
      params: p,
      subParts,
      assembly3D,
      anchorHole,
      unitWeightKg,
      unitCutLengthMm,
      unitHolesCount,
      totalSubParts,
    };
  }

  function generateAccessories(cfg, helpers) {
    const qtyMap = cfg.accessories || {};
    const params = getAccessoryParams(cfg);
    const catalogDetails = [];
    const activeParts = [];
    const active3DTools = [];

    let totalToolCount = 0;
    let totalLaserParts = 0;
    let totalWeightKg = 0;
    let totalCutLengthMm = 0;
    let totalHolesCount = 0;

    for (const meta of CATALOG) {
      const qty = Math.max(0, Math.min(50, parseInt(qtyMap[meta.id], 10) || 0));
      const tpl = buildToolTemplate(meta.id, cfg, helpers);

      const effKind = (meta.kind === 'flat' && params.auto3D) ? '3d' : meta.kind;
      const effFuncHr = typeof meta.funcHr === 'function' ? meta.funcHr(params) : meta.funcHr;
      const effFuncEn = typeof meta.funcEn === 'function' ? meta.funcEn(params) : meta.funcEn;

      catalogDetails.push({
        id: meta.id,
        code: meta.code,
        kind: effKind,
        nameHr: meta.nameHr,
        nameEn: meta.nameEn,
        funcHr: effFuncHr,
        funcEn: effFuncEn,
        dimsText: meta.dimsLabel(params),
        subPartsPerTool: tpl.totalSubParts,
        qty,
        unitWeightKg: tpl.unitWeightKg,
        totalWeightKg: tpl.unitWeightKg * qty,
        unitCutLengthMm: tpl.unitCutLengthMm,
        totalCutLengthMm: tpl.unitCutLengthMm * qty,
        unitHolesCount: tpl.unitHolesCount,
        totalHolesCount: tpl.unitHolesCount * qty,
        subParts: tpl.subParts,
      });

      if (qty > 0) {
        totalToolCount += qty;
        totalWeightKg += tpl.unitWeightKg * qty;
        totalCutLengthMm += tpl.unitCutLengthMm * qty;
        totalHolesCount += tpl.unitHolesCount * qty;

        for (const sp of tpl.subParts) {
          const spQty = sp.perToolQty * qty;
          totalLaserParts += spQty;
          activeParts.push({
            id: sp.subId,
            codeName: sp.codeName,
            isAccessory: true,
            accessoryId: meta.id,
            accessoryNameHr: meta.nameHr,
            accessoryNameEn: meta.nameEn,
            width: sp.width,
            height: sp.height,
            qty: spQty,
            outer: sp.outer,
            cutouts: sp.cutouts,
            holes: sp.holes,
            engrave: sp.engrave ? [...sp.engrave] : [],
            netAreaMm2: sp.netAreaMm2,
            unitWeightKg: sp.unitWeightKg,
            totalWeightKg: sp.unitWeightKg * spQty,
            unitCutLengthMm: sp.unitCutLengthMm,
            unitEngraveMm: 0,
          });
        }

        // Display up to 1–2 assembled 3D showcase copies of each tool cleanly on tabletop!
        const showCount = Math.min(qty, meta.id === 'bp_vblock_100' ? 2 : 1);
        for (let k = 0; k < showCount; k++) {
          active3DTools.push({
            toolId: meta.id,
            code: meta.code,
            nameHr: meta.nameHr,
            nameEn: meta.nameEn,
            kind: effKind,
            copyIdx: k,
            orderedQty: qty,
            subParts: tpl.subParts,
            assembly3D: tpl.assembly3D,
            anchorHole: tpl.anchorHole || [0, 0],
          });
        }
      }
    }

    return {
      activePackage: detectActivePackage(qtyMap),
      params,
      catalogDetails,
      activeParts,
      active3DTools,
      totalToolCount,
      totalLaserParts,
      totalWeightKg,
      totalCutLengthMm,
      totalHolesCount,
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Accessories = {
    CATALOG,
    PACKAGES,
    getDefaultQuantities,
    detectActivePackage,
    getAccessoryParams,
    generateAccessories,
  };
})(window);
