/* ============================================================================
 * app.js — Application State, UI Bindings, i18n, Share/Save/Load, Exports
 * ========================================================================== */
(function (global) {
  'use strict';

  const { I18N, Geometry, DXF, Pricing, Excel, Mailer, View2D, ViewTubes, View3D, ToolPreview3D, AssemblyGuide } = global.WTG;

  let state = JSON.parse(JSON.stringify(Geometry.DEFAULT_STATE));
  state.buildOption = 'kit'; // Kit za sastavljanje (always kit)
  let pricingCfg = Pricing.loadPricing();
  let currentModel = null;
  let currentQuote = null;
  let activeQuoteId = Pricing.generateQuoteId();
  let adminUnlocked = false;
  let adminSessionToken = null;
  const TURNSTILE_SITEKEY = '0x4AAAAAAG6lfAlVnaiP9lTf';
  let quoteTurnstileWidgetId = null;
  let quoteTurnstileToken = '';
  let turnstileRetryTimer = null;
  let adminTurnstileWidgetId = null;
  let adminTurnstileToken = '';
  let adminTurnstileRetryTimer = null;
  let view2d = null;
  let viewTubes = null;
  let view3d = null;
  let toolPreview3D = null;
  let accSidebarTab = null;      // null = collapsed; 'standard' | 'advanced' | 'precision' when unlocked
  let accModalTab = 'standard';  // 'standard' | 'advanced' | 'precision' | 'all'
  let accPreviewToolId = 'fence_stop_100';
  let accPreviewExploded = false;
  let rebuildTimer = null;
  let toastTimer = null;
  let hasInitial3D = false;

  const $ = (id) => document.getElementById(id);

  function t(key, ...args) {
    const dict = I18N.DICT[state.lang] || I18N.DICT.hr;
    const val = dict[key];
    return typeof val === 'function' ? val(...args) : (val || key);
  }

  function partFriendlyName(partId) {
    if (partId === 'top' || String(partId).startsWith('top_')) return t('partTop');
    if (partId === 'long_rib' || String(partId).startsWith('long_rib_')) return t('partLongRib');
    if (partId === 'short_rib' || String(partId).startsWith('short_rib_')) return t('partShortRib');
    if (partId === 'long' || String(partId).startsWith('long_')) return t('partLong');
    if (partId === 'short' || String(partId).startsWith('short_')) return t('partShort');
    if (partId === 'leg_plate') return t('partLegPlate');
    if (partId === 'leg_box_side') return t('partLegBoxSide');
    if (partId === 'leg_box_inner') return t('partLegBoxInner');
    if (partId === 'leg_box_bridge') return t('partLegBoxBridge');
    if (partId === 'leg_foot_plate') return t('partLegFootPlate');
    if (partId === 'castor_bracket') return t('partCastorBracket');
    if (partId === 'castor_gusset') return t('partCastorGusset');
    if (partId === 'leg_tube') return t('partLegTube');
    return partId;
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ==========================================================================
  // Apply translations to static DOM elements
  // ==========================================================================
  function applyI18n() {
    document.documentElement.lang = state.lang;
    $('btnLang').textContent = state.lang.toUpperCase();

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      const val = t(key);
      if (typeof val === 'string') node.textContent = val;
    });

    $('btnToolRuler').title = t('toolRulerTitle');
    $('btnResetZoom2D').title = t('resetZoomTitle');
    updateDynamicReadouts();
  }

  // ==========================================================================
  // Sync controls from canonical `state` (converting mm -> active unit)
  // ==========================================================================
  function syncControlsFromState() {
    const u = state.unit;
    const uLbl = I18N.unitLabel(u);
    const isIn = u === 'inch';
    const d1 = isIn ? 3 : 1;
    const d0 = isIn ? 2 : 0;

    // Unit tags
    $('dimUnitTag').textContent = `(${uLbl})`;
    $('ribUnitTag').textContent = `(${uLbl})`;
    $('sheetUnitTag').textContent = `(${uLbl})`;
    $('tUnitTag').textContent = `(${uLbl})`;
    $('twUnitTag').textContent = `(${uLbl})`;
    $('cUnitTag').textContent = `(${uLbl})`;
    $('relUnitTag').textContent = `(${uLbl})`;
    $('lpsUnitTag').textContent = `(${uLbl})`;
    $('whUnitTag').textContent = `(${uLbl})`;
    if ($('lfhUnitTag')) $('lfhUnitTag').textContent = `(${uLbl})`;
    if ($('chUnitTag')) $('chUnitTag').textContent = `(${uLbl})`;
    document.querySelectorAll('[data-unit-lbl]').forEach(el => { el.textContent = uLbl; });

    // Unit switcher buttons
    document.querySelectorAll('#unitSwitcher .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.unit === u);
    });

    // Presets
    document.querySelectorAll('#fixturePresets .preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.preset === state.fixturePreset);
    });

    // Public fixed hole Ø (16/22/28), pitch (50/100), margin (25/50) & thickness (4/6/8/10/16) buttons
    document.querySelectorAll('#holeDiaPresets .preset-btn').forEach(b => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.dia) - Number(state.holeDiameter)) < 0.01);
    });
    document.querySelectorAll('#pitchPresets .preset-btn').forEach(b => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.pitch) - Number(state.pitch)) < 0.01);
    });
    document.querySelectorAll('#marginPresets .preset-btn').forEach(b => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.margin) - Number(state.margin)) < 0.01);
    });
    document.querySelectorAll('#thicknessPresets .preset-btn').forEach(b => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.thick) - Number(state.metalThickness)) < 0.01);
    });

    // Admin free numeric inputs (hidden from public visitors)
    const setNum = (id, mmVal, dec, stepMm, stepIn) => {
      const inp = $(id);
      if (!inp) return;
      inp.step = isIn ? stepIn : stepMm;
      inp.value = I18N.fmtNum(mmVal, u, dec);
    };

    setNum('inpHoleDia', state.holeDiameter, isIn ? 3 : 1, 1, 0.05);
    setNum('inpPitch', state.pitch, isIn ? 3 : 1, 5, 0.25);
    setNum('inpMargin', state.margin, isIn ? 3 : 1, 5, 0.25);

    // Hole pattern
    document.querySelectorAll('#holePatternSwitcher .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pattern === state.holePattern);
    });

    // Standard Siegmund Table Size pills
    document.querySelectorAll('#tableSizePresets .size-pill').forEach(b => {
      const match = Number(b.dataset.l) === Number(state.length) && Number(b.dataset.w) === Number(state.width);
      b.classList.toggle('active', match);
    });

    $('chkSkirtHoles').checked = !!state.enableSkirtHoles;
    if ($('skirtHolesBox')) $('skirtHolesBox').style.display = state.enableSkirtHoles ? 'block' : 'none';
    $('chkEngraving').checked = !!state.enableEngraving;
    if ($('engravingBox')) $('engravingBox').style.display = state.enableEngraving ? 'block' : 'none';
    // Engraving is always between cells (između ćelija); part name marking disabled
    state.engravingLayout = 'between';
    state.enableNameEngraving = false;

    // Sliders + direct editable millimeter inputs (internal values in mm, synced both ways!)
    $('rngLength').value = state.length;
    setNum('inpLength', state.length, d0, 100, 1);
    $('rngWidth').value = state.width;
    setNum('inpWidth', state.width, d0, 100, 1);
    $('rngHeight').value = state.skirtHeight;
    setNum('inpHeight', state.skirtHeight, d0, 50, 1);

    // Ribs
    $('chkEnableRibs').checked = !!state.enableRibs;
    $('ribsOptionsBox').style.display = state.enableRibs ? 'block' : 'none';
    if ($('chkRibTruss')) $('chkRibTruss').checked = !!state.enableRibTruss;
    if ($('ribTrussBox')) $('ribTrussBox').style.display = (state.enableRibs && state.enableRibTruss) ? 'block' : 'none';
    $('rngRibSpacing').value = state.ribSpacing;
    setNum('inpRibSpacing', state.ribSpacing, d0, 50, 1);

    // Tabs & Slots (Thickness custom input lives in Admin inline box under Dimensions)
    setNum('inpThickness', state.metalThickness, isIn ? 3 : 1, 0.5, 0.01);
    setNum('inpTabWidth', state.tabWidth, isIn ? 2 : 0, 5, 0.25);
    setNum('inpClearance', state.jointClearance, isIn ? 3 : 2, 0.05, 0.002);
    $('maxClearanceHint').textContent = t('maxClearance', I18N.fmtNum(2.5, u, isIn ? 3 : 1), uLbl);
    if (state.uStopClearance == null || isNaN(Number(state.uStopClearance))) {
      state.uStopClearance = 0;
    }
    const uStopTolVal = Math.round(Math.max(0, Math.min(2.0, Number(state.uStopClearance))) * 100) / 100;
    if ($('inpUStopClearance')) $('inpUStopClearance').value = String(uStopTolVal);
    if ($('admUStopClearance')) $('admUStopClearance').value = String(uStopTolVal);

    // Dog-bone reliefs (checked by default like ribs, freely toggleable & billed when checked)
    $('chkRelief').checked = !!state.enableRelief;
    $('chkRelief').disabled = false;
    $('reliefBox').style.display = state.enableRelief ? 'block' : 'none';
    $('rngReliefDia').value = state.reliefDiameter;
    setNum('inpReliefDia', state.reliefDiameter, d1, 0.5, 0.02);

    // Ergonomics
    // Ergonomics section removed — keep leg mounts & lifting holes disabled
    state.enableLegMounts = false;
    state.enableLiftingHoles = false;

    // Unified Leg System (Bottom Leg Plates + Square Tube Legs + Feet/Castors always coupled!)
    const legsUnifiedOn = !!(state.enableLegPlates || state.enableLegs);
    state.enableLegPlates = legsUnifiedOn;
    state.enableLegs = legsUnifiedOn;
    $('chkLegPlates').checked = legsUnifiedOn;
    $('legPlatesBox').style.display = legsUnifiedOn ? 'block' : 'none';
    // Lock leg tube to allowed presets (60x60, 80x80, 100x100); cutout tolerance default 0.2 mm/side (+0.4 mm total), editable in Admin
    const presetDimMap = { '60x60': 60, '80x80': 80, '100x100': 100 };
    if (!presetDimMap[state.legTubePreset]) state.legTubePreset = '80x80';
    state.legTubeW = presetDimMap[state.legTubePreset];
    state.legTubeD = presetDimMap[state.legTubePreset];
    if (state.legTubeTolerance == null || isNaN(Number(state.legTubeTolerance))) {
      state.legTubeTolerance = 0.4;
    }
    const tolPerSideVal = Math.round((Number(state.legTubeTolerance) / 2) * 100) / 100;
    if ($('inpLegTubeTolPerSide')) $('inpLegTubeTolPerSide').value = String(tolPerSideVal);
    if ($('admLegTubeTolPerSide')) $('admLegTubeTolPerSide').value = String(tolPerSideVal);
    document.querySelectorAll('#legTubePresets .preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tube === state.legTubePreset);
    });
    setNum('inpLegPlateSize', state.legPlateSize || 160, isIn ? 2 : 0, 10, 0.5);

    // Tube Legs height, Admin wall/radius & Foot/Castor/Combo controls (inside #legPlatesBox)
    if ($('chkEnableLegs')) $('chkEnableLegs').checked = legsUnifiedOn;
    $('rngWorkHeight').value = state.tableWorkHeight || 850;
    setNum('inpWorkHeight', state.tableWorkHeight || 850, d0, 50, 1);
    if ($('selTubeWall')) $('selTubeWall').value = String(state.legTubeWall != null ? state.legTubeWall : 4);
    if ($('inpTubeOuterRadius')) $('inpTubeOuterRadius').value = String(state.legTubeOuterRadius != null ? state.legTubeOuterRadius : 8);
    const footMode = state.legFootType || 'combo';
    document.querySelectorAll('#legFootTypeSwitcher .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.foot === footMode);
    });
    setNum('inpLevelingFootH', state.levelingFootHeight != null ? state.levelingFootHeight : 65, isIn ? 2 : 0, 5, 0.25);
    setNum('inpCastorH', state.castorHeight != null ? state.castorHeight : 135, isIn ? 2 : 0, 5, 0.25);
    if ($('fieldLevelingH')) $('fieldLevelingH').style.opacity = footMode === 'castor' ? '0.45' : '1';
    if ($('fieldCastorH')) $('fieldCastorH').style.opacity = footMode === 'leveling' ? '0.45' : '1';
    const isCombo = footMode === 'combo';
    $('comboLiftBox').style.display = isCombo ? 'block' : 'none';
    document.querySelectorAll('#comboLiftSwitcher .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.lift === (state.comboLiftMode || 'feet'));
    });

    // 3D Viz
    $('rngExploded').value = state.exploded;
    $('valExploded').textContent = `${state.exploded}%`;
    $('chkShowDims').checked = !!state.showDimensions;
    $('chkRenderHoles3D').checked = !!state.renderHoles3D;
    $('chkHighlight3D').checked = !!state.highlightParts3D;

    // Portrait Sheet Nesting Format, Custom Stock Inventory & Cutting Gap
    const activeFmt = state.sheetFormat || 'auto';
    document.querySelectorAll('#sheetFormatPresets .preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.sheet === activeFmt);
    });
    if ($('btnSheetCustomStock')) {
      $('btnSheetCustomStock').classList.toggle('active', activeFmt === 'custom');
    }
    if ($('customSheetsBox')) {
      $('customSheetsBox').style.display = activeFmt === 'custom' ? 'block' : 'none';
    }
    renderCustomSheetsList();
    const gapEl = $('inpNestGap');
    if (gapEl) gapEl.value = String(state.nestGap != null ? state.nestGap : 8);
    const edgeEl = $('inpSheetEdgeMargin');
    if (edgeEl) edgeEl.value = String(state.sheetEdgeMargin != null ? state.sheetEdgeMargin : 0);

    // Tube Laser Nesting controls (3 m / 6 m + 30 cm chuck dead zone)
    const activeBar = state.tubeBarFormat || 'auto';
    document.querySelectorAll('#tubeBarPresets .preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.bar === activeBar);
    });
    if ($('inpTubeDeadZone')) $('inpTubeDeadZone').value = String(state.tubeDeadZone != null ? state.tubeDeadZone : 300);
    if ($('inpTubeKerf')) $('inpTubeKerf').value = String(state.tubeKerf != null ? state.tubeKerf : 0);

    updateDynamicReadouts();
  }

  function updateDynamicReadouts() {
    const u = state.unit;
    const uLbl = I18N.unitLabel(u);
    const dec = u === 'inch' ? 3 : 0;

    $('maxClearanceHint').textContent = t('maxClearance', I18N.fmtNum(2.5, u, u === 'inch' ? 3 : 1), uLbl);

    $('gridSummaryText').textContent = t(
      'gridSummary',
      I18N.fmtNum(state.holeDiameter, u, u === 'inch' ? 3 : 1),
      I18N.fmtNum(state.pitch, u, dec),
      I18N.fmtNum(state.margin, u, dec),
      uLbl
    );

    // Pattern contextual note (Siegmund Diagonal / Staggered)
    const patNote = $('patternNote');
    if (state.holePattern === 'diagonal') {
      const diagPitch = (Number(state.pitch) || 50) * Math.SQRT1_2;
      patNote.textContent = t(
        'diagonalNote',
        I18N.fmtNum(state.pitch, u, dec),
        I18N.fmtNum(diagPitch, u, u === 'inch' ? 2 : 1),
        uLbl
      );
      patNote.style.display = 'block';
    } else if (state.holePattern === 'staggered') {
      patNote.textContent = t('staggeredNote');
      patNote.style.display = 'block';
    } else {
      patNote.style.display = 'none';
    }

    // Live thickness-scaled tab recess & 45° weld chamfer readout
    if ($('tabWeldPrepHint')) {
      const tVal = Math.max(2, Math.min(30, Number(state.metalThickness) || 8));
      const rec = Math.round(Math.max(0.8, Math.min(4.0, tVal * 0.25)) * 10) / 10;
      const prot = Math.round(Math.max(tVal * 0.55, tVal - rec) * 10) / 10;
      const ch = Math.round(Math.max(0.6, Math.min(3.5, tVal * 0.20, prot * 0.42)) * 10) / 10;
      const dW = u === 'inch' ? 3 : 1;
      $('tabWeldPrepHint').textContent = t(
        'tabWeldPrepSummary',
        I18N.fmtNum(tVal, u, dec),
        I18N.fmtNum(rec, u, dW),
        I18N.fmtNum(prot, u, dW),
        I18N.fmtNum(ch, u, dW),
        uLbl
      );
    }

    // Leg plate tube cutout live summary + optimal leg span readout (default 0.2 mm/side, Admin-configurable)
    const tw = Number(state.legTubeW) || 80;
    const td = Number(state.legTubeD) || 80;
    const tol = Math.max(0, Math.min(10, state.legTubeTolerance != null ? Number(state.legTubeTolerance) : 0.4));
    const tolPerSide = Math.round((tol / 2) * 100) / 100;
    const dTol = u === 'inch' ? 3 : 2;
    const effPl = currentModel && currentModel.dims ? currentModel.dims.legPlateSize : (Number(state.legPlateSize) || 160);
    $('legCutoutSummaryText').textContent = t(
      'legCutoutSummary',
      I18N.fmtNum(tw + tol, u, dTol),
      I18N.fmtNum(td + tol, u, dTol),
      I18N.fmtNum(tw, u, dec),
      I18N.fmtNum(td, u, dec),
      I18N.fmtNum(tolPerSide, u, dTol),
      I18N.fmtDim(effPl, u),
      uLbl
    );

    const lpSize = Math.max(Math.max(tw + tol, td + tol) + 30, Number(state.legPlateSize) || 160);
    const tMm = Number(state.metalThickness) || 8;
    const recPairs = Geometry.recommendLegPairs(state.length, tMm, state.skirtHeight, lpSize);
    const maxPairs = Math.max(2, Math.min(6, Math.floor((state.length - 2 * tMm) / (lpSize + 60))));
    const actPairs = Math.max(2, Math.min(maxPairs, state.legAutoMode ? recPairs : (parseInt(state.legPairs, 10) || 2)));

    const recRowsW = Geometry.recommendLegPairs(state.width, tMm, state.skirtHeight, lpSize);
    const maxRowsW = Math.max(2, Math.min(6, Math.floor((state.width - 2 * tMm) / (lpSize + 60))));
    const actRowsW = Math.max(2, Math.min(maxRowsW, state.legAutoMode ? recRowsW : (parseInt(state.legRowsW, 10) || 2)));

    const totalLegs = actPairs * actRowsW;
    const recLegs = recPairs * recRowsW;
    const cornerX = Math.max(0, state.length / 2 - tMm - lpSize / 2);
    const cornerY = Math.max(0, state.width / 2 - tMm - lpSize / 2);
    const maxSpanXMm = Math.round((2 * cornerX) / Math.max(1, actPairs - 1));
    const maxSpanYMm = Math.round((2 * cornerY) / Math.max(1, actRowsW - 1));

    $('valLegCount').textContent = `${totalLegs} ${t('pcs')} (${actPairs}×${actRowsW})`;
    if ($('valLegColsL')) $('valLegColsL').textContent = `${actPairs} ${state.legAutoMode ? '(auto)' : ''}`.trim();
    if ($('valLegRowsW')) $('valLegRowsW').textContent = `${actRowsW} ${state.legAutoMode ? '(auto)' : ''}`.trim();
    $('btnLegMinus').disabled = actPairs <= 2;
    $('btnLegPlus').disabled = actPairs >= maxPairs;
    if ($('btnLegWMinus')) $('btnLegWMinus').disabled = actRowsW <= 2;
    if ($('btnLegWPlus')) $('btnLegWPlus').disabled = actRowsW >= maxRowsW;
    $('btnLegAuto').classList.toggle('active-auto', !!state.legAutoMode);

    // Per-axis Long & Short Rib counts readout & stepper bounds
    if (currentModel && currentModel.ribPositions && $('valLongRibCount')) {
      const rp = currentModel.ribPositions;
      const nL = rp.longRibYs ? rp.longRibYs.length : 0;
      const nS = rp.shortRibXs ? rp.shortRibXs.length : 0;
      const maxL = rp.maxLongRibs != null ? rp.maxLongRibs : 12;
      const maxS = rp.maxShortRibs != null ? rp.maxShortRibs : 18;
      const bothAuto = state.longRibAuto !== false && state.shortRibAuto !== false;

      $('valLongRibCount').textContent = `${nL} ${t('pcs')}${state.longRibAuto === false ? '' : ' (auto)'}`;
      $('valShortRibCount').textContent = `${nS} ${t('pcs')}${state.shortRibAuto === false ? '' : ' (auto)'}`;
      $('btnLongRibMinus').disabled = nL <= 0;
      $('btnLongRibPlus').disabled = nL >= maxL;
      $('btnShortRibMinus').disabled = nS <= 0;
      $('btnShortRibPlus').disabled = nS >= maxS;
      $('btnRibsAuto').classList.toggle('active-auto', bothAuto);
      if ($('ribCountHint')) {
        $('ribCountHint').textContent = bothAuto
          ? t('ribCountHintAuto', nL, nS)
          : t('ribCountHintManual', nL, nS);
      }
    }

    const spanEl = $('legSpanHint');
    const underSupported = actPairs < recPairs || actRowsW < recRowsW;
    spanEl.className = underSupported ? 'leg-span-hint warn' : 'leg-span-hint ok';
    spanEl.textContent = t(
      'legSpanHint',
      underSupported,
      recLegs,
      recPairs,
      recRowsW,
      I18N.fmtDim(maxSpanXMm, u),
      I18N.fmtDim(maxSpanYMm, u),
      uLbl
    );

    // Leg Tube Cut-List summary
    const footType = state.legFootType || 'combo';
    const footLbl = footType === 'castor'
      ? t('footCastor')
      : (footType === 'combo' ? t('footCombo') : t('footLeveling'));
    const cutLen = currentModel && currentModel.dims ? currentModel.dims.legTubeCutLength : 715;
    $('legCutListText').textContent = t(
      'legCutListSummary',
      totalLegs,
      Math.round(tw),
      Math.round(td),
      state.legTubeWall || 4,
      I18N.fmtDim(cutLen, u),
      footLbl,
      uLbl
    );
  }

  // ==========================================================================
  // Rebuild Model & Update 2D, 3D, Production Stats
  // ==========================================================================
  function scheduleRebuild(immediate) {
    clearTimeout(rebuildTimer);
    if (immediate) {
      rebuildAll();
    } else {
      rebuildTimer = setTimeout(rebuildAll, 45);
    }
  }

  function rebuildAll(forceFit2D) {
    currentModel = Geometry.generateModel(state);

    // Update 2D Viewport & Tube Laser Nesting Viewport
    view2d.render(currentModel, !!forceFit2D);
    if (viewTubes) viewTubes.render(currentModel);

    // Update 2D Bounding Box button
    const u = state.unit;
    const uLbl = I18N.unitLabel(u);
    const nst = currentModel.nesting;
    const bw = I18N.fmtDim(currentModel.layoutBounds.width, u);
    const bh = I18N.fmtDim(currentModel.layoutBounds.height, u);
    $('layoutBoundsText').textContent = nst && nst.totalSheets > 0
      ? `${nst.totalSheets}× lim • ${nst.utilizationPct.toFixed(1)}%`
      : `${bw} × ${bh} ${uLbl}`;

    // Update Production Estimate Card
    const m = currentModel.metrics;
    $('statWeight').textContent = I18N.fmtWeight(m.totalWeightKg, u);
    $('statCutLen').textContent = I18N.fmtLengthLong(m.totalCutLengthMm, u);
    $('statHoles').textContent = String(m.totalHolesCount);
    $('statEngrave').textContent = I18N.fmtLengthLong(m.totalEngraveMm, u);

    // Portrait Nesting Summary & Fit Status
    const nestBox = $('sheetNestSummary');
    if (nestBox && nst) {
      if (nst.totalSheets > 0) {
        nestBox.textContent = t(
          'nestSummaryLine',
          nst.totalSheets,
          nst.formatSummary,
          nst.totalSheetAreaM2.toFixed(2),
          nst.utilizationPct.toFixed(1),
          nst.scrapPct.toFixed(1)
        );
      } else {
        nestBox.textContent = '—';
      }
    }

    const stEl = $('sheetStatus');
    if (m.nonFittingParts.length === 0) {
      stEl.className = 'sheet-status ok';
      stEl.textContent = `✓ ${t('allPartsFit')}`;
    } else if (nst && nst.isCustomStock) {
      stEl.className = 'sheet-status warn';
      stEl.textContent = `⚠ ${t('notEnoughStock', nst.unplacedCount || m.nonFittingParts.length)}`;
    } else {
      stEl.className = 'sheet-status warn';
      const names = m.nonFittingParts
        .map(p => `${p.codeName} (${I18N.fmtDim(p.width, u)}×${I18N.fmtDim(p.height, u)})`)
        .join(', ');
      stEl.textContent = `⚠ ${t('doesNotFit')} ${names}`;
    }

    // Tube Laser Nesting sidebar summary
    const tnBox = $('tubeNestCardBox');
    const tnSum = $('tubeNestSummary');
    const tn = currentModel.tubeNesting;
    if (tnBox && tnSum) {
      tnBox.style.display = currentModel.dims.enableLegs ? 'block' : 'none';
      if (tn && tn.totalBars > 0) {
        tnSum.textContent = t(
          'tubeSummaryLine',
          tn.formatSummary,
          tn.totalStockM.toFixed(1),
          tn.utilizationPct.toFixed(1),
          (tn.deadZoneMm / 10).toFixed(0),
          Math.round(tn.totalRemnantMm)
        );
      } else {
        tnSum.textContent = '—';
      }
    }

    // BOM Table (Table sheet parts + square leg tubes; Accessories shown in their own dedicated table!)
    const tbody = $('bomTableBody');
    tbody.innerHTML = '';
    const tblParts = currentModel.tableParts || currentModel.parts.filter(p => !p.isAccessory);
    for (const p of tblParts) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.codeName}</td>
        <td>×${p.qty}</td>
        <td>${I18N.fmtDim(p.width, u)}×${I18N.fmtDim(p.height, u)}</td>
        <td>${I18N.fmtWeight(p.totalWeightKg, u)}</td>
      `;
      tbody.appendChild(tr);
    }
    if (currentModel.dims.enableLegs) {
      const d = currentModel.dims;
      const trTube = document.createElement('tr');
      trTube.innerHTML = `
        <td>CIJEV ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall}</td>
        <td>×${d.totalLegsCount}</td>
        <td>L=${I18N.fmtDim(d.legTubeCutLength, u)}</td>
        <td>${I18N.fmtWeight(currentModel.metrics.legTubesTotalWeightKg, u)}</td>
      `;
      tbody.appendChild(trTube);
    }

    // Dedicated Accessories BOM Table inside Production Estimate
    const accDet = $('accBomDetails');
    const accTbody = $('accBomTableBody');
    const accInfo = currentModel.accessories;
    if (accDet && accTbody && accInfo) {
      const selAcc = (accInfo.catalogDetails || []).filter(a => a.qty > 0);
      if (selAcc.length > 0) {
        accDet.style.display = 'block';
        $('accBomSummary').textContent = `${t('accBomToggle')} (${accInfo.totalToolCount} ${t('pcs')}, ${accInfo.totalLaserParts} laser dij.)`;
        accTbody.innerHTML = '';
        for (const a of selAcc) {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td>[${a.code}] ${state.lang === 'en' ? a.nameEn : a.nameHr}</td>
            <td>×${a.qty}</td>
            <td>${a.dimsText}</td>
            <td>${I18N.fmtWeight(a.totalWeightKg, u)}</td>
          `;
          accTbody.appendChild(tr);
        }
      } else {
        accDet.style.display = 'none';
      }
    }

    // Live Auto-Slicing T-Lock status banner (shown whenever oversized table auto-slices into interlocking tiles)
    const sliceBanner = $('autoSliceBanner');
    if (sliceBanner) {
      const sl = currentModel.slicing;
      if (sl && sl.isSliced) {
        const isEn = state.lang === 'en';
        const d = currentModel.dims;
        sliceBanner.style.display = 'block';
        sliceBanner.textContent = isEn
          ? `⚡ Auto T-Lock Slicing (${sl.topNx}×${sl.topNy} top tiles, clearance ${d.c} mm): split strictly between holes so every piece locks in X/Y and nests onto steel sheets.`
          : `⚡ Auto T-lock podjela (${sl.topNx}×${sl.topNy} gornje ploče, zazor ${d.c} mm): podijeljeno između rupa tako da se dijelovi ukliknu bez pomaka u X/Y i stanu na limove.`;
      } else {
        sliceBanner.style.display = 'none';
      }
    }

    // Recalculate Live Client Quote, Leg Alignment Readout & Admin Profit KPIs
    updateDynamicReadouts();
    updateQuoteDisplay();

    // Update 3D Assembly (rebuild immediately if in 3D mode, or mark dirty)
    if (state.viewMode === '3d') {
      view3d.buildAssembly(currentModel, !hasInitial3D);
      hasInitial3D = true;
    } else {
      view3d._dirty = true;
    }
  }

  // ==========================================================================
  // Live Quote & Admin Cost/Profit Update
  // ==========================================================================
  function updateQuoteDisplay() {
    if (!currentModel) return;
    state.buildOption = 'kit';
    currentQuote = Pricing.calculateQuote(currentModel, pricingCfg, 'kit');
    const q = currentQuote;

    document.querySelectorAll('#buildOptionSwitcher .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.build === q.buildOption);
    });

    const hasVat = (Number(q.vatPct) || 0) > 0;
    if ($('qNetRow')) $('qNetRow').style.display = hasVat ? 'flex' : 'none';
    if ($('qVatRow')) $('qVatRow').style.display = hasVat ? 'flex' : 'none';
    if ($('qVatExemptRow')) $('qVatExemptRow').style.display = hasVat ? 'none' : 'flex';
    if ($('qVatExemptNote')) {
      $('qVatExemptNote').textContent = state.lang === 'en'
        ? 'VAT not charged (not in the VAT system)'
        : 'PDV nije obračunat (nismo u sustavu PDV-a)';
    }
    $('qPriceNet').textContent = Pricing.fmtEur(q.priceNet, q.currency);
    $('qVatLabel').textContent = state.lang === 'en' ? `VAT (${q.vatPct}%)` : `PDV (${q.vatPct}%)`;
    $('qVatAmount').textContent = Pricing.fmtEur(q.vatAmount, q.currency);
    $('qPriceGross').textContent = Pricing.fmtEur(q.priceGross, q.currency);
    $('qDelivery').textContent = q.deliveryEstimate;
    $('footerPriceGross').textContent = Pricing.fmtEur(q.priceGross, q.currency);
    if ($('fabPriceGross')) {
      $('fabPriceGross').textContent = Pricing.fmtEur(q.priceGross, q.currency);
    }

    // Update live priced badges with EXACT real total price delta (material + laser + CAD + VAT)
    // so every checkbox badge matches the exact Euro change in Ukupna cijena ponude down to the cent!
    const exactDeltas = Pricing.calculateOptionDeltas
      ? Pricing.calculateOptionDeltas(currentModel, q, pricingCfg)
      : (q.optionFeesGross || {});
    const fmtOpt = (val, active) => {
      const num = Number(val) || 0;
      const sign = num < -0.005 ? '−' : '+';
      const absFormatted = Math.abs(num).toLocaleString('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const base = `${sign}${absFormatted} ${q.currency || '€'}`;
      return active ? `✓ ${base}` : base;
    };
    const setBadge = (id, active, val) => {
      const el = $(id);
      if (!el) return;
      el.textContent = fmtOpt(val, active);
      el.classList.toggle('is-active', !!active);
    };
    setBadge('badgeOptSkirtHoles', !!state.enableSkirtHoles, exactDeltas.skirtHoles);
    setBadge('badgeOptEngraving',  !!state.enableEngraving,  exactDeltas.engraving);
    setBadge('badgeOptRibs',       !!state.enableRibs,       exactDeltas.ribs);
    setBadge('badgeOptRibTruss',   !!(state.enableRibs && state.enableRibTruss), exactDeltas.ribTruss);
    setBadge('badgeOptRelief',     !!state.enableRelief,     exactDeltas.relief);
    setBadge('badgeOptLegPlates',  !!(state.enableLegPlates || state.enableLegs), exactDeltas.legPlates);

    const isEnLang = state.lang === 'en';
    if ($('skirtHolesBox')) {
      const longPs = currentModel.parts.filter(p => p.id === 'long' || p.sliceGroup === 'long');
      const shortPs = currentModel.parts.filter(p => p.id === 'short' || p.sliceGroup === 'short');
      const skHoles = [...longPs, ...shortPs].reduce((acc, p) => acc + p.holes.length * p.qty, 0);
      $('skirtHolesBox').textContent = isEnLang
        ? `✓ ${skHoles} side holes added (Ø${currentModel.cfg.holeDiameter} / ${currentModel.cfg.pitch} mm pitch) — included in quote.`
        : `✓ Dodano ${skHoles} bočnih rupa (Ø${currentModel.cfg.holeDiameter} / korak ${currentModel.cfg.pitch} mm) — obračunato u ponudi.`;
    }
    if ($('engravingBox')) {
      $('engravingBox').textContent = isEnLang
        ? `✓ Grid engraving between cells (${q.tableEngraveLengthM.toFixed(1)} m laser marking) — included in quote.`
        : `✓ Graviranje mreže između ćelija (${q.tableEngraveLengthM.toFixed(1)} m laserske gravure) — obračunato u ponudi.`;
    }
    if ($('ribTrussBox')) {
      $('ribTrussBox').textContent = isEnLang
        ? '✓ Triangular Warren-truss cutouts enabled on internal ribs — laser machining included in quote.'
        : '✓ Trokutasti rešetkasti prorezi uključeni na unutarnjim rebrima — laserska obrada obračunata u ponudi.';
    }

    // Accessories row in sidebar quote card
    const qAccRow = $('qAccRow');
    if (qAccRow) {
      if (q.accessoriesCount > 0) {
        qAccRow.style.display = 'flex';
        $('qAccLabel').textContent = state.lang === 'en'
          ? `Clamping tools (${q.accessoriesCount} pcs${hasVat ? ', incl. VAT' : ''})`
          : `Alati za pričvršćivanje (${q.accessoriesCount} kom${hasVat ? ', s PDV' : ''})`;
        $('qAccAmount').textContent = Pricing.fmtEur(q.accessoriesPriceGross, q.currency);
      } else {
        qAccRow.style.display = 'none';
      }
    }

    renderAccessoriesUI();

    if (adminUnlocked) {
      updateAdminKpis();
    }
  }

  function syncAccOrderWithQty(toolId, cur, next) {
    if (!Array.isArray(state.accOrder)) {
      state.accOrder = [];
      const Acc = global.WTG && global.WTG.Accessories;
      const cat = (Acc && Acc.CATALOG) || [];
      for (const m of cat) {
        const q = Math.max(0, parseInt((state.accessories && state.accessories[m.id]) || 0, 10) || 0);
        for (let i = 0; i < q; i++) state.accOrder.push(m.id);
      }
    }
    if (next > cur) {
      for (let i = 0; i < next - cur; i++) state.accOrder.push(toolId);
    } else if (next < cur) {
      let rem = cur - next;
      for (let i = state.accOrder.length - 1; i >= 0 && rem > 0; i--) {
        if (state.accOrder[i] === toolId) {
          state.accOrder.splice(i, 1);
          rem--;
        }
      }
    }
  }

  function setAccessoryQty(toolId, deltaOrExact, isExact) {
    if (!state.accessories || typeof state.accessories !== 'object') {
      state.accessories = {};
    }
    const cur = Math.max(0, parseInt(state.accessories[toolId], 10) || 0);
    const next = isExact ? Math.max(0, Math.min(50, parseInt(deltaOrExact, 10) || 0)) : Math.max(0, Math.min(50, cur + deltaOrExact));
    syncAccOrderWithQty(toolId, cur, next);
    state.accessories[toolId] = next;
    scheduleRebuild(true);
  }

  function renderCustomSheetsList() {
    const listEl = $('customSheetsList');
    if (!listEl) return;
    if (!Array.isArray(state.customSheets) || state.customSheets.length === 0) {
      state.customSheets = [
        { w: 1000, h: 2000, qty: 2 },
        { w: 1250, h: 2500, qty: 2 },
        { w: 1500, h: 3000, qty: 1 },
      ];
    }
    listEl.innerHTML = '';
    state.customSheets.forEach((row, idx) => {
      const div = document.createElement('div');
      div.className = 'cs-row';
      div.innerHTML = `
        <input type="number" class="cs-dim-inp" data-cs-w="${idx}" value="${Math.round(row.w)}" min="200" max="6000" step="50" title="Širina (mm)" />
        <span class="cs-x">×</span>
        <input type="number" class="cs-dim-inp" data-cs-h="${idx}" value="${Math.round(row.h)}" min="200" max="6000" step="50" title="Visina (mm)" />
        <input type="number" class="cs-qty-inp" data-cs-q="${idx}" value="${row.qty}" min="0" max="30" step="1" title="Broj komada na zalihi" />
        <button type="button" class="cs-del-btn" data-cs-del="${idx}" title="Ukloni">×</button>
      `;
      listEl.appendChild(div);
    });
  }

  function applyAccessoryPackage(pkgId) {
    const Acc = global.WTG && global.WTG.Accessories;
    if (!Acc || !Acc.PACKAGES[pkgId]) return;
    const next = Acc.getDefaultQuantities();
    const items = Acc.PACKAGES[pkgId].items || {};
    const order = [];
    for (const m of (Acc.CATALOG || [])) {
      const q = Math.max(0, parseInt(items[m.id], 10) || 0);
      if (q > 0) {
        next[m.id] = q;
        for (let i = 0; i < q; i++) order.push(m.id);
      }
    }
    state.accessories = next;
    state.accOrder = order;
    rebuildAll(true);
  }

  function renderAccessoriesUI() {
    if (!currentModel || !currentQuote) return;
    const q = currentQuote;
    const acc = currentModel.accessories || { activePackage: 'none', totalToolCount: 0, totalLaserParts: 0 };
    const isEn = state.lang === 'en';
    const d = currentModel.dims;

    document.querySelectorAll('#accPackagePresets .preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pkg === acc.activePackage);
    });
    document.querySelectorAll('#modalAccPkgGrid .acc-pkg-card').forEach(b => {
      b.classList.toggle('active', b.dataset.pkg === acc.activePackage);
    });

    const pkgPrices = q.packagePricesGross || {};
    for (const pk of ['none', 'starter', 'pro', 'master']) {
      const el = $(`pkgPrice_${pk}`);
      if (el) el.textContent = Pricing.fmtEur(pkgPrices[pk] || 0, q.currency);
    }

    const specHint = $('accSpecHint');
    if (specHint) {
      specHint.textContent = isEn
        ? `100% flat-laser-cut sheet (t=${d.t} mm, 0 bends, 50 mm modular standard!) — all tools interlock via tab-and-slot + side-mount bench vice bracket.`
        : `100% ravno rezani lim (t=${d.t} mm, 0 savijanja, 50 mm standard!) — čisti zupci-utori bez savijanja + bočni konzolni nosač za moršu.`;
    }

    const badge = $('accCountBadge');
    if (badge) badge.textContent = `${q.accessoriesCount} ${t('pcs')}`;
    const infoEl = $('accSummaryInfo');
    const priceEl = $('accSummaryPrice');
    if (infoEl && priceEl) {
      if (q.accessoriesCount > 0) {
        infoEl.textContent = isEn
          ? `${q.accessoriesCount} tools (${q.accessoriesLaserParts} laser parts) • ${q.accessoriesWeightKg.toFixed(1)} kg`
          : `${q.accessoriesCount} alata (${q.accessoriesLaserParts} laser dij.) • ${q.accessoriesWeightKg.toFixed(1)} kg`;
        priceEl.textContent = `+${Pricing.fmtEur(q.accessoriesPriceGross, q.currency)}`;
      } else {
        infoEl.textContent = isEn
          ? 'Pick a package or add individual tools'
          : 'Odaberite paket ili dodajte pojedinačne alate';
        priceEl.textContent = Pricing.fmtEur(0, q.currency);
      }
    }

    const tierLabel = (tier) => {
      if (tier === 'innovative') return isEn ? 'Innovation' : 'Inovacija';
      if (tier === 'vice') return isEn ? 'Vice Mount' : 'Morša';
      if (tier === 'simple') return isEn ? 'Essential' : 'Osnovni';
      return '3D spoj';
    };

    const allItems = q.accessoriesBreakdown || [];
    const catTotals = { standard: 0, advanced: 0, precision: 0, all: 0 };
    const catCounts = { standard: 0, advanced: 0, precision: 0, all: allItems.length };
    for (const it of allItems) {
      const cat = it.category || 'standard';
      catCounts[cat] = (catCounts[cat] || 0) + 1;
      catTotals[cat] = (catTotals[cat] || 0) + (it.qty || 0);
      catTotals.all += (it.qty || 0);
    }

    // Update sidebar & modal category tab badges + active states
    for (const catKey of ['standard', 'advanced', 'precision']) {
      const qtyInCat = catTotals[catKey] || 0;
      const sbBadge = $(`accCatBadge_${catKey}`);
      if (sbBadge) {
        sbBadge.textContent = qtyInCat > 0 ? `${qtyInCat} kom` : `${catCounts[catKey]}`;
        sbBadge.classList.toggle('has-selected', qtyInCat > 0);
      }
      const mBadge = $(`modalCatBadge_${catKey}`);
      if (mBadge) {
        mBadge.textContent = qtyInCat > 0 ? `${qtyInCat} kom` : `${catCounts[catKey]}`;
        mBadge.classList.toggle('has-selected', qtyInCat > 0);
      }
    }
    const mAllBadge = $('modalCatBadge_all');
    if (mAllBadge) {
      mAllBadge.textContent = catTotals.all > 0 ? `${catTotals.all} kom` : `${catCounts.all}`;
      mAllBadge.classList.toggle('has-selected', catTotals.all > 0);
    }

    document.querySelectorAll('#accSidebarTabs .acc-cat-tab').forEach(b => {
      const isActive = b.dataset.accCat === accSidebarTab;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('#modalAccCatTabs .acc-cat-tab').forEach(b => {
      const isActive = b.dataset.modalCat === accModalTab;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    // Sidebar unlocked category drawer
    const drawer = $('sidebarAccDrawer');
    if (drawer) {
      if (accSidebarTab) {
        drawer.style.display = 'block';
        const cats = (global.WTG && global.WTG.Accessories && global.WTG.Accessories.CATEGORIES) || [];
        const catMeta = cats.find(c => c.id === accSidebarTab);
        if ($('sidebarAccCatTitle') && catMeta) $('sidebarAccCatTitle').textContent = isEn ? catMeta.nameEn : catMeta.nameHr;
        if ($('sidebarAccCatDesc') && catMeta) $('sidebarAccCatDesc').textContent = isEn ? catMeta.descEn : catMeta.descHr;
      } else {
        drawer.style.display = 'none';
      }
    }

    const sidebarItems = accSidebarTab ? allItems.filter(it => (it.category || 'standard') === accSidebarTab) : [];
    const modalItems = accModalTab === 'all' ? allItems : allItems.filter(it => (it.category || 'standard') === accModalTab);

    // Ensure accPreviewToolId belongs to the currently visible list (when a tab is open)
    const modalOpen = $('accessoriesModal') && $('accessoriesModal').style.display !== 'none';
    const activeVisibleItems = modalOpen ? modalItems : (accSidebarTab ? sidebarItems : allItems);
    if (activeVisibleItems.length > 0 && !activeVisibleItems.some(it => it.id === accPreviewToolId)) {
      accPreviewToolId = activeVisibleItems[0].id;
    }

    const miniTbody = $('sidebarAccTableBody');
    if (miniTbody) {
      miniTbody.innerHTML = '';
      for (const item of sidebarItems) {
        const tr = document.createElement('tr');
        const classes = [];
        if (item.qty > 0) classes.push('has-qty');
        if (item.id === accPreviewToolId) classes.push('is-preview');
        tr.className = classes.join(' ');
        tr.dataset.accPreview = item.id;
        const tag = `<span class="acc-tag ${item.kind === '3d' ? 'acc-tag-3d' : 'acc-tag-flat'}">${tierLabel(item.tier)}</span>`;
        tr.innerHTML = `
          <td>
            <div class="acc-mini-name"><strong>${item.code}</strong> ${isEn ? item.nameEn : item.nameHr}${tag}</div>
            <div class="acc-mini-sub">${item.dimsText} • ${Pricing.fmtEur(item.unitPriceGross, q.currency)}</div>
          </td>
          <td style="text-align:right;white-space:nowrap;">
            <div class="acc-qty-ctrl">
              <button type="button" class="acc-qty-btn" data-acc-dec="${item.id}" title="-1">−</button>
              <span class="acc-qty-val">${item.qty}</span>
              <button type="button" class="acc-qty-btn" data-acc-inc="${item.id}" title="+1">+</button>
            </div>
          </td>
        `;
        miniTbody.appendChild(tr);
      }
    }

    const modalSub = $('accModalSub');
    if (modalSub) {
      modalSub.textContent = isEn
        ? `100% flat-sheet tab-and-slot (0 bends) using table thickness t=${d.t} mm, clearance ${d.c} mm & ${currentModel.cfg.fixturePreset} (Ø${currentModel.cfg.holeDiameter}) holes.`
        : `100% ravno rezani limovi sa zupcima i utorima (0 savijanja) za t=${d.t} mm, zazor ${d.c} mm i ${currentModel.cfg.fixturePreset} (Ø${currentModel.cfg.holeDiameter}) rupe.`;
    }
    const fullTbody = $('modalAccTableBody');
    if (fullTbody) {
      fullTbody.innerHTML = '';
      for (const item of modalItems) {
        const tr = document.createElement('tr');
        const classes = [];
        if (item.qty > 0) classes.push('has-qty');
        if (item.id === accPreviewToolId) classes.push('is-preview');
        tr.className = classes.join(' ');
        tr.dataset.accPreview = item.id;
        const tag = item.kind === '3d'
          ? `<span class="acc-tag acc-tag-3d">${tierLabel(item.tier)} · ${item.subPartsPerTool} dij.</span>`
          : `<span class="acc-tag acc-tag-flat">${tierLabel(item.tier)} · 1 dio</span>`;
        tr.innerHTML = `
          <td><strong>${item.code}</strong></td>
          <td>
            <div class="acc-modal-item-name"><strong>${isEn ? item.nameEn : item.nameHr}</strong> ${tag}</div>
            <div class="acc-mini-sub">${item.dimsText} • ${item.unitWeightKg.toFixed(2)} kg</div>
          </td>
          <td class="num">${Pricing.fmtEur(item.unitPriceGross, q.currency)}</td>
          <td class="ctr">
            <div class="acc-qty-ctrl">
              <button type="button" class="acc-qty-btn" data-acc-dec="${item.id}">−</button>
              <span class="acc-qty-val">${item.qty}</span>
              <button type="button" class="acc-qty-btn" data-acc-inc="${item.id}">+</button>
            </div>
          </td>
          <td class="num"><strong>${Pricing.fmtEur(item.linePriceGross, q.currency)}</strong></td>
        `;
        fullTbody.appendChild(tr);
      }
    }
    const modalTotals = $('modalAccTotals');
    if (modalTotals) {
      const mHasVat = (Number(q.vatPct) || 0) > 0;
      modalTotals.textContent = isEn
        ? `Total: ${q.accessoriesCount} tools (${q.accessoriesLaserParts} laser parts) • ${q.accessoriesWeightKg.toFixed(1)} kg • ${Pricing.fmtEur(q.accessoriesPriceGross, q.currency)}${mHasVat ? ' (incl. VAT)' : ''}`
        : `Ukupno: ${q.accessoriesCount} alata (${q.accessoriesLaserParts} laser dijelova) • ${q.accessoriesWeightKg.toFixed(1)} kg • ${Pricing.fmtEur(q.accessoriesPriceGross, q.currency)}${mHasVat ? ' (s PDV-om)' : ''}`;
    }

    // Update 3D Tool Preview overlays, spec card & WebGL stage
    syncToolPreviewUI(true);
  }

  function ensureToolPreview3D(hostEl) {
    if (!ToolPreview3D || !hostEl) return null;
    if (!toolPreview3D) {
      toolPreview3D = new ToolPreview3D(hostEl);
      toolPreview3D.setTheme(state.theme !== 'light');
      toolPreview3D.setExploded(accPreviewExploded);
    } else {
      toolPreview3D.attach(hostEl);
    }
    return toolPreview3D;
  }

  function syncToolPreviewUI(preserveCamera) {
    if (!currentModel || !currentQuote) return;
    const isEn = state.lang === 'en';
    const q = currentQuote;
    const catalogDetails = (currentModel.accessories && currentModel.accessories.catalogDetails) || [];
    const breakdown = q.accessoriesBreakdown || [];
    const detail = catalogDetails.find(c => c.id === accPreviewToolId) || catalogDetails[0];
    const priceItem = breakdown.find(b => b.id === (detail && detail.id)) || breakdown[0];
    if (!detail || !priceItem) return;

    const shortTitle = `${detail.code} · ${isEn ? detail.nameEn : detail.nameHr}`;
    const metaTxt = `${detail.subPartsPerTool} ${isEn ? 'pcs' : 'dij.'} · ${detail.unitWeightKg.toFixed(2)} kg`;
    const expLabel = accPreviewExploded ? t('accAssembleBtn') : t('accExplodeBtn');

    if ($('sidebarAccPreviewTitle')) $('sidebarAccPreviewTitle').textContent = shortTitle;
    if ($('sidebarAccPreviewMeta')) $('sidebarAccPreviewMeta').textContent = metaTxt;
    if ($('modalAccPreviewTitle')) $('modalAccPreviewTitle').textContent = shortTitle;
    if ($('modalAccPreviewMeta')) $('modalAccPreviewMeta').textContent = metaTxt;

    for (const btnId of ['btnSidebarAccExplode', 'btnModalAccExplode']) {
      const b = $(btnId);
      if (b) {
        b.textContent = expLabel;
        b.classList.toggle('active', accPreviewExploded);
      }
    }

    // Update modal right-side spec card
    if ($('modalAccSpecName')) $('modalAccSpecName').textContent = shortTitle;
    if ($('modalAccSpecDims')) $('modalAccSpecDims').textContent = detail.dimsText;
    if ($('modalAccSpecPrice')) $('modalAccSpecPrice').textContent = Pricing.fmtEur(priceItem.unitPriceGross, q.currency);
    if ($('modalAccSpecDesc')) $('modalAccSpecDesc').textContent = isEn ? detail.funcEn : detail.funcHr;
    if ($('modalAccSpecWeight')) {
      $('modalAccSpecWeight').textContent = isEn
        ? `${detail.subPartsPerTool} laser parts • ${detail.unitWeightKg.toFixed(2)} kg / pc • t=${currentModel.dims.t} mm`
        : `${detail.subPartsPerTool} laser dijelova • ${detail.unitWeightKg.toFixed(2)} kg / kom • t=${currentModel.dims.t} mm`;
    }
    if ($('modalPreviewQtyVal')) $('modalPreviewQtyVal').textContent = String(priceItem.qty || 0);

    // Dock the single shared ToolPreview3D WebGL stage into whichever host is currently visible!
    const modalOpen = $('accessoriesModal') && $('accessoriesModal').style.display !== 'none';
    const hostEl = modalOpen ? $('modalAccPreviewHost') : (accSidebarTab ? $('sidebarAccPreviewHost') : null);
    if (hostEl) {
      const pv = ensureToolPreview3D(hostEl);
      if (pv) {
        pv.setVisible(true);
        pv.showTool(detail, currentModel.dims.t, !!preserveCamera);
        requestAnimationFrame(() => pv.resize());
      }
    } else if (toolPreview3D) {
      toolPreview3D.setVisible(false);
    }
  }

  function selectPreviewTool(toolId) {
    if (!toolId) return;
    accPreviewToolId = toolId;
    document.querySelectorAll('#sidebarAccTableBody tr, #modalAccTableBody tr').forEach(tr => {
      tr.classList.toggle('is-preview', tr.dataset.accPreview === toolId);
    });
    syncToolPreviewUI(false);
  }

  function updateAdminKpis() {
    if (!adminUnlocked || !currentQuote) return;
    const q = currentQuote;
    const cur = q.currency;
    const matTot = (q.totalMaterialCost != null ? q.totalMaterialCost : (q.materialCost + q.legTubesCost));
    const laserTot = (q.laserSubcontractTotal != null ? q.laserSubcontractTotal : (q.laserCutCost + q.pierceCost + q.engraveCost));
    const prepAndOpts = (q.setupCost || 0) + (q.optionsAddonCost || 0);

    $('admTotalCost').textContent = Pricing.fmtEur(q.totalCost, cur);
    $('admCostDetail').textContent = `Materijal ${matTot.toFixed(0)}€ (lim+cijevi) + Vanjski laser ${laserTot.toFixed(0)}€ + Priprema/opcije ${prepAndOpts.toFixed(0)}€`;

    if ($('admLaserSubCost')) {
      $('admLaserSubCost').textContent = `${Pricing.fmtEur(laserTot, cur)} (bez PDV)`;
    }
    if ($('admLaserSubDetail')) {
      const setupPart = q.laserSubcontractSetupCost > 0 ? ` + Setup ${q.laserSubcontractSetupCost.toFixed(0)}€` : '';
      const vendorVatLbl = q.vatPct > 0 ? q.vatPct : 25;
      $('admLaserSubDetail').textContent = `Rez ${(q.laserSubcontractCutCost || 0).toFixed(0)}€ (${q.cutLengthM} m) + Prob. ${(q.laserSubcontractPierceCost || 0).toFixed(0)}€ (${q.holesCount}) + Grav. ${(q.laserSubcontractEngraveCost || 0).toFixed(0)}€${setupPart} • S ${vendorVatLbl}% PDV: ${Pricing.fmtEur(q.laserSubcontractGross || 0, cur)}`;
    }
    if ($('admLaserSubRuntime')) {
      $('admLaserSubRuntime').textContent = `3 kW fiber (O₂ kisik): ~${Math.round(q.laserRunMinutes || 0)} min (${(q.laserRunHours || 0).toFixed(2)} h) • Efektivno ~${Math.round(q.laserEffectiveHourlyRate || 0)} €/h`;
    }
    if ($('admLaserVendorProfit')) {
      const vp = q.laserVendorProfit || 0;
      const vm = q.laserVendorMarginPct || 0;
      $('admLaserVendorProfit').textContent = `~${Pricing.fmtEur(vp, cur)} (${vm.toFixed(0)}% marže)`;
      const vpCard = $('admVendorProfitCard');
      if (vpCard) vpCard.classList.toggle('kpi-vendor-low', vp < 0);
    }
    if ($('admLaserVendorDetail')) {
      $('admLaserVendorDetail').textContent = `Njegov trošak 3 kW O₂ ~${Pricing.fmtEur(q.laserVendorInternalCost || 0, cur)} (${(q.laserRunHours || 0).toFixed(2)} h × ${q.laserVendorHourlyCost || 45} €/h: stroj, kisik O₂, struja, operater)`;
    }

    $('admProfit').textContent = Pricing.fmtEur(q.profit, cur);
    $('admMarginInfo').textContent = `Marža ${q.marginPct}% na trošak (${q.profitMarginOnRevenuePct}% udio)`;
    const hasVat = (Number(q.vatPct) || 0) > 0;
    $('admOfferNet').textContent = Pricing.fmtEur(hasVat ? q.priceNet : q.priceGross, cur);
    $('admOfferGross').textContent = hasVat
      ? `S PDV-om (${q.vatPct}%): ${Pricing.fmtEur(q.priceGross, cur)}`
      : 'Nije u sustavu PDV-a (0% PDV — sav iznos u prihod/profit)';
  }

  function openQuoteModal(triggerPrint) {
    if (!currentModel || !currentQuote) return;
    activeQuoteId = Pricing.generateQuoteId();
    const q = currentQuote;
    const d = currentModel.dims;
    const buildLabel = state.lang === 'en'
      ? 'Assembly Kit (laser-cut parts)'
      : 'Kit za sastavljanje (laserski rezani dijelovi)';

    $('mQuoteId').textContent = activeQuoteId;
    $('mQuoteDate').textContent = new Date().toLocaleDateString('hr-HR');
    const footLabel = d.enableLegs
      ? `${d.totalLegsCount}× cijev ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (priprema za ${d.legFootType === 'castor' ? t('footCastor') : (d.legFootType === 'combo' ? t('footCombo') : t('footLeveling'))})`
      : 'Bez nogu';
    const accRowHtml = q.accessoriesCount > 0
      ? `<div><span>Alati za pričvršćivanje:</span><strong>${q.accessoriesCount} kom (${q.accessoriesWeightKg.toFixed(1)} kg • ${Pricing.fmtEur(q.accessoriesPriceGross, q.currency)})</strong></div>`
      : '';
    const sl = currentModel.slicing;
    const sliceRowHtml = (sl && sl.isSliced)
      ? `<div><span>Modularni T-lock spoj:</span><strong>${sl.topNx}×${sl.topNy} ploča (${sl.topTilesCount} dij., zazor ${d.c} mm)</strong></div>`
      : '';
    $('mQuoteSpecs').innerHTML = `
      <div><span>Dimenzije:</span><strong>${d.L} × ${d.W} × ${d.H} mm</strong></div>
      <div><span>Radna visina / lim:</span><strong>${d.enableLegs ? d.tableWorkHeight + ' mm' : d.H + ' mm'} / ${d.t} mm</strong></div>
      <div><span>Sustav rupa:</span><strong>${currentModel.cfg.fixturePreset} (Ø${currentModel.cfg.holeDiameter}/${currentModel.cfg.pitch}mm)</strong></div>
      <div><span>Izvedba:</span><strong>${buildLabel}</strong></div>
      ${sliceRowHtml}
      <div><span>Noge i oslonac:</span><strong>${footLabel}</strong></div>
      ${accRowHtml}
      <div><span>Ukupna masa:</span><strong>${q.netWeightKg.toFixed(1)} kg</strong></div>
    `;
    const hasVat = (Number(q.vatPct) || 0) > 0;
    if ($('mNetRow')) $('mNetRow').style.display = hasVat ? 'flex' : 'none';
    if ($('mVatRow')) $('mVatRow').style.display = hasVat ? 'flex' : 'none';
    if ($('mVatExemptRow')) $('mVatExemptRow').style.display = hasVat ? 'none' : 'flex';
    if ($('mVatExemptNote')) {
      $('mVatExemptNote').textContent = state.lang === 'en'
        ? 'VAT not charged (seller is outside the VAT system).'
        : 'PDV nije obračunat temeljem čl. 90. st. 2. Zakona o PDV-u (nije u sustavu PDV-a).';
    }
    $('mNetPrice').textContent = Pricing.fmtEur(q.priceNet, q.currency);
    $('mVatLbl').textContent = state.lang === 'en' ? `VAT (${q.vatPct}%)` : `PDV (${q.vatPct}%)`;
    $('mVatPrice').textContent = Pricing.fmtEur(q.vatAmount, q.currency);
    $('mGrossPrice').textContent = Pricing.fmtEur(q.priceGross, q.currency);

    $('mailErrorBox').style.display = 'none';
    $('mailSuccessBox').style.display = 'none';
    $('quoteForm').style.display = 'block';
    $('quoteModal').style.display = 'flex';
    ensureQuoteTurnstileRendered();

    if (triggerPrint) {
      setTimeout(() => window.print(), 120);
    }
  }

  function ensureQuoteTurnstileRendered() {
    clearTimeout(turnstileRetryTimer);
    quoteTurnstileToken = '';
    const hostEl = $('quoteTurnstileWidget');
    if (!hostEl) return;
    if (window.turnstile && typeof window.turnstile.render === 'function') {
      if (quoteTurnstileWidgetId !== null) {
        try { window.turnstile.reset(quoteTurnstileWidgetId); } catch (e) {}
      } else {
        quoteTurnstileWidgetId = window.turnstile.render('#quoteTurnstileWidget', {
          sitekey: TURNSTILE_SITEKEY,
          action: 'quote_submit',
          appearance: 'always',
          theme: state.theme === 'light' ? 'light' : 'dark',
          language: state.lang === 'en' ? 'en' : 'hr',
          callback: (tok) => {
            quoteTurnstileToken = tok || '';
            if ($('mailErrorBox')) $('mailErrorBox').style.display = 'none';
          },
          'expired-callback': () => { quoteTurnstileToken = ''; },
          'error-callback': () => { quoteTurnstileToken = ''; },
        });
      }
    } else if ($('quoteModal') && $('quoteModal').style.display !== 'none') {
      turnstileRetryTimer = setTimeout(ensureQuoteTurnstileRendered, 250);
    }
  }

  function ensureAdminTurnstileRendered() {
    clearTimeout(adminTurnstileRetryTimer);
    adminTurnstileToken = '';
    const hostEl = $('adminTurnstileWidget');
    if (!hostEl || !adminUnlocked) return;
    if (window.turnstile && typeof window.turnstile.render === 'function') {
      if (adminTurnstileWidgetId !== null) {
        try { window.turnstile.reset(adminTurnstileWidgetId); } catch (e) {}
      } else {
        adminTurnstileWidgetId = window.turnstile.render('#adminTurnstileWidget', {
          sitekey: TURNSTILE_SITEKEY,
          action: 'quote_submit',
          appearance: 'always',
          size: 'flexible',
          theme: state.theme === 'light' ? 'light' : 'dark',
          language: state.lang === 'en' ? 'en' : 'hr',
          callback: (tok) => {
            adminTurnstileToken = tok || '';
          },
          'expired-callback': () => { adminTurnstileToken = ''; },
          'error-callback': () => { adminTurnstileToken = ''; },
        });
      }
    } else if (adminUnlocked) {
      adminTurnstileRetryTimer = setTimeout(ensureAdminTurnstileRendered, 250);
    }
  }

  function syncAdminInputsFromCfg() {
    if ($('admSteelKg')) $('admSteelKg').value = pricingCfg.steelPricePerKg;
    if ($('admWastePct')) $('admWastePct').value = pricingCfg.wastePercent;
    if ($('admLaserM')) $('admLaserM').value = pricingCfg.laserCutPerMeter8mm;
    if ($('admPierce')) $('admPierce').value = pricingCfg.piercePerHole;
    if ($('admEngraveM')) $('admEngraveM').value = pricingCfg.engravePerMeter;
    if ($('admLaserSetupFee')) $('admLaserSetupFee').value = pricingCfg.laserVendorSetupFee != null ? pricingCfg.laserVendorSetupFee : 0;
    if ($('admLaserHourlyCost')) $('admLaserHourlyCost').value = pricingCfg.laserVendorHourlyCost != null ? pricingCfg.laserVendorHourlyCost : 45;
    if ($('admSetupFee')) $('admSetupFee').value = pricingCfg.setupAndPackFee;
    if ($('admMarginPct')) $('admMarginPct').value = pricingCfg.marginPercent;
    if ($('admVatPct')) $('admVatPct').value = pricingCfg.vatPercent;
    if ($('admRecipient')) $('admRecipient').value = pricingCfg.recipientEmail;
    if ($('admMailMode')) $('admMailMode').value = pricingCfg.mailMode || 'php';
  }

  function scrollToAdminSection() {
    const isMob = window.matchMedia('(max-width: 860px)').matches;
    if (isMob) {
      document.body.classList.add('drawer-open');
    } else {
      document.body.classList.remove('sidebar-collapsed');
    }
    const target = $('adminProfitCard') || $('adminBody');
    if (target && typeof target.scrollIntoView === 'function') {
      setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }
  }

  function lockAdminMode() {
    adminUnlocked = false;
    adminSessionToken = null;
    document.body.classList.remove('admin-unlocked');
    if (view3d) {
      view3d.setSeasonalMode('auto');
      document.querySelectorAll('#adminSeasonalBtns .preset-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.season === 'auto');
      });
    }
    for (const id of [
      'admTotalCost', 'admCostDetail', 'admLaserSubCost', 'admLaserSubDetail', 'admLaserSubRuntime',
      'admLaserVendorProfit', 'admLaserVendorDetail', 'admProfit', 'admMarginInfo', 'admOfferNet', 'admOfferGross',
    ]) {
      const el = $(id);
      if (el) el.textContent = '—';
    }
    setViewMode('3d');
    const scroller = document.querySelector('.sidebar-scroll');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Admin način zaključan (prikaz za klijente).');
  }

  function openAdminModal() {
    if (adminUnlocked) {
      syncAdminInputsFromCfg();
      updateAdminKpis();
      scrollToAdminSection();
      return;
    }
    $('adminPinError').style.display = 'none';
    $('inpAdminPinCheck').value = '';
    $('inpAdminPinCheck').type = 'password';
    if ($('iconPinEyeShow')) $('iconPinEyeShow').style.display = 'block';
    if ($('iconPinEyeHide')) $('iconPinEyeHide').style.display = 'none';
    $('adminPinGate').style.display = 'flex';
    $('adminModal').style.display = 'flex';
    setTimeout(() => { try { $('inpAdminPinCheck').focus(); } catch (e) {} }, 60);
  }

  // ==========================================================================
  // Floating Part Tooltip Handler (shared by 2D and 3D)
  // ==========================================================================
  function handleHoverPart(part, clientPos) {
    const tip = $('partTooltip');
    if (!part || !clientPos) {
      tip.style.display = 'none';
      return;
    }
    const u = state.unit;
    const uLbl = I18N.unitLabel(u);
    $('ttName').textContent = part.isAccessory
      ? `${part.codeName} (${state.lang === 'en' ? part.accessoryNameEn : part.accessoryNameHr})`
      : (part.sliceGroup && part.id !== part.sliceGroup ? `${partFriendlyName(part.id)} (${part.codeName})` : partFriendlyName(part.id));
    $('ttDims').textContent = `${I18N.fmtDim(part.width, u)} × ${I18N.fmtDim(part.height, u)} ${uLbl}`;
    $('ttWeight').textContent = I18N.fmtWeight(part.unitWeightKg, u);
    $('ttHoles').textContent = `${part.holes.length} ${t('pcs')}`;
    $('ttQty').textContent = `${part.qty} ${t('pcs')}`;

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

  // ==========================================================================
  // Theme, Mode & URL Share Helpers
  // ==========================================================================
  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    const isDark = state.theme === 'dark';
    $('iconSun').style.display = isDark ? 'block' : 'none';
    $('iconMoon').style.display = isDark ? 'none' : 'block';
    if (view3d) view3d.setTheme(isDark);
    if (toolPreview3D) toolPreview3D.setTheme(isDark);
  }

  function setViewMode(mode) {
    // Public visitors see ONLY 3D Sklop (2D sheet & IGES tube nesting stay hidden behind Admin PIN!)
    const requested = (mode === '3d' || mode === 'tubes') ? mode : '2d';
    state.viewMode = adminUnlocked ? requested : '3d';
    document.querySelectorAll('#modeSwitcher .mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === state.viewMode);
    });
    $('pane2D').classList.toggle('active', state.viewMode === '2d');
    if ($('paneTubes')) $('paneTubes').classList.toggle('active', state.viewMode === 'tubes');
    $('pane3D').classList.toggle('active', state.viewMode === '3d');
    handleHoverPart(null, null);

    if (state.viewMode === 'tubes' && viewTubes && currentModel) {
      viewTubes.render(currentModel);
    }

    if (state.viewMode === '3d') {
      view3d.setVisible(true);
      if (!hasInitial3D || view3d._dirty) {
        view3d.buildAssembly(currentModel, !hasInitial3D);
        view3d._dirty = false;
        hasInitial3D = true;
      }
    } else {
      view3d.setVisible(false);
    }
  }

  function applyLoadedProjectPayload(parsed, isBoot) {
    if (!parsed || typeof parsed !== 'object') return false;
    const incomingState = (parsed.format === 'dalmafence-wtg-project-v1' && parsed.state && typeof parsed.state === 'object')
      ? parsed.state
      : parsed;

    state = Object.assign({}, Geometry.DEFAULT_STATE, incomingState);
    state.buildOption = 'kit';

    // Restore client metadata if loaded from an order project JSON
    if (parsed.client && typeof parsed.client === 'object') {
      if ($('inpClientName') && parsed.client.name) $('inpClientName').value = parsed.client.name;
      if ($('inpClientEmail') && parsed.client.email) $('inpClientEmail').value = parsed.client.email;
      if ($('inpClientPhone') && parsed.client.phone) $('inpClientPhone').value = parsed.client.phone;
      if ($('inpClientNotes') && parsed.client.notes) $('inpClientNotes').value = parsed.client.notes;
    }
    if (parsed.quoteId) activeQuoteId = parsed.quoteId;

    // Restore pricing snapshot when Admin is unlocked (never imports any PIN!)
    if (parsed.pricing && typeof parsed.pricing === 'object' && adminUnlocked) {
      const cleanPricing = Object.assign({}, parsed.pricing);
      delete cleanPricing.adminPin;
      pricingCfg = Object.assign({}, pricingCfg, cleanPricing);
      Pricing.savePricing(pricingCfg);
    }

    if (!isBoot) {
      applyTheme(state.theme);
      applyI18n();
      syncControlsFromState();
      rebuildAll(true);
      if (adminUnlocked) {
        syncAdminInputsFromCfg();
        updateAdminKpis();
      }
      const clientTag = (parsed.client && parsed.client.name)
        ? ` (${parsed.client.name}${parsed.quoteId ? ' • ' + parsed.quoteId : ''})`
        : '';
      showToast(clientTag
        ? `Učitana konfiguracija klijenta${clientTag} — možete mijenjati sve parametre i Admin postavke!`
        : t('toastLoaded'));
    }
    return true;
  }

  function loadFromUrlHash() {
    const hash = window.location.hash || '';
    const match = hash.match(/cfg=([^&]+)/);
    if (!match) return;
    try {
      const jsonStr = decodeURIComponent(atob(match[1]));
      const parsed = JSON.parse(jsonStr);
      applyLoadedProjectPayload(parsed, true);
    } catch (e) {
      // Ignore malformed hash
    }
  }

  // ==========================================================================
  // Wire All UI Event Listeners
  // ==========================================================================
  function bindUI() {
    // Theme toggle
    $('btnTheme').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    // Language toggle
    $('btnLang').addEventListener('click', () => {
      state.lang = state.lang === 'hr' ? 'en' : 'hr';
      applyI18n();
      rebuildAll(false);
    });

    // Unit switcher
    document.querySelectorAll('#unitSwitcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.unit === btn.dataset.unit) return;
        state.unit = btn.dataset.unit;
        syncControlsFromState();
        rebuildAll(false);
      });
    });

    // Mode switcher (2D / 3D)
    document.querySelectorAll('#modeSwitcher .mode-btn').forEach(btn => {
      btn.addEventListener('click', () => setViewMode(btn.dataset.mode));
    });

    const syncFixturePresetFromValues = () => {
      let matched = 'Custom';
      for (const code of ['S16', 'S22', 'S28']) {
        const sp = Geometry.SIEGMUND_PRESETS[code];
        if (sp &&
            Math.abs(Number(state.holeDiameter) - sp.holeDiameter) < 0.01 &&
            Math.abs(Number(state.pitch) - sp.pitch) < 0.01 &&
            Math.abs(Number(state.margin) - sp.margin) < 0.01) {
          matched = code;
          break;
        }
      }
      state.fixturePreset = matched;
    };

    // Standard System Presets (S16, S22, S28)
    document.querySelectorAll('#fixturePresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.preset;
        state.fixturePreset = p;
        const spec = Geometry.SIEGMUND_PRESETS[p];
        if (spec) {
          state.holeDiameter = spec.holeDiameter;
          state.pitch = spec.pitch;
          state.margin = spec.margin;
          state.metalThickness = spec.metalThickness;
          state.holePattern = spec.holePattern || 'square';
        }
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });

    // Public fixed Hole Diameter (16 / 22 / 28 mm), Pitch (50 / 100 mm), Margin (25 / 50 mm) & Sheet Thickness (4 / 6 / 8 / 10 / 16 mm)
    document.querySelectorAll('#holeDiaPresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.holeDiameter = parseFloat(btn.dataset.dia);
        syncFixturePresetFromValues();
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });
    document.querySelectorAll('#pitchPresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pitch = parseFloat(btn.dataset.pitch);
        syncFixturePresetFromValues();
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });
    document.querySelectorAll('#marginPresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.margin = parseFloat(btn.dataset.margin);
        syncFixturePresetFromValues();
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });
    document.querySelectorAll('#thicknessPresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.metalThickness = parseFloat(btn.dataset.thick);
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });

    // Standard Table Size Quick-Presets
    document.querySelectorAll('#tableSizePresets .size-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.length = parseInt(btn.dataset.l, 10);
        state.width = parseInt(btn.dataset.w, 10);
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });

    const bindUnitNumber = (id, key, minMm, maxMm, markCustom) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const raw = parseFloat(e.target.value);
        if (isNaN(raw)) return;
        let mm = I18N.unitToMm(raw, state.unit);
        mm = Math.max(minMm, Math.min(maxMm, mm));
        state[key] = mm;
        if (markCustom) {
          syncFixturePresetFromValues();
          document.querySelectorAll('#fixturePresets .preset-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.preset === state.fixturePreset);
          });
          document.querySelectorAll('#holeDiaPresets .preset-btn').forEach(b => {
            b.classList.toggle('active', Math.abs(Number(b.dataset.dia) - Number(state.holeDiameter)) < 0.01);
          });
          document.querySelectorAll('#pitchPresets .preset-btn').forEach(b => {
            b.classList.toggle('active', Math.abs(Number(b.dataset.pitch) - Number(state.pitch)) < 0.01);
          });
          document.querySelectorAll('#marginPresets .preset-btn').forEach(b => {
            b.classList.toggle('active', Math.abs(Number(b.dataset.margin) - Number(state.margin)) < 0.01);
          });
        }
        if (key === 'metalThickness') {
          document.querySelectorAll('#thicknessPresets .preset-btn').forEach(b => {
            b.classList.toggle('active', Math.abs(Number(b.dataset.thick) - Number(state.metalThickness)) < 0.01);
          });
        }
        updateDynamicReadouts();
        scheduleRebuild();
      });
    };

    bindUnitNumber('inpHoleDia', 'holeDiameter', 2, 80, true);
    bindUnitNumber('inpPitch', 'pitch', 10, 400, true);
    bindUnitNumber('inpMargin', 'margin', 10, 400, true);
    bindUnitNumber('inpThickness', 'metalThickness', 2, 30, false);
    bindUnitNumber('inpTabWidth', 'tabWidth', 15, 150, false);
    bindUnitNumber('inpClearance', 'jointClearance', 0, 2.5, false);

    // Admin-only leg plate tube cutout tolerance (per side in mm -> total = 2 × perSide)
    const bindLegTubeTolInput = (srcId, twinId) => {
      const el = $(srcId);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const raw = parseFloat(e.target.value);
        if (isNaN(raw)) return;
        const perSide = Math.round(Math.max(0, Math.min(5, raw)) * 100) / 100;
        state.legTubeTolerance = Math.round(perSide * 2 * 100) / 100;
        if ($(twinId) && document.activeElement !== $(twinId)) {
          $(twinId).value = String(perSide);
        }
        updateDynamicReadouts();
        scheduleRebuild();
      });
    };
    bindLegTubeTolInput('inpLegTubeTolPerSide', 'admLegTubeTolPerSide');
    bindLegTubeTolInput('admLegTubeTolPerSide', 'inpLegTubeTolPerSide');

    // Admin-only sliding V-tooth U-stop & Hybrid (T12/T13/T14) clearance per side in mm (default 0.00 mm = common-line laser kerf!)
    const bindUStopClearanceInput = (srcId, twinId) => {
      const el = $(srcId);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const raw = parseFloat(e.target.value);
        if (isNaN(raw)) return;
        const perSide = Math.round(Math.max(0, Math.min(2.0, raw)) * 100) / 100;
        state.uStopClearance = perSide;
        if ($(twinId) && document.activeElement !== $(twinId)) {
          $(twinId).value = String(perSide);
        }
        scheduleRebuild();
      });
    };
    bindUStopClearanceInput('inpUStopClearance', 'admUStopClearance');
    bindUStopClearanceInput('admUStopClearance', 'inpUStopClearance');

    // Portrait Sheet Nesting Format Switcher, Custom Stock Inventory & Cutting Gap
    document.querySelectorAll('#sheetFormatPresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.sheetFormat = btn.dataset.sheet;
        syncControlsFromState();
        rebuildAll(true);
      });
    });
    if ($('btnSheetCustomStock')) {
      $('btnSheetCustomStock').addEventListener('click', () => {
        state.sheetFormat = 'custom';
        syncControlsFromState();
        rebuildAll(true);
      });
    }
    if ($('btnAddCustomSheet')) {
      $('btnAddCustomSheet').addEventListener('click', () => {
        if (!Array.isArray(state.customSheets)) state.customSheets = [];
        state.customSheets.push({ w: 1000, h: 1500, qty: 1 });
        renderCustomSheetsList();
        rebuildAll(true);
      });
    }
    if ($('customSheetsList')) {
      $('customSheetsList').addEventListener('input', (e) => {
        const el = e.target;
        if (el.dataset.csW !== undefined) {
          const i = parseInt(el.dataset.csW, 10);
          const v = parseFloat(el.value);
          if (!isNaN(v) && state.customSheets[i]) {
            state.customSheets[i].w = Math.max(200, Math.min(6000, v));
            scheduleRebuild();
          }
        } else if (el.dataset.csH !== undefined) {
          const i = parseInt(el.dataset.csH, 10);
          const v = parseFloat(el.value);
          if (!isNaN(v) && state.customSheets[i]) {
            state.customSheets[i].h = Math.max(200, Math.min(6000, v));
            scheduleRebuild();
          }
        } else if (el.dataset.csQ !== undefined) {
          const i = parseInt(el.dataset.csQ, 10);
          const v = parseInt(el.value, 10);
          if (!isNaN(v) && state.customSheets[i]) {
            state.customSheets[i].qty = Math.max(0, Math.min(30, v));
            scheduleRebuild(true);
          }
        }
      });
      $('customSheetsList').addEventListener('click', (e) => {
        const del = e.target.closest('[data-cs-del]');
        if (del) {
          const i = parseInt(del.dataset.csDel, 10);
          if (state.customSheets.length > 1) {
            state.customSheets.splice(i, 1);
            renderCustomSheetsList();
            rebuildAll(true);
          }
        }
      });
    }
    const nestGapEl = $('inpNestGap');
    if (nestGapEl) {
      nestGapEl.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (isNaN(val)) return;
        state.nestGap = Math.max(0, Math.min(30, val));
        scheduleRebuild();
      });
    }
    const sheetEdgeEl = $('inpSheetEdgeMargin');
    if (sheetEdgeEl) {
      sheetEdgeEl.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (isNaN(val)) return;
        state.sheetEdgeMargin = Math.max(0, Math.min(100, val));
        scheduleRebuild();
      });
    }

    // Tube Laser Nesting Controls (3m / 6m + 30cm dead zone + kerf)
    document.querySelectorAll('#tubeBarPresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.tubeBarFormat = btn.dataset.bar;
        syncControlsFromState();
        rebuildAll(false);
      });
    });
    if ($('inpTubeDeadZone')) {
      $('inpTubeDeadZone').addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (isNaN(val)) return;
        state.tubeDeadZone = Math.max(0, Math.min(800, val));
        scheduleRebuild();
      });
    }
    if ($('inpTubeKerf')) {
      $('inpTubeKerf').addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (isNaN(val)) return;
        state.tubeKerf = Math.max(0, Math.min(20, val));
        scheduleRebuild();
      });
    }
    if ($('btnOpenSheetView')) {
      $('btnOpenSheetView').addEventListener('click', () => {
        if ($('adminModal')) $('adminModal').style.display = 'none';
        setViewMode('2d');
      });
    }
    if ($('btnOpenTubeView')) {
      $('btnOpenTubeView').addEventListener('click', () => {
        if ($('adminModal')) $('adminModal').style.display = 'none';
        setViewMode('tubes');
      });
    }

    // Zero-Bend Laser-Cut Accessories Packages, Category Tabs, 3D Tool Preview & Full Studio Modal
    document.querySelectorAll('#accPackagePresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => applyAccessoryPackage(btn.dataset.pkg));
    });
    document.querySelectorAll('#modalAccPkgGrid .acc-pkg-card').forEach(btn => {
      btn.addEventListener('click', () => applyAccessoryPackage(btn.dataset.pkg));
    });

    // Sidebar Category Tabs (Standard · Napredno · Precizno) — click to unlock 3D preview & tools
    document.querySelectorAll('#accSidebarTabs .acc-cat-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.accCat;
        accSidebarTab = (accSidebarTab === cat) ? null : cat;
        if (accSidebarTab) accModalTab = accSidebarTab;
        renderAccessoriesUI();
      });
    });
    if ($('btnCloseSidebarAccDrawer')) {
      $('btnCloseSidebarAccDrawer').addEventListener('click', () => {
        accSidebarTab = null;
        renderAccessoriesUI();
      });
    }

    // Modal Category Tabs (Standard · Napredno · Precizno · Svi)
    document.querySelectorAll('#modalAccCatTabs .acc-cat-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        accModalTab = btn.dataset.modalCat || 'standard';
        renderAccessoriesUI();
      });
    });

    // Explode / Reset buttons on both Sidebar & Modal 3D Tool Preview stages
    const togglePreviewExplode = () => {
      accPreviewExploded = !accPreviewExploded;
      if (toolPreview3D) toolPreview3D.setExploded(accPreviewExploded);
      syncToolPreviewUI(true);
    };
    if ($('btnSidebarAccExplode')) $('btnSidebarAccExplode').addEventListener('click', togglePreviewExplode);
    if ($('btnModalAccExplode')) $('btnModalAccExplode').addEventListener('click', togglePreviewExplode);
    if ($('btnModalAccReset')) {
      $('btnModalAccReset').addEventListener('click', () => {
        if (toolPreview3D) toolPreview3D.resetView();
      });
    }

    // Modal right-side Spec Card quick +/- steppers for the currently previewed 3D tool
    if ($('btnModalPreviewInc')) {
      $('btnModalPreviewInc').addEventListener('click', () => {
        if (accPreviewToolId) setAccessoryQty(accPreviewToolId, +1, false);
      });
    }
    if ($('btnModalPreviewDec')) {
      $('btnModalPreviewDec').addEventListener('click', () => {
        if (accPreviewToolId) setAccessoryQty(accPreviewToolId, -1, false);
      });
    }

    const bindAccTableClicks = (tbodyId) => {
      const tb = $(tbodyId);
      if (!tb) return;
      tb.addEventListener('click', (e) => {
        const inc = e.target.closest('[data-acc-inc]');
        if (inc) {
          accPreviewToolId = inc.dataset.accInc;
          setAccessoryQty(inc.dataset.accInc, +1, false);
          return;
        }
        const dec = e.target.closest('[data-acc-dec]');
        if (dec) {
          accPreviewToolId = dec.dataset.accDec;
          setAccessoryQty(dec.dataset.accDec, -1, false);
          return;
        }
        const row = e.target.closest('tr[data-acc-preview]');
        if (row) {
          selectPreviewTool(row.dataset.accPreview);
        }
      });
    };
    bindAccTableClicks('sidebarAccTableBody');
    bindAccTableClicks('modalAccTableBody');

    const openAccModal = () => {
      if (!$('accessoriesModal')) return;
      if (accSidebarTab) accModalTab = accSidebarTab;
      $('accessoriesModal').style.display = 'flex';
      renderAccessoriesUI();
    };
    if ($('btnOpenAccModal') && $('accessoriesModal')) {
      const closeAccModal = () => {
        $('accessoriesModal').style.display = 'none';
        syncToolPreviewUI(true);
      };
      $('btnOpenAccModal').addEventListener('click', openAccModal);
      if ($('btnSidebarAccExpand')) $('btnSidebarAccExpand').addEventListener('click', openAccModal);
      if ($('btnCloseAccModal')) $('btnCloseAccModal').addEventListener('click', closeAccModal);
      if ($('btnDoneAccModal')) $('btnDoneAccModal').addEventListener('click', closeAccModal);
      $('accessoriesModal').addEventListener('click', (e) => {
        if (e.target === $('accessoriesModal')) closeAccModal();
      });
    }

    // Per-axis Manual Rib Count Steppers (Long Ribs & Short Ribs independently + Auto reset)
    if ($('btnLongRibMinus')) {
      $('btnLongRibMinus').addEventListener('click', () => {
        if (!currentModel || !currentModel.ribPositions) return;
        const cur = currentModel.ribPositions.longRibYs.length;
        state.longRibAuto = false;
        state.longRibCount = Math.max(0, cur - 1);
        rebuildAll(true);
      });
      $('btnLongRibPlus').addEventListener('click', () => {
        if (!currentModel || !currentModel.ribPositions) return;
        const cur = currentModel.ribPositions.longRibYs.length;
        const maxL = currentModel.ribPositions.maxLongRibs != null ? currentModel.ribPositions.maxLongRibs : 12;
        state.longRibAuto = false;
        state.longRibCount = Math.min(maxL, cur + 1);
        rebuildAll(true);
      });
      $('btnShortRibMinus').addEventListener('click', () => {
        if (!currentModel || !currentModel.ribPositions) return;
        const cur = currentModel.ribPositions.shortRibXs.length;
        state.shortRibAuto = false;
        state.shortRibCount = Math.max(0, cur - 1);
        rebuildAll(true);
      });
      $('btnShortRibPlus').addEventListener('click', () => {
        if (!currentModel || !currentModel.ribPositions) return;
        const cur = currentModel.ribPositions.shortRibXs.length;
        const maxS = currentModel.ribPositions.maxShortRibs != null ? currentModel.ribPositions.maxShortRibs : 18;
        state.shortRibAuto = false;
        state.shortRibCount = Math.min(maxS, cur + 1);
        rebuildAll(true);
      });
      $('btnRibsAuto').addEventListener('click', () => {
        state.longRibAuto = true;
        state.shortRibAuto = true;
        rebuildAll(true);
      });
    }

    // Bottom Leg Plates Controls (Auto Optimal & Manual L / W Steppers)
    $('btnLegMinus').addEventListener('click', () => {
      if (!currentModel) return;
      const curL = currentModel.dims.activeLegPairs || 2;
      const curW = currentModel.dims.activeLegRowsW || 2;
      state.legAutoMode = false;
      state.legPairs = Math.max(2, curL - 1);
      state.legRowsW = curW;
      updateDynamicReadouts();
      scheduleRebuild(true);
    });
    $('btnLegPlus').addEventListener('click', () => {
      if (!currentModel) return;
      const curL = currentModel.dims.activeLegPairs || 2;
      const curW = currentModel.dims.activeLegRowsW || 2;
      const maxP = currentModel.dims.maxLegPairs || 6;
      state.legAutoMode = false;
      state.legPairs = Math.min(maxP, curL + 1);
      state.legRowsW = curW;
      updateDynamicReadouts();
      scheduleRebuild(true);
    });
    if ($('btnLegWMinus')) {
      $('btnLegWMinus').addEventListener('click', () => {
        if (!currentModel) return;
        const curL = currentModel.dims.activeLegPairs || 2;
        const curW = currentModel.dims.activeLegRowsW || 2;
        state.legAutoMode = false;
        state.legPairs = curL;
        state.legRowsW = Math.max(2, curW - 1);
        updateDynamicReadouts();
        scheduleRebuild(true);
      });
    }
    if ($('btnLegWPlus')) {
      $('btnLegWPlus').addEventListener('click', () => {
        if (!currentModel) return;
        const curL = currentModel.dims.activeLegPairs || 2;
        const curW = currentModel.dims.activeLegRowsW || 2;
        const maxW = currentModel.dims.maxLegRowsW || 6;
        state.legAutoMode = false;
        state.legPairs = curL;
        state.legRowsW = Math.min(maxW, curW + 1);
        updateDynamicReadouts();
        scheduleRebuild(true);
      });
    }
    $('btnLegAuto').addEventListener('click', () => {
      state.legAutoMode = true;
      updateDynamicReadouts();
      scheduleRebuild(true);
    });

    document.querySelectorAll('#legTubePresets .preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pr = btn.dataset.tube;
        state.legTubePreset = pr;
        if (pr === '60x60') {
          state.legTubeW = 60;
          state.legTubeD = 60;
          state.legPlateSize = 140;
        } else if (pr === '80x80') {
          state.legTubeW = 80;
          state.legTubeD = 80;
          state.legPlateSize = 160;
        } else if (pr === '100x100') {
          state.legTubeW = 100;
          state.legTubeD = 100;
          state.legPlateSize = 180;
        }
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });
    bindUnitNumber('inpLegPlateSize', 'legPlateSize', 60, 400, false);
    bindUnitNumber('inpLevelingFootH', 'levelingFootHeight', 20, 200, false);
    bindUnitNumber('inpCastorH', 'castorHeight', 50, 260, false);

    // Hole Pattern
    document.querySelectorAll('#holePatternSwitcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.holePattern = btn.dataset.pattern;
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });

    // Checkboxes
    const bindCheck = (id, key, onToggle) => {
      $(id).addEventListener('change', (e) => {
        state[key] = e.target.checked;
        if (onToggle) onToggle(e.target.checked);
        scheduleRebuild(true);
      });
    };
    bindCheck('chkSkirtHoles', 'enableSkirtHoles', (on) => {
      if ($('skirtHolesBox')) $('skirtHolesBox').style.display = on ? 'block' : 'none';
    });
    bindCheck('chkEngraving', 'enableEngraving', (on) => {
      if ($('engravingBox')) $('engravingBox').style.display = on ? 'block' : 'none';
    });
    bindCheck('chkEnableRibs', 'enableRibs', (on) => {
      $('ribsOptionsBox').style.display = on ? 'block' : 'none';
      if ($('ribTrussBox')) $('ribTrussBox').style.display = (on && state.enableRibTruss) ? 'block' : 'none';
    });
    if ($('chkRibTruss')) {
      bindCheck('chkRibTruss', 'enableRibTruss', (on) => {
        if ($('ribTrussBox')) $('ribTrussBox').style.display = (on && state.enableRibs) ? 'block' : 'none';
      });
    }
    bindCheck('chkRelief', 'enableRelief', (on) => {
      $('reliefBox').style.display = on ? 'block' : 'none';
    });
    // Unified Leg System toggle (enables/disables BOTH bottom leg plates AND square tube legs together!)
    $('chkLegPlates').addEventListener('change', (e) => {
      const on = e.target.checked;
      state.enableLegPlates = on;
      state.enableLegs = on;
      $('legPlatesBox').style.display = on ? 'block' : 'none';
      scheduleRebuild(true);
      if (on && state.viewMode === '3d') view3d.resetCamera('iso');
    });

    // Admin Tube Wall Thickness & Outer Corner Radius R (mm) + Foot/Wheel type switcher
    const handleTubeWallInput = (e) => {
      const v = parseFloat(e.target.value);
      if (isNaN(v)) return;
      state.legTubeWall = Math.max(1.5, Math.min(12, v));
      updateDynamicReadouts();
      scheduleRebuild(true);
    };
    if ($('selTubeWall')) {
      $('selTubeWall').addEventListener('input', handleTubeWallInput);
      $('selTubeWall').addEventListener('change', handleTubeWallInput);
    }
    const handleTubeOuterRadiusInput = (e) => {
      const v = parseFloat(e.target.value);
      if (isNaN(v)) return;
      state.legTubeOuterRadius = Math.max(0.5, Math.min(30, v));
      scheduleRebuild(true);
    };
    if ($('inpTubeOuterRadius')) {
      $('inpTubeOuterRadius').addEventListener('input', handleTubeOuterRadiusInput);
      $('inpTubeOuterRadius').addEventListener('change', handleTubeOuterRadiusInput);
    }
    document.querySelectorAll('#legFootTypeSwitcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.legFootType = btn.dataset.foot;
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });
    document.querySelectorAll('#comboLiftSwitcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.comboLiftMode = btn.dataset.lift;
        syncControlsFromState();
        scheduleRebuild(true);
      });
    });

    // Sliders paired with Direct Editable Millimeter Inputs + Auto-Rounding to Clean Round Steps!
    const snapRoundMm = (mmVal, minMm, maxMm, stepMm) => {
      const clamped = Math.max(minMm, Math.min(maxMm, mmVal));
      const snapped = Math.round(clamped / stepMm) * stepMm;
      const bounded = Math.max(minMm, Math.min(maxMm, snapped));
      return Math.round(bounded * 1000) / 1000;
    };

    const bindRangeWithInput = (rngId, inpId, noteId, key, minMm, maxMm, stepMm, decMm, decIn, exampleStr) => {
      const rng = $(rngId);
      const inp = $(inpId);
      const note = $(noteId);
      if (!rng || !inp) return;

      const syncSizePills = () => {
        if (key === 'length' || key === 'width') {
          document.querySelectorAll('#tableSizePresets .size-pill').forEach(b => {
            b.classList.toggle('active', Number(b.dataset.l) === Number(state.length) && Number(b.dataset.w) === Number(state.width));
          });
        }
      };

      const applyValue = (mmVal, immediate) => {
        state[key] = mmVal;
        if (key === 'ribSpacing') {
          state.longRibAuto = true;
          state.shortRibAuto = true;
        }
        rng.value = mmVal;
        const u = state.unit;
        inp.value = I18N.fmtNum(mmVal, u, u === 'inch' ? decIn : decMm);
        syncSizePills();
        updateDynamicReadouts();
        scheduleRebuild(immediate);
      };

      // Slider drag -> live update
      rng.addEventListener('input', (e) => {
        const val = snapRoundMm(parseFloat(e.target.value), minMm, maxMm, stepMm);
        applyValue(val, false);
      });

      // Typing in input -> show helpful round-step note without fighting mid-keystroke!
      inp.addEventListener('focus', () => {
        if (note) {
          note.className = 'round-dim-note visible';
          note.textContent = t('roundNoteFocus', stepMm, exampleStr);
        }
      });

      inp.addEventListener('input', () => {
        const raw = parseFloat(inp.value);
        if (isNaN(raw)) return;
        const mm = I18N.unitToMm(raw, state.unit);
        const snapped = snapRoundMm(mm, minMm, maxMm, stepMm);
        const isExactRound = Math.abs(mm - snapped) < 1e-3 && mm >= minMm && mm <= maxMm;
        if (note) {
          note.classList.add('visible');
          if (!isExactRound) {
            note.classList.add('is-warn');
            note.textContent = t('roundNoteWarn', Math.round(mm * 10) / 10, snapped, stepMm);
          } else {
            note.classList.remove('is-warn');
            note.textContent = t('roundNoteFocus', stepMm, exampleStr);
            // If user typed an exact valid round value, update CAD live!
            state[key] = snapped;
            rng.value = snapped;
            syncSizePills();
            updateDynamicReadouts();
            scheduleRebuild();
          }
        }
      });

      const commitInput = () => {
        const raw = parseFloat(inp.value);
        if (isNaN(raw)) {
          applyValue(state[key], false);
        } else {
          const mm = I18N.unitToMm(raw, state.unit);
          const snapped = snapRoundMm(mm, minMm, maxMm, stepMm);
          const wasCorrected = Math.abs(mm - snapped) >= 1e-2;
          applyValue(snapped, true);
          if (wasCorrected) {
            showToast(t('roundToastSnapped', Math.round(mm * 10) / 10, snapped));
          }
        }
        if (note) {
          note.className = 'round-dim-note';
        }
      };

      inp.addEventListener('blur', commitInput);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitInput();
          inp.blur();
        }
      });
    };

    bindRangeWithInput('rngLength',     'inpLength',     'noteLength',     'length',          500,  5000, 100, 0, 2, '1000, 1500, 2000, 3000 mm');
    bindRangeWithInput('rngWidth',      'inpWidth',      'noteWidth',      'width',           400,  5000, 100, 0, 2, '800, 1000, 1200, 1500 mm');
    bindRangeWithInput('rngHeight',     'inpHeight',     'noteHeight',     'skirtHeight',     100,   500,  50, 0, 2, '100, 150, 200, 250, 300 mm');
    bindRangeWithInput('rngRibSpacing', 'inpRibSpacing', 'noteRibSpacing', 'ribSpacing',      200,   600,  50, 0, 2, '200, 300, 400, 500 mm');
    bindRangeWithInput('rngReliefDia',  'inpReliefDia',  'noteReliefDia',  'reliefDiameter',  0.5,     5, 0.5, 1, 3, '1, 1.5, 2, 2.5, 3 mm');
    bindRangeWithInput('rngWorkHeight', 'inpWorkHeight', 'noteWorkHeight', 'tableWorkHeight', 600,  1050,  50, 0, 2, '750, 800, 850, 900 mm');

    // Also auto-round other millimeter number inputs on blur/Enter so odd values like 97 never stick!
    const enforceRoundOnBlur = (id, key, minMm, maxMm, stepMm) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('change', () => {
        const raw = parseFloat(el.value);
        if (isNaN(raw)) return;
        const mm = I18N.unitToMm(raw, state.unit);
        const snapped = snapRoundMm(mm, minMm, maxMm, stepMm);
        if (Math.abs(mm - snapped) >= 1e-2) {
          state[key] = snapped;
          el.value = I18N.fmtNum(snapped, state.unit, state.unit === 'inch' ? 2 : 0);
          showToast(t('roundToastSnapped', Math.round(mm * 10) / 10, snapped));
          updateDynamicReadouts();
          scheduleRebuild(true);
        }
      });
    };
    enforceRoundOnBlur('inpPitch',          'pitch',              10,  400, 5);
    enforceRoundOnBlur('inpMargin',         'margin',             10,  400, 5);
    enforceRoundOnBlur('inpTabWidth',       'tabWidth',           15,  150, 5);
    enforceRoundOnBlur('inpLegPlateSize',   'legPlateSize',       80,  400, 10);
    enforceRoundOnBlur('inpLevelingFootH',  'levelingFootHeight', 20,  200, 5);
    enforceRoundOnBlur('inpCastorH',        'castorHeight',       50,  260, 5);

    // Exploded View slider (instant 60fps 3D update without rebuilding geometry!)
    $('rngExploded').addEventListener('input', (e) => {
      state.exploded = parseInt(e.target.value, 10) || 0;
      $('valExploded').textContent = `${state.exploded}%`;
      view3d.setExploded(state.exploded);
      if (state.exploded > 0 && state.viewMode !== '3d') {
        setViewMode('3d');
      }
    });

    $('chkShowDims').addEventListener('change', (e) => {
      state.showDimensions = e.target.checked;
      view3d.setShowDimensions(state.showDimensions);
    });

    $('chkRenderHoles3D').addEventListener('change', (e) => {
      state.renderHoles3D = e.target.checked;
      view3d.setRenderHoles(state.renderHoles3D);
    });

    $('chkHighlight3D').addEventListener('change', (e) => {
      state.highlightParts3D = e.target.checked;
      view3d.setHighlightParts(state.highlightParts3D);
    });

    // 2D Toolbar
    $('btnToolRuler').addEventListener('click', () => {
      view2d.setTool(view2d.activeTool === 'ruler' ? 'none' : 'ruler');
    });
    $('btnResetZoom2D').addEventListener('click', () => {
      view2d.fitToView();
    });

    // 3D Camera controls
    $('btnResetCam3D').addEventListener('click', () => view3d.resetCamera('iso'));
    document.querySelectorAll('.cam-pill').forEach(btn => {
      btn.addEventListener('click', () => view3d.resetCamera(btn.dataset.cam));
    });

    // Interactive Dalmafence Logo Crest click (centers view smoothly)
    const recenterActiveView = () => {
      if (state.viewMode === '3d') view3d.resetCamera('iso');
      else if (state.viewMode === '2d') view2d.fitToView();
    };
    if ($('dfViewportCrest')) $('dfViewportCrest').addEventListener('click', recenterActiveView);
    if ($('dfHeaderLogo')) $('dfHeaderLogo').addEventListener('click', recenterActiveView);

    // Save Project JSON (includes both client & admin parameters for full reload!)
    $('btnSaveJson').addEventListener('click', () => {
      const json = (DXF && typeof DXF.buildConfiguratorProjectJson === 'function' && currentModel)
        ? DXF.buildConfiguratorProjectJson(currentModel, null, activeQuoteId, adminUnlocked ? pricingCfg : null)
        : JSON.stringify(state, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      DXF.triggerDownload(blob, `KONFIGURACIJA_3D_${state.length}x${state.width}.json`);
      showToast(t('toastSaved'));
    });

    // Open Project JSON (supports both client order .json from email ZIP and legacy .json!)
    $('btnOpenJson').addEventListener('click', () => $('fileOpenJson').click());
    if ($('btnAdminLoadJson')) {
      $('btnAdminLoadJson').addEventListener('click', () => $('fileOpenJson').click());
    }
    $('fileOpenJson').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          applyLoadedProjectPayload(parsed, false);
        } catch (err) {
          showToast(t('toastInvalidJson'));
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Share Link
    $('btnShareLink').addEventListener('click', () => {
      const compact = Object.assign({}, state);
      const b64 = btoa(encodeURIComponent(JSON.stringify(compact)));
      const url = `${window.location.origin}${window.location.pathname}#cfg=${b64}`;
      window.history.replaceState(null, '', `#cfg=${b64}`);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => showToast(t('toastLinkCopied')));
      } else {
        showToast(t('toastLinkCopied'));
      }
    });

    // Build Option Switcher (Kit za sastavljanje only)
    document.querySelectorAll('#buildOptionSwitcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.buildOption = 'kit';
        updateQuoteDisplay();
      });
    });

    // Responsive Slide-In / Slide-Out Sidebar Drawer ("Konfiguriraj")
    const isMobileViewport = () => window.matchMedia('(max-width: 860px)').matches;
    const setDrawerOpen = (open) => {
      const wantOpen = !!open;
      if (isMobileViewport()) {
        document.body.classList.toggle('drawer-open', wantOpen);
        document.body.classList.remove('sidebar-collapsed');
      } else {
        document.body.classList.toggle('sidebar-collapsed', !wantOpen);
        document.body.classList.remove('drawer-open');
      }
      if ($('btnToggleDrawer')) {
        $('btnToggleDrawer').setAttribute('aria-expanded', wantOpen ? 'true' : 'false');
      }
      // Resize Three.js / 2D viewport smoothly after transition
      setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 320);
    };

    if ($('btnToggleDrawer')) {
      $('btnToggleDrawer').addEventListener('click', () => {
        const currentlyOpen = isMobileViewport()
          ? document.body.classList.contains('drawer-open')
          : !document.body.classList.contains('sidebar-collapsed');
        setDrawerOpen(!currentlyOpen);
      });
    }
    if ($('btnCloseDrawer')) {
      $('btnCloseDrawer').addEventListener('click', () => setDrawerOpen(false));
    }
    if ($('drawerBackdrop')) {
      $('drawerBackdrop').addEventListener('click', () => setDrawerOpen(false));
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('drawer-open')) {
        setDrawerOpen(false);
      }
    });
    window.addEventListener('resize', () => {
      if (!isMobileViewport() && document.body.classList.contains('drawer-open')) {
        document.body.classList.remove('drawer-open');
      }
    });

    // Open unified Quote / Print / Send Mail Modal (Clients cannot download DXFs directly!)
    $('btnOpenQuoteModal').addEventListener('click', () => openQuoteModal(false));
    if ($('btnQuickPrintQuote')) {
      $('btnQuickPrintQuote').addEventListener('click', () => openQuoteModal(true));
    }
    $('btnCloseQuoteModal').addEventListener('click', () => { $('quoteModal').style.display = 'none'; });
    $('btnDoneQuoteModal').addEventListener('click', () => { $('quoteModal').style.display = 'none'; });
    $('btnPrintOffer').addEventListener('click', () => window.print());
    $('btnPrintOfferAfter').addEventListener('click', () => window.print());

    // Submit Quote -> Email DXFs + Cost/Profit Excel (.xlsx) ZIP to dalmafence@gmail.com
    $('quoteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentModel || !currentQuote) return;

      const freshTurnstileToken =
        quoteTurnstileToken ||
        (window.turnstile && quoteTurnstileWidgetId !== null && typeof window.turnstile.getResponse === 'function'
          ? (window.turnstile.getResponse(quoteTurnstileWidgetId) || '')
          : '');

      const errBox = $('mailErrorBox');
      errBox.style.display = 'none';

      const isProdDomain = /(^|\.)dalmafence\.com$/i.test(window.location.hostname || '');
      if (isProdDomain && !freshTurnstileToken) {
        errBox.textContent = state.lang === 'en'
          ? 'Please complete the human verification check before sending your inquiry.'
          : 'Molimo potvrdite sigurnosnu provjeru (da niste robot) prije slanja upita.';
        errBox.style.display = 'block';
        return;
      }

      const clientInfo = {
        name: $('inpClientName').value.trim(),
        email: $('inpClientEmail').value.trim(),
        phone: $('inpClientPhone').value.trim(),
        notes: $('inpClientNotes').value.trim(),
        turnstileToken: freshTurnstileToken,
        honeypot: $('inpHpCompany') ? $('inpHpCompany').value : '',
      };

      const submitBtn = $('btnSubmitQuote');
      const submitTxt = $('btnSubmitQuoteText');
      submitBtn.disabled = true;
      submitTxt.textContent = t('sendingBtn');

      try {
        const res = await Mailer.sendQuoteByEmail(
          currentModel,
          currentQuote,
          pricingCfg,
          clientInfo,
          activeQuoteId
        );
        $('quoteForm').style.display = 'none';
        const srvMsgHtml = res.serverMessage
          ? `<div style="margin-top:8px;padding:7px 10px;border-radius:7px;background:rgba(59,130,246,0.12);font-size:11.5px;">Odgovor poslužitelja: <strong>${res.serverMessage}</strong></div>`
          : '';
        const activationHint = res.mode === 'formsubmit'
          ? `<div style="margin-top:8px;font-size:11px;opacity:0.85;">Ako je ovo prvo slanje putem FormSubmit.co, provjerite Inbox/Spam na <strong>${res.recipient}</strong> za aktivacijski link.</div>`
          : '';
        $('mailSuccessDetail').innerHTML = `
          Ponuda <strong>${res.quoteId}</strong> (${Pricing.fmtEur(currentQuote.priceGross, currentQuote.currency)})
          poslana je na <strong>${res.recipient}</strong> u jednoj ZIP arhivi
          (<code>${res.zipFilename}</code>, ${res.zipSizeKb} KB — tehnički nacrti i dokumentacija narudžbe).
          ${srvMsgHtml}
          ${activationHint}
        `;
        $('mailSuccessBox').style.display = 'block';
        showToast(`Upit ${res.quoteId} poslan na ${res.recipient}!`);
      } catch (err) {
        if (err && err.message === 'FILE_PROTOCOL') {
          errBox.innerHTML = `
            <strong>Slanje e-pošte zahtijeva HTTP/HTTPS poslužitelj.</strong><br/>
            Pokrenite <code>POKRENI.bat</code> u mapi projekta (otvara <code>http://localhost:8765</code>) ili postavite konfigurator na web hosting.
          `;
        } else {
          errBox.textContent = `Greška pri slanju na ${pricingCfg.recipientEmail}: ${err.message || err}`;
        }
        errBox.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
        submitTxt.textContent = t('sendNowBtn');
        // Turnstile tokens are single-use: always reset after every submission attempt
        quoteTurnstileToken = '';
        if (window.turnstile && quoteTurnstileWidgetId !== null) {
          try { window.turnstile.reset(quoteTurnstileWidgetId); } catch (e) {}
        }
      }
    });

    // Admin Modal & PIN Gate
    $('btnAdmin').addEventListener('click', openAdminModal);
    $('btnCloseAdminModal').addEventListener('click', () => { $('adminModal').style.display = 'none'; });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        openAdminModal();
      }
    });

    const resolveAdminAuthUrl = () => {
      const host = (window.location && window.location.hostname) || '';
      if (host === 'dalmafence.com' || host === 'www.dalmafence.com') {
        return '/api/admin-auth';
      }
      return 'https://dalmafence.com/api/admin-auth';
    };

    const tryUnlockAdmin = async () => {
      const inp = $('inpAdminPinCheck');
      const btn = $('btnUnlockAdmin');
      const errEl = $('adminPinError');
      const entered = inp.value;
      if (!entered) {
        errEl.textContent = t('wrongPin');
        errEl.style.display = 'block';
        return;
      }

      errEl.style.display = 'none';
      btn.disabled = true;
      btn.textContent = t('verifyingBtn');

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
          $('adminModal').style.display = 'none';
          syncAdminInputsFromCfg();
          updateAdminKpis();
          ensureAdminTurnstileRendered();
          scrollToAdminSection();
          showToast('Admin način otključan — nesting, stijenka/radijus i profit sada su u izborniku!');
        } else if (res.status === 429 || (data && data.locked)) {
          const mins = (data && data.retryAfterMinutes) || 15;
          errEl.textContent = state.lang === 'en'
            ? `Too many failed attempts. Locked for ${mins} min.`
            : `Previše pogrešnih pokušaja. Pristup zaključan na ${mins} min.`;
          errEl.style.display = 'block';
          inp.value = '';
        } else {
          const rem = data && typeof data.remainingAttempts === 'number' ? data.remainingAttempts : null;
          errEl.textContent = rem !== null
            ? (state.lang === 'en' ? `${t('wrongPin')} (${rem} attempts left)` : `${t('wrongPin')} (preostalo pokušaja: ${rem})`)
            : t('wrongPin');
          errEl.style.display = 'block';
          inp.value = '';
          inp.focus();
        }
      } catch (e) {
        errEl.textContent = state.lang === 'en'
          ? 'Server verification unavailable (check internet connection).'
          : 'Provjera PIN-a na poslužitelju nije dostupna (provjerite internet vezu).';
        errEl.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = t('unlockBtn');
      }
    };
    $('btnUnlockAdmin').addEventListener('click', tryUnlockAdmin);
    $('inpAdminPinCheck').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryUnlockAdmin();
    });
    if ($('btnTogglePinEye')) {
      $('btnTogglePinEye').addEventListener('click', () => {
        const inp = $('inpAdminPinCheck');
        const showing = inp.type === 'text';
        inp.type = showing ? 'password' : 'text';
        if ($('iconPinEyeShow')) $('iconPinEyeShow').style.display = showing ? 'block' : 'none';
        if ($('iconPinEyeHide')) $('iconPinEyeHide').style.display = showing ? 'none' : 'block';
        inp.focus();
      });
    }

    if ($('btnScrollToAdmin')) {
      $('btnScrollToAdmin').addEventListener('click', scrollToAdminSection);
    }
    if ($('btnLockAdmin')) {
      $('btnLockAdmin').addEventListener('click', lockAdminMode);
    }

    // Admin Seasonal 3D Ambiance Preview & On/Off Override (public visitors always use automatic date!)
    const updateAdminSeasonalUI = () => {
      if (!view3d) return;
      const info = view3d.getSeasonalInfo();
      const labels = {
        christmas: '🎄 Božić (snijeg + mali bor)',
        newyear: '🎆 Nova godina (prskalice + vatromet)',
        stpatricks: '☘️ St. Patrick\'s Day (lonac zlata, duga, šešir + djeteline)',
        easter: '🐰 Uskrs (košara s jajima + zeko)',
        none: 'Standardno (bez blagdanskog ukrasa)',
      };
      const statusEl = $('adminSeasonalStatus');
      if (statusEl) {
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yyyy = now.getFullYear();
        const modeTxt = info.mode === 'auto'
          ? `Automatski (${dd}.${mm}.${yyyy}.) → ${labels[info.autoTheme] || labels.none}`
          : (info.mode === 'off'
            ? `Pregled isključen (kupcima je automatski: ${labels[info.autoTheme] || labels.none})`
            : `Admin pregled: ${labels[info.activeTheme] || labels.none} (kupcima automatski po datumu)`);
        statusEl.textContent = modeTxt;
      }
      document.querySelectorAll('#adminSeasonalBtns .preset-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.season === info.mode);
      });
    };
    document.querySelectorAll('#adminSeasonalBtns .preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!adminUnlocked || !view3d) return;
        view3d.setSeasonalMode(btn.dataset.season || 'auto');
        updateAdminSeasonalUI();
      });
    });
    // Sync status readout once view3d is created
    setTimeout(updateAdminSeasonalUI, 0);

    // Admin pricing inputs (live recalc + save to localStorage)
    const bindAdminNum = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        if (isNaN(v)) return;
        pricingCfg[key] = v;
        Pricing.savePricing(pricingCfg);
        updateQuoteDisplay();
      });
    };
    bindAdminNum('admSteelKg', 'steelPricePerKg');
    bindAdminNum('admWastePct', 'wastePercent');
    bindAdminNum('admLaserM', 'laserCutPerMeter8mm');
    bindAdminNum('admPierce', 'piercePerHole');
    bindAdminNum('admEngraveM', 'engravePerMeter');
    bindAdminNum('admLaserSetupFee', 'laserVendorSetupFee');
    bindAdminNum('admLaserHourlyCost', 'laserVendorHourlyCost');
    bindAdminNum('admSetupFee', 'setupAndPackFee');
    bindAdminNum('admMarginPct', 'marginPercent');
    bindAdminNum('admVatPct', 'vatPercent');

    $('admRecipient').addEventListener('input', (e) => {
      pricingCfg.recipientEmail = e.target.value.trim() || 'dalmafence@gmail.com';
      Pricing.savePricing(pricingCfg);
    });
    $('admMailMode').addEventListener('change', (e) => {
      pricingCfg.mailMode = e.target.value;
      Pricing.savePricing(pricingCfg);
    });

    // Admin Test Mail button (protected by dedicated Admin Turnstile widget!)
    $('btnAdminTestMail').addEventListener('click', async () => {
      if (!currentModel || !currentQuote) return;
      const btn = $('btnAdminTestMail');
      const msgEl = $('adminTestMailMsg');
      const freshAdminToken =
        adminTurnstileToken ||
        (window.turnstile && adminTurnstileWidgetId !== null && typeof window.turnstile.getResponse === 'function'
          ? (window.turnstile.getResponse(adminTurnstileWidgetId) || '')
          : '');

      const isProdDomain = /(^|\.)dalmafence\.com$/i.test(window.location.hostname || '');
      if (isProdDomain && !freshAdminToken) {
        msgEl.style.display = 'block';
        msgEl.style.color = '#f87171';
        msgEl.textContent = 'Molimo prvo potvrdite kvačicu ispod (da niste robot) pa kliknite Testni mail.';
        ensureAdminTurnstileRendered();
        return;
      }

      btn.disabled = true;
      msgEl.style.display = 'block';
      msgEl.style.color = 'var(--text-muted)';
      msgEl.textContent = 'Šaljem testni mail (1 ZIP arhiva: CypCut DXF nestovi + IGES nestovi + Excel + upute + 3D projekt)...';
      try {
        const qid = 'TEST-' + Pricing.generateQuoteId();
        const res = await Mailer.sendQuoteByEmail(
          currentModel,
          currentQuote,
          pricingCfg,
          {
            name: 'Admin Test',
            email: pricingCfg.recipientEmail,
            phone: '-',
            notes: 'Test slanja (samo nestovi u 1 ZIP arhivi)',
            turnstileToken: freshAdminToken,
            honeypot: '',
          },
          qid
        );
        msgEl.style.color = '#4ade80';
        msgEl.textContent = `✓ Poslana 1 ZIP arhiva (${res.zipFilename}, ${res.zipSizeKb} KB) na ${res.recipient}! ${res.serverMessage}`;
      } catch (err) {
        msgEl.style.color = '#f87171';
        msgEl.textContent = `✗ Greška: ${err.message || err}`;
      } finally {
        btn.disabled = false;
        adminTurnstileToken = '';
        if (window.turnstile && adminTurnstileWidgetId !== null) {
          try { window.turnstile.reset(adminTurnstileWidgetId); } catch (e) {}
        }
      }
    });

    // Admin-only Test Export Buttons (Assembly HLR PDF, Procurement PDF, IGES .igs, Excel .xlsx & Full ZIP)
    if ($('btnAdminDownloadAssemblyPdf')) {
      $('btnAdminDownloadAssemblyPdf').addEventListener('click', () => {
        if (!currentModel || !global.WTG.AssemblyGuide || !global.WTG.AssemblyGuide.generateAssemblyPdfBlob) return;
        const qid = activeQuoteId || Pricing.generateQuoteId();
        const clientName = ($('inpClientName') && $('inpClientName').value.trim()) || 'Interni nalog';
        const blob = global.WTG.AssemblyGuide.generateAssemblyPdfBlob(
          currentModel,
          { name: clientName },
          qid
        );
        const fname = `UPUTE_SASTAVLJANJE_I_VARENJE_${qid}.pdf`;
        DXF.triggerDownload(blob, fname);
        showToast(`SolidWorks HLR Upute za sastavljanje preuzete (${fname})!`);
      });
    }
    if ($('btnAdminDownloadProcurementPdf')) {
      $('btnAdminDownloadProcurementPdf').addEventListener('click', () => {
        if (!currentModel || !currentQuote || !global.WTG.ProcurementPDF) return;
        const qid = activeQuoteId || Pricing.generateQuoteId();
        const clientName = ($('inpClientName') && $('inpClientName').value.trim()) || 'Interni nalog';
        const blob = global.WTG.ProcurementPDF.generateProcurementPdfBlob(
          currentModel,
          currentQuote,
          { name: clientName },
          qid
        );
        const fname = `Nabava_Materijala_${qid}.pdf`;
        DXF.triggerDownload(blob, fname);
        showToast(`PDF za nabavu materijala preuzet (${fname})!`);
      });
    }
    if ($('btnAdminDownloadIgs')) {
      $('btnAdminDownloadIgs').addEventListener('click', () => {
        if (!currentModel || !currentModel.tubeNesting || !currentModel.tubeNesting.bars.length || !global.WTG.IGES) {
          showToast('Uključite noge od cijevi za IGES izvoz.');
          return;
        }
        const bar = currentModel.tubeNesting.bars[0];
        const d = currentModel.dims;
        const rOutVal = d.legTubeOuterRadius != null ? d.legTubeOuterRadius : d.legTubeWall * 2;
        const fname = `NEST_CIJEV_1_${bar.spec.id}_${d.legTubeW}x${d.legTubeD}x${d.legTubeWall}_R${rOutVal}.igs`;
        const igsText = global.WTG.IGES.exportNestedBarIGS(bar, d.legTubeW, d.legTubeD, d.legTubeWall, fname, rOutVal);
        const blob = new Blob([igsText], { type: 'model/iges' });
        DXF.triggerDownload(blob, fname);
        showToast(`IGES (.igs) za laser cijevi preuzet (${fname})!`);
      });
    }
    $('btnAdminDownloadXlsx').addEventListener('click', () => {
      if (!adminUnlocked || !currentModel || !currentQuote) return;
      const qid = Pricing.generateQuoteId();
      const blob = Excel.generateCostProfitXlsxBlob(currentModel, currentQuote, { name: 'Interni test' }, qid);
      DXF.triggerDownload(blob, `Trosak_i_Profit_${qid}.xlsx`);
      showToast('Excel tablica troška i profita (.xlsx) preuzeta!');
    });
    $('btnAdminDownloadZip').addEventListener('click', async () => {
      if (!adminUnlocked || !currentModel || !currentQuote) return;
      const qid = Pricing.generateQuoteId();
      const testClient = { name: 'Dalmafence Test' };
      const pkg = await DXF.exportOrderPackageZipBlobAsync(currentModel, currentQuote, testClient, qid, pricingCfg);
      const kb = Math.max(1, Math.round(pkg.zipBlob.size / 1024));
      const zipName = DXF.buildOrderZipFilename(testClient, qid);
      DXF.triggerDownload(pkg.zipBlob, zipName);
      showToast(`ZIP arhiva (${zipName}, ${kb} KB — nestovi + Excel + Nabava PDF + upute + 3D projekt) preuzeta!`);
    });
  }

  // ==========================================================================
  // Boot
  // ==========================================================================
  function init() {
    loadFromUrlHash();

    view2d = new View2D($('mount2D'), {
      onHoverPart: handleHoverPart,
      onToolChange: (tool) => {
        $('btnToolRuler').classList.toggle('active', tool === 'ruler');
        const pill = $('toolHintPill');
        if (tool === 'ruler') {
          pill.textContent = t('rulerHint');
          pill.style.display = 'block';
        } else {
          pill.style.display = 'none';
        }
      },
    });

    if (ViewTubes && $('mountTubes')) {
      viewTubes = new ViewTubes($('mountTubes'));
    }

    view3d = new View3D($('mount3D'), {
      onHoverPart: handleHoverPart,
    });
    view3d.setShowDimensions(state.showDimensions);
    view3d.setRenderHoles(state.renderHoles3D);
    view3d.setHighlightParts(state.highlightParts3D);
    view3d.setExploded(state.exploded);

    bindUI();
    applyTheme(state.theme);
    applyI18n();
    syncControlsFromState();
    rebuildAll(true);
    setViewMode(adminUnlocked ? (state.viewMode || '3d') : '3d');
  }

  window.addEventListener('DOMContentLoaded', init);
})(window);
