/* ============================================================================
 * dxf.js — DALMAFENCE Sheet Metal Fence AutoCAD R12 ASCII DXF & ZIP Exporter
 * CypCut 6.4 Fiber-Laser Ready:
 *   - CUT     (ACI 3   = Green #00FF00) -> Outer blank, laser pattern cutouts, Ø9/Ø8 holes
 *   - ENGRAVE (ACI 211 = Pink  #FF7FBF) -> Bend lines & part IDs (in CypCut 2-layer mode)
 *   - BEND    (ACI 5   = Blue  #0000FF) -> Optional separate bend layer (in CAD 3-layer mode)
 * + Zero-dependency Pure-JS PKZIP archive builder (CRC32 + STORE)
 * ========================================================================== */
(function (global) {
  'use strict';

  const LAYER_COLOR = {
    CUT: '3',
    ENGRAVE: '211',
    BEND: '5',
    SHEET: '8',
  };

  const GLYPHS = {
    '0': [[[0,0],[1,0],[1,1],[0,1],[0,0]], [[0,0],[1,1]]],
    '1': [[[0.5,0],[0.5,1],[0.2,0.8]]],
    '2': [[[0,0.8],[0.2,1],[0.8,1],[1,0.8],[1,0.55],[0,0],[1,0]]],
    '3': [[[0,0.85],[0.2,1],[0.8,1],[1,0.8],[1,0.6],[0.4,0.5],[1,0.4],[1,0.2],[0.8,0],[0.2,0],[0,0.15]]],
    '4': [[[0.8,0],[0.8,1],[0,0.35],[1,0.35]]],
    '5': [[[1,1],[0,1],[0,0.55],[0.8,0.55],[1,0.4],[1,0.15],[0.8,0],[0,0]]],
    '6': [[[0.9,1],[0.2,1],[0,0.8],[0,0.2],[0.2,0],[0.8,0],[1,0.2],[1,0.45],[0.8,0.55],[0,0.55]]],
    '7': [[[0,1],[1,1],[0.35,0]]],
    '8': [[[0.2,0.5],[0,0.7],[0.2,1],[0.8,1],[1,0.7],[0.8,0.5],[0.2,0.5],[0,0.3],[0.2,0],[0.8,0],[1,0.3],[0.8,0.5]]],
    '9': [[[1,0.45],[0.2,0.45],[0,0.6],[0,0.85],[0.2,1],[0.8,1],[1,0.85],[1,0.15],[0.8,0],[0.1,0]]],
    'A': [[[0,0],[0.5,1],[1,0]], [[0.2,0.38],[0.8,0.38]]],
    'B': [[[0,0],[0,1],[0.75,1],[1,0.82],[0.75,0.55],[0,0.55]], [[0.75,0.55],[1,0.35],[0.75,0],[0,0]]],
    'C': [[[1,0.85],[0.8,1],[0.2,1],[0,0.8],[0,0.2],[0.2,0],[0.8,0],[1,0.15]]],
    'D': [[[0,0],[0,1],[0.7,1],[1,0.75],[1,0.25],[0.7,0],[0,0]]],
    'E': [[[1,1],[0,1],[0,0],[1,0]], [[0,0.5],[0.75,0.5]]],
    'F': [[[0,0],[0,1],[1,1]], [[0,0.55],[0.75,0.55]]],
    'G': [[[1,0.85],[0.8,1],[0.2,1],[0,0.8],[0,0.2],[0.2,0],[0.85,0],[1,0.2],[1,0.45],[0.55,0.45]]],
    'H': [[[0,0],[0,1]], [[1,0],[1,1]], [[0,0.5],[1,0.5]]],
    'I': [[[0.5,0],[0.5,1]], [[0.2,1],[0.8,1]], [[0.2,0],[0.8,0]]],
    'L': [[[0,1],[0,0],[1,0]]],
    'M': [[[0,0],[0,1],[0.5,0.4],[1,1],[1,0]]],
    'N': [[[0,0],[0,1],[1,0],[1,1]]],
    'O': [[[0.2,0],[0.8,0],[1,0.2],[1,0.8],[0.8,1],[0.2,1],[0,0.8],[0,0.2],[0.2,0]]],
    'P': [[[0,0],[0,1],[0.8,1],[1,0.8],[1,0.6],[0.8,0.45],[0,0.45]]],
    'R': [[[0,0],[0,1],[0.8,1],[1,0.8],[1,0.6],[0.8,0.48],[0,0.48]], [[0.55,0.48],[1,0]]],
    'S': [[[1,0.85],[0.8,1],[0.2,1],[0,0.8],[0,0.6],[0.2,0.5],[0.8,0.45],[1,0.3],[1,0.15],[0.8,0],[0.2,0],[0,0.15]]],
    'T': [[[0,1],[1,1]], [[0.5,0],[0.5,1]]],
    'X': [[[0,0],[1,1]], [[0,1],[1,0]]],
    '-': [[[0.15,0.5],[0.85,0.5]]],
    '.': [[[0.45,0],[0.55,0],[0.55,0.1],[0.45,0.1],[0.45,0]]],
    ' ': [],
  };

  function f(num) { return Number(num).toFixed(3); }

  function lineDxf(x1, y1, x2, y2, layer) {
    if (Math.hypot(x2 - x1, y2 - y1) < 0.01) return [];
    const color = LAYER_COLOR[layer] || '3';
    return [
      '0', 'LINE', '8', layer, '62', color,
      '10', f(x1), '20', f(y1), '30', '0.0',
      '11', f(x2), '21', f(y2), '31', '0.0',
    ];
  }

  function circleDxf(cx, cy, r, layer) {
    if (!r || r < 0.05) return [];
    const color = LAYER_COLOR[layer] || '3';
    return [
      '0', 'CIRCLE', '8', layer, '62', color,
      '10', f(cx), '20', f(cy), '30', '0.0',
      '40', f(r),
    ];
  }

  function arcDxf(cx, cy, r, startDeg, endDeg, layer) {
    if (!r || r < 0.05) return [];
    const color = LAYER_COLOR[layer] || '3';
    return [
      '0', 'ARC', '8', layer, '62', color,
      '10', f(cx), '20', f(cy), '30', '0.0',
      '40', f(r),
      '50', f(startDeg), '51', f(endDeg),
    ];
  }

  function splineCubicDxf(p0, p1, p2, p3, layer, handleHex) {
    const color = LAYER_COLOR[layer] || '3';
    const out = ['0', 'SPLINE'];
    if (handleHex) out.push('5', handleHex, '330', '1F', '100', 'AcDbEntity');
    out.push(
      '8', layer, '62', color,
      '100', 'AcDbSpline',
      '210', '0.0', '220', '0.0', '230', '1.0',
      '70', '8', '71', '3', '72', '8', '73', '4', '74', '0',
      '42', '0.0000001', '43', '0.0000001',
      '40', '0.0', '40', '0.0', '40', '0.0', '40', '0.0',
      '40', '1.0', '40', '1.0', '40', '1.0', '40', '1.0',
      '10', f(p0[0]), '20', f(p0[1]), '30', '0.0',
      '10', f(p1[0]), '20', f(p1[1]), '30', '0.0',
      '10', f(p2[0]), '20', f(p2[1]), '30', '0.0',
      '10', f(p3[0]), '20', f(p3[1]), '30', '0.0',
    );
    return out;
  }

  function lineDxf15(x1, y1, x2, y2, layer, h) {
    if (Math.hypot(x2 - x1, y2 - y1) < 0.01) return [];
    return [
      '0', 'LINE', '5', h, '330', '1F', '100', 'AcDbEntity',
      '8', layer, '62', LAYER_COLOR[layer] || '3',
      '100', 'AcDbLine',
      '10', f(x1), '20', f(y1), '30', '0.0',
      '11', f(x2), '21', f(y2), '31', '0.0',
    ];
  }

  function circleDxf15(cx, cy, r, layer, h) {
    if (!r || r < 0.05) return [];
    return [
      '0', 'CIRCLE', '5', h, '330', '1F', '100', 'AcDbEntity',
      '8', layer, '62', LAYER_COLOR[layer] || '3',
      '100', 'AcDbCircle',
      '10', f(cx), '20', f(cy), '30', '0.0',
      '40', f(r),
    ];
  }

  function arcDxf15(cx, cy, r, startDeg, endDeg, layer, h) {
    if (!r || r < 0.05) return [];
    return [
      '0', 'ARC', '5', h, '330', '1F', '100', 'AcDbEntity',
      '8', layer, '62', LAYER_COLOR[layer] || '3',
      '100', 'AcDbCircle',
      '10', f(cx), '20', f(cy), '30', '0.0',
      '40', f(r),
      '100', 'AcDbArc',
      '50', f(startDeg), '51', f(endDeg),
    ];
  }

  function partHasSplines(part) {
    if (!part || !part.curveCutouts || !part.curveCutouts.length) return false;
    for (const lp of part.curveCutouts) {
      for (const s of lp) if (s[0] === 'C') return true;
    }
    return false;
  }

  function transformPt(x, y, tx, ty, rotated, origH) {
    if (!rotated) return [x + tx, y + ty];
    // 90° CCW rotation into [0..origH, 0..origW]
    return [origH - y + tx, x + ty];
  }

  function strokeTextToDxf(text, ox, oy, charH, layer, tx, ty, rotated, origH, nextH) {
    const out = [];
    const str = String(text || '').toUpperCase();
    const charW = charH * 0.62;
    const step = charH * 0.85;
    let curX = ox;
    for (let i = 0; i < str.length; i++) {
      const strokes = GLYPHS[str[i]] || [];
      for (const poly of strokes) {
        for (let k = 0; k < poly.length - 1; k++) {
          const [x1, y1] = transformPt(curX + poly[k][0] * charW, oy + poly[k][1] * charH, tx, ty, rotated, origH);
          const [x2, y2] = transformPt(curX + poly[k + 1][0] * charW, oy + poly[k + 1][1] * charH, tx, ty, rotated, origH);
          out.push(...(nextH ? lineDxf15(x1, y1, x2, y2, layer, nextH()) : lineDxf(x1, y1, x2, y2, layer)));
        }
      }
      curX += step;
    }
    return out;
  }

  function emitPartEntities(part, tx, ty, rotated, layerMode, nextH) {
    const out = [];
    const origH = part.height;
    const bendLayer = layerMode === 'cad3' ? 'BEND' : 'ENGRAVE';
    const mkLine = (x1, y1, x2, y2, ly) => nextH ? lineDxf15(x1, y1, x2, y2, ly, nextH()) : lineDxf(x1, y1, x2, y2, ly);
    const mkCircle = (cx, cy, r, ly) => nextH ? circleDxf15(cx, cy, r, ly, nextH()) : circleDxf(cx, cy, r, ly);
    const mkArc = (cx, cy, r, a0, a1, ly) => nextH ? arcDxf15(cx, cy, r, a0, a1, ly, nextH()) : arcDxf(cx, cy, r, a0, a1, ly);

    const normDeg = (d) => ((d % 360) + 360) % 360;

    // Outer contour (CUT — supports exact native LINE & ARC entities!)
    for (const p of (part.outer || [])) {
      if (p.type === 'LINE') {
        const [x1, y1] = transformPt(p.x1, p.y1, tx, ty, rotated, origH);
        const [x2, y2] = transformPt(p.x2, p.y2, tx, ty, rotated, origH);
        out.push(...mkLine(x1, y1, x2, y2, 'CUT'));
      } else if (p.type === 'ARC') {
        const [acx, acy] = transformPt(p.cx, p.cy, tx, ty, rotated, origH);
        const a0 = rotated ? normDeg(p.a0 + 90) : normDeg(p.a0);
        const a1 = rotated ? normDeg(p.a1 + 90) : normDeg(p.a1);
        out.push(...mkArc(acx, acy, p.r, a0, a1, 'CUT'));
      }
    }

    // Laser-cut inner cutouts (CUT): native LINE+ARC entities (e.g. rounded socket), native SPLINEs, or polygon loops
    if (part.cutoutEnts && part.cutoutEnts.length) {
      for (const p of part.cutoutEnts) {
        if (p.type === 'LINE') {
          const [x1, y1] = transformPt(p.x1, p.y1, tx, ty, rotated, origH);
          const [x2, y2] = transformPt(p.x2, p.y2, tx, ty, rotated, origH);
          out.push(...mkLine(x1, y1, x2, y2, 'CUT'));
        } else if (p.type === 'ARC') {
          const [acx, acy] = transformPt(p.cx, p.cy, tx, ty, rotated, origH);
          const a0 = rotated ? normDeg(p.a0 + 90) : normDeg(p.a0);
          const a1 = rotated ? normDeg(p.a1 + 90) : normDeg(p.a1);
          out.push(...mkArc(acx, acy, p.r, a0, a1, 'CUT'));
        }
      }
    } else if (part.curveCutouts && part.curveCutouts.length && nextH) {
      for (const clp of part.curveCutouts) {
        for (const s of clp) {
          if (s[0] === 'C') {
            const p0 = transformPt(s[1], s[2], tx, ty, rotated, origH);
            const p1 = transformPt(s[3], s[4], tx, ty, rotated, origH);
            const p2 = transformPt(s[5], s[6], tx, ty, rotated, origH);
            const p3 = transformPt(s[7], s[8], tx, ty, rotated, origH);
            out.push(...splineCubicDxf(p0, p1, p2, p3, 'CUT', nextH()));
          } else {
            const p0 = transformPt(s[1], s[2], tx, ty, rotated, origH);
            const p1 = transformPt(s[3], s[4], tx, ty, rotated, origH);
            out.push(...mkLine(p0[0], p0[1], p1[0], p1[1], 'CUT'));
          }
        }
      }
    } else {
      for (const lp of (part.cutouts || [])) {
        for (let i = 0; i < lp.length; i++) {
          const a = lp[i];
          const b = lp[(i + 1) % lp.length];
          const [x1, y1] = transformPt(a[0], a[1], tx, ty, rotated, origH);
          const [x2, y2] = transformPt(b[0], b[1], tx, ty, rotated, origH);
          out.push(...mkLine(x1, y1, x2, y2, 'CUT'));
        }
      }
    }

    // Circular holes (Ø12 LED / Ø8 baseplate, CUT)
    for (const h of (part.holes || [])) {
      const [cx, cy] = transformPt(h.cx, h.cy, tx, ty, rotated, origH);
      out.push(...mkCircle(cx, cy, h.r, 'CUT'));
    }

    // Vertical adjustment slots (9×30 mm: 2× LINE + 2× ARC, exact SW template_dxf.DXF, CUT)
    for (const sl of (part.slots || [])) {
      const halfL = (sl.travel || 0) * 0.5;
      if (halfL < 0.05) {
        const [cx, cy] = transformPt(sl.cx, sl.cy, tx, ty, rotated, origH);
        out.push(...mkCircle(cx, cy, sl.r, 'CUT'));
      } else {
        const [lx1, ly1] = transformPt(sl.cx - sl.r, sl.cy - halfL, tx, ty, rotated, origH);
        const [lx2, ly2] = transformPt(sl.cx - sl.r, sl.cy + halfL, tx, ty, rotated, origH);
        const [rx1, ry1] = transformPt(sl.cx + sl.r, sl.cy - halfL, tx, ty, rotated, origH);
        const [rx2, ry2] = transformPt(sl.cx + sl.r, sl.cy + halfL, tx, ty, rotated, origH);
        const [tcx, tcy] = transformPt(sl.cx, sl.cy + halfL, tx, ty, rotated, origH);
        const [bcx, bcy] = transformPt(sl.cx, sl.cy - halfL, tx, ty, rotated, origH);
        out.push(...mkLine(lx1, ly1, lx2, ly2, 'CUT'));
        out.push(...mkLine(rx1, ry1, rx2, ry2, 'CUT'));
        out.push(...mkArc(tcx, tcy, sl.r, rotated ? 90 : 0, rotated ? 270 : 180, 'CUT'));
        out.push(...mkArc(bcx, bcy, sl.r, rotated ? 270 : 180, rotated ? 90 : 360, 'CUT'));
      }
    }

    // Bend lines (ENGRAVE or BEND)
    for (const b of (part.bendLines || [])) {
      const [x1, y1] = transformPt(b.x1, b.y1, tx, ty, rotated, origH);
      const [x2, y2] = transformPt(b.x2, b.y2, tx, ty, rotated, origH);
      out.push(...mkLine(x1, y1, x2, y2, bendLayer));
    }

    // Subtle part ID marking on bottom flange (ENGRAVE)
    if (part.labelText && part.faceRect) {
      out.push(...strokeTextToDxf(
        part.labelText,
        part.faceRect.x0 + 25,
        Math.max(5, part.faceRect.y0 * 0.25),
        10,
        'ENGRAVE',
        tx, ty, rotated, origH, nextH
      ));
    }

    return out;
  }

  function wrapDxfAc1015(entityLines, maxX, maxY, layerMode, handSeedHex) {
    const layers = [
      { name: '0',       color: '7',                    ltype: 'CONTINUOUS', h: '10' },
      { name: 'CUT',     color: LAYER_COLOR.CUT,        ltype: 'CONTINUOUS', h: '11' },
      { name: 'ENGRAVE', color: LAYER_COLOR.ENGRAVE,    ltype: 'CONTINUOUS', h: '12' },
    ];
    if (layerMode === 'cad3') {
      layers.push({ name: 'BEND', color: LAYER_COLOR.BEND, ltype: 'DASHED', h: '13' });
    }
    const header = [
      '0', 'SECTION', '2', 'HEADER',
      '9', '$ACADVER', '1', 'AC1015',
      '9', '$HANDSEED', '5', handSeedHex || 'FFFF',
      '9', '$INSUNITS', '70', '4',
      '9', '$MEASUREMENT', '70', '1',
      '9', '$EXTMIN', '10', '0.0', '20', '0.0', '30', '0.0',
      '9', '$EXTMAX', '10', f(maxX), '20', f(maxY), '30', '0.0',
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'TABLES',
      '0', 'TABLE', '2', 'VPORT', '5', '8', '330', '0', '100', 'AcDbSymbolTable', '70', '0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LTYPE', '5', '5', '330', '0', '100', 'AcDbSymbolTable', '70', '4',
      '0', 'LTYPE', '5', '14', '330', '5', '100', 'AcDbSymbolTableRecord', '100', 'AcDbLinetypeTableRecord', '2', 'BYBLOCK', '70', '0', '3', '', '72', '65', '73', '0', '40', '0.0',
      '0', 'LTYPE', '5', '15', '330', '5', '100', 'AcDbSymbolTableRecord', '100', 'AcDbLinetypeTableRecord', '2', 'BYLAYER', '70', '0', '3', '', '72', '65', '73', '0', '40', '0.0',
      '0', 'LTYPE', '5', '16', '330', '5', '100', 'AcDbSymbolTableRecord', '100', 'AcDbLinetypeTableRecord', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0',
      '0', 'LTYPE', '5', '17', '330', '5', '100', 'AcDbSymbolTableRecord', '100', 'AcDbLinetypeTableRecord', '2', 'DASHED', '70', '0', '3', 'Dashed', '72', '65', '73', '2', '40', '15.0', '49', '10.0', '74', '0', '49', '-5.0', '74', '0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LAYER', '5', '2', '330', '0', '100', 'AcDbSymbolTable', '70', String(layers.length),
    ];
    for (const l of layers) {
      header.push(
        '0', 'LAYER', '5', l.h, '330', '2', '100', 'AcDbSymbolTableRecord', '100', 'AcDbLayerTableRecord',
        '2', l.name, '70', '0', '62', l.color, '6', l.ltype, '370', '0', '390', 'F'
      );
    }
    header.push(
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'STYLE', '5', '3', '330', '0', '100', 'AcDbSymbolTable', '70', '1',
      '0', 'STYLE', '5', '18', '330', '3', '100', 'AcDbSymbolTableRecord', '100', 'AcDbTextStyleTableRecord', '2', 'Standard', '70', '0', '40', '0.0', '41', '1.0', '50', '0.0', '71', '0', '42', '2.5', '3', 'txt', '4', '',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'VIEW', '5', '6', '330', '0', '100', 'AcDbSymbolTable', '70', '0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'UCS', '5', '7', '330', '0', '100', 'AcDbSymbolTable', '70', '0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'APPID', '5', '9', '330', '0', '100', 'AcDbSymbolTable', '70', '1',
      '0', 'APPID', '5', '19', '330', '9', '100', 'AcDbSymbolTableRecord', '100', 'AcDbRegAppTableRecord', '2', 'ACAD', '70', '0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'DIMSTYLE', '5', 'A', '330', '0', '100', 'AcDbSymbolTable', '100', 'AcDbDimStyleTable', '70', '0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'BLOCK_RECORD', '5', '1', '330', '0', '100', 'AcDbSymbolTable', '70', '2',
      '0', 'BLOCK_RECORD', '5', '1F', '330', '1', '100', 'AcDbSymbolTableRecord', '100', 'AcDbBlockTableRecord', '2', '*Model_Space',
      '0', 'BLOCK_RECORD', '5', '1B', '330', '1', '100', 'AcDbSymbolTableRecord', '100', 'AcDbBlockTableRecord', '2', '*Paper_Space',
      '0', 'ENDTAB',
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'BLOCKS',
      '0', 'BLOCK', '5', '20', '330', '1F', '100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockBegin', '2', '*Model_Space', '70', '0', '10', '0.0', '20', '0.0', '30', '0.0', '3', '*Model_Space', '1', '',
      '0', 'ENDBLK', '5', '21', '330', '1F', '100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockEnd',
      '0', 'BLOCK', '5', '1C', '330', '1B', '100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockBegin', '2', '*Paper_Space', '70', '0', '10', '0.0', '20', '0.0', '30', '0.0', '3', '*Paper_Space', '1', '',
      '0', 'ENDBLK', '5', '1D', '330', '1B', '100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockEnd',
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES'
    );
    const footer = [
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'OBJECTS',
      '0', 'DICTIONARY', '5', 'C', '330', '0', '100', 'AcDbDictionary', '281', '1', '3', 'ACAD_GROUP', '350', 'D',
      '0', 'DICTIONARY', '5', 'D', '330', 'C', '100', 'AcDbDictionary', '281', '1',
      '0', 'ENDSEC',
      '0', 'EOF',
    ];
    return header.concat(entityLines, footer).join('\r\n');
  }

  function wrapDxfDocument(entityLines, maxX, maxY, layerMode) {
    const layers = [
      { name: 'CUT', color: LAYER_COLOR.CUT, ltype: 'CONTINUOUS' },
      { name: 'ENGRAVE', color: LAYER_COLOR.ENGRAVE, ltype: 'CONTINUOUS' },
    ];
    if (layerMode === 'cad3') {
      layers.push({ name: 'BEND', color: LAYER_COLOR.BEND, ltype: 'DASHED' });
    }
    const header = [
      '0', 'SECTION', '2', 'HEADER',
      '9', '$ACADVER', '1', 'AC1009',
      '9', '$INSUNITS', '70', '4',
      '9', '$MEASUREMENT', '70', '1',
      '9', '$EXTMIN', '10', '0.0', '20', '0.0', '30', '0.0',
      '9', '$EXTMAX', '10', f(maxX), '20', f(maxY), '30', '0.0',
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'TABLES',
      '0', 'TABLE', '2', 'LTYPE', '70', '2',
      '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0',
      '0', 'LTYPE', '2', 'DASHED', '70', '0', '3', 'Dashed', '72', '65', '73', '2', '40', '15.0', '49', '10.0', '49', '-5.0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LAYER', '70', String(layers.length),
    ];
    for (const l of layers) {
      header.push('0', 'LAYER', '2', l.name, '70', '0', '62', l.color, '6', l.ltype);
    }
    header.push(
      '0', 'ENDTAB',
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES'
    );
    return header.concat(entityLines, ['0', 'ENDSEC', '0', 'EOF']).join('\r\n');
  }

  function exportSinglePartDxf(part, layerMode) {
    if (partHasSplines(part)) {
      let hNum = 0x100;
      const nextH = () => (hNum++).toString(16).toUpperCase();
      const ents = emitPartEntities(part, 0, 0, false, layerMode || 'cypcut2', nextH);
      return wrapDxfAc1015(ents, part.width, part.height, layerMode || 'cypcut2', (hNum + 16).toString(16).toUpperCase());
    }
    const ents = emitPartEntities(part, 0, 0, false, layerMode || 'cypcut2', null);
    return wrapDxfDocument(ents, part.width, part.height, layerMode || 'cypcut2');
  }

  function exportNestedSheetDxf(sheet, layerMode) {
    const hasSp = (sheet.placements || []).some(pl => partHasSplines(pl.part));
    if (hasSp) {
      let hNum = 0x100;
      const nextH = () => (hNum++).toString(16).toUpperCase();
      const ents = [];
      for (const pl of (sheet.placements || [])) {
        ents.push(...emitPartEntities(pl.part, pl.x, pl.y, pl.rotated, layerMode || 'cypcut2', nextH));
      }
      return wrapDxfAc1015(ents, sheet.width, sheet.height, layerMode || 'cypcut2', (hNum + 16).toString(16).toUpperCase());
    }
    const ents = [];
    for (const pl of (sheet.placements || [])) {
      ents.push(...emitPartEntities(pl.part, pl.x, pl.y, pl.rotated, layerMode || 'cypcut2', null));
    }
    return wrapDxfDocument(ents, sheet.width, sheet.height, layerMode || 'cypcut2');
  }

  function buildCutListCsv(model) {
    const m = model.metrics;
    const q = model.quote;
    const lines = [
      'DALMAFENCE - Specifikacija Limene Ograde (BOM)',
      `Ukupna duljina L (mm);${m.totalLength};Visina H (mm);${m.fenceHeight};Dezen;Tip ${m.patternId} - ${m.patternName}`,
      `Broj panela (LIM);${m.panelCount};Sirina panela DLIM (mm);${m.panelWidth};Visina panela HLIM (mm);${m.panelHeight}`,
      `Broj stupova (STUP);${m.postCount};Korak stupova PITCH (mm);${m.bayPitch};Debljina lima t (mm);${m.thickness}`,
      '',
      'Sifra;Opis pozicije;Kolicina;Jed.;Detalji / Mjere;Masa ukupno (kg)',
    ];
    for (const row of model.hardwareBom) {
      lines.push(`${row.code};"${row.name}";${row.qty};${row.unit};"${row.detail}";${row.weightKg}`);
    }
    lines.push('');
    lines.push(`UKUPNO CELIK NETO (kg);${q.netWeightKg};BRUTO (kg);${q.grossWeightKg};POVRSINA BOJANJA (m2);${q.totalSurfaceM2}`);
    lines.push(`UKUPNA CIJENA (EUR);${q.priceTotal};CIJENA PO M' (EUR);${q.pricePerMeter};NAPOMENA;Nije u sustavu PDV-a`);
    return '\uFEFF' + lines.join('\r\n');
  }

  /* ==================== ZERO-DEPENDENCY PKZIP BUILDER ==================== */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipBlob(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = enc.encode(file.name);
      const dataBytes = typeof file.content === 'string' ? enc.encode(file.content) : file.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lh, 30).set(nameBytes);

      localParts.push(new Uint8Array(lh), dataBytes);

      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(ch, 46).set(nameBytes);

      centralParts.push(new Uint8Array(ch));
      offset += lh.byteLength + size;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.byteLength, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
  }

  function buildProductionZipBlob(model) {
    const m = model.metrics;
    const q = model.quote;
    const files = [];

    // 1. Nested laser sheets (2 mm panels)
    if (model.nesting && model.nesting.sheets) {
      for (const sh of model.nesting.sheets) {
        files.push({
          name: `DXF_NESTING_CYPCUT/NEST_LIM_${sh.index}_${sh.formatId}_t${m.thickness}mm.dxf`,
          content: exportNestedSheetDxf(sh, m.dxfLayerMode),
        });
      }
    }

    // 2. Single panel flat patterns for every segment + post baseplate DXF
    for (const sp of (model.sheetParts || [model.panelPart])) {
      files.push({
        name: `DXF_POJEDINACNO/${sp.id}_${Math.round(sp.effW || sp.panelW)}x${Math.round(sp.panelH)}_t${m.thickness}mm_x${sp.qty}.dxf`,
        content: exportSinglePartDxf(sp, m.dxfLayerMode),
      });
    }
    if (m.postCount > 0) {
      files.push({
        name: `DXF_POJEDINACNO/STOPA_STUPA_${m.basePlateSize}x${m.basePlateSize}_t${m.basePlateThick}mm_x${m.postCount}.dxf`,
        content: exportSinglePartDxf(model.basePlatePart, m.dxfLayerMode),
      });
    }

    // 2b. Smooth Analytic IGES 5.3 Open Hollow Post Tubes & Tube Nest (for Tube Laser / SolidWorks)
    if (global.SMF && global.SMF.Iges) {
      if (m.postCount > 0) {
        const endCount = (model.posts || []).filter(p => p.kind === 'end').length;
        const midCount = (model.posts || []).filter(p => p.kind === 'middle').length;
        const cornerCount = (model.posts || []).filter(p => p.kind === 'corner').length;
        files.push({
          name: `IGES_CIJEVI_LASER/NEST_CIJEVI_${m.postSize}x${m.postSize}x${m.postWall}_L${Math.round(m.postTubeLength)}mm_x${m.postCount}.igs`,
          content: global.SMF.Iges.buildPostTubesNestIges(model),
        });
        if (endCount > 0) {
          files.push({
            name: `IGES_CIJEVI_LASER/STUP_KRAJNJI_1STRANA_${m.postSize}x${m.postSize}x${m.postWall}_L${Math.round(m.postTubeLength)}mm_x${endCount}.igs`,
            content: global.SMF.Iges.buildPostTubeIges(m, 'end'),
          });
        }
        if (midCount > 0) {
          files.push({
            name: `IGES_CIJEVI_LASER/STUP_SREDNJI_PROLAZNO_${m.postSize}x${m.postSize}x${m.postWall}_L${Math.round(m.postTubeLength)}mm_x${midCount}.igs`,
            content: global.SMF.Iges.buildPostTubeIges(m, 'middle'),
          });
        }
        if (cornerCount > 0) {
          files.push({
            name: `IGES_CIJEVI_LASER/STUP_KUTNI_2STRANE_${m.postSize}x${m.postSize}x${m.postWall}_L${Math.round(m.postTubeLength)}mm_x${cornerCount}.igs`,
            content: global.SMF.Iges.buildPostTubeIges(m, 'corner'),
          });
        }
      }
      for (const sp of (model.sheetParts || [model.panelPart])) {
        files.push({
          name: `IGES_PANELI_3D/${sp.id}_${Math.round(sp.effW || sp.panelW)}x${Math.round(sp.panelH)}mm_x${sp.qty}.igs`,
          content: global.SMF.Iges.buildPanelIges(sp, m),
        });
      }
    }

    // 3. BOM CSV + Equations README
    files.push({
      name: `DALMAFENCE_BOM_Ograda_${Math.round(m.totalLength)}x${Math.round(m.fenceHeight)}.csv`,
      content: buildCutListCsv(model),
    });

    const segLines = (model.segments || []).map(s =>
      `  ${s.id}: L=${s.length} mm | ${s.panelCount}x panel (${s.panelWidth.toFixed(1)}x${s.panelHeight} mm)` +
      `${s.gapMm > 0 ? ` | Prolaz prije: ${s.gapMm} mm` : ''}` +
      `${s.slopeDeg ? ` | Nagib: ${s.slopeDeg}°` : ''}` +
      `${s.startWall ? ' | Pocetak NA ZID' : ''}${s.endWall ? ' | Kraj NA ZID' : ''}`
    );

    const readme = [
      'DALMAFENCE — SHEET METAL FENCE PROIZVODNI PAKET',
      '===============================================',
      `Tip montaze: ${m.installMode.toUpperCase()}`,
      `Ukupna duljina svih linija (L): ${m.totalLength} mm (${m.totalLengthM} m) u ${m.segmentCount} linija`,
      `Visina ograde / stupa (H): ${m.fenceHeight} mm`,
      `Odabrani dezen: Tip ${m.patternId} (${m.patternName})`,
      `Nacin montaze: ${m.mountMode === 'direct' ? 'Bez distanci (kazeta 40 mm direktno na stup 40x40)' : 'Sa distancama Ø30x30 mm'}`,
      `Ukupno panela: ${m.panelCount} kom | Ukupno stupova: ${m.postCount} kom (kutnih: ${m.sharedCornerPosts}, ustedjeno na zid: ${m.savedWallPosts})`,
      '',
      'RASPORED PO LINIJAMA:',
      ...segLines,
      '',
      'SAVIJANJE LIMA (Sheet-Metal5):',
      `  t = ${m.thickness} mm | R_in = ${m.bendRadius} mm | R_out = ${m.outerBendRadius} mm | K = ${m.kFactor} | Relief: Tear (SW, bocni prvi pa gornji/donji izmedu, samo gore 40+20 mm LED rub)`,
      `  BA(90°) = ${m.bendAllowance90} mm | BD(90°) = ${m.bendDeduction90} mm`,
      `  Montazni slic na rubovima: 4x ${m.panelHoleDia}x${Math.round((m.panelSlotTravel || 21) + m.panelHoleDia)} mm (${m.holeFromEdge} mm od vrha/dna, ${m.holeFromFront} mm od lica) + 2x Ø${m.ledHoleDia || 12} mm LED gore (${m.ledHoleFromTop || 10} mm od vrha)`,
      '',
      `NESTING: ${model.nesting ? model.nesting.formatSummary : '-'} (${model.nesting ? model.nesting.utilizationPct : 0}% iskoristenost)`,
      `CIJENA: ${q.priceTotal} EUR (${q.pricePerMeter} EUR/m') — nije u sustavu PDV-a`,
    ].join('\r\n');

    files.push({ name: 'README_SOLIDWORKS_SPECIFIKACIJA.txt', content: readme });

    return {
      blob: buildZipBlob(files),
      filename: `DALMAFENCE_Ograda_Tip${m.patternId}_${Math.round(m.totalLength)}x${Math.round(m.fenceHeight)}.zip`,
      count: files.length,
    };
  }

  function triggerDownload(content, filename, mime = 'application/dxf') {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 250);
  }

  global.SMF = global.SMF || {};
  global.SMF.DXF = {
    exportSinglePartDxf,
    exportNestedSheetDxf,
    buildCutListCsv,
    buildProductionZipBlob,
    triggerDownload,
  };
})(window);
