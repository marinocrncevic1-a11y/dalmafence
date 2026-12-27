/* ============================================================================
 * excel.js — Native OpenXML (.xlsx) Excel Workbook Generator (Zero Dependencies)
 *
 * Produces a genuine Microsoft Excel .xlsx file with 2 styled worksheets and
 * live Excel formulas (=SUM, =B*C, Profit, Margin %, PDV, Grand Total):
 *   1. "Trošak i Profit" — Client info, table specs, cost breakdown, profit, quote
 *   2. "BOM Dijelovi"    — Every laser-cut part, qty, dimensions, weight, holes, cut
 * ========================================================================== */
(function (global) {
  'use strict';

  function escXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colLetter(idx) {
    // 0 -> A, 1 -> B, ...
    let s = '';
    let n = idx + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  // Style indices defined in xl/styles.xml:
  // 0: default text
  // 1: title banner (white bold 13pt on dark navy fill)
  // 2: section header (bold 11pt on slate-blue fill)
  // 3: table header (white bold 10pt on blue fill)
  // 4: label bold
  // 5: currency EUR (#,##0.00 "€")
  // 6: currency EUR bold + light gray fill (Subtotal / Total Cost)
  // 7: currency EUR bold + green fill (PROFIT)
  // 8: currency EUR bold + blue fill (GRAND TOTAL OFFER)
  // 9: number 2 decimals (0.00)
  // 10: integer (#,##0)
  // 11: percent (0.0%)
  // 12: percent bold + green fill

  function cellStr(ref, val, style) {
    return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t>${escXml(val)}</t></is></c>`;
  }

  function cellNum(ref, val, style) {
    const v = Number.isFinite(Number(val)) ? Number(val) : 0;
    return `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${v}</v></c>`;
  }

  function cellFormula(ref, formula, cachedVal, style) {
    const v = Number.isFinite(Number(cachedVal)) ? Number(cachedVal) : 0;
    return `<c r="${ref}"${style ? ` s="${style}"` : ''}><f>${escXml(formula)}</f><v>${v}</v></c>`;
  }

  function buildSheetXml(rows, colWidths, merges) {
    const colsXml = colWidths
      .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
      .join('');

    const rowsXml = rows
      .map((r) => `<row r="${r.idx}"${r.ht ? ` ht="${r.ht}" customHeight="1"` : ''}>${r.cells.join('')}</row>`)
      .join('');

    const mergeXml = merges && merges.length
      ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${mergeXml}
</worksheet>`;
  }

  function buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="#,##0.00 &quot;€&quot;"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
    <numFmt numFmtId="166" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="6">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF14532D"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="13">
    <xf numFmtId="0"   fontId="0" fillId="0" borderId="1" applyBorder="1"/>
    <xf numFmtId="0"   fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0"   fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0"   fontId="3" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0"   fontId="2" fillId="0" borderId="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="2" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="5" fillId="6" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="3"   fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="4" fillId="5" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>`;
  }

  /**
   * Generate a native Excel (.xlsx) workbook as Uint8Array
   */
  function generateCostProfitXlsxBytes(model, quote, clientInfo, quoteId) {
    const c = clientInfo || {};
    const nowStr = new Date().toLocaleString('hr-HR');
    const buildLabel = 'Kit za sastavljanje (laserski rezani dijelovi)';

    // ========================================================================
    // SHEET 1: Trošak i Profit (Kalkulacija)
    // ========================================================================
    const s1 = [];
    const addRow = (idx, cells, ht) => s1.push({ idx, cells, ht });

    addRow(1, [
      cellStr('A1', `DALMAFENCE — KALKULACIJA TROŠKA, PROFITA I PONUDE (${quoteId})`, 1),
      cellStr('B1', '', 1), cellStr('C1', '', 1), cellStr('D1', '', 1), cellStr('E1', '', 1),
    ], 26);

    addRow(2, [
      cellStr('A2', 'Datum i vrijeme:', 4), cellStr('B2', nowStr, 0),
      cellStr('C2', 'Broj ponude:', 4), cellStr('D2', quoteId, 0), cellStr('E2', '', 0),
    ]);
    addRow(3, [
      cellStr('A3', 'Klijent / Tvrtka:', 4), cellStr('B3', c.name || '—', 0),
      cellStr('C3', 'E-mail klijenta:', 4), cellStr('D3', c.email || '—', 0), cellStr('E3', '', 0),
    ]);
    addRow(4, [
      cellStr('A4', 'Telefon:', 4), cellStr('B4', c.phone || '—', 0),
      cellStr('C4', 'Napomena:', 4), cellStr('D4', c.notes || '—', 0), cellStr('E4', '', 0),
    ]);

    addRow(6, [
      cellStr('A6', 'SPECIFIKACIJA STOLA ZA ZAVARIVANJE', 2),
      cellStr('B6', '', 2), cellStr('C6', '', 2), cellStr('D6', '', 2), cellStr('E6', '', 2),
    ], 20);
    addRow(7, [
      cellStr('A7', 'Dimenzije (L × W × H):', 4),
      cellStr('B7', `${model.dims.L} × ${model.dims.W} × ${model.dims.H} mm`, 0),
      cellStr('C7', 'Debljina lima:', 4),
      cellStr('D7', `${model.dims.t} mm (zazor ${model.dims.c} mm)`, 0),
      cellStr('E7', '', 0),
    ]);
    addRow(8, [
      cellStr('A8', 'Sustav rupa:', 4),
      cellStr('B8', `${model.cfg.fixturePreset} (Ø${model.cfg.holeDiameter} / korak ${model.cfg.pitch} mm / ${model.cfg.holePattern})`, 0),
      cellStr('C8', 'Izvedba:', 4),
      cellStr('D8', buildLabel, 0),
      cellStr('E8', '', 0),
    ]);
    addRow(9, [
      cellStr('A9', 'Neto masa čelika (kg):', 4),
      cellNum('B9', quote.netWeightKg, 9),
      cellStr('C9', 'Nesting (uspravno):', 4),
      cellStr('D9', quote.nestedSheetsSummary || `${model.cfg.sheetWidth} × ${model.cfg.sheetHeight} mm`, 0),
      cellStr('E9', '', 0),
    ]);

    // Cost Breakdown Table Header (Row 11)
    addRow(11, [
      cellStr('A11', 'STAVKA TROŠKA PROIZVODNJE (MATERIJAL + VANJSKI LASER)', 3),
      cellStr('B11', 'KOLIČINA', 3),
      cellStr('C11', 'JED. MJERE', 3),
      cellStr('D11', 'JED. CIJENA (€)', 3),
      cellStr('E11', 'UKUPNO (€)', 3),
    ], 22);

    const totalSheetGrossKg = +(
      (quote.tableGrossWeightKg != null ? quote.tableGrossWeightKg : quote.grossWeightKg) +
      ((quote.accessoriesWeightKg || 0) * (1 + (quote.wastePercent || 0) / 100))
    ).toFixed(2);
    const totalSheetMatCost = +((quote.materialCost || 0) + (quote.accMaterialCost || 0)).toFixed(2);

    // Row 12: Steel sheet material (Table + Accessories combined)
    addRow(12, [
      cellStr('A12', quote.accessoriesCount > 0
        ? `Čelični lim ${model.dims.t} mm — stol + pribor (${quote.accessoriesCount} kom, s ${quote.wastePercent}% otpada)`
        : `Čelični lim stola ${model.dims.t} mm (s ${quote.wastePercent}% otpada)`, 0),
      cellNum('B12', totalSheetGrossKg, 9),
      cellStr('C12', 'kg', 0),
      cellNum('D12', quote.steelPricePerKg, 5),
      cellFormula('E12', 'ROUND(B12*D12,2)', totalSheetMatCost, 5),
    ]);
    // Row 13: Square leg tubes (SHS/RHS) + Tube Laser Nesting stock bars summary
    addRow(13, [
      cellStr('A13', quote.enableLegs
        ? `Cijevi nogu ${model.dims.legTubeW}×${model.dims.legTubeD}×${model.dims.legTubeWall} mm (${quote.legsCount}× ${model.dims.legTubeCutLength} mm | ${quote.tubeNestingSummary || '—'})`
        : 'Cijevi nogu (bez nogu)', 0),
      cellNum('B13', quote.enableLegs ? +(quote.legTubesWeightKg * 1.08).toFixed(2) : 0, 9),
      cellStr('C13', 'kg', 0),
      cellNum('D13', quote.legTubePricePerKg || 1.85, 5),
      cellFormula('E13', 'ROUND(B13*D13,2)', quote.legTubesCost || 0, 5),
    ]);
    // Row 14: CAD Setup & Packaging
    addRow(14, [
      cellStr('A14', 'Naša CAD priprema, nesting i pakiranje', 0),
      cellNum('B14', 1, 10),
      cellStr('C14', 'paušal', 0),
      cellNum('D14', quote.setupCost, 5),
      cellFormula('E14', 'ROUND(B14*D14,2)', quote.setupCost, 5),
    ]);
    // Row 15: Paid Optional Features (checked checkboxes)
    const optCount = quote.activeOptionsCount || 0;
    const optNames = Array.isArray(quote.activeOptionsList) && quote.activeOptionsList.length
      ? quote.activeOptionsList.join(', ')
      : 'nema uključenih opcija';
    addRow(15, [
      cellStr('A15', `Dodatne opcije / obrada (${optCount} uklj.: ${optNames})`, 0),
      cellNum('B15', optCount > 0 ? 1 : 0, 10),
      cellStr('C15', 'paket', 0),
      cellNum('D15', quote.optionsAddonCost || 0, 5),
      cellFormula('E15', 'ROUND(B15*D15,2)', quote.optionsAddonCost || 0, 5),
    ]);
    // Row 16: Outsourced Laser Cutting — Contours (Table + Accessories)
    addRow(16, [
      cellStr('A16', `Vanjski laser (kooperant) — rezanje kontura (${model.dims.t} mm, stol + pribor)`, 0),
      cellNum('B16', quote.cutLengthM, 9),
      cellStr('C16', 'm', 0),
      cellNum('D16', quote.effectiveCutRate, 5),
      cellFormula('E16', 'ROUND(B16*D16,2)', quote.laserSubcontractCutCost != null ? quote.laserSubcontractCutCost : quote.laserCutCost, 5),
    ]);
    // Row 17: Outsourced Laser Cutting — Piercing (Table + Accessories)
    addRow(17, [
      cellStr('A17', 'Vanjski laser (kooperant) — probijanje rupa (piercing, stol + pribor)', 0),
      cellNum('B17', quote.holesCount, 10),
      cellStr('C17', 'kom', 0),
      cellNum('D17', quote.piercePerHole, 5),
      cellFormula('E17', 'ROUND(B17*D17,2)', quote.laserSubcontractPierceCost != null ? quote.laserSubcontractPierceCost : quote.pierceCost, 5),
    ]);
    // Row 18: Outsourced Laser Cutting — Engraving
    addRow(18, [
      cellStr('A18', 'Vanjski laser (kooperant) — lasersko graviranje mreže', 0),
      cellNum('B18', quote.tableEngraveLengthM != null ? quote.tableEngraveLengthM : quote.engraveLengthM, 9),
      cellStr('C18', 'm', 0),
      cellNum('D18', quote.engravePerMeter, 5),
      cellFormula('E18', 'ROUND(B18*D18,2)', quote.laserSubcontractEngraveCost != null ? quote.laserSubcontractEngraveCost : quote.engraveCost, 5),
    ]);
    // Row 19: Outsourced Laser Setup Fee (optional flat fee from laser shop)
    addRow(19, [
      cellStr('A19', 'Vanjski laser (kooperant) — fiksna naknada / priprema stroja (setup)', 0),
      cellNum('B19', (quote.laserSubcontractSetupCost || 0) > 0 ? 1 : 0, 10),
      cellStr('C19', 'paušal', 0),
      cellNum('D19', quote.laserSubcontractSetupCost || 0, 5),
      cellFormula('E19', 'ROUND(B19*D19,2)', quote.laserSubcontractSetupCost || 0, 5),
    ]);
    // Row 20: SUBTOTAL — POSEBNI TROŠAK VANJSKOG LASERA
    addRow(20, [
      cellStr('A20', 'POSEBNI TROŠAK: UKUPNO VANJSKO LASERSKO REZANJE (BEZ PDV-a)', 4),
      cellStr('B20', '', 4),
      cellStr('C20', 'S 25% PDV:', 4),
      cellFormula('D20', 'ROUND(E20*1.25,2)', quote.laserSubcontractGross || 0, 5),
      cellFormula('E20', 'SUM(E16:E19)', quote.laserSubcontractTotal || 0, 6),
    ], 21);

    // Row 21: TOTAL PRODUCTION COST (Material + Prep/Options + Outsourced Laser)
    addRow(21, [
      cellStr('A21', 'UKUPNI TROŠAK PROIZVODNJE (NAŠ TROŠAK)', 2),
      cellStr('B21', '', 2), cellStr('C21', '', 2), cellStr('D21', '', 2),
      cellFormula('E21', 'SUM(E12:E15)+E20', quote.totalCost, 6),
    ], 22);

    // Row 23: Profit & Client Pricing Summary
    addRow(23, [
      cellStr('A23', 'NAŠA MARŽA, PROFIT I PRODAJNA PONUDA ZA KLIJENTA', 2),
      cellStr('B23', '', 2), cellStr('C23', '', 2), cellStr('D23', '', 2), cellStr('E23', '', 2),
    ], 20);

    // Row 24: Markup % & Profit EUR
    addRow(24, [
      cellStr('A24', 'Planirana marža na trošak (%) / NAŠ ČISTI PROFIT (€)', 4),
      cellNum('B24', quote.marginPct / 100, 12),
      cellStr('C24', 'profit ->', 0),
      cellStr('D24', 'Naš profit:', 4),
      cellFormula('E24', 'ROUND(E21*B24,2)', quote.profit, 7),
    ], 22);

    // Row 25: Sales Price
    const hasVat = (Number(quote.vatPct) || 0) > 0;
    addRow(25, [
      cellStr('A25', hasVat ? 'PRODAJNA CIJENA ZA KLIJENTA (BEZ PDV-a)' : 'PRODAJNA CIJENA ZA KLIJENTA (NIJE U SUSTAVU PDV-a)', 4),
      cellStr('B25', '', 0), cellStr('C25', '', 0), cellStr('D25', hasVat ? 'Neto ponuda:' : 'Ponuda:', 4),
      cellFormula('E25', 'E21+E24', quote.priceNet, 6),
    ], 21);

    // Row 26: Effective profit margin on revenue
    addRow(26, [
      cellStr('A26', 'Udio našeg profita u prodajnoj cijeni (%)', 0),
      cellFormula('B26', 'IF(E25>0,E24/E25,0)', quote.profitMarginOnRevenuePct / 100, 11),
      cellStr('C26', '', 0),
      cellStr('D26', hasVat ? `PDV (${quote.vatPct}%):` : 'PDV (0% - izvan sustava):', 4),
      cellFormula('E26', `ROUND(E25*${(quote.vatPct / 100).toFixed(4)},2)`, quote.vatAmount, 5),
    ]);

    // Row 27: GRAND TOTAL OFFER
    addRow(27, [
      cellStr('A27', hasVat ? 'UKUPNA CIJENA PONUDE ZA KLIJENTA (S PDV-om)' : 'UKUPNA CIJENA PONUDE ZA KLIJENTA (BEZ PDV-a)', 8),
      cellStr('B27', '', 8), cellStr('C27', '', 8), cellStr('D27', 'ZA PLATITI:', 8),
      cellFormula('E27', 'E25+E26', quote.priceGross, 8),
    ], 26);

    // Row 29–33: Dedicated Subcontractor (Kooperant) 3 kW O2 Fiber Laser Profit Analysis
    addRow(29, [
      cellStr('A29', 'ANALIZA KOOPERANTA — 3 kW FIBER LASER (KISIK O₂)', 2),
      cellStr('B29', '', 2), cellStr('C29', '', 2), cellStr('D29', '', 2), cellStr('E29', '', 2),
    ], 20);
    addRow(30, [
      cellStr('A30', 'Ukupno plaćamo kooperantu za laser (bez PDV-a)', 4),
      cellFormula('B30', 'E20', quote.laserSubcontractTotal || 0, 5),
      cellStr('C30', 'efekt. €/h:', 0),
      cellFormula('D30', 'IF(B31>0,ROUND(E20/B31,2),0)', quote.laserEffectiveHourlyRate || 0, 5),
      cellFormula('E30', 'E20', quote.laserSubcontractTotal || 0, 6),
    ]);
    addRow(31, [
      cellStr('A31', `Direktni trošak rada 3 kW O₂ lasera (~${Math.round(quote.laserRunMinutes || 0)} min: stroj, kisik O₂, struja, operater)`, 0),
      cellNum('B31', quote.laserRunHours || 0, 9),
      cellStr('C31', 'sati × €/h', 0),
      cellNum('D31', quote.laserVendorHourlyCost || 45, 5),
      cellFormula('E31', 'ROUND(B31*D31,2)', quote.laserVendorInternalCost || 0, 5),
    ]);
    addRow(32, [
      cellStr('A32', 'PROCIJENJENI ČISTI PROFIT KOOPERANTA (LASERSKOG CENTRA)', 4),
      cellFormula('B32', 'IF(E20>0,E32/E20,0)', (quote.laserVendorMarginPct || 0) / 100, 11),
      cellStr('C32', 'marža ->', 0),
      cellStr('D32', 'Profit lasera:', 4),
      cellFormula('E32', 'ROUND(E20-E31,2)', quote.laserVendorProfit || 0, 7),
    ], 22);
    addRow(33, [
      cellStr('A33', 'Model 3 kW fiber (kisik O₂): ~1,45 m/min @ 8 mm, probijanje ~0,95 s/rupa, manipulacija 12+4 min/lim. Ćelija D31 (€/h) je slobodno promjenjiva.', 0),
      cellStr('B33', '', 0), cellStr('C33', '', 0), cellStr('D33', '', 0), cellStr('E33', '', 0),
    ]);

    const sheet1Xml = buildSheetXml(
      s1,
      [52, 16, 14, 18, 18],
      ['A1:E1', 'A6:E6', 'A21:D21', 'A23:E23', 'A27:C27', 'A29:E29', 'A33:E33']
    );

    // ========================================================================
    // SHEET 2: BOM Dijelovi
    // ========================================================================
    const s2 = [];
    s2.push({
      idx: 1,
      ht: 24,
      cells: [
        cellStr('A1', `POPIS DIJELOVA (BOM) — ${model.dims.L}×${model.dims.W}×${model.dims.H} mm (t=${model.dims.t} mm)`, 1),
        cellStr('B1', '', 1), cellStr('C1', '', 1), cellStr('D1', '', 1),
        cellStr('E1', '', 1), cellStr('F1', '', 1), cellStr('G1', '', 1), cellStr('H1', '', 1),
      ],
    });
    s2.push({
      idx: 3,
      ht: 22,
      cells: [
        cellStr('A3', 'NAZIV DIJELA', 3),
        cellStr('B3', 'KOM', 3),
        cellStr('C3', 'ŠIRINA (mm)', 3),
        cellStr('D3', 'VISINA (mm)', 3),
        cellStr('E3', 'MASA/KOM (kg)', 3),
        cellStr('F3', 'UK. MASA (kg)', 3),
        cellStr('G3', 'RUPE (uk.)', 3),
        cellStr('H3', 'REZANJE (m)', 3),
      ],
    });

    let rIdx = 4;
    for (const part of model.parts) {
      const cutM = +(part.unitCutLengthMm * part.qty / 1000).toFixed(2);
      const holesTot = part.holes.length * part.qty;
      s2.push({
        idx: rIdx,
        cells: [
          cellStr(`A${rIdx}`, part.codeName, 0),
          cellNum(`B${rIdx}`, part.qty, 10),
          cellNum(`C${rIdx}`, Math.round(part.width), 10),
          cellNum(`D${rIdx}`, Math.round(part.height), 10),
          cellNum(`E${rIdx}`, +part.unitWeightKg.toFixed(2), 9),
          cellFormula(`F${rIdx}`, `ROUND(B${rIdx}*E${rIdx},2)`, +part.totalWeightKg.toFixed(2), 9),
          cellNum(`G${rIdx}`, holesTot, 10),
          cellNum(`H${rIdx}`, cutM, 9),
        ],
      });
      rIdx++;
    }

    const lastDataRow = rIdx - 1;
    s2.push({
      idx: rIdx,
      ht: 22,
      cells: [
        cellStr(`A${rIdx}`, 'UKUPNO', 2),
        cellFormula(`B${rIdx}`, `SUM(B4:B${lastDataRow})`, model.parts.reduce((a, p) => a + p.qty, 0), 2),
        cellStr(`C${rIdx}`, '', 2),
        cellStr(`D${rIdx}`, '', 2),
        cellStr(`E${rIdx}`, '', 2),
        cellFormula(`F${rIdx}`, `SUM(F4:F${lastDataRow})`, quote.netWeightKg, 6),
        cellFormula(`G${rIdx}`, `SUM(G4:G${lastDataRow})`, quote.holesCount, 2),
        cellFormula(`H${rIdx}`, `SUM(H4:H${lastDataRow})`, quote.cutLengthM, 6),
      ],
    });

    const sheet2Xml = buildSheetXml(
      s2,
      [22, 8, 14, 14, 15, 15, 13, 14],
      ['A1:H1']
    );

    // ========================================================================
    // SHEET 3: Pribor Alati (Dedicated Clamping & Fixturing Tools Table!)
    // ========================================================================
    const s3 = [];
    s3.push({
      idx: 1,
      ht: 24,
      cells: [
        cellStr('A1', `ALATI ZA PRIČVRŠĆIVANJE (PRIBOR) — t=${model.dims.t} mm, Sustav ${model.cfg.fixturePreset} (Ø${model.cfg.holeDiameter})`, 1),
        cellStr('B1', '', 1), cellStr('C1', '', 1), cellStr('D1', '', 1),
        cellStr('E1', '', 1), cellStr('F1', '', 1), cellStr('G1', '', 1), cellStr('H1', '', 1),
      ],
    });
    s3.push({
      idx: 3,
      ht: 22,
      cells: [
        cellStr('A3', 'ŠIFRA', 3),
        cellStr('B3', 'NAZIV ALATA', 3),
        cellStr('C3', 'FUNKCIJA / SPOJ', 3),
        cellStr('D3', 'DIMENZIJE', 3),
        cellStr('E3', 'KOM', 3),
        cellStr('F3', 'MASA (kg)', 3),
        cellStr('G3', 'CIJENA/KOM (€)', 3),
        cellStr('H3', (Number(quote.vatPct) || 0) > 0 ? 'UKUPNO S PDV (€)' : 'UKUPNO (€)', 3),
      ],
    });

    let aIdx = 4;
    const accList = (quote.accessoriesBreakdown || []).filter(it => it.qty > 0);
    if (accList.length === 0) {
      s3.push({
        idx: aIdx,
        cells: [
          cellStr(`A${aIdx}`, '—', 0),
          cellStr(`B${aIdx}`, 'Nema odabranih alata za pričvršćivanje', 0),
          cellStr(`C${aIdx}`, '', 0), cellStr(`D${aIdx}`, '', 0),
          cellNum(`E${aIdx}`, 0, 10), cellNum(`F${aIdx}`, 0, 9),
          cellNum(`G${aIdx}`, 0, 5), cellNum(`H${aIdx}`, 0, 5),
        ],
      });
      aIdx++;
    } else {
      for (const it of accList) {
        s3.push({
          idx: aIdx,
          cells: [
            cellStr(`A${aIdx}`, it.code, 4),
            cellStr(`B${aIdx}`, it.nameHr, 0),
            cellStr(`C${aIdx}`, it.funcHr, 0),
            cellStr(`D${aIdx}`, it.dimsText, 0),
            cellNum(`E${aIdx}`, it.qty, 10),
            cellNum(`F${aIdx}`, it.totalWeightKg, 9),
            cellNum(`G${aIdx}`, it.unitPriceGross, 5),
            cellFormula(`H${aIdx}`, `ROUND(E${aIdx}*G${aIdx},2)`, it.linePriceGross, 5),
          ],
        });
        aIdx++;
      }
    }
    const lastAccRow = aIdx - 1;
    s3.push({
      idx: aIdx,
      ht: 22,
      cells: [
        cellStr(`A${aIdx}`, 'UKUPNO', 2),
        cellStr(`B${aIdx}`, 'Pribor i alati za pričvršćivanje', 2),
        cellStr(`C${aIdx}`, '', 2),
        cellStr(`D${aIdx}`, '', 2),
        cellFormula(`E${aIdx}`, `SUM(E4:E${lastAccRow})`, quote.accessoriesCount || 0, 2),
        cellFormula(`F${aIdx}`, `SUM(F4:F${lastAccRow})`, quote.accessoriesWeightKg || 0, 6),
        cellStr(`G${aIdx}`, '', 2),
        cellFormula(`H${aIdx}`, `SUM(H4:H${lastAccRow})`, quote.accessoriesPriceGross || 0, 8),
      ],
    });

    const sheet3Xml = buildSheetXml(
      s3,
      [10, 28, 44, 22, 8, 12, 16, 18],
      ['A1:H1']
    );

    // ========================================================================
    // Assemble OpenXML .xlsx package using our pure-JS PKZIP builder
    // ========================================================================
    const xlsxEntries = [
      {
        name: '[Content_Types].xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      },
      {
        name: '_rels/.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      },
      {
        name: 'xl/workbook.xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Trosak i Profit" sheetId="1" r:id="rId1"/>
    <sheet name="BOM Dijelovi" sheetId="2" r:id="rId2"/>
    <sheet name="Pribor Alati" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`,
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      },
      {
        name: 'xl/styles.xml',
        content: buildStylesXml(),
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        content: sheet1Xml,
      },
      {
        name: 'xl/worksheets/sheet2.xml',
        content: sheet2Xml,
      },
      {
        name: 'xl/worksheets/sheet3.xml',
        content: sheet3Xml,
      },
    ];

    return global.WTG.DXF.createZipUint8Array(xlsxEntries);
  }

  function generateCostProfitXlsxBlob(model, quote, clientInfo, quoteId) {
    const bytes = generateCostProfitXlsxBytes(model, quote, clientInfo, quoteId);
    return new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  global.WTG = global.WTG || {};
  global.WTG.Excel = {
    generateCostProfitXlsxBytes,
    generateCostProfitXlsxBlob,
  };
})(window);
