/* ============================================================================
 * dxf.js — DALMAFENCE Sheet Metal Stairs AutoCAD R12 ASCII DXF & ZIP Exporter
 * CypCut 6.4 Fiber-Laser Ready:
 *   - CUT     (ACI 3   = Green #00FF00) -> Outer contours, Tab&Slot cutouts, Ø13 holes
 *   - ENGRAVE (ACI 211 = Pink  #FF7FBF) -> Bend lines & part IDs (in CypCut 2-layer mode)
 *   - BEND    (ACI 5   = Blue  #0000FF) -> Optional separate bend layer (in CAD 3-layer mode)
 * + Zero-dependency Pure-JS PKZIP archive builder (CRC32 + STORE)
 * ========================================================================== */
(function (global) {
  'use strict';

  const RAD2DEG = 180 / Math.PI;

  const LAYER_COLOR = {
    CUT: '3',
    ENGRAVE: '211',
    BEND: '5',
    SHEET: '8',
  };

  // Compact vector stroke font for CypCut laser marking (0..1 normalized glyph box)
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
    'J': [[[0,0.2],[0.2,0],[0.75,0],[1,0.2],[1,1]]],
    'K': [[[0,0],[0,1]], [[1,1],[0,0.45],[1,0]]],
    'L': [[[0,1],[0,0],[1,0]]],
    'M': [[[0,0],[0,1],[0.5,0.4],[1,1],[1,0]]],
    'N': [[[0,0],[0,1],[1,0],[1,1]]],
    'O': [[[0.2,0],[0.8,0],[1,0.2],[1,0.8],[0.8,1],[0.2,1],[0,0.8],[0,0.2],[0.2,0]]],
    'P': [[[0,0],[0,1],[0.8,1],[1,0.8],[1,0.6],[0.8,0.45],[0,0.45]]],
    'R': [[[0,0],[0,1],[0.8,1],[1,0.8],[1,0.6],[0.8,0.48],[0,0.48]], [[0.55,0.48],[1,0]]],
    'S': [[[1,0.85],[0.8,1],[0.2,1],[0,0.8],[0,0.6],[0.2,0.5],[0.8,0.45],[1,0.3],[1,0.15],[0.8,0],[0.2,0],[0,0.15]]],
    'T': [[[0,1],[1,1]], [[0.5,0],[0.5,1]]],
    'U': [[[0,1],[0,0.2],[0.2,0],[0.8,0],[1,0.2],[1,1]]],
    'V': [[[0,1],[0.5,0],[1,1]]],
    'W': [[[0,1],[0.25,0],[0.5,0.55],[0.75,0],[1,1]]],
    'X': [[[0,0],[1,1]], [[0,1],[1,0]]],
    'Y': [[[0,1],[0.5,0.5],[1,1]], [[0.5,0.5],[0.5,0]]],
    'Z': [[[0,1],[1,1],[0,0],[1,0]]],
    '-': [[[0.15,0.5],[0.85,0.5]]],
    '_': [[[0,0],[1,0]]],
    '/': [[[0.1,0],[0.9,1]]],
    '.': [[[0.45,0],[0.55,0],[0.55,0.1],[0.45,0.1],[0.45,0]]],
    ':': [[[0.45,0.2],[0.55,0.2]], [[0.45,0.75],[0.55,0.75]]],
    '=': [[[0.1,0.35],[0.9,0.35]], [[0.1,0.65],[0.9,0.65]]],
    ' ': [],
  };

  function f(num) {
    return Number(num).toFixed(4);
  }

  function normDeg(rad) {
    let d = (rad * RAD2DEG) % 360;
    if (d < 0) d += 360;
    return d;
  }

  function lineDxf(x1, y1, x2, y2, layer) {
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-3) return [];
    const color = LAYER_COLOR[layer] || '3';
    return [
      '0', 'LINE',
      '8', layer,
      '62', color,
      '10', f(x1), '20', f(y1), '30', '0.0',
      '11', f(x2), '21', f(y2), '31', '0.0',
    ];
  }

  function primToDxf(p, layer) {
    if (p.type === 'LINE') {
      return lineDxf(p.x1, p.y1, p.x2, p.y2, layer);
    }
    if (p.type === 'ARC') {
      if (!p.r || p.r < 0.05) return [];
      const a1 = normDeg(p.startAngle);
      const a2 = normDeg(p.endAngle);
      if (Math.abs(a1 - a2) < 1e-3) return [];
      const startDeg = p.ccw ? a1 : a2;
      const endDeg = p.ccw ? a2 : a1;
      const color = LAYER_COLOR[layer] || '3';
      return [
        '0', 'ARC',
        '8', layer,
        '62', color,
        '10', f(p.cx), '20', f(p.cy), '30', '0.0',
        '40', f(p.r),
        '50', f(startDeg),
        '51', f(endDeg),
      ];
    }
    return [];
  }

  function circleDxf(cx, cy, r, layer) {
    if (!r || r < 0.05) return [];
    const color = LAYER_COLOR[layer] || '3';
    return [
      '0', 'CIRCLE',
      '8', layer,
      '62', color,
      '10', f(cx), '20', f(cy), '30', '0.0',
      '40', f(r),
    ];
  }

  /**
   * Emit dashed bend line ticks (so fiber-laser marks bend centerlines lightly without cutting!)
   */
  function bendLineDxf(x1, y1, x2, y2, layer) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return [];
    const ux = dx / len, uy = dy / len;
    const out = [];
    // Mark 20 mm dashes every 40 mm + end ticks so press-brake operator sees exact bend line
    const dash = 18;
    const gap = 22;
    let pos = 4;
    while (pos < len - 4) {
      const end = Math.min(len - 4, pos + dash);
      out.push(...lineDxf(x1 + ux * pos, y1 + uy * pos, x1 + ux * end, y1 + uy * end, layer));
      pos += dash + gap;
    }
    return out;
  }

  /**
   * Stroke-font laser engraving text in DXF lines (always horizontal or rotated 90°).
   */
  function strokeTextDxf(text, cx, cy, charH, rotated, layer) {
    const clean = String(text || '')
      .toUpperCase()
      .replace(/[ČĆ]/g, 'C').replace(/Š/g, 'S').replace(/Ž/g, 'Z').replace(/Đ/g, 'D');
    const charW = charH * 0.62;
    const step = charW * 1.28;
    const totalW = Math.max(0, (clean.length - 1) * step + charW);
    const out = [];

    for (let i = 0; i < clean.length; i++) {
      const g = GLYPHS[clean[i]];
      if (!g || g.length === 0) continue;
      const xOff = -totalW / 2 + i * step;
      const yOff = -charH / 2;
      for (const poly of g) {
        for (let k = 0; k < poly.length - 1; k++) {
          const lx1 = xOff + poly[k][0] * charW;
          const ly1 = yOff + poly[k][1] * charH;
          const lx2 = xOff + poly[k + 1][0] * charW;
          const ly2 = yOff + poly[k + 1][1] * charH;
          if (!rotated) {
            out.push(...lineDxf(cx + lx1, cy + ly1, cx + lx2, cy + ly2, layer));
          } else {
            out.push(...lineDxf(cx - ly1, cy + lx1, cx - ly2, cy + lx2, layer));
          }
        }
      }
    }
    return out;
  }

  function buildDxfDocument(entityLines, minX, minY, maxX, maxY, layerMode) {
    const layers = layerMode === 'cad3'
      ? [
          { name: 'CUT', color: LAYER_COLOR.CUT },
          { name: 'BEND', color: LAYER_COLOR.BEND },
          { name: 'ENGRAVE', color: LAYER_COLOR.ENGRAVE },
        ]
      : [
          { name: 'CUT', color: LAYER_COLOR.CUT },
          { name: 'ENGRAVE', color: LAYER_COLOR.ENGRAVE },
        ];

    const out = [
      '0', 'SECTION',
      '2', 'HEADER',
      '9', '$ACADVER', '1', 'AC1009',
      '9', '$MEASUREMENT', '70', '1',
      '9', '$INSUNITS', '70', '4',
      '9', '$EXTMIN', '10', f(minX), '20', f(minY), '30', '0.0',
      '9', '$EXTMAX', '10', f(maxX), '20', f(maxY), '30', '0.0',
      '0', 'ENDSEC',
      '0', 'SECTION',
      '2', 'TABLES',
      '0', 'TABLE', '2', 'LTYPE', '70', '1',
      '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0',
      '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LAYER', '70', String(layers.length),
    ];

    for (const l of layers) {
      out.push('0', 'LAYER', '2', l.name, '70', '0', '62', l.color, '6', 'CONTINUOUS');
    }

    out.push(
      '0', 'ENDTAB',
      '0', 'ENDSEC',
      '0', 'SECTION',
      '2', 'ENTITIES',
      ...entityLines,
      '0', 'ENDSEC',
      '0', 'EOF',
      ''
    );
    return out.join('\r\n');
  }

  function appendPartEntities(entities, part, ox, oy, rotated, labelText, layerMode) {
    const tp = global.SMS.Nesting.transformPoint;
    const tpr = global.SMS.Nesting.transformPrimitive;
    const bendLayer = layerMode === 'cad3' ? 'BEND' : 'ENGRAVE';

    // 1. Outer contour -> CUT
    for (const p of part.outer) {
      entities.push(...primToDxf(tpr(p, part, ox, oy, rotated), 'CUT'));
    }

    // 2. Interior Tab & Slot cutouts -> CUT
    for (const c of (part.cutouts || [])) {
      for (const p of c.primitives) {
        entities.push(...primToDxf(tpr(p, part, ox, oy, rotated), 'CUT'));
      }
    }

    // 3. Circular holes (Ø13 M12 / splice) -> CUT
    for (const h of (part.holes || [])) {
      const pt = tp(h.cx, h.cy, part, ox, oy, rotated);
      entities.push(...circleDxf(pt.x, pt.y, h.r, 'CUT'));
    }

    // 4. Bend centerlines -> ENGRAVE (CypCut) or BEND (CAD 3-layer)
    for (const b of (part.bendLines || [])) {
      const p1 = tp(b.x1, b.y1, part, ox, oy, rotated);
      const p2 = tp(b.x2, b.y2, part, ox, oy, rotated);
      entities.push(...bendLineDxf(p1.x, p1.y, p2.x, p2.y, bendLayer));
    }

    // 5. Part label -> ENGRAVE
    const placedW = rotated ? part.flatH : part.flatW;
    const placedH = rotated ? part.flatW : part.flatH;
    const charH = Math.max(8, Math.min(18, Math.min(placedW, placedH) * 0.14));
    const textRot = placedH > placedW * 1.4;
    entities.push(...strokeTextDxf(labelText || part.id, ox + placedW / 2, oy + placedH / 2, charH, textRot, 'ENGRAVE'));
  }

  /**
   * Generate a single nested sheet DXF string (CypCut ready).
   */
  function generateSheetDxf(sheet, model) {
    const layerMode = (model && model.cfg && model.cfg.dxfLayerMode) || 'cypcut2';
    const entities = [];

    // Sheet boundary reference frame on ENGRAVE layer (corner marks at 0,0 and W,H)
    const tick = 25;
    entities.push(...lineDxf(0, 0, tick, 0, 'ENGRAVE'));
    entities.push(...lineDxf(0, 0, 0, tick, 'ENGRAVE'));
    entities.push(...lineDxf(sheet.width, sheet.height, sheet.width - tick, sheet.height, 'ENGRAVE'));
    entities.push(...lineDxf(sheet.width, sheet.height, sheet.width, sheet.height - tick, 'ENGRAVE'));

    for (const pl of sheet.placements) {
      appendPartEntities(entities, pl.part, pl.x, pl.y, pl.rotated, pl.label, layerMode);
    }

    return buildDxfDocument(entities, 0, 0, sheet.width, sheet.height, layerMode);
  }

  /**
   * Generate an individual flat-pattern DXF for a single part.
   */
  function generatePartDxf(part, model) {
    const layerMode = (model && model.cfg && model.cfg.dxfLayerMode) || 'cypcut2';
    const entities = [];
    appendPartEntities(entities, part, 0, 0, false, `${part.id} x${part.qty}`, layerMode);
    return buildDxfDocument(entities, 0, 0, part.flatW, part.flatH, layerMode);
  }

  /**
   * Build BOM / Cut-List CSV + Sheet Metal Bending Specs TXT.
   */
  function buildCutListCsv(model) {
    const m = model.metrics;
    const lines = [
      'ID;Naziv;Kolicina;Debljina_mm;Razvijena_Sirina_mm;Razvijena_Visina_mm;Broj_Savijanja;K_Faktor;Radijus_mm;Rezna_Duljina_mm;Masa_Kom_kg;Masa_Ukupno_kg',
    ];
    for (const p of model.parts) {
      lines.push([
        p.id,
        p.nameHr,
        p.qty,
        p.thickness,
        p.flatW,
        p.flatH,
        p.bends,
        m.kFactor,
        m.bendRadius,
        p.cutLengthMm,
        p.massKgEach,
        (p.massKgEach * p.qty).toFixed(2),
      ].join(';'));
    }
    return '\uFEFF' + lines.join('\r\n');
  }

  function buildReadmeTxt(model) {
    const m = model.metrics;
    const q = model.quote;
    const n = model.nesting;
    return [
      '====================================================================',
      'DALMAFENCE — SHEET METAL STAIRS — PROIZVODNA SPECIFIKACIJA (LASER + ABKANT)',
      '====================================================================',
      `Glavne dimenzije:  H = ${m.totalHeight} mm | L = ${m.totalRun} mm | W = ${m.totalWidth} mm (cista ${m.clearWidth} mm)`,
      `Nagib skala:       ${m.angleDeg} deg | Korak (visinas): ${m.riserHeight} mm | Gaziste: ${m.treadDepth} mm`,
      `Blondel (2h+g):    ${m.blondel} mm | Broj uspona: ${m.rises} (vidljivih gazista: ${m.visibleTreads} kom)`,
      '',
      '--- PARAMETRI LIMA I SAVIJANJA ---',
      `Materijal i plin:      ${m.sheetMaterialLabel} | 3 kW Fiber Laser (${m.assistGas === 'N2' ? 'DUSIK N2 14-16 bar' : 'KISIK O2'})`,
      `Debljina lima (t):     ${m.thickness} mm (7850 kg/m3)`,
      `Unutarnji radijus (R): ${m.bendRadius} mm`,
      `K-Faktor:              ${m.kFactor}`,
      `Bend Allowance (90°):  ${m.bendAllowance90} mm`,
      `Bend Deduction (90°):  ${m.bendDeduction90} mm`,
      `Auto-Relief:           Pravokutni, omjer ${m.reliefRatio} (${m.reliefWidth} mm)`,
      '',
      '--- TOLERANCIJE I TAB & SLOT ---',
      `Tab & Slot zazor:      ${m.tabClearance} mm po strani (utor ${(m.tabLength + 2 * m.tabClearance).toFixed(1)} x ${(m.thickness + 2 * m.tabClearance).toFixed(1)} mm)`,
      `Jezicci (Tabs):        ${m.tabCount} kom/strana, duljina ${m.tabLength} mm, dubina ${m.tabDepth} mm (ostaje ${m.tabWeldPocket} mm dzep za zavar)`,
      `Montazne rupe:         Ø${m.mountingHoleDia} mm (M12), zaobljenja R${m.cornerFillet} mm`,
      `Segmentacija obrazine: Max ${m.enableSplit ? m.maxSegmentLen + ' mm' : 'Bez dijeljenja'} (${q.stringerSegmentsPerSide} segm./strani)`,
      '',
      '--- NESTING I MASA ---',
      `Format tabli:          ${n ? n.formatSummary : '-'}`,
      `Iskoristenost lima:    ${n ? n.utilizationPct + '% (otpad ' + n.scrapPct + '%)' : '-'}`,
      `Masa neto / bruto:     ${q.netWeightKg} kg neto / ${q.grossWeightKg} kg bruto`,
      `Ukupno rezanje:        ${q.totalCutLengthM} m | Proboja: ${q.totalPierces} | Savijanja: ${q.totalBends}`,
      '',
      '--- CYPCUT LAYERI U DXF DATOTEKAMA ---',
      'CUT     (ACI 3   / Zelena): Rezanje vanjskih kontura, utora Tab&Slot i rupa Ø13 mm',
      'ENGRAVE (ACI 211 / Roza):   Graviranje linija savijanja (isprekidano) i oznaka dijelova',
      '====================================================================',
    ].join('\r\n');
  }

  /* ==================== Pure-JS PKZIP (STORE, zero deps) ==================== */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipBlob(files) {
    const enc = new TextEncoder();
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = enc.encode(file.name);
      const dataBytes = (file.data instanceof Uint8Array) ? file.data : enc.encode(String(file.data));
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true);      // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localChunks.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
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
      ch.set(nameBytes, 46);

      centralChunks.push(ch);
      offset += lh.length + dataBytes.length;
    }

    const centralSize = centralChunks.reduce((s, c) => s + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localChunks, ...centralChunks, eocd], { type: 'application/zip' });
  }

  function buildProductionZipBlob(model) {
    const m = model.metrics;
    const files = [];

    if (model.nesting && model.nesting.sheets) {
      for (const sh of model.nesting.sheets) {
        files.push({
          name: `DXF_NESTING_CYPCUT/NEST_LIM_${sh.index}_${sh.formatId}_${m.thickness}mm_CypCut.dxf`,
          data: generateSheetDxf(sh, model),
        });
      }
    }

    for (const part of model.parts) {
      files.push({
        name: `DXF_POJEDINACNI_DIJELOVI/${part.id}_${m.thickness}mm.dxf`,
        data: generatePartDxf(part, model),
      });
    }

    files.push({
      name: `CUTLIST_BOM_${m.totalHeight}x${m.totalRun}x${m.totalWidth}.csv`,
      data: buildCutListCsv(model),
    });
    files.push({
      name: 'README_SAVIJANJE_I_LASER.txt',
      data: buildReadmeTxt(model),
    });

    return {
      blob: buildZipBlob(files),
      fileCount: files.length,
      filename: `DALMAFENCE_Skale_${m.totalHeight}x${m.totalRun}x${m.totalWidth}_${m.thickness}mm_DXF_Nesting.zip`,
    };
  }

  function triggerDownload(blobOrStr, filename, mime = 'application/dxf') {
    const blob = (blobOrStr instanceof Blob) ? blobOrStr : new Blob([blobOrStr], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  global.SMS = global.SMS || {};
  global.SMS.DXF = {
    generateSheetDxf,
    generatePartDxf,
    buildCutListCsv,
    buildReadmeTxt,
    buildProductionZipBlob,
    triggerDownload,
  };
})(window);
