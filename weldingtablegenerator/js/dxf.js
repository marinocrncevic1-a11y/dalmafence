/* ============================================================================
 * dxf.js — Native AutoCAD R12 ASCII DXF Exporter (CypCut Fiber-Laser Ready)
 *          EXACTLY 2 Layers:
 *            - CUT     (ACI 3 = Green  / Zelena) -> Laser cutting contours & holes
 *            - ENGRAVE (ACI 6 = Pink   / Roza)   -> Laser marking / engraving lines
 *          + Pure-JS PKZIP Archive Builder (CRC32 + STORE, zero dependencies)
 * ========================================================================== */
(function (global) {
  'use strict';

  const RAD2DEG = 180 / Math.PI;

  // CypCut 6.4 / AutoCAD Color Index (ACI) mapping:
  //   3   = Green (#00FF00)     -> CypCut Layer 1 (Cutting contours, slots & holes)
  //   211 = Soft Pink (#FF7FBF) -> CypCut Layer 2 (#FF80C0, Marking / Engraving grid & labels)
  const LAYER_COLOR = {
    CUT: '3',
    ENGRAVE: '211',
  };

  function f(num) {
    return Number(num).toFixed(4);
  }

  function normDeg(rad) {
    let d = (rad * RAD2DEG) % 360;
    if (d < 0) d += 360;
    return d;
  }

  /**
   * Convert a geometry primitive (LINE / ARC) shifted by (ox, oy) into DXF entity lines.
   * Emits BOTH Layer ('8') and explicit ACI Color ('62') so CypCut maps colors identically
   * whether configured for By-Layer or By-Color import!
   * Note: DXF ARC is ALWAYS counter-clockwise from startAngle (50) to endAngle (51).
   */
  function primToDxf(p, ox, oy, layer) {
    const color = LAYER_COLOR[layer] || '3';
    if (p.type === 'LINE') {
      const x1 = p.x1 + ox, y1 = p.y1 + oy;
      const x2 = p.x2 + ox, y2 = p.y2 + oy;
      // Filter degenerate micro-segments (< 0.001 mm) that trigger CypCut open-contour warnings
      if (Math.hypot(x2 - x1, y2 - y1) < 1e-3) return [];
      return [
        '0', 'LINE',
        '8', layer,
        '62', color,
        '10', f(x1),
        '20', f(y1),
        '30', '0.0',
        '11', f(x2),
        '21', f(y2),
        '31', '0.0',
      ];
    }
    if (p.type === 'ARC') {
      if (!p.r || p.r < 0.05) return [];
      const a1 = normDeg(p.startAngle);
      const a2 = normDeg(p.endAngle);
      if (Math.abs(a1 - a2) < 1e-3) return [];
      // If primitive is CW (ccw === false), swap start & end so DXF CCW arc traces the exact same curve!
      const startDeg = p.ccw ? a1 : a2;
      const endDeg = p.ccw ? a2 : a1;
      return [
        '0', 'ARC',
        '8', layer,
        '62', color,
        '10', f(p.cx + ox),
        '20', f(p.cy + oy),
        '30', '0.0',
        '40', f(p.r),
        '50', f(startDeg),
        '51', f(endDeg),
      ];
    }
    return [];
  }

  function circleToDxf(cx, cy, r, layer) {
    if (!r || r < 0.05) return [];
    const color = LAYER_COLOR[layer] || '3';
    return [
      '0', 'CIRCLE',
      '8', layer,
      '62', color,
      '10', f(cx),
      '20', f(cy),
      '30', '0.0',
      '40', f(r),
    ];
  }

  function buildDxfDocument(entityLines, extMinX, extMinY, extMaxX, extMaxY, unit) {
    const isInch = unit === 'inch';
    const insUnits = isInch ? '1' : '4';     // 4 = mm, 1 = inches
    const measurement = isInch ? '0' : '1';  // 1 = metric (mm), 0 = imperial
    const out = [
      '0', 'SECTION',
      '2', 'HEADER',
      '9', '$ACADVER', '1', 'AC1009',
      '9', '$MEASUREMENT', '70', measurement,
      '9', '$INSUNITS', '70', insUnits,
      '9', '$EXTMIN', '10', f(extMinX), '20', f(extMinY), '30', '0.0',
      '9', '$EXTMAX', '10', f(extMaxX), '20', f(extMaxY), '30', '0.0',
      '0', 'ENDSEC',
      '0', 'SECTION',
      '2', 'TABLES',
      '0', 'TABLE',
      '2', 'LTYPE',
      '70', '1',
      '0', 'LTYPE',
      '2', 'CONTINUOUS',
      '70', '0',
      '3', 'Solid line',
      '72', '65',
      '73', '0',
      '40', '0.0',
      '0', 'ENDTAB',
      '0', 'TABLE',
      '2', 'LAYER',
      '70', '3',
      '0', 'LAYER',
      '2', '0',
      '70', '0',
      '62', '7',
      '6', 'CONTINUOUS',
      '0', 'LAYER',
      '2', 'CUT',
      '70', '0',
      '62', '3',
      '6', 'CONTINUOUS',
      '0', 'LAYER',
      '2', 'ENGRAVE',
      '70', '0',
      '62', '211',
      '6', 'CONTINUOUS',
      '0', 'ENDTAB',
      '0', 'ENDSEC',
      '0', 'SECTION',
      '2', 'ENTITIES',
      ...entityLines,
      '0', 'ENDSEC',
      '0', 'EOF',
      '',
    ];
    return out.join('\r\n');
  }

  /**
   * Append a single part's geometry at offset (ox, oy) with optional 90° CCW rotation,
   * scaled by scaleFactor (1 for mm, 1/25.4 for inch).
   */
  function appendPartEntities(target, part, ox, oy, scale, rot) {
    const s = scale || 1;
    const isRot = rot === 90;
    const angleOff = isRot ? Math.PI / 2 : 0;
    const mapPt = (x, y) => isRot ? { x: -y * s, y: x * s } : { x: x * s, y: y * s };

    const mapPrim = (p) => {
      if (p.type === 'LINE') {
        const a = mapPt(p.x1, p.y1);
        const b = mapPt(p.x2, p.y2);
        return { type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
      }
      const c = mapPt(p.cx, p.cy);
      return {
        type: 'ARC',
        cx: c.x,
        cy: c.y,
        r: p.r * s,
        startAngle: p.startAngle + angleOff,
        endAngle: p.endAngle + angleOff,
        ccw: p.ccw,
      };
    };

    const sox = ox * s;
    const soy = oy * s;

    for (let i = 0; i < part.outer.length; i++) {
      target.push(...primToDxf(mapPrim(part.outer[i]), sox, soy, 'CUT'));
    }
    for (let c = 0; c < part.cutouts.length; c++) {
      const co = part.cutouts[c];
      for (let i = 0; i < co.length; i++) {
        target.push(...primToDxf(mapPrim(co[i]), sox, soy, 'CUT'));
      }
    }
    for (let i = 0; i < part.holes.length; i++) {
      const h = part.holes[i];
      const hc = mapPt(h.x, h.y);
      target.push(...circleToDxf(hc.x + sox, hc.y + soy, (h.d / 2) * s, 'CUT'));
    }
    for (let i = 0; i < part.engrave.length; i++) {
      const e = part.engrave[i];
      if (e.type === 'ARC') {
        target.push(...primToDxf(mapPrim(e), sox, soy, 'ENGRAVE'));
      } else {
        const a = mapPt(e.x1, e.y1);
        const b = mapPt(e.x2, e.y2);
        target.push(...primToDxf(
          { type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y },
          sox, soy, 'ENGRAVE'
        ));
      }
    }
  }

  /**
   * Generate DXF string for a single unique part centered at (0, 0).
   */
  function exportPartDXF(part, unit) {
    const scale = unit === 'inch' ? 1 / 25.4 : 1;
    const entities = [];
    appendPartEntities(entities, part, 0, 0, scale, 0);
    const hw = (part.width / 2) * scale;
    const hh = (part.height / 2) * scale;
    return buildDxfDocument(entities, -hw, -hh, hw, hh, unit);
  }

  /**
   * Generate ready-to-cut CypCut DXF string for ONE portrait steel sheet with origin (0, 0) at bottom-left.
   * Contains ONLY the 2 process layers: CUT (Green, ACI 3) and ENGRAVE (Pink/Magenta, ACI 6) —
   * zero extra sheet-border lines so CypCut never cuts the raw plate perimeter!
   */
  function exportSingleSheetDXF(sheet, unit) {
    const scale = unit === 'inch' ? 1 / 25.4 : 1;
    const entities = [];
    for (let i = 0; i < sheet.instances.length; i++) {
      const inst = sheet.instances[i];
      appendPartEntities(entities, inst.part, inst.localCx, inst.localCy, scale, inst.rot || 0);
    }
    return buildDxfDocument(entities, 0, 0, sheet.w * scale, sheet.h * scale, unit);
  }

  /**
   * Generate CypCut-ready DXF string for the complete multi-sheet nested 2D layout (2 layers: CUT + ENGRAVE).
   */
  function exportFullLayoutDXF(model) {
    const unit = model.cfg.unit || 'mm';
    const scale = unit === 'inch' ? 1 / 25.4 : 1;
    const entities = [];
    for (let i = 0; i < model.instances2D.length; i++) {
      const inst = model.instances2D[i];
      appendPartEntities(entities, inst.part, inst.cx, inst.cy, scale, inst.rot || 0);
    }
    const b = model.layoutBounds;
    return buildDxfDocument(entities, b.minX * scale, b.minY * scale, b.maxX * scale, b.maxY * scale, unit);
  }

  // ==========================================================================
  // Pure-JS PKZIP Builder (CRC-32 + STORE, 100% standards-compliant)
  // ==========================================================================
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function createZipUint8Array(files) {
    // files: [{ name: string, content: string | Uint8Array }]
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

    for (let i = 0; i < files.length; i++) {
      const nameBytes = encoder.encode(files[i].name);
      const rawContent = files[i].content;
      const dataBytes = rawContent instanceof Uint8Array
        ? rawContent
        : encoder.encode(String(rawContent));
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 flag
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lh, 30).set(nameBytes);

      localParts.push(new Uint8Array(lh), dataBytes);

      // Central Directory Header (46 bytes + name)
      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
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
      offset += 30 + nameBytes.length + size;
    }

    const centralSize = centralParts.reduce((acc, u) => acc + u.length, 0);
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

    const allChunks = [...localParts, ...centralParts, new Uint8Array(eocd)];
    const totalLen = allChunks.reduce((acc, u) => acc + u.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (let i = 0; i < allChunks.length; i++) {
      out.set(allChunks[i], pos);
      pos += allChunks[i].length;
    }
    return out;
  }

  function createZipBlob(files) {
    return new Blob([createZipUint8Array(files)], { type: 'application/zip' });
  }

  /**
   * Compress raw bytes using native browser CompressionStream('deflate-raw') (RFC 1951).
   * Falls back cleanly to null if unsupported, in which case PKZIP STORE (method 0) is used.
   */
  async function deflateRawAsync(bytes) {
    if (typeof CompressionStream !== 'function' || bytes.length < 128) return null;
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const reader = cs.readable.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.length) {
          chunks.push(value);
          total += value.length;
        }
      }
      if (total >= bytes.length) return null;
      const out = new Uint8Array(total);
      let pos = 0;
      for (let i = 0; i < chunks.length; i++) {
        out.set(chunks[i], pos);
        pos += chunks[i].length;
      }
      return out;
    } catch (err) {
      return null;
    }
  }

  /**
   * Pure-JS PKZIP Builder with real DEFLATE compression (method 8) — cuts ASCII DXF & IGES
   * archive size by 8x–15x (e.g. 2.0 MB -> ~170 KB) for fast, reliable web-hosting & Gmail delivery!
   */
  async function createZipUint8ArrayAsync(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

    for (let i = 0; i < files.length; i++) {
      const nameStr = String(files[i].name);
      const nameBytes = encoder.encode(nameStr);
      const rawContent = files[i].content;
      const rawBytes = rawContent instanceof Uint8Array
        ? rawContent
        : encoder.encode(String(rawContent));
      const crc = crc32(rawBytes);
      const uncompSize = rawBytes.length;

      const lower = nameStr.toLowerCase();
      const alreadyCompressed = lower.endsWith('.zip') || lower.endsWith('.png') || lower.endsWith('.jpg');
      const deflated = alreadyCompressed ? null : await deflateRawAsync(rawBytes);
      const method = deflated ? 8 : 0; // 8 = DEFLATE, 0 = STORE
      const payload = deflated || rawBytes;
      const compSize = payload.length;

      // Local File Header (30 bytes + name)
      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed (2.0 for DEFLATE)
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, method, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, compSize, true);
      lv.setUint32(22, uncompSize, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lh, 30).set(nameBytes);

      localParts.push(new Uint8Array(lh), payload);

      // Central Directory Header (46 bytes + name)
      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, method, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, compSize, true);
      cv.setUint32(24, uncompSize, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(ch, 46).set(nameBytes);

      centralParts.push(new Uint8Array(ch));
      offset += 30 + nameBytes.length + compSize;
    }

    const centralSize = centralParts.reduce((acc, u) => acc + u.length, 0);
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

    const allChunks = [...localParts, ...centralParts, new Uint8Array(eocd)];
    const totalLen = allChunks.reduce((acc, u) => acc + u.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (let i = 0; i < allChunks.length; i++) {
      out.set(allChunks[i], pos);
      pos += allChunks[i].length;
    }
    return out;
  }

  async function createZipBlobAsync(files) {
    const bytes = await createZipUint8ArrayAsync(files);
    return new Blob([bytes], { type: 'application/zip' });
  }

  /**
   * Build structured Dalmafence Order Package files:
   *  - zipFiles: organized folders (DXF_NESTING_CYPCUT/, IGS_NESTING_CIJEVI/, DXF_POJEDINACNI_DIJELOVI/, Excel, README)
   *  - directNestedFiles: ready-to-cut nested sheet DXFs (CypCut 2-layer: CUT green / ENGRAVE pink)
   *                       + nested tube IGES (.igs) files for direct email attachment!
   */
  function buildOrderPackageEntries(model, quote, clientInfo, quoteId) {
    const unit = model.cfg.unit || 'mm';
    const c = clientInfo || {};
    const zipFiles = [];
    const directNestedFiles = [];

    // 1. Excel Cost & Profit Workbook (.xlsx)
    if (global.WTG && global.WTG.Excel) {
      const xlsxBytes = global.WTG.Excel.generateCostProfitXlsxBytes(model, quote, c, quoteId);
      zipFiles.push({
        name: `Trosak_i_Profit_${quoteId}.xlsx`,
        content: xlsxBytes,
      });
    }

    // 2. Ready-to-Cut CypCut Nested Sheet DXFs (2 layers: CUT Green ACI 3 + ENGRAVE Pink ACI 6)
    const nestLines = [];
    if (model.nesting && model.nesting.sheets && model.nesting.sheets.length > 0) {
      for (const sh of model.nesting.sheets) {
        const baseName = `NEST_LIM_${sh.index}_${sh.w}x${sh.h}_CypCut.dxf`;
        const dxfStr = exportSingleSheetDXF(sh, unit);
        zipFiles.push({
          name: `DXF_NESTING_CYPCUT/${baseName}`,
          content: dxfStr,
        });
        directNestedFiles.push({
          name: baseName,
          content: dxfStr,
          mime: 'application/dxf',
          kind: 'dxf',
        });
        nestLines.push(
          ` - DXF_NESTING_CYPCUT/${baseName.padEnd(32)} | Uspravni lim ${sh.w}×${sh.h} mm | Dijelova: ${sh.instances.length} | Iskorištenost: ${sh.utilizationPct.toFixed(1)}% (otpad ${sh.scrapPct.toFixed(1)}%)`
        );
      }
    }

    // 2b. Full Multi-Sheet Nested Layout DXF (overview of all nested sheets in one file)
    zipFiles.push({
      name: `DXF_NESTING_CYPCUT/0_SVI_LIMOVI_${model.dims.L}x${model.dims.W}_CypCut.dxf`,
      content: exportFullLayoutDXF(model),
    });

    // 3. Individual Part DXFs (centered at 0,0 for manual re-nesting in CypCut if needed)
    const bomLines = [];
    for (const part of model.parts) {
      const safeName = part.codeName.replace(/\s+/g, '_');
      const prefix = part.isAccessory ? 'ACC_' : '';
      const fname = `${prefix}${safeName}_x${part.qty}_CypCut.dxf`;
      zipFiles.push({
        name: `DXF_POJEDINACNI_DIJELOVI/${fname}`,
        content: exportPartDXF(part, unit),
      });
      bomLines.push(
        ` - ${fname.padEnd(34)} | Kom: ${String(part.qty).padEnd(3)} | ${Math.round(part.width)} x ${Math.round(part.height)} mm | ${part.unitWeightKg.toFixed(1)} kg/kom | ${part.holes.length} rupa/kom`
      );
    }

    const accSummaryLines = [];
    const selectedAcc = (quote.accessoriesBreakdown || []).filter(a => a.qty > 0);
    if (selectedAcc.length > 0) {
      accSummaryLines.push('');
      accSummaryLines.push(`ALATI ZA PRIČVRŠĆIVANJE / PRIBOR (${quote.accessoriesCount} kom, ${quote.accessoriesWeightKg.toFixed(1)} kg, ${quote.accessoriesPriceGross.toFixed(2)} EUR s PDV-om):`);
      for (const a of selectedAcc) {
        accSummaryLines.push(
          ` - [${a.code}] ${a.nameHr.padEnd(32)} | ×${String(a.qty).padEnd(3)} | ${a.dimsText.padEnd(20)} | ${a.totalWeightKg.toFixed(1)} kg | ${a.linePriceGross.toFixed(2)} EUR`
        );
      }
    }

    // 3b. IGES 5.3 (.igs) 3D Tube Laser Files (nested 3m/6m bars with 30cm chuck dead zone + single cut tube!)
    const tubeLines = [];
    const tn = model.tubeNesting;
    if (model.dims.enableLegs && tn && tn.totalBars > 0 && global.WTG && global.WTG.IGES) {
      const IGES = global.WTG.IGES;
      const d = model.dims;
      const cornerSlots = Array.isArray(d.cornerLegTubeSlots) ? d.cornerLegTubeSlots : [];
      const hasCornerSlots = cornerSlots.length > 0;
      const cornerQty = Math.min(4, d.totalLegsCount);
      const midQty = Math.max(0, d.totalLegsCount - cornerQty);

      const singleBase = hasCornerSlots
        ? `CIJEV_KUTNA_${d.legTubeW}x${d.legTubeD}x${d.legTubeWall}_L${d.legTubeCutLength}mm_UTORI_x${cornerQty}.igs`
        : `CIJEV_${d.legTubeW}x${d.legTubeD}x${d.legTubeWall}_L${d.legTubeCutLength}mm_x${d.totalLegsCount}.igs`;
      const singlePath = `IGS_NESTING_CIJEVI/${singleBase}`;
      const singleIgsStr = IGES.exportSingleTubeIGS(
        d.legTubeW, d.legTubeD, d.legTubeWall, d.legTubeCutLength, singleBase,
        hasCornerSlots ? cornerSlots : []
      );
      zipFiles.push({
        name: singlePath,
        content: singleIgsStr,
      });

      let midSingleBase = null;
      let midSingleIgsStr = null;
      if (hasCornerSlots && midQty > 0) {
        midSingleBase = `CIJEV_SREDNJA_${d.legTubeW}x${d.legTubeD}x${d.legTubeWall}_L${d.legTubeCutLength}mm_x${midQty}.igs`;
        midSingleIgsStr = IGES.exportSingleTubeIGS(
          d.legTubeW, d.legTubeD, d.legTubeWall, d.legTubeCutLength, midSingleBase, []
        );
        zipFiles.push({
          name: `IGS_NESTING_CIJEVI/${midSingleBase}`,
          content: midSingleIgsStr,
        });
      }

      tubeLines.push('');
      tubeLines.push(`NESTING CIJEVI ZA LASER CIJEVI — IGES 5.3 (.igs) [Profil ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm]:`);
      tubeLines.push(` - Šipke: ${tn.formatSummary} (${tn.totalStockM.toFixed(1)} m) | Iskorištenost: ${tn.utilizationPct.toFixed(1)}% | Mrtva zona čeljusti: ${tn.deadZoneMm} mm (${(tn.deadZoneMm / 10).toFixed(0)} cm)/šipki | Razmak reza: ${tn.kerfMm} mm${hasCornerSlots ? ' | 3 utora na kutnim cijevima za spoj nosača kotača' : ''}`);
      tubeLines.push(` - Pojedinačna cijev (za TubesT auto-nesting): ${singlePath}`);
      if (midSingleBase) {
        tubeLines.push(` - Pojedinačna srednja cijev (bez utora): IGS_NESTING_CIJEVI/${midSingleBase}`);
      }
      for (const bar of tn.bars) {
        const barBase = `NEST_CIJEV_${bar.index}_${bar.spec.id}_${d.legTubeW}x${d.legTubeD}x${d.legTubeWall}.igs`;
        const barPath = `IGS_NESTING_CIJEVI/${barBase}`;
        const barIgsStr = IGES.exportNestedBarIGS(bar, d.legTubeW, d.legTubeD, d.legTubeWall, barBase);
        zipFiles.push({
          name: barPath,
          content: barIgsStr,
        });
        directNestedFiles.push({
          name: barBase,
          content: barIgsStr,
          mime: 'application/octet-stream',
          kind: 'igs',
        });
        tubeLines.push(
          ` - ${barPath.padEnd(48)} | Šipka ${bar.lengthMm} mm (rez max ${bar.usableLenMm} mm, čeljust ${bar.deadZoneMm} mm) | Kom: ${bar.pieces.length} | Iskor: ${bar.utilizationPct.toFixed(1)}% | Ostatak: ${Math.round(bar.remnantMm)} mm`
        );
      }
      // Also attach single cut leg IGES for direct TubesT/TubePro import
      directNestedFiles.push({
        name: singleBase,
        content: singleIgsStr,
        mime: 'application/octet-stream',
        kind: 'igs',
      });
      if (midSingleBase && midSingleIgsStr) {
        directNestedFiles.push({
          name: midSingleBase,
          content: midSingleIgsStr,
          mime: 'application/octet-stream',
          kind: 'igs',
        });
      }
    }

    // 4. README_PONUDA.txt
    const nst = model.nesting;
    const readmeLines = [
      `DALMAFENCE — NARUDŽBA / PONUDA STOLA ZA ZAVARIVANJE (${quoteId})`,
      '====================================================================',
      `Datum: ${new Date().toLocaleString('hr-HR')}`,
      `Klijent: ${c.name || '-'}`,
      `E-mail:  ${c.email || '-'}`,
      `Telefon: ${c.phone || '-'}`,
      `Napomena: ${c.notes || '-'}`,
      '',
      'SPECIFIKACIJA STOLA:',
      ` - Dimenzije: ${model.dims.L} x ${model.dims.W} x ${model.dims.H} mm`,
      ` - Debljina lima: ${model.dims.t} mm | Zazor spoja: ${model.dims.c} mm`,
      ` - Sustav rupa: ${model.cfg.fixturePreset} (Ø${model.cfg.holeDiameter} mm, korak ${model.cfg.pitch} mm, ${model.cfg.holePattern})`,
      ` - Izvedba: ${quote.buildOption === 'welded' ? 'Gotov zavareni stol' : 'DIY Kit (laserski rezani dijelovi)'}`,
      ` - Neto masa čelika: ${quote.netWeightKg.toFixed(1)} kg (bruto s ${quote.wastePercent}% otpada: ${quote.grossWeightKg.toFixed(1)} kg)`,
      ` - Duljina rezanja: ${quote.cutLengthM.toFixed(2)} m | Broj rupa: ${quote.holesCount} | Graviranje: ${quote.engraveLengthM.toFixed(2)} m`,
      '',
      'OPTIMALNI NESTING LIMOVA (USPRAVNO POZICIONIRANO — CYPCUT 2 LAYERA):',
      ' - Layer CUT     (ZELENA, ACI 3   / CypCut Layer 1): rezanje kontura, rupa i utora',
      ' - Layer ENGRAVE (ROZA,   ACI 211 / CypCut Layer 2): graviranje mreže i oznaka',
      nst && nst.totalSheets > 0
        ? ` - Ukupno limova: ${nst.totalSheets} kom (${nst.formatSummary}) | Površina limova: ${nst.totalSheetAreaM2.toFixed(2)} m² | Iskorištenost: ${nst.utilizationPct.toFixed(1)}% (otpad ${nst.scrapPct.toFixed(1)}%)`
        : ' - Nema nesting podataka',
      ...nestLines,
      ...tubeLines,
      ...accSummaryLines,
      '',
      'FINANCIJSKA KALKULACIJA (detalji i formule u Excel tablici):',
      ` - Naš ukupni trošak:       ${quote.totalCost.toFixed(2)} EUR`,
      ` - Čisti profit (${quote.marginPct}%):   ${quote.profit.toFixed(2)} EUR`,
      ` - Ponuda za klijenta neto: ${quote.priceNet.toFixed(2)} EUR`,
      ` - PDV (${quote.vatPct}%):               ${quote.vatAmount.toFixed(2)} EUR`,
      ` - UKUPNA PONUDA S PDV-om:  ${quote.priceGross.toFixed(2)} EUR`,
      '',
      'POPIS POJEDINAČNIH DXF DIJELOVA (u mapi DXF_POJEDINACNI_DIJELOVI/):',
      ...bomLines,
    ];

    zipFiles.push({ name: 'README_PONUDA.txt', content: readmeLines.join('\r\n') });
    return { zipFiles, directNestedFiles };
  }

  function exportOrderPackageZipBlob(model, quote, clientInfo, quoteId) {
    const pkg = buildOrderPackageEntries(model, quote, clientInfo, quoteId);
    return createZipBlob(pkg.zipFiles);
  }

  async function exportOrderPackageZipBlobAsync(model, quote, clientInfo, quoteId) {
    const pkg = buildOrderPackageEntries(model, quote, clientInfo, quoteId);
    const zipBlob = await createZipBlobAsync(pkg.zipFiles);
    return { zipBlob, directNestedFiles: pkg.directNestedFiles, totalFilesInZip: pkg.zipFiles.length };
  }

  /**
   * Build ZIP archive containing each unique part DXF (with qty in filename) + README_BOM.txt
   */
  function exportPartsZipBlob(model) {
    const unit = model.cfg.unit || 'mm';
    const files = [];
    const lines = [
      'WELDING TABLE LASER CUTTING PACKAGE (BOM)',
      '=========================================',
      `Dimensions: ${model.dims.L} x ${model.dims.W} x ${model.dims.H} mm`,
      `Metal Thickness: ${model.dims.t} mm | Clearance: ${model.dims.c} mm`,
      `Fixture System: ${model.cfg.fixturePreset} (Hole ${model.cfg.holeDiameter} mm, Pitch ${model.cfg.pitch} mm, Margin ${model.cfg.margin} mm)`,
      `DXF Units: ${unit}`,
      `Estimated Steel Weight: ${model.metrics.totalWeightKg.toFixed(1)} kg`,
      `Total Cut Length: ${(model.metrics.totalCutLengthMm / 1000).toFixed(2)} m`,
      `Total Holes: ${model.metrics.totalHolesCount}`,
      '',
      'PARTS LIST:',
    ];

    for (const part of model.parts) {
      const safeName = part.codeName.replace(/\s+/g, '_');
      const fname = `${safeName}_x${part.qty}.dxf`;
      files.push({
        name: fname,
        content: exportPartDXF(part, unit),
      });
      lines.push(
        ` - ${fname.padEnd(26)} | Qty: ${String(part.qty).padEnd(3)} | ${Math.round(part.width)} x ${Math.round(part.height)} mm | ${part.unitWeightKg.toFixed(1)} kg/pc | ${part.holes.length} holes/pc`
      );
    }

    lines.push('');
    lines.push('LAYERS (CYPCUT COMPATIBLE):');
    lines.push(' - CUT     (Green / ACI 3)   : Laser cut outer contours (LINE + ARC dog-bones), internal slots, and holes (CIRCLE).');
    lines.push(' - ENGRAVE (Magenta / ACI 6) : Laser marking grid lines and optional part name markings.');
    lines.push('');
    lines.push('NOTE: Always verify material thickness and kerf/clearance tolerances in your CAM software before cutting.');

    files.push({ name: 'README_BOM.txt', content: lines.join('\r\n') });
    return createZipBlob(files);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  global.WTG = global.WTG || {};
  global.WTG.DXF = {
    exportPartDXF,
    exportSingleSheetDXF,
    exportFullLayoutDXF,
    exportPartsZipBlob,
    buildOrderPackageEntries,
    exportOrderPackageZipBlob,
    exportOrderPackageZipBlobAsync,
    createZipUint8Array,
    createZipUint8ArrayAsync,
    createZipBlob,
    createZipBlobAsync,
    triggerDownload,
  };
})(window);
