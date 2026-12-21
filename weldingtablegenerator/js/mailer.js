/* ============================================================================
 * mailer.js — Sends CypCut 2-Layer Nested DXFs, Tube Laser IGES (.igs),
 *             Excel (.xlsx) Cost & Profit Workbook, and DEFLATE-compressed ZIP
 *             directly to dalmafence@gmail.com
 *
 * Supports:
 *  1. Self-hosted PHP endpoint (`api/send-quote.php`) for standard cPanel/web hosting (DEFAULT)
 *     -> Attaches Excel (.xlsx) + DEFLATE ZIP + direct ready-to-cut NEST_LIM_*_CypCut.dxf & NEST_CIJEV_*.igs!
 *  2. FormSubmit.co fallback (attaches compact DEFLATE ZIP containing all DXF/IGES/Excel files)
 * ========================================================================== */
(function (global) {
  'use strict';

  async function sendQuoteByEmail(model, quote, pricingCfg, clientInfo, quoteId) {
    const recipient = (pricingCfg.recipientEmail || 'dalmafence@gmail.com').trim();

    // Build DEFLATE-compressed ZIP (~10x smaller than STORE!) + direct nested DXF & IGES entries
    let zipBlob;
    let directNestedFiles = [];
    let totalFilesInZip = 0;
    if (typeof global.WTG.DXF.exportOrderPackageZipBlobAsync === 'function') {
      const pkg = await global.WTG.DXF.exportOrderPackageZipBlobAsync(model, quote, clientInfo, quoteId);
      zipBlob = pkg.zipBlob;
      directNestedFiles = pkg.directNestedFiles || [];
      totalFilesInZip = pkg.totalFilesInZip || 0;
    } else {
      zipBlob = global.WTG.DXF.exportOrderPackageZipBlob(model, quote, clientInfo, quoteId);
    }

    const zipFilename = `Dalmafence_CypCut_DXF_IGES_${quoteId}_${model.dims.L}x${model.dims.W}.zip`;
    const xlsxBlob = global.WTG.Excel.generateCostProfitXlsxBlob(model, quote, clientInfo, quoteId);
    const xlsxFilename = `Trosak_i_Profit_${quoteId}.xlsx`;

    const buildLabel = quote.buildOption === 'welded'
      ? 'Gotov zavareni stol'
      : 'DIY Kit (laserski rezani dijelovi)';

    const nst = model.nesting;
    const sheetNestSummary = (nst && nst.totalSheets > 0)
      ? `${nst.totalSheets} lim(a) [${nst.formatSummary}] | Iskorištenost ${nst.utilizationPct.toFixed(1)}% (otpad ${nst.scrapPct.toFixed(1)}%)`
      : '—';

    const tn = model.tubeNesting;
    const d = model.dims;
    const tubeNestSummary = (d.enableLegs && tn && tn.totalBars > 0)
      ? `${tn.formatSummary} (${tn.totalStockM.toFixed(1)} m, profil ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm, ${d.totalLegsCount}×${d.legTubeCutLength} mm, mrtva zona ${tn.deadZoneMm} mm)`
      : 'Bez nogu od cijevi';

    const accItems = (quote.accessoriesBreakdown || []).filter(a => a.qty > 0);
    const accSummary = accItems.length > 0
      ? `${quote.accessoriesCount} kom (${quote.accessoriesWeightKg.toFixed(1)} kg, ${quote.accessoriesPriceGross.toFixed(2)} € s PDV): ` +
        accItems.map(a => `${a.code} ×${a.qty}`).join(', ')
      : 'Bez dodatnih alata';

    const fd = new FormData();
    fd.append('_subject', `Nova ponuda stola [${quoteId}] — ${d.L}×${d.W}×${d.H} mm (${quote.priceGross.toFixed(2)} €) + CypCut DXF & IGES`);
    fd.append('_template', 'table');
    fd.append('_captcha', 'false');
    if (clientInfo.email) {
      fd.append('_replyto', clientInfo.email);
    }

    // Structured fields visible in the email body sent to dalmafence@gmail.com
    fd.append('Broj_Ponude', quoteId);
    fd.append('Klijent', clientInfo.name || '—');
    fd.append('Email_Klijenta', clientInfo.email || '—');
    fd.append('Telefon', clientInfo.phone || '—');
    fd.append('Napomena', clientInfo.notes || '—');
    fd.append('Dimenzije_Stola', `${d.L} × ${d.W} × ${d.H} mm (lim ${d.t} mm)`);
    fd.append('Sustav_Rupa', `${model.cfg.fixturePreset} (Ø${model.cfg.holeDiameter} / korak ${model.cfg.pitch} mm / ${model.cfg.holePattern})`);
    fd.append('Izvedba', buildLabel);
    fd.append('Masa_Celika_Neto_Bruto', `${quote.netWeightKg.toFixed(1)} kg neto / ${quote.grossWeightKg.toFixed(1)} kg bruto`);
    fd.append('Rezanje_Rupe_Graviranje', `${quote.cutLengthM.toFixed(1)} m rezanja | ${quote.holesCount} rupa | ${quote.engraveLengthM.toFixed(1)} m gravure`);
    fd.append('Nesting_Limovi_CypCut', sheetNestSummary);
    fd.append('CypCut_Layeri', 'CUT = ZELENA (ACI 3 / Layer 1) rezanje | ENGRAVE = ROZA (ACI 211 / Layer 2) graviranje');
    fd.append('Nesting_Cijevi_IGES', tubeNestSummary);
    fd.append('Alati_Pribor', accSummary);
    fd.append('NAS_TROSAK_EUR', `${quote.totalCost.toFixed(2)} €`);
    fd.append('CISTI_PROFIT_EUR', `${quote.profit.toFixed(2)} € (${quote.marginPct}% marža)`);
    fd.append('PONUDA_BEZ_PDV_EUR', `${quote.priceNet.toFixed(2)} €`);
    fd.append('PDV_EUR', `${quote.vatAmount.toFixed(2)} € (${quote.vatPct}%)`);
    fd.append('UKUPNA_PONUDA_S_PDV_EUR', `${quote.priceGross.toFixed(2)} €`);
    fd.append('recipient', recipient);

    const mode = pricingCfg.mailMode || 'php';
    const directAttachedNames = [];

    if (mode === 'formsubmit') {
      // FormSubmit accepts a single attachment field — send the compact DEFLATE-compressed ZIP
      // containing Excel (.xlsx) + all CypCut DXFs + all IGES (.igs) files!
      fd.append('attachment', zipBlob, zipFilename);
    } else {
      // PHP hosting (`api/send-quote.php`):
      // Attach Excel (.xlsx) + DEFLATE-compressed ZIP + EVERY direct ready-to-cut nested DXF & IGES file!
      fd.append('excel_file', xlsxBlob, xlsxFilename);
      fd.append('attachment', zipBlob, zipFilename);

      let directTotalBytes = 0;
      const MAX_DIRECT_FILES = 14;
      const MAX_DIRECT_BYTES = 5 * 1024 * 1024; // 5 MB cap for direct loose files (ALL files are also inside the tiny ZIP!)
      for (let i = 0; i < directNestedFiles.length && directAttachedNames.length < MAX_DIRECT_FILES; i++) {
        const nf = directNestedFiles[i];
        const blob = new Blob([nf.content], { type: nf.mime || 'application/octet-stream' });
        if (directTotalBytes + blob.size > MAX_DIRECT_BYTES) continue;
        fd.append('nested_files[]', blob, nf.name);
        directTotalBytes += blob.size;
        directAttachedNames.push(nf.name);
      }
    }

    const isDalmafenceCloudflare = /(^|\.)dalmafence\.com$/i.test(window.location.hostname || '');
    let endpoint = isDalmafenceCloudflare
      ? '/api/send-quote'
      : (pricingCfg.customEndpoint || 'api/send-quote.php');
    if (mode === 'formsubmit') {
      endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`;
    }

    if (window.location.protocol === 'file:') {
      throw new Error('FILE_PROTOCOL');
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      body: fd,
      headers: {
        Accept: 'application/json',
      },
    });

    const rawText = await resp.text();
    let payload = null;
    try {
      payload = JSON.parse(rawText);
    } catch (e) {
      if (mode === 'php' && rawText.trim().startsWith('<?php')) {
        throw new Error('PHP nije pokrenut na ovom poslužitelju (uploadajte aplikaciju na web hosting s PHP-om).');
      }
      payload = { ok: resp.ok, error: rawText.slice(0, 200) };
    }

    const isFalse = payload && (payload.success === 'false' || payload.success === false || payload.ok === false);
    if (!resp.ok || isFalse) {
      const msg = (payload && (payload.message || payload.error)) || `HTTP ${resp.status}`;
      throw new Error(msg);
    }

    return {
      ok: true,
      mode,
      quoteId,
      zipFilename,
      xlsxFilename,
      zipSizeKb: Math.round(zipBlob.size / 1024),
      directAttachedNames,
      totalFilesInZip,
      attachmentsCount: (payload && payload.attachments_count) || (2 + directAttachedNames.length),
      attachmentsNames: (payload && payload.attachments_names) || [xlsxFilename, zipFilename, ...directAttachedNames],
      recipient,
      serverMessage: payload && payload.message ? payload.message : '',
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Mailer = {
    sendQuoteByEmail,
  };
})(window);
