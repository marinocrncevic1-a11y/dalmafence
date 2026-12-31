/* ============================================================================
 * fenceMath.js — DALMAFENCE Sheet Metal Fence Parametric Engineering Engine
 *
 * Supports 3 architectural installation modes:
 *   1. 'zidic'    — Concrete parapet wall + stone coping (SW master model)
 *   2. 'balkon'   — Balcony / terrace slab + house facade wall mounting
 *   3. 'stubiste' — Staircase railing (sloped stair runs + horizontal landings)
 *
 * Multi-Segment Polyline Builder:
 *   - Base horizontal Line 1 (L1)
 *   - Add lines on Left ('left') or Right ('right') open end
 *   - Choose turn direction: Up ('up' / Gore), Down ('down' / Dolje), Straight ('straight')
 *   - Choose interior angle between lines (30°..180°, default 90°)
 *   - Optional passage gap between fences (gapMm >= 0)
 *   - Per-open-endpoint toggle: Post (Stup 40×40) vs Wall-mounted (Na zid — NO post,
 *     panel extends flush against the wall!)
 *
 * Exact SolidWorks Equations per segment (Direct mode — Bez distanci):
 *   RL    = L / (maxPanelW + postW)
 *   LIM   = ceil(RL)
 *   SLIM  = L - (startDed + endDed + (LIM - 1) * postW)
 *           (when both ends have posts: startDed=20, endDed=20 -> SLIM = L - LIM*40!)
 *   DLIM  = SLIM / LIM
 *   HLIM  = H - bottomClearance (default H - 50 mm)
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_M3 = 7850;
  const DEG2RAD = Math.PI / 180;

  const INSTALL_MODES = {
    zidic: {
      id: 'zidic',
      labelHr: 'Zidić',
      subHr: 'Betonski zidić + kapa',
      defaultHeight: 950,
      defaultWallHeight: 500,
    },
    balkon: {
      id: 'balkon',
      labelHr: 'Balkon',
      subHr: 'Balkonska ploča / terasa',
      defaultHeight: 1050,
      defaultWallHeight: 220,
    },
    stubiste: {
      id: 'stubiste',
      labelHr: 'Stubište',
      subHr: 'Kosi krak + podesti',
      defaultHeight: 1000,
      defaultWallHeight: 180,
    },
  };

  const DEFAULT_CONFIG = {
    installMode: 'zidic',     // 'zidic' | 'balkon' | 'stubiste'
    fenceHeight: 950,         // Total post height incl. 5mm baseplate (mm) -> HLIM = 900 mm
    patternId: '',            // Loaded from Admin DXF library (empty = solid panel until uploaded)
    mountMode: 'direct',      // 'direct' (Bez distanci) | 'spacers' (Sa distancama Ø30×30)
    maxPanelWidth: 1920,      // SW equation max panel width (mm)
    postSize: 40,             // 40×40 mm square post
    postWall: 2.0,            // 2.0 mm tube wall
    postOuterRadius: 3.0,     // EN 10219-2 40×40×2 standard corner radii: R_out = 3.0 mm, R_in = 1.0 mm
    postWeldRecess: 2.0,      // 2.0 mm lift above underside of 4 mm mounting plate (prostora za zavarit odozdo!) -> tube len = H - 2 mm
    basePlateSize: 100,       // 100×100 mm regular rounded octagon (8× R10 mm, flat-to-flat 100 mm)
    basePlateThick: 4.0,      // 4.0 mm octagonal baseplate (Marino's exact stopa DXF!)
    baseHoleSpacing: 70,      // 70 mm anchor hole spacing (2× Ø8 @ ±35 mm)
    bottomClearance: 50,      // 50 mm gap above wall/slab/stair nosing
    thickness: 2.0,           // Sheet metal thickness t (1.5, 2.0, 2.5, 3.0 mm)
    autoBendRadius: true,     // R_in = t (R_out = R_in + t = 4.0 mm @ 2 mm)
    bendRadius: 2.0,          // Inner BendRadius = 0.002 m
    kFactor: 0.50,            // KFactor = 0.50
    reliefType: 'tear',       // SolidWorks Tear relief: sides bent first, top/bottom tuck inside
    cornerRipGap: 0.5,        // mm rip/clearance gap (verified exact 0.500 mm in template_dxf.DXF!)
    flangeDepth: 40,          // 40 mm 90° box return depth (outer dim, all 4 sides)
    enableReturnLip: true,    // Edge-Flange1 = 20 mm downward lip ONLY ON TOP (rukohvat + LED skrivalo)
    returnLip: 20,            // 20 mm outer dim top LED return lip
    frameMargin: 40,          // Exact 40 mm (4 cm) solid perimeter frame around laser cutout!
    autoCleanBorderHoles: true, // Smart auto-filter: remove tiny edge-clipped remnants along the 4 cm frame
    minBorderAreaCm2: 18,     // Minimum border-touching cutout area (cm²)
    minBorderDimMm: 25,       // Minimum border-touching cutout dimension (mm)
    holeFromEdge: 80,         // 80 mm from panel top/bottom to vertical slot center (Y=±370 in SW!)
    holeFromFront: 20,        // 20.0 mm from front/outer edge (exact center of 40 mm flange in template_dxf.DXF!)
    panelHoleDia: 9.0,        // 9.0 mm vertical mounting slot width (R=4.5 mm)
    panelSlotTravel: 21.0,    // 21.0 mm straight travel -> 9×30 mm vertical adjustment slot (template_dxf.DXF!)
    ledHoleDia: 12.0,         // Ø12.0 mm top LED cable pass-through hole (R=6.0 mm in template_dxf.DXF!)
    ledHoleFromTop: 10.0,     // 10.0 mm below top edge (Y=+440 in template_dxf.DXF!)
    spacerLength: 30,         // 30 mm spacer Ø30×2 mm
    finish: 'ral7016',        // RAL / Corten / HDG
    wallHeight: 500,          // zidic height (mm)
    wallThickness: 150,       // zidic thickness (mm)
    copingHeight: 30,         // coping stone height (mm)
    copingOverhang: 25,       // coping overhang (mm)
    wallEndOverhang: 75,      // wall end overhang (mm)
    balconyDepth: 1600,       // default balcony slab extension if single straight line (mm)
    balconySlabThick: 220,    // balcony concrete slab thickness (mm)
    stairWidth: 1100,         // concrete stair width (mm)
    sheetFormat: 'auto',      // 'auto' | '2000x1000' | '2500x1250' | '3000x1500'
    partSpacing: 6,           // mm laser kerf/nest spacing
    sheetMargin: 4,           // mm sheet edge margin (1797×990.1 mm fits directly on 2000×1000!)
    dxfLayerMode: 'cypcut2',  // 'cypcut2' | 'cad3'
    // Internal Admin Cost & Outsource 3 kW N2 Fiber Laser Economics (saved in localStorage)
    costCfg: {
      steelPerKg: 1.65,             // €/kg sheet steel
      tubePerKg: 1.95,              // €/kg square tube steel
      bendPerOp: 1.85,              // €/bend on press brake
      weldPerPost: 11.0,            // €/post welding + drilling
      setupBase: 45,                // € base CAD & packing prep
      laserOutsourcePerM2mm: 1.25,  // €/m outsource 3kW N2 laser service @ 2mm steel (oxide-free edge)
      laserOutsourcePierce: 0.05,   // €/pierce outsource laser service
      laserOutsourceSetup: 25,      // € outsource laser job setup fee
      laserOutsourcePerSheet: 5,    // € handling per sheet at laser vendor
      n2PricePerM3: 0.95,           // €/m³ Nitrogen (N2) gas cost (Croatian 12-bottle bundle avg)
      vendorHourlyOverhead: 38,     // €/h 3kW laser depreciation + operator + shop overhead
    },
    // Multi-segment polyline definition (Line 1 is always base horizontal line)
    segments: [
      {
        id: 'L1',
        length: 12345,
        side: 'base',         // 'base' | 'left' | 'right'
        turnDir: 'straight',  // 'up' (Gore) | 'down' (Dolje) | 'straight' (Ravno)
        angleDeg: 180,        // interior angle between previous line and this line (30..180)
        gapMm: 0,             // passage gap before this line (mm)
        slopeDeg: 0,          // staircase slope angle (deg, 0 = horizontal, used in stubiste mode)
        wallAtStart: false,   // open start mounted directly to wall (no post!)
        wallAtEnd: false,     // open end mounted directly to wall (no post!)
      },
    ],
  };

  const FINISH_CATALOG = {
    ral9005:    { labelHr: 'RAL 9005 Crna mat',        swatch: '#16181a', color: 0x151719, metalness: 0.04, roughness: 0.82, finishType: 'matte',  eurPerM2: 26 },
    ral7016:    { labelHr: 'RAL 7016 Antracit mat',    swatch: '#32383e', color: 0x2e343a, metalness: 0.05, roughness: 0.80, finishType: 'matte',  eurPerM2: 26 },
    ral7035:    { labelHr: 'RAL 7035 Svijetlo siva mat', swatch: '#c5cac8', color: 0xc2c8c6, metalness: 0.04, roughness: 0.82, finishType: 'matte', eurPerM2: 26 },
    ral9003:    { labelHr: 'RAL 9003 Bijela mat',      swatch: '#f1f2ee', color: 0xeeefeb, metalness: 0.03, roughness: 0.84, finishType: 'matte',  eurPerM2: 28 },
    ral8019:    { labelHr: 'RAL 8019 Tamno smeđa mat', swatch: '#3f2e26', color: 0x3c2a22, metalness: 0.05, roughness: 0.82, finishType: 'matte',  eurPerM2: 26 },
    corten:     { labelHr: 'Corten (Čelik patinirani)',swatch: '#9c4c24', color: 0xffffff, metalness: 0.14, roughness: 0.90, finishType: 'corten', eurPerM2: 18 },
    galvanized: { labelHr: 'Vruće cinčanje (HDG)',     swatch: '#b8c2c9', color: 0xffffff, metalness: 0.72, roughness: 0.38, finishType: 'hdg',    eurPerM2: 24 },
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, dec = 2) { const p = Math.pow(10, dec); return Math.round(v * p) / p; }
  function normSegKind(k) { return k === 'wall' ? 'wall' : (k === 'parapet' ? 'parapet' : 'fence'); }
  function segIdPrefix(kind) { return kind === 'wall' ? 'Z' : (kind === 'parapet' ? 'ZD' : 'L'); }

  function computePatternLoops(pattern, panelW, panelH, margin, filterOpts) {
    if (!pattern) return { loops: [], curveLoops: [], removedBorderHoles: 0 };
    if (pattern.kind === 'dxf_mm' && global.SMF && global.SMF.DxfPattern) {
      const res = global.SMF.DxfPattern.clipPatternToWindow(pattern, panelW, panelH, margin, filterOpts);
      return {
        loops: res.loopsLocal,
        curveLoops: res.curveLoopsLocal || [],
        removedBorderHoles: res.removedCount,
      };
    }
    if (!pattern.loops || !pattern.loops.length) return { loops: [], curveLoops: [], removedBorderHoles: 0 };
    const mx = Math.min(margin, panelW * 0.15);
    const my = Math.min(margin, panelH * 0.15);
    const innerW = Math.max(40, panelW - 2 * mx);
    const innerH = Math.max(40, panelH - 2 * my);

    return {
      loops: pattern.loops.map(loop => loop.map(([u, v]) => [mx + u * innerW, my + v * innerH])),
      curveLoops: [],
      removedBorderHoles: 0,
    };
  }

  function scalePatternLoops(pattern, panelW, panelH, margin, filterOpts) {
    return computePatternLoops(pattern, panelW, panelH, margin, filterOpts).loops;
  }

  function polyAreaMm2(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      a += x1 * y2 - x2 * y1;
    }
    return Math.abs(a) * 0.5;
  }

  function polyPerimMm(pts) {
    let len = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      len += Math.hypot(x2 - x1, y2 - y1);
    }
    return len;
  }

  /**
   * Resolve the 2D/3D polyline geometry of all user segments.
   * Convention (XZ top-down plan):
   *   +X = Desno (Right), -X = Lijevo (Left)
   *   -Z = Gore (Up on plan), +Z = Dolje (Down on plan)
   *   +Y = Vertical height (used for sloped stair segments)
   */
  function resolvePolyline(rawSegments, installMode, wallThicknessMm = 150) {
    const wallHalfT = Math.max(40, Number(wallThicknessMm) || 150) * 0.5;
    const segs = (rawSegments && rawSegments.length)
      ? rawSegments.map((s, idx) => {
          const k = normSegKind(s.kind);
          return Object.assign({
            id: s.id || `${segIdPrefix(k)}${idx + 1}`,
            kind: k, // 'fence' (zidić + ograda) | 'wall' (puni zid) | 'parapet' (samo niski zidić bez ograde)
            length: k === 'wall' ? 1500 : (k === 'parapet' ? 2000 : 3000),
            side: idx === 0 ? 'base' : 'right',
            turnDir: idx === 0 ? 'straight' : 'left',
            angleDeg: idx === 0 ? 180 : 90,
            gapMm: 0,
            slopeDeg: 0,
            wallAtStart: false,
            wallAtEnd: false,
          }, s, { kind: k });
        })
      : [Object.assign({ kind: 'fence' }, DEFAULT_CONFIG.segments[0])];

    // Base segment L1 runs horizontally along +X from (0,0) to (L1,0)
    const baseLen = clamp(Number(segs[0].length) || 4000, 300, 50000);
    const baseSlope = installMode === 'stubiste' ? clamp(Number(segs[0].slopeDeg) || 0, -45, 45) : 0;
    const baseDy = baseLen * Math.tan(baseSlope * DEG2RAD);

    const resolved = [];
    const gaps = [];
    const corners = [];

    const s0 = {
      index: 0,
      id: segs[0].id || 'L1',
      kind: normSegKind(segs[0].kind),
      raw: segs[0],
      length: baseLen,
      side: 'base',
      turnDir: 'straight',
      angleDeg: 180,
      gapMm: 0,
      slopeDeg: baseSlope,
      x0: 0, z0: 0, y0: 0,
      x1: baseLen, z1: 0, y1: baseDy,
      dirRad: 0, // +X
      startConnected: false,
      endConnected: false,
      startConnSegIdx: -1,
      endConnSegIdx: -1,
    };
    resolved.push(s0);

    // Track left tip (outward heading = PI initially) and right tip (outward heading = 0 initially)
    let leftTip = { x: s0.x0, z: s0.z0, y: s0.y0, outRad: Math.PI, segIdx: 0, whichEnd: 'start' };
    let rightTip = { x: s0.x1, z: s0.z1, y: s0.y1, outRad: 0, segIdx: 0, whichEnd: 'end' };

    for (let i = 1; i < segs.length; i++) {
      const sg = segs[i];
      const kind = normSegKind(sg.kind);
      const len = clamp(Number(sg.length) || (kind === 'wall' ? 1500 : (kind === 'parapet' ? 2000 : 2500)), 300, 50000);
      const side = sg.side === 'left' ? 'left' : 'right';
      const gapMm = Math.max(0, Math.min(10000, Number(sg.gapMm) || 0));
      const slopeDeg = (installMode === 'stubiste' && kind === 'fence') ? clamp(Number(sg.slopeDeg) || 0, -45, 45) : 0;

      const tip = side === 'left' ? leftTip : rightTip;
      const prevKind = resolved[tip.segIdx] ? resolved[tip.segIdx].kind : 'fence';
      // Straight (180°) is allowed when: adding a gap (Prolaz), switching segment kind, or Stubište mode!
      const allowStraight = (gapMm > 0.5) || (kind !== prevKind) || (installMode === 'stubiste');

      let turnDir;
      if (sg.turnDir === 'left' || sg.turnDir === 'right') {
        turnDir = sg.turnDir;
      } else if (sg.turnDir === 'straight') {
        turnDir = allowStraight ? 'straight' : 'left';
      } else if (sg.turnDir === 'up') {
        turnDir = side === 'right' ? 'left' : 'right';
      } else if (sg.turnDir === 'down') {
        turnDir = side === 'right' ? 'right' : 'left';
      } else {
        turnDir = 'left';
      }

      const maxAng = allowStraight ? 180 : 170;
      const angleDeg = turnDir === 'straight' ? 180 : clamp(Number(sg.angleDeg) || 90, 30, maxAng);
      const deflectRad = (180 - angleDeg) * DEG2RAD;

      // Heading-relative turn math (universal for both left & right tips!):
      //  - 'left'  (Lijevo u odnosu na smjer kretanja): outRad - deflectRad
      //  - 'right' (Desno u odnosu na smjer kretanja):  outRad + deflectRad
      let newDir;
      if (turnDir === 'straight' || angleDeg >= 179.9) {
        newDir = tip.outRad;
      } else if (turnDir === 'left') {
        newDir = tip.outRad - deflectRad;
      } else {
        newDir = tip.outRad + deflectRad;
      }

      const ux = Math.cos(newDir);
      const uz = Math.sin(newDir);

      // Starting point:
      //  - If passage gap > 0: offset by gapMm along newDir.
      //  - If Fence connects at an angle (< 179°) to a parametric Wall: shift the WALL centerline
      //    outward by wallHalfT / sin(deflect) along tip.outRad so the WALL'S NEAR FACE sits EXACTLY
      //    at the end of the fence (0 mm panel penetration; fence dimension L is measured strictly to wall face!).
      //  - Symmetrically, if a new Fence starts at an angle off a parametric Wall: shift the FENCE start
      //    outward by wallHalfT / sin(deflect) along newDir so the fence starts flush on the wall's side face!
      let sx = tip.x;
      let sz = tip.z;
      const sy = tip.y;

      if (gapMm > 0.5) {
        // Place passage gap along the new heading direction (clean opening between previous end and new start)
        sx = tip.x + ux * gapMm;
        sz = tip.z + uz * gapMm;
        gaps.push({
          segIndex: i,
          x0: tip.x, z0: tip.z, y0: tip.y,
          x1: sx, z1: sz, y1: sy,
          gapMm,
          dirRad: newDir,
          label: `Prolaz ${Math.round(gapMm)} mm`,
          afterSegId: resolved[tip.segIdx].id,
          beforeSegId: sg.id || `${segIdPrefix(kind)}${i + 1}`,
        });
      } else if ((kind === 'wall') !== (prevKind === 'wall') && angleDeg < 179.5) {
        const sinD = Math.max(0.45, Math.abs(Math.sin(deflectRad)));
        const faceShift = Math.min(wallHalfT * 2.0, wallHalfT / sinD);
        if (kind === 'wall') {
          // Fence/Parapet -> Full Wall: push Wall centerline forward along previous heading so Wall's near face = exact end!
          sx = tip.x + Math.cos(tip.outRad) * faceShift;
          sz = tip.z + Math.sin(tip.outRad) * faceShift;
        } else {
          // Full Wall -> Fence/Parapet: start on Wall's side face so length L is clear from Wall face!
          sx = tip.x + ux * faceShift;
          sz = tip.z + uz * faceShift;
        }
      }

      const ex = sx + ux * len;
      const ez = sz + uz * len;
      const ey = sy + len * Math.tan(slopeDeg * DEG2RAD);

      const segObj = {
        index: i,
        id: sg.id || `${segIdPrefix(kind)}${i + 1}`,
        kind,
        raw: sg,
        length: len,
        side,
        turnDir,
        angleDeg,
        gapMm,
        slopeDeg,
        x0: sx, z0: sz, y0: sy,
        x1: ex, z1: ez, y1: ey,
        dirRad: newDir,
        startConnected: gapMm <= 0.5,
        endConnected: false,
        startConnSegIdx: gapMm <= 0.5 ? tip.segIdx : -1,
        endConnSegIdx: -1,
      };

      // Mark previous tip as connected if gap == 0 and record floor corner junction (only when bent, angle < 179°)!
      if (gapMm <= 0.5) {
        const prevSeg = resolved[tip.segIdx];
        if (tip.whichEnd === 'start') {
          prevSeg.startConnected = true;
          prevSeg.startConnSegIdx = i;
        } else {
          prevSeg.endConnected = true;
          prevSeg.endConnSegIdx = i;
        }
        if (angleDeg < 179.5) {
          corners.push({
            segIndex: i,
            prevSegIndex: tip.segIdx,
            segId: segObj.id,
            prevSegId: prevSeg.id,
            segKind: kind,
            prevKind,
            allowStraight,
            x: tip.x, z: tip.z, y: tip.y,
            inDirRad: tip.outRad + Math.PI,
            outDirRad: newDir,
            angleDeg,
            turnDir,
            side,
          });
        }
      }

      resolved.push(segObj);

      // Advance the active tip on this side to the new segment's far end ('end')
      const nextTip = { x: ex, z: ez, y: ey, outRad: newDir, segIdx: i, whichEnd: 'end' };
      if (side === 'left') leftTip = nextTip;
      else rightTip = nextTip;
    }

    // Center the entire polyline in XZ around (0, 0) and shift min Y to 0 for clean 3D framing
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of resolved) {
      minX = Math.min(minX, s.x0, s.x1); maxX = Math.max(maxX, s.x0, s.x1);
      minZ = Math.min(minZ, s.z0, s.z1); maxZ = Math.max(maxZ, s.z0, s.z1);
      minY = Math.min(minY, s.y0, s.y1); maxY = Math.max(maxY, s.y0, s.y1);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const yShift = -minY;

    for (const s of resolved) {
      s.x0 -= cx; s.x1 -= cx;
      s.z0 -= cz; s.z1 -= cz;
      s.y0 += yShift; s.y1 += yShift;
    }
    for (const g of gaps) {
      g.x0 -= cx; g.x1 -= cx;
      g.z0 -= cz; g.z1 -= cz;
      g.y0 += yShift; g.y1 += yShift;
    }
    for (const c of corners) {
      c.x -= cx;
      c.z -= cz;
      c.y += yShift;
    }

    return {
      segments: resolved,
      gaps,
      corners,
      leftTip: { segIdx: leftTip.segIdx, whichEnd: leftTip.whichEnd, outRad: leftTip.outRad },
      rightTip: { segIdx: rightTip.segIdx, whichEnd: rightTip.whichEnd, outRad: rightTip.outRad },
      bounds: {
        minX: minX - cx, maxX: maxX - cx,
        minZ: minZ - cz, maxZ: maxZ - cz,
        minY: 0, maxY: maxY + yShift,
        spanX: Math.max(400, maxX - minX),
        spanZ: Math.max(400, maxZ - minZ),
        spanY: maxY + yShift,
      },
    };
  }

  /**
   * Build flat-pattern 2D CAD representation for a panel group of width W × height H
   */
  function buildPanelFlatPattern(m, pattern, panelW, panelH, qty, partId, partLabel, slopeDeg) {
    const W = panelW;
    const H = panelH;
    const fl = m.flangeDepth;
    const lip = m.enableReturnLip ? m.returnLip : 0;
    const bd = m.bendDeduction90;
    const t = m.thickness;
    const cosSlope = Math.cos((slopeDeg || 0) * DEG2RAD);
    const effW = cosSlope > 0.2 ? W / cosSlope : W; // true sloped panel length along handrail!

    const flFlat = Math.max(10, fl - bd);
    const lipFlat = lip > 0 ? Math.max(5, lip - bd) : 0;
    // Left, Right & Bottom: single 40 mm bend ONLY.
    // Top ONLY: 40 mm + 20 mm downward return lip (rukohvat + skrivalo za LED traku)!
    const extSide = flFlat;
    const extBot = flFlat;
    const extTop = flFlat + lipFlat;

    const flatW = effW + 2 * extSide;
    const flatH = H + extBot + extTop;

    const fx0 = extSide, fy0 = extBot;
    const fx1 = fx0 + effW, fy1 = fy0 + H;

    // Exact 28-vertex SolidWorks template_dxf.DXF Flat-Pattern contour (0.000 mm error vs SW!):
    //  - Total width  = W + 2*(40 - BD) = 1796.996 mm
    //  - Total height = H + 2*(40 - BD) + (20 - BD) = 990.137 mm
    //  - Symmetric corner Tear diagonals: dx=BA (4.7124) x dy=dFlare (t - ripGap/sqrt(2) = 1.6464 mm)
    //  - Side vertical drop at xOut = OSSB - dFlare (2.3536 mm), top/bot micro-step = ripGap*(1 - 1/sqrt(2)) (0.1464 mm)
    const ba = m.bendAllowance90;
    const halfBA = ba * 0.5;
    const ripGap = Math.max(0.15, Number(m.cornerRipGap != null ? m.cornerRipGap : 0.5));
    const inset = t + ripGap; // 2.0 + 0.5 = 2.500 mm (exact match to template_dxf.DXF!)
    const dFlare = Math.max(0.2, t - ripGap / Math.SQRT2); // 1.6464466 mm (exact SW formula!)

    // True physical bend centerlines & outer/inner bend tangents:
    const bxL = fl - bd * 0.5;
    const bxR = flatW - bxL;
    const byB = fl - bd * 0.5;
    const byT = byB + (H - bd);
    const byLED = byT + flFlat;

    const xOutL = bxL - halfBA;          // 36.0000 mm (40 - OSSB)
    const xInL  = bxL + halfBA;          // 40.7124 mm (inner bend tangent)
    const xInR  = bxR - halfBA;
    const xOutR = bxR + halfBA;

    const yOutB = byB - halfBA;          // 36.0000 mm
    const yInB  = byB + halfBA;          // 40.7124 mm
    const yInT  = byT - halfBA;          // 932.7124 mm
    const yOutT = byT + halfBA;          // 937.4248 mm

    const ySideB = fy0;                  // 36.7124 mm (exact H = 900.0 mm side height!)
    const ySideT = fy1;                  // 936.7124 mm

    const xTopL = fx0 + inset;           // 39.2124 mm
    const xTopR = fx1 - inset;
    const xFlareOutL = xInL - dFlare;    // 39.0659 mm (SW: -859.4322)
    const xFlareOutR = xInR + dFlare;
    const yFlareOutB = yInB - dFlare;    // 39.0659 mm (SW: -447.6464)
    const yFlareOutT = yInT + dFlare;    // 934.3588 mm (SW: +447.6464)

    // Exact 28-vertex SolidWorks template_dxf.DXF outer contour (CCW):
    const outerPts = [
      // Bottom 40 mm flange outer edge
      [xTopL, 0],
      [xTopR, 0],
      // Bottom-Right exact SW Tear corner (7 pts)
      [xTopR, yOutB],
      [xFlareOutR, yOutB],
      [xInR, yInB],
      [xOutR, yFlareOutB],
      [xOutR, ySideB],
      // Right 40 mm flange outer edge (full outer height H = 900.0 mm)
      [flatW, ySideB],
      [flatW, ySideT],
      // Top-Right exact SW Tear corner
      [xOutR, ySideT],
      [xOutR, yFlareOutT],
      [xInR, yInT],
      [xFlareOutR, yOutT],
      [xTopR, yOutT],
      // Top 40 + 20 mm LED flange outer edge
      [xTopR, flatH],
      [xTopL, flatH],
      // Top-Left exact SW Tear corner
      [xTopL, yOutT],
      [xFlareOutL, yOutT],
      [xInL, yInT],
      [xOutL, yFlareOutT],
      [xOutL, ySideT],
      // Left 40 mm flange outer edge (full outer height H = 900.0 mm)
      [0, ySideT],
      [0, ySideB],
      // Bottom-Left exact SW Tear corner
      [xOutL, ySideB],
      [xOutL, yFlareOutB],
      [xInL, yInB],
      [xFlareOutL, yOutB],
      [xTopL, yOutB],
    ];

    const outer = [];
    let outerCutMm = 0;
    for (let i = 0; i < outerPts.length; i++) {
      const a = outerPts[i], b = outerPts[(i + 1) % outerPts.length];
      outer.push({ type: 'LINE', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
      outerCutMm += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }

    // Exact 5 SolidWorks CENTERX2 bend centerlines (ending at mid-diagonal just like template_dxf.DXF!):
    const bxTrim = dFlare * 0.5;
    const bendLines = [
      { x1: bxL, y1: yInB - bxTrim, x2: bxL, y2: yInT + bxTrim, label: `1. Lijeva 90° (${fl}mm)` },
      { x1: bxR, y1: yInB - bxTrim, x2: bxR, y2: yInT + bxTrim, label: `2. Desna 90° (${fl}mm)` },
      { x1: xInL - bxTrim, y1: byB, x2: xInR + bxTrim, y2: byB, label: `4. Donja 90° (${fl}mm)` },
      { x1: xInL - bxTrim, y1: byT, x2: xInR + bxTrim, y2: byT, label: `5. Gornja 90° (${fl}mm)` },
    ];
    if (lipFlat > 0) {
      bendLines.push(
        { x1: xTopL, y1: byLED, x2: xTopR, y2: byLED, label: `3. Gornji LED rub 90° (${lip}mm)` },
      );
    }

    // Exact parametric SolidWorks side cutouts (ALWAYS centered at fl / 2 from outer edge of bočno pero!):
    //  - 2× Ø12 mm top LED cable holes @ center = ledHoleFromTop (10 mm) below top edge, x = fl/2 (20 mm) from outer edge
    //  - 4× 9×30 mm vertical longo slots @ center = holeFromEdge (80 mm) from top/bot edge, x = fl/2 (20 mm) from outer edge
    const hEdge = clamp(m.holeFromEdge, 35, H * 0.35);
    const rSlot = (m.panelHoleDia || 9.0) * 0.5;
    const slotTravel = Math.max(0, Number(m.panelSlotTravel != null ? m.panelSlotTravel : 21.0));
    const rLed = (m.ledHoleDia || 12.0) * 0.5;
    const ledFromTop = Number(m.ledHoleFromTop != null ? m.ledHoleFromTop : 10.0);
    const hFromOuter = fl * 0.5; // EXACT parametric center of bočno pero (20.0 mm @ 40 mm, 25.0 mm @ 50 mm!)

    const holes = [];
    if (lip > 0 && rLed > 1) {
      holes.push(
        { cx: hFromOuter,         cy: ySideT - ledFromTop, r: rLed, label: `Ø${m.ledHoleDia || 12} LED` },
        { cx: flatW - hFromOuter, cy: ySideT - ledFromTop, r: rLed, label: `Ø${m.ledHoleDia || 12} LED` },
      );
    }

    const slots = [
      { cx: hFromOuter,         cy: ySideB + hEdge, r: rSlot, travel: slotTravel, label: `${m.panelHoleDia}×${Math.round(slotTravel + 2 * rSlot)}` },
      { cx: hFromOuter,         cy: ySideT - hEdge, r: rSlot, travel: slotTravel, label: `${m.panelHoleDia}×${Math.round(slotTravel + 2 * rSlot)}` },
      { cx: flatW - hFromOuter, cy: ySideB + hEdge, r: rSlot, travel: slotTravel, label: `${m.panelHoleDia}×${Math.round(slotTravel + 2 * rSlot)}` },
      { cx: flatW - hFromOuter, cy: ySideT - hEdge, r: rSlot, travel: slotTravel, label: `${m.panelHoleDia}×${Math.round(slotTravel + 2 * rSlot)}` },
    ];

    const patRes = computePatternLoops(pattern, effW, H, m.frameMargin, {
      enabled: m.autoCleanBorderHoles !== false,
      minBorderAreaCm2: m.minBorderAreaCm2,
      minBorderDimMm: m.minBorderDimMm,
    });
    const panelLoopsLocal = patRes.loops;
    const panelCurveLoopsLocal = patRes.curveLoops || [];
    const removedBorderHoles = patRes.removedBorderHoles || 0;
    const cutouts = [];
    const curveCutouts = [];
    let cutoutAreaMm2 = 0, cutoutPerimMm = 0;
    for (const lp of panelLoopsLocal) {
      cutoutAreaMm2 += polyAreaMm2(lp);
      cutoutPerimMm += polyPerimMm(lp);
      cutouts.push(lp.map(([px, py]) => [fx0 + px, fy0 + py]));
    }
    if (panelCurveLoopsLocal.length && global.SMF && global.SMF.DxfPattern) {
      cutoutPerimMm = 0;
      for (const clp of panelCurveLoopsLocal) {
        cutoutPerimMm += global.SMF.DxfPattern.curveLoopPerim(clp);
        curveCutouts.push(global.SMF.DxfPattern.transformCurveLoop(clp, (px, py) => [fx0 + px, fy0 + py]));
      }
    }

    const holesCutMm = holes.reduce((acc, h) => acc + 2 * Math.PI * h.r, 0)
      + slots.reduce((acc, s) => acc + 2 * Math.PI * s.r + 2 * s.travel, 0);
    const grossBlankAreaMm2 = effW * H + (effW - 2 * inset) * (extBot + extTop) + 2 * H * extSide;
    const holesAreaMm2 = holes.reduce((acc, h) => acc + Math.PI * h.r * h.r, 0)
      + slots.reduce((acc, s) => acc + Math.PI * s.r * s.r + 2 * s.r * s.travel, 0);
    const netAreaMm2 = Math.max(grossBlankAreaMm2 * 0.25, grossBlankAreaMm2 - cutoutAreaMm2 - holesAreaMm2);
    const weightPerPcKg = (netAreaMm2 / 1e6) * (t / 1000) * STEEL_DENSITY_KG_M3;

    return {
      id: partId,
      name: partLabel,
      qty,
      thickness: t,
      width: round(flatW, 1),
      height: round(flatH, 1),
      panelW: round(W, 2),
      effW: round(effW, 2),
      panelH: round(H, 1),
      slopeDeg: slopeDeg || 0,
      faceRect: { x0: fx0, y0: fy0, x1: fx1, y1: fy1, w: effW, h: H },
      outer,
      cutouts,
      curveCutouts,
      panelLoopsLocal,
      panelCurveLoopsLocal,
      removedBorderHoles,
      holes,
      slots,
      bendLines,
      bendsPerPc: lipFlat > 0 ? 5 : 4,
      piercesPerPc: 1 + holes.length + slots.length + cutouts.length,
      cutLengthMm: round(outerCutMm + holesCutMm + cutoutPerimMm, 1),
      netAreaMm2: round(netAreaMm2, 1),
      openAreaPct: round(Math.min(85, (cutoutAreaMm2 / Math.max(1, effW * H)) * 100), 1),
      weightPerPcKg: round(weightPerPcKg, 2),
      totalWeightKg: round(weightPerPcKg * qty, 2),
      labelText: `${partId} ${Math.round(effW)}x${Math.round(H)} t${t}`,
    };
  }

  function buildBasePlatePart(m, postCount) {
    // Exact geometry from Marino's stopa_5mm_osmerokut_rupa_8_mm_promjera_10cm.DXF @ t = 4.0 mm:
    //  - Outer regular rounded octagon: 100×100 mm flat-to-flat, 8 straight sides (33.1371 mm) + 8× R10 mm corner fillets
    //  - Inner square socket: (postSize + 0.2) = 40.2×40.2 mm slip-fit, 4 straight sides (37.2 mm) + 4× R1.5 mm corner fillets
    //  - 2× Ø8.0 mm anchor holes @ 70.0 mm spacing (0, ±35 mm)
    const s = m.basePlateSize || 100;
    const t = m.basePlateThick || 4.0;
    const sp = m.baseHoleSpacing || 70;
    const ps = m.postSize || 40;
    const sq = ps + 0.2; // 40.2 mm slip-fit socket cutout (exact match to Marino's DXF!)
    const rHole = 4.0;   // Ø8.0 mm
    const rOct = Math.min(10.0, s * 0.12); // R10.0 mm outer octagon fillets
    const rIn = 1.5;     // R1.5 mm inner square socket fillets

    const cx = s * 0.5, cy = s * 0.5;
    const H = s * 0.5; // 50.0 mm apothem
    const dFlat = H - rOct; // 40.0 mm
    const aOff = dFlat * (Math.SQRT2 - 1); // 16.568542 mm -> straight side = 2*aOff = 33.1371 mm!

    // 8 outer octagon corner fillet centers (CCW starting at 0°..45°):
    const octCenters = [
      [cx + dFlat, cy + aOff,   0,  45],
      [cx + aOff,  cy + dFlat, 45,  90],
      [cx - aOff,  cy + dFlat, 90, 135],
      [cx - dFlat, cy + aOff, 135, 180],
      [cx - dFlat, cy - aOff, 180, 225],
      [cx - aOff,  cy - dFlat,225, 270],
      [cx + aOff,  cy - dFlat,270, 315],
      [cx + dFlat, cy - aOff, 315, 360],
    ];

    const outer = [];
    for (let k = 0; k < 8; k++) {
      const [acx, acy, a0, a1] = octCenters[k];
      const [ncx, ncy, na0] = octCenters[(k + 1) % 8];
      outer.push({ type: 'ARC', cx: acx, cy: acy, r: rOct, a0, a1 });
      const rad1 = a1 * DEG2RAD;
      const rad2 = na0 * DEG2RAD;
      outer.push({
        type: 'LINE',
        x1: acx + rOct * Math.cos(rad1), y1: acy + rOct * Math.sin(rad1),
        x2: ncx + rOct * Math.cos(rad2), y2: ncy + rOct * Math.sin(rad2),
      });
    }
    const outerPerim = 8 * (2 * aOff) + 2 * Math.PI * rOct;
    const outerArea = 8 * dFlat * dFlat * (Math.SQRT2 - 1) + 8 * rOct * (2 * aOff) + Math.PI * rOct * rOct;

    // Inner 40.2×40.2 mm socket cutout with 4× R1.5 mm corner fillets (CCW):
    const hs = sq * 0.5;        // 20.1 mm
    const hi = hs - rIn;        // 18.6 mm -> straight edge = 37.2 mm!
    const inCenters = [
      [cx + hi, cy + hi,   0,  90],
      [cx - hi, cy + hi,  90, 180],
      [cx - hi, cy - hi, 180, 270],
      [cx + hi, cy - hi, 270, 360],
    ];
    const cutoutEnts = [];
    const innerPoly = [];
    for (let k = 0; k < 4; k++) {
      const [icx, icy, a0, a1] = inCenters[k];
      const [ncx, ncy, na0] = inCenters[(k + 1) % 4];
      cutoutEnts.push({ type: 'ARC', cx: icx, cy: icy, r: rIn, a0, a1 });
      const rad1 = a1 * DEG2RAD;
      const rad2 = na0 * DEG2RAD;
      cutoutEnts.push({
        type: 'LINE',
        x1: icx + rIn * Math.cos(rad1), y1: icy + rIn * Math.sin(rad1),
        x2: ncx + rIn * Math.cos(rad2), y2: ncy + rIn * Math.sin(rad2),
      });
      for (let st = 0; st <= 6; st++) {
        const ang = (a0 + ((a1 - a0) * st) / 6) * DEG2RAD;
        innerPoly.push([icx + rIn * Math.cos(ang), icy + rIn * Math.sin(ang)]);
      }
    }
    const innerPerim = 4 * (2 * hi) + 2 * Math.PI * rIn;
    const innerArea = sq * sq - (4 - Math.PI) * rIn * rIn;

    const holes = [
      { cx, cy: cy - sp * 0.5, r: rHole, label: 'Ø8' },
      { cx, cy: cy + sp * 0.5, r: rHole, label: 'Ø8' },
    ];
    const holesArea = 2 * Math.PI * rHole * rHole;
    const holesPerim = 2 * 2 * Math.PI * rHole;

    const netAreaMm2 = Math.max(1000, outerArea - innerArea - holesArea);
    const weightPerPcKg = (netAreaMm2 / 1e6) * (t / 1000) * STEEL_DENSITY_KG_M3;

    return {
      id: `STOPA-${s}x${s}-t${t}`,
      name: `Osmerokutna stopa ${s}×${s}×${t} mm (R${rOct}, otvor ${round(sq, 1)}×${round(sq, 1)} R${rIn} + 2× Ø8 @ ${sp} mm)`,
      qty: postCount,
      thickness: t,
      width: s,
      height: s,
      outer,
      cutoutEnts,
      cutouts: [innerPoly],
      holes,
      bendLines: [],
      bendsPerPc: 0,
      piercesPerPc: 4,
      cutLengthMm: round(outerPerim + innerPerim + holesPerim, 1),
      netAreaMm2: round(netAreaMm2, 1),
      weightPerPcKg: round(weightPerPcKg, 3),
      totalWeightKg: round(weightPerPcKg * postCount, 2),
      labelText: `STOPA OCT ${s}x${s} t${t}`,
    };
  }

  /**
   * Main parametric multi-segment solver
   */
  function computeFenceModel(rawCfg) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, rawCfg || {});
    const installMode = INSTALL_MODES[cfg.installMode] ? cfg.installMode : 'zidic';

    const H = clamp(Number(cfg.fenceHeight) || 950, 450, 2400);
    const maxPanelW = clamp(Number(cfg.maxPanelWidth) || 1920, 800, 2400);
    const postW = clamp(Number(cfg.postSize) || 40, 30, 100);
    const postWall = clamp(Number(cfg.postWall) || 2.0, 1.5, 5.0);
    const bottomClearance = clamp(Number(cfg.bottomClearance) || 50, 20, 150);
    const thickness = clamp(Number(cfg.thickness) || 2.0, 1.5, 4.0);
    const kFactor = clamp(Number(cfg.kFactor) || 0.50, 0.25, 0.55);
    const bendRadius = cfg.autoBendRadius ? round(thickness, 2) : clamp(Number(cfg.bendRadius) || 2.0, 1.0, 8.0);
    const flangeDepth = clamp(Number(cfg.flangeDepth) || 40, 20, 80);
    const enableReturnLip = !!cfg.enableReturnLip;
    const returnLip = enableReturnLip ? clamp(Number(cfg.returnLip) || 20, 10, 40) : 0;
    const frameMargin = clamp(Number(cfg.frameMargin != null ? cfg.frameMargin : 40), 20, 120);
    const autoCleanBorderHoles = cfg.autoCleanBorderHoles !== false;
    const minBorderAreaCm2 = clamp(Number(cfg.minBorderAreaCm2 != null ? cfg.minBorderAreaCm2 : 18), 0, 100);
    const minBorderDimMm = clamp(Number(cfg.minBorderDimMm != null ? cfg.minBorderDimMm : 25), 0, 80);
    const spacerLength = clamp(Number(cfg.spacerLength) || 30, 15, 60);
    const mountMode = cfg.mountMode === 'spacers' ? 'spacers' : 'direct';
    const spacerGap = mountMode === 'spacers' ? spacerLength : 0;

    const panelHeight = Math.max(250, H - bottomClearance);
    const postTotalHeight = H;
    const postWeldRecess = clamp(Number(cfg.postWeldRecess != null ? cfg.postWeldRecess : 2.0), 0, Math.max(0, cfg.basePlateThick - 1));
    // Actual cut length of open tube for tube-laser IGES: H - 2 mm (raised 2 mm from underside of 5 mm mounting plate for underside welding!)
    const postTubeLength = Math.max(200, H - postWeldRecess);
    const holeFromEdge = clamp(Number(cfg.holeFromEdge) || 80, 35, panelHeight * 0.35);
    const holeFromFront = round(flangeDepth * 0.5, 2); // ALWAYS exact center of bočno pero (flangeDepth / 2 = 20 mm @ 40 mm!)
    const ledHoleDia = clamp(Number(cfg.ledHoleDia) || 12.0, 6, 20);
    const ledHoleFromTop = clamp(Number(cfg.ledHoleFromTop) || 10.0, ledHoleDia * 0.5 + 2, 60);
    const panelSlotTravel = clamp(Number(cfg.panelSlotTravel != null ? cfg.panelSlotTravel : 21.0), 0, 60);
    const postTopHole = holeFromEdge;
    const postBottomHole = bottomClearance + holeFromEdge;

    const ba90 = (Math.PI / 2) * (bendRadius + kFactor * thickness);
    const ossb90 = bendRadius + thickness;
    const bd90 = 2 * ossb90 - ba90;

    const catalog = (global.SMF && global.SMF.Patterns)
      ? (global.SMF.Patterns.getAllPatterns ? global.SMF.Patterns.getAllPatterns() : global.SMF.Patterns.CATALOG)
      : [];
    const pattern = (cfg.patternId ? catalog.find(p => String(p.id) === String(cfg.patternId)) : null)
      || catalog[0]
      || { id: 'puni', name: 'Puni lim (bez dezena)', loops: [] };

    // 1. RESOLVE POLYLINE GEOMETRY (pass wallThickness so fence-to-wall joints sit 100% flush on wall face!)
    const poly = resolvePolyline(cfg.segments, installMode, cfg.wallThickness);

    // 2. SOLVE PANELS, POSTS, CORNERS & WALL MOUNTS PER SEGMENT
    const posts = [];       // Unique physical posts [{ x, z, y, rotY, kind: 'end'|'middle'|'corner', segId }]
    const wallMounts = [];  // Ends mounted directly 'Na zid' (no post!)
    const wallJoints = [];  // Every fence<->wall-segment junction (toggleable: flush 'Do zida' [default] vs inset 'Stup -75mm')
    const openEnds = [];    // All open endpoints across entire fence (for UI toggle list!)
    const segResults = [];
    const sheetParts = [];

    const postMap = new Map();
    const addOrMergePost = (x, z, y, rotY, kind, segId, attachSide = 0) => {
      const key = `${Math.round(x)}_${Math.round(z)}`;
      if (postMap.has(key)) {
        const ex = postMap.get(key);
        ex.kind = 'corner';
        ex.attachSide = 0;
        ex.sharedCount = (ex.sharedCount || 1) + 1;
        return ex;
      }
      const p = { x, z, y, rotY, kind, segId, attachSide, sharedCount: 1 };
      postMap.set(key, p);
      posts.push(p);
      return p;
    };

    let totalFenceLength = 0;
    let totalPanelCount = 0;
    let savedWallPosts = 0;
    let sharedCornerPosts = 0;

    const baseMetrics = {
      installMode,
      fenceHeight: round(H, 1),
      fenceHeightM: round(H / 1000, 2),
      maxPanelWidth: maxPanelW,
      mountMode,
      postSize: postW,
      postWall,
      postOuterRadius: round(Number(cfg.postOuterRadius != null ? cfg.postOuterRadius : 3.0), 2),
      postInnerRadius: round(Math.max(0.5, Number(cfg.postOuterRadius != null ? cfg.postOuterRadius : 3.0) - postWall), 2),
      postWeldRecess: round(postWeldRecess, 2),
      postTotalHeight: round(postTotalHeight, 1),
      postTubeLength: round(postTubeLength, 1),
      basePlateSize: cfg.basePlateSize,
      basePlateThick: cfg.basePlateThick,
      baseHoleSpacing: cfg.baseHoleSpacing,
      bottomClearance,
      spacerGap,
      thickness,
      bendRadius,
      outerBendRadius: round(bendRadius + thickness, 2),
      kFactor,
      reliefType: 'tear',
      cornerRipGap: cfg.cornerRipGap != null ? cfg.cornerRipGap : 0.5,
      flangeDepth,
      enableReturnLip,
      returnLip,
      frameMargin,
      autoCleanBorderHoles,
      minBorderAreaCm2,
      minBorderDimMm,
      holeFromEdge,
      holeFromFront,
      panelHoleDia: cfg.panelHoleDia,
      panelSlotTravel,
      ledHoleDia,
      ledHoleFromTop,
      postTopHole,
      postBottomHole,
      bendAllowance90: round(ba90, 3),
      bendDeduction90: round(bd90, 3),
      ossb90: round(ossb90, 3),
      wallHeight: cfg.wallHeight,
      wallThickness: cfg.wallThickness,
      copingHeight: cfg.copingHeight,
      copingOverhang: cfg.copingOverhang,
      wallEndOverhang: cfg.wallEndOverhang,
      balconyDepth: cfg.balconyDepth,
      balconySlabThick: cfg.balconySlabThick,
      stairWidth: cfg.stairWidth,
      finish: cfg.finish,
      patternId: String(pattern.id),
      patternName: pattern.name,
      dxfLayerMode: cfg.dxfLayerMode,
    };

    let wallSegCount = 0;

    for (const seg of poly.segments) {
      const Lseg = seg.length;
      const isWallSeg = seg.kind === 'wall';
      const isParapetSeg = seg.kind === 'parapet';
      const isMasonryOnly = isWallSeg || isParapetSeg;

      // Open ends & tip detection
      const startOpen = !seg.startConnected;
      const endOpen = !seg.endConnected;
      const startConnSeg = seg.startConnSegIdx >= 0 ? poly.segments[seg.startConnSegIdx] : null;
      const endConnSeg = seg.endConnSegIdx >= 0 ? poly.segments[seg.endConnSegIdx] : null;

      if (startOpen) {
        const lbl = isWallSeg
          ? `${seg.id} (Zid) — Početak`
          : (isParapetSeg
              ? `${seg.id} (Zidić) — Početak`
              : (seg.index === 0 ? `${seg.id} — Lijevi kraj` : `${seg.id} — Početak (kod prolaza)`));
        const isLeftTip = poly.leftTip && poly.leftTip.segIdx === seg.index && poly.leftTip.whichEnd === 'start';
        const isRightTip = poly.rightTip && poly.rightTip.segIdx === seg.index && poly.rightTip.whichEnd === 'start';
        openEnds.push({
          segIndex: seg.index,
          segId: seg.id,
          segKind: seg.kind,
          whichEnd: 'start',
          label: lbl,
          isWall: !isMasonryOnly && !!seg.raw.wallAtStart,
          x: seg.x0, z: seg.z0, y: seg.y0,
          outDirRad: seg.dirRad + Math.PI,
          canExtend: !!(isLeftTip || isRightTip),
          extendSide: isLeftTip ? 'left' : (isRightTip ? 'right' : null),
        });
      }
      if (endOpen) {
        const lbl = isWallSeg
          ? `${seg.id} (Zid) — Kraj zida`
          : (isParapetSeg
              ? `${seg.id} (Zidić) — Kraj zidića`
              : (seg.index === 0
                  ? `${seg.id} — Desni kraj`
                  : `${seg.id} — Otvoreni kraj (${seg.side === 'left' ? 'Lijevo' : 'Desno'})`));
        const isLeftTip = poly.leftTip && poly.leftTip.segIdx === seg.index && poly.leftTip.whichEnd === 'end';
        const isRightTip = poly.rightTip && poly.rightTip.segIdx === seg.index && poly.rightTip.whichEnd === 'end';
        openEnds.push({
          segIndex: seg.index,
          segId: seg.id,
          segKind: seg.kind,
          whichEnd: 'end',
          label: lbl,
          isWall: !isMasonryOnly && !!seg.raw.wallAtEnd,
          x: seg.x1, z: seg.z1, y: seg.y1,
          outDirRad: seg.dirRad,
          canExtend: !!(isLeftTip || isRightTip),
          extendSide: isLeftTip ? 'left' : (isRightTip ? 'right' : null),
        });
      }

      // Parametric Wall (kind === 'wall') or Bare Zidić (kind === 'parapet'): exact wallThickness, NO steel panels or posts!
      const defaultCopingW = (cfg.wallThickness || 150) + 2 * (cfg.copingOverhang || 25);
      const segCopingW = clamp(Number(seg.raw && seg.raw.copingWidth != null ? seg.raw.copingWidth : defaultCopingW), 100, 600);
      if (isMasonryOnly) {
        wallSegCount++;
        const startToFullWall = !!(startConnSeg && startConnSeg.kind === 'wall');
        const endToFullWall = !!(endConnSeg && endConnSeg.kind === 'wall');
        segResults.push({
          index: seg.index,
          id: seg.id,
          kind: seg.kind,
          length: round(Lseg, 1),
          copingWidth: round(segCopingW, 0),
          side: seg.side,
          turnDir: seg.turnDir,
          angleDeg: seg.angleDeg,
          gapMm: seg.gapMm,
          slopeDeg: 0,
          x0: seg.x0, z0: seg.z0, y0: seg.y0,
          x1: seg.x1, z1: seg.z1, y1: seg.y1,
          dirRad: seg.dirRad,
          startConnected: seg.startConnected,
          endConnected: seg.endConnected,
          startBent: seg.startConnected && seg.angleDeg < 179.5,
          endBent: !!(endConnSeg && endConnSeg.angleDeg < 179.5),
          startToWallSeg: !isWallSeg && startToFullWall,
          endToWallSeg: !isWallSeg && endToFullWall,
          startWall: false,
          endWall: false,
          RL: 0,
          panelCount: 0,
          totalNetPanelsW: 0,
          panelWidth: 0,
          panelHeight: round(panelHeight, 1),
          bayPitch: 0,
          panels: [],
          panelPart: null,
        });
        continue;
      }

      totalFenceLength += Lseg;

      // Fence<->Wall segment junctions:
      //  - DEFAULT (wallStartPost=false / wallEndPost=false): fence runs flush DO ZIDA (no post, 2× M8 wall anchors)
      //  - OPTIONAL (wallStartPost=true / wallEndPost=true): fence steps back from the wall by wallEndOverhang (75 mm,
      //    identical to start of zidić!) and terminates on a real 40×40 end post (single-sided 2× Ø8 holes)!
      //  - In BOTH modes, the segment's dimension L is measured strictly from zidić centerline to the wall face!
      const startToWallSeg = !!(startConnSeg && startConnSeg.kind === 'wall');
      const endToWallSeg = !!(endConnSeg && endConnSeg.kind === 'wall');
      const startInsetPost = startToWallSeg && !!seg.raw.wallStartPost;
      const endInsetPost = endToWallSeg && !!seg.raw.wallEndPost;
      const startWall = (startOpen && !!seg.raw.wallAtStart) || (startToWallSeg && !startInsetPost);
      const endWall = (endOpen && !!seg.raw.wallAtEnd) || (endToWallSeg && !endInsetPost);

      const ux = Math.cos(seg.dirRad);
      const uz = Math.sin(seg.dirRad);
      const tanSlope = Math.tan(seg.slopeDeg * DEG2RAD);
      const endOvMm = Math.max(40, Number(cfg.wallEndOverhang != null ? cfg.wallEndOverhang : (cfg.wallThickness || 150) * 0.5));

      if (startToWallSeg) {
        wallJoints.push({
          segIndex: seg.index,
          segId: seg.id,
          wallSegId: startConnSeg.id,
          whichEnd: 'start',
          usePost: startInsetPost,
          insetMm: endOvMm,
          x: seg.x0, z: seg.z0, y: seg.y0,
          dirRad: seg.dirRad,
          label: `${seg.id} ↔ ${startConnSeg.id}`,
        });
      }
      if (endToWallSeg) {
        wallJoints.push({
          segIndex: seg.index,
          segId: seg.id,
          wallSegId: endConnSeg.id,
          whichEnd: 'end',
          usePost: endInsetPost,
          insetMm: endOvMm,
          x: seg.x1, z: seg.z1, y: seg.y1,
          dirRad: seg.dirRad + Math.PI,
          label: `${seg.id} ↔ ${endConnSeg.id}`,
        });
      }

      const startHasPost = !startWall;
      const endHasPost = !endWall;
      if (startWall) savedWallPosts++;
      if (endWall) savedWallPosts++;

      // Exact SW panel division along this segment (with optional wall-inset post = same overhang as zidić start!)
      const startPostInset = startInsetPost ? endOvMm : 0;
      const endPostInset = endInsetPost ? endOvMm : 0;
      const bayGap = postW + 2 * spacerGap; // 40 mm (direct) or 100 mm (spacers)
      const startDed = startPostInset + (startHasPost ? (postW / 2 + spacerGap) : 0);
      const endDed = endPostInset + (endHasPost ? (postW / 2 + spacerGap) : 0);

      const effPanelSpan = Math.max(250, Lseg - startPostInset - endPostInset);
      const RL = effPanelSpan / (maxPanelW + bayGap);
      const LIM = Math.max(1, Math.ceil(RL - 1e-9));
      const midPostsCount = LIM - 1;
      const usedPostW = startDed + endDed + midPostsCount * bayGap;
      const SLIM = Math.max(180 * LIM, Lseg - usedPostW);
      const DLIM = SLIM / LIM;
      const PITCH = DLIM + bayGap;

      totalPanelCount += LIM;

      // Register start & end posts or wall mounts
      // attachSide: +1 = panel attaches on local +X face (start of segment), -1 = panel attaches on local -X face (end of segment)
      const postRotY = -seg.dirRad;
      if (startHasPost) {
        const px0 = seg.x0 + ux * startPostInset;
        const pz0 = seg.z0 + uz * startPostInset;
        const py0 = seg.y0 + startPostInset * tanSlope;
        const pKind = startInsetPost ? 'end' : (seg.startConnected ? 'corner' : 'end');
        addOrMergePost(px0, pz0, py0, postRotY, pKind, seg.id, +1);
      } else {
        wallMounts.push({
          x: seg.x0, z: seg.z0, y: seg.y0,
          dirRad: seg.dirRad, // points into the fence away from wall
          segId: seg.id,
          whichEnd: 'start',
          fromWallSeg: startToWallSeg,
        });
      }

      if (endHasPost) {
        const px1 = seg.x1 - ux * endPostInset;
        const pz1 = seg.z1 - uz * endPostInset;
        const py1 = seg.y1 - endPostInset * tanSlope;
        const pKind = endInsetPost ? 'end' : (seg.endConnected ? 'corner' : 'end');
        addOrMergePost(px1, pz1, py1, postRotY, pKind, seg.id, -1);
      } else {
        wallMounts.push({
          x: seg.x1, z: seg.z1, y: seg.y1,
          dirRad: seg.dirRad + Math.PI, // points into the fence away from wall
          segId: seg.id,
          whichEnd: 'end',
          fromWallSeg: endToWallSeg,
        });
      }

      // Register internal posts along this segment (panels on BOTH sides -> attachSide = 0)
      for (let mIdx = 1; mIdx <= midPostsCount; mIdx++) {
        const sPos = startDed + mIdx * DLIM + (mIdx - 0.5) * bayGap;
        addOrMergePost(
          seg.x0 + ux * sPos,
          seg.z0 + uz * sPos,
          seg.y0 + sPos * tanSlope,
          postRotY,
          'middle',
          seg.id,
          0
        );
      }

      // Build panel instances along this segment
      const panels = [];
      for (let k = 0; k < LIM; k++) {
        const s0 = startDed + k * (DLIM + bayGap);
        const s1 = s0 + DLIM;
        const sMid = (s0 + s1) / 2;
        panels.push({
          index: k,
          s0, s1, sMid,
          cx: seg.x0 + ux * sMid,
          cz: seg.z0 + uz * sMid,
          cyBase: seg.y0 + sMid * tanSlope,
          width: DLIM,
          height: panelHeight,
          slopeDeg: seg.slopeDeg,
          riseMm: DLIM * tanSlope,
        });
      }

      // Flat-pattern part for this segment's panels
      const patTag = /^\d+$/.test(String(pattern.id))
        ? `T${pattern.id}`
        : String(pattern.id).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10);
      const patHuman = pattern.id === 'puni'
        ? pattern.name
        : (pattern.kind === 'dxf_mm' ? pattern.name : `Tip ${pattern.id} (${pattern.name})`);
      const partId = poly.segments.length === 1
        ? `PANEL-${patTag}`
        : `${seg.id}-${patTag}`;
      const partLabel = poly.segments.length === 1
        ? `Ogradni panel — ${patHuman}`
        : `${seg.id} Panel ${patHuman} (${round(DLIM, 1)}×${round(panelHeight, 0)} mm${seg.slopeDeg ? `, ${seg.slopeDeg}°` : ''})`;

      const panelPart = buildPanelFlatPattern(baseMetrics, pattern, DLIM, panelHeight, LIM, partId, partLabel, seg.slopeDeg);
      sheetParts.push(panelPart);

      segResults.push({
        index: seg.index,
        id: seg.id,
        kind: 'fence',
        length: round(Lseg, 1),
        copingWidth: round(segCopingW, 0),
        side: seg.side,
        turnDir: seg.turnDir,
        angleDeg: seg.angleDeg,
        gapMm: seg.gapMm,
        slopeDeg: seg.slopeDeg,
        x0: seg.x0, z0: seg.z0, y0: seg.y0,
        x1: seg.x1, z1: seg.z1, y1: seg.y1,
        dirRad: seg.dirRad,
        startConnected: seg.startConnected,
        endConnected: seg.endConnected,
        startWall,
        endWall,
        startToWallSeg,
        endToWallSeg,
        startInsetPost,
        endInsetPost,
        RL: round(RL, 4),
        panelCount: LIM,
        totalNetPanelsW: round(SLIM, 2),
        panelWidth: round(DLIM, 2),
        panelHeight: round(panelHeight, 1),
        bayPitch: round(PITCH, 2),
        panels,
        panelPart,
      });
    }

    for (const p of posts) {
      if (p.kind === 'corner') sharedCornerPosts++;
    }

    const totalPostCount = posts.length;
    const endPostsCount = posts.filter(p => p.kind === 'end').length;
    const midAndCornerPostsCount = totalPostCount - endPostsCount;
    const wallMountCount = wallMounts.length;

    const basePlatePart = buildBasePlatePart(baseMetrics, totalPostCount);

    // 3. RUN 2D LASER SHEET NESTING ACROSS ALL SEGMENTS' PANELS!
    const nesting = global.SMF.Nesting.runNesting(sheetParts, {
      sheetFormat: cfg.sheetFormat,
      partSpacing: cfg.partSpacing,
      sheetMargin: cfg.sheetMargin,
      thickness,
    });

    // 4. EXACT BOM HARDWARE & MATERIALS (Multi-segment + Wall-Mount Aware!)
    const navojne13Qty = midAndCornerPostsCount * 2;
    const navojne10Qty = endPostsCount * 2;
    const zidnaSidraQty = wallMountCount * 2; // 2× M8 wall anchors directly through panel flange into wall!
    const sidreniPodQty = totalPostCount * 2;
    const maticeQty = navojne10Qty + navojne13Qty;
    const sajbeQty = maticeQty + zidnaSidraQty;
    const kapiceQty = sidreniPodQty + navojne10Qty + navojne13Qty + zidnaSidraQty;
    const distanceQty = mountMode === 'spacers'
      ? (midAndCornerPostsCount * 4 + endPostsCount * 2)
      : 0;

    const tubeAreaM2 = ((postW * postW) - Math.pow(postW - 2 * postWall, 2)) / 1e6;
    const tubeKgPerM = tubeAreaM2 * STEEL_DENSITY_KG_M3;
    const totalTubeLenM = (totalPostCount * postTubeLength) / 1000;
    const totalTubeWeightKg = totalTubeLenM * tubeKgPerM;
    const tubeBars6m = totalPostCount > 0 ? Math.ceil(totalTubeLenM / 5.7) : 0;

    const hardwareBom = [];
    for (const sp of sheetParts) {
      hardwareBom.push({
        code: sp.id,
        name: `${sp.name} (${sp.panelW}×${sp.panelH}×${flangeDepth} mm, t=${thickness} mm)`,
        qty: sp.qty,
        unit: 'kom',
        detail: `Razvijeno: ${sp.width}×${sp.height} mm`,
        weightKg: sp.totalWeightKg,
      });
    }
    if (totalPostCount > 0) {
      const midOnlyCount = Math.max(0, totalPostCount - endPostsCount - sharedCornerPosts);
      const postKindParts = [];
      if (endPostsCount > 0) postKindParts.push(`${endPostsCount} krajnji (2×Ø8 jednostrano)`);
      if (midOnlyCount > 0) postKindParts.push(`${midOnlyCount} srednji (4×Ø8 prolazno)`);
      if (sharedCornerPosts > 0) postKindParts.push(`${sharedCornerPosts} kutni`);
      hardwareBom.push(
        { code: 'STUP-40', name: `Čelični stup ${postW}×${postW}×${postWall} mm — otvorena cijev (IGES L=${round(postTubeLength, 0)} mm, H−${postWeldRecess} mm za var odozdo, vrh zatvoren u ravnini)`, qty: totalPostCount, unit: 'kom', detail: `${round(totalTubeLenM, 2)} m (${tubeBars6m}× 6m) · ${postKindParts.join(' + ')}${savedWallPosts ? ` · −${savedWallPosts} na zid` : ''}`, weightKg: round(totalTubeWeightKg, 1), isTubeRow: true },
        { code: 'STOPA-4', name: `Osmerokutna stopa ${cfg.basePlateSize}×${cfg.basePlateSize}×${cfg.basePlateThick} mm (R10, otvor ${round(postW + 0.2, 1)}×${round(postW + 0.2, 1)} R1.5 + 2× Ø8 @ ${cfg.baseHoleSpacing} mm)`, qty: totalPostCount, unit: 'kom', detail: `Laserski rezani čelik ${cfg.basePlateThick} mm · var odozdo ${postWeldRecess} mm`, weightKg: basePlatePart.totalWeightKg },
      );
    }
    if (distanceQty > 0) {
      hardwareBom.push({ code: 'DIST-30', name: `Distanca Ø30×${spacerLength}×2 mm`, qty: distanceQty, unit: 'kom', detail: 'Odstojnici panel–stup', weightKg: round(distanceQty * 0.045, 2) });
    }
    if (navojne13Qty > 0) {
      hardwareBom.push({ code: 'NAV-13', name: 'Navojna šipka M8 × 13 cm (srednji / kutni stupovi)', qty: navojne13Qty, unit: 'kom', detail: `${midAndCornerPostsCount} stupova × 2`, weightKg: round(navojne13Qty * 0.045, 2) });
    }
    if (navojne10Qty > 0) {
      hardwareBom.push({ code: 'NAV-10', name: 'Vijak / pričvršćenje M8 (krajnji stup — samo sa strane panela, bez rupe izvana)', qty: navojne10Qty, unit: 'kom', detail: `${endPostsCount} krajnjih stupova × 2 (jednostrane rupe)`, weightKg: round(navojne10Qty * 0.035, 2) });
    }
    if (zidnaSidraQty > 0) {
      hardwareBom.push({ code: 'ZID-M8', name: 'Zidni sidreni vijak M8 (direktna montaža panela na zid)', qty: zidnaSidraQty, unit: 'kom', detail: `${wallMountCount} krajeva na zid × 2 (bez stupa)`, weightKg: round(zidnaSidraQty * 0.055, 2) });
    }
    if (sidreniPodQty > 0) {
      hardwareBom.push({ code: 'SID-M8', name: 'Sidreni vijak M8 (ankeri za stopu stupa)', qty: sidreniPodQty, unit: 'kom', detail: `${totalPostCount} stopa × 2`, weightKg: round(sidreniPodQty * 0.05, 2) });
    }
    hardwareBom.push(
      { code: 'MAT-M8', name: 'Matica M8 (pocinčana / inox)', qty: maticeQty, unit: 'kom', detail: 'Navojne 13cm + 10cm', weightKg: round(maticeQty * 0.008, 2) },
      { code: 'SAJ-M8', name: 'Podloška / Šajba M8', qty: sajbeQty, unit: 'kom', detail: 'Matice + zidna sidra', weightKg: round(sajbeQty * 0.004, 2) },
      { code: 'KAP-M8', name: 'Zaštitna kapica za matice M8', qty: kapiceQty, unit: 'kom', detail: 'Svi vidljivi spojevi', weightKg: round(kapiceQty * 0.003, 2) },
    );

    // 5. TOTAL METRICS & PRICING
    const totalPanelsWeightKg = sheetParts.reduce((s, p) => s + p.totalWeightKg, 0);
    const totalPanelsCutMm = sheetParts.reduce((s, p) => s + p.cutLengthMm * p.qty, 0);
    const totalPanelsPierces = sheetParts.reduce((s, p) => s + p.piercesPerPc * p.qty, 0);
    const totalPanelsBends = sheetParts.reduce((s, p) => s + p.bendsPerPc * p.qty, 0);
    const totalPanelsSurfaceM2 = sheetParts.reduce((s, p) => s + ((p.netAreaMm2 / 1e6) * 2) * p.qty, 0);

    const totalCutLengthM = round((totalPanelsCutMm + basePlatePart.cutLengthMm * totalPostCount) / 1000, 1);
    const totalPierces = totalPanelsPierces + basePlatePart.piercesPerPc * totalPostCount;
    const totalBends = totalPanelsBends;
    const netSteelWeightKg = round(totalPanelsWeightKg + totalTubeWeightKg + basePlatePart.totalWeightKg, 1);
    const grossSteelWeightKg = round((nesting ? nesting.grossWeightKg : totalPanelsWeightKg * 1.2) + totalTubeWeightKg * 1.08 + basePlatePart.totalWeightKg * 1.15, 1);

    const postSurfaceM2 = (4 * (postW / 1000) * (postTubeLength / 1000)) * totalPostCount;
    const totalSurfaceM2 = round(totalPanelsSurfaceM2 + postSurfaceM2, 2);

    const finishObj = FINISH_CATALOG[cfg.finish] || FINISH_CATALOG.ral7016;
    const cc = Object.assign({}, DEFAULT_CONFIG.costCfg, cfg.costCfg || {});
    const thickFactor = Math.pow(thickness / 2.0, 0.75);

    // 1. Non-laser production costs (material, bending, post welding, hardware, coating, prep)
    const sheetSteelCost = round((nesting ? nesting.grossWeightKg : totalPanelsWeightKg * 1.2) * (Number(cc.steelPerKg) || 1.65), 2);
    const postTubeCost = round(totalTubeWeightKg * 1.08 * (Number(cc.tubePerKg) || 1.95) + basePlatePart.totalWeightKg * 1.15 * (Number(cc.steelPerKg) || 1.65), 2);
    const bendCost = round(totalBends * (Number(cc.bendPerOp) || 1.85), 2);
    const weldPostCost = round(totalPostCount * (Number(cc.weldPerPost) || 11.0), 2);
    const hardwareCost = round(totalPostCount * 1.2 + (navojne13Qty + navojne10Qty) * 1.1 + (sidreniPodQty + zidnaSidraQty) * 1.4 + (maticeQty + sajbeQty + kapiceQty) * 0.25 + distanceQty * 1.6, 2);
    const finishCost = round(totalSurfaceM2 * finishObj.eurPerM2, 2);
    const fenceSegCount = segResults.filter(s => s.kind === 'fence').length;
    const setupCost = round((Number(cc.setupBase) || 45) + Math.max(0, fenceSegCount - 1) * 10, 2);
    const nonLaserCost = round(sheetSteelCost + postTubeCost + bendCost + weldPostCost + hardwareCost + finishCost + setupCost, 2);

    // 2. Client offer price baseline (preserved identically to the Euro — Nije u sustavu PDV-a, 25% kept in profit)
    const legacyLaserBase = totalCutLengthM * (0.85 * thickFactor) + totalPierces * 0.04;
    const legacyBaseCost = sheetSteelCost + postTubeCost + legacyLaserBase + bendCost + weldPostCost + hardwareCost + finishCost + setupCost;
    const baseMarginPrice = Math.round(legacyBaseCost * 1.42);
    const priceTotal = baseMarginPrice + Math.round(baseMarginPrice * 0.25);

    // 3. Separate Outsource 3 kW Fiber Laser (Nitrogen N2) Cost & Physics-Based Vendor Profit Model
    const effOutsourceRateM = round((Number(cc.laserOutsourcePerM2mm) || 1.25) * thickFactor, 2);
    const sheetsUsedCount = nesting ? (nesting.totalSheets || 1) : 1;
    const laserOutsourceCutCost = round(totalCutLengthM * effOutsourceRateM, 2);
    const laserOutsourcePierceCost = round(totalPierces * (Number(cc.laserOutsourcePierce) || 0.05), 2);
    const laserOutsourceSetupCost = round((Number(cc.laserOutsourceSetup) || 25) + sheetsUsedCount * (Number(cc.laserOutsourcePerSheet) || 5), 2);
    const laserOutsourceTotal = round(laserOutsourceCutCost + laserOutsourcePierceCost + laserOutsourceSetupCost, 2);

    // 3 kW Fiber Laser + High-Pressure Nitrogen (12-16 bar) real cutting physics:
    // Effective decorative-pattern speed (m/min) & N2 gas flow (m³/h) by steel thickness
    const effSpeedMPerMin = thickness <= 1.6 ? 7.0 : (thickness <= 2.1 ? 5.2 : (thickness <= 2.6 ? 3.8 : 2.8));
    const n2FlowM3PerH = thickness <= 1.6 ? 26 : (thickness <= 2.1 ? 32 : (thickness <= 2.6 ? 38 : 45));
    const beamOnMin = (totalCutLengthM / effSpeedMPerMin) + (totalPierces * 0.6 / 60);
    const handleMin = sheetsUsedCount * 2.5 + 10; // sheet load/unload + CypCut CAM prep
    const laserEstMinutes = Math.max(8, Math.round(beamOnMin + handleMin));

    // Real operating cost for the 3 kW N2 laser subcontractor:
    const n2VolumeM3 = round((beamOnMin / 60) * n2FlowM3PerH, 1);
    const n2Rate = Math.max(0.1, Number(cc.n2PricePerM3 != null ? cc.n2PricePerM3 : 0.95));
    const vendorN2Cost = round(n2VolumeM3 * n2Rate, 2);
    // Electricity (~12 kW cutting @ 0.20 €/kWh = 2.4 €/h) + nozzles/protective lens (~3.6 €/h)
    const vendorPowerWearCost = round((beamOnMin / 60) * 6.0 + (handleMin / 60) * 1.5, 2);
    // 3 kW machine depreciation + maintenance + operator bruto + workshop overhead
    const hourlyOh = Math.max(15, Number(cc.vendorHourlyOverhead != null ? cc.vendorHourlyOverhead : 38));
    const vendorMachineLaborCost = round(((beamOnMin + handleMin) / 60) * hourlyOh, 2);

    const laserVendorRealCost = round(vendorN2Cost + vendorPowerWearCost + vendorMachineLaborCost, 2);
    const laserVendorProfit = round(laserOutsourceTotal - laserVendorRealCost, 2);
    const vendorProfitPct = laserOutsourceTotal > 0 ? round((laserVendorProfit / laserOutsourceTotal) * 100, 1) : 0;

    // 4. Your Total Cost & Pure Profit (with outsourced 3 kW N2 laser vs own 3 kW N2 laser)
    const totalCostWithOutsourceLaser = round(nonLaserCost + laserOutsourceTotal, 2);
    const profitEur = round(priceTotal - totalCostWithOutsourceLaser, 2);
    const profitMarginOnRevenuePct = priceTotal > 0 ? round((profitEur / priceTotal) * 100, 1) : 0;
    const profitWithOwnLaserEur = round(priceTotal - (nonLaserCost + laserVendorRealCost), 2);

    const vatAmount = 0;
    const priceNet = priceTotal;
    const priceGross = priceTotal;
    const pricePerMeter = round(priceTotal / Math.max(0.5, totalFenceLength / 1000), 1);
    const pricePerMeterGross = pricePerMeter;

    const firstSeg = segResults[0];
    const removedBorderHolesTotal = sheetParts.reduce((s, p) => s + (p.removedBorderHoles || 0) * p.qty, 0);
    const removedBorderHolesPerPanel = sheetParts[0] ? (sheetParts[0].removedBorderHoles || 0) : 0;
    const metrics = Object.assign({}, baseMetrics, {
      totalLength: round(totalFenceLength, 1),
      totalLengthM: round(totalFenceLength / 1000, 2),
      segmentCount: segResults.filter(s => s.kind === 'fence').length,
      wallSegmentCount: wallSegCount,
      gapCount: poly.gaps.length,
      RL: firstSeg.RL,
      panelCount: totalPanelCount,
      postCount: totalPostCount,
      sharedCornerPosts,
      savedWallPosts,
      wallMountCount,
      totalNetPanelsW: firstSeg.totalNetPanelsW,
      panelWidth: firstSeg.panelWidth,
      panelHeight: round(panelHeight, 1),
      bayPitch: firstSeg.bayPitch,
      removedBorderHoles: removedBorderHolesTotal,
      removedBorderHolesPerPanel,
      patternIsDxf: pattern.kind === 'dxf_mm',
    });

    const allParts = totalPostCount > 0 ? [...sheetParts, basePlatePart] : [...sheetParts];

    return {
      cfg,
      metrics,
      pattern,
      segments: segResults,
      posts,
      wallMounts,
      wallJoints,
      openEnds,
      corners: poly.corners || [],
      gaps: poly.gaps,
      bounds: poly.bounds,
      parts: allParts,
      sheetParts,
      panelPart: sheetParts[0],
      basePlatePart,
      nesting,
      hardwareBom,
      quote: {
        inVatSystem: false,
        netWeightKg: netSteelWeightKg,
        grossWeightKg: grossSteelWeightKg,
        totalTubeLenM: round(totalTubeLenM, 2),
        tubeBars6m,
        totalCutLengthM,
        totalPierces,
        totalBends,
        totalSurfaceM2,
        finishLabel: finishObj.labelHr,
        // Detailed cost breakdown
        sheetSteelCost,
        postTubeCost,
        bendCost,
        weldPostCost,
        hardwareCost,
        finishCost,
        setupCost,
        nonLaserCost,
        // Outsource 3 kW N2 laser service breakdown
        effOutsourceRateM,
        effSpeedMPerMin,
        beamOnMin: round(beamOnMin, 1),
        handleMin: round(handleMin, 1),
        n2VolumeM3,
        n2Rate,
        vendorN2Cost,
        vendorPowerWearCost,
        vendorMachineLaborCost,
        laserOutsourceCutCost,
        laserOutsourcePierceCost,
        laserOutsourceSetupCost,
        laserOutsourceTotal,
        laserVendorProfitPct: vendorProfitPct,
        laserVendorRealCost,
        laserVendorProfit,
        laserEstMinutes,
        // Totals & profit
        productionCost: Math.round(totalCostWithOutsourceLaser),
        totalCostWithOutsourceLaser,
        profitEur,
        profitMarginOnRevenuePct,
        profitWithOwnLaserEur,
        priceTotal,
        priceNet,
        vatAmount,
        priceGross,
        pricePerMeter,
        pricePerMeterGross,
      },
    };
  }

  global.SMF = global.SMF || {};
  global.SMF.Math = {
    INSTALL_MODES,
    DEFAULT_CONFIG,
    FINISH_CATALOG,
    computeFenceModel,
    scalePatternLoops,
    round,
  };
})(window);
