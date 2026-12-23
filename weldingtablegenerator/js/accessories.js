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
      nameHr: 'Magic Podesivi Kutomjer 0°–90°',
      nameEn: 'Magic Adjustable Angle 0°–90°',
      funcHr: (d) => d.auto3D
        ? '4-dijelni 3D zakretni kutomjer s 45 mm okomitim zidovima (t < 10 mm) i gravurom 15°–75° za bilo koji kut'
        : 'Zakretni 2-dijelni kutomjer s lučnim prorezom i graviranim kutevima 15°–75° za bilo koji kut',
      funcEn: (d) => d.auto3D
        ? '4-part 3D pivoting protractor with 45 mm tall reference walls (t < 10 mm) & 15°–75° ticks'
        : 'Pivoting 2-part protractor with curved arc-slot & engraved 15°–75° ticks for ANY angle',
      subPartsCount: 2,
      dimsLabel: (d) => d.auto3D ? `220 × 220 × 45 mm (3D, 4 dij.)` : `220 × 220 × ${d.t} mm (2 dij.)`,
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
      nameHr: 'L-Kutnik 300×200',
      nameEn: '90° L-Square 300×200',
      funcHr: (d) => d.auto3D
        ? '3-dijelni 3D L-kutnik s 45 mm okomitim zidovima na oba kraka (t < 10 mm) da cijev ne prelazi preko njega'
        : 'Plošni masivni 90° L-kutnik s rupama i kliznim prorezom za ravne okvire, vrata i ograde',
      funcEn: (d) => d.auto3D
        ? '3-part 3D 90° L-square with 45 mm tall interlocked walls on both legs (t < 10 mm)'
        : 'Flat heavy 90° L-square with fixture holes & adjustment slot for squaring frames',
      subPartsCount: 1,
      dimsLabel: (d) => d.auto3D ? `300 × 200 × 45 mm (3D)` : `300 × 200 × ${d.t} mm`,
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
    const fPts = [];
    if (apexCut > 0) {
      // Mutant open-apex notch right at bottom-left (-L/2, -H/2) so welder accesses all 4 sides of joint!
      fPts.push(
        { x: -L / 2 + apexCut, y: -H / 2 },
        { x:  L / 2,           y: -H / 2 },
        { x:  L / 2,           y: -H / 2 + 22 },
        { x: -L / 2 + 22,      y:  H / 2 },
        { x: -L / 2,           y:  H / 2 },
        { x: -L / 2,           y: -H / 2 + apexCut },
        { x: -L / 2 + apexCut, y: -H / 2 + apexCut }
      );
    } else {
      fPts.push(
        { x: -L / 2,      y: -H / 2 },
        { x:  L / 2,      y: -H / 2 },
        { x:  L / 2,      y: -H / 2 + 22 },
        { x: -L / 2 + 22, y:  H / 2 },
        { x: -L / 2,      y:  H / 2 }
      );
    }

    const flangeCutouts = [];
    // Bottom through-slots at y = -H/2 + t/2
    for (const bx of botTabXs) {
      flangeCutouts.push(buildRectSlotPrimitives(bx, -H / 2 + t / 2, tabLen + c, t + c, reliefR));
    }
    // Vertical through-slots at x = -L/2 + t/2
    for (const wz of wallTabZs) {
      flangeCutouts.push(buildRectSlotPrimitives(-L / 2 + t / 2, wz - H / 2, t + c, tabLen + c, reliefR));
    }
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
    if (bLen >= 140) {
      const sLen = Math.min(72, bLen * 0.34);
      if (innerW >= slotW * 2 + 18) {
        // Two parallel rows of slots (like BP 300×300×100!)
        const rowOff = Math.min(25, innerW * 0.27);
        baseCutouts.push(
          buildPillSlotPrimitives(-bLen * 0.16, -rowOff, sLen, slotW),
          buildPillSlotPrimitives(-bLen * 0.16,  rowOff, sLen, slotW),
          buildPillSlotPrimitives( bLen * 0.24, -rowOff, sLen, slotW),
          buildPillSlotPrimitives( bLen * 0.24,  rowOff, sLen, slotW)
        );
      } else {
        baseCutouts.push(buildPillSlotPrimitives(bLen * 0.12, 0, sLen, slotW));
        baseHoles.push({ x: -bLen * 0.26, y: 0, d: holeDia, kind: 'fixture' });
      }
    } else {
      baseCutouts.push(buildPillSlotPrimitives(0, 0, Math.min(62, bLen * 0.5), slotW));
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

    return { subParts, assembly3D };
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
      subParts = res.subParts; assembly3D = res.assembly3D;
    } else if (toolId === 'bp_sq3d_300') {
      const res = buildBPBoxSquare({ idPref: 'acc_bpsq300', prefix: 'A3 BP-SQ300', L: 300, H: 300, W: 100, tabCount: 3, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D;
    } else if (toolId === 'fb_mutant_250') {
      const res = buildBPBoxSquare({ idPref: 'acc_mutant250', prefix: 'A4 MUTANT', L: 250, H: 250, W: sqLargeW, tabCount: 2, openApex: true }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D;
    } else if (toolId === 'fb_magic_angle') {
      // ======================================================================
      // A5: FIREBALL MAGIC PIVOTING PROTRACTOR 0°–90°
      //   - t >= 10 mm: 2-part heavy flat protractor + pivoting arm
      //   - t <  10 mm: 4-part 3D assembly with 45 mm tall interlocked vertical
      //                 reference walls on BOTH the 0° base & pivoting arm!
      // ======================================================================
      const auto3D = p.auto3D;
      const wallH = p.wall3DH;
      const S = 220;
      const pivX = -S / 2 + 34;
      const pivY = -S / 2 + 34 + (auto3D ? t + 4 : 0);
      const arcR = auto3D ? 118 : 128;
      const qR = auto3D ? 166 : 178;
      const baseOuter = [
        { type: 'LINE', x1: -S / 2, y1: -S / 2, x2: pivX + qR, y2: -S / 2 },
        { type: 'LINE', x1: pivX + qR, y1: -S / 2, x2: pivX + qR, y2: pivY },
        { type: 'ARC',  cx: pivX, cy: pivY, r: qR, startAngle: 0, endAngle: Math.PI / 2, ccw: true },
        { type: 'LINE', x1: pivX, y1: pivY + qR, x2: -S / 2, y2: pivY + qR },
        { type: 'LINE', x1: -S / 2, y1: pivY + qR, x2: -S / 2, y2: -S / 2 },
      ];
      const baseCutouts = [
        buildArcSlotPrimitives(pivX, pivY, arcR, slotW / 2, (10 * Math.PI) / 180, (80 * Math.PI) / 180),
      ];
      const baseHoles = [
        { x: pivX, y: pivY, d: holeDia, kind: 'fixture' },
        { x: pivX + 50, y: pivY, d: holeDia, kind: 'fixture' },
        { x: pivX, y: pivY + 50, d: holeDia, kind: 'fixture' },
      ];
      const eng = [];
      for (const deg of [15, 30, 45, 60, 75]) {
        const rad = (deg * Math.PI) / 180;
        const r1 = arcR + slotW / 2 + 5;
        const r2 = r1 + (deg === 45 ? 18 : 11);
        eng.push({
          x1: pivX + r1 * Math.cos(rad), y1: pivY + r1 * Math.sin(rad),
          x2: pivX + r2 * Math.cos(rad), y2: pivY + r2 * Math.sin(rad),
        });
      }

      const armL = 240;
      const armW = auto3D ? Math.max(stripW + t + 8, 62) : stripW;
      const armPivotLocalX = -armL / 2 + 28;
      const armHoleY = auto3D ? (-t / 2 - 4) : 0;
      const armCutouts = [buildPillSlotPrimitives(34, armHoleY, Math.min(115, armL * 0.48), slotW)];
      const armHoles = [{ x: armPivotLocalX, y: armHoleY, d: holeDia, kind: 'fixture' }];

      if (auto3D) {
        // Add through-slots along bottom 0° edge of Base for 45 mm fixed vertical reference wall
        const bwTabW = 26;
        const bwLeft = -S / 2;
        const bwRight = pivX + qR;
        const bwLen = bwRight - bwLeft;
        const bwMidX = (bwLeft + bwRight) / 2;
        const bwSlotXs = [bwMidX - 52, bwMidX + 52];
        for (const sx of bwSlotXs) {
          baseCutouts.push(buildRectSlotPrimitives(sx, -S / 2 + t / 2, bwTabW + c, t + c, reliefR));
        }

        // Fixed 0° Vertical Fence Wall (locks into Base bottom edge!)
        const yBody = -wallH / 2 + t;
        const bwPts = [{ x: -bwLen / 2, y: yBody }];
        for (const sx of bwSlotXs) {
          const lx = sx - bwMidX;
          pushAccChamferedTab(bwPts, lx - bwTabW / 2, yBody, lx + bwTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        bwPts.push({ x: bwLen / 2, y: yBody }, { x: bwLen / 2, y: wallH / 2 }, { x: -bwLen / 2, y: wallH / 2 });
        subParts.push({
          subId: 'acc_magic_base_wall', codeName: 'A5 MAGIC BASE WALL', width: bwLen, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(bwPts, reliefR), cutouts: [], holes: [], engrave: [],
        });

        // Add through-slots along outer (+Y) edge of Pivoting Arm for 45 mm tall pivoting wall
        const awTabXs = [-52, 52];
        for (const sx of awTabXs) {
          armCutouts.push(buildRectSlotPrimitives(sx, armW / 2 - t / 2, bwTabW + c, t + c, reliefR));
        }
        const awPts = [{ x: -armL / 2, y: yBody }];
        for (const sx of awTabXs) {
          pushAccChamferedTab(awPts, sx - bwTabW / 2, yBody, sx + bwTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        awPts.push({ x: armL / 2, y: yBody }, { x: armL / 2, y: wallH / 2 }, { x: -armL / 2, y: wallH / 2 });
        subParts.push({
          subId: 'acc_magic_arm_wall', codeName: 'A5 MAGIC ARM WALL', width: armL, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(awPts, reliefR), cutouts: [], holes: [], engrave: [],
        });

        const armCenterX = pivX - armPivotLocalX;
        const armCenterY = pivY - armHoleY;
        assembly3D.push({ subId: 'acc_magic_base',      orient: 'flat',   pos: [0, 0, t / 2],                                explode: [0, 0, 8] });
        assembly3D.push({ subId: 'acc_magic_base_wall', orient: 'wallXZ', pos: [bwMidX, -S / 2 + t / 2, wallH / 2],          explode: [0, -24, 24] });
        assembly3D.push({ subId: 'acc_magic_arm',       orient: 'flat',   pos: [armCenterX, armCenterY, t * 1.55],           explode: [0, 0, 42] });
        assembly3D.push({ subId: 'acc_magic_arm_wall',  orient: 'wallXZ', pos: [armCenterX, armCenterY + armW / 2 - t / 2, t * 1.05 + wallH / 2], explode: [0, 24, 62] });
      } else {
        assembly3D.push({ subId: 'acc_magic_base', orient: 'flat', pos: [0, 0, t / 2], explode: [0, 0, 8] });
        assembly3D.push({ subId: 'acc_magic_arm',  orient: 'flat', pos: [pivX - armPivotLocalX, pivY, t * 1.55], explode: [0, 0, 42] });
      }

      subParts.unshift(
        {
          subId: 'acc_magic_base', codeName: 'A5 MAGIC ARC', width: S, height: S, perToolQty: 1, areaFactor: 0.78,
          outer: baseOuter, cutouts: baseCutouts, holes: baseHoles, engrave: eng,
        },
        {
          subId: 'acc_magic_arm', codeName: 'A5 MAGIC ARM', width: armL, height: armW, perToolQty: 1,
          outer: polygonToPrimitives(rectPoly(armL, armW), 0), cutouts: armCutouts, holes: armHoles, engrave: [],
        }
      );
    } else if (toolId === 'fb_step_stop') {
      // ======================================================================
      // A6: SLOTTED FENCE STOP 200 mm
      //   - t >= 10 mm: 1-part heavy flat slotted stop (200×stripW×t)
      //   - t <  10 mm: 2-part 3D L-Stop (Base + 45 mm tall interlocked vertical wall!)
      // ======================================================================
      const auto3D = p.auto3D;
      const wallH = p.wall3DH;
      const L = 200;
      const W = auto3D ? Math.max(stripW + t + 8, 62) : stripW;
      const featY = auto3D ? (-t / 2 - 4) : 0;
      const baseCutouts = [buildPillSlotPrimitives(32, featY, Math.min(92, L * 0.45), slotW)];
      const baseHoles = [
        { x: -L / 2 + 26, y: featY, d: holeDia, kind: 'fixture' },
        { x: -L / 2 + 26 + Math.min(pitch, 50), y: featY, d: holeDia, kind: 'fixture' },
      ];

      if (auto3D) {
        const tabW = 28;
        const tabXs = [-54, 54];
        for (const tx of tabXs) {
          baseCutouts.push(buildRectSlotPrimitives(tx, W / 2 - t / 2, tabW + c, t + c, reliefR));
        }
        const yBody = -wallH / 2 + t;
        const wPts = [{ x: -L / 2, y: yBody }];
        for (const tx of tabXs) {
          pushAccChamferedTab(wPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        wPts.push({ x: L / 2, y: yBody }, { x: L / 2, y: wallH / 2 }, { x: -L / 2, y: wallH / 2 });

        subParts.push({
          subId: 'acc_fence_200', codeName: 'A6 FENCE BASE', width: L, height: W, perToolQty: 1,
          outer: polygonToPrimitives(rectPoly(L, W), 0), cutouts: baseCutouts, holes: baseHoles, engrave: [],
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
    } else if (toolId === 'bp_flat_lsq') {
      // ======================================================================
      // A7: 90° L-SQUARE 300×200
      //   - t >= 10 mm: 1-part heavy flat L-square (300×200×t)
      //   - t <  10 mm: 3-part 3D L-Square (L-Base + 2 interlocked 45 mm upright walls!)
      // ======================================================================
      const auto3D = p.auto3D;
      const wallH = p.wall3DH;
      const L = 300, H = 200;
      const legW = auto3D ? Math.max(stripW + t + 8, 62) : stripW;
      const lPts = [
        { x: -L / 2, y: -H / 2 }, { x: L / 2, y: -H / 2 }, { x: L / 2, y: -H / 2 + legW },
        { x: -L / 2 + legW, y: -H / 2 + legW }, { x: -L / 2 + legW, y: H / 2 }, { x: -L / 2, y: H / 2 },
      ];
      const cx0 = -L / 2 + (auto3D ? (t + (legW - t) / 2) : (legW / 2));
      const cy0 = -H / 2 + (auto3D ? (t + (legW - t) / 2) : (legW / 2));
      const lHoles = [
        { x: cx0, y: cy0, d: holeDia, kind: 'fixture' },
        { x: cx0, y: Math.min(H / 2 - 25, cy0 + Math.min(pitch, 100)), d: holeDia, kind: 'fixture' },
        { x: cx0 + Math.min(pitch, 100), y: cy0, d: holeDia, kind: 'fixture' },
      ];
      const lCutouts = [buildPillSlotPrimitives(L / 2 - 65, cy0, 86, slotW)];

      if (auto3D) {
        const tabW = 26;
        const longTabXs = [-80, 10, 100];
        const shortTabYs = [-20, 60];
        for (const tx of longTabXs) {
          lCutouts.push(buildRectSlotPrimitives(tx, -H / 2 + t / 2, tabW + c, t + c, reliefR));
        }
        for (const ty of shortTabYs) {
          lCutouts.push(buildRectSlotPrimitives(-L / 2 + t / 2, ty, t + c, tabW + c, reliefR));
        }

        const yBody = -wallH / 2 + t;
        const cornerZLo = yBody + 8, cornerZHi = Math.min(wallH / 2 - 6, yBody + 26);

        // Long Upright Wall (along bottom outer 300 mm edge; left end recessed by t with 1 corner finger tab)
        const lwPts = [{ x: -L / 2 + t, y: yBody }];
        for (const tx of longTabXs) {
          pushAccChamferedTab(lwPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        lwPts.push(
          { x: L / 2, y: yBody },
          { x: L / 2, y: wallH / 2 },
          { x: -L / 2 + t, y: wallH / 2 }
        );
        pushAccChamferedTab(lwPts, -L / 2 + t, cornerZHi, -L / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);

        // Short Upright Wall (along left outer 200 mm edge; left end x=-H/2 has matching corner notch!)
        const swPts = [{ x: -H / 2, y: yBody }];
        for (const ty of shortTabYs) {
          pushAccChamferedTab(swPts, ty - tabW / 2, yBody, ty + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
        }
        swPts.push(
          { x: H / 2, y: yBody },
          { x: H / 2, y: wallH / 2 },
          { x: -H / 2, y: wallH / 2 },
          { x: -H / 2, y: cornerZHi + c / 2 },
          { x: -H / 2 + t + c * 0.5, y: cornerZHi + c / 2 },
          { x: -H / 2 + t + c * 0.5, y: cornerZLo - c / 2 },
          { x: -H / 2, y: cornerZLo - c / 2 }
        );

        subParts.push({
          subId: 'acc_flsq_300', codeName: 'A7 L-SQ BASE', width: L, height: H, perToolQty: 1, areaFactor: 0.48,
          outer: polygonToPrimitives(lPts, reliefR), cutouts: lCutouts, holes: lHoles, engrave: [],
        });
        subParts.push({
          subId: 'acc_flsq_wall_l', codeName: 'A7 L-SQ WALL L', width: L, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(lwPts, reliefR), cutouts: [], holes: [], engrave: [],
        });
        subParts.push({
          subId: 'acc_flsq_wall_s', codeName: 'A7 L-SQ WALL S', width: H, height: wallH, perToolQty: 1,
          outer: polygonToPrimitives(swPts, reliefR), cutouts: [], holes: [], engrave: [],
        });

        assembly3D.push({ subId: 'acc_flsq_300',    orient: 'flat',   pos: [0, 0, t / 2],              explode: [0, 0, 10] });
        assembly3D.push({ subId: 'acc_flsq_wall_l', orient: 'wallXZ', pos: [0, -H / 2 + t / 2, wallH / 2], explode: [0, -24, 34] });
        assembly3D.push({ subId: 'acc_flsq_wall_s', orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wallH / 2], explode: [-24, 0, 34] });
      } else {
        subParts.push({
          subId: 'acc_flsq_300', codeName: 'A7 L-SQ 300', width: L, height: H, perToolQty: 1, areaFactor: 0.48,
          outer: polygonToPrimitives(lPts, reliefR), cutouts: lCutouts, holes: lHoles, engrave: [],
        });
        assembly3D.push({ subId: 'acc_flsq_300', orient: 'flat', pos: [0, 0, t / 2], explode: [0, 0, 14] });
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
