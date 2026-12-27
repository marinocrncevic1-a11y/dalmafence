/* ============================================================================
 * app.js — DALMAFENCE Sheet Metal Stairs 3D Configurator Application Controller
 * ========================================================================== */
(function (global) {
  'use strict';

  const state = Object.assign({}, global.SMS.Math.DEFAULT_CONFIG);
  let currentModel = null;
  let view3d = null;
  let view2d = null;
  let activeTab = '3d'; // '3d' | 'nesting' | 'flat' | 'bom'
  let theme = 'dark';

  const $ = (id) => document.getElementById(id);

  function fmtEur(v) {
    return `${Number(v).toLocaleString('hr-HR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €`;
  }

  function statusBadgeClass(s) {
    if (s === 'ok') return 'badge-ok';
    if (s === 'warn') return 'badge-warn';
    return 'badge-bad';
  }

  function showToast(msg, isError = false) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = 'toast'; }, 3600);
  }

  /* ==================== RECOMPUTE & SYNC ALL VIEWS ==================== */
  function recalculate(resetCamera = false) {
    currentModel = global.SMS.Math.computeStairsModel(state);
    updateReadouts();
    if (view3d) view3d.updateModel(currentModel, resetCamera);
    if (view2d) view2d.setModel(currentModel);
    renderSheetTabs();
    renderPartTabs();
    renderBomTable();
  }

  function updateReadouts() {
    const m = currentModel.metrics;
    const q = currentModel.quote;
    const n = currentModel.nesting;

    // Sync auto bend radius input display
    if (state.autoBendRadius) {
      const rIn = $('inpBendRadius');
      if (rIn) rIn.value = m.bendRadius;
    }

    // Top HUD metrics
    $('hudAngle').textContent = `${m.angleDeg}°`;
    $('hudAngle').className = `hud-val ${statusBadgeClass(m.angleStatus)}`;
    $('hudRiser').textContent = `${m.riserHeight} mm`;
    $('hudRiser').className = `hud-val ${statusBadgeClass(m.riserStatus)}`;
    $('hudTread').textContent = `${m.treadDepth} mm`;
    $('hudBlondel').textContent = `${m.blondel} mm`;
    $('hudBlondel').className = `hud-val ${statusBadgeClass(m.blondelStatus)}`;
    $('hudSteps').textContent = `${m.visibleTreads} gazišta (${m.rises} kor.)`;
    $('hudWeight').textContent = `${q.netWeightKg} kg`;

    // Sheet metal bending readouts
    $('valBA').textContent = `${m.bendAllowance90} mm`;
    $('valBD').textContent = `${m.bendDeduction90} mm`;
    $('valOSSB').textContent = `${m.ossb90} mm`;
    $('valRelief').textContent = `${m.reliefWidth} mm (Rect)`;
    $('valTabSlot').textContent = `${(m.tabLength + 2 * m.tabClearance).toFixed(1)}×${(m.thickness + 2 * m.tabClearance).toFixed(1)} mm (±${m.tabClearance})`;
    $('valClearW').textContent = `${m.clearWidth} mm`;
    $('valSegments').textContent = `${q.stringerSegmentsPerSide}×/strani (≤${m.enableSplit ? m.maxSegmentLen : Math.round(m.slopeLength)} mm)`;

    // Nesting summary
    if (n && n.feasible !== false) {
      $('nestFormatVal').textContent = n.formatSummary;
      $('nestUtilVal').textContent = `${n.utilizationPct}%`;
      $('nestScrapVal').textContent = `${n.scrapPct}%`;
      $('nestGrossVal').textContent = `${n.grossWeightKg} kg`;
      $('nestCutVal').textContent = `${q.totalCutLengthM} m (${q.totalPierces} prob.)`;
      $('nestBendVal').textContent = `${q.totalBends} sav.`;
    }

    // Price summary footer
    $('priceNetVal').textContent = fmtEur(q.priceNet);
    $('priceGrossVal').textContent = fmtEur(q.priceGross);
    $('priceMetaVal').textContent = `${q.netWeightKg} kg • ${n ? n.totalSheets : '-'} lim(a) • t=${m.thickness} mm`;

    // Manual step count box visibility
    const manualBox = $('manualRisesWrap');
    if (manualBox) manualBox.style.display = state.stepCountMode === 'manual' ? 'block' : 'none';
    const autoStepsBadge = $('autoStepsBadge');
    if (autoStepsBadge) {
      autoStepsBadge.textContent = `SW Auto: ${m.rises} uspona / ${m.visibleTreads} gazišta`;
    }
  }

  function renderSheetTabs() {
    const wrap = $('sheetTabsBar');
    if (!wrap || !currentModel || !currentModel.nesting) return;
    const sheets = currentModel.nesting.sheets || [];
    wrap.innerHTML = '';
    sheets.forEach((sh, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-tab' + (view2d && view2d.activeSheetIndex === i ? ' active' : '');
      btn.innerHTML = `Lim #${sh.index} <span class="sub-tag">${sh.utilizationPct}%</span>`;
      btn.onclick = () => {
        if (view2d) view2d.setSheetIndex(i);
        renderSheetTabs();
      };
      wrap.appendChild(btn);
    });
  }

  function renderPartTabs() {
    const wrap = $('partTabsBar');
    if (!wrap || !currentModel) return;
    wrap.innerHTML = '';
    currentModel.parts.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-tab' + (view2d && view2d.activePartIndex === i ? ' active' : '');
      btn.innerHTML = `${p.id} <span class="sub-tag">×${p.qty}</span>`;
      btn.onclick = () => {
        if (view2d) view2d.setPartIndex(i);
        renderPartTabs();
      };
      wrap.appendChild(btn);
    });
  }

  function renderBomTable() {
    const tbody = $('bomTableBody');
    if (!tbody || !currentModel) return;
    const m = currentModel.metrics;
    const q = currentModel.quote;
    const n = currentModel.nesting;

    tbody.innerHTML = currentModel.parts.map((p, idx) => `
      <tr>
        <td class="mono gold-text">${p.id}</td>
        <td>${p.nameHr}</td>
        <td class="num">${p.qty} kom</td>
        <td class="num mono">${p.thickness} mm</td>
        <td class="num mono">${p.flatW} × ${p.flatH} mm</td>
        <td class="num">${p.bends > 0 ? `${p.bends}× 90° (R${m.bendRadius})` : '—'}</td>
        <td class="num mono">${(p.cutLengthMm / 1000).toFixed(2)} m</td>
        <td class="num mono">${(p.massKgEach * p.qty).toFixed(1)} kg</td>
        <td class="num">
          <button class="mini-btn" data-dxf-part="${idx}" title="Preuzmi pojedinačni DXF">DXF</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-dxf-part]').forEach(btn => {
      btn.onclick = () => {
        const p = currentModel.parts[Number(btn.dataset.dxfPart)];
        if (!p) return;
        const dxfStr = global.SMS.DXF.generatePartDxf(p, currentModel);
        global.SMS.DXF.triggerDownload(dxfStr, `${p.id}_${m.thickness}mm_CypCut.dxf`);
        showToast(`Preuzet DXF: ${p.id}_${m.thickness}mm_CypCut.dxf`);
      };
    });

    const summaryEl = $('bomSummaryCards');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="bom-stat"><span>Ukupno pozicija</span><strong>${q.totalPieces} kom</strong></div>
        <div class="bom-stat"><span>Neto masa (čelik 7850)</span><strong>${q.netWeightKg} kg</strong></div>
        <div class="bom-stat"><span>Bruto masa tabli</span><strong>${q.grossWeightKg} kg</strong></div>
        <div class="bom-stat"><span>Nesting tabli</span><strong>${n ? n.formatSummary : '-'} (${n ? n.utilizationPct : 0}%)</strong></div>
        <div class="bom-stat"><span>Ukupno rezanje laser</span><strong>${q.totalCutLengthM} m / ${q.totalPierces} prob.</strong></div>
        <div class="bom-stat"><span>Ukupno savijanja abkant</span><strong>${q.totalBends} savijanja (K=${m.kFactor}, R=${m.bendRadius})</strong></div>
      `;
    }
  }

  /* ==================== TAB & VIEW SWITCHING ==================== */
  function setActiveTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.view-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    $('pane3d').style.display = tab === '3d' ? 'block' : 'none';
    $('pane2d').style.display = (tab === 'nesting' || tab === 'flat') ? 'flex' : 'none';
    $('paneBom').style.display = tab === 'bom' ? 'block' : 'none';

    if (tab === 'nesting') {
      $('sheetTabsRow').style.display = 'flex';
      $('partTabsRow').style.display = 'none';
      if (view2d) view2d.setMode('nesting');
    } else if (tab === 'flat') {
      $('sheetTabsRow').style.display = 'none';
      $('partTabsRow').style.display = 'flex';
      if (view2d) view2d.setMode('part');
    } else if (tab === '3d' && view3d) {
      view3d.resize();
    }
  }

  /* ==================== BIND CONTROLS ==================== */
  function bindNumberAndRange(numId, rangeId, key, transform) {
    const numEl = $(numId);
    const rngEl = $(rangeId);
    const apply = (raw) => {
      const v = transform ? transform(raw) : Number(raw);
      if (Number.isFinite(v)) {
        state[key] = v;
        if (numEl && Number(numEl.value) !== v) numEl.value = v;
        if (rngEl && Number(rngEl.value) !== v) rngEl.value = v;
        recalculate(false);
      }
    };
    if (numEl) numEl.addEventListener('input', () => apply(numEl.value));
    if (rngEl) rngEl.addEventListener('input', () => apply(rngEl.value));
  }

  function bindControls() {
    // Primary dimensions
    bindNumberAndRange('inpHeight', 'rngHeight', 'totalHeight');
    bindNumberAndRange('inpRun', 'rngRun', 'totalRun');
    bindNumberAndRange('inpWidth', 'rngWidth', 'totalWidth');

    // Thickness pills (4 / 5 / 6 mm)
    document.querySelectorAll('[data-thickness]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-thickness]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.thickness = Number(btn.dataset.thickness);
        recalculate(false);
      });
    });

    // Auto Blondel button: calculates ideal horizontal run for current height (2h + g = 620 mm)
    const btnBlondel = $('btnAutoBlondel');
    if (btnBlondel) {
      btnBlondel.addEventListener('click', () => {
        const rises = global.SMS.Math.solveAutoRises(state.totalHeight);
        const h = state.totalHeight / rises;
        const idealG = Math.max(240, Math.min(310, 620 - 2 * h));
        const newL = Math.round((idealG * rises) / 10) * 10;
        state.totalRun = newL;
        $('inpRun').value = newL;
        $('rngRun').value = newL;
        recalculate(false);
        showToast(`Optimalna duljina po Blondelu: L = ${newL} mm`);
      });
    }

    // Reset to SolidWorks Master button
    const btnResetSw = $('btnResetSw');
    if (btnResetSw) {
      btnResetSw.addEventListener('click', () => {
        Object.assign(state, global.SMS.Math.DEFAULT_CONFIG);
        syncInputsFromState();
        recalculate(true);
        showToast('Vraćeno na originalni SolidWorks model (2918×4542×1000, t=4 mm)');
      });
    }

    // Step count mode
    $('selStepMode').addEventListener('change', (e) => {
      state.stepCountMode = e.target.value;
      recalculate(false);
    });
    bindNumberAndRange('inpManualRises', null, 'manualRises', v => Math.round(Number(v)));

    // Sheet metal & bend params
    $('inpKFactor').addEventListener('input', (e) => {
      state.kFactor = Number(e.target.value) || 0.5;
      recalculate(false);
    });
    $('chkAutoRadius').addEventListener('change', (e) => {
      state.autoBendRadius = e.target.checked;
      $('inpBendRadius').disabled = state.autoBendRadius;
      recalculate(false);
    });
    $('inpBendRadius').addEventListener('input', (e) => {
      state.autoBendRadius = false;
      $('chkAutoRadius').checked = false;
      state.bendRadius = Number(e.target.value) || 6;
      recalculate(false);
    });
    $('inpTabClearance').addEventListener('input', (e) => {
      state.tabClearance = Number(e.target.value) || 0.2;
      recalculate(false);
    });
    $('inpReliefRatio').addEventListener('input', (e) => {
      state.reliefRatio = Number(e.target.value) || 0.5;
      recalculate(false);
    });

    // Profile dimensions
    bindNumberAndRange('inpStringerH', null, 'stringerHeight');
    bindNumberAndRange('inpStringerFlange', null, 'stringerFlange');
    bindNumberAndRange('inpStepLip', null, 'stepFrontLip');
    bindNumberAndRange('inpStepReturn', null, 'stepReturnLip');
    $('chkSplit').addEventListener('change', (e) => {
      state.enableSplit = e.target.checked;
      recalculate(false);
    });
    $('inpMaxSeg').addEventListener('input', (e) => {
      state.maxSegmentLen = Number(e.target.value) || 1980;
      recalculate(false);
    });

    // Surface, railing, finish
    $('selTreadSurface').addEventListener('change', (e) => {
      state.treadSurface = e.target.value;
      recalculate(false);
    });
    $('selRailing').addEventListener('change', (e) => {
      state.railing = e.target.value;
      recalculate(false);
    });
    $('selFinish').addEventListener('change', (e) => {
      state.finish = e.target.value;
      recalculate(false);
    });

    // Nesting & DXF settings
    $('selSheetFormat').addEventListener('change', (e) => {
      state.sheetFormat = e.target.value;
      if (view2d) view2d.activeSheetIndex = 0;
      recalculate(false);
    });
    $('inpPartSpacing').addEventListener('input', (e) => {
      state.partSpacing = Number(e.target.value) || 8;
      recalculate(false);
    });
    $('selDxfMode').addEventListener('change', (e) => {
      state.dxfLayerMode = e.target.value;
      recalculate(false);
    });

    // Main View Tabs
    document.querySelectorAll('.view-tab').forEach(btn => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });

    // 3D Viewport toolbar
    document.querySelectorAll('[data-cam]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (view3d) view3d.setCameraPreset(btn.dataset.cam);
      });
    });
    $('rngExplode').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      $('explodePct').textContent = `${e.target.value}%`;
      if (view3d) view3d.setExplode(v);
    });
    $('btnWireframe').addEventListener('click', (e) => {
      e.currentTarget.classList.toggle('active');
      if (view3d) view3d.setWireframe(e.currentTarget.classList.contains('active'));
    });
    $('btnToggleDims').addEventListener('click', (e) => {
      e.currentTarget.classList.toggle('active');
      if (view3d) view3d.setShowDimensions(e.currentTarget.classList.contains('active'));
    });
    $('btnToggleSlabs').addEventListener('click', (e) => {
      e.currentTarget.classList.toggle('active');
      if (view3d) view3d.setShowSlabs(e.currentTarget.classList.contains('active'));
    });

    // Theme toggle
    $('btnTheme').addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      $('btnTheme').textContent = theme === 'dark' ? '☀' : '☾';
      if (view3d) view3d.setTheme(theme);
      if (view2d) view2d.setTheme(theme);
    });

    // Export Buttons
    $('btnDownloadZip').addEventListener('click', () => {
      const pkg = global.SMS.DXF.buildProductionZipBlob(currentModel);
      global.SMS.DXF.triggerDownload(pkg.blob, pkg.filename, 'application/zip');
      showToast(`Preuzet kompletan DXF Nesting ZIP (${pkg.fileCount} datoteka)`);
    });

    $('btnDownloadActiveSheetDxf').addEventListener('click', () => {
      if (!currentModel || !currentModel.nesting || !currentModel.nesting.sheets.length) return;
      const idx = view2d ? view2d.activeSheetIndex : 0;
      const sh = currentModel.nesting.sheets[idx] || currentModel.nesting.sheets[0];
      const dxf = global.SMS.DXF.generateSheetDxf(sh, currentModel);
      const fname = `NEST_LIM_${sh.index}_${sh.formatId}_${currentModel.metrics.thickness}mm_CypCut.dxf`;
      global.SMS.DXF.triggerDownload(dxf, fname);
      showToast(`Preuzet CypCut DXF: ${fname}`);
    });

    $('btnDownloadActivePartDxf').addEventListener('click', () => {
      if (!currentModel || !currentModel.parts.length) return;
      const idx = view2d ? view2d.activePartIndex : 0;
      const p = currentModel.parts[idx] || currentModel.parts[0];
      const dxf = global.SMS.DXF.generatePartDxf(p, currentModel);
      const fname = `${p.id}_${currentModel.metrics.thickness}mm_CypCut.dxf`;
      global.SMS.DXF.triggerDownload(dxf, fname);
      showToast(`Preuzet DXF dijela: ${fname}`);
    });

    $('btnDownloadCsv').addEventListener('click', () => {
      const csv = global.SMS.DXF.buildCutListCsv(currentModel);
      const m = currentModel.metrics;
      global.SMS.DXF.triggerDownload(csv, `DALMAFENCE_CutList_${m.totalHeight}x${m.totalRun}x${m.totalWidth}.csv`, 'text/csv;charset=utf-8');
      showToast('Preuzet Cut-List BOM (CSV za Excel)');
    });

    // Quote Modal
    $('btnOpenQuote').addEventListener('click', () => {
      const m = currentModel.metrics;
      const q = currentModel.quote;
      $('quoteSummaryBox').innerHTML = `
        <div><strong>Dimenzije:</strong> H=${m.totalHeight} × L=${m.totalRun} × W=${m.totalWidth} mm (nagib ${m.angleDeg}°)</div>
        <div><strong>Lim &amp; savijanje:</strong> t=${m.thickness} mm, R=${m.bendRadius} mm, K=${m.kFactor}, ${m.visibleTreads} gazišta (korak ${m.riserHeight} mm)</div>
        <div><strong>Nesting &amp; masa:</strong> ${currentModel.nesting.formatSummary} (${currentModel.nesting.utilizationPct}%), ${q.netWeightKg} kg neto</div>
        <div class="quote-total-line"><strong>Informativna ponuda s PDV:</strong> <span>${fmtEur(q.priceGross)}</span> <small>(${fmtEur(q.priceNet)} + PDV)</small></div>
      `;
      $('quoteModal').classList.add('open');
    });

    $('btnCloseQuote').addEventListener('click', () => $('quoteModal').classList.remove('open'));
    $('quoteModal').addEventListener('click', (e) => {
      if (e.target === $('quoteModal')) $('quoteModal').classList.remove('open');
    });

    $('quoteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await submitQuote();
    });

    // Collapsible sections
    document.querySelectorAll('.acc-head').forEach(h => {
      h.addEventListener('click', () => {
        h.parentElement.classList.toggle('collapsed');
      });
    });

    window.addEventListener('resize', () => {
      if (view2d && (activeTab === 'nesting' || activeTab === 'flat')) view2d.render();
    });
  }

  function syncInputsFromState() {
    $('inpHeight').value = state.totalHeight;
    $('rngHeight').value = state.totalHeight;
    $('inpRun').value = state.totalRun;
    $('rngRun').value = state.totalRun;
    $('inpWidth').value = state.totalWidth;
    $('rngWidth').value = state.totalWidth;
    document.querySelectorAll('[data-thickness]').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.thickness) === state.thickness);
    });
    $('selStepMode').value = state.stepCountMode;
    $('inpManualRises').value = state.manualRises;
    $('inpKFactor').value = state.kFactor;
    $('chkAutoRadius').checked = state.autoBendRadius;
    $('inpBendRadius').disabled = state.autoBendRadius;
    $('inpBendRadius').value = state.bendRadius;
    $('inpTabClearance').value = state.tabClearance;
    $('inpReliefRatio').value = state.reliefRatio;
    $('inpStringerH').value = state.stringerHeight;
    $('inpStringerFlange').value = state.stringerFlange;
    $('inpStepLip').value = state.stepFrontLip;
    $('inpStepReturn').value = state.stepReturnLip;
    $('chkSplit').checked = state.enableSplit;
    $('inpMaxSeg').value = state.maxSegmentLen;
    $('selTreadSurface').value = state.treadSurface;
    $('selRailing').value = state.railing;
    $('selFinish').value = state.finish;
    $('selSheetFormat').value = state.sheetFormat;
    $('inpPartSpacing').value = state.partSpacing;
    $('selDxfMode').value = state.dxfLayerMode;
  }

  async function submitQuote() {
    const btn = $('btnSendQuoteSubmit');
    const name = $('qName').value.trim();
    const email = $('qEmail').value.trim();
    const phone = $('qPhone').value.trim();
    const notes = $('qNotes').value.trim();
    if (!name || !email) {
      showToast('Molimo unesite ime i email adresu.', true);
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Šaljem ponudu + DXF ZIP...';

    try {
      const m = currentModel.metrics;
      const q = currentModel.quote;
      const n = currentModel.nesting;
      const pkg = global.SMS.DXF.buildProductionZipBlob(currentModel);
      const quoteId = 'SMS-' + Date.now().toString(36).toUpperCase().slice(-6);

      const fd = new FormData();
      fd.append('_subject', `Upit za Limene Skale [${quoteId}] — ${name} — ${m.totalHeight}×${m.totalRun}×${m.totalWidth} mm (${q.priceGross} €)`);
      fd.append('_template', 'table');
      fd.append('_captcha', 'false');
      fd.append('_replyto', email);
      fd.append('Broj_Ponude', quoteId);
      fd.append('Klijent', name);
      fd.append('Email_Klijenta', email);
      fd.append('Telefon', phone || '—');
      fd.append('Napomena', notes || '—');
      fd.append('Dimenzije_Skala', `H=${m.totalHeight} × L=${m.totalRun} × W=${m.totalWidth} mm (nagib ${m.angleDeg}°)`);
      fd.append('Lim_i_Savijanje', `t=${m.thickness} mm, R=${m.bendRadius} mm, K=${m.kFactor}, BA=${m.bendAllowance90} mm, BD=${m.bendDeduction90} mm`);
      fd.append('Gazista_i_Korak', `${m.visibleTreads} gazišta (${m.rises} uspona), visina ${m.riserHeight} mm, dubina ${m.treadDepth} mm, Blondel ${m.blondel} mm`);
      fd.append('Tab_and_Slot', `${m.tabCount}× ${m.tabLength} mm, zazor ±${m.tabClearance} mm, segmentacija obrazine ≤${m.maxSegmentLen} mm`);
      fd.append('Nesting_CypCut', `${n.formatSummary} | Iskorištenost ${n.utilizationPct}% | Masa ${q.netWeightKg} kg neto / ${q.grossWeightKg} kg bruto`);
      fd.append('PONUDA_BEZ_PDV_EUR', `${q.priceNet} €`);
      fd.append('UKUPNA_PONUDA_S_PDV_EUR', `${q.priceGross} €`);
      fd.append('recipient', 'dalmafence@gmail.com');
      fd.append('attachment', pkg.blob, pkg.filename);

      const isDalmafence = /(^|\.)dalmafence\.com$/i.test(window.location.hostname || '');
      const endpoint = isDalmafence ? '/api/send-quote' : 'https://dalmafence.com/api/send-quote';

      const resp = await fetch(endpoint, {
        method: 'POST',
        body: fd,
        headers: { Accept: 'application/json' },
      });

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      $('quoteModal').classList.remove('open');
      $('quoteForm').reset();
      showToast(`Upit [${quoteId}] i DXF nesting paket su uspješno poslani na dalmafence@gmail.com!`);
    } catch (err) {
      // Fallback: download ZIP locally and open mailto if offline/local
      const pkg = global.SMS.DXF.buildProductionZipBlob(currentModel);
      global.SMS.DXF.triggerDownload(pkg.blob, pkg.filename, 'application/zip');
      showToast('Lokalni/offline način: preuzet je DXF ZIP paket — pošaljite ga na dalmafence@gmail.com.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Pošalji upit + DXF Nesting paket';
    }
  }

  /* ==================== INIT ==================== */
  document.addEventListener('DOMContentLoaded', () => {
    view3d = new global.SMS.View3D($('viewport3d'));
    view2d = new global.SMS.View2D($('canvas2d'), $('canvasTooltip'));
    bindControls();
    syncInputsFromState();
    recalculate(true);
    setActiveTab('3d');
  });
})(window);
