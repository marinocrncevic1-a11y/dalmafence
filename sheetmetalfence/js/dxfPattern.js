/* ============================================================================
 * dxfPattern.js — DALMAFENCE Public DXF Pattern Importer, Uniform Scaler,
 * Center-Aligner, Exact Rectangle Clipper & Smart Border-Hole Auto-Filter
 *
 * Rules enforced on every DXF pattern (built-in Dezen 1 & user-uploaded DXFs):
 *  1. Uniform (proportional) scale so pattern width >= 2000 mm AND height >= 1000 mm
 *     (and if a panel opening is even larger, scales uniformly to cover it).
 *  2. Exact midpoint alignment: pattern center (0,0) -> frame window center.
 *  3. Exact Sutherland-Hodgman clip to the 40 mm frame window (cutW x cutH)
 *     and merge with the 40 mm solid frame (zero double lines, zero overhangs).
 *  4. Smart auto-filter for tiny edge-clipped remnants along the 40 mm border:
 *     automatically removes border-touching chips with area < minBorderAreaCm2
 *     (default 18 cm2) OR min dimension < minBorderDimMm (default 25 mm).
 * ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'dalmafence_custom_dxf_patterns_v1';

  // Exact 50-void uniformly scaled (x1.041667 -> 2041.67 x 1000.0 mm) geometry from user's dezen_1.DXF
  const BUILTIN_DEZEN_1 = {
    id: 'dxf-1',
    name: 'Dezen 1 (DXF)',
    descHr: 'Geometrijski poligoni (stvarni DXF · 4 cm okvir)',
    kind: 'dxf_mm',
    rawW: 1960,
    rawH: 960,
    w: 2041.67,
    h: 1000.0,
    holesMm: [
      [[1020.83,197.92],[895.69,61.9],[837.36,156.09],[911.99,230.92],[1020.83,242.46]],
      [[1020.83,-56.82],[939.16,-9.31],[1020.83,53.11]],
      [[1020.83,-208.36],[843.93,-82.01],[891.55,-35.34],[1020.83,-160.07]],
      [[1020.83,-444.26],[881.41,-477.31],[1020.83,-372.02]],
      [[1020.83,328.43],[889.35,280.38],[859.84,365.07],[949.5,480.0],[1020.83,461.55]],
      [[653.69,-97.94],[947.76,-258.25],[679.74,-332.05]],
      [[920.28,-345.42],[778.35,-496.19],[737.89,-495.04],[713.74,-384.12]],
      [[869.88,500.0],[800.25,452.6],[637.22,492.33],[805.84,500.0]],
      [[654.75,-26.74],[665.23,123.57],[805.1,101.39],[833.88,17.27],[769.66,-78.51]],
      [[754.27,192.03],[440.26,200.95],[559.21,305.77],[791.44,271.92]],
      [[298.22,500.0],[460.54,489.45],[764.8,379.41],[689.73,357.44],[340.93,374.88],[260.71,500.0]],
      [[634.34,-413.3],[672.5,-494.32],[559.21,-475.84]],
      [[558.22,-144.1],[612.77,-274.67],[488.87,-186.17]],
      [[463.77,124.99],[600.3,137.08],[598.61,-1.36]],
      [[581.99,-375.49],[526.12,-438.88],[391.85,-342.15],[452.61,-232.97]],
      [[542.63,-80.45],[438.0,-155.45],[367.61,-87.54],[494.24,21.07]],
      [[356.96,-496.19],[366.93,-392.97],[468.54,-494.3]],
      [[443.32,300.38],[180.28,19.3],[123.94,185.87],[197.61,242.9],[384.12,297.96]],
      [[186.09,-22.66],[368.76,137.51],[428.72,81.07],[322.25,-71.94]],
      [[407.01,-200.28],[356.96,-288.75],[272.57,-197.51],[336.5,-133.4]],
      [[-18.01,-244.53],[21.18,-171.39],[238.19,-221.03],[322.25,-329.63],[184.35,-359.19]],
      [[188.72,-472.51],[191.72,-417.0],[309.51,-385.98],[298.94,-495.47]],
      [[291.42,-105.1],[244.13,-176.97],[103.25,-147.63],[176.31,-59.43]],
      [[272.57,338.97],[156.61,307.11],[225.39,438.4]],
      [[76.69,500.0],[168.13,489.52],[134.55,392.36],[51.86,500.0]],
      [[64.48,-136.18],[-57.14,-21.99],[51.94,153.0],[139.99,-7.63]],
      [[-11.08,-491.88],[-78.08,-282.24],[98.83,-411.11],[111.23,-462.17]],
      [[-137.67,500.0],[1.84,462.09],[101.97,330.04],[84.71,280.57],[-107.09,328.13],[-148.41,500.0]],
      [[28.11,236.97],[-86.01,22.94],[-145.96,251.64]],
      [[-95.72,-212.19],[-237.33,-173.99],[-258.68,-88.47],[-83.79,-65.2],[-19.68,-142.04]],
      [[-256.65,-461.1],[-127.92,-324.42],[-90.08,-495.47]],
      [[-238.62,-37.33],[-323.9,165.56],[-205.49,243.12],[-128.96,-32.86]],
      [[-481.27,-411.85],[-318.11,-263.29],[-145.96,-268.64],[-393.88,-453.76]],
      [[-336.39,500.0],[-217.55,482.71],[-233.22,340.87],[-344.33,414.01],[-357.36,500.0]],
      [[-433.76,200.95],[-399.27,374.88],[-259.26,256.14]],
      [[-300.82,-13.17],[-315.05,-102.54],[-405.84,0.11],[-363.45,109.79]],
      [[-577.72,-38.89],[-461.05,-46.78],[-330.77,-177.7],[-424.15,-241.65]],
      [[-584.25,19.3],[-468.2,168.09],[-399.31,140.0],[-471.77,36.05]],
      [[-425.93,500.0],[-416.8,446.31],[-544.23,395.68],[-707.71,381.26],[-707.04,468.74],[-451.93,500.0]],
      [[-640.43,-477.68],[-571.81,-420.72],[-436.23,-494.37]],
      [[-458.12,370.6],[-544.23,166.78],[-599.12,111.12],[-650.47,290.26]],
      [[-475.83,-269.63],[-582.04,-352.38],[-531.59,-207.04]],
      [[-572.56,-170.93],[-637.4,-329.63],[-688.2,-177.69],[-620.9,-106.76]],
      [[-822.27,-388.94],[-658.5,-411.35],[-701.7,-474.95],[-781.55,-480.65]],
      [[-978.06,216.13],[-754.93,248.64],[-675.48,68.12]],
      [[-975.41,146.04],[-713.09,-40.46],[-722.19,-124.47],[-824.06,-97.94]],
      [[-748.86,-175.08],[-751.44,-340.99],[-883.79,-296.31],[-828.26,-164.07]],
      [[-987.23,270.69],[-925.03,474.05],[-797.11,499.16],[-820.83,350.47]],
      [[-925.35,-368.5],[-855.3,-480.71],[-967.23,-455.5],[-999.46,-345.08]],
      [[-889.3,-173.45],[-996.98,-292.78],[-973.96,-7.63]],
    ],
  };

  function signedArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      a += x1 * y2 - x2 * y1;
    }
    return 0.5 * a;
  }

  function polyArea(pts) { return Math.abs(signedArea(pts)); }

  function polyBounds(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  }

  function pointInPoly(pt, poly) {
    let inside = false;
    const [px, py] = pt;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  // Exact Sutherland-Hodgman polygon clip against axis-aligned rectangle [x0..x1] x [y0..y1]
  function clipPolyToRect(pts, x0, y0, x1, y1) {
    if (!pts || pts.length < 3) return [];
    const edges = [
      { inside: (p) => p[0] >= x0, isect: (a, b) => { const t = (x0 - a[0]) / ((b[0] - a[0]) || 1e-12); return [x0, a[1] + t * (b[1] - a[1])]; } },
      { inside: (p) => p[0] <= x1, isect: (a, b) => { const t = (x1 - a[0]) / ((b[0] - a[0]) || 1e-12); return [x1, a[1] + t * (b[1] - a[1])]; } },
      { inside: (p) => p[1] >= y0, isect: (a, b) => { const t = (y0 - a[1]) / ((b[1] - a[1]) || 1e-12); return [a[0] + t * (b[0] - a[0]), y0]; } },
      { inside: (p) => p[1] <= y1, isect: (a, b) => { const t = (y1 - a[1]) / ((b[1] - a[1]) || 1e-12); return [a[0] + t * (b[0] - a[0]), y1]; } },
    ];
    let cur = pts;
    for (const ed of edges) {
      const out = [];
      if (!cur.length) return [];
      let prev = cur[cur.length - 1];
      let prevIn = ed.inside(prev);
      for (let i = 0; i < cur.length; i++) {
        const p = cur[i];
        const pIn = ed.inside(p);
        if (pIn) {
          if (!prevIn) out.push(ed.isect(prev, p));
          out.push(p);
        } else if (prevIn) {
          out.push(ed.isect(prev, p));
        }
        prev = p;
        prevIn = pIn;
      }
      cur = out;
    }
    // Deduplicate consecutive near-identical vertices
    const clean = [];
    for (const p of cur) {
      const last = clean[clean.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.05) {
        clean.push([+p[0].toFixed(3), +p[1].toFixed(3)]);
      }
    }
    if (clean.length > 1 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) <= 0.05) {
      clean.pop();
    }
    return clean.length >= 3 ? clean : [];
  }

  /**
   * Center-aligns a mm-space DXF pattern on the panel's 40 mm frame window,
   * uniformly scales up if the window exceeds the pattern size, clips every hole
   * cleanly to the window, and applies the smart small-border-hole auto-filter!
   */
  function clipPatternToWindow(pattern, panelW, panelH, frameMargin, filterOpts) {
    const mx = Math.min(frameMargin, panelW * 0.15);
    const my = Math.min(frameMargin, panelH * 0.15);
    const cutW = Math.max(40, panelW - 2 * mx);
    const cutH = Math.max(40, panelH - 2 * my);
    const hw = cutW * 0.5, hh = cutH * 0.5;
    const faceCx = panelW * 0.5, faceCy = panelH * 0.5;

    const minAreaMm2 = Math.max(0, Number(filterOpts && filterOpts.minBorderAreaCm2 != null ? filterOpts.minBorderAreaCm2 : 18)) * 100.0;
    const minDimMm = Math.max(0, Number(filterOpts && filterOpts.minBorderDimMm != null ? filterOpts.minBorderDimMm : 25));
    const filterEnabled = !(filterOpts && filterOpts.enabled === false);

    // If panel window is larger than the >=2000x1000 pattern, scale up uniformly so it always covers!
    const patW = Math.max(100, pattern.w || 2000);
    const patH = Math.max(100, pattern.h || 1000);
    const extraScale = Math.max(1.0, cutW / patW, cutH / patH);

    const loopsLocal = [];
    let removedCount = 0;
    let totalBeforeFilter = 0;

    for (const rawHole of (pattern.holesMm || [])) {
      const scaled = extraScale > 1.0001
        ? rawHole.map(([x, y]) => [x * extraScale, y * extraScale])
        : rawHole;
      const clipped = clipPolyToRect(scaled, -hw, -hh, hw, hh);
      if (clipped.length < 3) continue;
      const area = polyArea(clipped);
      if (area < 15.0) continue; // ignore numerical zero-area sliver
      totalBeforeFilter++;

      // Check if this hole touches the 40 mm frame border (created/clipped by the frame!)
      const touchesBorder = clipped.some(([x, y]) =>
        Math.abs(Math.abs(x) - hw) < 0.35 || Math.abs(Math.abs(y) - hh) < 0.35
      );
      if (filterEnabled && touchesBorder) {
        const b = polyBounds(clipped);
        if (area < minAreaMm2 || Math.min(b.w, b.h) < minDimMm) {
          removedCount++;
          continue;
        }
      }

      // Shift centered [-hw..+hw, -hh..+hh] into panel-face local [0..panelW, 0..panelH]
      loopsLocal.push(clipped.map(([x, y]) => [+(faceCx + x).toFixed(2), +(faceCy + y).toFixed(2)]));
    }

    return {
      loopsLocal,
      removedCount,
      keptCount: loopsLocal.length,
      totalBeforeFilter,
      scaleApplied: extraScale,
    };
  }

  /* ==================== PURE-JS ASCII DXF PARSER & POLYGONIZER ==================== */
  function parseDxfPattern(dxfText, patternName) {
    const rawLines = String(dxfText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const pairs = [];
    for (let i = 0; i + 1 < rawLines.length; i += 2) {
      pairs.push([rawLines[i].trim(), rawLines[i + 1].trim()]);
    }

    // Locate ENTITIES section
    let idx = 0;
    while (idx < pairs.length && !(pairs[idx][0] === '2' && pairs[idx][1] === 'ENTITIES')) idx++;
    idx++;

    const segments = [];    // [[x1,y1],[x2,y2]]
    const directLoops = []; // already-closed polygons (CIRCLE, closed LWPOLYLINE)

    function sampleArc(cx, cy, r, a0Deg, a1Deg) {
      let d = a1Deg - a0Deg;
      while (d <= 0) d += 360;
      const n = Math.max(6, Math.min(32, Math.ceil(d / 15)));
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const a = (a0Deg + d * (k / n)) * (Math.PI / 180);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      for (let k = 0; k < pts.length - 1; k++) segments.push([pts[k], pts[k + 1]]);
    }

    function addBulgeSeg(p1, p2, bulge) {
      if (!bulge || Math.abs(bulge) < 1e-4) {
        segments.push([p1, p2]);
        return;
      }
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
      const chord = Math.hypot(dx, dy);
      if (chord < 1e-4) return;
      const theta = 4 * Math.atan(bulge);
      const r = Math.abs(chord / (2 * Math.sin(theta / 2)));
      const h = (chord / 2) / Math.tan(theta / 2);
      const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
      const nx = -dy / chord, ny = dx / chord;
      const cx = mx + nx * h, cy = my + ny * h;
      const a0 = Math.atan2(p1[1] - cy, p1[0] - cx);
      const steps = Math.max(4, Math.min(20, Math.ceil(Math.abs(theta) / 0.25)));
      let prev = p1;
      for (let k = 1; k <= steps; k++) {
        const a = a0 + theta * (k / steps);
        const cur = k === steps ? p2 : [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        segments.push([prev, cur]);
        prev = cur;
      }
    }

    while (idx < pairs.length) {
      const [code, val] = pairs[idx];
      if (code === '0' && val === 'ENDSEC') break;
      if (code !== '0') { idx++; continue; }

      const etype = val;
      idx++;
      const fields = [];
      while (idx < pairs.length && pairs[idx][0] !== '0') {
        fields.push(pairs[idx]);
        idx++;
      }

      if (etype === 'LINE') {
        let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
        for (const [c, v] of fields) {
          if (c === '10') x1 = parseFloat(v);
          else if (c === '20') y1 = parseFloat(v);
          else if (c === '11') x2 = parseFloat(v);
          else if (c === '21') y2 = parseFloat(v);
        }
        if (Math.hypot(x2 - x1, y2 - y1) > 0.05) segments.push([[x1, y1], [x2, y2]]);
      } else if (etype === 'CIRCLE') {
        let cx = 0, cy = 0, r = 0;
        for (const [c, v] of fields) {
          if (c === '10') cx = parseFloat(v);
          else if (c === '20') cy = parseFloat(v);
          else if (c === '40') r = parseFloat(v);
        }
        if (r > 0.5) {
          const pts = [];
          const n = 24;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2;
            pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
          }
          directLoops.push(pts);
        }
      } else if (etype === 'ARC') {
        let cx = 0, cy = 0, r = 0, a0 = 0, a1 = 0;
        for (const [c, v] of fields) {
          if (c === '10') cx = parseFloat(v);
          else if (c === '20') cy = parseFloat(v);
          else if (c === '40') r = parseFloat(v);
          else if (c === '50') a0 = parseFloat(v);
          else if (c === '51') a1 = parseFloat(v);
        }
        if (r > 0.2) sampleArc(cx, cy, r, a0, a1);
      } else if (etype === 'LWPOLYLINE') {
        let closed = false;
        const verts = [];
        let curV = null;
        for (const [c, v] of fields) {
          if (c === '70') closed = (parseInt(v, 10) & 1) === 1;
          else if (c === '10') { curV = { x: parseFloat(v), y: 0, b: 0 }; verts.push(curV); }
          else if (c === '20' && curV) curV.y = parseFloat(v);
          else if (c === '42' && curV) curV.b = parseFloat(v);
        }
        const hasBulge = verts.some(v => Math.abs(v.b) > 1e-4);
        if (closed && !hasBulge && verts.length >= 3) {
          directLoops.push(verts.map(v => [v.x, v.y]));
        } else if (verts.length >= 2) {
          const lim = closed ? verts.length : verts.length - 1;
          for (let k = 0; k < lim; k++) {
            const a = verts[k], b = verts[(k + 1) % verts.length];
            addBulgeSeg([a.x, a.y], [b.x, b.y], a.b);
          }
        }
      } else if (etype === 'SPLINE') {
        const ctrl = [];
        let curP = null;
        for (const [c, v] of fields) {
          if (c === '10') { curP = [parseFloat(v), 0]; ctrl.push(curP); }
          else if (c === '20' && curP) curP[1] = parseFloat(v);
        }
        for (let k = 0; k + 1 < ctrl.length; k++) {
          if (Math.hypot(ctrl[k + 1][0] - ctrl[k][0], ctrl[k + 1][1] - ctrl[k][1]) > 0.05) {
            segments.push([ctrl[k], ctrl[k + 1]]);
          }
        }
      }
    }

    // Stitch open LINE/ARC segments into closed loops by endpoint snapping (0.25 mm tol)
    const stitchedLoops = stitchSegmentsIntoLoops(segments, 0.25);
    const allPolys = [...directLoops, ...stitchedLoops].filter(lp => lp.length >= 3 && polyArea(lp) > 2.0);
    if (!allPolys.length) {
      throw new Error('U DXF fajlu nisu pronađene zatvorene konture (LINE/LWPOLYLINE/ARC/CIRCLE).');
    }

    // Overall bounding box & midpoint of the entire raw DXF pattern
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const lp of allPolys) {
      for (const [x, y] of lp) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    const rawW = maxX - minX, rawH = maxY - minY;
    if (rawW < 5 || rawH < 5) throw new Error('DXF dezen ima premale dimenzije.');
    const rawCx = (minX + maxX) * 0.5, rawCy = (minY + maxY) * 0.5;

    // Classify outer frame vs cutout holes:
    // If the largest polygon covers >= 75% of bbox area (or contains >= 2 other polygons), it is the outer sheet boundary -> drop it!
    allPolys.sort((a, b) => polyArea(b) - polyArea(a));
    const largest = allPolys[0];
    const largestArea = polyArea(largest);
    let containsCount = 0;
    for (let i = 1; i < allPolys.length; i++) {
      if (pointInPoly(allPolys[i][0], largest)) containsCount++;
    }
    let holePolys;
    if (allPolys.length > 1 && (containsCount >= 1 || largestArea > rawW * rawH * 0.55)) {
      // Check if outer boundary itself has perimeter indentations (like dezen_1.DXF top/right dents!)
      const dents = extractPerimeterDents(largest, minX, minY, maxX, maxY);
      holePolys = [...allPolys.slice(1), ...dents];
    } else {
      holePolys = allPolys;
    }

    // UNIFORM (PROPORTIONAL) SCALE so scaledW >= 2000 mm AND scaledH >= 1000 mm!
    const sf = Math.max(2000.0 / rawW, 1000.0 / rawH);
    const scaledW = +(rawW * sf).toFixed(2);
    const scaledH = +(rawH * sf).toFixed(2);

    const holesMm = holePolys.map(lp =>
      lp.map(([x, y]) => [+((x - rawCx) * sf).toFixed(2), +((y - rawCy) * sf).toFixed(2)])
    );

    // Approximate open area % for gallery thumbnail
    let sumArea = 0;
    for (const lp of holesMm) sumArea += polyArea(lp);
    const openAreaPct = Math.round(Math.min(82, (sumArea / (scaledW * scaledH)) * 100));

    return {
      id: 'custom-' + Date.now().toString(36),
      name: String(patternName || 'Moj DXF').replace(/\.dxf$/i, '').slice(0, 26),
      descHr: `Vlastiti DXF (${Math.round(rawW)}×${Math.round(rawH)} → ${Math.round(scaledW)}×${Math.round(scaledH)} mm)`,
      kind: 'dxf_mm',
      isCustom: true,
      rawW: +rawW.toFixed(1),
      rawH: +rawH.toFixed(1),
      scaleFactor: +sf.toFixed(4),
      w: scaledW,
      h: scaledH,
      holesMm,
      openAreaPct,
    };
  }

  // Extract inward perimeter dents when an outer DXF contour has notches along the bounding box edges
  function extractPerimeterDents(outerPoly, minX, minY, maxX, maxY) {
    const tol = Math.max(1.0, Math.min(maxX - minX, maxY - minY) * 0.005);
    const onBox = (p) =>
      Math.abs(p[0] - minX) < tol || Math.abs(p[0] - maxX) < tol ||
      Math.abs(p[1] - minY) < tol || Math.abs(p[1] - maxY) < tol;

    const n = outerPoly.length;
    const isB = outerPoly.map(onBox);
    if (isB.every(Boolean)) return []; // plain rectangle -> no dents

    // Find runs of consecutive interior vertices bounded by two bbox vertices
    const dents = [];
    const visited = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (isB[i] || visited[i]) continue;
      // Walk backward to start on box
      let start = i;
      while (!isB[start]) {
        start = (start - 1 + n) % n;
        if (start === i) return [];
      }
      const chain = [outerPoly[start]];
      let cur = (start + 1) % n;
      while (!isB[cur] && cur !== start) {
        visited[cur] = 1;
        chain.push(outerPoly[cur]);
        cur = (cur + 1) % n;
      }
      chain.push(outerPoly[cur]);
      if (chain.length >= 3) {
        // Close dent cleanly along the box corner if start & end sit on adjacent box edges
        const p0 = chain[0], p1 = chain[chain.length - 1];
        const sameEdge =
          (Math.abs(p0[0] - minX) < tol && Math.abs(p1[0] - minX) < tol) ||
          (Math.abs(p0[0] - maxX) < tol && Math.abs(p1[0] - maxX) < tol) ||
          (Math.abs(p0[1] - minY) < tol && Math.abs(p1[1] - minY) < tol) ||
          (Math.abs(p0[1] - maxY) < tol && Math.abs(p1[1] - maxY) < tol);
        if (!sameEdge) {
          // Insert nearest box corner
          const cx = (Math.abs(p0[0] - minX) < tol || Math.abs(p1[0] - minX) < tol) ? minX : maxX;
          const cy = (Math.abs(p0[1] - minY) < tol || Math.abs(p1[1] - minY) < tol) ? minY : maxY;
          chain.push([cx, cy]);
        }
        if (polyArea(chain) > 20.0) dents.push(chain);
      }
    }
    return dents;
  }

  // Planar half-edge cycle extractor (handles both standalone closed loops & shared-edge graphs!)
  function stitchSegmentsIntoLoops(segments, tol) {
    if (!segments.length) return [];
    const nodes = [];
    const findNode = (pt) => {
      for (let i = 0; i < nodes.length; i++) {
        if (Math.hypot(nodes[i][0] - pt[0], nodes[i][1] - pt[1]) <= tol) return i;
      }
      nodes.push([pt[0], pt[1]]);
      return nodes.length - 1;
    };

    const halfEdges = []; // { from, to, ang, twin, used }
    const adj = [];
    const edgeSet = new Set();

    for (const [p1, p2] of segments) {
      const a = findNode(p1), b = findNode(p2);
      if (a === b) continue;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);

      while (adj.length < nodes.length) adj.push([]);
      const id1 = halfEdges.length;
      const id2 = id1 + 1;
      const ang1 = Math.atan2(nodes[b][1] - nodes[a][1], nodes[b][0] - nodes[a][0]);
      const ang2 = Math.atan2(nodes[a][1] - nodes[b][1], nodes[a][0] - nodes[b][0]);
      halfEdges.push({ id: id1, from: a, to: b, ang: ang1, twin: id2, used: false });
      halfEdges.push({ id: id2, from: b, to: a, ang: ang2, twin: id1, used: false });
      adj[a].push(id1);
      adj[b].push(id2);
    }

    // Sort outgoing half-edges CCW around every node
    for (const list of adj) {
      list.sort((i1, i2) => halfEdges[i1].ang - halfEdges[i2].ang);
    }

    // Trace minimal planar faces (next edge = sharpest right turn = previous in CCW outgoing list from twin!)
    const loops = [];
    for (let eIdx = 0; eIdx < halfEdges.length; eIdx++) {
      if (halfEdges[eIdx].used) continue;
      const poly = [];
      let cur = eIdx;
      let guard = 0;
      let closed = false;
      while (guard++ < 2000) {
        const he = halfEdges[cur];
        if (he.used) break;
        he.used = true;
        poly.push(nodes[he.from]);
        const outList = adj[he.to];
        if (!outList || outList.length < 2) break;
        const twinPos = outList.indexOf(he.twin);
        const nextIdx = outList[(twinPos - 1 + outList.length) % outList.length];
        cur = nextIdx;
        if (cur === eIdx) { closed = true; break; }
      }
      if (closed && poly.length >= 3) {
        // Keep only positive-area (CCW bounded) faces so we don't duplicate the unbounded outer face!
        if (signedArea(poly) > 2.0) loops.push(poly);
      }
    }
    return loops;
  }

  /* ==================== LOCALSTORAGE CACHE + PUBLISHED STATE ==================== */
  const PUBLISHED_KEY = 'dalmafence_published_pattern_ids_v1';

  function loadCustomPatterns() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(p => p && p.id && Array.isArray(p.holesMm)) : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomPatterns(arr) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(arr || []));
    } catch (_) {}
  }

  function loadPublishedIds() {
    try {
      const raw = localStorage.getItem(PUBLISHED_KEY);
      if (!raw) return null; // null = default (all built-in patterns published, custom DXFs admin-only)
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(String) : null;
    } catch (_) {
      return null;
    }
  }

  function savePublishedIds(ids) {
    try {
      if (ids === null || ids === undefined) localStorage.removeItem(PUBLISHED_KEY);
      else localStorage.setItem(PUBLISHED_KEY, JSON.stringify(Array.from(new Set(ids.map(String)))));
    } catch (_) {}
  }

  global.SMF = global.SMF || {};
  global.SMF.DxfPattern = {
    BUILTIN_DEZEN_1,
    parseDxfPattern,
    clipPatternToWindow,
    loadCustomPatterns,
    saveCustomPatterns,
    loadPublishedIds,
    savePublishedIds,
    polyArea,
    polyBounds,
  };
})(window);
