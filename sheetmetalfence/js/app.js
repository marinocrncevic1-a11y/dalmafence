/* ============================================================================
 * app.js — DALMAFENCE Sheet Metal Fence 3D Configurator Controller
 * Supports 3 Install Modes (Stubište / Zidić / Balkon), Multi-Line Polyline
 * Layout Builder (Lijevo/Desno, Gore/Dolje/Ravno, Angle, Gap), Live 2D Plan
 * Minimap, and Per-Open-End "Na zid (bez stupa)" toggles.
 * ========================================================================== */
(function (global) {
  'use strict';

  const ADMIN_COST_STORAGE_KEY = 'smf_dalmafence_cost_cfg_v1';
  const state = JSON.parse(JSON.stringify(global.SMF.Math.DEFAULT_CONFIG));
  try {
    const savedCost = JSON.parse(localStorage.getItem(ADMIN_COST_STORAGE_KEY) || 'null');
    if (savedCost && typeof savedCost === 'object') {
      state.costCfg = Object.assign({}, state.costCfg, savedCost);
    }
  } catch (e) {}

  let adminUnlocked = false;
  let adminToken = '';
  let addForm = { side: 'right', turnDir: 'up', angleDeg: 90, length: 2500, gapMm: 0, slopeDeg: 0 };
  let currentModel = null;
  let view3d = null;
  let view2d = null;
  let activeTab = '3d';
  let theme = 'dark';

  function getApiBase() {
    const host = (window.location && window.location.hostname) || '';
    return (host === 'dalmafence.com' || host === 'www.dalmafence.com')
      ? ''
      : 'https://dalmafence.com';
  }

  function setAdminSyncBadge(text, cls = 'muted') {
    const el = $('adminSyncStatus');
    if (!el) return;
    el.textContent = text;
    el.className = `filter-badge ${cls}`;
  }

  function ensurePublishedIdsInitialized() {
    let pub = global.SMF.Patterns.getPublishedIds();
    if (pub === null) {
      // Initialize explicit publish list from built-in patterns (custom uploaded DXFs start UNPUBLISHED / Admin-only!)
      pub = global.SMF.Patterns.CATALOG.map(p => String(p.id));
    }
    return pub.slice();
  }

  async function loadPatternsFromServer() {
    try {
      const headers = { Accept: 'application/json' };
      if (adminUnlocked && adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const qs = adminUnlocked ? '?admin=1' : '';
      const res = await fetch(`${getApiBase()}/api/patterns${qs}`, {
        method: 'GET',
        headers,
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => null);
      if (!data || data.ok !== true) return false;

      const custom = Array.isArray(data.customPatterns) ? data.customPatterns : [];
      const pubIds = Array.isArray(data.publishedIds) ? data.publishedIds.map(String) : null;

      global.SMF.Patterns.setRuntimeStore(custom, pubIds);
      global.SMF.DxfPattern.saveCustomPatterns(custom);
      global.SMF.DxfPattern.savePublishedIds(pubIds);

      if (adminUnlocked) {
        const pubCount = global.SMF.Patterns.getAllPatterns({ includeDrafts: false }).length;
        setAdminSyncBadge(`☁ Sinkronizirano (${custom.length} DXF · ${pubCount} objavljeno klijentima)`, 'ok');
      }

      refreshPatternViewsAfterStoreChange();
      return true;
    } catch (_) {
      if (adminUnlocked) {
        setAdminSyncBadge('⚠ Lokalni način (nema veze s poslužiteljem)', 'warn');
      }
      return false;
    }
  }

  async function savePatternsToServer(showOkToast = false) {
    const custom = global.SMF.Patterns.getCustomPatterns();
    const pubIds = ensurePublishedIdsInitialized();

    // Always persist locally right away for instant UI feedback
    global.SMF.Patterns.setRuntimeStore(custom, pubIds);
    global.SMF.DxfPattern.saveCustomPatterns(custom);
    global.SMF.DxfPattern.savePublishedIds(pubIds);

    if (!adminUnlocked) {
      setAdminSyncBadge('⚠ Otvori Admin za objavu na server', 'warn');
      return false;
    }

    setAdminSyncBadge('☁ Spremam na dalmafence.com...', 'muted');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const res = await fetch(`${getApiBase()}/api/patterns`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ customPatterns: custom, publishedIds: pubIds }),
        credentials: 'omit',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.ok === true) {
        setAdminSyncBadge(`☁ Objavljeno na dalmafence.com (${data.count} DXF · ${data.publishedCount} u klijent modu)`, 'ok');
        if (showOkToast) showToast(`Spremljeno na dalmafence.com! Klijentima je sada vidljivo ${data.publishedCount} dezena.`);
        return true;
      }
      setAdminSyncBadge(`⚠ Greška spremanja: ${data.error || 'HTTP ' + res.status}`, 'warn');
      if (showOkToast) showToast(data.error || 'Greška pri objavi na poslužitelj.', true);
      return false;
    } catch (_) {
      setAdminSyncBadge('⚠ Spremljeno lokalno (server nije dostupan)', 'warn');
      if (showOkToast) showToast('Spremljeno lokalno — server trenutno nije dostupan.', true);
      return false;
    }
  }

  function refreshPatternViewsAfterStoreChange() {
    const visiblePatterns = global.SMF.Patterns.getAllPatterns({ includeDrafts: adminUnlocked });
    if (!visiblePatterns.length) {
      state.patternId = '';
    } else if (!visiblePatterns.some(p => String(p.id) === String(state.patternId))) {
      state.patternId = String(visiblePatterns[0].id);
    }
    buildPatternGrid();
    renderAdminPatternManager();
    recalculate(false);
  }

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

    // Fence, Parapet (Zidić) & Wall segments
    for (const seg of currentModel.segments) {
      const x1 = px(seg.x0), y1 = pz(seg.z0), x2 = px(seg.x1), y2 = pz(seg.z1);
      const isW = seg.kind === 'wall';
      const isP = seg.kind === 'parapet';
      const strokeCol = isW ? '#f08a8a' : (isP ? '#d4cbb4' : '#55c48c');
      const txtCol = isW ? '#ffb8b8' : (isP ? '#efe6cf' : '#e5c870');
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${strokeCol}" stroke-width="${isW || isP ? '6' : '4'}" stroke-linecap="${isW || isP ? 'butt' : 'round'}"/>`;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const nx = -Math.sin(seg.dirRad) * 11, ny = Math.cos(seg.dirRad) * 11;
      out += `<text x="${(mx + nx).toFixed(1)}" y="${(my + ny + 3).toFixed(1)}" fill="${txtCol}" font-size="9.5" font-weight="700" font-family="Consolas,monospace" text-anchor="middle">${seg.id} (${(seg.length / 1000).toFixed(1)}m)</text>`;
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

    // Render compact clickable segment chips (click any chip -> opens its 3D length editor!)
    const chipsWrap = $('segChipsBar');
    if (chipsWrap) {
      chipsWrap.innerHTML = '';
      for (let i = 0; i < state.segments.length; i++) {
        const s = state.segments[i];
        const isW = s.kind === 'wall';
        const isP = s.kind === 'parapet';
        const chip = document.createElement('div');
        chip.className = 'seg-chip' + (isW ? ' seg-chip-wall' : (isP ? ' seg-chip-parapet' : ''));
        const angTag = (i > 0 && s.angleDeg < 179) ? ` · ${s.angleDeg}°` : '';
        const gapTag = (s.gapMm || 0) > 0 ? ` · ↔${(s.gapMm / 1000).toFixed(1)}m` : '';
        const ico = isW ? '🧱 ' : (isP ? '▬ ' : '');
        chip.innerHTML = `<span title="Klikni za izmjenu duljine u 3D">${ico}${s.id}: ${(s.length / 1000).toFixed(2)}m${angTag}${gapTag}</span>${i > 0 ? '<button type="button" class="seg-chip-x" title="Ukloni">×</button>' : ''}`;
        chip.querySelector('span').addEventListener('click', () => {
          setActiveTab('3d');
          if (view3d && view3d.openOverlay) view3d.openOverlay(`seg_len_${i}`);
        });
        const delX = chip.querySelector('.seg-chip-x');
        if (delX) {
          delX.addEventListener('click', (ev) => {
            ev.stopPropagation();
            state.segments.splice(i, 1);
            state.segments.forEach((sg, idx) => { sg.id = (sg.kind === 'wall' ? 'Z' : (sg.kind === 'parapet' ? 'ZD' : 'L')) + (idx + 1); });
            recalculate(false);
            showToast(`Uklonjen ${s.id}`);
          });
        }
        chipsWrap.appendChild(chip);
      }
      if (state.segments.length > 1) {
        const rst = document.createElement('button');
        rst.type = 'button';
        rst.className = 'seg-chip-reset';
        rst.textContent = '↺ Samo L1';
        rst.addEventListener('click', () => {
          state.segments = [state.segments[0]];
          state.segments[0].wallAtStart = false;
          state.segments[0].wallAtEnd = false;
          syncInputsFromState();
          recalculate(true);
          showToast('Vraćeno na osnovnu liniju L1');
        });
        chipsWrap.appendChild(rst);
      }
    }

    // Render segments L2..LN (L1 is edited in the dedicated top slider above)
    for (let i = 1; i < state.segments.length; i++) {
      const seg = state.segments[i];
      const res = currentModel && currentModel.segments[i];
      const sideLbl = seg.side === 'left' ? '← Lijevi kraj' : 'Desni kraj →';
      const dirLbl = seg.turnDir === 'left' ? '↰ Lijevo' : (seg.turnDir === 'right' ? '↱ Desno' : (seg.turnDir === 'straight' ? '→ Ravno' : (seg.turnDir === 'up' ? '↑ Gore' : '↓ Dolje')));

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

  /* ==================== PATTERN GRID & ADMIN PUBLISH MANAGER ==================== */
  function buildPatternGrid() {
    const grid = $('patternGrid');
    if (!grid) return;
    grid.innerHTML = '';
    // Client Mode: ONLY published patterns! Admin Mode: all patterns (unpublished tagged with ADMIN pill)
    const visiblePatterns = global.SMF.Patterns.getAllPatterns
      ? global.SMF.Patterns.getAllPatterns({ includeDrafts: adminUnlocked })
      : global.SMF.Patterns.CATALOG;

    if (!visiblePatterns.length) {
      grid.innerHTML = `<div class="info-tag" style="grid-column:1/-1;">${adminUnlocked ? 'Biblioteka je prazna — učitaj svoje .DXF dezene u sekciji 8 (Admin).' : 'Trenutno nema objavljenih dezena (prikazan puni lim).'}</div>`;
      return;
    }

    for (const pat of visiblePatterns) {
      const isPub = global.SMF.Patterns.isPatternPublished(pat);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pattern-card' + (String(pat.id) === String(state.patternId) ? ' active' : '') + (pat.kind === 'dxf_mm' ? ' is-dxf' : '');
      btn.dataset.patternId = pat.id;
      const badgeLabel = pat.kind === 'dxf_mm' ? (pat.isCustom ? 'DXF' : 'DXF') : `TIP ${pat.id}`;
      btn.title = `${badgeLabel}: ${pat.name} — ${pat.descHr || ''}${!isPub ? ' [SAMO ADMIN — nije objavljeno klijentima]' : ''}`;
      btn.innerHTML = `
        ${(adminUnlocked && !isPub) ? '<span class="pattern-draft-pill">ADMIN</span>' : ''}
        <div class="pattern-thumb">${global.SMF.Patterns.renderThumbnailSvg(pat)}</div>
        <div class="pattern-meta">
          <span class="pattern-num">${badgeLabel}</span>
          <span class="pattern-open">${pat.openAreaPct != null ? pat.openAreaPct : 35}%</span>
        </div>
        <div class="pattern-name">${pat.name}</div>
      `;

      btn.addEventListener('click', () => {
        state.patternId = String(pat.id);
        document.querySelectorAll('.pattern-card').forEach(c => {
          c.classList.toggle('active', c.dataset.patternId === state.patternId);
        });
        renderAdminPatternManager();
        recalculate(false);
      });
      grid.appendChild(btn);
    }
  }

  function renderAdminPatternManager() {
    const listEl = $('adminPatternManagerList');
    if (!listEl) return;
    listEl.innerHTML = '';

    const allPatterns = global.SMF.Patterns.getAllPatterns({ includeDrafts: true });
    if (!allPatterns.length) {
      listEl.innerHTML = '<div class="info-tag">Nema učitanih DXF dezena. Klikni "+ Učitaj nove .DXF dezene (Admin)" iznad.</div>';
      return;
    }
    for (const pat of allPatterns) {
      const isPub = global.SMF.Patterns.isPatternPublished(pat);
      const row = document.createElement('div');
      row.className = 'adm-pat-row' + (String(pat.id) === String(state.patternId) ? ' is-active' : '');

      const kindLbl = pat.isCustom
        ? `ADMIN DXF · ${Math.round(pat.w)}×${Math.round(pat.h)} mm`
        : (pat.kind === 'dxf_mm' ? 'Ugrađeni DXF' : `Tip ${pat.id}`);

      row.innerHTML = `
        <div class="adm-pat-thumb" title="Klikni za 3D pregled">${global.SMF.Patterns.renderThumbnailSvg(pat)}</div>
        <div class="adm-pat-info" title="Klikni za 3D pregled">
          <div class="adm-pat-title">${pat.name}</div>
          <div class="adm-pat-sub">${kindLbl}</div>
        </div>
        <label class="adm-pat-pub ${isPub ? 'published' : 'draft'}" title="Označi za objavu u klijent modu">
          <input type="checkbox" ${isPub ? 'checked' : ''} />
          <span>${isPub ? 'Klijent' : 'Admin'}</span>
        </label>
        ${pat.isCustom ? '<button type="button" class="adm-pat-rot" title="Rotiraj dezen za 90°">↻</button><button type="button" class="adm-pat-del" title="Obriši ovaj DXF dezen">×</button>' : ''}
      `;

      const selectThis = () => {
        state.patternId = String(pat.id);
        buildPatternGrid();
        renderAdminPatternManager();
        recalculate(false);
      };
      row.querySelector('.adm-pat-thumb').addEventListener('click', selectThis);
      row.querySelector('.adm-pat-info').addEventListener('click', selectThis);

      const rotBtn = row.querySelector('.adm-pat-rot');
      if (rotBtn && global.SMF.DxfPattern.rotatePattern90) {
        rotBtn.addEventListener('click', async () => {
          const nextCustom = global.SMF.Patterns.getCustomPatterns().map(p =>
            String(p.id) === String(pat.id) ? global.SMF.DxfPattern.rotatePattern90(p) : p
          );
          global.SMF.Patterns.setRuntimeStore(nextCustom, ensurePublishedIdsInitialized());
          state.patternId = String(pat.id);
          buildPatternGrid();
          renderAdminPatternManager();
          recalculate(false);
          await savePatternsToServer(false);
          const updated = nextCustom.find(p => String(p.id) === String(pat.id));
          showToast(`Rotiran "${pat.name}" za 90° (${Math.round(updated.w)}×${Math.round(updated.h)} mm)`);
        });
      }

      const chk = row.querySelector('.adm-pat-pub input');
      chk.addEventListener('change', async () => {
        const pubIds = ensurePublishedIdsInitialized();
        const idStr = String(pat.id);
        const idx = pubIds.indexOf(idStr);
        if (chk.checked) {
          if (idx === -1) pubIds.push(idStr);
        } else {
          if (idx !== -1) pubIds.splice(idx, 1);
        }
        global.SMF.Patterns.setRuntimeStore(global.SMF.Patterns.getCustomPatterns(), pubIds);
        buildPatternGrid();
        renderAdminPatternManager();
        await savePatternsToServer(false);
        showToast(chk.checked ? `"${pat.name}" objavljen u klijent modu!` : `"${pat.name}" sakriven (samo Admin).`);
      });

      const delBtn = row.querySelector('.adm-pat-del');
      if (delBtn) {
        delBtn.addEventListener('click', async () => {
          const nextCustom = global.SMF.Patterns.getCustomPatterns().filter(p => String(p.id) !== String(pat.id));
          const pubIds = ensurePublishedIdsInitialized().filter(id => id !== String(pat.id));
          global.SMF.Patterns.setRuntimeStore(nextCustom, pubIds);
          if (String(state.patternId) === String(pat.id)) {
            state.patternId = nextCustom[0] ? String(nextCustom[0].id) : '';
          }
          buildPatternGrid();
          renderAdminPatternManager();
          recalculate(false);
          await savePatternsToServer(false);
          showToast(`Obrisan DXF dezen: ${pat.name}`);
        });
      }

      listEl.appendChild(row);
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
    const patTitle = (m.patternIsDxf || m.patternId === 'puni') ? m.patternName : `Tip ${m.patternId} — ${m.patternName}`;
    $('patternActiveInfo').textContent = m.patternId === 'puni'
      ? `${patTitle} (bez laserskih otvora)`
      : `${patTitle} (okvir ${m.frameMargin} mm · otvorenost ${pp.openAreaPct}%)`;

    // Small-border-hole auto-filter live status badge
    if ($('lblMinHoleCm2')) {
      $('lblMinHoleCm2').textContent = m.autoCleanBorderHoles ? `< ${m.minBorderAreaCm2} cm²` : 'Isključeno';
    }
    if ($('borderFilterBadge')) {
      const rem = m.removedBorderHolesPerPanel || 0;
      const badge = $('borderFilterBadge');
      if (!m.patternIsDxf) {
        badge.textContent = `Filter se primjenjuje na DXF dezene (okvir ${m.frameMargin} mm)`;
        badge.className = 'filter-badge muted';
      } else if (!m.autoCleanBorderHoles) {
        badge.textContent = `Filter isključen — prikazane sve rubne rupe (${pp.cutouts.length} kom/panel)`;
        badge.className = 'filter-badge warn';
      } else if (rem > 0) {
        badge.textContent = `✓ Automatski uklonjeno ${rem} sitnih rubnih rupa po panelu (${pp.cutouts.length} čistih)`;
        badge.className = 'filter-badge ok';
      } else {
        badge.textContent = `✓ Sve rubne rupe su uredne (0 sitnih uklonjeno · ${pp.cutouts.length} kom/panel)`;
        badge.className = 'filter-badge ok';
      }
    }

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

    if ($('valBendRadii')) $('valBendRadii').textContent = `${m.bendRadius.toFixed(1)} / ${m.outerBendRadius.toFixed(1)} mm`;
    if ($('valReliefSpec')) $('valReliefSpec').textContent = m.enableReturnLip ? 'Tear (SW) · 5 sav.' : 'Tear (SW) · 4 sav.';
    $('valBA').textContent = `${m.bendAllowance90} mm`;
    $('valBD').textContent = `${m.bendDeduction90} mm`;
    $('valFlatPanel').textContent = `${pp.width} × ${pp.height} mm`;
    const slotLen = Math.round((m.panelSlotTravel != null ? m.panelSlotTravel : 21) + (m.panelHoleDia || 9));
    $('valHolesSpec').textContent = `Šlic ${m.panelHoleDia}×${slotLen} (@${m.holeFromEdge}) · Ø${m.ledHoleDia || 12} (@${m.ledHoleFromTop || 10}) · Centar ${m.holeFromFront} mm`;

    if (n && n.feasible !== false) {
      $('nestFormatVal').textContent = n.formatSummary;
      $('nestUtilVal').textContent = `${n.utilizationPct}%`;
      $('nestScrapVal').textContent = `${n.scrapPct}%`;
      $('nestGrossVal').textContent = `${q.grossWeightKg} kg`;
      $('nestCutVal').textContent = `${q.totalCutLengthM} m (${q.totalPierces} prob.)`;
      $('nestBendVal').textContent = `${q.totalBends} sav.`;
    }

    $('priceGrossVal').textContent = fmtEur(q.priceTotal);
    $('pricePerMVal').textContent = `${q.pricePerMeter} €/m'`;
    $('priceMetaVal').textContent = `${q.netWeightKg} kg • ${n ? n.totalSheets : '-'} lim(a) • t=${m.thickness} mm`;

    // Admin Profit & Outsource Laser Readouts
    if ($('admNonLaserCost')) {
      $('admNonLaserCost').textContent = `${q.nonLaserCost.toFixed(0)} €`;
      $('admLaserOutsource').textContent = `${q.laserOutsourceTotal.toFixed(0)} €`;
      $('admLaserVendorInfo').textContent = `3kW N₂ profit kooperanta: ~${q.laserVendorProfit.toFixed(0)} € (${q.laserVendorProfitPct}%) | realni trošak ${q.laserVendorRealCost.toFixed(0)} €`;
      $('admTotalCost').textContent = `${q.totalCostWithOutsourceLaser.toFixed(0)} €`;
      $('admLaserTimeInfo').textContent = `~${q.laserEstMinutes} min (${q.beamOnMin}m rez · ${q.n2VolumeM3} m³ N₂)`;
      $('admYourProfit').textContent = `${q.profitEur.toFixed(0)} €`;
      $('admProfitMarginInfo').textContent = `${q.profitMarginOnRevenuePct}% marža na ponudu (${q.priceTotal} €)`;
      $('admOwnLaserBonus').textContent = `S vlastitim 3kW N₂ laserom profit: ${q.profitWithOwnLaserEur.toFixed(0)} € (+${q.laserVendorProfit.toFixed(0)} €)`;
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
        <div class="bom-stat"><span>Ukupna cijena / po m'</span><strong class="gold-text">${fmtEur(q.priceTotal)} (${q.pricePerMeter} €/m')</strong></div>
      `;
    }

    const hwBody = $('hardwareBomBody');
    if (hwBody) {
      hwBody.innerHTML = '';
      for (const r of currentModel.hardwareBom) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="mono gold-text">${r.code}</td>
          <td>${r.name}${r.isTubeRow ? ' <button type="button" class="mini-btn btn-tubes-igs-row" style="margin-left:6px;">⬇ IGES Nest Cijevi</button>' : ''}</td>
          <td class="num mono"><strong>${r.qty}</strong></td>
          <td>${r.unit}</td>
          <td class="mono">${r.detail}</td>
          <td class="num mono">${r.weightKg} kg</td>
        `;
        const tBtn = tr.querySelector('.btn-tubes-igs-row');
        if (tBtn) {
          tBtn.onclick = () => {
            if (global.SMF.Iges) {
              global.SMF.Iges.downloadPostTubesNestIges(currentModel);
              showToast(`Preuzet IGES Nest otvorenih cijevi: ${m.postCount}× ${m.postSize}×${m.postSize}×${m.postWall} (L=${Math.round(m.postTubeLength)} mm)`);
            }
          };
        }
        hwBody.appendChild(tr);
      }
    }

    const shBody = $('sheetBomBody');
    if (shBody) {
      shBody.innerHTML = '';
      currentModel.parts.forEach((p, idx) => {
        const isPanel = p.bendLines && p.bendLines.length > 0;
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
          <td class="num" style="white-space:nowrap;">
            ${isPanel ? '<button type="button" class="mini-btn btn-igs-row" style="margin-right:4px;">⬇ IGS</button>' : ''}
            <button type="button" class="mini-btn btn-dxf-row">⬇ DXF</button>
          </td>
        `;
        tr.querySelector('.btn-dxf-row').onclick = () => {
          const dxf = global.SMF.DXF.exportSinglePartDxf(p, state.dxfLayerMode);
          const fn = `${p.id}_t${p.thickness}mm_CypCut.dxf`;
          global.SMF.DXF.triggerDownload(dxf, fn);
          showToast(`Preuzet DXF: ${fn}`);
        };
        const igsBtn = tr.querySelector('.btn-igs-row');
        if (igsBtn) {
          igsBtn.onclick = () => {
            if (global.SMF.Iges) {
              global.SMF.Iges.downloadPanelIges(currentModel, idx);
              showToast(`Preuzet 3D CAD (.IGS): ${p.id} (${Math.round(p.effW || p.panelW)}×${Math.round(p.panelH)} mm)`);
            }
          };
        }
        shBody.appendChild(tr);
      });
    }

    // Admin internal finance breakdown table
    const finBody = $('adminFinanceBody');
    if (finBody) {
      finBody.innerHTML = `
        <tr><td>Čelični limovi (bruto nesting)</td><td class="mono">${q.grossWeightKg} kg ukupno • ${n ? n.formatSummary : '-'}</td><td class="num mono">${q.sheetSteelCost.toFixed(2)} €</td></tr>
        <tr><td>Stupovi 40×40×2 + stope 100×100×5</td><td class="mono">${m.postCount} kom (${q.totalTubeLenM} m cijevi)</td><td class="num mono">${q.postTubeCost.toFixed(2)} €</td></tr>
        <tr><td>Savijanje na abkant preši</td><td class="mono">${q.totalBends} savijanja × ${state.costCfg.bendPerOp} €</td><td class="num mono">${q.bendCost.toFixed(2)} €</td></tr>
        <tr><td>Varenje stopa, čepova i bušenje stupova</td><td class="mono">${m.postCount} stupova × ${state.costCfg.weldPerPost} €</td><td class="num mono">${q.weldPostCost.toFixed(2)} €</td></tr>
        <tr><td>Spojni pribor i okov (M8, ankeri, čepovi, kapice)</td><td class="mono">Kompletan BOM pribor</td><td class="num mono">${q.hardwareCost.toFixed(2)} €</td></tr>
        <tr><td>Površinska zaštita (${q.finishLabel})</td><td class="mono">${q.totalSurfaceM2} m² obostrano</td><td class="num mono">${q.finishCost.toFixed(2)} €</td></tr>
        <tr><td>CAD priprema, manipulacija i pakiranje</td><td class="mono">${m.segmentCount} linija</td><td class="num mono">${q.setupCost.toFixed(2)} €</td></tr>
        <tr style="background:rgba(255,255,255,0.03);"><td><strong>Međuzbroj — TVOJ TROŠAK BEZ LASERA</strong></td><td class="mono">Materijal + savijanje + obrada + okov</td><td class="num mono"><strong>${q.nonLaserCost.toFixed(2)} €</strong></td></tr>
        <tr style="background:rgba(224,173,83,0.10);"><td><strong style="color:var(--warn);">POSEBAN TROŠAK: Vanjski 3 kW fiber laser — dušik N₂ (plaćaš kooperantu)</strong></td><td class="mono">${q.totalCutLengthM} m × ${q.effOutsourceRateM} €/m (${q.laserOutsourceCutCost.toFixed(0)}€) + ${q.totalPierces} prob. (${q.laserOutsourcePierceCost.toFixed(0)}€) + priprema (${q.laserOutsourceSetupCost.toFixed(0)}€) • ~${q.laserEstMinutes} min</td><td class="num mono"><strong style="color:var(--warn);">${q.laserOutsourceTotal.toFixed(2)} €</strong></td></tr>
        <tr><td style="padding-left:24px;color:var(--text-muted);">↳ Dušik N₂ (3 kW @ ${q.effSpeedMPerMin} m/min, ${q.beamOnMin} min aktivnog reza)</td><td class="mono">${q.n2VolumeM3} m³ N₂ × ${q.n2Rate} €/m³</td><td class="num mono">${q.vendorN2Cost.toFixed(2)} €</td></tr>
        <tr><td style="padding-left:24px;color:var(--text-muted);">↳ Struja (~12 kW) + mlaznice i zaštitna leća</td><td class="mono">6.0 €/h aktivno + 1.5 €/h priprema</td><td class="num mono">${q.vendorPowerWearCost.toFixed(2)} €</td></tr>
        <tr><td style="padding-left:24px;color:var(--text-muted);">↳ Amortizacija 3 kW lasera + operater + pogon</td><td class="mono">${q.laserEstMinutes} min (${(q.laserEstMinutes / 60).toFixed(2)} h) × ${state.costCfg.vendorHourlyOverhead} €/h</td><td class="num mono">${q.vendorMachineLaborCost.toFixed(2)} €</td></tr>
        <tr><td style="padding-left:24px;color:var(--text-muted);"><strong>↳ UKUPNI REALNI TROŠAK KOOPERANTA (3 kW + N₂)</strong></td><td class="mono">Dušik + struja/potrošni + stroj/operater</td><td class="num mono"><strong>${q.laserVendorRealCost.toFixed(2)} €</strong></td></tr>
        <tr><td style="padding-left:24px;color:var(--warn);"><strong>↳ PROCIJENJENI PROFIT KOOPERANTA na ovom poslu</strong></td><td class="mono">${q.laserVendorProfitPct}% bruto marža na usluzi rezanja</td><td class="num mono" style="color:var(--warn);"><strong>${q.laserVendorProfit.toFixed(2)} €</strong></td></tr>
        <tr style="background:rgba(255,255,255,0.04);"><td><strong>UKUPNI TVOJ TROŠAK (s plaćenim vanjskim laserom)</strong></td><td class="mono">Tvoj trošak bez lasera + vanjski laser</td><td class="num mono"><strong>${q.totalCostWithOutsourceLaser.toFixed(2)} €</strong></td></tr>
        <tr><td><strong>CIJENA PONUDE ZA KLIJENTA (nije u sustavu PDV-a)</strong></td><td class="mono">${q.pricePerMeter} €/m'</td><td class="num mono gold-text"><strong>${q.priceTotal.toFixed(2)} €</strong></td></tr>
        <tr style="background:rgba(85,196,140,0.13);"><td><strong style="color:var(--ok);">TVOJ ČISTI PROFIT (kad plaćaš vanjski laser)</strong></td><td class="mono">${q.profitMarginOnRevenuePct}% neto marža na prodajnu cijenu</td><td class="num mono" style="color:var(--ok);"><strong>${q.profitEur.toFixed(2)} €</strong></td></tr>
        <tr><td><strong style="color:var(--gold-bright);">Tvoj profit DA IMAŠ VLASTITI LASER</strong></td><td class="mono">Tvoj profit + kooperantov profit (+${q.laserVendorProfit.toFixed(0)} €)</td><td class="num mono gold-text"><strong>${q.profitWithOwnLaserEur.toFixed(2)} €</strong></td></tr>
      `;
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
    if ($('inpHoleFromEdge')) $('inpHoleFromEdge').value = state.holeFromEdge != null ? state.holeFromEdge : 80;
    if ($('inpLedHoleFromTop')) $('inpLedHoleFromTop').value = state.ledHoleFromTop != null ? state.ledHoleFromTop : 10;
    if ($('inpFrameMargin')) $('inpFrameMargin').value = state.frameMargin != null ? state.frameMargin : 40;
    if ($('chkCleanSmallHoles')) $('chkCleanSmallHoles').checked = state.autoCleanBorderHoles !== false;
    if ($('rngMinHoleCm2')) $('rngMinHoleCm2').value = state.minBorderAreaCm2 != null ? state.minBorderAreaCm2 : 18;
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
    if ($('admLaserPerM')) {
      $('admLaserPerM').value = state.costCfg.laserOutsourcePerM2mm;
      $('admLaserPierce').value = state.costCfg.laserOutsourcePierce;
      $('admN2Price').value = state.costCfg.n2PricePerM3;
      $('admVendorHourly').value = state.costCfg.vendorHourlyOverhead;
      $('admLaserSetup').value = state.costCfg.laserOutsourceSetup;
      $('admSteelKg').value = state.costCfg.steelPerKg;
    }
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
    if ($('inpHoleFromEdge')) $('inpHoleFromEdge').addEventListener('change', (e) => { state.holeFromEdge = Math.max(40, Math.min(200, Number(e.target.value) || 80)); recalculate(false); });
    if ($('inpLedHoleFromTop')) $('inpLedHoleFromTop').addEventListener('change', (e) => { state.ledHoleFromTop = Math.max(8, Math.min(50, Number(e.target.value) || 10)); recalculate(false); });
    if ($('inpFrameMargin')) $('inpFrameMargin').addEventListener('change', (e) => { state.frameMargin = Math.max(20, Math.min(120, Number(e.target.value) || 40)); recalculate(false); });

    // Admin-ONLY DXF Pattern Uploader (supports 1 or multiple .DXF files -> saved as Admin Draft until published!)
    if ($('btnUploadDxf') && $('inpUploadDxf')) {
      $('btnUploadDxf').addEventListener('click', () => $('inpUploadDxf').click());
      $('inpUploadDxf').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const currentCustom = global.SMF.Patterns.getCustomPatterns().slice();
        const added = [];
        for (const file of files) {
          try {
            const text = await file.text();
            const parsed = global.SMF.DxfPattern.parseDxfPattern(String(text || ''), file.name);
            parsed.id = 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5);
            currentCustom.unshift(parsed);
            added.push(parsed);
          } catch (err) {
            showToast(`Greška kod "${file.name}": ${err && err.message ? err.message : 'neispravan DXF'}`, true);
          }
        }
        e.target.value = '';
        if (!added.length) return;

        const trimmed = currentCustom.slice(0, 30);
        const pubIds = ensurePublishedIdsInitialized(); // Newly uploaded DXFs stay Admin-only until Marino checks "Klijent"!
        global.SMF.Patterns.setRuntimeStore(trimmed, pubIds);
        state.patternId = added[0].id;
        buildPatternGrid();
        renderAdminPatternManager();
        recalculate(false);
        await savePatternsToServer(false);
        showToast(
          added.length === 1
            ? `DXF "${added[0].name}"${added[0].autoRotated ? ' (automatski zarotiran u vodoravno ↻)' : ''} spremljen u Admin (${Math.round(added[0].w)}×${Math.round(added[0].h)} mm). Označi "Klijent" kad ga želiš objaviti!`
            : `Spremljeno ${added.length} novih DXF dezena u Admin. Označi koje želiš objaviti klijentima!`
        );
      });
    }

    if ($('btnPublishPatternsSave')) {
      $('btnPublishPatternsSave').addEventListener('click', () => savePatternsToServer(true));
    }

    // Public Smart Small-Border-Hole Auto-Filter controls
    if ($('chkCleanSmallHoles')) {
      $('chkCleanSmallHoles').addEventListener('change', (e) => {
        state.autoCleanBorderHoles = e.target.checked;
        recalculate(false);
      });
    }
    if ($('rngMinHoleCm2')) {
      $('rngMinHoleCm2').addEventListener('input', (e) => {
        const cm2 = Math.max(0, Math.min(50, Number(e.target.value) || 0));
        state.minBorderAreaCm2 = cm2;
        state.minBorderDimMm = cm2 > 0 ? Math.round(Math.max(12, Math.min(35, 10 + cm2 * 0.85))) : 0;
        recalculate(false);
      });
    }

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
    if ($('btnRenderScene')) {
      $('btnRenderScene').addEventListener('click', (e) => {
        const isNight = e.currentTarget.classList.toggle('active');
        e.currentTarget.textContent = isNight ? '☾ Noć' : '☀ Dan';
        if (view3d && view3d.setSceneLighting) view3d.setSceneLighting(isNight ? 'studio' : 'daylight');
        if (typeof window.__smfSyncSeasonBtns === 'function') window.__smfSyncSeasonBtns();
      });
    }
    const syncSeasonBtns = () => {
      const sm = (view3d && view3d.getSeasonMode) ? view3d.getSeasonMode() : 'normal';
      const fw = !!(view3d && view3d.isFireworksMode && view3d.isFireworksMode());
      const isAuto = !!(view3d && view3d.isAutoMode && view3d.isAutoMode());
      const isNight = !!(view3d && view3d.sceneLighting === 'studio');
      if ($('btnAutoSeasonMode')) $('btnAutoSeasonMode').classList.toggle('active', isAuto);
      if ($('btnHolidayMode')) $('btnHolidayMode').classList.toggle('active', sm === 'advent');
      if ($('btnStPatricksMode')) $('btnStPatricksMode').classList.toggle('active', sm === 'stpatricks');
      if ($('btnEasterMode')) $('btnEasterMode').classList.toggle('active', sm === 'easter');
      if ($('btnFireworksMode')) $('btnFireworksMode').classList.toggle('active', fw);
      if ($('btnRenderScene') && view3d) {
        $('btnRenderScene').classList.toggle('active', isNight);
        $('btnRenderScene').textContent = isNight ? '☾ Noć' : '☀ Dan';
      }
      if (global.SMF && global.SMF.View3D && global.SMF.View3D.getAutoScheduleInfo) {
        const info = global.SMF.View3D.getAutoScheduleInfo();
        if ($('admAutoEasterDates')) {
          $('admAutoEasterDates').textContent = `${info.easterWindowStr} (Uskrs ${info.easterStr})`;
        }
        if ($('admAutoSunTimes')) {
          $('admAutoSunTimes').textContent = `${info.tz} · ☀ ${info.sunWindow}`;
        }
        if ($('admAutoSeasonStatus')) {
          const evLabels = {
            advent: '❄ Advent',
            stpatricks: '☘ St. Patrick',
            easter: '🐣 Uskrs',
            normal: '🌿 Travnjak',
          };
          const evText = (evLabels[sm] || '🌿 Travnjak') + (fw ? ' + 🎆 Vatromet' : '');
          const skyText = isNight ? '☾ Noć' : '☀ Dan';
          $('admAutoSeasonStatus').textContent = isAuto
            ? `🔄 AUTO (${info.todayStr}): ${evText} · ${skyText}`
            : `👁 Ručni pregled: ${evText} · ${skyText}`;
        }
      }
    };
    window.__smfSyncSeasonBtns = syncSeasonBtns;
    if ($('btnAutoSeasonMode')) {
      $('btnAutoSeasonMode').addEventListener('click', () => {
        if (view3d && view3d.resetAutoMode) view3d.resetAutoMode();
        syncSeasonBtns();
        showToast('🔄 Vraćeno na 100% automatski kalendar događanja i stvarno doba dana');
      });
    }
    if ($('btnHolidayMode')) {
      $('btnHolidayMode').addEventListener('click', () => {
        const next = (view3d && view3d.isHolidayMode && view3d.isHolidayMode()) ? 'normal' : 'advent';
        if (view3d && view3d.setSeasonMode) view3d.setSeasonMode(next);
        syncSeasonBtns();
        showToast(next === 'advent' ? '❄ Advent pregled (automatski 24.12.–07.01.)' : '🌿 Standardni travnjak s tratinčicama');
      });
    }
    if ($('btnFireworksMode')) {
      $('btnFireworksMode').addEventListener('click', () => {
        const on = !(view3d && view3d.isFireworksMode && view3d.isFireworksMode());
        if (view3d && view3d.setFireworksMode) view3d.setFireworksMode(on);
        syncSeasonBtns();
        showToast(on ? '🎆 Vatromet pregled (automatski 31.12.–02.01.)' : 'Vatromet isključen');
      });
    }
    if ($('btnStPatricksMode')) {
      $('btnStPatricksMode').addEventListener('click', () => {
        const next = (view3d && view3d.isStPatricksMode && view3d.isStPatricksMode()) ? 'normal' : 'stpatricks';
        if (view3d && view3d.setSeasonMode) view3d.setSeasonMode(next);
        syncSeasonBtns();
        showToast(next === 'stpatricks' ? '☘ St. Patrick\'s Day pregled (automatski 14.03.–18.03.)' : '🌿 Standardni travnjak s tratinčicama');
      });
    }
    if ($('btnEasterMode')) {
      $('btnEasterMode').addEventListener('click', () => {
        const next = (view3d && view3d.isEasterMode && view3d.isEasterMode()) ? 'normal' : 'easter';
        if (view3d && view3d.setSeasonMode) view3d.setSeasonMode(next);
        syncSeasonBtns();
        showToast(next === 'easter' ? '🐣 Uskrs pregled (automatski Uskrs ±7 dana)' : '🌿 Standardni travnjak s tratinčicama');
      });
    }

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
    const downloadIgesHandler = () => {
      if (!global.SMF.Iges || !currentModel) return;
      const idx = (activeTab === 'flat' && view2d) ? view2d.activePartIndex : 0;
      const p = currentModel.parts[idx] && currentModel.parts[idx].bendLines && currentModel.parts[idx].bendLines.length
        ? currentModel.parts[idx]
        : currentModel.panelPart;
      if (!p) return;
      global.SMF.Iges.downloadPanelIges(currentModel, currentModel.parts.indexOf(p));
      showToast(`Preuzet glatki 3D CAD (.IGS) za SolidWorks: ${Math.round(p.effW || p.panelW)}×${Math.round(p.panelH)} mm`);
    };
    if ($('btnDownloadIges3d')) $('btnDownloadIges3d').addEventListener('click', downloadIgesHandler);
    if ($('btnDownloadActivePartIges')) $('btnDownloadActivePartIges').addEventListener('click', downloadIgesHandler);
    if ($('btnDownloadTubesIges3d')) {
      $('btnDownloadTubesIges3d').addEventListener('click', () => {
        if (!global.SMF.Iges || !currentModel) return;
        if (!currentModel.posts || !currentModel.posts.length) {
          showToast('Ova ograda nema stupova (svi krajevi su na zid).', true);
          return;
        }
        const m = currentModel.metrics;
        global.SMF.Iges.downloadPostTubesNestIges(currentModel);
        showToast(`Preuzet IGES Nest otvorenih cijevi: ${m.postCount}× ${m.postSize}×${m.postSize}×${m.postWall}, L=${Math.round(m.postTubeLength)} mm (H−${m.postWeldRecess} mm)`);
      });
    }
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
        <div class="quote-total-line"><strong>Informativna ponuda:</strong> <span>${fmtEur(q.priceTotal)}</span> <small>(${q.pricePerMeter} €/m' • nije u sustavu PDV-a)</small></div>
      `;
      $('quoteModal').classList.add('open');
    });
    $('btnCloseQuote').addEventListener('click', () => $('quoteModal').classList.remove('open'));
    $('quoteModal').addEventListener('click', (e) => { if (e.target === $('quoteModal')) $('quoteModal').classList.remove('open'); });
    $('quoteForm').addEventListener('submit', async (e) => { e.preventDefault(); await submitQuote(); });

    // Admin PIN Login & Live Cost Controls
    const saveCostCfg = () => {
      try { localStorage.setItem(ADMIN_COST_STORAGE_KEY, JSON.stringify(state.costCfg)); } catch (e) {}
    };
    const bindAdmNum = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('change', () => {
        state.costCfg[key] = Number(el.value) || 0;
        saveCostCfg();
        recalculate(false);
      });
    };
    bindAdmNum('admLaserPerM', 'laserOutsourcePerM2mm');
    bindAdmNum('admLaserPierce', 'laserOutsourcePierce');
    bindAdmNum('admN2Price', 'n2PricePerM3');
    bindAdmNum('admVendorHourly', 'vendorHourlyOverhead');
    bindAdmNum('admLaserSetup', 'laserOutsourceSetup');
    bindAdmNum('admSteelKg', 'steelPerKg');

    const openAdmin = () => {
      if (adminUnlocked) {
        lockAdmin();
        return;
      }
      // Passwordless 1-click Admin toggle (PIN currently disabled per owner request)
      adminUnlocked = true;
      document.body.classList.add('admin-unlocked');
      $('btnAdmin').classList.add('admin-active');
      $('btnAdmin').textContent = '🔓';
      refreshPatternViewsAfterStoreChange();
      loadPatternsFromServer();
      if (typeof window.__smfSyncSeasonBtns === 'function') window.__smfSyncSeasonBtns();
      const card = $('adminPatternsCard') || $('adminProfitCard');
      if (card) { card.classList.remove('collapsed'); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      showToast('Admin način otvoren (bez šifre) — dezeni, automatski 3D kalendar i profit.');
    };

    const lockAdmin = () => {
      adminUnlocked = false;
      adminToken = '';
      document.body.classList.remove('admin-unlocked');
      $('btnAdmin').classList.remove('admin-active');
      $('btnAdmin').textContent = '🔒';
      if (view3d && view3d.isAutoMode && !view3d.isAutoMode() && view3d.resetAutoMode) {
        view3d.resetAutoMode();
      }
      if (typeof window.__smfSyncSeasonBtns === 'function') window.__smfSyncSeasonBtns();
      refreshPatternViewsAfterStoreChange();
      showToast('Prebačeno u Klijent mod — automatski 3D kalendar i objavljeni dezeni aktivni.');
    };

    const tryUnlockAdmin = async () => {
      const pin = $('inpAdminPin').value;
      const errEl = $('adminPinError');
      const btn = $('btnUnlockAdmin');
      if (!pin) {
        errEl.textContent = 'Unesite Admin PIN.';
        errEl.style.display = 'block';
        return;
      }
      errEl.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Provjeravam PIN...';
      try {
        const authUrl = `${getApiBase()}/api/admin-auth`;
        const res = await fetch(authUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin }),
          credentials: 'omit',
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data && data.ok === true && typeof data.token === 'string' && data.token.length > 20) {
          adminUnlocked = true;
          adminToken = data.token;
          document.body.classList.add('admin-unlocked');
          $('btnAdmin').classList.add('admin-active');
          $('btnAdmin').textContent = '🔓';
          $('adminModal').classList.remove('open');
          $('inpAdminPin').value = '';
          refreshPatternViewsAfterStoreChange();
          loadPatternsFromServer();
          const card = $('adminPatternsCard') || $('adminProfitCard');
          if (card) { card.classList.remove('collapsed'); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          showToast('Admin način otključan — dodajte DXF dezene, označite koje objavljujete klijentima i pratite profit!');
        } else {
          errEl.textContent = 'Neispravan Admin PIN.';
          errEl.style.display = 'block';
          $('inpAdminPin').focus();
        }
      } catch (e) {
        errEl.textContent = 'Provjera PIN-a na poslužitelju nije dostupna (provjerite internet vezu).';
        errEl.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Otključaj Admin obračun';
      }
    };

    $('btnAdmin').addEventListener('click', openAdmin);
    $('btnCloseAdmin').addEventListener('click', () => $('adminModal').classList.remove('open'));
    $('adminModal').addEventListener('click', (e) => { if (e.target === $('adminModal')) $('adminModal').classList.remove('open'); });
    $('btnUnlockAdmin').addEventListener('click', tryUnlockAdmin);
    $('inpAdminPin').addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlockAdmin(); });
    $('btnLockAdmin').addEventListener('click', lockAdmin);
    if ($('btnPreviewClientMode')) $('btnPreviewClientMode').addEventListener('click', lockAdmin);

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
      fd.append('UKUPNA_PONUDA_EUR', `${q.priceTotal} € (${q.pricePerMeter} €/m') — nije u sustavu PDV-a`);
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
    renderAdminPatternManager();
    buildFinishControls();
    view3d = new global.SMF.View3D($('viewport3d'), {
      onEditSegmentLength: (segIndex, lenMm) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        const minL = (seg.kind === 'wall' || seg.kind === 'parapet') ? 300 : 400;
        seg.length = Math.max(minL, Math.min(30000, Math.round(lenMm)));
        if (segIndex === 0) {
          if ($('inpBaseLength')) $('inpBaseLength').value = seg.length;
          if ($('rngBaseLength')) $('rngBaseLength').value = Math.max(1000, Math.min(20000, seg.length));
        }
        recalculate(false);
      },
      onEditSegmentCopingWidth: (segIndex, cwMm) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        seg.copingWidth = Math.max(100, Math.min(600, Math.round(cwMm)));
        recalculate(false);
      },
      onEditSegmentSlope: (segIndex, slopeDeg) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        seg.slopeDeg = Math.max(-42, Math.min(42, Math.round(slopeDeg)));
        if (segIndex === 0 && $('inpBaseSlope')) $('inpBaseSlope').value = seg.slopeDeg;
        recalculate(false);
      },
      onDeleteSegment: (segIndex) => {
        if (segIndex <= 0 || segIndex >= state.segments.length) return;
        const removedId = state.segments[segIndex].id;
        state.segments.splice(segIndex, 1);
        state.segments.forEach((s, idx) => { s.id = (s.kind === 'wall' ? 'Z' : (s.kind === 'parapet' ? 'ZD' : 'L')) + (idx + 1); });
        recalculate(false);
        showToast(`Uklonjen ${removedId}`);
      },
      onEditCornerAngle: (segIndex, angleDeg, turnDir) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        const a = Math.max(30, Math.min(170, Math.round(angleDeg)));
        seg.angleDeg = a;
        if (turnDir === 'left' || turnDir === 'right') seg.turnDir = turnDir;
        else if (seg.turnDir !== 'left' && seg.turnDir !== 'right') seg.turnDir = 'left';
        recalculate(false);
      },
      onEditGap: (segIndex, gapMm) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        seg.gapMm = Math.max(0, Math.min(6000, Math.round(gapMm)));
        recalculate(false);
      },
      onEditFenceHeight: (hMm) => {
        const n = Math.max(500, Math.min(2200, Math.round(hMm)));
        state.fenceHeight = n;
        if ($('inpHeight')) $('inpHeight').value = n;
        if ($('rngHeight')) $('rngHeight').value = Math.max(600, Math.min(2000, n));
        recalculate(false);
      },
      onEditWallHeight: (whMm) => {
        const n = Math.max(200, Math.min(1500, Math.round(whMm)));
        state.wallHeight = n;
        if ($('inpWallHeight')) $('inpWallHeight').value = n;
        recalculate(false);
      },
      onMagneticAdd: (payload) => {
        const kind = payload.kind === 'wall' ? 'wall' : (payload.kind === 'parapet' ? 'parapet' : 'fence');
        const minL = (kind === 'wall' || kind === 'parapet') ? 300 : 400;
        const defL = kind === 'wall' ? 1500 : (kind === 'parapet' ? 2000 : 2500);
        const len = Math.max(minL, Math.min(20000, Math.round(payload.length || defL)));
        const gap = Math.max(0, Math.min(6000, Math.round(payload.gapMm || 0)));
        const prevSeg = payload.segIndex != null ? state.segments[payload.segIndex] : null;
        const prevKind = prevSeg ? (prevSeg.kind === 'wall' ? 'wall' : (prevSeg.kind === 'parapet' ? 'parapet' : 'fence')) : 'fence';
        const allowStraight = (gap > 0.5) || (kind !== prevKind);
        let td = payload.turnDir === 'right' ? 'right' : (payload.turnDir === 'straight' ? 'straight' : 'left');
        if (!allowStraight && td === 'straight') td = 'left';
        const ang = td === 'straight' ? 180 : Math.max(30, Math.min(170, Math.round(payload.angleDeg || 90)));
        if (gap <= 0.5 && prevSeg) {
          if (payload.whichEnd === 'start') prevSeg.wallAtStart = false;
          else prevSeg.wallAtEnd = false;
        }
        const prefix = kind === 'wall' ? 'Z' : (kind === 'parapet' ? 'ZD' : 'L');
        const nextId = `${prefix}${state.segments.length + 1}`;
        state.segments.push({
          id: nextId,
          kind,
          length: len,
          side: payload.side === 'left' ? 'left' : 'right',
          turnDir: td,
          angleDeg: ang,
          gapMm: gap,
          slopeDeg: 0,
          wallAtStart: false,
          wallAtEnd: false,
        });
        recalculate(false);
        const dirText = td === 'left' ? `Lijevo ${ang}°` : (td === 'right' ? `Desno ${ang}°` : 'Ravno');
        const gapPrefix = gap > 0 ? `↔ Prolaz ${gap} mm + ` : '';
        showToast(kind === 'wall'
          ? `🧱 ${gapPrefix}Dodan zid ${nextId} (${len} mm × šir. ${state.wallThickness} mm, ${dirText})`
          : (kind === 'parapet'
            ? `▬ ${gapPrefix}Dodan zidić ${nextId} (${len} mm, bez ograde, ${dirText})`
            : `🛡 ${gapPrefix}Dodana ograda ${nextId} (${len} mm, ${dirText})`));
      },
      onToggleWallEnd: (segIndex, whichEnd, isWall) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        if (whichEnd === 'start') seg.wallAtStart = !!isWall;
        else seg.wallAtEnd = !!isWall;
        recalculate(false);
        showToast(isWall ? `🧱 ${seg.id}: postavljen ZID (stup uklonjen)` : `▮ ${seg.id}: vraćen stup 40×40`);
      },
      onToggleWallJointMode: (segIndex, whichEnd, usePost) => {
        const seg = state.segments[segIndex];
        if (!seg) return;
        if (whichEnd === 'start') seg.wallStartPost = !!usePost;
        else seg.wallEndPost = !!usePost;
        recalculate(false);
        const ov = Math.round(state.wallEndOverhang || 75);
        showToast(usePost
          ? `▮ ${seg.id}: odmaknuto ${ov} mm od zida sa stupom 40×40 (kao početak zidića)`
          : `🧱 ${seg.id}: ograda prislonjena direktno DO ZIDA (bez stupa)`);
      },
      onAutoEnvChange: () => {
        if (typeof window.__smfSyncSeasonBtns === 'function') window.__smfSyncSeasonBtns();
      },
    });
    view2d = new global.SMF.View2D($('canvas2d'), $('canvasTooltip'));
    bindControls();
    if (typeof window.__smfSyncSeasonBtns === 'function') window.__smfSyncSeasonBtns();
    syncInputsFromState();
    recalculate(true);
    setActiveTab('3d');
    // Fetch live published patterns from Cloudflare KV (/api/patterns)
    loadPatternsFromServer();
  });
})(window);
