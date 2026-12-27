/* ============================================================================
 * app.js — DALMAFENCE Sheet Metal Fence 3D Configurator Controller
 * Supports 3 Install Modes (Stubište / Zidić / Balkon), Multi-Line Polyline
 * Layout Builder (Lijevo/Desno, Gore/Dolje/Ravno, Angle, Gap), Live 2D Plan
 * Minimap, and Per-Open-End "Na zid (bez stupa)" toggles.
 * ========================================================================== */
(function (global) {
  'use strict';

  const state = JSON.parse(JSON.stringify(global.SMF.Math.DEFAULT_CONFIG));
  let addForm = { side: 'right', turnDir: 'up', angleDeg: 90, length: 2500, gapMm: 0, slopeDeg: 0 };
  let currentModel = null;
  let view3d = null;
  let view2d = null;
  let activeTab = '3d';
  let theme = 'dark';

  const $ = (id) => document.getElementById(id);

  function fmtEur(v) {
    return `${Number(v).toLocaleString('hr-HR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €`;
  }

  function showToast(msg, isError = false) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = 'toast'; }, 3600);
  }

  /* ==================== MODE QUICK TEMPLATES ==================== */
  const QUICK_TEMPLATES = {
    zidic: [
      {
        label: '↺ SW Original',
        apply: () => {
          state.fenceHeight = 950; state.wallHeight = 500;
          state.segments = [{ id: 'L1', length: 12345, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: false }];
        },
      },
      {
        label: 'L-kut 90°',
        apply: () => {
          state.fenceHeight = 1000; state.wallHeight = 500;
          state.segments = [
            { id: 'L1', length: 5000, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: true, wallAtEnd: false },
            { id: 'L2', length: 3000, side: 'right', turnDir: 'up', angleDeg: 90, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: true },
          ];
        },
      },
      {
        label: 'S prolazom 1.2m',
        apply: () => {
          state.fenceHeight = 1000; state.wallHeight = 500;
          state.segments = [
            { id: 'L1', length: 4200, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: true, wallAtEnd: false },
            { id: 'L2', length: 3400, side: 'right', turnDir: 'straight', angleDeg: 180, gapMm: 1200, slopeDeg: 0, wallAtStart: false, wallAtEnd: false },
          ];
        },
      },
    ],
    balkon: [
      {
        label: 'U-Balkon (na zid)',
        apply: () => {
          state.fenceHeight = 1050;
          state.segments = [
            { id: 'L1', length: 4600, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: false },
            { id: 'L2', length: 1800, side: 'left', turnDir: 'up', angleDeg: 90, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: true },
            { id: 'L3', length: 1800, side: 'right', turnDir: 'up', angleDeg: 90, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: true },
          ];
        },
      },
      {
        label: 'L-Terasa (na zid)',
        apply: () => {
          state.fenceHeight = 1050;
          state.segments = [
            { id: 'L1', length: 5200, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: true, wallAtEnd: false },
            { id: 'L2', length: 2400, side: 'right', turnDir: 'up', angleDeg: 90, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: true },
          ];
        },
      },
      {
        label: 'Ravno (između zidova)',
        apply: () => {
          state.fenceHeight = 1050;
          state.segments = [
            { id: 'L1', length: 3600, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: true, wallAtEnd: true },
          ];
        },
      },
    ],
    stubiste: [
      {
        label: 'Kosi krak + podest',
        apply: () => {
          state.fenceHeight = 1000;
          state.segments = [
            { id: 'L1', length: 3600, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 32, wallAtStart: false, wallAtEnd: false },
            { id: 'L2', length: 1800, side: 'right', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: true },
          ];
        },
      },
      {
        label: 'L-Stubište 90°',
        apply: () => {
          state.fenceHeight = 1000;
          state.segments = [
            { id: 'L1', length: 3200, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 30, wallAtStart: false, wallAtEnd: false },
            { id: 'L2', length: 1600, side: 'right', turnDir: 'up', angleDeg: 90, gapMm: 0, slopeDeg: 0, wallAtStart: false, wallAtEnd: true },
          ];
        },
      },
      {
        label: 'Samo kosi krak',
        apply: () => {
          state.fenceHeight = 1000;
          state.segments = [
            { id: 'L1', length: 4000, side: 'base', turnDir: 'straight', angleDeg: 180, gapMm: 0, slopeDeg: 32, wallAtStart: false, wallAtEnd: true },
          ];
        },
      },
    ],
  };

  function renderQuickTemplates() {
    const row = $('quickTemplatesRow');
    if (!row) return;
    row.innerHTML = '';
    const tpls = QUICK_TEMPLATES[state.installMode] || QUICK_TEMPLATES.zidic;
    for (const tpl of tpls) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-tpl-btn';
      btn.textContent = tpl.label;
      btn.onclick = () => {
        tpl.apply();
        syncInputsFromState();
        recalculate(true);
        showToast(`Primijenjen predložak: ${tpl.label}`);
      };
      row.appendChild(btn);
    }
  }

  /* ==================== LIVE 2D TOP-DOWN PLAN MINIMAP ==================== */
  function renderPlanMinimap() {
    const svg = $('planMinimap');
    if (!svg || !currentModel) return;
    const b = currentModel.bounds;
    const W = 340, H = 146, pad = 26;
    const spanX = Math.max(800, b.maxX - b.minX);
    const spanZ = Math.max(600, b.maxZ - b.minZ);
    const sc = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const ox = W / 2 - ((b.minX + b.maxX) / 2) * sc;
    const oy = H / 2 - ((b.minZ + b.maxZ) / 2) * sc;

    const px = (x) => +(ox + x * sc).toFixed(1);
    const pz = (z) => +(oy + z * sc).toFixed(1);

    let out = '';

    // Subtle grid
    out += `<defs><pattern id="mmGrid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M 18 0 L 0 0 0 18" fill="none" stroke="rgba(196,164,100,0.08)" stroke-width="1"/></pattern></defs>`;
    out += `<rect width="${W}" height="${H}" fill="url(#mmGrid)"/>`;

    // Passage gaps (dashed gold lines)
    for (const g of currentModel.gaps) {
      const x1 = px(g.x0), y1 = pz(g.z0), x2 = px(g.x1), y2 = pz(g.z1);
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e5c870" stroke-width="2" stroke-dasharray="4 3"/>`;
      out += `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 5}" fill="#e5c870" font-size="9" font-family="Consolas,monospace" text-anchor="middle">${Math.round(g.gapMm)}</text>`;
    }

    // Fence segments
    for (const seg of currentModel.segments) {
      const x1 = px(seg.x0), y1 = pz(seg.z0), x2 = px(seg.x1), y2 = pz(seg.z1);
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#55c48c" stroke-width="4" stroke-linecap="round"/>`;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      // Offset label slightly perpendicular
      const nx = -Math.sin(seg.dirRad) * 11, ny = Math.cos(seg.dirRad) * 11;
      out += `<text x="${(mx + nx).toFixed(1)}" y="${(my + ny + 3).toFixed(1)}" fill="#e5c870" font-size="9.5" font-weight="700" font-family="Consolas,monospace" text-anchor="middle">${seg.id} (${(seg.length / 1000).toFixed(1)}m)</text>`;
    }

    // Posts (gold squares)
    for (const p of currentModel.posts) {
      const x = px(p.x), y = pz(p.z);
      const sz = p.kind === 'corner' ? 7 : 5;
      const fill = p.kind === 'corner' ? '#e5c870' : '#c4a464';
      out += `<rect x="${x - sz / 2}" y="${y - sz / 2}" width="${sz}" height="${sz}" fill="${fill}" stroke="#0c1312" stroke-width="1"/>`;
    }

    // Wall mounts ("Na zid" — hatched wall bars perpendicular to panel!)
    for (const wm of currentModel.wallMounts) {
      const x = px(wm.x), y = pz(wm.z);
      const nx = -Math.sin(wm.dirRad) * 11, ny = Math.cos(wm.dirRad) * 11;
      out += `<line x1="${(x - nx).toFixed(1)}" y1="${(y - ny).toFixed(1)}" x2="${(x + nx).toFixed(1)}" y2="${(y + ny).toFixed(1)}" stroke="#f08a8a" stroke-width="4.5" stroke-linecap="square"/>`;
      out += `<text x="${x}" y="${y - 11}" fill="#ffb3b3" font-size="8.5" font-weight="800" font-family="Consolas,monospace" text-anchor="middle">ZID</text>`;
    }

    svg.innerHTML = out;
  }

  /* ==================== RENDER ADDED SEGMENTS LIST ==================== */
  function renderSegmentsList() {
    const wrap = $('segmentsList');
    if (!wrap) return;
    wrap.innerHTML = '';

    const isStairs = state.installMode === 'stubiste';

    // Render segments L2..LN (L1 is edited in the dedicated top slider above)
    for (let i = 1; i < state.segments.length; i++) {
      const seg = state.segments[i];
      const res = currentModel && currentModel.segments[i];
      const sideLbl = seg.side === 'left' ? '← Lijevo' : 'Desno →';
      const dirLbl = seg.turnDir === 'up' ? '↑ Gore' : (seg.turnDir === 'down' ? '↓ Dolje' : '→ Ravno');

      const card = document.createElement('div');
      card.className = 'seg-item';
      card.innerHTML = `
        <div class="seg-item-head">
          <div>
            <span class="seg-badge">${seg.id}</span>
            <span class="seg-meta">${sideLbl} · ${dirLbl} · ${seg.angleDeg}°${res ? ` · ${res.panelCount}× ${res.panelWidth.toFixed(0)} mm` : ''}</span>
          </div>
          <button type="button" class="seg-del-btn" title="Ukloni liniju ${seg.id}">✕</button>
        </div>
        <div class="seg-controls-grid">
          <label class="seg-mini-field"><span>Duljina (mm)</span><input type="number" data-f="length" min="400" max="50000" step="50" value="${seg.length}"/></label>
          <label class="seg-mini-field"><span>Kut (°)</span><input type="number" data-f="angleDeg" min="30" max="180" step="5" value="${seg.angleDeg}"/></label>
          <label class="seg-mini-field"><span>${isStairs ? 'Nagib (°)' : 'Prolaz (mm)'}</span><input type="number" data-f="${isStairs ? 'slopeDeg' : 'gapMm'}" min="${isStairs ? -42 : 0}" max="${isStairs ? 42 : 10000}" step="${isStairs ? 1 : 50}" value="${isStairs ? (seg.slopeDeg || 0) : (seg.gapMm || 0)}"/></label>
        </div>
      `;

      card.querySelector('.seg-del-btn').onclick = () => {
        state.segments.splice(i, 1);
        // Re-number IDs cleanly
        state.segments.forEach((s, idx) => { s.id = `L${idx + 1}`; });
        recalculate(true);
        showToast(`Uklonjena linija ${seg.id}`);
      };

      card.querySelectorAll('input[data-f]').forEach(inp => {
        inp.addEventListener('change', () => {
          const f = inp.dataset.f;
          seg[f] = Number(inp.value) || 0;
          if (f === 'angleDeg' && seg.angleDeg >= 180) seg.turnDir = 'straight';
          recalculate(false);
        });
      });

      wrap.appendChild(card);
    }
  }

  /* ==================== RENDER OPEN ENDS ("NA ZID" TOGGLES) ==================== */
  function renderOpenEndsList() {
    const wrap = $('openEndsList');
    if (!wrap || !currentModel) return;
    wrap.innerHTML = '';

    if (!currentModel.openEnds.length) {
      wrap.innerHTML = `<div class="info-tag">Svi krajevi su zatvoreni (nema slobodnih krajeva).</div>`;
      return;
    }

    for (const oe of currentModel.openEnds) {
      const row = document.createElement('div');
      row.className = 'open-end-row' + (oe.isWall ? ' is-wall' : '');
      row.innerHTML = `
        <div class="open-end-lbl">
          ${oe.label}
          <small>${oe.isWall ? 'Bez stupa — panel naslonjen uz zid' : 'Slobodan kraj sa stupom 40×40'}</small>
        </div>
        <div class="open-end-toggle">
          <button type="button" class="oe-btn${!oe.isWall ? ' active' : ''}" data-wall="0">Stup</button>
          <button type="button" class="oe-btn${oe.isWall ? ' active' : ''}" data-wall="1">Na zid</button>
        </div>
      `;

      row.querySelectorAll('.oe-btn').forEach(btn => {
        btn.onclick = () => {
          const isW = btn.dataset.wall === '1';
          const targetSeg = state.segments[oe.segIndex];
          if (!targetSeg) return;
          if (oe.whichEnd === 'start') targetSeg.wallAtStart = isW;
          else targetSeg.wallAtEnd = isW;
          recalculate(false);
          showToast(isW ? `${oe.label}: NA ZID (stup uklonjen)` : `${oe.label}: postavljen stup 40×40`);
        };
      });

      wrap.appendChild(row);
    }
  }

  /* ==================== PATTERN GRID & RAL SWATCHES ==================== */
  function buildPatternGrid() {
    const grid = $('patternGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const pat of global.SMF.Patterns.CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pattern-card' + (String(pat.id) === String(state.patternId) ? ' active' : '');
      btn.dataset.patternId = pat.id;
      btn.title = `Tip ${pat.id}: ${pat.name} — ${pat.descHr}`;
      btn.innerHTML = `
        <div class="pattern-thumb">${global.SMF.Patterns.renderThumbnailSvg(pat)}</div>
        <div class="pattern-meta">
          <span class="pattern-num">TIP ${pat.id}</span>
          <span class="pattern-open">${pat.openAreaPct}%</span>
        </div>
        <div class="pattern-name">${pat.name}</div>
      `;
      btn.addEventListener('click', () => {
        state.patternId = String(pat.id);
        document.querySelectorAll('.pattern-card').forEach(c => {
          c.classList.toggle('active', c.dataset.patternId === state.patternId);
        });
        recalculate(false);
      });
      grid.appendChild(btn);
    }
  }

  function buildFinishControls() {
    const swWrap = $('ralSwatches');
    const sel = $('selFinish');
    if (!swWrap || !sel) return;
    swWrap.innerHTML = '';
    sel.innerHTML = '';

    for (const [key, fin] of Object.entries(global.SMF.Math.FINISH_CATALOG)) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = fin.labelHr;
      sel.appendChild(opt);

      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ral-btn' + (key === state.finish ? ' active' : '');
      b.dataset.finish = key;
      b.title = fin.labelHr;
      b.style.background = fin.swatch;
      b.addEventListener('click', () => {
        state.finish = key;
        sel.value = key;
        syncFinishActive();
        recalculate(false);
      });
      swWrap.appendChild(b);
    }
    sel.value = state.finish;
  }

  function syncFinishActive() {
    document.querySelectorAll('.ral-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.finish === state.finish);
    });
  }

  /* ==================== RECOMPUTE & SYNC ALL VIEWS ==================== */
  function recalculate(resetCamera = false) {
    currentModel = global.SMF.Math.computeFenceModel(state);
    updateReadouts();
    renderPlanMinimap();
    renderSegmentsList();
    renderOpenEndsList();
    if (view3d) view3d.updateModel(currentModel, resetCamera);
    if (view2d) view2d.setModel(currentModel);
    renderSheetTabs();
    renderPartTabs();
    renderBomTables();
  }

  function updateReadouts() {
    const m = currentModel.metrics;
    const q = currentModel.quote;
    const n = currentModel.nesting;
    const pp = currentModel.panelPart;
    const modeInfo = global.SMF.Math.INSTALL_MODES[m.installMode] || global.SMF.Math.INSTALL_MODES.zidic;

    // Top HUD
    $('hudMode').textContent = `${modeInfo.labelHr} (${m.segmentCount} lin.)`;
    $('hudLength').textContent = `${m.totalLengthM} m`;
    $('hudLim').textContent = `${m.panelCount} kom`;
    $('hudStup').textContent = `${m.postCount} kom`;
    $('hudWall').textContent = m.wallMountCount > 0 ? `${m.wallMountCount} (−${m.savedWallPosts} st.)` : '0';
    $('hudWeight').textContent = `${q.netWeightKg} kg`;

    $('swAutoBadge').textContent = `${m.panelCount}× Lim • ${m.postCount}× Stup ${m.postSize}×${m.postSize}${m.wallMountCount ? ` • ${m.wallMountCount}× Na zid` : ''}`;
    $('patternActiveInfo').textContent = `Tip ${m.patternId} — ${m.patternName} (otvorenost ${pp.openAreaPct}%)`;

    // Visibility of mode-specific inputs
    const isStairs = m.installMode === 'stubiste';
    $('baseSlopeRow').style.display = isStairs ? 'flex' : 'none';
    $('addSlopeRow').style.display = isStairs ? 'flex' : 'none';
    $('wallHeightWrap').style.display = m.installMode === 'zidic' ? 'flex' : 'none';

    // Exact SW Equations live box per segment
    const eqBox = $('swEquationsBox');
    if (eqBox) {
      eqBox.innerHTML = currentModel.segments.map(s =>
        `<b>${s.id}</b>: L=${s.length} mm → <b>${s.panelCount}×</b> lim (${s.panelWidth.toFixed(1)}×${s.panelHeight} mm)` +
        `${s.gapMm > 0 ? ` | prolaz ${s.gapMm}` : ''}` +
        `${s.startWall ? ' | poč. NA ZID' : ''}${s.endWall ? ' | kraj NA ZID' : ''}`
      ).join('<br/>') +
        `<br/><b>UKUPNO</b>: ${m.panelCount} panela • ${m.postCount} stupova (kutni: ${m.sharedCornerPosts}, ušteda na zid: ${m.savedWallPosts})`;
    }

    $('valBA').textContent = `${m.bendAllowance90} mm`;
    $('valBD').textContent = `${m.bendDeduction90} mm`;
    $('valFlatPanel').textContent = `${pp.width} × ${pp.height} mm`;
    $('valHolesSpec').textContent = `Ø${m.panelHoleDia} (${m.holeFromEdge / 10} cm) / Ø8 (${m.postTopHole / 10} & ${m.postBottomHole / 10} cm)`;

    if (n && n.feasible !== false) {
      $('nestFormatVal').textContent = n.formatSummary;
      $('nestUtilVal').textContent = `${n.utilizationPct}%`;
      $('nestScrapVal').textContent = `${n.scrapPct}%`;
      $('nestGrossVal').textContent = `${q.grossWeightKg} kg`;
      $('nestCutVal').textContent = `${q.totalCutLengthM} m (${q.totalPierces} prob.)`;
      $('nestBendVal').textContent = `${q.totalBends} sav.`;
    }

    $('priceGrossVal').textContent = fmtEur(q.priceGross);
    $('priceNetVal').textContent = fmtEur(q.priceNet);
    $('pricePerMVal').textContent = `${q.pricePerMeterGross} €/m'`;
    $('priceMetaVal').textContent = `${q.netWeightKg} kg • ${n ? n.totalSheets : '-'} lim(a) • t=${m.thickness} mm`;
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
      btn.onclick = () => { if (view2d) view2d.setSheetIndex(i); renderSheetTabs(); };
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
      btn.onclick = () => { if (view2d) view2d.setPartIndex(i); renderPartTabs(); };
      wrap.appendChild(btn);
    });
  }

  function renderBomTables() {
    if (!currentModel) return;
    const m = currentModel.metrics;
    const q = currentModel.quote;
    const n = currentModel.nesting;
    const modeInfo = global.SMF.Math.INSTALL_MODES[m.installMode] || global.SMF.Math.INSTALL_MODES.zidic;

    const cards = $('bomSummaryCards');
    if (cards) {
      cards.innerHTML = `
        <div class="bom-stat"><span>Tip &amp; ukupna duljina</span><strong>${modeInfo.labelHr} • ${m.totalLengthM} m (${m.segmentCount} lin.)</strong></div>
        <div class="bom-stat"><span>Paneli ukupno (LIM)</span><strong>${m.panelCount} kom (H=${m.panelHeight} mm)</strong></div>
        <div class="bom-stat"><span>Stupovi / Na zid</span><strong>${m.postCount} stupova • ${m.wallMountCount}× na zid</strong></div>
        <div class="bom-stat"><span>Nesting limova (t=${m.thickness}mm)</span><strong>${n ? n.formatSummary : '-'} (${n ? n.utilizationPct : 0}%)</strong></div>
        <div class="bom-stat"><span>Čelik neto / bruto</span><strong>${q.netWeightKg} / ${q.grossWeightKg} kg</strong></div>
        <div class="bom-stat"><span>Cijena s PDV / po m'</span><strong class="gold-text">${fmtEur(q.priceGross)} (${q.pricePerMeterGross} €/m')</strong></div>
      `;
    }

    const hwBody = $('hardwareBomBody');
    if (hwBody) {
      hwBody.innerHTML = currentModel.hardwareBom.map(r => `
        <tr>
          <td class="mono gold-text">${r.code}</td>
          <td>${r.name}</td>
          <td class="num mono"><strong>${r.qty}</strong></td>
          <td>${r.unit}</td>
          <td class="mono">${r.detail}</td>
          <td class="num mono">${r.weightKg} kg</td>
        </tr>
      `).join('');
    }

    const shBody = $('sheetBomBody');
    if (shBody) {
      shBody.innerHTML = '';
      currentModel.parts.forEach((p) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="mono gold-text">${p.id}</td>
          <td>${p.name}</td>
          <td class="num mono">${p.qty}</td>
          <td class="num mono">${p.thickness} mm</td>
          <td class="num mono">${p.width} × ${p.height} mm</td>
          <td class="num mono">${p.bendsPerPc}× / kom</td>
          <td class="num mono">${(p.cutLengthMm / 1000).toFixed(1)} m</td>
          <td class="num mono">${p.totalWeightKg} kg</td>
          <td class="num"><button type="button" class="mini-btn">⬇ DXF</button></td>
        `;
        tr.querySelector('button').onclick = () => {
          const dxf = global.SMF.DXF.exportSinglePartDxf(p, state.dxfLayerMode);
          const fn = `${p.id}_t${p.thickness}mm_CypCut.dxf`;
          global.SMF.DXF.triggerDownload(dxf, fn);
          showToast(`Preuzet DXF: ${fn}`);
        };
        shBody.appendChild(tr);
      });
    }
  }

  /* ==================== TAB SWITCHING ==================== */
  function setActiveTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.view-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));

    $('pane3d').style.display = tab === '3d' ? 'block' : 'none';
    $('pane2d').style.display = (tab === 'nesting' || tab === 'flat') ? 'flex' : 'none';
    $('paneBom').style.display = tab === 'bom' ? 'block' : 'none';

    $('sheetTabsRow').style.display = tab === 'nesting' ? 'flex' : 'none';
    $('partTabsRow').style.display = tab === 'flat' ? 'flex' : 'none';

    if (tab === '3d' && view3d) setTimeout(() => view3d.resize(), 30);
    else if ((tab === 'nesting' || tab === 'flat') && view2d) {
      view2d.setMode(tab === 'nesting' ? 'nesting' : 'part');
      setTimeout(() => view2d.render(), 30);
    }
  }

  /* ==================== SYNC & BIND CONTROLS ==================== */
  function syncInputsFromState() {
    document.querySelectorAll('[data-install]').forEach(b => {
      b.classList.toggle('active', b.dataset.install === state.installMode);
    });
    const base = state.segments[0];
    $('inpBaseLength').value = base.length;
    $('rngBaseLength').value = Math.min(20000, Math.max(1000, base.length));
    $('inpBaseSlope').value = base.slopeDeg || 0;

    $('inpHeight').value = state.fenceHeight;
    $('rngHeight').value = Math.min(2000, Math.max(600, state.fenceHeight));
    $('inpWallHeight').value = state.wallHeight;
    $('inpBottomGap').value = state.bottomClearance;
    $('inpMaxPanelW').value = state.maxPanelWidth;
    $('inpPostSize').value = String(state.postSize);
    $('inpFlangeDepth').value = state.flangeDepth;
    $('chkReturnLip').checked = !!state.enableReturnLip;
    $('selFinish').value = state.finish;
    syncFinishActive();

    document.querySelectorAll('[data-thickness]').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.thickness) === Number(state.thickness));
    });
    document.querySelectorAll('[data-mount]').forEach(b => {
      b.classList.toggle('active', b.dataset.mount === state.mountMode);
    });
    document.querySelectorAll('.pattern-card').forEach(c => {
      c.classList.toggle('active', c.dataset.patternId === String(state.patternId));
    });
    $('selSheetFormat').value = state.sheetFormat;
    $('inpPartSpacing').value = state.partSpacing;
    $('selDxfMode').value = state.dxfLayerMode;
    renderQuickTemplates();
  }

  function bindControls() {
    // 1. Install Mode Cards (Stubište / Zidić / Balkon)
    document.querySelectorAll('[data-install]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.install;
        if (state.installMode === mode) return;
        state.installMode = mode;
        const tpl = QUICK_TEMPLATES[mode] && QUICK_TEMPLATES[mode][0];
        if (tpl) tpl.apply();
        syncInputsFromState();
        recalculate(true);
        const info = global.SMF.Math.INSTALL_MODES[mode];
        showToast(`Odabran način: ${info.labelHr} (${info.subHr})`);
      });
    });

    // 2. Base Horizontal Line L1
    const applyBaseLen = (val) => {
      const n = Math.max(400, Math.min(50000, Number(val) || 4000));
      state.segments[0].length = n;
      $('inpBaseLength').value = n;
      $('rngBaseLength').value = Math.max(1000, Math.min(20000, n));
      recalculate(false);
    };
    $('inpBaseLength').addEventListener('change', (e) => applyBaseLen(e.target.value));
    $('rngBaseLength').addEventListener('input', (e) => applyBaseLen(e.target.value));
    $('inpBaseSlope').addEventListener('change', (e) => {
      state.segments[0].slopeDeg = Number(e.target.value) || 0;
      recalculate(false);
    });

    // 3. Add New Line Builder Controls
    document.querySelectorAll('[data-add-side]').forEach(b => {
      b.addEventListener('click', () => {
        addForm.side = b.dataset.addSide;
        document.querySelectorAll('[data-add-side]').forEach(x => x.classList.toggle('active', x === b));
      });
    });

    document.querySelectorAll('[data-add-dir]').forEach(b => {
      b.addEventListener('click', () => {
        addForm.turnDir = b.dataset.addDir;
        document.querySelectorAll('[data-add-dir]').forEach(x => x.classList.toggle('active', x === b));
        if (addForm.turnDir === 'straight') {
          addForm.angleDeg = 180;
          $('inpAddAngle').value = 180;
          document.querySelectorAll('[data-add-angle]').forEach(x => x.classList.toggle('active', Number(x.dataset.addAngle) === 180));
        } else if (addForm.angleDeg >= 180) {
          addForm.angleDeg = 90;
          $('inpAddAngle').value = 90;
          document.querySelectorAll('[data-add-angle]').forEach(x => x.classList.toggle('active', Number(x.dataset.addAngle) === 90));
        }
      });
    });

    document.querySelectorAll('[data-add-angle]').forEach(b => {
      b.addEventListener('click', () => {
        addForm.angleDeg = Number(b.dataset.addAngle);
        $('inpAddAngle').value = addForm.angleDeg;
        document.querySelectorAll('[data-add-angle]').forEach(x => x.classList.toggle('active', x === b));
        if (addForm.angleDeg >= 180) {
          addForm.turnDir = 'straight';
          document.querySelectorAll('[data-add-dir]').forEach(x => x.classList.toggle('active', x.dataset.addDir === 'straight'));
        } else if (addForm.turnDir === 'straight') {
          addForm.turnDir = 'up';
          document.querySelectorAll('[data-add-dir]').forEach(x => x.classList.toggle('active', x.dataset.addDir === 'up'));
        }
      });
    });

    $('inpAddAngle').addEventListener('change', (e) => {
      addForm.angleDeg = Math.max(30, Math.min(180, Number(e.target.value) || 90));
      $('inpAddAngle').value = addForm.angleDeg;
    });

    $('btnAddLine').addEventListener('click', () => {
      const len = Math.max(400, Math.min(30000, Number($('inpAddLen').value) || 2500));
      const gap = Math.max(0, Math.min(10000, Number($('inpAddGap').value) || 0));
      const ang = Math.max(30, Math.min(180, Number($('inpAddAngle').value) || 90));
      const slope = state.installMode === 'stubiste' ? (Number($('inpAddSlope').value) || 0) : 0;
      const nextId = `L${state.segments.length + 1}`;
      state.segments.push({
        id: nextId,
        length: len,
        side: addForm.side,
        turnDir: ang >= 180 ? 'straight' : addForm.turnDir,
        angleDeg: ang,
        gapMm: gap,
        slopeDeg: slope,
        wallAtStart: false,
        wallAtEnd: false,
      });
      recalculate(true);
      showToast(`Dodana linija ${nextId} (${len} mm, ${addForm.side === 'left' ? 'Lijevo' : 'Desno'}, ${ang}°${gap > 0 ? `, prolaz ${gap} mm` : ''})`);
    });

    // 4. Height, Thickness, Finish, Mount, SW params
    const applyH = (val) => {
      const n = Math.max(500, Math.min(2200, Number(val) || 950));
      state.fenceHeight = n;
      $('inpHeight').value = n;
      $('rngHeight').value = Math.max(600, Math.min(2000, n));
      recalculate(false);
    };
    $('inpHeight').addEventListener('change', (e) => applyH(e.target.value));
    $('rngHeight').addEventListener('input', (e) => applyH(e.target.value));

    document.querySelectorAll('[data-thickness]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.thickness = Number(btn.dataset.thickness);
        document.querySelectorAll('[data-thickness]').forEach(b => b.classList.toggle('active', b === btn));
        recalculate(false);
      });
    });

    document.querySelectorAll('[data-mount]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mountMode = btn.dataset.mount;
        document.querySelectorAll('[data-mount]').forEach(b => b.classList.toggle('active', b === btn));
        recalculate(false);
      });
    });

    $('selFinish').addEventListener('change', (e) => { state.finish = e.target.value; syncFinishActive(); recalculate(false); });
    $('inpWallHeight').addEventListener('change', (e) => { state.wallHeight = Number(e.target.value) || 500; recalculate(false); });
    $('inpBottomGap').addEventListener('change', (e) => { state.bottomClearance = Number(e.target.value) || 50; recalculate(false); });
    $('inpMaxPanelW').addEventListener('change', (e) => { state.maxPanelWidth = Number(e.target.value) || 1920; recalculate(false); });
    $('inpPostSize').addEventListener('change', (e) => { state.postSize = Number(e.target.value) || 40; recalculate(false); });
    $('inpFlangeDepth').addEventListener('change', (e) => { state.flangeDepth = Number(e.target.value) || 40; recalculate(false); });
    $('chkReturnLip').addEventListener('change', (e) => { state.enableReturnLip = e.target.checked; recalculate(false); });
    $('selSheetFormat').addEventListener('change', (e) => { state.sheetFormat = e.target.value; recalculate(false); });
    $('inpPartSpacing').addEventListener('change', (e) => { state.partSpacing = Number(e.target.value) || 8; recalculate(false); });
    $('selDxfMode').addEventListener('change', (e) => { state.dxfLayerMode = e.target.value; recalculate(false); });

    // Tabs & 3D Toolbar
    document.querySelectorAll('.view-tab').forEach(b => b.addEventListener('click', () => setActiveTab(b.dataset.tab)));
    document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => { if (view3d) view3d.setCameraPreset(b.dataset.cam); }));

    $('rngExplode').addEventListener('input', (e) => {
      const pct = Number(e.target.value) || 0;
      $('explodePct').textContent = `${pct}%`;
      if (view3d) view3d.setExplode(pct);
    });
    $('btnToggleDims').addEventListener('click', (e) => {
      const act = e.currentTarget.classList.toggle('active');
      if (view3d) view3d.setShowDimensions(act);
    });
    $('btnWireframe').addEventListener('click', (e) => {
      const act = e.currentTarget.classList.toggle('active');
      if (view3d) view3d.setWireframe(act);
    });

    // Theme
    $('btnTheme').addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      $('btnTheme').textContent = theme === 'dark' ? '☀' : '☾';
      if (view3d) view3d.setTheme(theme);
      if (view2d) view2d.setTheme(theme);
    });

    // Exports
    const downloadZip = () => {
      const pkg = global.SMF.DXF.buildProductionZipBlob(currentModel);
      global.SMF.DXF.triggerDownload(pkg.blob, pkg.filename, 'application/zip');
      showToast(`Preuzet ZIP paket (${pkg.count} datoteka): ${pkg.filename}`);
    };
    $('btnDownloadZip').addEventListener('click', downloadZip);
    $('btnDownloadZipBom').addEventListener('click', downloadZip);

    $('btnDownloadActiveSheetDxf').addEventListener('click', () => {
      const sh = currentModel.nesting.sheets[view2d.activeSheetIndex] || currentModel.nesting.sheets[0];
      if (!sh) return;
      const dxf = global.SMF.DXF.exportNestedSheetDxf(sh, state.dxfLayerMode);
      const fn = `NEST_OGRADA_LIM_${sh.index}_${sh.formatId}_t${sh.thickness}mm.dxf`;
      global.SMF.DXF.triggerDownload(dxf, fn);
      showToast(`Preuzet CypCut DXF: ${fn}`);
    });
    $('btnDownloadActivePartDxf').addEventListener('click', () => {
      const p = currentModel.parts[view2d.activePartIndex] || currentModel.parts[0];
      if (!p) return;
      const dxf = global.SMF.DXF.exportSinglePartDxf(p, state.dxfLayerMode);
      const fn = `${p.id}_t${p.thickness}mm_CypCut.dxf`;
      global.SMF.DXF.triggerDownload(dxf, fn);
      showToast(`Preuzet DXF dijela: ${fn}`);
    });
    $('btnDownloadCsv').addEventListener('click', () => {
      const csv = global.SMF.DXF.buildCutListCsv(currentModel);
      const m = currentModel.metrics;
      global.SMF.DXF.triggerDownload(csv, `DALMAFENCE_Ograda_BOM_${Math.round(m.totalLength)}x${Math.round(m.fenceHeight)}.csv`, 'text/csv;charset=utf-8');
      showToast('Preuzet BOM kalkulator (CSV za Excel)');
    });

    // Quote modal
    $('btnOpenQuote').addEventListener('click', () => {
      const m = currentModel.metrics;
      const q = currentModel.quote;
      const modeInfo = global.SMF.Math.INSTALL_MODES[m.installMode] || global.SMF.Math.INSTALL_MODES.zidic;
      $('quoteSummaryBox').innerHTML = `
        <div><strong>Tip &amp; linije:</strong> ${modeInfo.labelHr} — ${m.segmentCount} linija, ukupno L=${m.totalLengthM} m × H=${m.fenceHeight} mm</div>
        <div><strong>Dezen &amp; Paneli:</strong> Tip ${m.patternId} (${m.patternName}) — ${m.panelCount}× panel (t=${m.thickness} mm)</div>
        <div><strong>Stupovi &amp; montaža na zid:</strong> ${m.postCount}× stup ${m.postSize}×${m.postSize} mm${m.wallMountCount ? ` • ${m.wallMountCount}× kraj na zid (bez stupa)` : ''} • ${q.finishLabel}</div>
        <div><strong>Nesting &amp; masa:</strong> ${currentModel.nesting.formatSummary} (${currentModel.nesting.utilizationPct}%), ${q.netWeightKg} kg neto</div>
        <div class="quote-total-line"><strong>Informativna ponuda s PDV:</strong> <span>${fmtEur(q.priceGross)}</span> <small>(${q.pricePerMeterGross} €/m' • ${fmtEur(q.priceNet)} + PDV)</small></div>
      `;
      $('quoteModal').classList.add('open');
    });
    $('btnCloseQuote').addEventListener('click', () => $('quoteModal').classList.remove('open'));
    $('quoteModal').addEventListener('click', (e) => { if (e.target === $('quoteModal')) $('quoteModal').classList.remove('open'); });
    $('quoteForm').addEventListener('submit', async (e) => { e.preventDefault(); await submitQuote(); });

    document.querySelectorAll('.acc-head').forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('collapsed')));
    window.addEventListener('resize', () => { if (view2d && (activeTab === 'nesting' || activeTab === 'flat')) view2d.render(); });
  }

  async function submitQuote() {
    const btn = $('btnSendQuoteSubmit');
    const name = $('qName').value.trim(), email = $('qEmail').value.trim();
    const phone = $('qPhone').value.trim(), notes = $('qNotes').value.trim();
    if (!name || !email) { showToast('Molimo unesite ime i email adresu.', true); return; }

    btn.disabled = true;
    btn.textContent = 'Šaljem ponudu + DXF ZIP...';
    try {
      const m = currentModel.metrics, q = currentModel.quote, n = currentModel.nesting;
      const pkg = global.SMF.DXF.buildProductionZipBlob(currentModel);
      const quoteId = 'SMF-' + Date.now().toString(36).toUpperCase().slice(-6);
      const segDesc = currentModel.segments.map(s => `${s.id}:${s.length}mm(${s.panelCount}p)`).join(' + ');

      const fd = new FormData();
      fd.append('_subject', `Upit Limena Ograda [${quoteId}] — ${name} — ${m.installMode.toUpperCase()} ${m.totalLengthM}m Tip ${m.patternId} (${q.priceGross} €)`);
      fd.append('_template', 'table');
      fd.append('_captcha', 'false');
      fd.append('_replyto', email);
      fd.append('Broj_Ponude', quoteId);
      fd.append('Klijent', name);
      fd.append('Email_Klijenta', email);
      fd.append('Telefon', phone || '—');
      fd.append('Napomena', notes || '—');
      fd.append('Tip_Montaze', `${m.installMode.toUpperCase()} (${m.segmentCount} linija: ${segDesc})`);
      fd.append('Dimenzije_Ograde', `Ukupno L=${m.totalLengthM} m × H=${m.fenceHeight} mm`);
      fd.append('Dezen', `Tip ${m.patternId} — ${m.patternName}`);
      fd.append('Paneli_Stupovi_Zid', `${m.panelCount} panela | ${m.postCount} stupova (${m.sharedCornerPosts} kutnih) | ${m.wallMountCount} krajeva na zid`);
      fd.append('Boja', q.finishLabel);
      fd.append('Nesting_CypCut', `${n.formatSummary} | ${n.utilizationPct}% | ${q.netWeightKg} kg neto`);
      fd.append('PONUDA_BEZ_PDV_EUR', `${q.priceNet} €`);
      fd.append('UKUPNA_PONUDA_S_PDV_EUR', `${q.priceGross} € (${q.pricePerMeterGross} €/m')`);
      fd.append('recipient', 'dalmafence@gmail.com');
      fd.append('attachment', pkg.blob, pkg.filename);

      const isDalmafence = /(^|\.)dalmafence\.com$/i.test(window.location.hostname || '');
      const endpoint = isDalmafence ? '/api/send-quote' : 'https://dalmafence.com/api/send-quote';
      const resp = await fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      $('quoteModal').classList.remove('open');
      $('quoteForm').reset();
      showToast(`Upit [${quoteId}] i DXF nesting paket su uspješno poslani na dalmafence@gmail.com!`);
    } catch (err) {
      const pkg = global.SMF.DXF.buildProductionZipBlob(currentModel);
      global.SMF.DXF.triggerDownload(pkg.blob, pkg.filename, 'application/zip');
      showToast('Lokalni/offline način: preuzet je DXF ZIP paket — pošaljite ga na dalmafence@gmail.com.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Pošalji upit + DXF Nesting paket';
    }
  }

  /* ==================== INIT ==================== */
  document.addEventListener('DOMContentLoaded', () => {
    buildPatternGrid();
    buildFinishControls();
    view3d = new global.SMF.View3D($('viewport3d'));
    view2d = new global.SMF.View2D($('canvas2d'), $('canvasTooltip'));
    bindControls();
    syncInputsFromState();
    recalculate(true);
    setActiveTab('3d');
  });
})(window);
