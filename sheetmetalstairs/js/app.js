/* ============================================================================
 * app.js — DALMAFENCE Sheet Metal Stairs Configurator Controller (SteelCalcPro UX)
 * Drives 2-step workflow:
 *   Step 1: Inputs (Shape, Sheet Profile, Dimensions, Options, Advanced) + Live SVG Calc
 *   Step 2: Drawings & 3D (3D WebGL, Assembly SVGs, Single Parts, Laser Nesting, BOM/Cost)
 * ========================================================================== */
(function (global) {
  'use strict';

  const ADMIN_PRICING_KEY = 'sms_dalmafence_pricing_v2';
  function loadAdminPricing() {
    const def = Object.assign({}, global.SMS.Math.DEFAULT_ADMIN_PRICING);
    try {
      const raw = localStorage.getItem(ADMIN_PRICING_KEY);
      if (!raw) return def;
      return Object.assign(def, JSON.parse(raw) || {});
    } catch (_) { return def; }
  }
  function saveAdminPricing(p) {
    try { localStorage.setItem(ADMIN_PRICING_KEY, JSON.stringify(p)); } catch (_) {}
  }

  const state = Object.assign({}, global.SMS.Math.DEFAULT_CONFIG, { adminPricing: loadAdminPricing() });
  let currentModel = null;
  let view3d = null;
  let view2d = null;
  let activeSubTab = '3d';      // '3d' | 'calc' | 'assembly' | 'parts' | 'nesting' | 'bom'
  let detailFlightIdx = 0;
  let theme = 'dark';
  let adminUnlocked = false;
  let adminSessionToken = null;

  const $ = (id) => document.getElementById(id);

  function fmtEur(v) {
    return `${Number(v).toLocaleString('hr-HR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €`;
  }

  function statusCls(s) {
    return s === 'ok' ? 'badge-ok' : (s === 'warn' ? 'badge-warn' : 'badge-bad');
  }

  function showToast(msg, isError = false) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = 'toast'; }, 3600);
  }

  /* ==================== RECALCULATE & SYNC ALL VIEWS ==================== */
  function recalculate(resetCamera = false) {
    currentModel = global.SMS.Math.computeStairsModel(state);
    if (detailFlightIdx >= currentModel.flights.length) detailFlightIdx = currentModel.flights.length - 1;

    renderStep1Panels();
    renderHeaderPrice();
    renderAssemblyDrawings();
    renderBomAndCost();
    updateAdminKpis();

    if (view3d && activeSubTab === '3d') {
      view3d.updateModel(currentModel, resetCamera);
    } else if (view3d) {
      view3d.lastModel = currentModel;
    }

    if (view2d) {
      view2d.setModel(currentModel);
      renderSheetTabs();
      renderPartTabs();
    }
  }

  function renderHeaderPrice() {
    $('hdrPriceGross').textContent = fmtEur(currentModel.quote.priceGross);
    if (state.autoBendRadius) $('inpBendRadius').value = currentModel.metrics.bendRadius;
    $('inpManualRises').value = currentModel.metrics.rises;
  }

  function renderStep1Panels() {
    const m = currentModel.metrics;
    const q = currentModel.quote;
    const n = currentModel.nesting;
    const SVG = global.SMS.SVG;

    // 1. Cross-section SVG + Clearance check alert (SteelCalcPro style!)
    $('crossSectionHost').innerHTML = SVG.renderCrossSectionSvg(currentModel);

    const alertHost = $('clearanceAlertHost');
    alertHost.innerHTML = m.structureType === 'central_tube'
      ? `<div class="alert-banner ok-banner">
           <span>✓ Centralna cijev <strong>${m.tubeLabel}×${m.thickness}</strong> (isti stupići) — Tab &amp; Slot ±X dolje / ±Z gore · zazor <strong>${m.spineClearanceMm} mm</strong>.</span>
         </div>`
      : `<div class="alert-banner ok-banner">
           <span>✓ L-profil automatski prati špic gazišta — donji razmak <strong>${m.stringerClearanceMm} mm</strong>.</span>
         </div>`;

    const hud3d = $('liveHud3d');
    if (hud3d) {
      const okCls = statusCls(m.blondelStatus);
      let normBadge = m.complianceMode === 'strict' ? '✓ Zlatna sredina' : (m.complianceMode === 'standard' ? '✓ Unutar granica' : '⚖ Zlatna sredina');
      if (m.recommendedShape === 'l_shaped') normBadge = '💡 Bolje L-Oblik';
      else if (m.recommendedShape === 'u_shaped') normBadge = '💡 Bolje U-Oblik';
      else if (m.lengthAdvice === 'longer') normBadge = `↑ Duže +${m.lengthDeltaMm}mm`;
      else if (m.lengthAdvice === 'shorter') normBadge = `↓ Kraće −${m.lengthDeltaMm}mm`;
      const cadLegsN = (m.shape === 'custom_cad' && currentModel.customCad) ? currentModel.customCad.legs.length : 0;
      const dirTag = m.shape === 'l_shaped'
        ? (state.flipLR ? 'L-lijevo ↰' : 'L-desno ↱')
        : (m.shape === 'u_shaped'
            ? (state.flipLR ? 'U-desno ↷' : 'U-lijevo ↶')
            : (m.shape === 'custom_cad' ? `✎ CAD · ${cadLegsN} kr.` : ''));
      const structTag = m.structureType === 'central_tube' ? `Cijev ${m.tubeLabel}×${m.thickness}` : `${m.thickness}mm ${m.assistGas === 'N2' ? 'Pocinč. N₂' : 'Crni O₂'}`;
      hud3d.innerHTML = `
        ${dirTag ? `<span class="gold-text"><strong>${dirTag}</strong></span><span class="hud-sep"></span>` : ''}
        <span><strong>${m.rises}</strong> usp. / <strong>${m.visibleTreads}</strong> gaz.</span>
        <span class="hud-sep"></span>
        <span>R=<strong>${m.riserHeight}</strong> × G=<strong>${m.treadDepth}</strong> mm</span>
        <span class="hud-sep"></span>
        <span>α=<strong>${m.angleDeg}°</strong></span>
        <span class="hud-sep"></span>
        <span class="${okCls}"><strong>2R+G=${m.blondel}</strong> (${normBadge})</span>
        <span class="hud-sep"></span>
        <span>${structTag}</span>
      `;
    }

    // 2. Overview SVGs (Plan for L/U + Side Elevation)
    const ovOpts = {
      showDims: $('chkOvDims').checked,
      showMarks: $('chkOvMarks').checked,
      showAngles: $('chkOvAngles').checked,
      showTreads: true,
    };
    const planWrap = $('planOverviewWrap');
    if (m.shape === 'straight') {
      planWrap.style.display = 'none';
      $('overviewTitle').textContent = 'Pregled geometrije — Bočni nacrt (Ravne skale)';
      $('elevOverviewWrap').innerHTML = SVG.renderElevationSvg(currentModel, ovOpts);
    } else if (m.shape === 'custom_cad') {
      planWrap.style.display = 'block';
      const nLegs = currentModel.customCad ? currentModel.customCad.legs.length : currentModel.flights.length;
      $('overviewTitle').textContent = `Pregled geometrije — CAD Tlocrt & Bočni nacrt (${nLegs} kraka)`;
      planWrap.innerHTML = SVG.renderPlanSvg(currentModel, ovOpts);
      const flIdx = detailFlightIdx < currentModel.flights.length ? detailFlightIdx : 0;
      $('elevOverviewWrap').innerHTML = SVG.renderElevationSvg(currentModel, Object.assign({}, ovOpts, {
        flight: currentModel.flights[flIdx],
        segBounds: currentModel.flightSegBounds[flIdx],
      }));
    } else {
      planWrap.style.display = 'block';
      const dirHr = m.shape === 'l_shaped'
        ? (state.flipLR ? 'Lijevi zaokret ↰' : 'Desni zaokret ↱')
        : (state.flipLR ? 'Desni zaokret ↷' : 'Lijevi zaokret ↶');
      $('overviewTitle').textContent = m.shape === 'l_shaped'
        ? `Pregled geometrije — Tlocrt & Bočni nacrt (L-Oblik 90° · ${dirHr})`
        : `Pregled geometrije — Tlocrt & Bočni nacrt (U-Oblik 180° · ${dirHr})`;
      planWrap.innerHTML = SVG.renderPlanSvg(currentModel, ovOpts);
      const flIdx = detailFlightIdx < currentModel.flights.length ? detailFlightIdx : 0;
      $('elevOverviewWrap').innerHTML = SVG.renderElevationSvg(currentModel, Object.assign({}, ovOpts, {
        flight: currentModel.flights[flIdx],
        segBounds: currentModel.flightSegBounds[flIdx],
      }));
    }

    // 3. Standard Compliance / Golden Middle + Longer/Shorter + L/U Upgrade Coach (Sidebar + 2D Calc!)
    const buildAdviceHtml = (idPrefix) => {
      if (m.complianceMode === 'strict' || m.complianceMode === 'standard') {
        return `
          <div class="alert-banner ok-banner" style="flex-direction:column; align-items:flex-start; gap:3px;">
            <strong>${m.complianceTitleHr}</strong>
            <span style="opacity:0.9; font-size:11px;">${m.complianceDetailHr}</span>
          </div>`;
      }
      const showLenFix = m.shape === 'straight' && (m.lengthAdvice === 'longer' || m.lengthAdvice === 'shorter');
      const lenBtnLbl = m.lengthAdvice === 'shorter'
        ? `⚡ Skrati X na ${m.idealRunForTerrain} mm`
        : `⚡ Produlji X na ${m.idealRunForTerrain} mm`;
      const shapeBtnLbl = m.recommendedShape === 'l_shaped'
        ? '↪ Prebaci na L-Oblik (Trokut)'
        : (m.recommendedShape === 'u_shaped' ? '↪ Prebaci na U-Oblik (Trokut)' : (m.recommendedShape === 'u_winders' ? '↪ Uključi Trokut skale' : ''));
      const bgStyle = m.recommendedShape
        ? 'background:rgba(217,83,79,0.14); border-color:rgba(224,120,100,0.58); color:#ffd6cc;'
        : 'background:rgba(224,173,83,0.14); border-color:rgba(224,173,83,0.52); color:#ffe4b0;';
      return `
        <div class="alert-banner" style="${bgStyle} flex-direction:column; align-items:flex-start; gap:6px;">
          <div>
            <strong>${m.complianceTitleHr}</strong>
            ${m.lengthHintHr ? `<div style="font-size:11.5px; margin-top:3px;"><strong>${m.lengthAdvice === 'shorter' ? '↓' : '↑'} ${m.lengthHintHr}</strong></div>` : ''}
            ${m.shapeAdviceHr ? `<div style="font-size:11.5px; margin-top:3px; color:#ffdf9e;">💡 ${m.shapeAdviceHr}</div>` : ''}
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${showLenFix ? `<button type="button" id="${idPrefix}FixX" class="mini-btn">${lenBtnLbl}</button>` : ''}
            ${shapeBtnLbl ? `<button type="button" id="${idPrefix}SwitchShape" class="mini-btn" style="background:var(--gold); color:#10201d;">${shapeBtnLbl}</button>` : ''}
          </div>
        </div>`;
    };

    const wireAdviceButtons = (idPrefix) => {
      const btnX = $(`${idPrefix}FixX`);
      if (btnX) btnX.onclick = () => {
        state.totalRun = m.idealRunForTerrain;
        state.stepCountMode = 'auto';
        syncInputsFromState();
        recalculate(false);
        showToast(`Duljina X prilagođena zlatnoj sredini: ${state.totalRun} mm`);
      };
      const btnSh = $(`${idPrefix}SwitchShape`);
      if (btnSh) btnSh.onclick = () => {
        if (m.recommendedShape === 'l_shaped') {
          state.shape = 'l_shaped'; state.turnStyle = 'winders'; state.flightDistMode = 'auto';
          state.planLengthA = Math.max(2600, Math.min(3600, state.totalRun));
          state.planDepthB = 2400;
        } else if (m.recommendedShape === 'u_shaped') {
          state.shape = 'u_shaped'; state.turnStyle = 'winders'; state.flightDistMode = 'auto';
          state.planLengthA = Math.max(2400, Math.min(3200, state.planLengthA));
          state.planDepthB = Math.max(state.totalWidth * 2 + 120, 2140);
        } else if (m.recommendedShape === 'u_winders') {
          state.turnStyle = 'winders'; state.flightDistMode = 'auto';
        }
        const sug = global.SMS.Math.suggestIdealDistribution(state);
        state.lowerFlightTreads = sug.lowerFlightTreads;
        state.upperFlightTreads = sug.upperFlightTreads;
        syncInputsFromState();
        recalculate(true);
        showToast(`Prebačeno na ${state.shape === 'l_shaped' ? 'L-Oblik (Trokut skale)' : 'U-Oblik (Trokut skale)'}!`);
      };
    };

    if ($('sidebarAdviceHost')) {
      $('sidebarAdviceHost').innerHTML = buildAdviceHtml('sbAdv');
      wireAdviceButtons('sbAdv');
    }
    if ($('complianceBannerHost')) {
      $('complianceBannerHost').innerHTML = buildAdviceHtml('cpAdv');
      wireAdviceButtons('cpAdv');
    }

    // Per-Line Vanjska / Unutarnja Switcher List in Sidebar (for Custom CAD mode)
    const segHost = $('cadSegListHost');
    if (segHost) {
      if (m.shape === 'custom_cad' && currentModel.customCad && currentModel.customCad.legs) {
        segHost.innerHTML = currentModel.customCad.legs.map((lg, idx) => `
          <div class="cad-seg-row">
            <span class="cad-seg-lbl">L${idx + 1} <small>${Math.round(lg.drawnLen || lg.wallLen)} mm</small></span>
            <div class="cad-seg-pills">
              <button type="button" class="cad-seg-btn${lg.isOuterLine ? ' active' : ''}" data-cadseg-idx="${idx}" data-cadseg-role="outer">Vanjska</button>
              <button type="button" class="cad-seg-btn${!lg.isOuterLine ? ' active' : ''}" data-cadseg-idx="${idx}" data-cadseg-role="inner">Unutarnja</button>
            </div>
          </div>
        `).join('');
        segHost.querySelectorAll('[data-cadseg-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            handleEditDimension(`cadRole_${btn.dataset.cadsegIdx}`, btn.dataset.cadsegRole);
          });
        });
      } else {
        segHost.innerHTML = '';
      }
    }

    const fsBar = $('flightSwitchBar');
    if (currentModel.flights.length > 1) {
      fsBar.style.display = 'flex';
      fsBar.innerHTML = currentModel.flights.map((f, idx) =>
        `<button type="button" class="mini-btn${idx === detailFlightIdx ? ' active' : ''}" data-fldetail="${idx}">${f.labelHr || `Krak ${idx + 1}`}</button>`
      ).join('');
      fsBar.querySelectorAll('[data-fldetail]').forEach(b => b.addEventListener('click', () => {
        detailFlightIdx = Number(b.dataset.fldetail);
        renderStep1Panels();
      }));
    } else {
      fsBar.style.display = 'none';
    }
    $('stepDetailWrap').innerHTML = SVG.renderStepDetailSvg(currentModel, detailFlightIdx);

    const activeFl = currentModel.flights[detailFlightIdx] || currentModel.flights[0];
    const bl = activeFl.blondel;
    const pct = Math.max(2, Math.min(98, ((bl - 540) / (700 - 540)) * 100));
    $('comfortNeedle').style.left = `${pct}%`;
    const blLabel = bl >= 600 && bl <= 650 ? 'Po standardu (600–650 mm)' : (bl < 600 ? 'Ispod standarda (strme — zlatna sredina)' : 'Iznad standarda (plitke)');
    $('comfortText').textContent = `${bl} mm — ${blLabel}`;
    $('comfortText').className = `mono ${statusCls(m.blondelStatus)}`;

    // 4. Results Metric Cards
    const shapeLabel = m.shape === 'straight'
      ? 'Ravne'
      : (m.shape === 'l_shaped'
          ? (state.flipLR ? 'L-Oblik 90° (Lijevo ↰)' : 'L-Oblik 90° (Desno ↱)')
          : (m.shape === 'u_shaped'
              ? (state.flipLR ? 'U-Oblik 180° (Desno ↷)' : 'U-Oblik 180° (Lijevo ↶)')
              : `CAD Linije (${currentModel.customCad ? currentModel.customCad.legs.length : currentModel.flights.length} kraka)`));
    $('resultsGridHost').innerHTML = `
      <div class="res-cell"><span>Broj uspona / gazišta</span><strong>${m.rises} uspona / ${m.visibleTreads} gaz.</strong></div>
      <div class="res-cell"><span>Visina koraka (R)</span><strong class="${statusCls(m.riserStatus)}">${m.riserHeight} mm</strong></div>
      <div class="res-cell"><span>Dubina gazišta (G${m.treadNosing > 0 ? ' + prep.' : ''})</span><strong class="${statusCls(m.goingStatus)}">${m.treadDepth} mm${m.treadNosing > 0 ? ` (${m.treadPlateDepth})` : ''}</strong></div>
      <div class="res-cell"><span>Nagib skala (α)</span><strong class="${statusCls(m.angleStatus)}">${m.angleDeg}°</strong></div>
      <div class="res-cell"><span>Blondel / Sigurnost (R+G)</span><strong class="${statusCls(m.blondelStatus)}">${m.blondel} / ${m.safety} mm</strong></div>
      <div class="res-cell"><span>${m.structureType === 'central_tube' ? 'Središnja cijev / stupići' : 'Čista širina / L-obrazina'}</span><strong>${m.structureType === 'central_tube' ? `RHS ${m.tubeLabel}×${m.thickness} (isti profil)` : `${m.clearWidth} mm (${q.stringerSegmentsPerSide} seg.)`}</strong></div>
      <div class="res-cell"><span>Lim &amp; 3 kW laser plin</span><strong>${m.sheetMaterialLabel} • ${m.assistGas === 'N2' ? 'Dušik N₂' : 'Kisik O₂'}</strong></div>
      <div class="res-cell"><span>Savijanje 90° (R_un=${m.bendRadius} / R_v=${m.outerBendRadius}, K=${m.kFactor})</span><strong>BA ${m.bendAllowance90} / BD ${m.bendDeduction90}</strong></div>
      <div class="res-cell"><span>Tab &amp; Slot laser utor</span><strong>${(m.tabLength + 2 * m.tabClearance).toFixed(1)}×${(m.thickness + 2 * m.tabClearance).toFixed(1)} (±${m.tabClearance})</strong></div>
      <div class="res-cell"><span>Laser Nesting tabli</span><strong class="badge-ok">${n ? n.formatSummary : '-'} (${n ? n.utilizationPct : 0}%)</strong></div>
      <div class="res-cell"><span>Neto / Bruto masa</span><strong>${q.netWeightKg} / ${q.grossWeightKg} kg</strong></div>
      <div class="res-cell"><span>Prolazna visina (procjena)</span><strong class="${m.headroomMm >= 2000 ? 'badge-ok' : 'badge-warn'}">~${m.headroomMm} mm</strong></div>
      <div class="res-cell"><span>Informativna ponuda (${shapeLabel})</span><strong class="gold-text">${fmtEur(q.priceGross)}</strong></div>
    `;
  }

  function renderAssemblyDrawings() {
    const SVG = global.SMS.SVG;
    const opts = {
      showTreads: $('chkAsmTreads').checked,
      showDims: $('chkAsmDims').checked,
      showAngles: $('chkAsmAngles').checked,
      showMarks: $('chkAsmMarks').checked,
    };
    $('asmElevHost').innerHTML = SVG.renderElevationSvg(currentModel, opts);
    $('asmPlanHost').innerHTML = SVG.renderPlanSvg(currentModel, opts);

    const topPl = currentModel.parts.find(p => p.id === 'PL_GORNJA');
    const botPl = currentModel.parts.find(p => p.id === 'PL_DONJA');
    if (topPl) $('asmTopPlateHost').innerHTML = SVG.renderPlateDetailSvg(topPl, currentModel.metrics);
    if (botPl) $('asmBotPlateHost').innerHTML = SVG.renderPlateDetailSvg(botPl, currentModel.metrics);
  }

  function renderBomAndCost() {
    const m = currentModel.metrics;
    const q = currentModel.quote;
    const n = currentModel.nesting;

    $('bomSummaryCards').innerHTML = `
      <div class="res-cell"><span>Ukupno pozicija</span><strong>${q.totalPieces} kom</strong></div>
      <div class="res-cell"><span>Neto masa čelika</span><strong>${q.netWeightKg} kg</strong></div>
      <div class="res-cell"><span>Bruto masa tabli</span><strong>${q.grossWeightKg} kg</strong></div>
      <div class="res-cell"><span>Nesting tabli</span><strong class="badge-ok">${n ? n.formatSummary : '-'} (${n ? n.utilizationPct : 0}%)</strong></div>
      <div class="res-cell"><span>Rezanje / Proboji</span><strong>${q.totalCutLengthM} m / ${q.totalPierces} prob.</strong></div>
      <div class="res-cell"><span>Savijanja na abkantu</span><strong>${q.totalBends} sav. (R${m.bendRadius}, K=${m.kFactor})</strong></div>
    `;

    const hasVat = (Number(q.vatPct) || 0) > 0;
    const gasShort = q.assistGas === 'N2' ? '3 kW · Dušik N₂' : '3 kW · Kisik O₂';
    $('costBreakdownHost').innerHTML = `
      <div class="cost-row"><span>${q.sheetMaterialLabel} (${q.grossWeightKg} kg bruto)</span><strong class="mono">${fmtEur(q.materialCost)}</strong></div>
      <div class="cost-row"><span>Vanjsko lasersko rezanje (kooperant, ${gasShort} — ${q.totalCutLengthM} m, ${q.totalPierces} prob.)</span><strong class="mono">${fmtEur(q.laserSubcontractTotal)}</strong></div>
      <div class="cost-row"><span>CNC abkant savijanje (${q.totalBends} savijanja)</span><strong class="mono">${fmtEur(q.bendingCost)}</strong></div>
      <div class="cost-row"><span>Sklapanje Tab &amp; Slot, zavarivanje i brušenje</span><strong class="mono">${fmtEur(q.weldAssemblyEur)}</strong></div>
      <div class="cost-row"><span>Završna obrada (${currentModel.finishInfo.labelHr})</span><strong class="mono">${fmtEur(q.finishCost)}</strong></div>
      ${q.treadSurfaceCost > 0 ? `<div class="cost-row"><span>Dodatak površina gazišta</span><strong class="mono">${fmtEur(q.treadSurfaceCost)}</strong></div>` : ''}
      ${q.railingCost > 0 ? `<div class="cost-row"><span>Čelična ograda / rukohvat</span><strong class="mono">${fmtEur(q.railingCost)}</strong></div>` : ''}
      ${hasVat ? `
        <div class="cost-row"><span>Cijena bez PDV-a</span><strong class="mono">${fmtEur(q.priceNet)}</strong></div>
        <div class="cost-row"><span>PDV (${q.vatPct}%)</span><strong class="mono">${fmtEur(q.vatAmount)}</strong></div>
        <div class="cost-row total"><span>UKUPNO S PDV-om</span><span class="mono">${fmtEur(q.priceGross)}</span></div>
      ` : `
        <div class="cost-row total"><span>UKUPNA CIJENA PONUDE</span><span class="mono">${fmtEur(q.priceGross)}</span></div>
        <div class="cost-row" style="font-size:11.5px; opacity:0.85; border-bottom:none; padding-top:4px;"><span>PDV nije obračunat (nismo u sustavu PDV-a)</span><span class="mono">PDV 0%</span></div>
      `}
    `;

    const tbody = $('bomTableBody');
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
        <td class="num"><button class="mini-btn" data-dxf-part="${idx}">DXF</button></td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-dxf-part]').forEach(btn => {
      btn.onclick = () => {
        const p = currentModel.parts[Number(btn.dataset.dxfPart)];
        if (!p) return;
        global.SMS.DXF.triggerDownload(global.SMS.DXF.generatePartDxf(p, currentModel), `${p.id}_${m.thickness}mm_CypCut.dxf`);
        showToast(`Preuzet DXF: ${p.id}_${m.thickness}mm_CypCut.dxf`);
      };
    });
  }

  function renderSheetTabs() {
    const wrap = $('sheetTabsBar');
    if (!wrap || !currentModel || !currentModel.nesting) return;
    wrap.innerHTML = '';
    (currentModel.nesting.sheets || []).forEach((sh, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-tab' + (view2d && view2d.activeSheetIndex === i ? ' active' : '');
      btn.innerHTML = `Lim #${sh.index} <span class="sub-tag">${sh.utilizationPct}%</span>`;
      btn.onclick = () => { view2d.setSheetIndex(i); renderSheetTabs(); };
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
      btn.onclick = () => { view2d.setPartIndex(i); renderPartTabs(); };
      wrap.appendChild(btn);
    });
  }

  function handleHoverPart(part, clientPos) {
    const tip = $('partTooltip');
    if (!tip) return;
    if (!part || !clientPos) {
      tip.style.display = 'none';
      return;
    }
    const m = currentModel && currentModel.metrics;
    const bendsTxt = part.bends > 0
      ? `${part.bends}× 90° (R${m ? m.bendRadius : 4})`
      : 'Ravno (0 sav.)';
    $('ttCode').textContent = part.instanceTag ? `${part.id} · ${part.instanceTag}` : part.id;
    $('ttName').textContent = part.nameHr || part.id;
    $('ttDims').textContent = (part.flatW && part.flatH) ? `${part.flatW} × ${part.flatH} mm` : '—';
    $('ttBend').textContent = `${part.thickness || (m ? m.thickness : 4)} mm · ${bendsTxt}`;
    $('ttWeight').textContent = typeof part.massKgEach === 'number' ? `${part.massKgEach.toFixed(1)} kg` : '—';
    $('ttQty').textContent = `${part.qty || 1} kom`;

    tip.style.display = 'block';
    const pad = 16;
    const rect = tip.getBoundingClientRect();
    let left = clientPos.x + pad;
    let top = clientPos.y + pad;
    if (left + rect.width > window.innerWidth - 10) left = clientPos.x - rect.width - pad;
    if (top + rect.height > window.innerHeight - 10) top = clientPos.y - rect.height - pad;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function handleSelectTurnDir(wantDir) {
    if (state.shape === 'l_shaped') state.flipLR = (wantDir === 'left');
    else if (state.shape === 'u_shaped') state.flipLR = (wantDir === 'right');
    else if (state.shape === 'custom_cad') {
      const side = (wantDir === 'left' ? 'left' : 'right');
      state.cadWallSide = side;
      const nSeg = Math.max(0, (state.cadWallPts || []).length - 1);
      state.cadSegSides = new Array(nSeg).fill(side);
    } else return;
    syncInputsFromState();
    recalculate(false);
  }

  function handleEditDimension(key, val) {
    if (typeof key === 'string' && key.startsWith('cadRole_')) {
      const segIdx = Number(key.slice(8));
      const cad = currentModel && currentModel.customCad;
      const nSeg = Math.max(0, (state.cadWallPts || []).length - 1);
      if (Number.isInteger(segIdx) && segIdx >= 0 && segIdx < nSeg && cad && cad.legs && cad.legs[segIdx]) {
        const lg = cad.legs[segIdx];
        const oSide = lg.outerSide || 'left';
        const wantSide = (val === 'outer') ? oSide : (oSide === 'left' ? 'right' : 'left');
        const nextSides = new Array(nSeg);
        for (let i = 0; i < nSeg; i++) {
          nextSides[i] = (Array.isArray(state.cadSegSides) && (state.cadSegSides[i] === 'left' || state.cadSegSides[i] === 'right'))
            ? state.cadSegSides[i]
            : ((cad.legs[i] && cad.legs[i].segSide) || state.cadWallSide);
        }
        nextSides[segIdx] = wantSide;
        state.cadSegSides = nextSides;
        if (nSeg === 1) state.cadWallSide = wantSide;
        syncInputsFromState();
        recalculate(false);
      }
      return;
    }
    const v = Math.round(Number(val));
    if (!Number.isFinite(v)) return;
    if (typeof key === 'string' && key.startsWith('cadSeg_')) {
      const segIdx = Number(key.slice(7));
      const pts = Array.isArray(state.cadWallPts) ? state.cadWallPts.map(p => [p[0], p[1]]) : [];
      if (Number.isInteger(segIdx) && segIdx >= 0 && segIdx < pts.length - 1) {
        const a = pts[segIdx], b = pts[segIdx + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const oldLen = Math.hypot(dx, dz);
        if (oldLen > 1) {
          const newLen = Math.max(300, Math.min(12000, v));
          const delta = newLen - oldLen;
          const ox = (dx / oldLen) * delta;
          const oz = (dz / oldLen) * delta;
          for (let j = segIdx + 1; j < pts.length; j++) {
            pts[j] = [Math.round(pts[j][0] + ox), Math.round(pts[j][1] + oz)];
          }
          state.cadWallPts = pts;
          syncInputsFromState();
          recalculate(false);
        }
      }
      return;
    }
    state[key] = v;
    syncInputsFromState();
    recalculate(false);
  }

  function handleCadPtsChange(pts, finished) {
    if (!Array.isArray(pts) || pts.length < 2) return;
    const prevLen = Array.isArray(state.cadWallPts) ? state.cadWallPts.length : 0;
    state.cadWallPts = pts.map(p => [Math.round(p[0]), Math.round(p[1])]);
    const nSeg = state.cadWallPts.length - 1;
    if (!Array.isArray(state.cadSegSides)) state.cadSegSides = [];
    if (pts.length !== prevLen) {
      // Preserve existing per-segment sides, fill any newly drawn segment with current default side
      const nextSides = [];
      for (let i = 0; i < nSeg; i++) {
        nextSides.push((state.cadSegSides[i] === 'left' || state.cadSegSides[i] === 'right') ? state.cadSegSides[i] : state.cadWallSide);
      }
      state.cadSegSides = nextSides;
    }
    if (state.shape !== 'custom_cad') state.shape = 'custom_cad';
    syncInputsFromState();
    recalculate(!!finished);
    if (finished) showToast(`CAD skale generirane (${pts.length - 1} kraka)!`);
  }

  function handleCadDrawModeChange(active) {
    if ($('btnCadDraw')) $('btnCadDraw').classList.toggle('active', !!active);
    if ($('btnCadFinish')) $('btnCadFinish').style.display = active ? 'inline-flex' : 'none';
  }

  /* ==================== STAGE SUBTAB NAVIGATION ==================== */
  function setSubTab(tab) {
    activeSubTab = tab;
    handleHoverPart(null, null);
    document.querySelectorAll('.subnav-tab').forEach(b => b.classList.toggle('active', b.dataset.subtab === tab));
    $('subPane3d').style.display = tab === '3d' ? 'block' : 'none';
    if ($('subPaneCalc')) $('subPaneCalc').style.display = tab === 'calc' ? 'block' : 'none';
    $('subPaneAssembly').style.display = tab === 'assembly' ? 'block' : 'none';
    $('subPane2d').style.display = (tab === 'nesting' || tab === 'parts') ? 'flex' : 'none';
    $('subPaneBom').style.display = tab === 'bom' ? 'block' : 'none';

    if (tab === '3d') {
      if (!view3d) {
        view3d = new global.SMS.View3D($('viewport3d'), {
          onHoverPart: handleHoverPart,
          onSelectTurnDir: handleSelectTurnDir,
          onEditDimension: handleEditDimension,
          onCadPtsChange: handleCadPtsChange,
          onCadDrawModeChange: handleCadDrawModeChange,
        });
        view3d.setTheme(theme);
      }
      view3d.resize();
      if (currentModel) view3d.updateModel(currentModel, false);
    } else if (tab === 'nesting') {
      $('sheetTabsRow').style.display = 'flex';
      $('partTabsRow').style.display = 'none';
      view2d.setMode('nesting');
    } else if (tab === 'parts') {
      $('sheetTabsRow').style.display = 'none';
      $('partTabsRow').style.display = 'flex';
      view2d.setMode('part');
    }
  }

  /* ==================== INPUT BINDINGS ==================== */
  function getActiveTurnDir() {
    if (state.shape === 'l_shaped') return state.flipLR ? 'left' : 'right';
    if (state.shape === 'u_shaped') return state.flipLR ? 'right' : 'left';
    return 'right';
  }

  function syncInputsFromState() {
    document.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('active', b.dataset.shape === state.shape));
    document.querySelectorAll('[data-turnstyle]').forEach(b => b.classList.toggle('active', b.dataset.turnstyle === state.turnStyle));
    $('straightDimsBox').style.display = state.shape === 'straight' ? 'flex' : 'none';
    $('luDimsBox').style.display = state.shape === 'straight' ? 'none' : 'flex';
    if ($('btnSuggestLU')) $('btnSuggestLU').style.display = (state.shape === 'l_shaped' || state.shape === 'u_shaped') ? 'inline-flex' : 'none';

    const isCad = state.shape === 'custom_cad';
    if ($('cadSidebarBox')) $('cadSidebarBox').style.display = isCad ? 'flex' : 'none';
    if ($('cadToolbar')) $('cadToolbar').style.display = isCad ? 'flex' : 'none';
    document.querySelectorAll('[data-cadside]').forEach(b => b.classList.toggle('active', b.dataset.cadside === state.cadWallSide));
    if (!isCad && view3d && view3d.cadDrawMode) {
      view3d.setCadDrawMode(false, false);
    }

    // Turn Direction (Left / Right) selector right in Section 1 for L-Oblik & U-Oblik
    if ($('turnDirBox')) {
      const isLU = state.shape === 'l_shaped' || state.shape === 'u_shaped';
      $('turnDirBox').style.display = isLU ? 'flex' : 'none';
      if (isLU) {
        const curDir = getActiveTurnDir();
        document.querySelectorAll('[data-turndir]').forEach(b => b.classList.toggle('active', b.dataset.turndir === curDir));
        if (state.shape === 'l_shaped') {
          if ($('lblTurnLeft')) $('lblTurnLeft').textContent = 'Lijevo (90°)';
          if ($('lblTurnRight')) $('lblTurnRight').textContent = 'Desno (90°)';
          if ($('svgTurnLeft')) $('svgTurnLeft').innerHTML = '<path d="M21 20V7H6"/><polyline points="10 3 6 7 10 11"/>';
          if ($('svgTurnRight')) $('svgTurnRight').innerHTML = '<path d="M7 20V7h15"/><polyline points="18 3 22 7 18 11"/>';
        } else {
          if ($('lblTurnLeft')) $('lblTurnLeft').textContent = 'Lijevo (180°)';
          if ($('lblTurnRight')) $('lblTurnRight').textContent = 'Desno (180°)';
          if ($('svgTurnLeft')) $('svgTurnLeft').innerHTML = '<path d="M21 20V7a4 4 0 0 0-4-4h-6a4 4 0 0 0-4 4v12"/><polyline points="3 15 7 19 11 15"/>';
          if ($('svgTurnRight')) $('svgTurnRight').innerHTML = '<path d="M7 20V7a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v12"/><polyline points="17 15 21 19 25 15"/>';
        }
      }
    }

    const isCT = state.structureType === 'central_tube';
    document.querySelectorAll('[data-struct]').forEach(b => b.classList.toggle('active', b.dataset.struct === state.structureType));
    document.querySelectorAll('[data-tube]').forEach(b => b.classList.toggle('active', b.dataset.tube === state.tubeProfile));
    if ($('sideLOptsBox')) $('sideLOptsBox').style.display = isCT ? 'none' : 'flex';
    if ($('centralTubeOptsBox')) $('centralTubeOptsBox').style.display = isCT ? 'flex' : 'none';
    if ($('inpSpineClear')) $('inpSpineClear').value = state.spineClearanceMm;
    if ($('rngSpineClear')) $('rngSpineClear').value = state.spineClearanceMm;

    document.querySelectorAll('[data-thickness]').forEach(b => b.classList.toggle('active', Number(b.dataset.thickness) === state.thickness));
    document.querySelectorAll('[data-sheetmat]').forEach(b => b.classList.toggle('active', b.dataset.sheetmat === state.sheetMaterial));
    if ($('chkCutNoseL')) $('chkCutNoseL').checked = !!state.removeBottomNoseLeft;
    if ($('chkCutNoseR')) $('chkCutNoseR').checked = !!state.removeBottomNoseRight;
    document.querySelectorAll('[data-strh]').forEach(b => b.classList.toggle('active', Number(b.dataset.strh) === state.stringerHeight));
    document.querySelectorAll('[data-strf]').forEach(b => b.classList.toggle('active', Number(b.dataset.strf) === state.stringerFlange));

    $('selStandard').value = state.standard;
    $('inpHeight').value = state.totalHeight;
    $('rngHeight').value = state.totalHeight;
    $('inpRun').value = state.totalRun;
    $('rngRun').value = state.totalRun;
    $('inpWidth').value = state.totalWidth;
    $('rngWidth').value = state.totalWidth;
    $('inpTopSlab').value = state.topSlabThickness;
    $('inpNosing').value = state.treadNosing;
    $('inpPlanA').value = state.planLengthA;
    $('inpPlanB').value = state.planDepthB;
    $('inpLowTreads').value = state.lowerFlightTreads;
    $('inpUpTreads').value = state.upperFlightTreads;

    $('chkUpperFloor').checked = state.useUpperFloorAsTopStep;
    $('chkFlipLR').checked = state.flipLR;
    $('chkSplit').checked = state.enableSplit;
    $('selFinish').value = state.finish;
    document.querySelectorAll('.ral-swatch').forEach(b => b.classList.toggle('active', b.dataset.finish === state.finish));
    $('selTreadSurface').value = state.treadSurface;
    $('selRailing').value = state.railing;

    $('inpKFactor').value = state.kFactor;
    $('chkAutoRadius').checked = state.autoBendRadius;
    $('inpBendRadius').disabled = state.autoBendRadius;
    $('inpBendRadius').value = state.bendRadius;
    $('inpTabClearance').value = state.tabClearance;
    $('inpReliefRatio').value = state.reliefRatio;
    $('inpStepLip').value = state.stepFrontLip;
    if ($('inpStrThroat')) $('inpStrThroat').value = state.stringerThroat;
    if ($('rngStrThroat')) $('rngStrThroat').value = state.stringerThroat;
    $('inpStepReturn').value = state.stepReturnLip;
    $('inpMaxSeg').value = state.maxSegmentLen;
    $('inpPartSpacing').value = state.partSpacing;
    $('selSheetFormat').value = state.sheetFormat;
    $('selSheetFormat2').value = state.sheetFormat;
    $('selDxfMode').value = state.dxfLayerMode;
  }

  function bindNumRange(numId, rngId, key) {
    const nEl = $(numId), rEl = rngId ? $(rngId) : null;
    const apply = (val) => {
      const v = Number(val);
      if (Number.isFinite(v)) {
        state[key] = v;
        if (nEl && Number(nEl.value) !== v) nEl.value = v;
        if (rEl && Number(rEl.value) !== v) rEl.value = v;
        recalculate(false);
      }
    };
    if (nEl) nEl.addEventListener('input', () => apply(nEl.value));
    if (rEl) rEl.addEventListener('input', () => apply(rEl.value));
  }

  function downloadZip() {
    const pkg = global.SMS.DXF.buildProductionZipBlob(currentModel);
    global.SMS.DXF.triggerDownload(pkg.blob, pkg.filename, 'application/zip');
    showToast(`Preuzet kompletan DXF Nesting ZIP (${pkg.fileCount} datoteka)`);
  }

  function openQuoteModal() {
    const m = currentModel.metrics, q = currentModel.quote;
    const shapeHr = m.shape === 'straight'
      ? 'Ravne'
      : (m.shape === 'l_shaped'
          ? 'L-Oblik 90°'
          : (m.shape === 'u_shaped'
              ? 'U-Oblik 180°'
              : `CAD Linije (${currentModel.customCad ? currentModel.customCad.legs.length : currentModel.flights.length} kraka)`));
    const dimHr = m.shape === 'straight'
      ? `X=${m.totalRun}`
      : (m.shape === 'custom_cad'
          ? `${currentModel.customCad ? currentModel.customCad.legs.map((l, i) => `L${i + 1}=${Math.round(l.wallLen)}`).join(' · ') : ''}`
          : `A=${m.planLengthA}×B=${m.planDepthB}`);
    $('quoteSummaryBox').innerHTML = `
      <div><strong>Oblik &amp; Dimenzije:</strong> ${shapeHr} • ${m.structureType === 'central_tube' ? `Središnja cijev ${m.tubeLabel}×${m.thickness}` : 'Bočne L-obrazine'} • Y=${m.totalHeight} × ${dimHr} × W=${m.totalWidth} mm (${m.angleDeg}°)</div>
      <div><strong>Lim &amp; Savijanje:</strong> ${m.sheetMaterialLabel} (3 kW ${m.assistGas}), t=${m.thickness} mm, R=${m.bendRadius} mm, K=${m.kFactor}, ${m.visibleTreads} gazišta</div>
      <div><strong>Nesting &amp; Masa:</strong> ${currentModel.nesting.formatSummary} (${currentModel.nesting.utilizationPct}%), ${q.netWeightKg} kg neto</div>
      <div class="quote-total-line"><strong>Ukupna cijena ponude:</strong> <span>${fmtEur(q.priceGross)}</span> <small>(PDV nije obračunat — nismo u sustavu PDV-a)</small></div>
    `;
    $('quoteModal').classList.add('open');
  }

  async function submitQuote(e) {
    e.preventDefault();
    const btn = $('btnSendQuoteSubmit');
    const name = $('qName').value.trim(), email = $('qEmail').value.trim();
    if (!name || !email) return showToast('Molimo unesite ime i email adresu.', true);

    btn.disabled = true; btn.textContent = 'Šaljem ponudu + DXF ZIP...';
    try {
      const m = currentModel.metrics, q = currentModel.quote, n = currentModel.nesting;
      const pkg = global.SMS.DXF.buildProductionZipBlob(currentModel);
      const quoteId = 'SMS-' + Date.now().toString(36).toUpperCase().slice(-6);
      const fd = new FormData();
      fd.append('_subject', `Upit za Limene Skale [${quoteId}] — ${name} — ${m.shape.toUpperCase()} Y=${m.totalHeight} (${q.priceGross} €)`);
      fd.append('_template', 'table'); fd.append('_captcha', 'false'); fd.append('_replyto', email);
      fd.append('Broj_Ponude', quoteId); fd.append('Klijent', name); fd.append('Email_Klijenta', email);
      fd.append('Telefon', $('qPhone').value.trim() || '—'); fd.append('Napomena', $('qNotes').value.trim() || '—');
      const dirTxt = m.shape === 'l_shaped'
        ? (state.flipLR ? ' [LIJEVO 90°]' : ' [DESNO 90°]')
        : (m.shape === 'u_shaped'
            ? (state.flipLR ? ' [DESNO 180°]' : ' [LIJEVO 180°]')
            : (m.shape === 'custom_cad' && currentModel.customCad ? ` [CAD ${currentModel.customCad.legs.length} kr., ${state.cadWallSide}]` : ''));
      fd.append('Oblik_i_Dimenzije', `${m.shape}${dirTxt} | ${m.structureType === 'central_tube' ? `Cijev ${m.tubeLabel}x${m.thickness}` : 'Bocne L-obrazine'} | Y=${m.totalHeight} | X/A=${m.totalRun} | W=${m.totalWidth} mm`);
      fd.append('Lim_Savijanje', `${m.sheetMaterialLabel} | 3 kW ${m.assistGas} | t=${m.thickness}mm, R=${m.bendRadius}mm, K=${m.kFactor}, BA=${m.bendAllowance90}, BD=${m.bendDeduction90}`);
      fd.append('Nesting_CypCut', `${n.formatSummary} (${n.utilizationPct}%) | Masa ${q.netWeightKg} kg neto`);
      fd.append('UKUPNA_CIJENA_PONUDE_EUR', `${q.priceGross} € (nije u sustavu PDV-a)`);
      fd.append('recipient', 'dalmafence@gmail.com');
      fd.append('attachment', pkg.blob, pkg.filename);

      const endpoint = /(^|\.)dalmafence\.com$/i.test(window.location.hostname || '')
        ? '/api/send-quote' : 'https://dalmafence.com/api/send-quote';
      const resp = await fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      $('quoteModal').classList.remove('open');
      $('quoteForm').reset();
      showToast(`Upit [${quoteId}] i DXF nesting paket su poslani na dalmafence@gmail.com!`);
    } catch (_) {
      downloadZip();
      showToast('Preuzet je lokalni DXF ZIP paket — pošaljite ga na dalmafence@gmail.com.', true);
    } finally {
      btn.disabled = false; btn.textContent = 'Pošalji upit + DXF Nesting paket';
    }
  }

  function bindAll() {
    // Stage subtabs (3D, 2D Calc, Assembly, Parts, Nesting, BOM)
    document.querySelectorAll('.subnav-tab').forEach(b => b.addEventListener('click', () => setSubTab(b.dataset.subtab)));

    // Shape cards
    document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => {
      state.shape = b.dataset.shape;
      if (state.shape === 'l_shaped') { state.planLengthA = 3400; state.planDepthB = 2200; state.flightDistMode = 'auto'; }
      if (state.shape === 'u_shaped') { state.planLengthA = 3200; state.planDepthB = 2160; state.flightDistMode = 'auto'; }
      if (state.shape === 'l_shaped' || state.shape === 'u_shaped') {
        const sug = global.SMS.Math.suggestIdealDistribution(state);
        state.lowerFlightTreads = sug.lowerFlightTreads;
        state.upperFlightTreads = sug.upperFlightTreads;
      }
      detailFlightIdx = 0;
      syncInputsFromState();
      recalculate(true);
    }));

    // Hybrid CAD Presets & Floating 3D CAD Toolbar
    document.querySelectorAll('[data-cadpreset]').forEach(b => b.addEventListener('click', () => {
      const preset = global.SMS.Math.CAD_PRESETS && global.SMS.Math.CAD_PRESETS[b.dataset.cadpreset];
      if (!preset) return;
      state.shape = 'custom_cad';
      state.cadWallSide = preset.wallSide || 'right';
      state.cadSegSides = [];
      state.cadWallPts = preset.pts.map(p => [p[0], p[1]]);
      if (view3d && view3d.cadDrawMode) view3d.setCadDrawMode(false, false);
      detailFlightIdx = 0;
      syncInputsFromState();
      recalculate(true);
      showToast(`Učitan CAD predložak: ${preset.labelHr}`);
    }));

    document.querySelectorAll('[data-cadside]').forEach(b => b.addEventListener('click', () => {
      const side = b.dataset.cadside === 'left' ? 'left' : 'right';
      state.cadWallSide = side;
      const nSeg = Math.max(0, (state.cadWallPts || []).length - 1);
      state.cadSegSides = new Array(nSeg).fill(side);
      syncInputsFromState();
      recalculate(false);
    }));

    const reverseCadDirection = () => {
      if (!Array.isArray(state.cadWallPts) || state.cadWallPts.length < 2) return;
      const nSeg = state.cadWallPts.length - 1;
      const curSides = [];
      for (let i = 0; i < nSeg; i++) {
        curSides.push((Array.isArray(state.cadSegSides) && (state.cadSegSides[i] === 'left' || state.cadSegSides[i] === 'right'))
          ? state.cadSegSides[i] : state.cadWallSide);
      }
      state.cadWallPts = state.cadWallPts.slice().reverse().map(p => [p[0], p[1]]);
      state.cadWallSide = state.cadWallSide === 'left' ? 'right' : 'left';
      state.cadSegSides = curSides.reverse().map(s => (s === 'left' ? 'right' : 'left'));
      if (view3d && view3d.cadDrawMode) view3d.setCadDrawMode(false, false);
      syncInputsFromState();
      recalculate(false);
      showToast('Smjer penjanja obrnut (Dno ↔ Kat na istoj strani zida)!');
    };
    if ($('btnCadReverse')) $('btnCadReverse').addEventListener('click', reverseCadDirection);
    if ($('btnCadReverse2')) $('btnCadReverse2').addEventListener('click', reverseCadDirection);

    if ($('btnCadDraw')) $('btnCadDraw').addEventListener('click', () => {
      if (!view3d) return;
      const next = !view3d.cadDrawMode;
      view3d.setCadDrawMode(next, false);
      if (next) showToast('CAD crtanje: klikni početak nove linije na podu (ili klikni zelenu/žutu točku za nastavak)!');
    });
    if ($('btnCadTopView')) $('btnCadTopView').addEventListener('click', () => {
      if (view3d) view3d.setCameraPreset('top');
    });
    document.querySelectorAll('[data-cadsnap]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('[data-cadsnap]').forEach(x => x.classList.toggle('active', x === b));
      if (view3d) view3d.setCadSnapMode(b.dataset.cadsnap);
    }));
    if ($('btnCadAddLen')) $('btnCadAddLen').addEventListener('click', () => {
      const len = Math.round(Number($('inpCadSegLen') ? $('inpCadSegLen').value : 2000));
      if (view3d && Number.isFinite(len) && len >= 300) view3d.addCadPointAtDistance(len);
    });
    if ($('btnCadUndo')) $('btnCadUndo').addEventListener('click', () => {
      if (view3d) view3d.undoCadPoint();
    });
    if ($('btnCadClear')) $('btnCadClear').addEventListener('click', () => {
      if (!view3d) return;
      view3d.setCameraPreset('top');
      view3d.setCadDrawMode(true, true);
      showToast('Nova CAD skica — klikni prvu točku zida na podu (90° Ortho uključen).');
    });
    if ($('btnCadFinish')) $('btnCadFinish').addEventListener('click', () => {
      if (!view3d) return;
      view3d.finishCadDraw();
      view3d.setCameraPreset('iso');
    });

    document.querySelectorAll('[data-turndir]').forEach(b => b.addEventListener('click', () => {
      const wantDir = b.dataset.turndir;
      if (state.shape === 'l_shaped') state.flipLR = (wantDir === 'left');
      else if (state.shape === 'u_shaped') state.flipLR = (wantDir === 'right');
      syncInputsFromState();
      recalculate(false);
    }));

    document.querySelectorAll('[data-turnstyle]').forEach(b => b.addEventListener('click', () => {
      state.turnStyle = b.dataset.turnstyle === 'platform' ? 'platform' : 'winders';
      state.flightDistMode = 'auto';
      if (state.shape === 'l_shaped' || state.shape === 'u_shaped') {
        const sug = global.SMS.Math.suggestIdealDistribution(state);
        state.lowerFlightTreads = sug.lowerFlightTreads;
        state.upperFlightTreads = sug.upperFlightTreads;
      }
      syncInputsFromState();
      recalculate(false);
    }));

    // Structure type (Side L-Stringers vs. Central Mono-Stringer Tube) & Tube Profile
    document.querySelectorAll('[data-struct]').forEach(b => b.addEventListener('click', () => {
      state.structureType = b.dataset.struct === 'central_tube' ? 'central_tube' : 'side_l';
      syncInputsFromState();
      recalculate(false);
    }));
    document.querySelectorAll('[data-tube]').forEach(b => b.addEventListener('click', () => {
      state.tubeProfile = b.dataset.tube;
      syncInputsFromState();
      recalculate(false);
    }));
    bindNumRange('inpSpineClear', 'rngSpineClear', 'spineClearanceMm');

    // Thickness, sheet material (4mm galvanized -> N2), stringer height, flange pills
    document.querySelectorAll('[data-thickness]').forEach(b => b.addEventListener('click', () => {
      const nextT = Number(b.dataset.thickness);
      state.thickness = nextT;
      if (nextT !== 4 && state.sheetMaterial === 'galvanized_sheet') {
        state.sheetMaterial = 'black_steel';
        showToast('Pocinčani lim je dostupan za 4 mm — prebačeno na crni čelik S235 (3 kW kisik O₂).');
      }
      syncInputsFromState(); recalculate(false);
    }));
    document.querySelectorAll('[data-sheetmat]').forEach(b => b.addEventListener('click', () => {
      const mat = b.dataset.sheetmat;
      state.sheetMaterial = mat;
      if (mat === 'galvanized_sheet') {
        if (state.thickness !== 4) {
          state.thickness = 4;
          showToast('Pocinčani lim 4 mm — prebačeno na 4 mm i rezanje dušikom (3 kW N₂).');
        }
        if (state.finish === 'galvanized') state.finish = 'raw';
      }
      syncInputsFromState(); recalculate(false);
    }));
    document.querySelectorAll('[data-strh]').forEach(b => b.addEventListener('click', () => {
      state.stringerHeight = Number(b.dataset.strh);
      syncInputsFromState(); recalculate(false);
    }));
    document.querySelectorAll('[data-strf]').forEach(b => b.addEventListener('click', () => {
      state.stringerFlange = Number(b.dataset.strf);
      syncInputsFromState(); recalculate(false);
    }));
    if ($('chkCutNoseL')) $('chkCutNoseL').addEventListener('change', (e) => {
      state.removeBottomNoseLeft = e.target.checked;
      recalculate(false);
    });
    if ($('chkCutNoseR')) $('chkCutNoseR').addEventListener('change', (e) => {
      state.removeBottomNoseRight = e.target.checked;
      recalculate(false);
    });

    $('selStandard').addEventListener('change', (e) => {
      state.standard = e.target.value;
      state.stepCountMode = 'auto';
      state.flightDistMode = 'auto';
      syncInputsFromState();
      recalculate(false);
    });

    // Dimensions (changing Y, X, A, or B keeps auto-optimization active if enabled!)
    bindNumRange('inpHeight', 'rngHeight', 'totalHeight');
    bindNumRange('inpRun', 'rngRun', 'totalRun');
    bindNumRange('inpWidth', 'rngWidth', 'totalWidth');
    bindNumRange('inpTopSlab', null, 'topSlabThickness');
    bindNumRange('inpNosing', null, 'treadNosing');
    bindNumRange('inpPlanA', null, 'planLengthA');
    bindNumRange('inpPlanB', null, 'planDepthB');

    $('inpLowTreads').addEventListener('input', (e) => {
      state.flightDistMode = 'manual';
      state.lowerFlightTreads = Math.round(Number(e.target.value)) || 6;
      recalculate(false);
    });
    $('inpUpTreads').addEventListener('input', (e) => {
      state.flightDistMode = 'manual';
      state.upperFlightTreads = Math.round(Number(e.target.value)) || 9;
      recalculate(false);
    });

    $('inpManualRises').addEventListener('input', (e) => {
      state.stepCountMode = 'manual';
      state.manualRises = Math.round(Number(e.target.value)) || 17;
      recalculate(false);
    });

    $('btnSuggestSteps').addEventListener('click', () => {
      state.stepCountMode = 'auto';
      recalculate(false);
      const m = currentModel.metrics;
      showToast(`Optimalno (${m.complianceMode === 'compromise' ? 'Zlatna sredina' : 'DIN 18065'}): ${m.rises} uspona • R=${m.riserHeight} mm • G=${m.treadDepth} mm • 2R+G=${m.blondel} mm`);
    });

    $('btnAutoBlondel').addEventListener('click', () => {
      state.stepCountMode = 'auto';
      state.totalRun = global.SMS.Math.computeIdealRunForHeight(state.totalHeight, state.useUpperFloorAsTopStep, state);
      syncInputsFromState(); recalculate(false);
      showToast(`Idealan X po standardu (${state.standard.toUpperCase()}): X = ${state.totalRun} mm`);
    });

    $('btnSuggestLU').addEventListener('click', () => {
      state.flightDistMode = 'auto';
      recalculate(false);
      syncInputsFromState();
      showToast(`Idealna raspodjela: ${state.lowerFlightTreads} donji + podest + ${state.upperFlightTreads} gornji`);
    });

    $('btnResetSw').addEventListener('click', () => {
      Object.assign(state, global.SMS.Math.DEFAULT_CONFIG);
      detailFlightIdx = 0;
      syncInputsFromState(); recalculate(true);
      showToast('Vraćeno na SolidWorks Master (Ravne 2918×4542×1000, t=4 mm)');
    });

    // Options & Finish
    $('chkUpperFloor').addEventListener('change', (e) => { state.useUpperFloorAsTopStep = e.target.checked; recalculate(false); });
    $('chkFlipLR').addEventListener('change', (e) => { state.flipLR = e.target.checked; syncInputsFromState(); recalculate(false); });
    $('chkSplit').addEventListener('change', (e) => { state.enableSplit = e.target.checked; recalculate(false); });
    $('selFinish').addEventListener('change', (e) => { state.finish = e.target.value; syncInputsFromState(); recalculate(false); });
    document.querySelectorAll('.ral-swatch').forEach(b => b.addEventListener('click', () => {
      state.finish = b.dataset.finish;
      syncInputsFromState();
      recalculate(false);
    }));
    $('selTreadSurface').addEventListener('change', (e) => { state.treadSurface = e.target.value; recalculate(false); });
    $('selRailing').addEventListener('change', (e) => { state.railing = e.target.value; recalculate(false); });

    // Advanced
    bindNumRange('inpKFactor', null, 'kFactor');
    $('chkAutoRadius').addEventListener('change', (e) => {
      state.autoBendRadius = e.target.checked;
      $('inpBendRadius').disabled = state.autoBendRadius;
      recalculate(false);
    });
    $('inpBendRadius').addEventListener('input', (e) => {
      state.autoBendRadius = false; $('chkAutoRadius').checked = false;
      state.bendRadius = Number(e.target.value) || 6; recalculate(false);
    });
    bindNumRange('inpTabClearance', null, 'tabClearance');
    bindNumRange('inpReliefRatio', null, 'reliefRatio');
    bindNumRange('inpStepLip', null, 'stepFrontLip');
    bindNumRange('inpStrThroat', 'rngStrThroat', 'stringerThroat');
    bindNumRange('inpStepReturn', null, 'stepReturnLip');
    bindNumRange('inpMaxSeg', null, 'maxSegmentLen');
    bindNumRange('inpPartSpacing', null, 'partSpacing');

    const syncSheetFmt = (val) => {
      state.sheetFormat = val;
      $('selSheetFormat').value = val;
      $('selSheetFormat2').value = val;
      if (view2d) view2d.activeSheetIndex = 0;
      recalculate(false);
    };
    $('selSheetFormat').addEventListener('change', (e) => syncSheetFmt(e.target.value));
    $('selSheetFormat2').addEventListener('change', (e) => syncSheetFmt(e.target.value));
    $('selDxfMode').addEventListener('change', (e) => { state.dxfLayerMode = e.target.value; recalculate(false); });

    // Overview & Assembly SVG toggles
    ['chkOvDims', 'chkOvMarks', 'chkOvAngles'].forEach(id => $(id).addEventListener('change', renderStep1Panels));
    ['chkAsmTreads', 'chkAsmDims', 'chkAsmAngles', 'chkAsmMarks'].forEach(id => $(id).addEventListener('change', renderAssemblyDrawings));
    document.querySelectorAll('[data-fldetail]').forEach(b => b.addEventListener('click', () => {
      detailFlightIdx = Number(b.dataset.fldetail);
      renderStep1Panels();
    }));

    // 3D Toolbar
    document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => { if (view3d) view3d.setCameraPreset(b.dataset.cam); }));
    $('rngExplode').addEventListener('input', (e) => {
      $('explodePct').textContent = `${e.target.value}%`;
      if (view3d) view3d.setExplode(Number(e.target.value) / 100);
    });
    $('btnToggleTreads').addEventListener('click', (e) => { e.currentTarget.classList.toggle('active'); if (view3d) view3d.setShowTreads(e.currentTarget.classList.contains('active')); });
    $('btnToggleDims').addEventListener('click', (e) => { e.currentTarget.classList.toggle('active'); if (view3d) view3d.setShowDimensions(e.currentTarget.classList.contains('active')); });
    $('btnToggleSlabs').addEventListener('click', (e) => { e.currentTarget.classList.toggle('active'); if (view3d) view3d.setShowSlabs(e.currentTarget.classList.contains('active')); });
    $('btnWireframe').addEventListener('click', (e) => { e.currentTarget.classList.toggle('active'); if (view3d) view3d.setWireframe(e.currentTarget.classList.contains('active')); });

    // Exports & Print
    $('btnHeaderZip').addEventListener('click', downloadZip);
    $('btnStep2Zip').addEventListener('click', downloadZip);
    $('btnPrintPdf').addEventListener('click', () => {
      setSubTab('assembly');
      setTimeout(() => window.print(), 180);
    });
    $('btnDownloadActiveSheetDxf').addEventListener('click', () => {
      const sh = currentModel.nesting.sheets[view2d.activeSheetIndex] || currentModel.nesting.sheets[0];
      const fname = `NEST_LIM_${sh.index}_${sh.formatId}_${currentModel.metrics.thickness}mm_CypCut.dxf`;
      global.SMS.DXF.triggerDownload(global.SMS.DXF.generateSheetDxf(sh, currentModel), fname);
      showToast(`Preuzet CypCut DXF: ${fname}`);
    });
    $('btnDownloadActivePartDxf').addEventListener('click', () => {
      const p = currentModel.parts[view2d.activePartIndex] || currentModel.parts[0];
      const fname = `${p.id}_${currentModel.metrics.thickness}mm_CypCut.dxf`;
      global.SMS.DXF.triggerDownload(global.SMS.DXF.generatePartDxf(p, currentModel), fname);
      showToast(`Preuzet DXF dijela: ${fname}`);
    });
    $('btnDownloadCsv').addEventListener('click', () => {
      const m = currentModel.metrics;
      global.SMS.DXF.triggerDownload(global.SMS.DXF.buildCutListCsv(currentModel), `DALMAFENCE_CutList_${m.shape}_${m.totalHeight}.csv`, 'text/csv;charset=utf-8');
      showToast('Preuzet Cut-List BOM (CSV za Excel)');
    });

    // Quote modal
    $('btnHeaderQuote').addEventListener('click', openQuoteModal);
    $('btnBomQuote').addEventListener('click', openQuoteModal);
    $('btnCloseQuote').addEventListener('click', () => $('quoteModal').classList.remove('open'));
    $('quoteModal').addEventListener('click', (e) => { if (e.target === $('quoteModal')) $('quoteModal').classList.remove('open'); });
    $('quoteForm').addEventListener('submit', submitQuote);

    // Theme & Accordion
    $('btnTheme').addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      $('btnTheme').textContent = theme === 'dark' ? '☀' : '☾';
      if (view3d) view3d.setTheme(theme);
      if (view2d) view2d.setTheme(theme);
    });

    // Admin Mode (same /api/admin-auth PIN as Welding Table Configurator)
    const resolveAdminAuthUrl = () => {
      const host = (window.location && window.location.hostname) || '';
      return (host === 'dalmafence.com' || host === 'www.dalmafence.com')
        ? '/api/admin-auth' : 'https://dalmafence.com/api/admin-auth';
    };

    const openAdminModal = () => {
      if (adminUnlocked) {
        syncAdminInputs();
        updateAdminKpis();
        const card = $('adminProfitCard');
        if (card) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
        return;
      }
      $('adminPinError').style.display = 'none';
      $('inpAdminPinCheck').value = '';
      $('inpAdminPinCheck').type = 'password';
      $('adminModal').classList.add('open');
      setTimeout(() => { try { $('inpAdminPinCheck').focus(); } catch (_) {} }, 60);
    };

    const lockAdminMode = () => {
      adminUnlocked = false;
      adminSessionToken = null;
      document.body.classList.remove('admin-unlocked');
      showToast('Admin način zaključan (prikaz za klijente).');
    };

    const tryUnlockAdmin = async () => {
      const inp = $('inpAdminPinCheck');
      const btn = $('btnUnlockAdmin');
      const errEl = $('adminPinError');
      const entered = inp.value;
      if (!entered) {
        errEl.textContent = 'Unesite Admin PIN.';
        errEl.style.display = 'block';
        return;
      }
      errEl.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Provjeravam PIN...';
      try {
        const res = await fetch(resolveAdminAuthUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: entered }),
          credentials: 'omit',
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data && data.ok === true && typeof data.token === 'string' && data.token.length > 20) {
          adminUnlocked = true;
          adminSessionToken = data.token;
          inp.value = '';
          document.body.classList.add('admin-unlocked');
          $('adminModal').classList.remove('open');
          syncAdminInputs();
          updateAdminKpis();
          showToast('Admin način otključan — vanjski laser, profit kooperanta i vaš čisti profit su vidljivi!');
          const card = $('adminProfitCard');
          if (card) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 90);
        } else if (res.status === 429 || (data && data.locked)) {
          const mins = (data && data.retryAfterMinutes) || 15;
          errEl.textContent = `Previše pogrešnih pokušaja. Pristup zaključan na ${mins} min.`;
          errEl.style.display = 'block';
          inp.value = '';
        } else {
          const rem = data && typeof data.remainingAttempts === 'number' ? data.remainingAttempts : null;
          errEl.textContent = rem !== null ? `Pogrešan PIN (preostalo pokušaja: ${rem})` : 'Pogrešan Admin PIN.';
          errEl.style.display = 'block';
          inp.value = '';
          inp.focus();
        }
      } catch (_) {
        errEl.textContent = 'Provjera PIN-a na poslužitelju nije dostupna (provjerite internet vezu).';
        errEl.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Otključaj Admin način';
      }
    };

    if ($('btnAdmin')) $('btnAdmin').addEventListener('click', openAdminModal);
    if ($('btnLockAdmin')) $('btnLockAdmin').addEventListener('click', lockAdminMode);
    if ($('btnCloseAdminModal')) $('btnCloseAdminModal').addEventListener('click', () => $('adminModal').classList.remove('open'));
    if ($('adminModal')) $('adminModal').addEventListener('click', (e) => { if (e.target === $('adminModal')) $('adminModal').classList.remove('open'); });
    if ($('btnUnlockAdmin')) $('btnUnlockAdmin').addEventListener('click', tryUnlockAdmin);
    if ($('inpAdminPinCheck')) $('inpAdminPinCheck').addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlockAdmin(); });
    if ($('btnTogglePinEye')) $('btnTogglePinEye').addEventListener('click', () => {
      const inp = $('inpAdminPinCheck');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        openAdminModal();
      }
    });

    const bindAdminNum = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        const val = parseFloat(el.value);
        if (!Number.isFinite(val) || val < 0) return;
        state.adminPricing[key] = val;
        saveAdminPricing(state.adminPricing);
        recalculate(false);
      });
    };
    bindAdminNum('admSteelKg', 'steelEurPerKg');
    bindAdminNum('admGalvSteelKg', 'galvSteelEurPerKg');
    bindAdminNum('admLaserM4', 'laserEurPerM4mm');
    bindAdminNum('admLaserN2Pct', 'laserN2SurchargePct');
    bindAdminNum('admPierce', 'pierceEur');
    bindAdminNum('admEngraveM', 'engraveEurPerM');
    bindAdminNum('admLaserSetupFee', 'laserVendorSetupFee');
    bindAdminNum('admLaserHourlyCost', 'laserVendorHourlyCost');
    bindAdminNum('admLaserN2GasH', 'laserVendorN2GasEurH');
    bindAdminNum('admLaserVendorVat', 'laserVendorVatPct');
    bindAdminNum('admBendEur', 'bendEurBase');
    bindAdminNum('admMarginPct', 'marginPct');
    bindAdminNum('admVatPct', 'vatPct');

    if ($('btnAdminResetPricing')) $('btnAdminResetPricing').addEventListener('click', () => {
      state.adminPricing = Object.assign({}, global.SMS.Math.DEFAULT_ADMIN_PRICING);
      saveAdminPricing(state.adminPricing);
      syncAdminInputs();
      recalculate(false);
      showToast('Admin cijene vraćene na zadane vrijednosti.');
    });

    document.querySelectorAll('.acc-head').forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('collapsed')));
    window.addEventListener('resize', () => {
      if (view3d && activeSubTab === '3d') view3d.resize();
      if (view2d && (activeSubTab === 'nesting' || activeSubTab === 'parts')) view2d.render();
    });
  }

  function syncAdminInputs() {
    const p = state.adminPricing;
    const setV = (id, v) => { if ($(id)) $(id).value = v; };
    setV('admSteelKg', p.steelEurPerKg);
    setV('admGalvSteelKg', p.galvSteelEurPerKg);
    setV('admLaserM4', p.laserEurPerM4mm);
    setV('admLaserN2Pct', p.laserN2SurchargePct);
    setV('admPierce', p.pierceEur);
    setV('admEngraveM', p.engraveEurPerM);
    setV('admLaserSetupFee', p.laserVendorSetupFee);
    setV('admLaserHourlyCost', p.laserVendorHourlyCost);
    setV('admLaserN2GasH', p.laserVendorN2GasEurH);
    setV('admLaserVendorVat', p.laserVendorVatPct);
    setV('admBendEur', p.bendEurBase);
    setV('admMarginPct', p.marginPct);
    setV('admVatPct', p.vatPct);
  }

  function updateAdminKpis() {
    if (!currentModel) return;
    const q = currentModel.quote;
    const m = currentModel.metrics;
    const hasVat = (Number(q.vatPct) || 0) > 0;
    const setupPart = q.laserSubcontractSetupCost > 0 ? ` + Setup ${q.laserSubcontractSetupCost.toFixed(0)}€` : '';
    const isN2 = q.assistGas === 'N2';
    const gasTag = isN2 ? '3 kW · DUŠIK (N₂)' : '3 kW · KISIK (O₂)';

    const costDetail = `Materijal (${q.sheetMaterialLabel}) ${q.materialCost.toFixed(0)}€ + Vanjski laser ${q.laserSubcontractTotal.toFixed(0)}€ + Savijanje/var/obrada ${q.fabAndFinishCost.toFixed(0)}€`;
    const laserCostTxt = `${fmtEur(q.laserSubcontractTotal)} (bez PDV)`;
    const laserDetail = `${gasTag} • Rez ${q.laserSubcontractCutCost.toFixed(0)}€ (${q.totalCutLengthM} m × ${q.laserEurPerM.toFixed(2)}€/m) + Prob. ${q.laserSubcontractPierceCost.toFixed(0)}€ (${q.totalPierces}) + Grav. ${q.laserSubcontractEngraveCost.toFixed(0)}€${setupPart} • S ${q.laserVendorVatPct}% PDV: ${fmtEur(q.laserSubcontractGross)}`;
    const laserRuntime = `Vrijeme 3 kW lasera ~${Math.round(q.laserRunMinutes)} min (${q.laserRunHours.toFixed(2)} h @ ${q.cutSpeedMMin} m/min, t=${m.thickness}mm) • Efektivno ~${Math.round(q.laserEffectiveHourlyRate)} €/h`;
    const vendorProfitTxt = `~${fmtEur(q.laserVendorProfit)} (${q.laserVendorMarginPct.toFixed(0)}% marže)`;
    const vendorDetail = isN2
      ? `Njegov interni trošak ~${fmtEur(q.laserVendorInternalCost)} (${q.laserRunHours.toFixed(2)} h × ${q.laserVendorEffectiveHourlyCost} €/h: 3kW stroj ${q.laserVendorHourlyCost}€/h + dušik N₂ ${q.laserVendorN2GasEurH}€/h ≈ ${fmtEur(q.laserVendorN2GasCost)} samo plin)`
      : `Njegov interni trošak ~${fmtEur(q.laserVendorInternalCost)} (${q.laserRunHours.toFixed(2)} h × ${q.laserVendorHourlyCost} €/h: 3kW stroj, O₂ plin, struja, operater)`;
    const profitDetail = `Marža ${q.marginPct}% na trošak (${q.profitMarginOnRevenuePct}% udio) • Ako kooperantu plaćaš ${q.laserVendorVatPct}% PDV: čisti profit ${fmtEur(q.profitAfterVendorVat)}`;
    const offerNote = hasVat
      ? `S PDV-om (${q.vatPct}%): ${fmtEur(q.priceGross)}`
      : 'Nije u sustavu PDV-a (0% PDV — sav iznos u prihod/profit)';

    if ($('admTotalCost')) $('admTotalCost').textContent = fmtEur(q.directCost);
    if ($('admCostDetail')) $('admCostDetail').textContent = costDetail;
    if ($('admLaserSubCost')) $('admLaserSubCost').textContent = laserCostTxt;
    if ($('admLaserSubDetail')) $('admLaserSubDetail').textContent = laserDetail;
    if ($('admLaserSubRuntime')) $('admLaserSubRuntime').textContent = laserRuntime;
    if ($('admLaserVendorProfit')) $('admLaserVendorProfit').textContent = vendorProfitTxt;
    if ($('admVendorProfitCard')) $('admVendorProfitCard').classList.toggle('kpi-vendor-low', q.laserVendorProfit < 0);
    if ($('admLaserVendorDetail')) $('admLaserVendorDetail').textContent = vendorDetail;
    if ($('admProfit')) $('admProfit').textContent = fmtEur(q.profit);
    if ($('admMarginInfo')) $('admMarginInfo').textContent = profitDetail;
    if ($('admOfferNet')) $('admOfferNet').textContent = fmtEur(hasVat ? q.priceNet : q.priceGross);
    if ($('admOfferGross')) $('admOfferGross').textContent = offerNote;

    if ($('bomAdminKpiHost')) {
      $('bomAdminKpiHost').innerHTML = `
        <div class="admin-kpi"><span>Naš ukupni trošak</span><strong>${fmtEur(q.directCost)}</strong><small>${costDetail}</small></div>
        <div class="admin-kpi kpi-laser"><span>Vanjski laser (kooperant)</span><strong>${laserCostTxt}</strong><small>${laserDetail}</small><small>${laserRuntime}</small></div>
        <div class="admin-kpi kpi-vendor-profit ${q.laserVendorProfit < 0 ? 'kpi-vendor-low' : ''}"><span>Procijenjeni profit kooperanta</span><strong>${vendorProfitTxt}</strong><small>${vendorDetail}</small></div>
        <div class="admin-kpi kpi-profit"><span>NAŠ ČISTI PROFIT</span><strong>${fmtEur(q.profit)}</strong><small>${profitDetail}</small></div>
      `;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    view2d = new global.SMS.View2D($('canvas2d'), $('canvasTooltip'));
    view3d = new global.SMS.View3D($('viewport3d'), {
      onHoverPart: handleHoverPart,
      onSelectTurnDir: handleSelectTurnDir,
      onEditDimension: handleEditDimension,
      onCadPtsChange: handleCadPtsChange,
      onCadDrawModeChange: handleCadDrawModeChange,
    });
    view3d.setTheme(theme);
    bindAll();
    syncInputsFromState();
    syncAdminInputs();
    recalculate(true);
    setSubTab('3d');
  });
})(window);
