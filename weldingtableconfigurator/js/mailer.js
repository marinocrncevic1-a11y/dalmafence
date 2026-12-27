/* ============================================================================
 * mailer.js — Sends a SINGLE DEFLATE-compressed ZIP archive named
 *             "{Ime_Prezime}_{Broj_Ponude}.zip" containing ONLY:
 *               - DXF_NESTING_CYPCUT/NEST_LIM_*_CypCut.dxf (2 layers: CUT green / ENGRAVE pink)
 *               - IGS_NESTING_CIJEVI/NEST_CIJEV_*.igs (0 mm common-line, 30 cm dead zone)
 *               - Trosak_i_Profit_{quoteId}.xlsx
 *               - README_PONUDA.txt
 *             straight to dalmafence@gmail.com (via Cloudflare Worker /api/send-quote or PHP).
 * ========================================================================== */
(function (global) {
  'use strict';

  async function sendQuoteByEmail(model, quote, pricingCfg, clientInfo, quoteId) {
    const recipient = (pricingCfg.recipientEmail || 'dalmafence@gmail.com').trim();

    // Build SINGLE DEFLATE-compressed ZIP archive (nests + Excel + IKEA guide + 3D project JSON + launcher + README)
    let zipBlob;
    let totalFilesInZip = 0;
    if (typeof global.WTG.DXF.exportOrderPackageZipBlobAsync === 'function') {
      const pkg = await global.WTG.DXF.exportOrderPackageZipBlobAsync(model, quote, clientInfo, quoteId, pricingCfg);
      zipBlob = pkg.zipBlob;
      totalFilesInZip = pkg.totalFilesInZip || 0;
    } else {
      zipBlob = global.WTG.DXF.exportOrderPackageZipBlob(model, quote, clientInfo, quoteId, pricingCfg);
    }

    const zipFilename = typeof global.WTG.DXF.buildOrderZipFilename === 'function'
      ? global.WTG.DXF.buildOrderZipFilename(clientInfo, quoteId)
      : `Klijent_${quoteId}.zip`;

    const buildLabel = 'Kit za sastavljanje (laserski rezani dijelovi)';

    const nst = model.nesting;
    const sheetNestSummary = (nst && nst.totalSheets > 0)
      ? `${nst.totalSheets} lim(a) [${nst.formatSummary}] | Iskorištenost ${nst.utilizationPct.toFixed(1)}% (otpad ${nst.scrapPct.toFixed(1)}%)`
      : '—';

    const tn = model.tubeNesting;
    const d = model.dims;
    const rOutVal = d.legTubeOuterRadius != null ? d.legTubeOuterRadius : d.legTubeWall * 2;
    const tubeNestSummary = (d.enableLegs && tn && tn.totalBars > 0)
      ? `${tn.formatSummary} (${tn.totalStockM.toFixed(1)} m, profil ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm, R=${rOutVal} mm, ${d.totalLegsCount}×${d.legTubeCutLength} mm, mrtva zona ${tn.deadZoneMm} mm, razmak ${tn.kerfMm} mm)`
      : 'Bez nogu od cijevi';

    const accItems = (quote.accessoriesBreakdown || []).filter(a => a.qty > 0);
    const accSummary = accItems.length > 0
      ? `${quote.accessoriesCount} kom (${quote.accessoriesWeightKg.toFixed(1)} kg, ${quote.accessoriesPriceGross.toFixed(2)} €${(Number(quote.vatPct) || 0) > 0 ? ' s PDV' : ''}): ` +
        accItems.map(a => `${a.code} ×${a.qty}`).join(', ')
      : 'Bez dodatnih alata';

    const clientLabel = (clientInfo && clientInfo.name ? clientInfo.name.trim() : '') || 'Klijent';

    const fd = new FormData();
    fd.append('_subject', `Nova ponuda [${quoteId}] — ${clientLabel} — ${d.L}×${d.W}×${d.H} mm (${quote.priceGross.toFixed(2)} €)`);
    fd.append('_template', 'table');
    fd.append('_captcha', 'false');
    if (clientInfo && clientInfo.email) {
      fd.append('_replyto', clientInfo.email);
    }

    // Structured fields visible in the email body sent to dalmafence@gmail.com
    fd.append('Broj_Ponude', quoteId);
    fd.append('Klijent', clientLabel);
    fd.append('Email_Klijenta', (clientInfo && clientInfo.email) || '—');
    fd.append('Telefon', (clientInfo && clientInfo.phone) || '—');
    fd.append('Napomena', (clientInfo && clientInfo.notes) || '—');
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
    fd.append('VANJSKI_LASER_3KW_O2_EUR', `${(quote.laserSubcontractTotal || 0).toFixed(2)} € bez PDV (~${Math.round(quote.laserRunMinutes || 0)} min, efekt. ~${Math.round(quote.laserEffectiveHourlyRate || 0)} €/h)`);
    fd.append('PROFIT_KOOPERANTA_LASER_EUR', `~${(quote.laserVendorProfit || 0).toFixed(2)} € (${(quote.laserVendorMarginPct || 0).toFixed(0)}% marže @ ${quote.laserVendorHourlyCost || 45} €/h)`);
    fd.append('CISTI_PROFIT_EUR', `${quote.profit.toFixed(2)} € (${quote.marginPct}% marža)`);
    fd.append('PONUDA_BEZ_PDV_EUR', `${quote.priceNet.toFixed(2)} €`);
    fd.append('PDV_EUR', (Number(quote.vatPct) || 0) > 0 ? `${quote.vatAmount.toFixed(2)} € (${quote.vatPct}%)` : '0.00 € (nije u sustavu PDV-a)');
    const direct3dUrl = typeof global.WTG.DXF.buildConfiguratorDirectUrl === 'function'
      ? global.WTG.DXF.buildConfiguratorDirectUrl(model)
      : 'https://dalmafence.com/weldingtableconfigurator/';

    fd.append('UKUPNA_PONUDA_S_PDV_EUR', `${quote.priceGross.toFixed(2)} €`);
    fd.append('Otvori_3D_Konfigurator', direct3dUrl);
    fd.append('Datoteka_3D_Konfiguracije', `KONFIGURACIJA_3D_${quoteId}.json + OTVORI_3D_KONFIGURATOR_${quoteId}.html (u ZIP arhivi — otvara klijentov 3D prikaz s mogućnošću izmjene svih i Admin parametara)`);
    fd.append('cf-turnstile-response', (clientInfo && clientInfo.turnstileToken) || '');
    fd.append('_hp_company', (clientInfo && clientInfo.honeypot) || '');
    fd.append('recipient', recipient);

    // Attach ONLY the single ZIP archive ({Ime_Prezime}_{Broj_Ponude}.zip) containing all nests + Excel!
    fd.append('attachment', zipBlob, zipFilename);

    const mode = pricingCfg.mailMode || 'php';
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
      zipSizeKb: Math.max(1, Math.round(zipBlob.size / 1024)),
      totalFilesInZip,
      attachmentsCount: (payload && payload.attachments_count) || 1,
      attachmentsNames: (payload && payload.attachments_names) || [zipFilename],
      recipient,
      serverMessage: payload && payload.message ? payload.message : '',
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Mailer = {
    sendQuoteByEmail,
  };
})(window);
