/* ============================================================================
 * procurementPdf.js — Pure-JS Native A4 PDF 1.4 Generator for Material
 *                     Procurement (Nalog za nabavu materijala — Limovi & Cijevi)
 *
 * Generates a crisp, print-ready A4 PDF directly in the browser (zero external
 * libraries) containing:
 *  - Exact raw steel sheets to order (grouped by nested format, thickness, qty, m², gross kg)
 *  - Exact raw steel tube bars to order (3 m / 6 m bars, profile W×D×wall, R, qty, m, gross kg)
 *  - Optional mounting hardware checklist (M20 weld nuts, leveling feet, corner castors — ref only)
 *  - Material mass & estimated procurement cost summary + order approval footer
 *
 * Included automatically inside the order ZIP archive AND downloadable directly
 * from the Admin panel ("Nabava PDF (.pdf)").
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6; // 7850 kg/m³

  // Exact WinAnsiEncoding byte conversion (native €, ×, °, –, •, š, ž; clean ASCII for č/ć/đ so zero mojibake in any PDF viewer!)
  const WINANSI_MAP = {
    '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, 'Š': 0x8A, '‹': 0x8B, 'Ž': 0x8E,
    '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
    'š': 0x9A, '›': 0x9B, 'ž': 0x9E, '°': 0xB0, '±': 0xB1, '²': 0xB2, '³': 0xB3,
    '×': 0xD7, 'Ø': 0xD8, 'ø': 0xF8,
  };
  const TRANSLIT_MAP = {
    'č': 'c', 'ć': 'c', 'đ': 'dj', 'Č': 'C', 'Ć': 'C', 'Đ': 'Dj',
  };

  function encodePdfText(raw) {
    const str = String(raw == null ? '' : raw);
    let out = '(';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (TRANSLIT_MAP[ch]) {
        out += TRANSLIT_MAP[ch];
        continue;
      }
      const code = ch.charCodeAt(0);
      if (ch === '\\' || ch === '(' || ch === ')') {
        out += '\\' + ch;
      } else if (code >= 32 && code <= 126) {
        out += ch;
      } else if (WINANSI_MAP[ch] != null) {
        out += '\\' + WINANSI_MAP[ch].toString(8).padStart(3, '0');
      } else if (code >= 160 && code <= 255) {
        out += '\\' + code.toString(8).padStart(3, '0');
      } else {
        out += ' ';
      }
    }
    out += ')';
    return out;
  }

  function approxTextWidth(str, fontSize, isBold) {
    const s = String(str == null ? '' : str);
    let units = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if ('ilI.,:;!| '.includes(c)) units += 0.28;
      else if ('fjt()[]-'.includes(c)) units += 0.34;
      else if ('mwMW@'.includes(c)) units += 0.84;
      else if (c >= 'A' && c <= 'Z') units += 0.67;
      else if (c >= '0' && c <= '9') units += 0.56;
      else units += 0.53;
    }
    return units * fontSize * (isBold ? 1.04 : 1.0);
  }

  function rgb(r, g, b) {
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
  }

  function fmtNum(val, dec) {
    const n = Number(val) || 0;
    return n.toFixed(dec != null ? dec : 2).replace('.', ',');
  }

  function fmtEur(val) {
    const n = Number(val) || 0;
    const parts = n.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${parts[0]},${parts[1]} €`;
  }

  /**
   * Minimalist multi-page PDF 1.4 builder with exact byte-offset xref table
   */
  class PdfDoc {
    constructor() {
      this.pageW = 595.28; // A4 width (pt)
      this.pageH = 841.89; // A4 height (pt)
      this.pages = [];
      this.cur = [];
      this.pages.push(this.cur);
    }

    newPage() {
      this.cur = [];
      this.pages.push(this.cur);
    }

    // Convert top-down Y (mm-like visual coords from top of A4) to PDF bottom-up Y
    y(topY) {
      return (this.pageH - topY).toFixed(2);
    }

    fillRect(x, topY, w, h, colorRgb) {
      const by = this.pageH - topY - h;
      this.cur.push(`${rgb(...colorRgb)} rg ${x.toFixed(2)} ${by.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }

    strokeRect(x, topY, w, h, colorRgb, lineW) {
      const by = this.pageH - topY - h;
      this.cur.push(`${rgb(...colorRgb)} RG ${(lineW || 0.7).toFixed(2)} w ${x.toFixed(2)} ${by.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    }

    line(x1, topY1, x2, topY2, colorRgb, lineW) {
      this.cur.push(
        `${rgb(...colorRgb)} RG ${(lineW || 0.7).toFixed(2)} w ` +
        `${x1.toFixed(2)} ${this.y(topY1)} m ${x2.toFixed(2)} ${this.y(topY2)} l S`
      );
    }

    text(str, x, topBaselineY, opts) {
      const o = opts || {};
      const size = o.size || 9.5;
      const bold = !!o.bold;
      const font = bold ? 'F2' : 'F1';
      const color = o.color || [15, 23, 42];
      const align = o.align || 'left';
      let tx = x;
      if (align === 'right') {
        tx = x - approxTextWidth(str, size, bold);
      } else if (align === 'center') {
        tx = x - approxTextWidth(str, size, bold) / 2;
      }
      this.cur.push(
        `BT /${font} ${size.toFixed(1)} Tf ${rgb(...color)} rg ` +
        `1 0 0 1 ${tx.toFixed(2)} ${this.y(topBaselineY)} Tm ${encodePdfText(str)} Tj ET`
      );
    }

    buildUint8Array() {
      const objects = [];
      const addObj = (body) => {
        objects.push(body);
        return objects.length;
      };

      const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

      const pagesObjId = addObj(''); // placeholder, filled after page objects are created
      const pageIds = [];

      for (const ops of this.pages) {
        const streamStr = ops.join('\n') + '\n';
        const contentId = addObj(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream`);
        const pageId = addObj(
          `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${this.pageW.toFixed(2)} ${this.pageH.toFixed(2)}] ` +
          `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
        );
        pageIds.push(pageId);
      }

      objects[pagesObjId - 1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`;
      const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`);

      // Assemble ASCII/Latin-1 bytes cleanly with exact byte offsets for xref
      const chunks = [];
      let byteLen = 0;
      const pushAscii = (s) => {
        const arr = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i) & 0xFF;
        chunks.push(arr);
        byteLen += arr.length;
      };

      pushAscii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

      const offsets = [0];
      for (let i = 0; i < objects.length; i++) {
        offsets.push(byteLen);
        pushAscii(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
      }

      const xrefOffset = byteLen;
      pushAscii(`xref\n0 ${objects.length + 1}\n`);
      pushAscii('0000000000 65535 f \n');
      for (let i = 1; i <= objects.length; i++) {
        pushAscii(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
      }
      pushAscii(
        `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n` +
        `startxref\n${xrefOffset}\n%%EOF\n`
      );

      const out = new Uint8Array(byteLen);
      let pos = 0;
      for (const c of chunks) {
        out.set(c, pos);
        pos += c.length;
      }
      return out;
    }
  }

  /**
   * Generate Dalmafence Material Procurement PDF (.pdf) as Uint8Array
   */
  function generateProcurementPdfBytes(model, quote, clientInfo, quoteId) {
    const d = model.dims;
    const c = clientInfo || {};
    const q = quote || {};
    const nst = model.nesting || { sheets: [], totalSheets: 0, totalSheetAreaM2: 0, utilizationPct: 0, scrapPct: 0 };
    const tn = model.tubeNesting || { bars: [], totalBars: 0, totalStockM: 0, utilizationPct: 0, deadZoneMm: 300, kerfMm: 0 };
    const doc = new PdfDoc();

    const M = 36; // page margin (pt)
    const W = doc.pageW - 2 * M; // 523.28 pt content width
    const C_EMERALD = [4, 40, 38];
    const C_GOLD = [212, 175, 55];
    const C_GOLD_LIGHT = [243, 217, 139];
    const C_TEXT = [15, 23, 42];
    const C_MUTED = [100, 116, 139];
    const C_LINE = [203, 213, 225];
    const C_ROW_ALT = [248, 250, 252];
    const C_TOTAL_BG = [236, 253, 245];
    const C_WHITE = [255, 255, 255];

    const dateStr = new Date().toLocaleDateString('hr-HR');
    const qidStr = quoteId || 'DF-NABAVA';
    const clientStr = (c.name && c.name.trim()) ? c.name.trim() : 'Interni nalog';

    // ==================== HEADER BANNER ====================
    doc.fillRect(0, 0, doc.pageW, 86, C_EMERALD);
    doc.fillRect(0, 86, doc.pageW, 3.5, C_GOLD);

    doc.text('DALMAFENCE — PRECISION STEEL', M, 28, { size: 9, bold: true, color: C_GOLD_LIGHT });
    doc.text('NALOG ZA NABAVU MATERIJALA (LIMOVI & CIJEVI)', M, 50, { size: 16, bold: true, color: C_WHITE });
    doc.text(
      `Stol ${d.L} × ${d.W} × ${d.H} mm  |  Lim t=${d.t} mm  |  Sustav ${model.cfg.fixturePreset} (Ø${model.cfg.holeDiameter}/${model.cfg.pitch} mm)`,
      M, 69, { size: 9.5, color: [203, 224, 219] }
    );

    doc.text(`Nalog / Ponuda: ${qidStr}`, doc.pageW - M, 32, { size: 9.5, bold: true, color: C_GOLD_LIGHT, align: 'right' });
    doc.text(`Datum: ${dateStr}`, doc.pageW - M, 48, { size: 9, color: C_WHITE, align: 'right' });
    doc.text(`Klijent: ${clientStr.slice(0, 34)}`, doc.pageW - M, 64, { size: 8.8, color: [203, 224, 219], align: 'right' });

    let y = 108;

    const ensureSpace = (neededPt) => {
      if (y + neededPt > doc.pageH - 54) {
        doc.newPage();
        y = 44;
      }
    };

    const drawSectionHeader = (num, title) => {
      ensureSpace(46);
      doc.fillRect(M, y, 22, 18, C_EMERALD);
      doc.text(num, M + 11, y + 12.5, { size: 9.5, bold: true, color: C_GOLD_LIGHT, align: 'center' });
      doc.text(title, M + 30, y + 13, { size: 11, bold: true, color: C_EMERALD });
      doc.line(M, y + 22, M + W, y + 22, C_GOLD, 1.0);
      y += 30;
    };

    // ==================== 1. STEEL SHEETS PROCUREMENT TABLE ====================
    drawSectionHeader('01', 'CELICNI LIMOVI ZA NABAVU (S235JR / S355J2 — LASERSKA KVALITETA)');

    // Group nested sheets by exact format (w × h)
    const sheetGroupsMap = new Map();
    for (const sh of (nst.sheets || [])) {
      const key = `${sh.w}x${sh.h}`;
      if (!sheetGroupsMap.has(key)) {
        sheetGroupsMap.set(key, { w: sh.w, h: sh.h, qty: 0, partsCount: 0, utilSum: 0 });
      }
      const g = sheetGroupsMap.get(key);
      g.qty += 1;
      g.partsCount += (sh.instances ? sh.instances.length : 0);
      g.utilSum += (sh.utilizationPct || 0);
    }
    const sheetGroups = Array.from(sheetGroupsMap.values());

    // Table header
    const sCols = [M, M + 138, M + 215, M + 282, M + 356, M + 440, M + W];
    doc.fillRect(M, y, W, 20, [241, 245, 249]);
    doc.strokeRect(M, y, W, 20, C_LINE, 0.6);
    doc.text('Format lima (mm)', sCols[0] + 6, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD });
    doc.text('Debljina', sCols[1] + 6, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD });
    doc.text('Kolicina', sCols[2] + 58, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
    doc.text('Povrsina', sCols[3] + 66, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
    doc.text('Iskorist.', sCols[4] + 74, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
    doc.text('Bruto masa', sCols[6] - 6, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
    y += 20;

    let totalSheetAreaM2 = 0;
    let totalSheetGrossKg = 0;
    let totalSheetQty = 0;

    if (sheetGroups.length === 0) {
      doc.strokeRect(M, y, W, 20, C_LINE, 0.5);
      doc.text('Nema generiranih limova u nestingu.', M + 6, y + 13, { size: 8.8, color: C_MUTED });
      y += 20;
    } else {
      sheetGroups.forEach((g, idx) => {
        ensureSpace(24);
        const areaOneM2 = (g.w * g.h) / 1e6;
        const areaTotM2 = areaOneM2 * g.qty;
        const massTotKg = (g.w * g.h * d.t * STEEL_DENSITY_KG_PER_MM3) * g.qty;
        const avgUtil = g.qty > 0 ? (g.utilSum / g.qty) : 0;
        totalSheetQty += g.qty;
        totalSheetAreaM2 += areaTotM2;
        totalSheetGrossKg += massTotKg;

        if (idx % 2 === 1) doc.fillRect(M, y, W, 20, C_ROW_ALT);
        doc.strokeRect(M, y, W, 20, C_LINE, 0.5);
        doc.text(`${g.w} × ${g.h} mm (uspravno)`, sCols[0] + 6, y + 13.5, { size: 9, bold: true, color: C_TEXT });
        doc.text(`${d.t} mm`, sCols[1] + 6, y + 13.5, { size: 9, color: C_TEXT });
        doc.text(`${g.qty} kom`, sCols[2] + 58, y + 13.5, { size: 9, bold: true, color: C_EMERALD, align: 'right' });
        doc.text(`${fmtNum(areaTotM2, 2)} m²`, sCols[3] + 66, y + 13.5, { size: 9, color: C_TEXT, align: 'right' });
        doc.text(`${fmtNum(avgUtil, 1)} %`, sCols[4] + 74, y + 13.5, { size: 9, color: C_MUTED, align: 'right' });
        doc.text(`${fmtNum(massTotKg, 1)} kg`, sCols[6] - 6, y + 13.5, { size: 9, bold: true, color: C_TEXT, align: 'right' });
        y += 20;
      });
    }

    // Total Sheets Row
    doc.fillRect(M, y, W, 22, C_TOTAL_BG);
    doc.strokeRect(M, y, W, 22, [134, 239, 172], 0.8);
    doc.text('UKUPNO LIMOVA ZA NABAVU:', sCols[0] + 6, y + 14.5, { size: 9, bold: true, color: C_EMERALD });
    doc.text(`${totalSheetQty} kom`, sCols[2] + 58, y + 14.5, { size: 9.2, bold: true, color: C_EMERALD, align: 'right' });
    doc.text(`${fmtNum(totalSheetAreaM2, 2)} m²`, sCols[3] + 66, y + 14.5, { size: 9.2, bold: true, color: C_EMERALD, align: 'right' });
    doc.text(`${fmtNum(nst.utilizationPct || 0, 1)} %`, sCols[4] + 74, y + 14.5, { size: 9, bold: true, color: C_EMERALD, align: 'right' });
    doc.text(`${fmtNum(totalSheetGrossKg, 1)} kg`, sCols[6] - 6, y + 14.5, { size: 9.5, bold: true, color: C_EMERALD, align: 'right' });
    y += 28;

    const netSheetKg = model.metrics ? (model.metrics.sheetWeightKg || 0) : 0;
    const accNote = (q.accessoriesCount || 0) > 0
      ? ` (ukljucuje ${q.accessoriesCount} kom pribora iz istog lima)`
      : '';
    doc.text(
      `Neto masa izrezanih dijelova iz lima: ${fmtNum(netSheetKg, 1)} kg  |  Dijelova na limovima: ${(nst.instances2D || []).length} kom${accNote}`,
      M, y + 6, { size: 8.1, color: C_MUTED }
    );
    y += 22;

    // ==================== 2. STEEL TUBES PROCUREMENT TABLE ====================
    drawSectionHeader('02', 'CELICNE CIJEVI ZA NOGE (EN 10219 SHS/RHS — LASER CIJEVI)');

    let totalTubeStockM = 0;
    let totalTubeGrossKg = 0;
    let totalTubeBarsQty = 0;

    const rOutVal = d.legTubeOuterRadius != null ? d.legTubeOuterRadius : d.legTubeWall * 2;
    const innerW = Math.max(0, d.legTubeW - 2 * d.legTubeWall);
    const innerD = Math.max(0, d.legTubeD - 2 * d.legTubeWall);
    const secAreaMm2 = Math.max(10, d.legTubeW * d.legTubeD - innerW * innerD);
    const kgPerMeterTube = secAreaMm2 * 1000 * STEEL_DENSITY_KG_PER_MM3;

    if (!d.enableLegs || !tn || tn.totalBars === 0) {
      doc.fillRect(M, y, W, 24, C_ROW_ALT);
      doc.strokeRect(M, y, W, 24, C_LINE, 0.5);
      doc.text('Noge od cijevi nisu ukljucene u ovu konfiguraciju stola — cijevi nije potrebno nabavljati.', M + 8, y + 15, { size: 9, color: C_MUTED });
      y += 34;
    } else {
      // Group stock bars by raw bar length (3000 mm / 6000 mm)
      const barGroupsMap = new Map();
      for (const bar of (tn.bars || [])) {
        const key = `${bar.lengthMm}`;
        if (!barGroupsMap.has(key)) {
          barGroupsMap.set(key, { lengthMm: bar.lengthMm, label: bar.spec ? bar.spec.id : `${bar.lengthMm / 1000}m`, qty: 0, pieces: 0 });
        }
        const bg = barGroupsMap.get(key);
        bg.qty += 1;
        bg.pieces += (bar.pieces ? bar.pieces.length : 0);
      }
      const barGroups = Array.from(barGroupsMap.values());

      const tCols = [M, M + 168, M + 258, M + 328, M + 414, M + W];
      doc.fillRect(M, y, W, 20, [241, 245, 249]);
      doc.strokeRect(M, y, W, 20, C_LINE, 0.6);
      doc.text('Profil cijevi (W×D×s, R)', tCols[0] + 6, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD });
      doc.text('Sipka (duljina)', tCols[1] + 6, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD });
      doc.text('Kom sipki', tCols[2] + 62, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
      doc.text('Ukupno (m)', tCols[3] + 78, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
      doc.text('Bruto masa', tCols[5] - 6, y + 13.5, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
      y += 20;

      barGroups.forEach((bg, idx) => {
        ensureSpace(24);
        const totM = (bg.lengthMm / 1000) * bg.qty;
        const totKg = totM * kgPerMeterTube;
        totalTubeBarsQty += bg.qty;
        totalTubeStockM += totM;
        totalTubeGrossKg += totKg;

        if (idx % 2 === 1) doc.fillRect(M, y, W, 20, C_ROW_ALT);
        doc.strokeRect(M, y, W, 20, C_LINE, 0.5);
        doc.text(`${d.legTubeW} × ${d.legTubeD} × ${d.legTubeWall} mm (R=${rOutVal} mm)`, tCols[0] + 6, y + 13.5, { size: 9, bold: true, color: C_TEXT });
        doc.text(`${bg.lengthMm} mm (${bg.label})`, tCols[1] + 6, y + 13.5, { size: 9, color: C_TEXT });
        doc.text(`${bg.qty} kom`, tCols[2] + 62, y + 13.5, { size: 9, bold: true, color: C_EMERALD, align: 'right' });
        doc.text(`${fmtNum(totM, 1)} m`, tCols[3] + 78, y + 13.5, { size: 9, color: C_TEXT, align: 'right' });
        doc.text(`${fmtNum(totKg, 1)} kg`, tCols[5] - 6, y + 13.5, { size: 9, bold: true, color: C_TEXT, align: 'right' });
        y += 20;
      });

      // Total Tubes Row
      doc.fillRect(M, y, W, 22, C_TOTAL_BG);
      doc.strokeRect(M, y, W, 22, [134, 239, 172], 0.8);
      doc.text('UKUPNO CIJEVI ZA NABAVU:', tCols[0] + 6, y + 14.5, { size: 9, bold: true, color: C_EMERALD });
      doc.text(`${totalTubeBarsQty} kom`, tCols[2] + 62, y + 14.5, { size: 9.2, bold: true, color: C_EMERALD, align: 'right' });
      doc.text(`${fmtNum(totalTubeStockM, 1)} m`, tCols[3] + 78, y + 14.5, { size: 9.2, bold: true, color: C_EMERALD, align: 'right' });
      doc.text(`${fmtNum(totalTubeGrossKg, 1)} kg`, tCols[5] - 6, y + 14.5, { size: 9.5, bold: true, color: C_EMERALD, align: 'right' });
      y += 28;

      doc.text(
        `Rezanje nogu: ${d.totalLegsCount}× kom × ${d.legTubeCutLength} mm  |  Celjust: ${tn.deadZoneMm} mm/sipki  |  Razmak reza: ${tn.kerfMm} mm  |  Iskor.: ${fmtNum(tn.utilizationPct, 1)}%`,
        M, y + 6, { size: 8.1, color: C_MUTED }
      );
      y += 22;
    }

    // ==================== 3. OPTIONAL HARDWARE CHECKLIST (REFERENCE ONLY) ====================
    if (d.enableLegs && d.totalLegsCount > 0) {
      drawSectionHeader('03', 'OKOV I PRIPREMA NOGU (INFORMATIVNO — NIJE U CIJENI PONUDE)');
      const hwRows = [
        { name: 'Zavarivacka matica M20 (za celicni cep cijevi Ø21 mm)', qty: `${d.totalLegsCount} kom`, note: 'Za ugradnju u 9 LEG END CAP' },
      ];
      if (d.legFootType === 'leveling' || d.legFootType === 'combo') {
        hwRows.push({
          name: `Podesiva nivelirajuca stopa M20 (visina ~${d.levelingFootHeight} mm)`,
          qty: `${d.totalLegsCount} kom`,
          note: 'Oslonac stola (po potrebi)',
        });
      }
      if (d.legFootType === 'castor') {
        hwRows.push({
          name: `Industrijski kotac s kocnicom M20 (visina ~${d.castorHeight} mm)`,
          qty: `${d.totalLegsCount} kom`,
          note: 'Montaza na cep cijevi',
        });
      } else if (d.legFootType === 'combo') {
        hwRows.push({
          name: `Bocni kotac na navoj M20 s kocnicom (visina ~${d.castorHeight} mm)`,
          qty: '4 kom',
          note: 'Samo za 4 kutne noge (nosac 10)',
        });
      }

      doc.fillRect(M, y, W, 19, [241, 245, 249]);
      doc.strokeRect(M, y, W, 19, C_LINE, 0.6);
      doc.text('Stavka okova', M + 6, y + 13, { size: 8.5, bold: true, color: C_EMERALD });
      doc.text('Kolicina', M + 320, y + 13, { size: 8.5, bold: true, color: C_EMERALD, align: 'right' });
      doc.text('Napomena', M + 336, y + 13, { size: 8.5, bold: true, color: C_EMERALD });
      y += 19;

      hwRows.forEach((hr, idx) => {
        ensureSpace(22);
        if (idx % 2 === 1) doc.fillRect(M, y, W, 19, C_ROW_ALT);
        doc.strokeRect(M, y, W, 19, C_LINE, 0.5);
        doc.text(hr.name, M + 6, y + 13, { size: 8.8, color: C_TEXT });
        doc.text(hr.qty, M + 320, y + 13, { size: 8.8, bold: true, color: C_EMERALD, align: 'right' });
        doc.text(hr.note, M + 336, y + 13, { size: 8.3, color: C_MUTED });
        y += 19;
      });
      y += 16;
    }

    // ==================== 4. PROCUREMENT SUMMARY & COST ESTIMATE ====================
    drawSectionHeader(d.enableLegs && d.totalLegsCount > 0 ? '04' : '03', 'REKAPITULACIJA NABAVE MATERIJALA (INTERNA PROCJENA)');
    ensureSpace(125);

    const totalSteelOrderKg = totalSheetGrossKg + totalTubeGrossKg;
    const steelRate = Number(q.steelPricePerKg) || 1.55;
    const tubeRate = Number(q.legTubePricePerKg) || 1.85;
    const estSheetOrderEur = totalSheetGrossKg * steelRate;
    const estTubeOrderEur = totalTubeGrossKg * tubeRate;
    const estTotalOrderEur = estSheetOrderEur + estTubeOrderEur;

    doc.fillRect(M, y, W, 86, [248, 250, 252]);
    doc.strokeRect(M, y, W, 86, C_GOLD, 1.0);

    const kpiW = W / 3;
    doc.text('UKUPNA BRUTO MASA CELIKA', M + 12, y + 19, { size: 8, bold: true, color: C_MUTED });
    doc.text(`${fmtNum(totalSteelOrderKg, 1)} kg`, M + 12, y + 38, { size: 15, bold: true, color: C_EMERALD });
    doc.text(`Limovi ${fmtNum(totalSheetGrossKg, 1)} kg + Cijevi ${fmtNum(totalTubeGrossKg, 1)} kg`, M + 12, y + 54, { size: 7.8, color: C_MUTED });

    doc.line(M + kpiW, y + 10, M + kpiW, y + 76, C_LINE, 0.7);
    doc.text('PROCJENA NABAVE LIMOVA', M + kpiW + 12, y + 19, { size: 8, bold: true, color: C_MUTED });
    doc.text(fmtEur(estSheetOrderEur), M + kpiW + 12, y + 38, { size: 15, bold: true, color: C_TEXT });
    doc.text(`(${fmtNum(steelRate, 2)} EUR/kg × ${fmtNum(totalSheetGrossKg, 1)} kg bruto)`, M + kpiW + 12, y + 54, { size: 7.8, color: C_MUTED });

    doc.line(M + kpiW * 2, y + 10, M + kpiW * 2, y + 76, C_LINE, 0.7);
    doc.text('UKUPNA PROCJENA CELIKA', M + kpiW * 2 + 12, y + 19, { size: 8, bold: true, color: C_MUTED });
    doc.text(fmtEur(estTotalOrderEur), M + kpiW * 2 + 12, y + 38, { size: 15, bold: true, color: [21, 128, 61] });
    doc.text(`Cijevi: ${fmtEur(estTubeOrderEur)} (${fmtNum(tubeRate, 2)} EUR/kg)`, M + kpiW * 2 + 12, y + 54, { size: 7.8, color: C_MUTED });

    doc.text(
      `Materijal: S235JR / S355J2 laserski dekapirani lim  |  Zupci: -${d.tabRecess || 2} mm, 45° chamfer ${d.tabChamfer || 1.6} mm`,
      M + 12, y + 74, { size: 7.9, color: C_MUTED }
    );
    y += 106;

    // ==================== SIGNATURE / ORDER APPROVAL FOOTER ====================
    ensureSpace(64);
    const sigW = (W - 32) / 3;
    const labels = ['Pripremio / Narucio:', 'Dobavljac materijala:', 'Potvrda i datum zaprimanja:'];
    labels.forEach((lbl, idx) => {
      const sx = M + idx * (sigW + 16);
      doc.text(lbl, sx, y + 10, { size: 8.5, bold: true, color: C_MUTED });
      doc.line(sx, y + 38, sx + sigW, y + 38, C_LINE, 0.8);
    });

    // Bottom page footer on every page
    for (let p = 0; p < doc.pages.length; p++) {
      doc.cur = doc.pages[p];
      doc.line(M, doc.pageH - 34, M + W, doc.pageH - 34, C_LINE, 0.6);
      doc.text(`DALMAFENCE — Nalog za nabavu materijala (${qidStr})  |  dalmafence@gmail.com`, M, doc.pageH - 20, { size: 7.8, color: C_MUTED });
      doc.text(`Stranica ${p + 1} / ${doc.pages.length}`, M + W, doc.pageH - 20, { size: 7.8, color: C_MUTED, align: 'right' });
    }

    return doc.buildUint8Array();
  }

  function generateProcurementPdfBlob(model, quote, clientInfo, quoteId) {
    const bytes = generateProcurementPdfBytes(model, quote, clientInfo, quoteId);
    return new Blob([bytes], { type: 'application/pdf' });
  }

  global.WTG = global.WTG || {};
  global.WTG.ProcurementPDF = {
    generateProcurementPdfBytes,
    generateProcurementPdfBlob,
  };
})(window);
