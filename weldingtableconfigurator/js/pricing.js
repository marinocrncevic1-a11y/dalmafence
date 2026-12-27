/* ============================================================================
 * pricing.js — Cost, Margin, Profit & Client Quote Calculation Engine
 * ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'wtg_dalmafence_pricing_v4';
  const LEGACY_STORAGE_KEYS = ['wtg_dalmafence_pricing_v3', 'wtg_dalmafence_pricing_v2'];

  const DEFAULT_PRICING = {
    recipientEmail: 'dalmafence@gmail.com',
    mailMode: 'php', // 'php' (web hosting api/send-quote.php) | 'formsubmit'
    customEndpoint: 'api/send-quote.php',
    currency: '€',
    steelPricePerKg: 1.55,       // €/kg raw S235/S355 sheet steel
    legTubePricePerKg: 1.85,     // €/kg structural SHS/RHS steel tube
    footLevelingPrice: 14,       // €/pc heavy M20 leveling foot
    footCastorPrice: 32,         // €/pc Ø100 industrial swivel castor with brake
    footComboPrice: 48,          // €/pc Footmaster 2-in-1 wheel + leveling foot
    wastePercent: 18,            // % nesting/kerf scrap factor
    laserCutPerMeter8mm: 1.85,   // €/m baseline for 8mm steel (scales with thickness)
    piercePerHole: 0.06,         // €/hole laser piercing cost
    engravePerMeter: 0.45,       // €/m laser marking
    laserVendorSetupFee: 0,      // € optional flat subcontractor setup/program fee per order
    laserVendorHourlyCost: 45,   // €/h estimated 3 kW fiber laser (O2 oxygen) operating cost (machine+O2+power+consumables+operator)
    setupAndPackFee: 35,         // € CAD prep, nesting & packaging
    optionSkirtHolesFee: 15,     // € surcharge when side skirt holes enabled (+ cut & pierce)
    optionEngravingFee: 10,      // € surcharge when grid engraving enabled (+ meter rate)
    optionRibsFee: 20,           // € surcharge when internal support ribs enabled (+ steel & cut)
    optionRibTrussFee: 25,       // € surcharge when triangular truss rib cutouts enabled
    optionReliefFee: 18,         // € surcharge when dog-bone arc corner reliefs enabled
    optionLegPlatesFee: 15,      // € surcharge when bottom leg plates enabled (+ steel & cut)
    optionLegsFee: 20,           // € surcharge when tube legs + brackets enabled (+ tube steel)
    weldingBaseFee: 220,         // € base labor if "Gotov zavareni stol"
    weldingPerKg: 0.45,          // €/kg handling/welding/grinding labor
    marginPercent: 81.25,        // % markup on production cost (1.45×1.25 = 1.8125 -> keeps exact final price while 0% VAT goes into profit!)
    vatPercent: 0,               // % PDV (0% = izvan sustava PDV-a; set 25% when VAT-registered)
    deliveryDaysKit: '5–7 radnih dana',
    deliveryDaysWelded: '10–14 radnih dana',
  };

  function loadPricing() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const base = Object.assign({}, DEFAULT_PRICING);
        // Preserve recipient email & mail mode from previous storage versions if present
        for (const oldKey of LEGACY_STORAGE_KEYS) {
          try {
            const oldRaw = localStorage.getItem(oldKey);
            if (oldRaw) {
              const oldParsed = JSON.parse(oldRaw);
              if (oldParsed && oldParsed.recipientEmail) base.recipientEmail = oldParsed.recipientEmail;
              if (oldParsed && oldParsed.mailMode) base.mailMode = oldParsed.mailMode;
              break;
            }
          } catch (_) {}
        }
        return base;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') delete parsed.adminPin;
      return Object.assign({}, DEFAULT_PRICING, parsed);
    } catch (e) {
      return Object.assign({}, DEFAULT_PRICING);
    }
  }

  function savePricing(pricing) {
    try {
      const clean = Object.assign({}, pricing);
      delete clean.adminPin;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  /**
   * Calculate full cost breakdown, profit margin, and client offer price
   * buildOption: 'kit' (DIY rezani dijelovi) | 'welded' (Gotov zavareni stol)
   */
  function calculateQuote(model, pricingCfg, buildOption) {
    const p = Object.assign({}, DEFAULT_PRICING, pricingCfg || {});
    const m = model.metrics;
    const t = model.dims.t;
    const option = 'kit';

    const tableSheetWeightKg = m.tableSheetWeightKg != null ? m.tableSheetWeightKg : (m.sheetWeightKg != null ? m.sheetWeightKg : m.totalWeightKg);
    const sheetWeightKg = m.sheetWeightKg != null ? m.sheetWeightKg : m.totalWeightKg;
    const legTubesWeightKg = m.legTubesTotalWeightKg || 0;
    const netWeightKg = m.totalWeightKg;
    const wasteFactor = 1 + (Number(p.wastePercent) || 0) / 100;
    const tableGrossWeightKg = tableSheetWeightKg * wasteFactor;
    const grossWeightKg = sheetWeightKg * wasteFactor;
    const tableCutLengthM = (m.tableCutLengthMm != null ? m.tableCutLengthMm : m.totalCutLengthMm) / 1000;
    const tableEngraveLengthM = (m.tableEngraveMm != null ? m.tableEngraveMm : m.totalEngraveMm) / 1000;
    const tableHolesCount = m.tableHolesCount != null ? m.tableHolesCount : m.totalHolesCount;
    const cutLengthM = m.totalCutLengthMm / 1000;
    const engraveLengthM = m.totalEngraveMm / 1000;
    const holesCount = m.totalHolesCount;

    // Thickness multiplier for laser cutting speed (8mm = 1.0x)
    const thicknessFactor = Math.max(0.55, Math.pow(t / 8, 0.85));
    const effectiveCutRate = round2((Number(p.laserCutPerMeter8mm) || 0) * thicknessFactor);

    // Leg tubes (included in steel price); castors & leveling feet are NOT included in price (visual idea only!)
    const enableLegs = !!model.dims.enableLegs;
    const legsCount = enableLegs ? (model.dims.totalLegsCount || 0) : 0;
    const legFootType = model.dims.legFootType || 'combo';
    const footUnitCost = 0; // Wheels & leveling feet excluded from price (idea/visualization only)
    const legTubeRate = Number(p.legTubePricePerKg) || 1.85;

    const steelRate = Number(p.steelPricePerKg) || 0;
    const pierceRate = Number(p.piercePerHole) || 0;
    const engraveRate = Number(p.engravePerMeter) || 0;
    const marginPct = Math.max(0, Number(p.marginPercent) || 0);
    const vatPct = Math.max(0, Number(p.vatPercent) || 0);

    // Per-tool & total Accessories (Alati za pričvršćivanje) cost & client price breakdown
    const accData = model.accessories || { catalogDetails: [], totalToolCount: 0, totalLaserParts: 0 };
    const accessoriesBreakdown = [];
    let accessoriesCost = 0;
    let accMaterialCost = 0;
    let accLaserCutCost = 0;
    let accPierceCost = 0;
    const accUnitPriceNetMap = {};
    const accUnitPriceGrossMap = {};

    for (const item of (accData.catalogDetails || [])) {
      const uMatCost = item.unitWeightKg * wasteFactor * steelRate;
      const uCutCost = (item.unitCutLengthMm / 1000) * effectiveCutRate;
      const uPierceCost = item.unitHolesCount * pierceRate;
      const uCost = round2(uMatCost + uCutCost + uPierceCost);
      const uPriceNet = round2(uCost * (1 + marginPct / 100));
      const uPriceGross = round2(uPriceNet * (1 + vatPct / 100));
      const lineCost = round2(uCost * item.qty);
      const linePriceNet = round2(uPriceNet * item.qty);
      const linePriceGross = round2(uPriceGross * item.qty);

      accUnitPriceNetMap[item.id] = uPriceNet;
      accUnitPriceGrossMap[item.id] = uPriceGross;
      accessoriesCost = round2(accessoriesCost + lineCost);
      accMaterialCost = round2(accMaterialCost + uMatCost * item.qty);
      accLaserCutCost = round2(accLaserCutCost + uCutCost * item.qty);
      accPierceCost = round2(accPierceCost + uPierceCost * item.qty);

      accessoriesBreakdown.push({
        id: item.id,
        code: item.code,
        category: item.category || 'standard',
        tier: item.tier,
        kind: item.kind,
        nameHr: item.nameHr,
        nameEn: item.nameEn,
        funcHr: item.funcHr,
        funcEn: item.funcEn,
        dimsText: item.dimsText,
        subPartsPerTool: item.subPartsPerTool,
        qty: item.qty,
        unitWeightKg: round2(item.unitWeightKg),
        totalWeightKg: round2(item.totalWeightKg),
        unitCost: uCost,
        unitPriceNet: uPriceNet,
        unitPriceGross: uPriceGross,
        lineCost,
        linePriceNet,
        linePriceGross,
      });
    }

    // Compute live package totals (gross EUR) for Start / Pro / Master buttons
    const packagePricesGross = {};
    if (global.WTG && global.WTG.Accessories && global.WTG.Accessories.PACKAGES) {
      const pkgs = global.WTG.Accessories.PACKAGES;
      for (const pk of Object.keys(pkgs)) {
        let sumG = 0;
        const itemsMap = pkgs[pk].items || {};
        for (const tid of Object.keys(itemsMap)) {
          sumG += (accUnitPriceGrossMap[tid] || 0) * (itemsMap[tid] || 0);
        }
        packagePricesGross[pk] = round2(sumG);
      }
    }

    // Individual production cost lines (Table lines separated cleanly from Accessories line!)
    const materialCost = round2(tableGrossWeightKg * steelRate);
    const legTubesCost = enableLegs ? round2(legTubesWeightKg * 1.08 * legTubeRate) : 0; // +8% saw-cut waste
    const legHardwareCost = 0; // Excluded from price by Dalmafence policy (idea only)
    const laserCutCost = round2(tableCutLengthM * effectiveCutRate);
    const pierceCost = round2(tableHolesCount * pierceRate);
    const engraveCost = round2(tableEngraveLengthM * engraveRate);
    const laserSubcontractSetupCost = round2(Math.max(0, Number(p.laserVendorSetupFee) || 0));
    const setupCost = round2(Number(p.setupAndPackFee) || 0);
    const weldingCost = 0;

    // Separate Outsourced Laser-Cutting Subcontract Cost (Table + Accessories combined!)
    const totalMaterialCost = round2(materialCost + legTubesCost + accMaterialCost);
    const laserSubcontractCutCost = round2(laserCutCost + accLaserCutCost);
    const laserSubcontractPierceCost = round2(pierceCost + accPierceCost);
    const laserSubcontractEngraveCost = round2(engraveCost);
    const laserSubcontractTotal = round2(
      laserSubcontractCutCost + laserSubcontractPierceCost + laserSubcontractEngraveCost + laserSubcontractSetupCost
    );
    const laserVendorVatPct = vatPct > 0 ? vatPct : 25;
    const laserSubcontractGross = round2(laserSubcontractTotal * (1 + laserVendorVatPct / 100));

    // Per-checkbox paid option surcharges (every checked option adds cost!)
    const cfg = model.cfg || {};
    const grossMult = (1 + marginPct / 100) * (1 + vatPct / 100);
    const feeSkirtHoles = round2(Number(p.optionSkirtHolesFee) || 15);
    const feeEngraving  = round2(Number(p.optionEngravingFee)  || 10);
    const feeRibs       = round2(Number(p.optionRibsFee)       || 20);
    const feeRibTruss   = round2(Number(p.optionRibTrussFee)   || 25);
    const feeRelief     = round2(Number(p.optionReliefFee)     || 18);
    const feeLegPlates  = round2(Number(p.optionLegPlatesFee)  || 15);
    const feeLegs       = round2(Number(p.optionLegsFee)       || 20);

    const activeOptionsList = [];
    let optionsAddonCost = 0;
    if (cfg.enableSkirtHoles) { optionsAddonCost += feeSkirtHoles; activeOptionsList.push('Rupe na bočnicama'); }
    if (cfg.enableEngraving)  { optionsAddonCost += feeEngraving;  activeOptionsList.push('Graviranje mreže'); }
    if (cfg.enableRibs)       { optionsAddonCost += feeRibs;       activeOptionsList.push('Potporna rebra'); }
    if (cfg.enableRibs && cfg.enableRibTruss) { optionsAddonCost += feeRibTruss; activeOptionsList.push('Trokutasti prorezi'); }
    if (cfg.enableRelief)     { optionsAddonCost += feeRelief;     activeOptionsList.push('Dog-bone rasterećenja'); }
    if (cfg.enableLegPlates)  { optionsAddonCost += feeLegPlates;  activeOptionsList.push('Donje ploče za noge'); }
    if (enableLegs)           { optionsAddonCost += feeLegs;       activeOptionsList.push('Noge od cijevi'); }
    optionsAddonCost = round2(optionsAddonCost);

    const optionFeesGross = {
      skirtHoles: round2(feeSkirtHoles * grossMult),
      engraving:  round2(feeEngraving  * grossMult),
      ribs:       round2(feeRibs       * grossMult),
      ribTruss:   round2(feeRibTruss   * grossMult),
      relief:     round2(feeRelief     * grossMult),
      legPlates:  round2(feeLegPlates  * grossMult),
      legs:       round2(feeLegs       * grossMult),
    };
    const optionsAddonPriceGross = round2(optionsAddonCost * grossMult);

    const totalCost = round2(materialCost + legTubesCost + legHardwareCost + laserCutCost + pierceCost + engraveCost + accessoriesCost + laserSubcontractSetupCost + setupCost + optionsAddonCost + weldingCost);
    const profit = round2(totalCost * (marginPct / 100));
    const priceNet = round2(totalCost + profit);
    const vatAmount = round2(priceNet * (vatPct / 100));
    const priceGross = round2(priceNet + vatAmount);
    const profitMarginOnRevenuePct = priceNet > 0 ? round2((profit / priceNet) * 100) : 0;

    const accessoriesPriceNet = round2(accessoriesCost * (1 + marginPct / 100));
    const accessoriesPriceGross = round2(accessoriesPriceNet * (1 + vatPct / 100));

    const nst = model.nesting || null;
    const nestedSheetsCount = nst ? (nst.totalSheets || 0) : 0;
    const nestedSheetAreaM2 = nst ? round2(nst.totalSheetAreaM2 || 0) : 0;
    const nestedUtilPct = nst ? round2(nst.utilizationPct || 0) : 0;
    const nestedScrapPct = nst ? round2(nst.scrapPct || 0) : 0;
    const nestedSheetsSummary = nst && nst.totalSheets > 0
      ? `${nst.totalSheets} kom: ${nst.formatSummary} (iskor. ${nst.utilizationPct.toFixed(1)}%)`
      : '—';

    // Estimated 3 kW Fiber Laser (O2 Oxygen on mild steel S235/S355) Runtime & Subcontractor Profit
    // Real 3 kW O2 speeds: ~3.28 m/min @ 4mm, ~2.04 m/min @ 6mm, ~1.45 m/min @ 8mm, ~1.11 m/min @ 10mm, ~0.90 m/min @ 12mm
    const cutSpeedMMin = Math.max(0.30, 1.45 * Math.pow(8 / Math.max(2, t), 1.18));
    // Real 3 kW O2 multi-stage pierce + rapid move between holes (~0.95 s @ 8mm)
    const pierceSecEach = 0.95 * Math.pow(Math.max(2, t) / 8, 1.25);
    const sheetsHandlingMin = 12 + Math.max(1, nestedSheetsCount) * 4;
    const laserRunMinutes = round2(
      (cutLengthM / cutSpeedMMin) + ((holesCount * pierceSecEach) / 60) + (engraveLengthM / 12) + sheetsHandlingMin
    );
    const laserRunHours = laserRunMinutes / 60;
    const laserVendorHourlyCost = Math.max(10, Number(p.laserVendorHourlyCost) || 45);
    const laserVendorInternalCost = round2(laserRunHours * laserVendorHourlyCost);
    const laserVendorProfit = round2(laserSubcontractTotal - laserVendorInternalCost);
    const laserVendorMarginPct = laserSubcontractTotal > 0 ? round2((laserVendorProfit / laserSubcontractTotal) * 100) : 0;
    const laserEffectiveHourlyRate = laserRunHours > 0 ? round2(laserSubcontractTotal / laserRunHours) : 0;

    const tn = model.tubeNesting || null;
    const tubeBarsCount = tn ? (tn.totalBars || 0) : 0;
    const tubeTotalStockM = tn ? round2(tn.totalStockM || 0) : 0;
    const tubeUtilPct = tn ? round2(tn.utilizationPct || 0) : 0;
    const tubeDeadZoneMm = tn ? (tn.deadZoneMm || 300) : 300;
    const tubeNestingSummary = tn && tn.totalBars > 0
      ? `${tn.formatSummary} (iskor. ${tn.utilizationPct.toFixed(1)}%, mrtva zona ${Math.round(tn.deadZoneMm / 10)} cm)`
      : '—';

    return {
      buildOption: option,
      currency: p.currency || '€',
      nestedSheetsCount,
      nestedSheetAreaM2,
      nestedUtilPct,
      nestedScrapPct,
      nestedSheetsSummary,
      tubeBarsCount,
      tubeTotalStockM,
      tubeUtilPct,
      tubeDeadZoneMm,
      tubeNestingSummary,
      netWeightKg: round2(netWeightKg),
      sheetWeightKg: round2(sheetWeightKg),
      tableSheetWeightKg: round2(tableSheetWeightKg),
      tableGrossWeightKg: round2(tableGrossWeightKg),
      tableCutLengthM: round2(tableCutLengthM),
      tableHolesCount,
      tableEngraveLengthM: round2(tableEngraveLengthM),
      legTubesWeightKg: round2(legTubesWeightKg),
      grossWeightKg: round2(grossWeightKg),
      accessoriesCount: accData.totalToolCount || 0,
      accessoriesLaserParts: accData.totalLaserParts || 0,
      accessoriesWeightKg: round2(m.accessoriesWeightKg || 0),
      accessoriesCost,
      accessoriesPriceNet,
      accessoriesPriceGross,
      accessoriesBreakdown,
      packagePricesGross,
      wastePercent: Number(p.wastePercent) || 0,
      steelPricePerKg: Number(p.steelPricePerKg) || 0,
      legTubePricePerKg: legTubeRate,
      enableLegs,
      legsCount,
      legFootType,
      footUnitCost,
      cutLengthM: round2(cutLengthM),
      effectiveCutRate,
      holesCount,
      piercePerHole: Number(p.piercePerHole) || 0,
      engraveLengthM: round2(engraveLengthM),
      engravePerMeter: Number(p.engravePerMeter) || 0,
      materialCost,
      accMaterialCost,
      totalMaterialCost,
      legTubesCost,
      legHardwareCost,
      laserCutCost,
      pierceCost,
      engraveCost,
      accLaserCutCost,
      accPierceCost,
      laserSubcontractCutCost,
      laserSubcontractPierceCost,
      laserSubcontractEngraveCost,
      laserSubcontractSetupCost,
      laserSubcontractTotal,
      laserSubcontractGross,
      laserRunMinutes,
      laserRunHours: round2(laserRunHours),
      laserVendorHourlyCost,
      laserVendorInternalCost,
      laserVendorProfit,
      laserVendorMarginPct,
      laserEffectiveHourlyRate,
      setupCost,
      optionsAddonCost,
      optionsAddonPriceGross,
      optionFeesGross,
      activeOptionsCount: activeOptionsList.length,
      activeOptionsList,
      weldingCost,
      totalCost,
      marginPct,
      profit,
      profitMarginOnRevenuePct,
      priceNet,
      vatPct,
      vatAmount,
      priceGross,
      deliveryEstimate: option === 'welded' ? p.deliveryDaysWelded : p.deliveryDaysKit,
    };
  }

  /**
   * Compute the EXACT real gross price delta (material + laser cutting + piercing +
   * engraving + tube steel + CAD/option fee + margin + VAT) for toggling each checkbox
   * option relative to the current configuration — guaranteed to match Ukupna cijena
   * ponude down to the cent when the user checks or unchecks any option!
   */
  function calculateOptionDeltas(currentModel, currentQuote, pricingCfg) {
    const fallback = (currentQuote && currentQuote.optionFeesGross) || {};
    if (!currentModel || !currentModel.cfg || !global.WTG || !global.WTG.Geometry) {
      return {
        skirtHoles: fallback.skirtHoles || 0,
        engraving: fallback.engraving || 0,
        ribs: fallback.ribs || 0,
        ribTruss: fallback.ribTruss || 0,
        relief: fallback.relief || 0,
        legPlates: (fallback.legPlates || 0) + (fallback.legs || 0),
      };
    }

    const baseCfg = currentModel.cfg;
    const baseGross = Number(currentQuote ? currentQuote.priceGross : 0);
    const evalGross = (patch) => {
      const altCfg = Object.assign({}, baseCfg, patch);
      const altModel = global.WTG.Geometry.generateModel(altCfg, { skipNesting: true });
      return calculateQuote(altModel, pricingCfg, 'kit').priceGross;
    };

    const toggleDelta = (isCurrentlyOn, onPatch, offPatch) => {
      if (isCurrentlyOn) {
        return round2(baseGross - evalGross(offPatch));
      }
      return round2(evalGross(onPatch) - baseGross);
    };

    const legsOn = !!(baseCfg.enableLegPlates || baseCfg.enableLegs);

    let ribTrussDelta;
    if (baseCfg.enableRibs) {
      ribTrussDelta = toggleDelta(!!baseCfg.enableRibTruss, { enableRibTruss: true }, { enableRibTruss: false });
    } else {
      ribTrussDelta = round2(
        evalGross({ enableRibs: true, enableRibTruss: true }) -
        evalGross({ enableRibs: true, enableRibTruss: false })
      );
    }

    return {
      skirtHoles: toggleDelta(!!baseCfg.enableSkirtHoles, { enableSkirtHoles: true }, { enableSkirtHoles: false }),
      engraving:  toggleDelta(!!baseCfg.enableEngraving,  { enableEngraving: true },  { enableEngraving: false }),
      ribs:       toggleDelta(!!baseCfg.enableRibs,       { enableRibs: true },       { enableRibs: false }),
      ribTruss:   ribTrussDelta,
      relief:     toggleDelta(!!baseCfg.enableRelief,     { enableRelief: true },     { enableRelief: false }),
      legPlates:  toggleDelta(
        legsOn,
        { enableLegPlates: true, enableLegs: true },
        { enableLegPlates: false, enableLegs: false }
      ),
    };
  }

  function generateQuoteId() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const rnd = String(Math.floor(1000 + Math.random() * 9000));
    return `DF-${y}${m}${day}-${rnd}`;
  }

  function fmtEur(val, currency) {
    const c = currency || '€';
    return `${Number(val || 0).toLocaleString('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c}`;
  }

  global.WTG = global.WTG || {};
  global.WTG.Pricing = {
    DEFAULT_PRICING,
    loadPricing,
    savePricing,
    calculateQuote,
    calculateOptionDeltas,
    generateQuoteId,
    fmtEur,
  };
})(window);
