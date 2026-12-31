/* ============================================================================
 * view3d.js — Interactive Three.js 3D Multi-Segment Sheet Metal Fence Viewer
 *
 * Supports:
 *  - 3 Architectural Modes:
 *      1. 'zidic'    (Continuous concrete parapet wall + coping along all segments)
 *      2. 'balkon'   (Cantilevered balcony terrace slab + tiled deck + facade wall)
 *      3. 'stubiste' (Stepped concrete stairs under sloped runs + landing slabs)
 *  - Multi-segment polylines (Left/Right, Up/Down/Straight, arbitrary angles, gaps)
 *  - Shared corner posts (1 post per vertex) & open-end "Na zid" (no post, panel
 *    flush against rendered architectural house wall with M8 wall anchors!)
 *  - True 3D extruded laser-cut panels (incl. sheared parallelogram stair panels!)
 * ========================================================================== */
(function (global) {
  'use strict';

  const S = 0.001; // 1 mm = 0.001 Three.js world units (meters)
  const DEG2RAD = Math.PI / 180;

  /* ==================== PROCEDURAL ARCHITECTURAL PBR TEXTURES ====================
   * 100% offline procedural Canvas PBR textures (color + bump + roughness) for:
   *  - Dalmatian troweled mineral plaster wall (Zidić / Fasada)
   *  - Brushed limestone / Brač stone coping (Kapa zidića)
   *  - Architectural courtyard paving slabs (Tlo + sjene)
   *  - Outdoor porcelain terrace tiles (Balkon)
   *  - Matte fine-structure powder coat (Plastifikacija fina struktura mat)
   *  - Patinated Corten rust steel (Corten)
   *  - Hot-dip galvanized zinc spangle (Vruće cinčanje HDG)
   * =============================================================================== */
  function seededRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function isHolidaySeason(d) {
    const dt = d || new Date();
    const m = dt.getMonth() + 1;
    const day = dt.getDate();
    return (m === 12 && day >= 24) || (m === 1 && day <= 7);
  }

  function isNewYearSeason(d) {
    const dt = d || new Date();
    const m = dt.getMonth() + 1;
    const day = dt.getDate();
    return (m === 12 && day === 31) || (m === 1 && day <= 2); // Stara & Nova godina: 31.12. – 02.01.!
  }

  function computeEasterSunday(year) {
    // Exact Gregorian Meeus/Jones/Butcher Computus algorithm (valid for any year!)
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  function isEasterSeason(d) {
    const dt = d || new Date();
    const easter = computeEasterSunday(dt.getFullYear());
    const curMid = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const diffDays = Math.round((curMid - easter) / 86400000);
    return diffDays >= -7 && diffDays <= 7; // Od Cvjetnice (Uskrs - 7 dana) do 7 dana poslije Uskrsa!
  }

  function isStPatricksSeason(d) {
    const dt = d || new Date();
    const m = dt.getMonth() + 1;
    const day = dt.getDate();
    return m === 3 && day >= 14 && day <= 18; // St. Patrick's Day: 14.03. – 18.03.!
  }

  function detectAutoSeason(d) {
    if (isHolidaySeason(d)) return 'advent';
    if (isStPatricksSeason(d)) return 'stpatricks';
    if (isEasterSeason(d)) return 'easter';
    return 'normal';
  }

  // Real IANA Timezone -> approximate [latDeg, lonDeg] for exact worldwide astronomical sunrise/sunset!
  const TZ_COORDS = {
    // Hrvatska, Balkan & srednja Europa
    'Europe/Zagreb': [45.0, 16.0], 'Europe/Belgrade': [44.8, 20.5], 'Europe/Sarajevo': [43.9, 18.4],
    'Europe/Ljubljana': [46.1, 14.5], 'Europe/Podgorica': [42.4, 19.3], 'Europe/Skopje': [42.0, 21.4],
    'Europe/Vienna': [48.2, 16.4], 'Europe/Berlin': [52.5, 13.4], 'Europe/Zurich': [47.4, 8.5],
    'Europe/Rome': [41.9, 12.5], 'Europe/Paris': [48.9, 2.3], 'Europe/Madrid': [40.4, -3.7],
    'Europe/Lisbon': [38.7, -9.1], 'Europe/London': [51.5, -0.1], 'Europe/Dublin': [53.3, -6.3],
    'Europe/Amsterdam': [52.4, 4.9], 'Europe/Brussels': [50.8, 4.4], 'Europe/Prague': [50.1, 14.4],
    'Europe/Budapest': [47.5, 19.0], 'Europe/Warsaw': [52.2, 21.0], 'Europe/Bratislava': [48.1, 17.1],
    'Europe/Athens': [38.0, 23.7], 'Europe/Bucharest': [44.4, 26.1], 'Europe/Sofia': [42.7, 23.3],
    'Europe/Stockholm': [59.3, 18.1], 'Europe/Oslo': [59.9, 10.8], 'Europe/Copenhagen': [55.7, 12.6],
    'Europe/Helsinki': [60.2, 24.9], 'Europe/Istanbul': [41.0, 29.0], 'Europe/Kyiv': [50.5, 30.5],
    'Europe/Moscow': [55.8, 37.6], 'Atlantic/Reykjavik': [64.1, -21.9],
    // Sjeverna & Južna Amerika
    'America/New_York': [40.7, -74.0], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105.0],
    'America/Los_Angeles': [34.1, -118.2], 'America/Phoenix': [33.4, -112.1], 'America/Anchorage': [61.2, -149.9],
    'America/Toronto': [43.7, -79.4], 'America/Vancouver': [49.3, -123.1], 'America/Montreal': [45.5, -73.6],
    'America/Mexico_City': [19.4, -99.1], 'America/Sao_Paulo': [-23.6, -46.6],
    'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'America/Santiago': [-33.4, -70.7],
    'America/Bogota': [4.7, -74.1], 'America/Lima': [-12.0, -77.0], 'Pacific/Honolulu': [21.3, -157.8],
    // Australija, Novi Zeland, Azija & Afrika
    'Australia/Sydney': [-33.9, 151.2], 'Australia/Melbourne': [-37.8, 145.0],
    'Australia/Brisbane': [-27.5, 153.0], 'Australia/Perth': [-31.9, 115.9],
    'Australia/Adelaide': [-34.9, 138.6], 'Pacific/Auckland': [-36.8, 174.8],
    'Asia/Tokyo': [35.7, 139.7], 'Asia/Seoul': [37.6, 127.0], 'Asia/Shanghai': [31.2, 121.5],
    'Asia/Hong_Kong': [22.3, 114.2], 'Asia/Singapore': [1.3, 103.8], 'Asia/Bangkok': [13.8, 100.5],
    'Asia/Dubai': [25.2, 55.3], 'Asia/Riyadh': [24.7, 46.7], 'Asia/Kolkata': [22.6, 88.4],
    'Asia/Jerusalem': [31.8, 35.2], 'Africa/Cairo': [30.0, 31.2], 'Africa/Johannesburg': [-26.2, 28.0],
    'Africa/Lagos': [6.5, 3.4], 'Africa/Casablanca': [33.6, -7.6], 'Africa/Nairobi': [-1.3, 36.8],
  };

  function getVisitorTimezoneCoords(dt) {
    let tz = '';
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (_) { tz = ''; }
    if (tz && TZ_COORDS[tz]) {
      return { tz, lat: TZ_COORDS[tz][0], lon: TZ_COORDS[tz][1] };
    }
    // Smart fallback using browser UTC offset & IANA region prefix
    const tzOffsetHr = -dt.getTimezoneOffset() / 60;
    const lon = Math.max(-180, Math.min(180, tzOffsetHr * 15));
    let lat = 43.5;
    if (/^(Australia|Antarctica|Pacific\/Auckland|Pacific\/Fiji)/i.test(tz)) lat = -33.5;
    else if (/^Africa\//i.test(tz)) lat = 5.0;
    else if (/^Asia\//i.test(tz)) lat = 30.0;
    else if (/^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|Lima|La_Paz)/i.test(tz)) lat = -28.0;
    else if (/^America\//i.test(tz)) lat = 39.0;
    return { tz: tz || `UTC${tzOffsetHr >= 0 ? '+' : ''}${tzOffsetHr}`, lat, lon };
  }

  function formatHm(hrFloat) {
    if (hrFloat == null || !isFinite(hrFloat)) return '--:--';
    const norm = ((hrFloat % 24) + 24) % 24;
    let h = Math.floor(norm);
    let m = Math.round((norm - h) * 60);
    if (m >= 60) { m = 0; h = (h + 1) % 24; }
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function computeLocalSolarInfo(d) {
    const dt = d || new Date();
    const { tz, lat, lon } = getVisitorTimezoneCoords(dt);
    const y = dt.getFullYear();
    // Day of year in visitor's local timezone (1..366)
    const dayOfYear = Math.floor((Date.UTC(y, dt.getMonth(), dt.getDate()) - Date.UTC(y, 0, 0)) / 86400000);
    const B = (2 * Math.PI / 365) * (dayOfYear - 81);
    const decl = 0.4091 * Math.sin(B); // Solar declination (rad)
    const eotMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // Equation of time (min)
    const latRad = lat * DEG2RAD;
    const cosW = (-0.01454 - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
    const tzOffsetHr = -dt.getTimezoneOffset() / 60;
    const solarNoonHr = 12 + tzOffsetHr - (lon / 15) - (eotMin / 60);
    const curHr = dt.getHours() + dt.getMinutes() / 60;

    if (cosW > 1) {
      return { tz, isDay: false, riseHr: null, setHr: null, riseStr: 'Polarna noć', setStr: '' };
    }
    if (cosW < -1) {
      return { tz, isDay: true, riseHr: 0, setHr: 24, riseStr: 'Polarni dan', setStr: '' };
    }
    const halfDayHr = (Math.acos(cosW) * 180 / Math.PI) / 15;
    const riseHr = solarNoonHr - halfDayHr;
    const setHr = solarNoonHr + halfDayHr;
    const isDay = curHr >= riseHr && curHr < setHr;
    return { tz, isDay, riseHr, setHr, riseStr: formatHm(riseHr), setStr: formatHm(setHr) };
  }

  function isDaytimeNow(d) {
    return computeLocalSolarInfo(d).isDay;
  }

  function computeAutoEnvironment(d) {
    const dt = d || new Date();
    const solar = computeLocalSolarInfo(dt);
    const season = detectAutoSeason(dt);
    const lighting = solar.isDay ? 'daylight' : 'studio';
    // Novogodišnji vatromet (31.12.–02.01.) pali se ISKLJUČIVO PO NOĆI — po danu nema vatrometa!
    const fireworks = isNewYearSeason(dt) && !solar.isDay;
    return { season, fireworks, lighting, solar };
  }

  function formatHrDate(dt) {
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    return `${dd}.${mm}.`;
  }

  function getAutoScheduleInfo(d) {
    const dt = d || new Date();
    const yr = dt.getFullYear();
    const easter = computeEasterSunday(yr);
    const eStart = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 7);
    const eEnd = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 7);
    const env = computeAutoEnvironment(dt);
    const sunWindow = env.solar.setStr ? `${env.solar.riseStr} – ${env.solar.setStr}` : env.solar.riseStr;
    return {
      year: yr,
      todayStr: `${formatHrDate(dt)}${yr}.`,
      easterStr: `${formatHrDate(easter)}${yr}.`,
      easterWindowStr: `${formatHrDate(eStart)} – ${formatHrDate(eEnd)}`,
      tz: env.solar.tz,
      sunWindow,
      env,
    };
  }

  function lawnHash2(ix, iz) {
    let px = (ix * 123.34) % 1; if (px < 0) px += 1;
    let pz = (iz * 456.21) % 1; if (pz < 0) pz += 1;
    const d = px * (px + 45.32) + pz * (pz + 45.32);
    px += d; pz += d;
    const v = (px * pz) % 1;
    return v < 0 ? v + 1 : v;
  }

  function lawnNoise2(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fz = fz * fz * (3 - 2 * fz);
    const a = lawnHash2(ix, iz);
    const b = lawnHash2(ix + 1, iz);
    const c = lawnHash2(ix, iz + 1);
    const d = lawnHash2(ix + 1, iz + 1);
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fz;
  }

  function lawnFbm2(x, z) {
    let v = 0, amp = 0.5, px = x, pz = z;
    for (let i = 0; i < 4; i++) {
      v += amp * lawnNoise2(px, pz);
      const nx = (0.80 * px - 0.60 * pz) * 2.03 + 17.1;
      const nz = (0.60 * px + 0.80 * pz) * 2.03 + 31.7;
      px = nx; pz = nz;
      amp *= 0.5;
    }
    return v;
  }

  function makeCanvasTex(size, drawFn, isColor = true, repeat = 1) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 8;
    if (isColor) {
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function scaleBoxUVs(geo, w, h, d, tileSizeM = 1.0) {
    const pos = geo.attributes.position;
    const nrm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (ny > 0.5) uv.setXY(i, (x + w * 0.5) / tileSizeM, (z + d * 0.5) / tileSizeM);
      else if (nx > 0.5) uv.setXY(i, (z + d * 0.5) / tileSizeM, (y + h * 0.5) / tileSizeM);
      else uv.setXY(i, (x + w * 0.5) / tileSizeM, (y + h * 0.5) / tileSizeM);
    }
    uv.needsUpdate = true;
    return geo;
  }

  function buildArchitecturalTextures() {
    // 1. Troweled Dalmatian Architectural Plaster / Concrete Wall (Zidić & Fasada)
    const plasterColor = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(101);
      ctx.fillStyle = '#c8bfb0';
      ctx.fillRect(0, 0, N, N);
      // Organic plaster clouding / mineral troweling
      for (let i = 0; i < 480; i++) {
        const x = rnd() * N, y = rnd() * N, r = 16 + rnd() * 54;
        const dark = rnd() > 0.48;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, dark ? 'rgba(138,128,114,0.20)' : 'rgba(235,228,215,0.18)');
        g.addColorStop(1, 'rgba(200,191,176,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      // Tactile mineral aggregate stucco grain (zaribana fasada / beton)
      const img = ctx.getImageData(0, 0, N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() - 0.5) * 32;
        d[i]     = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.96));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.90));
      }
      ctx.putImageData(img, 0, 0);
      // Visible subtle stucco pores & trowel arcs
      for (let i = 0; i < 1600; i++) {
        const x = rnd() * N, y = rnd() * N, sz = 1 + rnd() * 2.2;
        ctx.fillStyle = rnd() > 0.4 ? 'rgba(92,84,72,0.18)' : 'rgba(248,244,236,0.16)';
        ctx.fillRect(x, y, sz, sz);
      }
      ctx.strokeStyle = 'rgba(105,96,84,0.12)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 110; i++) {
        const x = rnd() * N, y = rnd() * N, rad = 14 + rnd() * 30, a0 = rnd() * 6.28;
        ctx.beginPath(); ctx.arc(x, y, rad, a0, a0 + 1.0); ctx.stroke();
      }
    }, true, 1);

    const plasterBump = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(102);
      const img = ctx.createImageData(N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.floor(85 + rnd() * 90);
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      for (let i = 0; i < 3600; i++) {
        const x = rnd() * N, y = rnd() * N, r = 1.0 + rnd() * 2.4;
        const c = rnd() > 0.45 ? 230 : 45;
        ctx.fillStyle = `rgba(${c},${c},${c},0.55)`;
        ctx.fillRect(x, y, r, r);
      }
    }, false, 1);

    // 2. Dalmatian Brushed Limestone Coping (Kapa zidića — Brački kamen / travertin)
    const stoneColor = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(201);
      ctx.fillStyle = '#ddd5c5';
      ctx.fillRect(0, 0, N, N);
      // Horizontal limestone mineral veining
      for (let i = 0; i < 85; i++) {
        const y = rnd() * N;
        ctx.strokeStyle = rnd() > 0.45 ? 'rgba(154,143,126,0.28)' : 'rgba(252,248,238,0.30)';
        ctx.lineWidth = 2 + rnd() * 8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(N * 0.33, y + (rnd() - 0.5) * 20, N * 0.66, y + (rnd() - 0.5) * 20, N, y);
        ctx.stroke();
      }
      // Natural limestone micro-pores
      for (let i = 0; i < 1400; i++) {
        const x = rnd() * N, y = rnd() * N, w = 1.2 + rnd() * 5, h = 1 + rnd() * 1.8;
        ctx.fillStyle = `rgba(116,107,94,${(0.12 + rnd() * 0.18).toFixed(2)})`;
        ctx.fillRect(x, y, w, h);
      }
      // Crisp stone slab joint line every ~1 m
      ctx.strokeStyle = 'rgba(85,78,68,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(1.5, 0); ctx.lineTo(1.5, N); ctx.stroke();
    }, true, 1);

    const stoneBump = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(202);
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, N, N);
      for (let i = 0; i < 1800; i++) {
        const x = rnd() * N, y = rnd() * N, w = 1 + rnd() * 4.5, h = 1 + rnd() * 2;
        ctx.fillStyle = rnd() > 0.35 ? 'rgba(40,40,40,0.45)' : 'rgba(200,200,200,0.35)';
        ctx.fillRect(x, y, w, h);
      }
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, 3, N);
    }, false, 1);

    // 3. 100% Seamless Toroidally-Wrapped Micro-Turf (ZERO tile seams! Large organic patches come from world-space fBM!)
    const makeGrassTurf = (palette, seed) => makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(seed);
      ctx.fillStyle = palette.base;
      ctx.fillRect(0, 0, N, N);
      // Uniform toroidally-wrapped fine mowed grass micro-strokes (NO edge-clipped blotches -> ZERO grid/tiles!)
      const drawWrappedStroke = (x0, y0, dx, dy, style, lw) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = lw;
        for (let ox = -1; ox <= 1; ox++) {
          const sx = x0 + ox * N;
          if (sx + Math.max(0, dx) < -2 || sx + Math.min(0, dx) > N + 2) continue;
          for (let oy = -1; oy <= 1; oy++) {
            const sy = y0 + oy * N;
            if (sy + Math.max(0, dy) < -2 || sy + Math.min(0, dy) > N + 2) continue;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + dx, sy + dy);
            ctx.stroke();
          }
        }
      };
      for (let i = 0; i < 12000; i++) {
        const x = rnd() * N, y = rnd() * N;
        const len = 2.0 + rnd() * 5.0;
        const ang = rnd() * Math.PI * 2;
        drawWrappedStroke(
          x, y, Math.cos(ang) * len, Math.sin(ang) * len,
          palette.blades[Math.floor(rnd() * palette.blades.length)],
          0.7 + rnd() * 0.95
        );
      }
      // Fine isotropic pixel grain (completely seamless by definition)
      const img = ctx.getImageData(0, 0, N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() - 0.5) * 14;
        d[i]     = Math.max(0, Math.min(255, d[i] + n * 0.92));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.75));
      }
      ctx.putImageData(img, 0, 0);
    }, true, 70);

    const groundDayColor = makeGrassTurf({
      base: '#4d6734',
      blades: [
        'rgba(104,134,64,0.44)',
        'rgba(82,110,50,0.48)',
        'rgba(58,82,36,0.44)',
        'rgba(122,144,74,0.30)',
        'rgba(130,122,74,0.18)',
      ],
    }, 301);
    const groundStudioColor = makeGrassTurf({
      base: '#203c2a',
      blades: [
        'rgba(62,108,72,0.44)',
        'rgba(42,82,54,0.48)',
        'rgba(26,56,36,0.44)',
        'rgba(82,122,80,0.26)',
      ],
    }, 302);
    const groundBump = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(303);
      ctx.fillStyle = '#7e7e7e';
      ctx.fillRect(0, 0, N, N);
      for (let i = 0; i < 8500; i++) {
        const x = rnd() * N, y = rnd() * N, len = 2 + rnd() * 4.5;
        const a = rnd() * Math.PI * 2;
        const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
        const c = rnd() > 0.45 ? 192 : 62;
        ctx.strokeStyle = `rgba(${c},${c},${c},0.42)`;
        ctx.lineWidth = 1.0;
        for (let ox = -1; ox <= 1; ox++) {
          const sx = x + ox * N;
          if (sx + Math.max(0, dx) < -2 || sx + Math.min(0, dx) > N + 2) continue;
          for (let oy = -1; oy <= 1; oy++) {
            const sy = y + oy * N;
            if (sy + Math.max(0, dy) < -2 || sy + Math.min(0, dy) > N + 2) continue;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx, sy + dy); ctx.stroke();
          }
        }
      }
    }, false, 70);

    // Soft ground contact ambient-occlusion skirt under concrete zidić & walls (grounds concrete into grass!)
    const contactAoTex = makeCanvasTex(256, (ctx, N) => {
      ctx.clearRect(0, 0, N, N);
      const g = ctx.createLinearGradient(0, 0, 0, N);
      g.addColorStop(0.00, 'rgba(16,24,12,0.0)');
      g.addColorStop(0.24, 'rgba(16,24,12,0.24)');
      g.addColorStop(0.42, 'rgba(12,18,9,0.56)');
      g.addColorStop(0.58, 'rgba(12,18,9,0.56)');
      g.addColorStop(0.76, 'rgba(16,24,12,0.24)');
      g.addColorStop(1.00, 'rgba(16,24,12,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, N, N);
    }, false, 1);
    contactAoTex.wrapS = THREE.ClampToEdgeWrapping;
    contactAoTex.wrapT = THREE.ClampToEdgeWrapping;

    // 3b. Holiday Winter Snow Ground (100% seamless toroidally-wrapped crystalline snow + frost sparkle!)
    const makeSnowGround = (baseHex, driftA, driftB, seed) => makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(seed);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, N, N);
      const drawWrap = (x0, y0, dx, dy, style, lw) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = lw;
        for (let ox = -1; ox <= 1; ox++) {
          const sx = x0 + ox * N;
          if (sx + Math.max(0, dx) < -3 || sx + Math.min(0, dx) > N + 3) continue;
          for (let oy = -1; oy <= 1; oy++) {
            const sy = y0 + oy * N;
            if (sy + Math.max(0, dy) < -3 || sy + Math.min(0, dy) > N + 3) continue;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx, sy + dy); ctx.stroke();
          }
        }
      };
      // Subtle wind-swept snow ripples & powdery micro-texture
      for (let i = 0; i < 4200; i++) {
        const x = rnd() * N, y = rnd() * N, len = 4 + rnd() * 14;
        const a = -0.25 + (rnd() - 0.5) * 0.45;
        drawWrap(x, y, Math.cos(a) * len, Math.sin(a) * len, rnd() > 0.5 ? driftA : driftB, 1.0 + rnd() * 1.6);
      }
      const img = ctx.getImageData(0, 0, N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() - 0.5) * 14;
        const sp = rnd() > 0.994 ? 26 : 0; // crisp crystalline ice sparkle
        d[i]     = Math.max(0, Math.min(255, d[i] + n * 0.9 + sp));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.95 + sp));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n + sp));
      }
      ctx.putImageData(img, 0, 0);
    }, true, 56);

    const snowDayColor = makeSnowGround('#dde7f0', 'rgba(255,255,255,0.34)', 'rgba(182,202,222,0.26)', 311);
    const snowStudioColor = makeSnowGround('#7f9aa6', 'rgba(176,204,218,0.28)', 'rgba(72,102,116,0.28)', 312);
    const snowBump = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(313);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, N, N);
      const img = ctx.getImageData(0, 0, N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.floor(108 + rnd() * 44);
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }, false, 56);

    // Soft circular snowflake sprite + warm golden fairy-light glow halo sprite
    const snowFlakeTex = makeCanvasTex(64, (ctx, N) => {
      ctx.clearRect(0, 0, N, N);
      const g = ctx.createRadialGradient(N / 2, N / 2, 1, N / 2, N / 2, N * 0.48);
      g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.45, 'rgba(240,248,255,0.78)');
      g.addColorStop(1.0, 'rgba(220,238,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, N, N);
    }, false, 1);
    snowFlakeTex.wrapS = THREE.ClampToEdgeWrapping;
    snowFlakeTex.wrapT = THREE.ClampToEdgeWrapping;

    const lightGlowTex = makeCanvasTex(64, (ctx, N) => {
      ctx.clearRect(0, 0, N, N);
      const g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N * 0.5);
      g.addColorStop(0.0, 'rgba(255,248,214,1.0)');
      g.addColorStop(0.28, 'rgba(255,204,96,0.75)');
      g.addColorStop(0.62, 'rgba(255,164,48,0.22)');
      g.addColorStop(1.0, 'rgba(255,140,20,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, N, N);
    }, true, 1);
    lightGlowTex.wrapS = THREE.ClampToEdgeWrapping;
    lightGlowTex.wrapT = THREE.ClampToEdgeWrapping;

    // 3c. Hand-Painted Traditional Croatian & Spring Easter Egg (Pisanice) Textures (4 distinct designs!)
    const makeEggTex = (baseHex, drawDecor) => makeCanvasTex(256, (ctx, N) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, N, N);
      // Soft glossy highlight sheen band
      const gr = ctx.createLinearGradient(0, 0, 0, N);
      gr.addColorStop(0.0, 'rgba(255,255,255,0.16)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      gr.addColorStop(1.0, 'rgba(0,0,0,0.16)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, N, N);
      drawDecor(ctx, N);
    }, true, 1);

    const drawZigzag = (ctx, N, y, amp, waves, col, lw) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i <= waves * 2; i++) {
        const x = (i / (waves * 2)) * N;
        const yy = y + (i % 2 === 0 ? -amp : amp);
        if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    };
    const drawDotsRow = (ctx, N, y, count, rad, col) => {
      ctx.fillStyle = col;
      for (let i = 0; i < count; i++) {
        const x = ((i + 0.5) / count) * N;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      }
    };

    const easterEggTexs = [
      // 1. Traditional Crimson-Red & Gold Croatian Pisanica
      makeEggTex('#c9242b', (ctx, N) => {
        ctx.fillStyle = '#f5d061';
        ctx.fillRect(0, N * 0.43, N, N * 0.14);
        drawZigzag(ctx, N, N * 0.50, 12, 8, '#8c1218', 4);
        drawZigzag(ctx, N, N * 0.32, 10, 8, '#fff7e0', 3.5);
        drawZigzag(ctx, N, N * 0.68, 10, 8, '#fff7e0', 3.5);
        drawDotsRow(ctx, N, N * 0.22, 12, 5.5, '#f5d061');
        drawDotsRow(ctx, N, N * 0.78, 12, 5.5, '#f5d061');
      }),
      // 2. Spring Pastel Sky-Blue & Creamy White Polka Dots + Gold Ribbon
      makeEggTex('#479fd8', (ctx, N) => {
        drawDotsRow(ctx, N, N * 0.25, 8, 9, '#fffdf6');
        drawDotsRow(ctx, N, N * 0.75, 8, 9, '#fffdf6');
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(0, N * 0.45, N, N * 0.10);
        drawZigzag(ctx, N, N * 0.50, 9, 10, '#e5a928', 3.5);
        drawDotsRow(ctx, N, N * 0.38, 12, 4, '#ffe27a');
        drawDotsRow(ctx, N, N * 0.62, 12, 4, '#ffe27a');
      }),
      // 3. Sunny Buttercup-Yellow & Emerald Spring Floral Vine
      makeEggTex('#f2c230', (ctx, N) => {
        drawZigzag(ctx, N, N * 0.50, 18, 6, '#2f8a48', 5);
        drawDotsRow(ctx, N, N * 0.50, 6, 8, '#e85d75');
        drawDotsRow(ctx, N, N * 0.50, 6, 3.5, '#fff9d6');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, N * 0.28, N, 5);
        ctx.fillRect(0, N * 0.72, N, 5);
        drawDotsRow(ctx, N, N * 0.20, 10, 5, '#46a85c');
        drawDotsRow(ctx, N, N * 0.80, 10, 5, '#46a85c');
      }),
      // 4. Soft Spring Lavender & Champagne-Gold Stripes + Pearl Dots
      makeEggTex('#986ad4', (ctx, N) => {
        ctx.fillStyle = '#f4d97c';
        ctx.fillRect(0, N * 0.42, N, 6);
        ctx.fillRect(0, N * 0.58, N, 6);
        drawDotsRow(ctx, N, N * 0.50, 10, 7, '#fff9ec');
        drawDotsRow(ctx, N, N * 0.50, 10, 3.2, '#e36387');
        drawZigzag(ctx, N, N * 0.28, 11, 8, '#f4d97c', 4);
        drawZigzag(ctx, N, N * 0.72, 11, 8, '#f4d97c', 4);
      }),
    ];

    // 3d. Realistic Agouti European Wild Rabbit Fur PBR Texture (color + directional fine hair bump)
    const rabbitFurColor = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(7711);
      ctx.fillStyle = '#8b7256';
      ctx.fillRect(0, 0, N, N);
      // Soft natural mottled agouti fur patches
      for (let i = 0; i < 260; i++) {
        const x = rnd() * N, y = rnd() * N, r = 12 + rnd() * 34;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rnd() > 0.48 ? 'rgba(62,46,31,0.22)' : 'rgba(186,158,120,0.22)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      // 14,000 fine directional agouti hair strands (dark umber guard hairs + golden-buff tips + soft grey undercoat)
      const hairCols = [
        'rgba(52,38,26,0.55)',
        'rgba(92,70,48,0.58)',
        'rgba(148,120,86,0.56)',
        'rgba(196,170,132,0.48)',
        'rgba(166,118,74,0.40)',
        'rgba(218,204,182,0.34)',
      ];
      for (let i = 0; i < 14000; i++) {
        const x = rnd() * N, y = rnd() * N;
        const len = 6 + rnd() * 14;
        const ang = (rnd() - 0.5) * 0.24; // flowing cleanly front-to-back along body
        ctx.strokeStyle = hairCols[Math.floor(rnd() * hairCols.length)];
        ctx.lineWidth = 0.7 + rnd() * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
    }, true, 2);

    const rabbitFurBump = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(7712);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, N, N);
      for (let i = 0; i < 11000; i++) {
        const x = rnd() * N, y = rnd() * N, len = 5 + rnd() * 12;
        const a = (rnd() - 0.5) * 0.24;
        const c = rnd() > 0.45 ? 210 : 48;
        ctx.strokeStyle = `rgba(${c},${c},${c},0.48)`;
        ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
      }
    }, false, 2);

    // 4. Outdoor Balcony Porcelain Tile (60x60 cm)
    const makePaver = (baseHex, jointRgba, seed) => makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(seed);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, N, N);
      const grid = 2, step = N / grid;
      for (let gx = 0; gx < grid; gx++) {
        for (let gy = 0; gy < grid; gy++) {
          const tint = (rnd() - 0.5) * 24;
          ctx.fillStyle = tint > 0 ? `rgba(255,248,236,${(tint / 170).toFixed(3)})` : `rgba(38,34,28,${(-tint / 170).toFixed(3)})`;
          ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
        }
      }
      ctx.strokeStyle = jointRgba;
      ctx.lineWidth = 4;
      for (let k = 0; k < grid; k++) {
        const p = k * step + 2;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, N); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(N, p); ctx.stroke();
      }
    }, true, 1);
    const balconyTileColor = makePaver('#cfc9be', 'rgba(95,90,82,0.42)', 401);

    // 5. Matte Powder-Coat Fine-Structure Bump (Plastifikacija fina struktura mat)
    const powderBump = makeCanvasTex(256, (ctx, N) => {
      const rnd = seededRng(501);
      const img = ctx.createImageData(N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.floor(114 + rnd() * 28);
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }, false, 6);

    // 6. Real Patinated Corten Steel Texture (color + rough bump)
    const cortenColor = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(601);
      ctx.fillStyle = '#8d431f';
      ctx.fillRect(0, 0, N, N);
      const palette = ['rgba(176,84,34,0.22)', 'rgba(112,48,22,0.24)', 'rgba(198,108,42,0.16)', 'rgba(72,30,15,0.22)'];
      for (let i = 0; i < 520; i++) {
        const x = rnd() * N, y = rnd() * N, rx = 14 + rnd() * 48, ry = 18 + rnd() * 68;
        ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.4, 0, Math.PI * 2); ctx.fill();
      }
      const img = ctx.getImageData(0, 0, N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() - 0.5) * 26;
        d[i]     = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.7));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.45));
      }
      ctx.putImageData(img, 0, 0);
    }, true, 1.2);

    const cortenBump = makeCanvasTex(256, (ctx, N) => {
      const rnd = seededRng(602);
      const img = ctx.createImageData(N, N);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.floor(80 + rnd() * 95);
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }, false, 2);

    // 7. Real Hot-Dip Galvanized Zinc Spangle (Vruće cinčanje HDG)
    const hdgColor = makeCanvasTex(512, (ctx, N) => {
      const rnd = seededRng(701);
      ctx.fillStyle = '#bac3ca';
      ctx.fillRect(0, 0, N, N);
      for (let i = 0; i < 650; i++) {
        const x = rnd() * N, y = rnd() * N, r = 6 + rnd() * 20;
        const sh = Math.floor(158 + rnd() * 64);
        ctx.fillStyle = `rgba(${sh},${sh + 4},${sh + 8},0.55)`;
        ctx.beginPath();
        const sides = 4 + Math.floor(rnd() * 3);
        const a0 = rnd() * 6.28;
        for (let k = 0; k < sides; k++) {
          const a = a0 + (k / sides) * 6.28;
          const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      }
    }, true, 1.5);

    return {
      plasterColor, plasterBump,
      stoneColor, stoneBump,
      groundDayColor, groundStudioColor, groundBump, contactAoTex,
      snowDayColor, snowStudioColor, snowBump, snowFlakeTex, lightGlowTex, easterEggTexs, rabbitFurColor, rabbitFurBump,
      balconyTileColor,
      powderBump,
      cortenColor, cortenBump,
      hdgColor,
    };
  }

  function makeMoonTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rnd = seededRng(1969);
    // Silvery-ivory lunar highlands base
    ctx.fillStyle = '#e7e4dc';
    ctx.fillRect(0, 0, 512, 256);
    // Soft lunar maria (large dark basaltic seas — Mare Tranquillitatis, Imbrium, Serenitatis!)
    const maria = [
      [180, 105, 58, 42], [248, 92, 46, 36], [295, 118, 42, 34],
      [212, 148, 52, 32], [142, 134, 34, 28], [335, 136, 30, 26],
      [268, 152, 28, 22], [160, 82, 32, 24],
    ];
    for (const [mx, my, rx, ry] of maria) {
      const g = ctx.createRadialGradient(mx, my, 4, mx, my, rx);
      g.addColorStop(0.0, 'rgba(132,135,142,0.52)');
      g.addColorStop(0.65, 'rgba(150,152,158,0.28)');
      g.addColorStop(1.0, 'rgba(180,180,182,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(mx, my, rx, ry, (rnd() - 0.5) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp lunar craters with bright sunlit ejecta rims
    for (let i = 0; i < 140; i++) {
      const x = rnd() * 512, y = 24 + rnd() * 208, r = 1.5 + rnd() * 8.5;
      ctx.fillStyle = `rgba(120,122,128,${(0.14 + rnd() * 0.22).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,252,245,0.22)';
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.92, 0, Math.PI * 2); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Infinite-Resolution GPU Astrophotography & Atmospheric Sky Shader:
   *  - NIGHT (`☾ Noć`): Domain-warped 6-octave filamentary Milky Way (warm Sagittarius core +
   *    sapphire spiral arms + intricate dark Great Rift dust lanes + faint H-alpha nebula wisps)
   *    + 3-layer razor-sharp procedural starfield + atmospheric horizon extinction & airglow!
   *  - DAY (`☀ Dan`): Physical Rayleigh sky-blue gradient + Mie golden solar glow & crisp Sun disc
   *    + volumetric 6-octave self-shadowed drifting cumulus clouds (zero cartoon spheres, zero blur)!
   *  - ADVENT DAY (`❄ Advent` + `☀ Dan`): Crisp winter Alpine snowy sky.
   */
  function makeSkyDomeMaterial(isDaylight, isHoliday, windUniform) {
    const uTime = windUniform || { value: 0 };
    const isDayVal = isDaylight ? 1.0 : 0.0;
    const isHolVal = isHoliday ? 1.0 : 0.0;

    return new THREE.ShaderMaterial({
      uniforms: {
        uWindTime: uTime,
        uIsDay: { value: isDayVal },
        uIsHol: { value: isHolVal },
        uSunDir: { value: new THREE.Vector3(-0.48, 0.30, -0.82).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uWindTime;
        uniform float uIsDay;
        uniform float uIsHol;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        float hash13(vec3 p3) {
          p3 = fract(p3 * 0.1031);
          p3 += dot(p3, p3.zyx + 31.32);
          return fract((p3.x + p3.y) * p3.z);
        }
        vec3 hash33(vec3 p3) {
          p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yxz + 33.33);
          return fract((p3.xxy + p3.yxx) * p3.zyx);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash12(i);
          float b = hash12(i + vec2(1.0, 0.0));
          float c = hash12(i + vec2(0.0, 1.0));
          float d = hash12(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = hash13(i);
          float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
          float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
          float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
          float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
          float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
          float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
          float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
          float nx00 = mix(n000, n100, f.x);
          float nx10 = mix(n010, n110, f.x);
          float nx01 = mix(n001, n101, f.x);
          float nx11 = mix(n011, n111, f.x);
          return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
        }

        float fbm2(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 6; i++) {
            v += a * noise2(p);
            p = rot * p * 2.04 + vec2(19.3, 37.1);
            a *= 0.5;
          }
          return v;
        }

        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 5; i++) {
            v += a * noise3(p);
            p = p * 2.07 + vec3(13.7, 29.1, 41.3);
            a *= 0.5;
          }
          return v;
        }

        // Razor-sharp multi-scale procedural starfield on 3D unit sphere (infinite resolution!)
        vec3 starLayer(vec3 dir, float scale, float density, float timeVal) {
          vec3 p = dir * scale;
          vec3 cell = floor(p);
          vec3 f = fract(p) - 0.5;
          vec3 rnd = hash33(cell);
          if (rnd.x > density) return vec3(0.0);
          vec3 offset = (rnd - 0.5) * 0.62;
          float dist = length(f - offset);
          float starSize = mix(0.028, 0.082, pow(rnd.y, 3.0));
          float core = smoothstep(starSize, 0.0, dist);
          float glow = exp(-dist * dist * 95.0) * 0.45 * pow(rnd.y, 2.0);
          float twinkle = 0.72 + 0.28 * sin(timeVal * (1.8 + rnd.z * 3.5) + rnd.x * 62.8);
          // Realistic stellar spectral color (blue-white O/B -> pure white A/F -> warm gold G/K)
          vec3 tint = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.90, 0.74), rnd.z);
          return tint * (core * 1.45 + glow) * twinkle * (0.45 + 0.85 * pow(rnd.y, 1.8));
        }

        // Volumetric self-shadowed cumulus cloud density field
        float cloudField(vec2 uv) {
          // Domain warp for realistic turbulent billowing cumulus cauliflower shapes!
          float w1 = fbm2(uv * 0.72 + vec2(3.1, 7.4));
          float w2 = fbm2(uv * 1.45 + vec2(w1 * 0.75, -w1 * 0.55));
          float base = fbm2(uv * 0.52 + vec2(w2 * 0.48, w1 * 0.35));
          float detail = fbm2(uv * 2.15 - vec2(w1 * 0.35, w2 * 0.35)) * 0.24;
          float d = base + detail - 0.485;
          return smoothstep(0.0, 0.24, d);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float elev = dir.y;

          // ==================== DAYTIME SKY (RAYLEIGH BLUE + VOLUMETRIC CUMULUS CLOUDS + BLAZING SUN) ====================
          if (uIsDay > 0.5) {
            if (uIsHol > 0.5) {
              // Crisp Alpine winter snow sky
              vec3 wZen = vec3(0.38, 0.56, 0.76);
              vec3 wMid = vec3(0.69, 0.80, 0.90);
              vec3 wHor = vec3(0.89, 0.93, 0.96);
              vec3 col = mix(wHor, wMid, smoothstep(0.0, 0.28, max(0.0, elev)));
              col = mix(col, wZen, smoothstep(0.22, 0.82, max(0.0, elev)));
              if (elev < 0.0) col = mix(wHor, vec3(0.75, 0.81, 0.87), smoothstep(0.0, -0.35, elev));
              gl_FragColor = vec4(col, 1.0);
              return;
            }

            // 1. Physical Rayleigh Mediterranean sky-blue gradient ("nebesko plavo"!)
            float h = clamp(elev, 0.0, 1.0);
            vec3 zenithCol  = vec3(0.075, 0.34, 0.76); // Deep cobalt zenith
            vec3 midSkyCol  = vec3(0.19, 0.56, 0.92);  // Pure radiant sky blue
            vec3 horizCol   = vec3(0.68, 0.86, 0.99);  // Crisp bright horizon
            vec3 sky = mix(horizCol, midSkyCol, pow(h, 0.42));
            sky = mix(sky, zenithCol, smoothstep(0.28, 0.90, h));

            // 2. Crisp realistic golden Sun disc + subtle warm Mie scattering halo (no blown-out white blob!)
            float sunDot = max(0.0, dot(dir, uSunDir));
            float mieWide = pow(sunDot, 10.0) * 0.14;
            float mieTight = pow(sunDot, 110.0) * 0.38;
            float sunCorona = pow(sunDot, 850.0) * 1.15;
            float sunDisc = smoothstep(0.99935, 0.99972, sunDot) * 2.6;
            sky += vec3(1.0, 0.91, 0.68) * (mieWide + mieTight);
            sky += vec3(1.0, 0.97, 0.84) * (sunCorona + sunDisc);

            // 3. Photorealistic 6-octave self-shadowed big billowing cumulus clouds!
            if (elev > 0.015) {
              // Curved atmospheric cloud ceiling projection
              vec2 cUv = dir.xz / (elev + 0.185);
              vec2 drift = vec2(uWindTime * 0.0085, uWindTime * 0.0032);
              vec2 p = cUv * 0.52 + drift;

              float dens = cloudField(p);
              if (dens > 0.004) {
                // Sample density slightly toward the Sun for TRUE Beer-Lambert self-shadowing & bright silver linings!
                vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001)) * 0.16;
                float densSun1 = cloudField(p + sunStep);
                float densSun2 = cloudField(p + sunStep * 2.5);
                float shadow = clamp((densSun1 * 0.62 + densSun2 * 0.38), 0.0, 1.0);
                float lit = clamp(1.0 - shadow * 0.82 + (1.0 - dens) * 0.24, 0.0, 1.0);

                // Crisp sunlit snow-white cumulus billows + deep cool sky-blue volumetric cloud undersides!
                vec3 cShadow = vec3(0.48, 0.62, 0.79);
                vec3 cMid    = vec3(0.86, 0.92, 0.98);
                vec3 cBright = vec3(1.00, 0.995, 0.975);
                vec3 cloudCol = mix(cShadow, cMid, smoothstep(0.08, 0.58, lit));
                cloudCol = mix(cloudCol, cBright, smoothstep(0.42, 0.88, lit));
                // Subtle golden rim-light on cloud edges near the Sun
                cloudCol += vec3(1.0, 0.92, 0.72) * pow(sunDot, 16.0) * (1.0 - dens * 0.55) * 0.35;

                // Soft distance perspective fade cleanly toward the far horizon
                float horFade = smoothstep(0.02, 0.14, elev);
                float cloudAlpha = clamp(dens * 1.28 * horFade, 0.0, 0.98);
                sky = mix(sky, cloudCol, cloudAlpha);
              }
            }

            // Below horizon bounce (hidden by terrain, clean blend at horizon seam)
            if (elev < 0.0) {
              sky = mix(horizCol, vec3(0.32, 0.46, 0.24), smoothstep(0.0, -0.18, elev));
            }

            gl_FragColor = vec4(sky, 1.0);
            return;
          }

          // ==================== PHOTOREALISTIC ASTROPHOTOGRAPHY NIGHT SKY ====================
          // 1. Deep dark-sky night cosmos gradient + subtle realistic natural horizon airglow
          float hN = clamp(elev, 0.0, 1.0);
          vec3 nZen  = vec3(0.008, 0.014, 0.032);
          vec3 nMid  = vec3(0.018, 0.036, 0.068);
          vec3 nHor  = uIsHol > 0.5 ? vec3(0.075, 0.145, 0.195) : vec3(0.048, 0.098, 0.095);
          vec3 night = mix(nHor, nMid, pow(hN, 0.45));
          night = mix(night, nZen, smoothstep(0.24, 0.85, hN));

          if (elev > -0.02) {
            // Atmospheric extinction near the horizon (stars & Milky Way naturally fade into horizon airglow)
            float atm = smoothstep(0.0, 0.14, elev);

            // 2. TRUE GALACTIC COORDINATE FRAME (sweeps dramatically diagonally across Izometrija & Sprijeda view!)
            // Galactic North Pole tilted so plane rises from left-horizon across center toward upper-right!
            vec3 galUp  = normalize(vec3(-0.42, 0.74, 0.52));
            vec3 galFwd = normalize(cross(galUp, vec3(0.0, 1.0, 0.0)));
            vec3 galRgt = cross(galFwd, galUp);
            vec3 gDir = vec3(dot(dir, galRgt), dot(dir, galUp), dot(dir, galFwd));

            float lat = gDir.y; // Galactic latitude (-1..+1, 0 = exact Milky Way equator!)
            float lon = atan(gDir.x, gDir.z); // Galactic longitude

            // Focus the rich Sagittarius Galactic Core right behind the fence in default view!
            vec3 coreDir = normalize(vec3(-0.46, 0.24, -0.85));
            float coreAlign = pow(max(0.0, dot(dir, coreDir)), 2.2);

            // 3. 6-OCTAVE DOMAIN-WARPED INTERSTELLAR STAR CLOUDS + INTRICATE DARK GREAT RIFT DUST LANES!
            vec3 mwCoord = gDir * 3.8;
            vec3 warp1 = vec3(
              fbm3(mwCoord + vec3(1.2, 4.5, 2.1)),
              fbm3(mwCoord + vec3(6.8, 1.9, 5.4)),
              fbm3(mwCoord + vec3(3.3, 7.2, 8.6))
            );
            float starCloud = fbm3(mwCoord * 1.45 + warp1 * 1.15);
            float fineWisp  = fbm3(mwCoord * 4.20 - warp1 * 0.85);

            // Wide soft outer halo + tighter luminous inner band
            float bandOuter = exp(-lat * lat * 15.0);
            float bandInner = exp(-lat * lat * 52.0);
            float bulge     = exp(-lat * lat * 22.0) * coreAlign;

            // High-contrast dark interstellar dust filaments (The Great Rift splitting the bright core!)
            float riftNoise = fbm3(gDir * 6.8 + warp1 * 1.55);
            float riftRidge = 1.0 - abs(riftNoise * 2.0 - 1.0);
            float darkRift  = smoothstep(0.46, 0.86, riftRidge) * exp(-lat * lat * 68.0);
            float darkBlot  = smoothstep(0.54, 0.82, fbm3(gDir * 11.5 + warp1 * 0.9)) * bandInner;
            float dustMask  = clamp(1.0 - darkRift * 0.86 - darkBlot * 0.55, 0.12, 1.0);

            // Authentic astrophotography Milky Way colors:
            //  - Warm cream-amber Sagittarius core star clouds
            //  - Cool silvery-sapphire outer spiral arms
            //  - Ultra-subtle dusty rose H-alpha emission nebula pockets
            vec3 armCol  = vec3(0.36, 0.52, 0.78);
            vec3 coreCol = vec3(0.92, 0.74, 0.54);
            vec3 hAlpha  = vec3(0.76, 0.34, 0.48);
            float nebPocket = smoothstep(0.68, 0.84, fineWisp) * bandInner * (0.35 + 0.65 * coreAlign);

            float cloudIntensity = (bandOuter * 0.34 + bandInner * 0.72 + bulge * 0.95) * (0.45 + 0.95 * starCloud) * (0.72 + 0.55 * fineWisp);
            vec3 mwColor = mix(armCol, coreCol, clamp(bulge * 1.25 + coreAlign * 0.55, 0.0, 1.0));
            mwColor = mix(mwColor, hAlpha, nebPocket * 0.38);

            // Add unresolved shimmering micro-star grain inside the Milky Way clouds!
            float microGrain = pow(hash13(floor(dir * 520.0)), 6.0) * (bandInner + bulge) * dustMask;
            night += (mwColor * cloudIntensity * dustMask * 0.52 + vec3(0.85, 0.90, 1.0) * microGrain * 0.45) * atm;

            // 4. 3-LAYER RAZOR-SHARP PROCEDURAL STARS (thousands of crisp pinpoint stars + dense Milky Way star dust!)
            vec3 stars = vec3(0.0);
            stars += starLayer(dir, 145.0, 0.065, uWindTime) * 1.25; // Hero bright constellation stars
            stars += starLayer(dir, 260.0, 0.115, uWindTime) * 0.80; // Mid-magnitude crisp stars
            // Dense glittering Milky Way star cluster layer (blocked realistically by the dark Great Rift dust!)
            float mwStarBoost = (0.14 + (bandInner * 0.85 + bulge * 0.95) * dustMask);
            stars += starLayer(dir, 420.0, 0.24, uWindTime) * mwStarBoost * 0.95;

            night += stars * atm;
          } else {
            night = mix(nHor, vec3(0.02, 0.04, 0.04), smoothstep(0.0, -0.20, elev));
          }

          gl_FragColor = vec4(night, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
  }

  function makeLabelSprite(text, isLight, accentBg) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 400;
    canvas.height = 84;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (accentBg) {
      ctx.fillStyle = 'rgba(20, 56, 48, 0.94)';
      ctx.strokeStyle = '#e5c870';
    } else {
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(17, 26, 24, 0.92)';
      ctx.strokeStyle = isLight ? '#183a34' : '#c4a464';
    }
    ctx.lineWidth = 3;

    const r = 16, x = 8, y = 8, w = canvas.width - 16, h = canvas.height - 16;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = accentBg ? '#f3e5b8' : (isLight ? '#0f172a' : '#f4eed9');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const spr = new THREE.Sprite(mat);
    spr.renderOrder = 12;
    return spr;
  }

  class FenceView3D {
    constructor(container, options = {}) {
      this.container = container;
      this.callbacks = {
        onEditSegmentLength: options.onEditSegmentLength || (() => {}),
        onEditSegmentCopingWidth: options.onEditSegmentCopingWidth || (() => {}),
        onEditSegmentSlope: options.onEditSegmentSlope || (() => {}),
        onDeleteSegment: options.onDeleteSegment || (() => {}),
        onEditCornerAngle: options.onEditCornerAngle || (() => {}),
        onEditGap: options.onEditGap || (() => {}),
        onEditFenceHeight: options.onEditFenceHeight || (() => {}),
        onEditWallHeight: options.onEditWallHeight || (() => {}),
        onMagneticAdd: options.onMagneticAdd || (() => {}),
        onToggleWallEnd: options.onToggleWallEnd || (() => {}),
        onToggleWallJointMode: options.onToggleWallJointMode || (() => {}),
        onAutoEnvChange: options.onAutoEnvChange || (() => {}),
      };
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.envGroup = null;
      this.fenceGroup = null;
      this.dimGroup = null;
      this.floorArcGroup = null;
      this.ghostGroup = null;
      this.dimOverlayEl = null;
      this._overlayNodes = {};
      this.activeOverlayKey = null;
      this._projVec = new THREE.Vector3();
      this._lastBaseY = 0;
      this.partNodes = [];
      this.explodeAmount = 0;
      this.wireframe = false;
      this.showDimensions = true;
      this.theme = 'dark';
      // 100% automatski kalendar & stvarno doba dana (bez ručnog paljenja!)
      const autoEnv = computeAutoEnvironment();
      this.autoMode = true;
      this._lightingManual = false;
      this.seasonMode = autoEnv.season; // 'normal' | 'advent' (24.12–07.01) | 'stpatricks' (14.03–18.03) | 'easter' (Uskrs ±7d)
      this.holidayMode = this.seasonMode === 'advent';
      this.easterMode = this.seasonMode === 'easter';
      this.stPatricksMode = this.seasonMode === 'stpatricks';
      this.fireworksMode = autoEnv.fireworks; // Automatski 31.12.–02.01.!
      this.sceneLighting = autoEnv.lighting;  // Automatski po stvarnom izlasku/zalasku sunca (+ Noć za vatromet)!
      this._autoClockTimer = null;
      this.texCache = null;
      this.envRT = null;
      this.skyDome = null;
      this.groundMesh = null;
      this.grassGroup = null;
      this.grassMesh = null;
      this._grassTuftGeo = null;
      this.daisyMesh = null;
      this._daisyGeo = null;
      this.holidayGroup = null;
      this.easterGroup = null;
      this.stPatricksGroup = null;
      this.fireworksGroup = null;
      this._fireworksAnim = null;
      this.skyPropGroup = null;
      this._skyBirds = [];
      this._santaAnim = null;
      this._bunnyAnim = null;
      this._windUniform = { value: 0 };
      this._windStartMs = performance.now();
      this.lastModel = null;
      this._rafId = null;

      this._init();
    }

    _buildEnvMap(isDaylight) {
      if (!THREE.PMREMGenerator) return;
      if (this.envRT) { this.envRT.dispose(); this.envRT = null; }
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();

      // Sky-to-ground gradient dome inside PMREM
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(20, 24, 16),
        makeSkyDomeMaterial(isDaylight)
      );
      envScene.add(dome);

      // Bright key sun / softbox panels so matte powder-coat, Corten & HDG catch real highlights!
      const sunCard = new THREE.Mesh(
        new THREE.PlaneGeometry(7, 7),
        new THREE.MeshBasicMaterial({ color: isDaylight ? 0xfff7e6 : 0xffe8c2, side: THREE.DoubleSide })
      );
      sunCard.position.set(8, 9, 10);
      sunCard.lookAt(0, 0, 0);
      envScene.add(sunCard);

      const fillCard = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 6),
        new THREE.MeshBasicMaterial({ color: isDaylight ? 0xcce2f5 : 0x5c807c, side: THREE.DoubleSide })
      );
      fillCard.position.set(-10, 6, -6);
      fillCard.lookAt(0, 0, 0);
      envScene.add(fillCard);

      const bounceCard = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 16),
        new THREE.MeshBasicMaterial({ color: isDaylight ? 0xd9d2c4 : 0x263432, side: THREE.DoubleSide })
      );
      bounceCard.position.set(0, -6, 0);
      bounceCard.rotation.x = -Math.PI / 2;
      envScene.add(bounceCard);

      this.envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRT.texture;
      pmrem.dispose();
    }

    _init() {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;

      this.texCache = buildArchitecturalTextures();
      this.scene = new THREE.Scene();

      this.camera = new THREE.PerspectiveCamera(36, w / h, 0.005, 180);
      this.camera.position.set(5.5, 3.0, 8.2);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.SRGBColorSpace) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;

      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.07;
      this.controls.maxPolarAngle = Math.PI * 0.495;
      this.controls.minDistance = 0.045;
      this.controls.maxDistance = 65;

      // Photorealistic Architectural Sunlight + Sky Rig
      this.hemiLight = new THREE.HemisphereLight(0xd9ecff, 0xbfb6a4, 0.72);
      this.scene.add(this.hemiLight);

      this.keyLight = new THREE.DirectionalLight(0xfff6e5, 2.35);
      this.keyLight.position.set(10.5, 9.8, 13.5);
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 4096;
      this.keyLight.shadow.mapSize.height = 4096;
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 65;
      this.keyLight.shadow.bias = -0.00025;
      if (this.keyLight.shadow.normalBias !== undefined) this.keyLight.shadow.normalBias = 0.012;
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0xbcd8f2, 0.55);
      this.rimLight.position.set(-10, 6.5, -9);
      this.scene.add(this.rimLight);

      this.envGroup = new THREE.Group();
      this.fenceGroup = new THREE.Group();
      this.dimGroup = new THREE.Group();
      this.floorArcGroup = new THREE.Group();
      this.ghostGroup = new THREE.Group();
      this.grassGroup = new THREE.Group();
      this.holidayGroup = new THREE.Group();
      this.easterGroup = new THREE.Group();
      this.stPatricksGroup = new THREE.Group();
      this.fireworksGroup = new THREE.Group();
      this.skyPropGroup = new THREE.Group();
      this.scene.add(this.skyPropGroup);
      this.scene.add(this.grassGroup);
      this.scene.add(this.envGroup);
      this.scene.add(this.fenceGroup);
      this.scene.add(this.holidayGroup);
      this.scene.add(this.easterGroup);
      this.scene.add(this.stPatricksGroup);
      this.scene.add(this.fireworksGroup);
      this.scene.add(this.dimGroup);
      this.scene.add(this.floorArcGroup);
      this.scene.add(this.ghostGroup);

      // Interactive 3D-Projected Overlay Layer (Magnetic + Endpoints, Floor Corner Angles, Inline Length/Height Editors!)
      this.dimOverlayEl = document.createElement('div');
      this.dimOverlayEl.className = 'dim3d-layer';
      this.container.appendChild(this.dimOverlayEl);

      // Clicking empty canvas closes any open 3D popover cleanly
      this.renderer.domElement.addEventListener('pointerdown', () => {
        if (this.activeOverlayKey) this._closeActiveOverlay();
      });

      this._applySceneBackdrop();
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);
      // Provjera stvarnog sata i datuma svakih 60 s: ponoć, izlazak/zalazak sunca i svi blagdani prebacuju se 100% automatski!
      this._autoClockTimer = setInterval(() => {
        if (this.autoMode) this.syncAutoEnvironment(false);
      }, 60000);
      this._animate();
    }

    _applySceneBackdrop() {
      const isDay = this.sceneLighting === 'daylight';
      const isHol = !!this.holidayMode;
      if (this.skyDome) {
        this.scene.remove(this.skyDome);
        this.skyDome.geometry.dispose();
        if (this.skyDome.material.map) this.skyDome.material.map.dispose();
        this.skyDome.material.dispose();
      }
      if (this.groundMesh) {
        this.scene.remove(this.groundMesh);
        this.groundMesh.geometry.dispose();
        this.groundMesh.material.dispose();
      }

      if (isHol) {
        this.scene.background = new THREE.Color(isDay ? 0xdde8f2 : 0x0f202a);
        this.scene.fog = new THREE.Fog(isDay ? 0xdde8f0 : 0x162c36, isDay ? 24 : 20, isDay ? 78 : 66);
      } else {
        // Clear sunny sky (NO thick fog!) — ultra-distant subtle horizon blend only beyond 72 m!
        this.scene.background = new THREE.Color(isDay ? 0x9dd0f6 : 0x0d1d1a);
        this.scene.fog = new THREE.Fog(isDay ? 0xc2e2f8 : 0x112621, isDay ? 72 : 52, isDay ? 148 : 122);
      }

      // Sky gradient dome (infinite-resolution GPU astrophotography & atmospheric shader!)
      this.skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(125, 48, 32),
        makeSkyDomeMaterial(isDay, isHol, this._windUniform)
      );
      this.scene.add(this.skyDome);

      // Rebuild dynamic 3D Sky Props (Night: Textured 3D Moon + Twinkling Stars | Day: Soaring Articulated Birds + Sun Halo!)
      this._rebuildSkyProps(isDay, isHol);

      // Textured lawn / winter snow ground plane with aperiodic 4-octave world-space fBM + wind sheen!
      const gMat = new THREE.MeshStandardMaterial({
        map: isHol
          ? (isDay ? this.texCache.snowDayColor : this.texCache.snowStudioColor)
          : (isDay ? this.texCache.groundDayColor : this.texCache.groundStudioColor),
        bumpMap: isHol ? this.texCache.snowBump : this.texCache.groundBump,
        bumpScale: isHol ? 0.014 : 0.018,
        roughness: isHol ? (isDay ? 0.78 : 0.80) : (isDay ? 0.93 : 0.90),
        metalness: 0.0,
        envMapIntensity: isHol ? (isDay ? 0.34 : 0.32) : (isDay ? 0.22 : 0.24),
      });
      const windUniform = this._windUniform;
      gMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLawnWorldPos;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvLawnWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
          );
        const tintCode = isHol
          ? `// Soft wind-blown snow drifts + faint winter grass peeking in thin patches (ZERO tiles!)
            float lpPatch = smoothstep(0.22, 0.78, lawnFbm(vLawnWorldPos.xz * 0.16));
            float lpMicro = lawnNoise(vLawnWorldPos.xz * 1.45) - 0.5;
            vec3 lpTint = mix(vec3(0.84, 0.91, 0.96), vec3(1.06, 1.07, 1.08), clamp(lpPatch + lpMicro * 0.12, 0.0, 1.0));
            // Subtle crystalline snow sparkle in winter sunlight
            float spk = pow(max(0.0, lawnNoise(vLawnWorldPos.xz * 18.0 + vec2(uWindTime * 0.08, 0.0))), 16.0);
            diffuseColor.rgb = diffuseColor.rgb * lpTint + vec3(0.18, 0.21, 0.24) * spk;`
          : `// 100% aperiodic rotated 4-octave world-space fBM meadow clouds (ZERO squares / ZERO tile grid!)
            float lpPatch = smoothstep(0.24, 0.78, lawnFbm(vLawnWorldPos.xz * 0.16));
            float lpMicro = lawnNoise(vLawnWorldPos.xz * 1.45) - 0.5;
            vec3 lpTint = mix(vec3(0.82, 0.88, 0.76), vec3(1.15, 1.12, 0.93), clamp(lpPatch + lpMicro * 0.12, 0.0, 1.0));
            float lpWind = sin(uWindTime * 0.88 - vLawnWorldPos.x * 0.34 - vLawnWorldPos.z * 0.22 + lpPatch * 2.2) * 0.5 + 0.5;
            float lpWind2 = sin(uWindTime * 1.48 - vLawnWorldPos.x * 0.68 + vLawnWorldPos.z * 0.42) * 0.5 + 0.5;
            float lpSheen = 0.96 + 0.08 * (lpWind * 0.68 + lpWind2 * 0.32);
            diffuseColor.rgb *= lpTint * lpSheen;`;
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uWindTime;
            varying vec3 vLawnWorldPos;
            float lawnHash(vec2 p) {
              p = fract(p * vec2(123.34, 456.21));
              p += dot(p, p + 45.32);
              return fract(p.x * p.y);
            }
            float lawnNoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              float a = lawnHash(i);
              float b = lawnHash(i + vec2(1.0, 0.0));
              float c = lawnHash(i + vec2(0.0, 1.0));
              float d = lawnHash(i + vec2(1.0, 1.0));
              return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }
            float lawnFbm(vec2 p) {
              float v = 0.0;
              float amp = 0.5;
              mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
              for (int i = 0; i < 4; i++) {
                v += amp * lawnNoise(p);
                p = rot * p * 2.03 + vec2(17.1, 31.7);
                amp *= 0.5;
              }
              return v;
            }`
          )
          .replace('#include <color_fragment>', `#include <color_fragment>\n${tintCode}`);
      };
      gMat.customProgramCacheKey = () => isHol
        ? (isDay ? 'dalmafence_snow_ground_day_v1' : 'dalmafence_snow_ground_studio_v1')
        : (isDay ? 'dalmafence_lawn_ground_day_v3' : 'dalmafence_lawn_ground_studio_v3');

      this.groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), gMat);
      this.groundMesh.rotation.x = -Math.PI / 2;
      this.groundMesh.position.y = 0;
      this.groundMesh.receiveShadow = true;
      this.scene.add(this.groundMesh);

      // Tune sunlight & fill balance so BOTH matte RAL colors stay rich/saturated AND cast shadows are deep & crisp!
      if (isHol) {
        if (isDay) {
          this.hemiLight.color.setHex(0xdcecff);
          this.hemiLight.groundColor.setHex(0xb8c9d8);
          this.hemiLight.intensity = 0.56;
          this.keyLight.color.setHex(0xfff5e8);
          this.keyLight.intensity = 1.52;
          this.rimLight.color.setHex(0xa8cef0);
          this.rimLight.intensity = 0.36;
          this.renderer.toneMappingExposure = 0.94;
        } else {
          this.hemiLight.color.setHex(0x9ec4de);
          this.hemiLight.groundColor.setHex(0x1f3642);
          this.hemiLight.intensity = 0.44;
          this.keyLight.color.setHex(0xdfefff);
          this.keyLight.intensity = 1.48;
          this.rimLight.color.setHex(0x78b0d4);
          this.rimLight.intensity = 0.48;
          this.renderer.toneMappingExposure = 1.00;
        }
      } else if (isDay) {
        // Warm, radiant, crystal-clear spring/summer Mediterranean sunlight!
        this.hemiLight.color.setHex(0xb6ddff);
        this.hemiLight.groundColor.setHex(0x8fa86b);
        this.hemiLight.intensity = 0.56;
        this.keyLight.color.setHex(0xfff3d4);
        this.keyLight.intensity = 1.98;
        this.rimLight.color.setHex(0x8ec8ff);
        this.rimLight.intensity = 0.36;
        this.renderer.toneMappingExposure = 1.02;
      } else {
        this.hemiLight.color.setHex(0xa6cfc6);
        this.hemiLight.groundColor.setHex(0x18302b);
        this.hemiLight.intensity = 0.46;
        this.keyLight.color.setHex(0xfff2dc);
        this.keyLight.intensity = 1.92;
        this.rimLight.color.setHex(0x7cc4b6);
        this.rimLight.intensity = 0.48;
        this.renderer.toneMappingExposure = 1.04;
      }

      this._buildEnvMap(isDay);
    }

    /**
     * Dynamic 3D Sky Props:
     *  - NIGHT (`☾ Noć`): Detailed cratered 3D Moon with silvery lunar halo (stars & Milky Way live in infinite-res GPU Sky Shader!)
     *  - DAY   (`☀ Dan`): 9 sculpted articulated soaring & flapping birds gliding in front of the volumetric GPU cumulus clouds & Sun!
     */
    _rebuildSkyProps(isDay, isHol) {
      if (!this.skyPropGroup) return;
      this._clearGroup(this.skyPropGroup);
      this._skyBirds = [];
      this._cloudGroup = null;

      if (!isDay) {
        // REALISTIC TEXTURED 3D FULL MOON WITH SILVERY ATMOSPHERIC HALO (positioned cleanly upper-right beside Milky Way!)
        const moonPos = new THREE.Vector3(-12, 29, -95);
        const moonTex = makeMoonTexture();
        const moonGeo = new THREE.SphereGeometry(3.8, 32, 24);
        const moonMat = new THREE.MeshBasicMaterial({ map: moonTex, color: 0xf4f1e6, fog: false, toneMapped: false });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.copy(moonPos);
        moonMesh.rotation.y = 0.65;
        this.skyPropGroup.add(moonMesh);

        // Soft silver-blue atmospheric moonlight glow behind the Moon
        const haloMat = new THREE.SpriteMaterial({
          map: this.texCache.snowFlakeTex,
          color: 0xc8deff,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        });
        const moonHalo = new THREE.Sprite(haloMat);
        moonHalo.position.copy(moonPos);
        moonHalo.scale.set(20, 20, 1);
        this.skyPropGroup.add(moonHalo);
        return;
      }

      // DAYLIGHT (`☀ Dan`, non-holiday): 9 SCULPTED ARTICULATED SOARING & FLAPPING BIRDS ("Ptice")!
      // (Rayleigh blue sky, blazing Mie Sun & volumetric self-shadowed 6-octave cumulus clouds render in GPU Sky Shader!)
      if (isHol) return;
      const rnd = seededRng(5120);
      const birdBodyMat = new THREE.MeshBasicMaterial({ color: 0xf6f8fa, fog: false });
      const birdWingMat = new THREE.MeshBasicMaterial({ color: 0xe6edf4, side: THREE.DoubleSide, fog: false });
      const birdTipMat = new THREE.MeshBasicMaterial({ color: 0x263240, side: THREE.DoubleSide, fog: false });

      // Slender aerodynamic bird body + forked tail geometry
      const bodyGeo = new THREE.ConeGeometry(0.055, 0.42, 6);
      bodyGeo.rotateX(Math.PI / 2);

      // Swept gull-wing blade (inner white wing + dark outer primary wingtip!)
      const makeHalfWing = (sgn) => {
        const g = new THREE.Group();
        const innerGeo = new THREE.BufferGeometry();
        innerGeo.setAttribute('position', new THREE.Float32BufferAttribute([
          0, 0,  0.07,
          0, 0, -0.07,
          sgn * 0.34, 0.04, -0.02,
          sgn * 0.34, 0.04,  0.08,
        ], 3));
        innerGeo.setIndex([0, 1, 2, 0, 2, 3]);
        g.add(new THREE.Mesh(innerGeo, birdWingMat));

        const outerGeo = new THREE.BufferGeometry();
        outerGeo.setAttribute('position', new THREE.Float32BufferAttribute([
          sgn * 0.34, 0.04,  0.08,
          sgn * 0.34, 0.04, -0.02,
          sgn * 0.68, -0.02, -0.14,
        ], 3));
        outerGeo.setIndex([0, 1, 2]);
        g.add(new THREE.Mesh(outerGeo, birdTipMat));
        return g;
      };

      const birdSpecs = [
        // Scenic soaring flock right across the blue sky & clouds above the fence!
        { cx: -4.5, cz: -18.0, rx: 14.5, rz: 7.5, y: 6.2, speed: 0.24, phase: 0.4,  sc: 1.15, dir:  1 },
        { cx: -3.2, cz: -19.5, rx: 15.2, rz: 8.0, y: 6.9, speed: 0.24, phase: 0.62, sc: 1.05, dir:  1 },
        { cx: -5.8, cz: -17.2, rx: 13.8, rz: 7.2, y: 5.7, speed: 0.24, phase: 0.18, sc: 1.00, dir:  1 },
        { cx:  4.0, cz: -24.0, rx: 18.0, rz: 9.5, y: 9.2, speed: 0.19, phase: 2.2,  sc: 1.25, dir: -1 },
        { cx:  5.5, cz: -25.2, rx: 17.4, rz: 9.0, y: 9.8, speed: 0.19, phase: 2.42, sc: 1.10, dir: -1 },
        { cx: -9.0, cz: -28.0, rx: 21.0, rz: 10.5, y: 11.4, speed: 0.17, phase: 4.1, sc: 1.30, dir:  1 },
        { cx: -7.6, cz: -29.0, rx: 20.2, rz: 10.0, y: 12.0, speed: 0.17, phase: 4.35, sc: 1.18, dir: 1 },
        { cx:  1.5, cz: -14.5, rx: 12.5, rz: 6.5, y: 4.9, speed: 0.27, phase: 3.1,  sc: 0.92, dir: -1 },
        { cx:  2.6, cz: -15.4, rx: 13.0, rz: 6.8, y: 5.3, speed: 0.27, phase: 3.32, sc: 0.88, dir: -1 },
      ];

      for (const sp of birdSpecs) {
        const root = new THREE.Group();
        const body = new THREE.Mesh(bodyGeo.clone(), birdBodyMat);
        root.add(body);
        const wingL = makeHalfWing(-1);
        const wingR = makeHalfWing(1);
        root.add(wingL);
        root.add(wingR);
        root.scale.setScalar(sp.sc);
        this.skyPropGroup.add(root);
        this._skyBirds.push(Object.assign({ root, wingL, wingR, flapPhase: rnd() * Math.PI * 2 }, sp));
      }
      this._updateSkyProps(0);
    }

    _updateSkyProps(tSec) {
      // Gentle imperceptible cloud drift in daytime
      if (this._cloudGroup && this.sceneLighting === 'daylight' && !this.holidayMode) {
        this._cloudGroup.rotation.y = tSec * 0.0045;
      }
      if (!this._skyBirds || !this._skyBirds.length) return;
      for (const b of this._skyBirds) {
        const a = b.phase + tSec * b.speed * b.dir;
        const aNext = a + 0.04 * b.dir;
        const px = b.cx + Math.cos(a) * b.rx;
        const pz = b.cz + Math.sin(a) * b.rz;
        const py = b.y + Math.sin(a * 2.0 + b.flapPhase) * 0.65;
        const nx = b.cx + Math.cos(aNext) * b.rx;
        const nz = b.cz + Math.sin(aNext) * b.rz;
        const heading = Math.atan2(nx - px, nz - pz);

        b.root.position.set(px, py, pz);
        b.root.rotation.set(0, heading, b.dir * -0.18); // slight graceful bank into the turn!

        // Natural rhythm: 3 seconds of rhythmic wingbeats alternating with 2 seconds of smooth outstretched gliding!
        const glideCycle = (tSec * 0.45 + b.flapPhase) % 5.0;
        const flapAmp = glideCycle < 3.0 ? 0.56 : 0.06;
        const flap = Math.sin(tSec * 7.2 + b.flapPhase * 3.0) * flapAmp;
        b.wingL.rotation.z = -flap;
        b.wingR.rotation.z = flap;
      }
    }

    setSceneLighting(mode) {
      this._lightingManual = true;
      this.sceneLighting = mode === 'studio' ? 'studio' : 'daylight';
      // Po danu nema vatrometa; na Novu godinu u auto modu prebacivanjem u Noć vatromet se pali!
      if (this.sceneLighting === 'daylight' && this.fireworksMode) {
        this.fireworksMode = false;
      } else if (this.sceneLighting === 'studio' && this.autoMode && isNewYearSeason()) {
        this.fireworksMode = true;
      }
      this._applySceneBackdrop();
      if (this.lastModel) this.updateModel(this.lastModel, false);
    }

    isAutoMode() {
      return !!this.autoMode;
    }

    syncAutoEnvironment(forceApply) {
      if (!this.autoMode && !forceApply) return false;
      const autoEnv = computeAutoEnvironment();
      const targetLighting = this._lightingManual ? this.sceneLighting : autoEnv.lighting;
      const targetFireworks = isNewYearSeason() && targetLighting === 'studio';
      const changed = forceApply
        || this.seasonMode !== autoEnv.season
        || this.fireworksMode !== targetFireworks
        || this.sceneLighting !== targetLighting;
      if (!changed) return false;

      this.seasonMode = autoEnv.season;
      this.holidayMode = autoEnv.season === 'advent';
      this.easterMode = autoEnv.season === 'easter';
      this.stPatricksMode = autoEnv.season === 'stpatricks';
      this.fireworksMode = targetFireworks;
      this.sceneLighting = targetLighting;
      this._applySceneBackdrop();
      if (this.lastModel) this.updateModel(this.lastModel, false);
      if (this.callbacks && this.callbacks.onAutoEnvChange) {
        this.callbacks.onAutoEnvChange(autoEnv);
      }
      return true;
    }

    resetAutoMode() {
      this.autoMode = true;
      this._lightingManual = false;
      this.syncAutoEnvironment(true);
    }

    isHolidayMode() {
      return this.seasonMode === 'advent';
    }

    isEasterMode() {
      return this.seasonMode === 'easter';
    }

    isStPatricksMode() {
      return this.seasonMode === 'stpatricks';
    }

    isFireworksMode() {
      return !!this.fireworksMode;
    }

    setFireworksMode(flag) {
      this.autoMode = false;
      this.fireworksMode = !!flag;
      // Fireworks shine best against the starry night sky — auto-switch to Night when turning ON!
      if (this.fireworksMode && this.sceneLighting !== 'studio') {
        this.sceneLighting = 'studio';
        this._applySceneBackdrop();
      }
      if (this.lastModel) this._rebuildFireworks(this.lastModel);
    }

    getSeasonMode() {
      return this.seasonMode || 'normal';
    }

    setSeasonMode(mode) {
      this.autoMode = false;
      const m = (mode === 'advent' || mode === 'easter' || mode === 'stpatricks') ? mode : 'normal';
      this.seasonMode = m;
      this.holidayMode = m === 'advent';
      this.easterMode = m === 'easter';
      this.stPatricksMode = m === 'stpatricks';
      // When previewing daytime spring/normal themes, pause New Year's fireworks cleanly unless manually re-toggled
      if (m !== 'advent' && this.fireworksMode) {
        this.fireworksMode = false;
      }
      // Sunny clear day for Normal, St. Patrick's & Easter; starry winter night for Advent!
      this.sceneLighting = m === 'advent' ? 'studio' : 'daylight';
      this._applySceneBackdrop();
      if (this.lastModel) this.updateModel(this.lastModel, false);
    }

    setHolidayMode(flag) {
      this.setSeasonMode(flag ? 'advent' : 'normal');
    }

    setEasterMode(flag) {
      this.setSeasonMode(flag ? 'easter' : 'normal');
    }

    setTheme(theme) {
      this.theme = theme;
      if (this.lastModel) this.updateModel(this.lastModel, false);
    }

    setWireframe(flag) {
      this.wireframe = !!flag;
      this.fenceGroup.traverse(ch => {
        if (ch.isMesh && ch.material && ch.material.wireframe !== undefined) {
          ch.material.wireframe = this.wireframe;
        }
      });
    }

    setShowDimensions(flag) {
      this.showDimensions = !!flag;
      this.dimGroup.visible = this.showDimensions;
      if (this.floorArcGroup) this.floorArcGroup.visible = this.showDimensions;
      if (this.dimOverlayEl) this.dimOverlayEl.style.display = this.showDimensions ? 'block' : 'none';
      if (!this.showDimensions) this._closeActiveOverlay();
    }

    setExplode(pct) {
      this.explodeAmount = Math.max(0, Math.min(1, pct / 100));
      for (const item of this.partNodes) {
        item.obj.position.set(
          item.basePos.x + item.explodeVec.x * this.explodeAmount,
          item.basePos.y + item.explodeVec.y * this.explodeAmount,
          item.basePos.z + item.explodeVec.z * this.explodeAmount
        );
      }
    }

    resize() {
      if (!this.container || !this.renderer || !this.camera) return;
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    _clearGroup(grp) {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
        ch.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
            else obj.material.dispose();
          }
        });
      }
    }

    /* ==================== PHOTOREALISTIC VELVET WIND-SWAYING 3D LAWN (60 FPS GPU SHADER) ==================== */
    _getGrassTuftGeometry() {
      if (this._grassTuftGeo) return this._grassTuftGeo;
      // 9 ultra-fine naturally arched mowed grass blades per tight rosette tuft (27 tris/tuft)
      // Smooth upward-domed normals prevent backface darkening so the lawn looks lush & velvety!
      const positions = [];
      const normals = [];
      const colors = [];
      const indices = [];
      let vCursor = 0;

      const bladeSpecs = [
        { ang: 0.12, ox:  0.000, oz:  0.000, h: 0.084, w: 0.0068, lean: 0.028 },
        { ang: 0.84, ox:  0.014, oz:  0.010, h: 0.070, w: 0.0062, lean: 0.025 },
        { ang: 1.56, ox: -0.008, oz:  0.018, h: 0.089, w: 0.0068, lean: 0.032 },
        { ang: 2.28, ox: -0.018, oz:  0.006, h: 0.065, w: 0.0058, lean: 0.022 },
        { ang: 3.00, ox: -0.015, oz: -0.012, h: 0.078, w: 0.0064, lean: 0.029 },
        { ang: 3.72, ox:  0.003, oz: -0.020, h: 0.092, w: 0.0070, lean: 0.035 },
        { ang: 4.44, ox:  0.018, oz: -0.011, h: 0.060, w: 0.0056, lean: 0.020 },
        { ang: 5.16, ox:  0.021, oz:  0.005, h: 0.074, w: 0.0062, lean: 0.026 },
        { ang: 5.82, ox: -0.004, oz: -0.006, h: 0.054, w: 0.0054, lean: 0.018 },
      ];

      for (const b of bladeSpecs) {
        const ca = Math.cos(b.ang), sa = Math.sin(b.ang);
        const tx = -sa, tz = ca;
        const fx = ca, fz = sa;

        // Ring 0 (root: seamlessly blends into ground turf — NO dark stipple dots!)
        const hw0 = b.w * 0.5;
        positions.push(b.ox - tx * hw0, 0.0, b.oz - tz * hw0, b.ox + tx * hw0, 0.0, b.oz + tz * hw0);
        normals.push(fx * 0.10, 0.995, fz * 0.10, fx * 0.10, 0.995, fz * 0.10);
        colors.push(0.68, 0.72, 0.64, 0.68, 0.72, 0.64);

        // Ring 1 (mid-arch, v = 0.52)
        const v1 = 0.52;
        const hw1 = b.w * 0.30;
        const y1 = b.h * v1;
        const c1 = b.lean * v1 * v1;
        const mx = b.ox + fx * c1, mz = b.oz + fz * c1;
        positions.push(mx - tx * hw1, y1, mz - tz * hw1, mx + tx * hw1, y1, mz + tz * hw1);
        normals.push(fx * 0.18, 0.984, fz * 0.18, fx * 0.18, 0.984, fz * 0.18);
        colors.push(0.95, 0.99, 0.90, 0.95, 0.99, 0.90);

        // Pointed fine tip (v = 1.0, sunlit warm-green highlight)
        const tipX = b.ox + fx * b.lean, tipZ = b.oz + fz * b.lean;
        positions.push(tipX, b.h, tipZ);
        normals.push(fx * 0.24, 0.970, fz * 0.24);
        colors.push(1.12, 1.15, 0.96);

        const base = vCursor;
        indices.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4);
        vCursor = base + 5;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      this._grassTuftGeo = geo;
      return geo;
    }

    /**
     * Delicate wild meadow daisy (Tratinčica / Bellis perennis) geometry:
     * Slender green stalk + 11 tapered cupped white petals + warm golden-yellow domed center disc.
     * Single BufferGeometry with vertex colors -> all ~420 daisies render in 1 GPU draw call!
     */
    _getDaisyGeometry() {
      if (this._daisyGeo) return this._daisyGeo;
      const positions = [];
      const normals = [];
      const colors = [];
      const indices = [];
      let vCursor = 0;

      const stemH = 0.092;
      const stemLeanX = 0.010;
      const stemR = 0.0016;

      // 1. Slender arched green stem (3-sided tapered stalk, 2 vertical rings)
      const sCols = [
        [0.24, 0.42, 0.17],
        [0.32, 0.54, 0.21],
        [0.36, 0.58, 0.22],
      ];
      const sRings = [0.0, 0.52, 1.0];
      const stemBase = vCursor;
      for (let r = 0; r < sRings.length; r++) {
        const v = sRings[r];
        const y = stemH * v;
        const cx = stemLeanX * v * v;
        const rad = stemR * (1.0 - v * 0.28);
        const c = sCols[r];
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          positions.push(cx + Math.cos(a) * rad, y, Math.sin(a) * rad);
          normals.push(0.12, 0.99, 0.0);
          colors.push(c[0], c[1], c[2]);
        }
      }
      for (let r = 0; r < 2; r++) {
        const b0 = stemBase + r * 3, b1 = stemBase + (r + 1) * 3;
        for (let k = 0; k < 3; k++) {
          const kn = (k + 1) % 3;
          indices.push(b0 + k, b0 + kn, b1 + kn, b0 + k, b1 + kn, b1 + k);
        }
      }
      vCursor += 9;

      // Flower head center slightly tilted for natural organic bloom
      const hx = stemLeanX, hy = stemH, hz = 0.0;

      // 2. 11 delicate tapered white daisy petals cupped gently upward
      const nPetals = 11;
      for (let p = 0; p < nPetals; p++) {
        const ang = (p / nPetals) * Math.PI * 2 + (p % 2) * 0.04;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const tx = -sa, tz = ca;
        const len = 0.0115 + (p % 3 === 0 ? 0.0014 : (p % 3 === 1 ? -0.0008 : 0.0004));
        const rIn = 0.0032;
        const wMid = 0.0024;
        const liftMid = 0.0016;
        const liftTip = 0.0024 + (p % 2) * 0.0006;

        const base = vCursor;
        // Root at edge of yellow disc (soft creamy base)
        positions.push(hx + ca * rIn, hy + 0.0004, hz + sa * rIn);
        normals.push(ca * 0.15, 0.988, sa * 0.15);
        colors.push(0.95, 0.94, 0.84);

        // Mid-left & mid-right (pure warm daylight white)
        const rMid = rIn + len * 0.58;
        positions.push(
          hx + ca * rMid - tx * wMid, hy + liftMid, hz + sa * rMid - tz * wMid,
          hx + ca * rMid + tx * wMid, hy + liftMid, hz + sa * rMid + tz * wMid
        );
        normals.push(ca * 0.18, 0.984, sa * 0.18, ca * 0.18, 0.984, sa * 0.18);
        colors.push(1.0, 0.995, 0.97, 1.0, 0.995, 0.97);

        // Rounded outer tip
        const rOut = rIn + len;
        positions.push(hx + ca * rOut, hy + liftTip, hz + sa * rOut);
        normals.push(ca * 0.22, 0.975, sa * 0.22);
        colors.push(1.0, 1.0, 0.98);

        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        vCursor += 4;
      }

      // 3. Warm golden-yellow domed center disc (7-gon low dome)
      const discN = 7;
      const discR = 0.0044;
      const discCenterIdx = vCursor;
      positions.push(hx, hy + 0.0030, hz);
      normals.push(0, 1, 0);
      colors.push(0.98, 0.78, 0.14);
      vCursor++;

      const ringStart = vCursor;
      for (let k = 0; k < discN; k++) {
        const a = (k / discN) * Math.PI * 2;
        positions.push(hx + Math.cos(a) * discR, hy + 0.0010, hz + Math.sin(a) * discR);
        normals.push(Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3);
        colors.push(0.86, 0.62, 0.10);
        vCursor++;
      }
      for (let k = 0; k < discN; k++) {
        indices.push(discCenterIdx, ringStart + k, ringStart + ((k + 1) % discN));
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      this._daisyGeo = geo;
      return geo;
    }

    _rebuildGrassField(model) {
      if (!this.grassGroup || !THREE.InstancedMesh) return;
      // Remove previous grass mesh, daisies & AO skirts WITHOUT disposing shared cached geometries!
      while (this.grassGroup.children.length > 0) {
        const ch = this.grassGroup.children[0];
        this.grassGroup.remove(ch);
        if (ch === this.grassMesh || ch === this.daisyMesh) {
          if (ch.material) ch.material.dispose();
          if (typeof ch.dispose === 'function') ch.dispose();
        } else {
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) ch.material.dispose();
        }
      }
      this.grassMesh = null;
      this.daisyMesh = null;
      if (!model || !model.bounds) return;

      const isDay = this.sceneLighting === 'daylight';
      const isHol = !!this.holidayMode;
      const b = model.bounds;
      const m = model.metrics;
      const segs = model.segments || [];
      const wallHalfT = ((m.wallThickness || 150) * 0.5) * S;
      const clearDist = wallHalfT + 0.022; // Let blades hug naturally right up to the concrete edge!
      const isStair = m.installMode === 'stubiste';
      const stairW = (m.stairWidth || 1100) * S;

      // Soft contact AO skirt under every zidić, parapet & wall so concrete sits heavily & realistically in the lawn
      if (m.installMode === 'zidic' || segs.some(s => s.kind === 'wall' || s.kind === 'parapet')) {
        const aoMat = new THREE.MeshBasicMaterial({
          map: this.texCache.contactAoTex,
          transparent: true,
          opacity: isDay ? 0.58 : 0.45,
          depthWrite: false,
        });
        for (const s of segs) {
          if (m.installMode !== 'zidic' && s.kind !== 'wall' && s.kind !== 'parapet') continue;
          const len = s.length * S + 0.24;
          const w = (m.wallThickness || 150) * S + 0.36;
          const mx = ((s.x0 + s.x1) * 0.5) * S;
          const mz = ((s.z0 + s.z1) * 0.5) * S;
          const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(len, w), aoMat);
          aoPlane.rotation.x = -Math.PI / 2;
          aoPlane.rotation.z = -s.dirRad;
          aoPlane.position.set(mx, 0.0025, mz);
          this.grassGroup.add(aoPlane);
        }
      }

      // Dense velvety lawn carpet covering BOTH front AND back around the fence, tapering invisibly into the turf!
      const spanX = Math.max(4.5, b.spanX * S);
      const spanZ = Math.max(3.5, b.spanZ * S);
      const halfX = Math.min(14.5, spanX * 0.5 + 5.8);
      const halfZ = Math.min(12.5, spanZ * 0.5 + 5.8);
      const centerX = ((b.minX + b.maxX) * 0.5) * S;
      const centerZ = ((b.minZ + b.maxZ) * 0.5) * S;

      const ptBlockedBySeg = (px, pz, s) => {
        const ax = s.x0 * S, az = s.z0 * S, bx = s.x1 * S, bz = s.z1 * S;
        const dx = bx - ax, dz = bz - az;
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-6) {
          const d2 = (px - ax) * (px - ax) + (pz - az) * (pz - az);
          return d2 < clearDist * clearDist;
        }
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        const qx = ax + t * dx, qz = az + t * dz;
        const d2 = (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
        if (d2 < clearDist * clearDist) return true;
        if (isStair && s.kind === 'fence') {
          const invL = 1 / Math.sqrt(l2);
          const ux = dx * invL, uz = dz * invL;
          const nx = uz, nz = -ux;
          const along = (px - ax) * ux + (pz - az) * uz;
          const segL = Math.sqrt(l2);
          if (along >= -0.14 && along <= segL + 0.14) {
            const side = (px - ax) * nx + (pz - az) * nz;
            if (side >= -0.14 && side <= stairW + 0.06) return true;
          }
        }
        return false;
      };

      const rnd = seededRng(8841);
      const targetCount = isHol ? 12500 : 26000; // Winter: frosted grass peeking through snow | Regular: 234,000 lush blades!
      const matrices = [];
      const colors = [];
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();

      // Helper matching the EXACT world-space organic meadow patches in the ground shader!
      const pushTuft = (gx, gz, scXZ, scY, isEdge) => {
        dummy.position.set(gx, 0, gz);
        dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
        dummy.scale.set(scXZ, scY, scXZ);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());

        const fbmVal = lawnFbm2(gx * 0.16, gz * 0.16);
        const tPatch = Math.max(0, Math.min(1, (fbmVal - 0.24) / (0.78 - 0.24)));
        const patch = tPatch * tPatch * (3 - 2 * tPatch);
        const micro = (rnd() - 0.5) * 0.045;
        const warmDry = rnd() < 0.06 ? -0.04 : 0.0; // occasional sun-kissed warm straw/olive tuft

        if (isHol) {
          // Winter frosted olive-pine grass peeking naturally through fallen snow!
          const snowMix = patch * 0.55 + rnd() * 0.35;
          if (isDay) {
            col.setHSL(0.28 + micro * 0.3, Math.max(0.06, 0.26 - snowMix * 0.18), 0.38 + snowMix * 0.44);
          } else {
            col.setHSL(0.46 + micro * 0.3, Math.max(0.08, 0.24 - snowMix * 0.14), 0.24 + snowMix * 0.36);
          }
        } else if (isDay) {
          // Exact natural Mediterranean lawn palette matched 1:1 with groundDayColor (#4d6734)
          const h = 0.245 + (patch - 0.5) * 0.032 + micro * 0.4 + warmDry;
          const s = 0.34 + patch * 0.08 + micro * 0.5;
          const l = (isEdge ? 0.275 : 0.30) + patch * 0.075 + micro * 0.6;
          col.setHSL(h, s, l);
        } else {
          // Exact Dalmafence dark-emerald velvet lawn matched 1:1 with groundStudioColor (#203c2a)
          const h = 0.375 + (patch - 0.5) * 0.028 + micro * 0.4;
          const s = 0.32 + patch * 0.08 + micro * 0.4;
          const l = (isEdge ? 0.17 : 0.19) + patch * 0.055 + micro * 0.5;
          col.setHSL(h, s, l);
        }
        colors.push(col.clone());
      };

      // Pass A: Lush natural edging tufts hugging right along the base of the concrete zidić & walls (~3,200 tufts)
      const edgeBudget = Math.min(3200, segs.length * 900);
      for (let e = 0; e < edgeBudget && segs.length > 0; e++) {
        const s = segs[Math.floor(rnd() * segs.length)];
        const ux = Math.cos(s.dirRad), uz = Math.sin(s.dirRad);
        const nx = -uz, nz = ux;
        const along = (rnd() * (s.length * S + 0.16)) - 0.08;
        const sideSign = rnd() > 0.5 ? 1 : -1;
        const off = clearDist + 0.010 + Math.pow(rnd(), 1.6) * 0.28;
        const gx = s.x0 * S + ux * along + nx * sideSign * off;
        const gz = s.z0 * S + uz * along + nz * sideSign * off;

        let blocked = false;
        for (let k = 0; k < segs.length; k++) {
          if (ptBlockedBySeg(gx, gz, segs[k])) { blocked = true; break; }
        }
        if (blocked) continue;
        pushTuft(gx, gz, 0.95 + rnd() * 0.65, 0.95 + rnd() * 0.62, true);
      }

      // Pass B: Dense organic elliptical lawn carpet around the entire fence (ZERO square bounding box!)
      const attempts = targetCount * 2.4;
      for (let i = 0; i < attempts && matrices.length < targetCount; i++) {
        const innerFocus = (i % 5 !== 0);
        const rx = innerFocus ? (rnd() * 2 - 1) * Math.min(halfX, spanX * 0.5 + 3.6) : (rnd() * 2 - 1) * halfX;
        const rz = innerFocus ? (rnd() * 2 - 1) * Math.min(halfZ, spanZ * 0.5 + 3.6) : (rnd() * 2 - 1) * halfZ;
        const radial = Math.hypot(rx / halfX, rz / halfZ);
        if (radial > 1.0) continue;
        const gx = centerX + rx;
        const gz = centerZ + rz;

        let blocked = false;
        for (let k = 0; k < segs.length; k++) {
          if (ptBlockedBySeg(gx, gz, segs[k])) { blocked = true; break; }
        }
        if (blocked) continue;

        if (radial > 0.62 && rnd() < (radial - 0.62) / 0.38) continue;

        const distTaper = radial > 0.56 ? Math.max(0.18, 1.0 - (radial - 0.56) * 1.95) : 1.0;
        const scXZ = (1.05 + rnd() * 0.72) * (innerFocus ? 1.0 : 1.25);
        const scY = (0.72 + rnd() * 0.56) * distTaper;
        pushTuft(gx, gz, scXZ, scY, false);
      }

      const geo = this._getGrassTuftGeometry();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.90,
        metalness: 0.0,
        side: THREE.DoubleSide,
        envMapIntensity: isDay ? 0.22 : 0.26,
      });

      const windUniform = this._windUniform;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nvarying float vGrassH;\nvarying float vGrassGust;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float gH = clamp(position.y / 0.092, 0.0, 1.0);
            float gBend = gH * gH;
            #ifdef USE_INSTANCING
              vec3 gRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            #else
              vec3 gRoot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            #endif
            float gWave1 = sin(uWindTime * 0.88 - gRoot.x * 0.36 - gRoot.z * 0.22);
            float gWave2 = sin(uWindTime * 1.52 - gRoot.x * 0.74 + gRoot.z * 0.44);
            float gFlutter = sin(uWindTime * 3.10 + gRoot.x * 2.3 + gRoot.z * 1.9) * 0.08;
            float gGust = gWave1 * 0.65 + gWave2 * 0.30 + gFlutter;
            float gLean = (0.018 + 0.027 * gGust) * gBend;
            float gCross = sin(uWindTime * 1.35 + gRoot.z * 0.78 - gRoot.x * 0.40) * 0.011 * gBend;
            vec2 gWindWorld = vec2(gLean, gLean * 0.40 + gCross);
            #ifdef USE_INSTANCING
              vec2 gIx = instanceMatrix[0].xz;
              vec2 gIz = instanceMatrix[2].xz;
              transformed.x += dot(gWindWorld, gIx) / max(dot(gIx, gIx), 0.0001);
              transformed.z += dot(gWindWorld, gIz) / max(dot(gIz, gIz), 0.0001);
            #else
              transformed.x += gWindWorld.x;
              transformed.z += gWindWorld.y;
            #endif
            transformed.y -= abs(gLean) * 0.24;
            vGrassH = gH;
            vGrassGust = gGust * 0.5 + 0.5;`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vGrassH;\nvarying float vGrassGust;')
          .replace(
            '#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
            // Keep grass normals smoothly upward-facing on BOTH sides (eliminates noisy dark backface spikes!)
            normal = normalize( vNormal );
            geometryNormal = normal;`
          )
          .replace(
            '#include <color_fragment>',
            isHol
              ? `#include <color_fragment>
              // Frosted snow-dusted tips on winter grass blades peeking through snow
              vec3 snowTip = ${isDay ? 'vec3(0.92, 0.96, 1.0)' : 'vec3(0.68, 0.78, 0.84)'};
              diffuseColor.rgb = mix(diffuseColor.rgb, snowTip, smoothstep(0.35, 0.95, vGrassH) * 0.72);`
              : `#include <color_fragment>
              // Subtle sunlit translucency & traveling breeze sheen along blade tips
              float gSheen = 0.94 + 0.14 * vGrassH * (0.45 + 0.55 * vGrassGust);
              diffuseColor.rgb *= gSheen;
              diffuseColor.rgb += vec3(0.028, 0.036, 0.008) * vGrassH * vGrassH * vGrassGust;`
          );
      };
      mat.customProgramCacheKey = () => isHol
        ? (isDay ? 'dalmafence_frost_grass_day_v1' : 'dalmafence_frost_grass_studio_v1')
        : (isDay ? 'dalmafence_velvet_grass_day_v3' : 'dalmafence_velvet_grass_studio_v3');

      const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      for (let i = 0; i < matrices.length; i++) {
        mesh.setMatrixAt(i, matrices[i]);
        mesh.setColorAt(i, colors[i]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false;

      this.grassMesh = mesh;
      this.grassGroup.add(mesh);

      // Skip summer daisies during Holiday winter snow season!
      if (isHol) return;

      // 2. Wild Mediterranean Lawn Daisies (Tratinčice) in natural organic meadow clusters, swaying in sync with grass!
      const daisyRnd = seededRng(5419);
      const daisyMatrices = [];
      const daisyColors = [];
      const daisyClusters = 78;
      const daisyMaxX = Math.min(halfX * 0.86, spanX * 0.5 + 4.4);
      const daisyMaxZ = Math.min(halfZ * 0.86, spanZ * 0.5 + 4.4);
      const dCol = new THREE.Color();

      for (let c = 0; c < daisyClusters; c++) {
        // Organic cluster center across visible yard
        const crx = (daisyRnd() * 2 - 1) * daisyMaxX;
        const crz = (daisyRnd() * 2 - 1) * daisyMaxZ;
        if (Math.hypot(crx / halfX, crz / halfZ) > 0.84) continue;
        const cX = centerX + crx;
        const cZ = centerZ + crz;
        const countInCluster = 3 + Math.floor(daisyRnd() * 6); // 3..8 daisies per natural meadow patch

        for (let k = 0; k < countInCluster; k++) {
          const rad = Math.pow(daisyRnd(), 0.7) * 0.58;
          const ang = daisyRnd() * Math.PI * 2;
          const dx = cX + Math.cos(ang) * rad;
          const dz = cZ + Math.sin(ang) * rad;

          let blocked = false;
          for (let si = 0; si < segs.length; si++) {
            if (ptBlockedBySeg(dx, dz, segs[si])) { blocked = true; break; }
          }
          if (blocked) continue;

          const sc = 0.78 + daisyRnd() * 0.48;
          const scY = 0.82 + daisyRnd() * 0.42;
          dummy.position.set(dx, 0, dz);
          dummy.rotation.set(
            (daisyRnd() - 0.5) * 0.22,
            daisyRnd() * Math.PI * 2,
            (daisyRnd() - 0.5) * 0.22
          );
          dummy.scale.set(sc, scY, sc);
          dummy.updateMatrix();
          daisyMatrices.push(dummy.matrix.clone());

          // Subtle natural tonal warmth so petals stay realistic (never glowing neon in Studio dark mode)
          if (isDay) {
            const v = 0.94 + daisyRnd() * 0.08;
            dCol.setRGB(v, v * 0.99, v * 0.95);
          } else {
            const v = 0.66 + daisyRnd() * 0.14;
            dCol.setRGB(v * 0.94, v, v * 0.96);
          }
          daisyColors.push(dCol.clone());
        }
      }

      if (daisyMatrices.length > 0) {
        const dGeo = this._getDaisyGeometry();
        const dMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.78,
          metalness: 0.0,
          side: THREE.DoubleSide,
          envMapIntensity: isDay ? 0.28 : 0.26,
        });
        dMat.onBeforeCompile = (shader) => {
          shader.uniforms.uWindTime = windUniform;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              float dH = clamp(position.y / 0.095, 0.0, 1.0);
              float dBend = dH * dH;
              #ifdef USE_INSTANCING
                vec3 dRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
              #else
                vec3 dRoot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
              #endif
              float dWave1 = sin(uWindTime * 0.88 - dRoot.x * 0.36 - dRoot.z * 0.22);
              float dWave2 = sin(uWindTime * 1.52 - dRoot.x * 0.74 + dRoot.z * 0.44);
              float dFlutter = sin(uWindTime * 2.85 + dRoot.x * 2.1 + dRoot.z * 1.7) * 0.10;
              float dGust = dWave1 * 0.65 + dWave2 * 0.30 + dFlutter;
              float dLean = (0.020 + 0.030 * dGust) * dBend;
              float dCross = sin(uWindTime * 1.35 + dRoot.z * 0.78 - dRoot.x * 0.40) * 0.012 * dBend;
              vec2 dWindWorld = vec2(dLean, dLean * 0.40 + dCross);
              #ifdef USE_INSTANCING
                vec2 dIx = instanceMatrix[0].xz;
                vec2 dIz = instanceMatrix[2].xz;
                transformed.x += dot(dWindWorld, dIx) / max(dot(dIx, dIx), 0.0001);
                transformed.z += dot(dWindWorld, dIz) / max(dot(dIz, dIz), 0.0001);
              #else
                transformed.x += dWindWorld.x;
                transformed.z += dWindWorld.y;
              #endif
              transformed.y -= abs(dLean) * 0.22;`
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <normal_fragment_begin>',
              `#include <normal_fragment_begin>
              normal = normalize( vNormal );
              geometryNormal = normal;`
            );
        };
        dMat.customProgramCacheKey = () => isDay ? 'dalmafence_wind_daisy_day_v1' : 'dalmafence_wind_daisy_studio_v1';

        const dMesh = new THREE.InstancedMesh(dGeo, dMat, daisyMatrices.length);
        dMesh.receiveShadow = true;
        dMesh.castShadow = false;
        for (let i = 0; i < daisyMatrices.length; i++) {
          dMesh.setMatrixAt(i, daisyMatrices[i]);
          dMesh.setColorAt(i, daisyColors[i]);
        }
        dMesh.instanceMatrix.needsUpdate = true;
        if (dMesh.instanceColor) dMesh.instanceColor.needsUpdate = true;
        dMesh.frustumCulled = false;

        this.daisyMesh = dMesh;
        this.grassGroup.add(dMesh);
      }
    }

    /* ==================== ADVENT / HOLIDAY WINTER SCENE (AUTO 24.12. – 07.01.) ====================
     *  1. Soft snow cushions resting on stone coping & walls
     *  2. 2,600 gently falling 3D snowflakes (GPU-animated 60fps wind-drifted ShaderMaterial)
     *  3. Decorated fence: lush frosted pine garland swags + twinkling golden fairy lights + crimson/gold baubles & bows
     *  4. Scenic 2.55 m snow-dusted decorated Christmas Tree (Bor) with spiral lights, baubles, 3D golden star & warm glow!
     * ============================================================================================== */
    _rebuildHolidayDecor(model, baseY) {
      if (!this.holidayGroup) return;
      this._clearGroup(this.holidayGroup);
      this._santaAnim = null;
      if (!this.holidayMode || !model || !model.bounds) return;

      const isDay = this.sceneLighting === 'daylight';
      const b = model.bounds;
      const m = model.metrics;
      const segs = model.segments || [];
      const rnd = seededRng(2412);
      const centerX = ((b.minX + b.maxX) * 0.5) * S;
      const centerZ = ((b.minZ + b.maxZ) * 0.5) * S;
      const spanX = Math.max(4.5, b.spanX * S);
      const spanZ = Math.max(3.5, b.spanZ * S);

      const snowMat = new THREE.MeshStandardMaterial({
        color: isDay ? 0xf2f7fc : 0xc0d4e0,
        roughness: 0.72,
        metalness: 0.02,
        envMapIntensity: isDay ? 0.38 : 0.32,
      });

      // 1. SOFT SNOW CUSHIONS ON STONE COPING, BARE ZIDIĆ & WALLS
      if (m.installMode === 'zidic' || segs.some(s => s.kind === 'wall' || s.kind === 'parapet')) {
        const wallH = (m.wallHeight || 500) * S;
        const capH = (m.copingHeight || 30) * S;
        const wallSegTotalH = baseY + m.fenceHeight * S;
        for (const s of segs) {
          const isWall = s.kind === 'wall';
          const isParapet = s.kind === 'parapet';
          if (!isWall && !isParapet && m.installMode !== 'zidic') continue;
          const len = s.length * S;
          const cw = (s.copingWidth != null ? s.copingWidth : (m.wallThickness + 2 * m.copingOverhang)) * S;
          const ux = Math.cos(s.dirRad), uz = Math.sin(s.dirRad);
          const mx = ((s.x0 + s.x1) * 0.5) * S;
          const mz = ((s.z0 + s.z1) * 0.5) * S;
          const topY = isWall ? (s.y0 * S + wallSegTotalH) : (wallH + capH);
          const snowThick = isWall ? 0.032 : 0.022;
          // Gently rounded snow pillow along coping top
          const sGeo = new THREE.BoxGeometry(Math.max(0.12, len - 0.02), snowThick, Math.max(0.08, cw - 0.02), Math.max(6, Math.round(len * 4)), 1, 3);
          const posAttr = sGeo.attributes.position;
          for (let i = 0; i < posAttr.count; i++) {
            const py = posAttr.getY(i);
            if (py > 0) {
              const px = posAttr.getX(i), pz = posAttr.getZ(i);
              const edgeZ = Math.abs(pz) / Math.max(0.01, (cw - 0.02) * 0.5);
              const undul = Math.sin(px * 3.8 + s.x0 * 0.01) * 0.005 + Math.cos(px * 7.2) * 0.0025;
              posAttr.setY(i, py * (1.0 - edgeZ * edgeZ * 0.65) + undul);
            }
          }
          sGeo.computeVertexNormals();
          const sMesh = new THREE.Mesh(sGeo, snowMat);
          sMesh.position.set(mx, topY + snowThick * 0.42, mz);
          sMesh.rotation.y = -s.dirRad;
          sMesh.receiveShadow = true;
          this.holidayGroup.add(sMesh);
        }
      }

      // 2. GENTLY FALLING 3D SNOWFLAKES (2,600 GPU-ANIMATED PARTICLES)
      const flakeCount = 2600;
      const boxW = Math.min(34, spanX + 14);
      const boxD = Math.min(30, spanZ + 14);
      const boxH = 10.5;
      const flakePos = new Float32Array(flakeCount * 3);
      const flakeParams = new Float32Array(flakeCount * 3); // x: fallSpeed, y: size, z: phase
      for (let i = 0; i < flakeCount; i++) {
        flakePos[i * 3]     = (rnd() - 0.5) * boxW;
        flakePos[i * 3 + 1] = rnd() * boxH;
        flakePos[i * 3 + 2] = (rnd() - 0.5) * boxD;
        flakeParams[i * 3]     = 0.42 + rnd() * 0.48; // gentle 0.42..0.90 m/s fall speed
        flakeParams[i * 3 + 1] = 16.0 + rnd() * 24.0; // delicate flake size
        flakeParams[i * 3 + 2] = rnd() * Math.PI * 2;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
      snowGeo.setAttribute('aParam', new THREE.BufferAttribute(flakeParams, 3));
      const snowPMat = new THREE.ShaderMaterial({
        uniforms: {
          uWindTime: this._windUniform,
          uMap: { value: this.texCache.snowFlakeTex },
          uOrigin: { value: new THREE.Vector3(centerX, 0.0, centerZ) },
          uBoxSize: { value: new THREE.Vector3(boxW, boxH, boxD) },
          uColor: { value: new THREE.Color(isDay ? 0xffffff : 0xe4f3ff) },
          uOpacity: { value: isDay ? 0.82 : 0.86 },
        },
        vertexShader: `
          attribute vec3 aParam;
          uniform float uWindTime;
          uniform vec3 uOrigin;
          uniform vec3 uBoxSize;
          varying float vAlpha;
          void main() {
            float speed = aParam.x;
            float sz = aParam.y;
            float phase = aParam.z;
            vec3 p = position;
            // Endless seamless vertical fall + gentle winter breeze sway
            p.y = mod(p.y - uWindTime * speed, uBoxSize.y);
            p.x = mod(p.x + uWindTime * 0.32 + sin(uWindTime * 0.75 + phase) * 0.45 + uBoxSize.x * 0.5, uBoxSize.x) - uBoxSize.x * 0.5;
            p.z = mod(p.z + uWindTime * 0.14 + cos(uWindTime * 0.62 + phase * 1.3) * 0.38 + uBoxSize.z * 0.5, uBoxSize.z) - uBoxSize.z * 0.5;
            vec3 worldPos = uOrigin + p;
            vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            float dist = max(1.2, -mvPosition.z);
            gl_PointSize = clamp(sz / dist, 1.5, 9.5);
            // Soft fade-in at top and fade-out right above ground
            float topFade = smoothstep(uBoxSize.y, uBoxSize.y - 1.2, p.y);
            float botFade = smoothstep(0.0, 0.35, p.y);
            vAlpha = topFade * botFade;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform vec3 uColor;
          uniform float uOpacity;
          varying float vAlpha;
          void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float a = tex.a * uOpacity * vAlpha;
            if (a < 0.02) discard;
            gl_FragColor = vec4(uColor, a);
          }
        `,
        transparent: true,
        depthWrite: false,
      });
      const snowPoints = new THREE.Points(snowGeo, snowPMat);
      snowPoints.frustumCulled = false;
      this.holidayGroup.add(snowPoints);

      // Shared festive materials & instanced collectors for Fence Garland + Christmas Tree
      const pineSprigMatrices = [];
      const pineSprigColors = [];
      const fairyLightPositions = [];
      const fairyLightPhases = [];
      const baubleRedMatrices = [];
      const baubleGoldMatrices = [];
      const dummy = new THREE.Object3D();
      const tmpCol = new THREE.Color();

      // 3. DECORATED FENCE: LUSH PINE GARLAND SWAGS + TWINKLING FAIRY LIGHTS + BAUBLES & RED BOWS!
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xb4151e, roughness: 0.42, metalness: 0.08 });
      const bowCenterGeo = new THREE.SphereGeometry(0.015, 8, 6);
      const bowLoopGeo = new THREE.TorusGeometry(0.022, 0.0075, 6, 12);
      const bowTailGeo = new THREE.BoxGeometry(0.013, 0.055, 0.004);
      const addRedBow = (px, py, pz, rotY, frontNx, frontNz) => {
        const g = new THREE.Group();
        g.position.set(px + frontNx * 0.028, py - 0.012, pz + frontNz * 0.028);
        g.rotation.y = rotY;
        const c = new THREE.Mesh(bowCenterGeo, bowMat);
        g.add(c);
        for (const s of [-1, 1]) {
          const lp = new THREE.Mesh(bowLoopGeo, bowMat);
          lp.position.set(s * 0.022, 0.004, 0);
          lp.rotation.z = s * 0.25;
          lp.scale.set(1.15, 0.82, 0.7);
          g.add(lp);
          const tl = new THREE.Mesh(bowTailGeo, bowMat);
          tl.position.set(s * 0.014, -0.032, 0.002);
          tl.rotation.z = -s * 0.22;
          g.add(tl);
        }
        this.holidayGroup.add(g);
      };

      const topH = (m.bottomClearance + m.fenceHeight - m.bottomClearance) * S; // fenceHeight * S
      for (const seg of segs) {
        if (seg.kind === 'wall' || !seg.panels || !seg.panels.length) continue;
        const ux = Math.cos(seg.dirRad), uz = Math.sin(seg.dirRad);
        const nx = -uz, nz = ux; // outward front normal of panel

        for (let pi = 0; pi < seg.panels.length; pi++) {
          const pan = seg.panels[pi];
          const halfW = (pan.width * 0.5) * S;
          const riseSlope = Math.tan((seg.slopeDeg || 0) * DEG2RAD);
          const railY = baseY + pan.cyBase * S + topH + 0.006;

          // Drape lush evergreen pine garland swag across the top edge of this panel
          const sprigsPerPanel = Math.max(18, Math.round((pan.width * S) * 18));
          const sag = Math.min(0.085, (pan.width * S) * 0.045);
          for (let k = 0; k <= sprigsPerPanel; k++) {
            const t = k / sprigsPerPanel;
            const along = (t - 0.5) * (pan.width * S - 0.03);
            const drop = 4 * t * (1 - t) * sag;
            const px = pan.cx * S + ux * along + nx * 0.024;
            const pz = pan.cz * S + uz * along + nz * 0.024;
            const py = railY + along * riseSlope - drop;

            // 2 slightly offset pine sprigs per step for fluffy natural garland volume
            for (let bIdx = 0; bIdx < 2; bIdx++) {
              dummy.position.set(
                px + (rnd() - 0.5) * 0.022,
                py + (rnd() - 0.5) * 0.020,
                pz + (rnd() - 0.5) * 0.022
              );
              dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
              const sc = 0.78 + rnd() * 0.42;
              dummy.scale.set(sc, sc * 0.85, sc);
              dummy.updateMatrix();
              pineSprigMatrices.push(dummy.matrix.clone());

              // Rich evergreen spruce with occasional snow-frosted sprigs!
              const frosted = rnd() < 0.28;
              if (frosted) tmpCol.setHSL(0.36, 0.14, isDay ? 0.76 : 0.56);
              else tmpCol.setHSL(0.35 + (rnd() - 0.5) * 0.05, 0.48, (isDay ? 0.18 : 0.15) + rnd() * 0.08);
              pineSprigColors.push(tmpCol.clone());
            }
          }

          // Twinkling golden fairy lights strung along the swag (12 bulbs per panel!)
          const lightsPerPanel = Math.max(8, Math.round((pan.width * S) * 7.5));
          for (let li = 1; li < lightsPerPanel; li++) {
            const t = li / lightsPerPanel;
            const along = (t - 0.5) * (pan.width * S - 0.06);
            const drop = 4 * t * (1 - t) * (sag + 0.014);
            const sideSign = (li % 2 === 0) ? 1 : -1;
            const lx = pan.cx * S + ux * along + nx * (0.036 + sideSign * 0.008);
            const lz = pan.cz * S + uz * along + nz * (0.036 + sideSign * 0.008);
            const ly = railY + along * riseSlope - drop;
            fairyLightPositions.push(lx, ly, lz);
            fairyLightPhases.push(rnd() * Math.PI * 2);
          }

          // Festive crimson & gold baubles + red velvet bow at swag endpoints (post tops!)
          const endOffsets = pi === 0 ? [-halfW, halfW] : [halfW];
          for (const eo of endOffsets) {
            const bx = pan.cx * S + ux * eo;
            const bz = pan.cz * S + uz * eo;
            const by = railY + eo * riseSlope;
            addRedBow(bx, by, bz, -seg.dirRad, nx, nz);

            // Pair of glossy baubles tucked right beside the bow
            dummy.position.set(bx + nx * 0.038 - ux * 0.022, by - 0.026, bz + nz * 0.038 - uz * 0.022);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(0.019, 0.019, 0.019);
            dummy.updateMatrix();
            baubleRedMatrices.push(dummy.matrix.clone());

            dummy.position.set(bx + nx * 0.036 + ux * 0.022, by - 0.032, bz + nz * 0.036 + uz * 0.022);
            dummy.scale.set(0.016, 0.016, 0.016);
            dummy.updateMatrix();
            baubleGoldMatrices.push(dummy.matrix.clone());
          }
        }
      }

      // 4. DECORATED 3D CHRISTMAS TREE (OKIĆENI BOR, ~2.55 m) IN SCENIC COLLISION-FREE SPOT!
      const isSpotClear = (tx, tz, minClear) => {
        const minSq = minClear * minClear;
        for (const s of segs) {
          const ax = s.x0 * S, az = s.z0 * S, bx = s.x1 * S, bz = s.z1 * S;
          const dx = bx - ax, dz = bz - az;
          const l2 = dx * dx + dz * dz;
          const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((tx - ax) * dx + (tz - az) * dz) / l2));
          const qx = ax + t * dx, qz = az + t * dz;
          if ((tx - qx) * (tx - qx) + (tz - qz) * (tz - qz) < minSq) return false;
        }
        return true;
      };

      const candidates = [
        [centerX + Math.min(2.8, spanX * 0.30), b.minZ * S - 1.85],
        [centerX - Math.min(2.6, spanX * 0.30), b.minZ * S - 1.85],
        [b.maxX * S + 1.45, b.minZ * S - 1.55],
        [b.minX * S - 1.45, b.minZ * S - 1.55],
        [b.maxX * S + 1.85, centerZ + 1.45],
        [centerX, b.minZ * S - 2.45],
      ];
      let treeX = candidates[0][0], treeZ = candidates[0][1];
      for (const [cx, cz] of candidates) {
        if (isSpotClear(cx, cz, 1.45)) { treeX = cx; treeZ = cz; break; }
      }

      const treeGroup = new THREE.Group();
      treeGroup.position.set(treeX, 0, treeZ);
      this.holidayGroup.add(treeGroup);

      // Soft snowy mound around the tree base
      const moundGeo = new THREE.CylinderGeometry(0.42, 0.92, 0.14, 18);
      const mound = new THREE.Mesh(moundGeo, snowMat);
      mound.position.y = 0.05;
      mound.receiveShadow = true;
      treeGroup.add(mound);

      // Dark textured bark trunk
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.94, metalness: 0.0 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.095, 2.38, 10), trunkMat);
      trunk.position.y = 1.19;
      trunk.castShadow = true;
      treeGroup.add(trunk);

      // 8 Lush Layered Ruffled Snow-Frosted Spruce Branch Tiers (real drooping boughs, NOT a smooth cone!)
      const boughDarkMat = new THREE.MeshStandardMaterial({ color: isDay ? 0x1e4a2b : 0x143822, roughness: 0.88, metalness: 0.0 });
      const boughSnowMat = new THREE.MeshStandardMaterial({ color: isDay ? 0xedf4fa : 0xb8cfdc, roughness: 0.76, metalness: 0.02 });
      const tierCount = 8;
      const treeH = 2.48;

      for (let ti = 0; ti < tierCount; ti++) {
        const frac = ti / (tierCount - 1); // 0 = bottom, 1 = crown
        const tierY = 0.34 + frac * (treeH - 0.50);
        const tierR = (0.94 * (1.0 - frac * 0.84)) + 0.06;
        const boughs = Math.max(6, Math.round(13 - frac * 6));

        // Inner foliage core cone per tier so tree has rich shadow depth with zero see-through gaps
        const coreGeo = new THREE.ConeGeometry(tierR * 0.74, 0.44 * (1.0 - frac * 0.32), 9);
        const coreMesh = new THREE.Mesh(coreGeo, boughDarkMat);
        coreMesh.position.y = tierY + 0.12;
        coreMesh.rotation.y = ti * 0.55;
        coreMesh.castShadow = true;
        coreMesh.receiveShadow = true;
        treeGroup.add(coreMesh);

        for (let bi = 0; bi < boughs; bi++) {
          const ang = (bi / boughs) * Math.PI * 2 + ti * 0.42 + (rnd() - 0.5) * 0.22;
          const bLen = tierR * (0.88 + rnd() * 0.24);
          const bRad = bLen * (0.28 + rnd() * 0.08);
          const droop = 0.26 + (1.0 - frac) * 0.18 + (rnd() - 0.5) * 0.08;

          const bGroup = new THREE.Group();
          bGroup.position.set(0, tierY + (rnd() - 0.5) * 0.05, 0);
          bGroup.rotation.y = ang;

          // Tapered spruce bough frond extending outward & gently drooping
          const bGeo = new THREE.ConeGeometry(bRad, bLen, 5);
          bGeo.rotateZ(-Math.PI / 2 - droop);
          const bMesh = new THREE.Mesh(bGeo, boughDarkMat);
          bMesh.position.set(bLen * 0.52, -Math.sin(droop) * bLen * 0.36, 0);
          bMesh.scale.set(1.0, 0.58, 1.18);
          bMesh.castShadow = true;
          bMesh.receiveShadow = true;
          bGroup.add(bMesh);

          // Snow dusting resting on upper side of each spruce bough!
          const snGeo = new THREE.ConeGeometry(bRad * 0.74, bLen * 0.84, 5);
          snGeo.rotateZ(-Math.PI / 2 - droop);
          const snMesh = new THREE.Mesh(snGeo, boughSnowMat);
          snMesh.position.set(bLen * 0.56, -Math.sin(droop) * bLen * 0.36 + bRad * 0.34, 0);
          snMesh.scale.set(1.0, 0.32, 0.92);
          snMesh.receiveShadow = true;
          bGroup.add(snMesh);

          treeGroup.add(bGroup);

          // Hang glossy Christmas baubles from outer branch tips (~44 baubles total)
          if (ti < tierCount - 1 && (bi + ti) % 2 === 0) {
            const tipDist = bLen * 0.86;
            const bx = treeX + Math.cos(ang) * tipDist;
            const bz = treeZ - Math.sin(ang) * tipDist;
            const by = tierY - Math.sin(droop) * tipDist * 0.72 - 0.032;
            dummy.position.set(bx, by, bz);
            dummy.rotation.set(0, 0, 0);
            const rB = 0.032 + rnd() * 0.012;
            dummy.scale.set(rB, rB, rB);
            dummy.updateMatrix();
            if ((bi + ti * 3) % 3 === 0) baubleGoldMatrices.push(dummy.matrix.clone());
            else baubleRedMatrices.push(dummy.matrix.clone());
          }
        }
      }

      // Helical Warm-Golden Fairy Lights wrapping smoothly around the Christmas Tree (~96 lights!)
      const treeLightCount = 96;
      const turns = 6.5;
      for (let i = 0; i < treeLightCount; i++) {
        const u = i / (treeLightCount - 1);
        const y = 0.36 + u * (treeH - 0.44);
        const r = (0.94 * (1.0 - u * 0.88)) + 0.08;
        const a = u * turns * Math.PI * 2;
        fairyLightPositions.push(
          treeX + Math.cos(a) * r,
          y + Math.sin(a * 3) * 0.025,
          treeZ + Math.sin(a) * r
        );
        fairyLightPhases.push(rnd() * Math.PI * 2);
      }

      // 3D Glowing 5-Pointed Golden Christmas Star Topper (Zvijezda) + Warm Golden Glow Halo!
      const starShape = new THREE.Shape();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
        const r = (k % 2 === 0) ? 0.14 : 0.056;
        if (k === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      starShape.closePath();
      const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.009, bevelSegments: 2 });
      starGeo.center();
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xffdf7a,
        emissive: 0xffb830,
        emissiveIntensity: isDay ? 0.85 : 1.55,
        metalness: 0.72,
        roughness: 0.22,
      });
      const starMesh = new THREE.Mesh(starGeo, starMat);
      starMesh.position.set(0, treeH + 0.14, 0);
      treeGroup.add(starMesh);

      const starHaloMat = new THREE.SpriteMaterial({
        map: this.texCache.lightGlowTex,
        color: 0xffe49e,
        transparent: true,
        opacity: isDay ? 0.65 : 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const starHalo = new THREE.Sprite(starHaloMat);
      starHalo.position.set(0, treeH + 0.14, 0);
      starHalo.scale.set(0.68, 0.68, 1);
      treeGroup.add(starHalo);

      // Cozy warm Advent point light right beside the Christmas Tree illuminating the snow & nearby fence!
      const treeGlow = new THREE.PointLight(0xffc366, isDay ? 0.85 : 2.1, 8.5, 1.8);
      treeGlow.position.set(0, 1.35, 0.45);
      treeGroup.add(treeGlow);

      // 5. INSTANCED PINE GARLAND SPRIGS (1 draw call for all fence swags!)
      if (pineSprigMatrices.length > 0 && THREE.InstancedMesh) {
        // Crossed feathery star-sprig geometry (3 intersecting needle fans)
        const spPos = [], spNrm = [], spIdx = [];
        let vc = 0;
        for (let f = 0; f < 3; f++) {
          const a = (f / 3) * Math.PI;
          const ca = Math.cos(a), sa = Math.sin(a);
          const rx = 0.036, ry = 0.028;
          spPos.push(
            -ca * rx, -ry * 0.45, -sa * rx,
             ca * rx, -ry * 0.45,  sa * rx,
             ca * rx * 0.55, ry,   sa * rx * 0.55,
            -ca * rx * 0.55, ry,  -sa * rx * 0.55
          );
          for (let q = 0; q < 4; q++) spNrm.push(0, 1, 0);
          spIdx.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
          vc += 4;
        }
        const sprigGeo = new THREE.BufferGeometry();
        sprigGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
        sprigGeo.setAttribute('normal', new THREE.Float32BufferAttribute(spNrm, 3));
        sprigGeo.setIndex(spIdx);
        const sprigMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.88,
          metalness: 0.0,
          side: THREE.DoubleSide,
        });
        const sprigMesh = new THREE.InstancedMesh(sprigGeo, sprigMat, pineSprigMatrices.length);
        for (let i = 0; i < pineSprigMatrices.length; i++) {
          sprigMesh.setMatrixAt(i, pineSprigMatrices[i]);
          sprigMesh.setColorAt(i, pineSprigColors[i]);
        }
        sprigMesh.instanceMatrix.needsUpdate = true;
        if (sprigMesh.instanceColor) sprigMesh.instanceColor.needsUpdate = true;
        this.holidayGroup.add(sprigMesh);
      }

      // 6. INSTANCED METALLIC CRIMSON & GOLD BAUBLES (2 draw calls total!)
      const baubleGeo = new THREE.SphereGeometry(1, 12, 10);
      if (baubleRedMatrices.length > 0 && THREE.InstancedMesh) {
        const redMat = new THREE.MeshStandardMaterial({
          color: 0xc81a24,
          metalness: 0.68,
          roughness: 0.22,
          envMapIntensity: 1.25,
        });
        const redMesh = new THREE.InstancedMesh(baubleGeo, redMat, baubleRedMatrices.length);
        for (let i = 0; i < baubleRedMatrices.length; i++) redMesh.setMatrixAt(i, baubleRedMatrices[i]);
        redMesh.instanceMatrix.needsUpdate = true;
        this.holidayGroup.add(redMesh);
      }
      if (baubleGoldMatrices.length > 0 && THREE.InstancedMesh) {
        const goldMat = new THREE.MeshStandardMaterial({
          color: 0xe6be63,
          metalness: 0.80,
          roughness: 0.20,
          envMapIntensity: 1.35,
        });
        const goldMesh = new THREE.InstancedMesh(baubleGeo.clone(), goldMat, baubleGoldMatrices.length);
        for (let i = 0; i < baubleGoldMatrices.length; i++) goldMesh.setMatrixAt(i, baubleGoldMatrices[i]);
        goldMesh.instanceMatrix.needsUpdate = true;
        this.holidayGroup.add(goldMesh);
      }

      // 7. TWINKLING WARM GOLDEN FAIRY LIGHTS (GPU-animated additive halo sprites across Fence + Tree!)
      if (fairyLightPositions.length > 0) {
        const flGeo = new THREE.BufferGeometry();
        flGeo.setAttribute('position', new THREE.Float32BufferAttribute(fairyLightPositions, 3));
        flGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(fairyLightPhases, 1));
        const flMat = new THREE.ShaderMaterial({
          uniforms: {
            uWindTime: this._windUniform,
            uMap: { value: this.texCache.lightGlowTex },
            uBoost: { value: isDay ? 0.78 : 1.15 },
          },
          vertexShader: `
            attribute float aPhase;
            uniform float uWindTime;
            varying float vTwinkle;
            void main() {
              float tw = 0.72 + 0.28 * sin(uWindTime * 2.4 + aPhase) * cos(uWindTime * 1.1 + aPhase * 1.7);
              vTwinkle = tw;
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPos;
              float dist = max(0.8, -mvPos.z);
              gl_PointSize = clamp((74.0 * tw) / dist, 4.5, 26.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform float uBoost;
            varying float vTwinkle;
            void main() {
              vec4 tex = texture2D(uMap, gl_PointCoord);
              float a = tex.a * vTwinkle * uBoost;
              if (a < 0.02) discard;
              gl_FragColor = vec4(tex.rgb * (1.05 + 0.25 * vTwinkle), a);
            }
          `,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const flPts = new THREE.Points(flGeo, flMat);
        flPts.frustumCulled = false;
        this.holidayGroup.add(flPts);
      }

      // 8. REALISTIC SCULPTED BAROQUE SLEIGH, SANTA CLAUS & 4 ANATOMICAL GALLOPING REINDEER (RANGIFER TARANDUS)!
      const santaRoot = new THREE.Group();
      santaRoot.scale.setScalar(1.12);
      this.holidayGroup.add(santaRoot);

      // Helper for smooth continuous anatomical organic lofts (reindeer torso, neck, head, Santa limbs!)
      const buildDeerLoft = (rings, segs, colorFn) => {
        const pos = [], cols = [], idx = [];
        const R = rings.length;
        for (let r = 0; r < R; r++) {
          const rg = rings[r];
          const v = r / Math.max(1, R - 1);
          for (let s = 0; s <= segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            const px = ca * rg.rx;
            const py = rg.y + sa * rg.ry;
            pos.push(px, py, rg.z);
            const c = colorFn ? colorFn(v, sa, ca) : [1, 1, 1];
            cols.push(c[0], c[1], c[2]);
          }
        }
        const stride = segs + 1;
        for (let r = 0; r < R - 1; r++) {
          for (let s = 0; s < segs; s++) {
            const a = r * stride + s;
            const b0 = (r + 1) * stride + s;
            const c = a + 1;
            const d0 = b0 + 1;
            idx.push(a, c, b0, c, d0, b0);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      const sCrimsonLacqMat = new THREE.MeshStandardMaterial({ color: 0xa6121b, roughness: 0.26, metalness: 0.18, emissive: 0x2a0406, fog: false });
      const sVelvetRedMat   = new THREE.MeshStandardMaterial({ color: 0xb81620, roughness: 0.78, metalness: 0.04, emissive: 0x2a0508, fog: false });
      const sGoldMat        = new THREE.MeshStandardMaterial({ color: 0xf2c95c, roughness: 0.22, metalness: 0.86, emissive: 0x3b2a06, fog: false });
      const sFurWhiteMat    = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.92, metalness: 0.0,  emissive: 0x20232a, fog: false });
      const sSkinMat        = new THREE.MeshStandardMaterial({ color: 0xf0be9c, roughness: 0.62, metalness: 0.02, emissive: 0x22120a, fog: false });
      const sRosyMat        = new THREE.MeshStandardMaterial({ color: 0xe6887c, roughness: 0.66, emissive: 0x240c0a, fog: false });
      const sLeatherMat     = new THREE.MeshStandardMaterial({ color: 0x1b191d, roughness: 0.42, metalness: 0.16, fog: false });
      const sHarnessRedMat  = new THREE.MeshStandardMaterial({ color: 0x9e161d, roughness: 0.45, metalness: 0.12, emissive: 0x240406, fog: false });
      const sSackMat        = new THREE.MeshStandardMaterial({ color: 0x7d532d, roughness: 0.92, emissive: 0x1a1006, fog: false });
      const sDeerFurMat     = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.86, metalness: 0.02, emissive: 0x160f0a, fog: false });
      const sHoofMat        = new THREE.MeshStandardMaterial({ color: 0x181514, roughness: 0.38, metalness: 0.14, fog: false });
      const sEyeMat         = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.08, metalness: 0.25, fog: false });
      const sAntlerMat      = new THREE.MeshStandardMaterial({ color: 0xd4c2a3, roughness: 0.72, metalness: 0.04, emissive: 0x1d1810, fog: false });
      const sGreenGiftMat   = new THREE.MeshStandardMaterial({ color: 0x1f763d, roughness: 0.42, emissive: 0x081e0f, fog: false });
      const sBlueGiftMat    = new THREE.MeshStandardMaterial({ color: 0x25589c, roughness: 0.42, emissive: 0x081428, fog: false });

      // A. ORNATE VICTORIAN BAROQUE CRIMSON & GILDED GOLD SLEIGH (z = -1.35 in local santaRoot; +Z = forward!)
      const sleighGrp = new THREE.Group();
      sleighGrp.position.set(0, 0, -1.35);
      santaRoot.add(sleighGrp);

      // Sculpted S-curved Victorian sleigh side panel profile (ExtrudeGeometry!)
      const sideShape = new THREE.Shape();
      sideShape.moveTo(-0.74, -0.08);
      sideShape.bezierCurveTo(-0.88, 0.24, -0.92, 0.62, -0.68, 0.74); // high sweeping scrolled backrest!
      sideShape.bezierCurveTo(-0.52, 0.78, -0.44, 0.60, -0.34, 0.38); // dip behind Santa
      sideShape.bezierCurveTo(-0.18, 0.24,  0.14, 0.22,  0.34, 0.32); // low graceful waist curve
      sideShape.bezierCurveTo( 0.56, 0.42,  0.76, 0.58,  0.84, 0.46); // swan-neck curled prow!
      sideShape.bezierCurveTo( 0.88, 0.34,  0.74, 0.14,  0.66, -0.06);
      sideShape.quadraticCurveTo(0.0, -0.14, -0.74, -0.08);
      const sideGeo = new THREE.ExtrudeGeometry(sideShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.014,
        bevelSegments: 3,
      });
      // Map shape X -> +Z (forward), shape Y -> +Y (up), extrusion depth -> X (centered at X=0!)
      sideGeo.rotateY(-Math.PI / 2);
      sideGeo.translate(0.0275, 0, 0);

      // Gilded scrollwork top edge curve matching the exact S-curve of the sleigh side!
      const trimPts = [
        new THREE.Vector3(0, 0.73, -0.68),
        new THREE.Vector3(0, 0.58, -0.44),
        new THREE.Vector3(0, 0.30, -0.14),
        new THREE.Vector3(0, 0.28,  0.22),
        new THREE.Vector3(0, 0.44,  0.62),
        new THREE.Vector3(0, 0.48,  0.83),
        new THREE.Vector3(0, 0.38,  0.76),
      ];
      const trimTubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 28, 0.024, 8, false);

      // Scrolled gilded sleigh runners sweeping up in front into a classic spiral curl!
      const runnerPts = [
        new THREE.Vector3(0, -0.30, -0.92),
        new THREE.Vector3(0, -0.35, -0.45),
        new THREE.Vector3(0, -0.35,  0.54),
        new THREE.Vector3(0, -0.22,  0.96),
        new THREE.Vector3(0,  0.04,  1.14),
        new THREE.Vector3(0,  0.20,  1.06),
        new THREE.Vector3(0,  0.16,  0.92),
        new THREE.Vector3(0,  0.06,  0.96),
      ];
      const runnerGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(runnerPts), 30, 0.024, 8, false);

      for (const sgn of [-1, 1]) {
        const panel = new THREE.Mesh(sideGeo, sCrimsonLacqMat);
        panel.position.x = sgn * 0.44;
        sleighGrp.add(panel);

        const gTrim = new THREE.Mesh(trimTubeGeo, sGoldMat);
        gTrim.position.x = sgn * 0.455;
        sleighGrp.add(gTrim);

        // Decorative gilded scrollwork ribbon along the crimson flank
        const scrollPts = [
          new THREE.Vector3(sgn * 0.48, 0.14, -0.52),
          new THREE.Vector3(sgn * 0.48, 0.24, -0.18),
          new THREE.Vector3(sgn * 0.48, 0.10,  0.18),
          new THREE.Vector3(sgn * 0.48, 0.22,  0.50),
        ];
        sleighGrp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scrollPts), 16, 0.013, 6, false), sGoldMat));

        const runM = new THREE.Mesh(runnerGeo, sGoldMat);
        runM.position.x = sgn * 0.45;
        sleighGrp.add(runM);

        // 3 gracefully curved gilded runner support brackets!
        for (const [bz, topY] of [[-0.58, -0.04], [-0.02, -0.08], [0.52, -0.04]]) {
          const brCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sgn * 0.45, -0.34, bz),
            new THREE.Vector3(sgn * 0.42, -0.18, bz + 0.06),
            new THREE.Vector3(sgn * 0.44, topY,  bz),
          ]);
          sleighGrp.add(new THREE.Mesh(new THREE.TubeGeometry(brCurve, 10, 0.018, 6, false), sGoldMat));
        }
      }

      // Sleigh floorboard, curved padded backrest, curved front dashboard & plush crimson bench seat!
      const floorBoard = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 1.38), sCrimsonLacqMat);
      floorBoard.position.set(0, -0.06, -0.04);
      sleighGrp.add(floorBoard);
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.09), sCrimsonLacqMat);
      backPanel.position.set(0, 0.34, -0.72);
      backPanel.rotation.x = -0.26;
      sleighGrp.add(backPanel);
      const backGoldRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 12), sGoldMat);
      backGoldRoll.rotation.z = Math.PI / 2;
      backGoldRoll.position.set(0, 0.71, -0.80);
      sleighGrp.add(backGoldRoll);
      const prowPanel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.48, 0.08), sCrimsonLacqMat);
      prowPanel.position.set(0, 0.22, 0.68);
      prowPanel.rotation.x = 0.36;
      sleighGrp.add(prowPanel);
      const prowGoldRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 12), sGoldMat);
      prowGoldRoll.rotation.z = Math.PI / 2;
      prowGoldRoll.position.set(0, 0.46, 0.80);
      sleighGrp.add(prowGoldRoll);
      const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.44), sVelvetRedMat);
      seatCushion.position.set(0, 0.18, 0.16);
      sleighGrp.add(seatCushion);

      // Sculpted gathered velvet/burlap Toy Sack (LatheGeometry) + ribbon-wrapped presents!
      const sackPts = [
        new THREE.Vector2(0.01, 0.00),
        new THREE.Vector2(0.32, 0.06),
        new THREE.Vector2(0.38, 0.24),
        new THREE.Vector2(0.34, 0.44),
        new THREE.Vector2(0.18, 0.56),
        new THREE.Vector2(0.14, 0.62), // gathered rope neck
        new THREE.Vector2(0.24, 0.72), // flared ruffled top
      ];
      const toySack = new THREE.Mesh(new THREE.LatheGeometry(sackPts, 18), sSackMat);
      toySack.scale.set(1.06, 0.95, 0.96);
      toySack.position.set(0, 0.06, -0.36);
      toySack.rotation.x = -0.14;
      sleighGrp.add(toySack);
      const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 8, 16), sGoldMat);
      sackTie.rotation.x = Math.PI / 2 - 0.14;
      sackTie.position.set(0, 0.63, -0.44);
      sleighGrp.add(sackTie);

      const addGiftBox = (gx, gy, gz, gw, gh, gd, rotY, boxMat) => {
        const gg = new THREE.Group();
        gg.position.set(gx, gy, gz);
        gg.rotation.set((rnd() - 0.5) * 0.2, rotY, (rnd() - 0.5) * 0.18);
        gg.add(new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), boxMat));
        gg.add(new THREE.Mesh(new THREE.BoxGeometry(gw + 0.012, gh + 0.012, 0.032), sGoldMat));
        gg.add(new THREE.Mesh(new THREE.BoxGeometry(0.032, gh + 0.012, gd + 0.012), sGoldMat));
        sleighGrp.add(gg);
      };
      addGiftBox(-0.24, 0.52, -0.16, 0.24, 0.20, 0.22,  0.34, sGreenGiftMat);
      addGiftBox( 0.23, 0.54, -0.22, 0.22, 0.24, 0.20, -0.42, sBlueGiftMat);
      addGiftBox( 0.02, 0.66, -0.46, 0.20, 0.18, 0.20,  0.22, sGoldMat);

      // Warm glowing brass sleigh lantern mounted on the swan-neck prow!
      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.12, 8), sGoldMat);
      lanternBody.position.set(0, 0.54, 0.82);
      sleighGrp.add(lanternBody);
      const sleighLantern = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.texCache.lightGlowTex,
        color: 0xffd77a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }));
      sleighLantern.position.set(0, 0.54, 0.84);
      sleighLantern.scale.set(0.95, 0.95, 1);
      sleighGrp.add(sleighLantern);

      // B. SCULPTED REALISTIC SANTA CLAUS (DJED BOŽIĆNJAK) WITH FLOWING LAYERED BEARD & DRAPED HAT!
      const santaGrp = new THREE.Group();
      santaGrp.position.set(0, 0.24, 0.18);
      sleighGrp.add(santaGrp);

      // Contoured jolly velvet winter coat (LatheGeometry with broad chest, warm belly & flared hem!)
      const coatPts = [
        new THREE.Vector2(0.28, 0.00),
        new THREE.Vector2(0.29, 0.12), // jolly round belly
        new THREE.Vector2(0.27, 0.26),
        new THREE.Vector2(0.25, 0.42), // broad chest
        new THREE.Vector2(0.21, 0.50), // shoulders
        new THREE.Vector2(0.12, 0.54), // neck
      ];
      const sCoat = new THREE.Mesh(new THREE.LatheGeometry(coatPts, 20), sVelvetRedMat);
      santaGrp.add(sCoat);
      // Plush white fur coat placket, hem & wide shoulders collar
      const sPlacket = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.46, 0.06), sFurWhiteMat);
      sPlacket.position.set(0, 0.24, 0.255);
      santaGrp.add(sPlacket);
      const sCollar = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.052, 10, 18), sFurWhiteMat);
      sCollar.rotation.x = Math.PI / 2;
      sCollar.position.y = 0.51;
      santaGrp.add(sCollar);
      // Glossy black leather belt + sculpted hollow brass buckle
      const sBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.286, 0.292, 0.082, 20), sLeatherMat);
      sBelt.position.y = 0.17;
      santaGrp.add(sBelt);
      const sBuckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.036), sGoldMat);
      sBuckleFrame.position.set(0, 0.17, 0.286);
      santaGrp.add(sBuckleFrame);
      const sBuckleCut = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.054, 0.042), sLeatherMat);
      sBuckleCut.position.set(0, 0.17, 0.286);
      santaGrp.add(sBuckleCut);

      // Sculpted Expressive Head: warm face, rosy cheeks, rounded jolly nose, eyes, bushy brows & flowing layered beard!
      const sHeadGrp = new THREE.Group();
      sHeadGrp.position.set(0, 0.65, 0.02);
      santaGrp.add(sHeadGrp);

      const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 14), sSkinMat);
      sHead.scale.set(0.96, 1.04, 1.02);
      sHeadGrp.add(sHead);
      // Jolly rounded nose + rosy winter cheeks + twinkling eyes + bushy white eyebrows!
      const sNose = new THREE.Mesh(new THREE.SphereGeometry(0.030, 10, 8), sRosyMat);
      sNose.position.set(0, 0.005, 0.148);
      sHeadGrp.add(sNose);
      for (const sgn of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), sRosyMat);
        cheek.scale.set(1.15, 0.85, 0.65);
        cheek.position.set(sgn * 0.068, -0.008, 0.122);
        sHeadGrp.add(cheek);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), sEyeMat);
        eye.position.set(sgn * 0.048, 0.038, 0.130);
        sHeadGrp.add(eye);
        const brow = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.011, 0.032, 4, 6) : new THREE.SphereGeometry(0.020, 8, 6), sFurWhiteMat);
        brow.rotation.z = Math.PI / 2 - sgn * 0.18;
        brow.position.set(sgn * 0.050, 0.066, 0.132);
        sHeadGrp.add(brow);
        // Sweeping curled white mustache!
        const stacheCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.022, 0.146),
          new THREE.Vector3(sgn * 0.055, -0.034, 0.144),
          new THREE.Vector3(sgn * 0.105, -0.020, 0.114),
        ]);
        sHeadGrp.add(new THREE.Mesh(new THREE.TubeGeometry(stacheCurve, 10, 0.021, 7, false), sFurWhiteMat));
      }
      // Flowing layered organic white beard (soft rounded waves draping naturally over chest — ZERO traffic cone!)
      const beardPuffs = [
        [ 0.00, -0.09, 0.115, 0.115, 0.135, 0.095],
        [-0.075, -0.06, 0.098, 0.075, 0.105, 0.078],
        [ 0.075, -0.06, 0.098, 0.075, 0.105, 0.078],
        [ 0.00, -0.18, 0.125, 0.092, 0.120, 0.075],
        [-0.045, -0.16, 0.112, 0.064, 0.095, 0.064],
        [ 0.045, -0.16, 0.112, 0.064, 0.095, 0.064],
        [ 0.00, -0.26, 0.122, 0.058, 0.085, 0.052],
        // Soft white hair wrapping around back of head under hat brim
        [ 0.00, -0.01, -0.105, 0.135, 0.095, 0.085],
      ];
      for (const [bx, by, bz, sx, sy, sz] of beardPuffs) {
        const bp = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), sFurWhiteMat);
        bp.scale.set(sx, sy, sz);
        bp.position.set(bx, by, bz);
        sHeadGrp.add(bp);
      }

      // Draped drooping plush velvet Santa Hat (curved organic TubeGeometry drooping backward with fluffy pom-pom!)
      const sHatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.042, 10, 20), sFurWhiteMat);
      sHatBrim.rotation.x = Math.PI / 2 - 0.14;
      sHatBrim.position.set(0, 0.095, -0.005);
      sHeadGrp.add(sHatBrim);
      const hatSpine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.00, 0.095,  0.00),
        new THREE.Vector3(0.01, 0.220, -0.05),
        new THREE.Vector3(0.04, 0.305, -0.16),
        new THREE.Vector3(0.07, 0.265, -0.28),
        new THREE.Vector3(0.09, 0.185, -0.34),
      ]);
      // Tapered organic velvet hat cone along curved spine!
      const hatRings = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const pt = hatSpine.getPoint(u);
        const rad = 0.145 * Math.pow(1 - u, 0.85) + 0.012;
        hatRings.push({ x: pt.x, y: pt.y, z: pt.z, r: rad });
      }
      {
        const hp = [], hi = [], segs = 14;
        for (let i = 0; i < hatRings.length; i++) {
          const hr = hatRings[i];
          const tan = hatSpine.getTangent(i / (hatRings.length - 1)).normalize();
          const upRef = Math.abs(tan.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
          const n1 = new THREE.Vector3().crossVectors(tan, upRef).normalize();
          const n2 = new THREE.Vector3().crossVectors(tan, n1).normalize();
          for (let s = 0; s <= segs; s++) {
            const a = (s / segs) * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            hp.push(
              hr.x + (n1.x * ca + n2.x * sa) * hr.r,
              hr.y + (n1.y * ca + n2.y * sa) * hr.r,
              hr.z + (n1.z * ca + n2.z * sa) * hr.r
            );
          }
        }
        const st = segs + 1;
        for (let i = 0; i < hatRings.length - 1; i++) {
          for (let s = 0; s < segs; s++) {
            const a = i * st + s, b0 = (i + 1) * st + s;
            hi.push(a, a + 1, b0, b0, a + 1, b0 + 1);
          }
        }
        const hGeo = new THREE.BufferGeometry();
        hGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
        hGeo.setIndex(hi);
        hGeo.computeVertexNormals();
        sHeadGrp.add(new THREE.Mesh(hGeo, sVelvetRedMat));
      }
      const sPom = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), sFurWhiteMat);
      sPom.position.set(0.09, 0.175, -0.35);
      sHeadGrp.add(sPom);

      // Articulated 2-segment Santa Arms (shoulder -> bent elbow -> forearm -> fur cuff -> red leather mitten holding reins!)
      const santaHandsWorld = [];
      for (const sgn of [-1, 1]) {
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sgn * 0.23, 0.45,  0.02),
          new THREE.Vector3(sgn * 0.30, 0.32,  0.16), // natural bent elbow!
          new THREE.Vector3(sgn * 0.22, 0.36,  0.38), // raised wrist holding reins
        ]);
        sHeadGrp.parent.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 14, 0.056, 10, false), sVelvetRedMat));
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.022, 8, 14), sFurWhiteMat);
        cuff.position.set(sgn * 0.22, 0.36, 0.38);
        santaGrp.add(cuff);
        const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), sLeatherMat);
        mitten.scale.set(0.95, 0.88, 1.25);
        mitten.position.set(sgn * 0.21, 0.37, 0.44);
        santaGrp.add(mitten);
        santaHandsWorld.push(new THREE.Vector3(sgn * 0.21, 0.24 + 0.37, -1.35 + 0.18 + 0.44));
      }

      // C. 4 ANATOMICALLY SCULPTED GALLOPING REINDEER (RANGIFER TARANDUS) WITH SWEEPING ANTLERS & 2-SEGMENT LEGS!
      // Natural Caribou winter coat vertex color shader (rich chestnut-umber back, creamy white neck mane & belly/rump!)
      const caribouBodyColor = (v, sa) => {
        // v = 0 (tail/rump) -> 1 (chest/neck base), sa = sin(angle) (+1 = back/top, -1 = belly/bottom)
        let r = 0.48, g = 0.32, b0 = 0.20; // rich chestnut-brown flanks
        if (sa > 0.2) {
          const dk = (sa - 0.2) / 0.8;
          r -= dk * 0.12; g -= dk * 0.09; b0 -= dk * 0.06; // darker dorsal saddle
        }
        if (sa < -0.15) {
          const lt = (-sa - 0.15) / 0.85;
          r += lt * 0.36; g += lt * 0.42; b0 += lt * 0.44; // creamy winter belly
        }
        if (v > 0.72) {
          const mane = (v - 0.72) / 0.28;
          r += mane * 0.38; g += mane * 0.48; b0 += mane * 0.54; // iconic pale white caribou winter neck ruff!
        }
        if (v < 0.14 && sa < 0.35) {
          const rump = (0.14 - v) / 0.14;
          r += rump * 0.40; g += rump * 0.48; b0 += rump * 0.52; // white caribou rump patch
        }
        return [Math.min(1, r), Math.min(1, g), Math.min(1, b0)];
      };

      const deerBodyGeo = buildDeerLoft([
        { z: -0.50, y:  0.03, rx: 0.025, ry: 0.025 }, // rump tip
        { z: -0.44, y:  0.04, rx: 0.115, ry: 0.125 }, // rounded hindquarters
        { z: -0.28, y:  0.02, rx: 0.155, ry: 0.168 }, // muscular haunch
        { z: -0.06, y: -0.01, rx: 0.132, ry: 0.148 }, // athletic tucked deer waist
        { z:  0.18, y:  0.00, rx: 0.152, ry: 0.185 }, // deep barrel chest
        { z:  0.34, y:  0.03, rx: 0.150, ry: 0.180 }, // muscular shoulders + winter mane ruff
        { z:  0.46, y:  0.08, rx: 0.112, ry: 0.138 }, // chest-to-neck transition
        { z:  0.52, y:  0.13, rx: 0.030, ry: 0.030 },
      ], 16, caribouBodyColor);

      const deerNeckGeo = buildDeerLoft([
        { z:  0.34, y:  0.03, rx: 0.118, ry: 0.142 },
        { z:  0.44, y:  0.15, rx: 0.098, ry: 0.122 }, // thick fluffy winter mane under throat
        { z:  0.52, y:  0.29, rx: 0.076, ry: 0.092 },
        { z:  0.58, y:  0.41, rx: 0.062, ry: 0.070 }, // graceful arched upper neck
      ], 14, (v, sa) => {
        const w = (1 - v * 0.55) * (sa < 0.2 ? 0.92 : 0.45);
        return [0.46 + w * 0.44, 0.31 + w * 0.54, 0.20 + w * 0.60];
      });

      // Sculpted anatomical reindeer head (forehead, cranial arch, long tapered deer muzzle, dark velvety snout!)
      const deerHeadGeo = buildDeerLoft([
        { z: -0.10, y:  0.02, rx: 0.062, ry: 0.068 }, // back of skull
        { z: -0.02, y:  0.03, rx: 0.070, ry: 0.074 }, // brow & eye sockets
        { z:  0.07, y:  0.00, rx: 0.054, ry: 0.058 }, // nose bridge
        { z:  0.16, y: -0.03, rx: 0.042, ry: 0.045 }, // elongated caribou muzzle
        { z:  0.23, y: -0.04, rx: 0.036, ry: 0.038 }, // broad velvety nose pad
        { z:  0.26, y: -0.04, rx: 0.012, ry: 0.012 },
      ], 14, (v, sa) => {
        if (v > 0.78) return [0.76, 0.71, 0.65]; // silvery-pale velvety reindeer muzzle!
        return sa > 0 ? [0.46, 0.31, 0.20] : [0.64, 0.53, 0.42];
      });

      // Sculpted pointed concave deer ear
      const deerEarGeo = buildDeerLoft([
        { z: 0.00, y: 0.00, rx: 0.014, ry: 0.010 },
        { z: 0.04, y: 0.01, rx: 0.026, ry: 0.012 },
        { z: 0.09, y: 0.01, rx: 0.022, ry: 0.009 },
        { z: 0.13, y: 0.00, rx: 0.004, ry: 0.003 },
      ], 10, (v, sa) => sa < 0 ? [0.78, 0.70, 0.62] : [0.44, 0.30, 0.19]);

      // Majestic sweeping multi-tined Caribou Antler pair (curved C-beam + brow tine + 3 upper tines per side!)
      const makeAntlerSide = (sgn) => {
        const ag = new THREE.Group();
        const mainBeam = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sgn * 0.032, 0.06, -0.02),
          new THREE.Vector3(sgn * 0.115, 0.16, -0.10), // sweeps gracefully back & out first
          new THREE.Vector3(sgn * 0.175, 0.30, -0.06), // curves majestically UP
          new THREE.Vector3(sgn * 0.155, 0.42,  0.08), // arcs forward at the crown!
          new THREE.Vector3(sgn * 0.125, 0.49,  0.17),
        ]);
        ag.add(new THREE.Mesh(new THREE.TubeGeometry(mainBeam, 18, 0.0125, 6, false), sAntlerMat));

        // Characteristic forward-projecting Caribou brow tine over forehead!
        const browTine = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sgn * 0.065, 0.11, -0.05),
          new THREE.Vector3(sgn * 0.060, 0.16,  0.06),
          new THREE.Vector3(sgn * 0.042, 0.21,  0.15),
        ]);
        ag.add(new THREE.Mesh(new THREE.TubeGeometry(browTine, 8, 0.0085, 5, false), sAntlerMat));

        // 3 graceful upper crown tines branching upward along the main C-beam!
        const tineSpecs = [
          [[0.145, 0.23, -0.09], [0.195, 0.31, -0.03], [0.220, 0.39, 0.02]],
          [[0.168, 0.34, -0.01], [0.210, 0.44,  0.05], [0.225, 0.51, 0.09]],
          [[0.148, 0.43,  0.10], [0.165, 0.52,  0.16], [0.170, 0.58, 0.20]],
        ];
        for (const pts of tineSpecs) {
          const tc = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(sgn * p[0], p[1], p[2])));
          ag.add(new THREE.Mesh(new THREE.TubeGeometry(tc, 7, 0.0075, 5, false), sAntlerMat));
        }
        return ag;
      };

      // 2-Segment Articulated Galloping Leg Geometries (muscular upper thigh/shoulder + slender lower shin + dark hoof!)
      const upperLegGeo = new THREE.CylinderGeometry(0.042, 0.024, 0.26, 10);
      upperLegGeo.translate(0, -0.13, 0);
      const lowerLegGeo = new THREE.CylinderGeometry(0.022, 0.015, 0.26, 8);
      lowerLegGeo.translate(0, -0.13, 0);
      const hoofGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.042, 8);
      hoofGeo.translate(0, -0.021, 0);

      const sLegUpperMat = new THREE.MeshStandardMaterial({ color: 0x764c2e, roughness: 0.85, emissive: 0x160d07, fog: false });
      const sLegLowerMat = new THREE.MeshStandardMaterial({ color: 0x8f6646, roughness: 0.84, emissive: 0x160f08, fog: false });

      const reindeerList = [];
      const deerSpecs = [
        { x: -0.52, z: 0.85, phase: 0.0,  isRudolph: false },
        { x:  0.52, z: 0.96, phase: 0.9,  isRudolph: false },
        { x: -0.48, z: 2.55, phase: 1.8,  isRudolph: false },
        { x:  0.48, z: 2.72, phase: 2.7,  isRudolph: true  }, // Lead Rudolph!
      ];

      for (const ds of deerSpecs) {
        const dg = new THREE.Group();
        dg.position.set(ds.x, 0.08, ds.z);
        santaRoot.add(dg);

        // Continuous anatomical torso & arched winter-maned neck
        dg.add(new THREE.Mesh(deerBodyGeo, sDeerFurMat));
        dg.add(new THREE.Mesh(deerNeckGeo, sDeerFurMat));

        // Fluffy short white caribou tail
        const dTail = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), sFurWhiteMat);
        dTail.scale.set(0.85, 1.35, 0.95);
        dTail.position.set(0, 0.09, -0.52);
        dTail.rotation.x = 0.55;
        dg.add(dTail);

        // Festive crimson leather harness collar + girth strap + gleaming golden jingle bells!
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 18), sHarnessRedMat);
        collar.position.set(0, 0.08, 0.35);
        collar.rotation.x = 0.52;
        dg.add(collar);
        const girth = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.018, 8, 18), sHarnessRedMat);
        girth.position.set(0, 0.01, 0.14);
        dg.add(girth);
        for (let jb = 0; jb < 5; jb++) {
          const ja = -1.2 + jb * 0.6;
          const bell = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 6), sGoldMat);
          bell.position.set(Math.sin(ja) * 0.155, 0.02 - Math.cos(ja) * 0.06, 0.38 + Math.cos(ja) * 0.06);
          dg.add(bell);
        }

        // Articulated Head Pivot (bobs gently with the gallop!)
        const headPiv = new THREE.Group();
        headPiv.position.set(0, 0.42, 0.59);
        headPiv.rotation.x = 0.12;
        dg.add(headPiv);

        headPiv.add(new THREE.Mesh(deerHeadGeo, sDeerFurMat));
        // Glossy dark eyes + concave ears + majestic sweeping antlers
        for (const sgn of [-1, 1]) {
          const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), sEyeMat);
          dEye.position.set(sgn * 0.058, 0.032, 0.022);
          headPiv.add(dEye);
          const ear = new THREE.Mesh(deerEarGeo, sDeerFurMat);
          ear.position.set(sgn * 0.052, 0.052, -0.05);
          ear.rotation.set(0.32, sgn * 1.05, sgn * -0.45);
          headPiv.add(ear);
          headPiv.add(makeAntlerSide(sgn));
        }

        // Rudolph's iconic warm glowing ruby-red nose (others get a natural dark velvety nose!)
        if (ds.isRudolph) {
          const rNose = new THREE.Mesh(
            new THREE.SphereGeometry(0.036, 12, 10),
            new THREE.MeshBasicMaterial({ color: 0xff2424, fog: false, toneMapped: false })
          );
          rNose.position.set(0, -0.04, 0.265);
          headPiv.add(rNose);
          const rGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.texCache.lightGlowTex,
            color: 0xff2a2a,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
            toneMapped: false,
          }));
          rGlow.position.set(0, -0.04, 0.275);
          rGlow.scale.set(0.68, 0.68, 1);
          headPiv.add(rGlow);
        } else {
          const dNose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), sHoofMat);
          dNose.scale.set(1.2, 0.85, 0.8);
          dNose.position.set(0, -0.04, 0.255);
          headPiv.add(dNose);
        }

        // 4 Articulated 2-Segment Galloping Legs (Upper + Knee/Hock Joint + Lower Cannon + Dark Hoof!)
        const fLegs = [], hLegs = [];
        for (const sgn of [-1, 1]) {
          // Front leg (shoulder pivot -> upper leg -> knee pivot -> lower shin -> hoof)
          const fUpper = new THREE.Group();
          fUpper.position.set(sgn * 0.115, -0.06, 0.28);
          fUpper.add(new THREE.Mesh(upperLegGeo, sLegUpperMat));
          const fKnee = new THREE.Group();
          fKnee.position.set(0, -0.25, 0);
          fKnee.add(new THREE.Mesh(lowerLegGeo, sLegLowerMat));
          const fHoof = new THREE.Mesh(hoofGeo, sHoofMat);
          fHoof.position.set(0, -0.255, 0.008);
          fKnee.add(fHoof);
          fUpper.add(fKnee);
          dg.add(fUpper);
          fLegs.push({ upper: fUpper, lower: fKnee });

          // Hind leg (hip pivot -> muscular thigh -> hock pivot -> lower cannon -> hoof)
          const hUpper = new THREE.Group();
          hUpper.position.set(sgn * 0.125, -0.04, -0.32);
          const thighM = new THREE.Mesh(upperLegGeo, sLegUpperMat);
          thighM.scale.set(1.18, 1.04, 1.35);
          hUpper.add(thighM);
          const hHock = new THREE.Group();
          hHock.position.set(0, -0.26, 0);
          hHock.add(new THREE.Mesh(lowerLegGeo, sLegLowerMat));
          const hHoof = new THREE.Mesh(hoofGeo, sHoofMat);
          hHoof.position.set(0, -0.255, 0.008);
          hHock.add(hHoof);
          hUpper.add(hHock);
          dg.add(hUpper);
          hLegs.push({ upper: hUpper, lower: hHock });
        }

        reindeerList.push({ grp: dg, head: headPiv, fLegs, hLegs, baseY: 0.08, phase: ds.phase });

        // Graceful curved sagging golden leather harness reins from each reindeer collar to Santa's hands!
        const handPt = ds.x < 0 ? santaHandsWorld[0] : santaHandsWorld[1];
        const deerCollarPt = new THREE.Vector3(ds.x, 0.16, ds.z + 0.34);
        const midPt = new THREE.Vector3(
          (handPt.x + deerCollarPt.x) * 0.5,
          Math.min(handPt.y, deerCollarPt.y) - 0.14,
          (handPt.z + deerCollarPt.z) * 0.5
        );
        const reinCurve = new THREE.CatmullRomCurve3([handPt, midPt, deerCollarPt]);
        santaRoot.add(new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 12, 0.008, 5, false), sGoldMat));
      }

      // D. SHIMMERING GOLDEN STARDUST TRAIL BEHIND THE SLEIGH (26 sparkling magic star sprites!)
      const trailSprites = [];
      for (let i = 0; i < 26; i++) {
        const frac = i / 25;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.texCache.lightGlowTex,
          color: i % 3 === 0 ? 0xfff3c4 : 0xffcb5c,
          transparent: true,
          opacity: (1.0 - frac) * 0.86,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }));
        const sz = (0.32 + (1.0 - frac) * 0.40);
        sp.scale.set(sz, sz, 1);
        const bx = (rnd() - 0.5) * (0.45 + frac * 1.1);
        const by = -0.15 + (rnd() - 0.5) * (0.35 + frac * 0.7);
        const bz = -2.35 - frac * 5.2;
        sp.position.set(bx, by, bz);
        santaRoot.add(sp);
        trailSprites.push({ sp, bx, by, bz, ph: rnd() * Math.PI * 2, baseOp: (1.0 - frac) * 0.86 });
      }

      this._santaAnim = {
        root: santaRoot,
        santa: santaGrp,
        reindeer: reindeerList,
        trail: trailSprites,
        cx: centerX,
        cz: b.minZ * S - 10.5,
        rx: Math.max(13.0, spanX * 0.85 + 6.5),
        rz: 7.5,
        baseY: 6.4,
      };
      this._updateSantaSleigh(0);
    }

    _updateSantaSleigh(tSec) {
      const sa = this._santaAnim;
      if (!sa || !this.holidayMode) return;

      // Graceful sweeping sky flight right across the starry sky, Moon & Christmas tree!
      const speed = 0.22;
      const startPhase = 1.68; // starts right in view sweeping across the sky above the fence & Moon!
      const a = startPhase + tSec * speed;
      const aNext = a + 0.04;

      const px = sa.cx + Math.cos(a) * sa.rx;
      const pz = sa.cz + Math.sin(a) * sa.rz;
      const py = sa.baseY + Math.sin(a * 2.0) * 1.35 + Math.sin(tSec * 1.8) * 0.16;

      const nx = sa.cx + Math.cos(aNext) * sa.rx;
      const nz = sa.cz + Math.sin(aNext) * sa.rz;
      const ny = sa.baseY + Math.sin(aNext * 2.0) * 1.35 + Math.sin((tSec + 0.18) * 1.8) * 0.16;

      const heading = Math.atan2(nx - px, nz - pz);
      const horizD = Math.max(0.01, Math.hypot(nx - px, nz - pz));
      const pitch = -Math.atan2(ny - py, horizD) * 0.65;

      sa.root.position.set(px, py, pz);
      sa.root.rotation.set(pitch, heading, -0.14); // graceful slight bank into the flying curve!

      // Subtle jolly sway of Santa guiding the reins
      if (sa.santa) {
        sa.santa.rotation.x = Math.sin(tSec * 3.2) * 0.045;
      }

      // Animate all 4 reindeer with fluid 2-segment galloping biomechanics (bending knees, hocks & head bob!)
      for (const d of sa.reindeer) {
        const g = tSec * 7.6 + d.phase;
        d.grp.position.y = d.baseY + Math.sin(g) * 0.11;
        d.grp.rotation.x = Math.cos(g) * 0.13;
        if (d.head) d.head.rotation.x = 0.12 - Math.cos(g) * 0.14;

        // Front legs: reach forward outstretched -> tuck knees sharply on recovery stride!
        for (let i = 0; i < d.fLegs.length; i++) {
          const ph = g + (i === 1 ? 0.42 : 0.0);
          const s = Math.sin(ph);
          d.fLegs[i].upper.rotation.x = -0.18 + s * 0.72;
          // Knee bends backward (+X) tightly when recovering, extends cleanly when reaching forward!
          d.fLegs[i].lower.rotation.x = Math.max(0.08, 0.55 + Math.cos(ph) * 0.62);
        }
        // Hind legs: drive back powerfully opposite the front stride with natural hock flex!
        for (let i = 0; i < d.hLegs.length; i++) {
          const ph = g + Math.PI * 0.90 + (i === 1 ? 0.38 : 0.0);
          const s = Math.sin(ph);
          d.hLegs[i].upper.rotation.x = 0.16 + s * 0.70;
          d.hLegs[i].lower.rotation.x = -0.22 - Math.max(0, Math.cos(ph)) * 0.52;
        }
      }

      // Shimmering golden magic stardust trail fluttering behind the sleigh!
      for (const tr of sa.trail) {
        const tw = 0.55 + 0.45 * Math.sin(tSec * 6.0 + tr.ph);
        tr.sp.position.y = tr.by + Math.sin(tSec * 3.5 + tr.ph) * 0.14;
        tr.sp.material.opacity = tr.baseOp * tw;
      }
    }

    /* ==================== EASTER SPRING MEADOW (AUTO USKRS ±7 DANA) ====================
     *  1. Hand-painted 3D Croatian & spring Easter Eggs (Pisanice) scattered in cozy clusters across the grass & zidić
     *  2. Woven willow Easter basket brimming with painted eggs beside the fence
     *  3. Articulated 3D Meadow Bunny (Zeko) strolling & hopping happily along a collision-free meadow path with cute pauses!
     * ==================================================================================== */
    _rebuildEasterDecor(model, baseY) {
      if (!this.easterGroup) return;
      this._clearGroup(this.easterGroup);
      this._bunnyAnim = null;
      if (!this.easterMode || !model || !model.bounds) return;

      const isDay = this.sceneLighting === 'daylight';
      const b = model.bounds;
      const m = model.metrics;
      const segs = model.segments || [];
      const rnd = seededRng(40526);
      const centerX = ((b.minX + b.maxX) * 0.5) * S;
      const centerZ = ((b.minZ + b.maxZ) * 0.5) * S;
      const spanX = Math.max(4.5, b.spanX * S);
      const spanZ = Math.max(3.5, b.spanZ * S);
      const wallHalfT = ((m.wallThickness || 150) * 0.5) * S;
      const clearDist = wallHalfT + 0.18;
      const isStair = m.installMode === 'stubiste';
      const stairW = (m.stairWidth || 1100) * S;

      const isClear = (px, pz, padExtra = 0) => {
        const lim = clearDist + padExtra;
        const limSq = lim * lim;
        for (const s of segs) {
          const ax = s.x0 * S, az = s.z0 * S, bx = s.x1 * S, bz = s.z1 * S;
          const dx = bx - ax, dz = bz - az;
          const l2 = dx * dx + dz * dz;
          const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
          const qx = ax + t * dx, qz = az + t * dz;
          if ((px - qx) * (px - qx) + (pz - qz) * (pz - qz) < limSq) return false;
          if (isStair && s.kind === 'fence' && l2 > 1e-6) {
            const invL = 1 / Math.sqrt(l2);
            const ux = dx * invL, uz = dz * invL, nx = uz, nz = -ux;
            const along = (px - ax) * ux + (pz - az) * uz;
            const side = (px - ax) * nx + (pz - az) * nz;
            if (along >= -0.25 && along <= Math.sqrt(l2) + 0.25 && side >= -0.2 && side <= stairW + 0.25) return false;
          }
        }
        return true;
      };

      // 1. TRUE PARAMETRIC OVOID EASTER EGG GEOMETRY (LatheGeometry — fuller bottom, tapered tip, height ~9.4 cm!)
      const eggPts = [];
      const eggSteps = 16;
      const eggH = 0.094;
      const eggR = 0.036;
      for (let i = 0; i <= eggSteps; i++) {
        const t = i / eggSteps; // 0 = bottom pole, 1 = top pole
        const th = t * Math.PI;
        const taper = 1.0 - 0.24 * Math.cos(th); // wider lower belly, tapered upper crown
        const r = Math.max(0.0005, Math.sin(th) * eggR * taper);
        const y = (1.0 - Math.cos(th)) * 0.5 * eggH;
        eggPts.push(new THREE.Vector2(r, y));
      }
      const eggGeo = new THREE.LatheGeometry(eggPts, 18);
      eggGeo.computeVertexNormals();

      // Distribute ~88 hand-painted Easter eggs (4 designs) in natural meadow clusters + a few on the zidić coping!
      const eggBuckets = [[], [], [], []];
      const dummy = new THREE.Object3D();
      const maxX = Math.min(9.5, spanX * 0.5 + 3.4);
      const maxZ = Math.min(7.8, spanZ * 0.5 + 3.4);

      const clusterCount = 46;
      for (let c = 0; c < clusterCount; c++) {
        const cx = centerX + (rnd() * 2 - 1) * maxX;
        const cz = centerZ + (rnd() * 2 - 1) * maxZ;
        if (!isClear(cx, cz, 0.04)) continue;
        const nIn = 1 + Math.floor(rnd() * 3); // 1..3 eggs per cozy little grass nest
        for (let k = 0; k < nIn; k++) {
          const ex = cx + (rnd() - 0.5) * 0.34;
          const ez = cz + (rnd() - 0.5) * 0.34;
          if (!isClear(ex, ez, 0.0)) continue;
          const sc = 0.88 + rnd() * 0.34;
          const tilt = 0.22 + rnd() * 0.92; // leaning naturally in grass or lying casually on side
          dummy.position.set(ex, 0.014 + Math.sin(tilt) * 0.014, ez);
          dummy.rotation.set(tilt, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          eggBuckets[Math.floor(rnd() * 4)].push(dummy.matrix.clone());
        }
      }

      // 2. WOVEN WILLOW EASTER BASKET BRIMMING WITH PAINTED EGGS ON THE FRONT LAWN!
      const basketCandidates = [
        [centerX - Math.min(2.2, spanX * 0.25), b.maxZ * S + 1.05],
        [centerX + Math.min(2.2, spanX * 0.25), b.maxZ * S + 1.05],
        [centerX, b.maxZ * S + 1.35],
      ];
      let bskX = basketCandidates[0][0], bskZ = basketCandidates[0][1];
      for (const [bx, bz] of basketCandidates) {
        if (isClear(bx, bz, 0.45)) { bskX = bx; bskZ = bz; break; }
      }
      const basketGrp = new THREE.Group();
      basketGrp.position.set(bskX, 0, bskZ);
      const willowMat = new THREE.MeshStandardMaterial({ color: isDay ? 0x9c7244 : 0x7a5732, roughness: 0.88, metalness: 0.02 });
      const strawMat = new THREE.MeshStandardMaterial({ color: isDay ? 0xd8c376 : 0x9e8c4c, roughness: 0.94 });
      const bodyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.15, 16, 1, false), willowMat);
      bodyCyl.position.y = 0.085;
      bodyCyl.castShadow = true;
      bodyCyl.receiveShadow = true;
      basketGrp.add(bodyCyl);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 20), willowMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.16;
      basketGrp.add(rim);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.013, 8, 20, Math.PI), willowMat);
      handle.position.y = 0.16;
      handle.castShadow = true;
      basketGrp.add(handle);
      const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.15, 0.04, 14), strawMat);
      nest.position.y = 0.14;
      basketGrp.add(nest);
      this.easterGroup.add(basketGrp);

      // Nestle 7 colorful eggs inside the Easter basket!
      const bskOffsets = [
        [0, 0], [0.068, 0.02], [-0.065, 0.03], [0.03, -0.068],
        [-0.045, -0.055], [0.015, 0.072], [-0.01, 0.01],
      ];
      for (let i = 0; i < bskOffsets.length; i++) {
        const [ox, oz] = bskOffsets[i];
        dummy.position.set(bskX + ox, 0.145 + (i === 6 ? 0.035 : 0), bskZ + oz);
        dummy.rotation.set(0.28 + rnd() * 0.45, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35);
        dummy.scale.set(0.95, 0.95, 0.95);
        dummy.updateMatrix();
        eggBuckets[i % 4].push(dummy.matrix.clone());
      }

      // Build the 4 InstancedMeshes of painted eggs (1 draw call per pattern!)
      const eggTexs = this.texCache.easterEggTexs || [];
      for (let bIdx = 0; bIdx < 4; bIdx++) {
        const mats = eggBuckets[bIdx];
        if (!mats.length) continue;
        const eMat = new THREE.MeshStandardMaterial({
          map: eggTexs[bIdx] || null,
          color: isDay ? 0xffffff : 0xd8e2da,
          roughness: 0.30,
          metalness: 0.06,
          envMapIntensity: isDay ? 0.52 : 0.40,
        });
        const eMesh = new THREE.InstancedMesh(bIdx === 0 ? eggGeo : eggGeo.clone(), eMat, mats.length);
        eMesh.castShadow = true;
        eMesh.receiveShadow = true;
        for (let i = 0; i < mats.length; i++) eMesh.setMatrixAt(i, mats[i]);
        eMesh.instanceMatrix.needsUpdate = true;
        eMesh.frustumCulled = false;
        this.easterGroup.add(eMesh);
      }

      // 3. SCULPTED REALISTIC EUROPEAN WILD MEADOW RABBIT (ORYCTOLAGUS CUNICULUS)
      //    Continuous organic lofted anatomy + Agouti mottled fur PBR + backlit velvety fur rim shader!
      const buildLoftGeo = (sections, radialSegs, colorFn) => {
        const pos = [], uvs = [], cols = [], idx = [];
        const rings = sections.length;
        for (let r = 0; r < rings; r++) {
          const s = sections[r];
          const v = r / Math.max(1, rings - 1);
          const flatBot = s.flatBot || 0;
          for (let k = 0; k <= radialSegs; k++) {
            const u = k / radialSegs;
            const a = u * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            let yOff = sa * s.ry;
            if (sa < 0 && flatBot > 0) yOff *= (1.0 - flatBot * (-sa));
            const px = ca * s.rx;
            const py = s.y + yOff;
            const pz = s.z;
            pos.push(px, py, pz);
            uvs.push(v * 2.2, u * 1.4);
            const c = colorFn ? colorFn(v, sa, ca) : [1, 1, 1];
            cols.push(c[0], c[1], c[2]);
          }
        }
        const stride = radialSegs + 1;
        for (let r = 0; r < rings - 1; r++) {
          for (let k = 0; k < radialSegs; k++) {
            const a = r * stride + k;
            const b = a + 1;
            const c = (r + 1) * stride + k;
            const d = c + 1;
            idx.push(a, b, c, b, d, c);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      // Sculpted concave leaf-shaped rabbit ear (narrow base -> wider cupped spoon -> softly rounded dark-tipped rabbit ear!)
      const buildEarGeo = () => {
        const lenSegs = 14, widSegs = 6;
        const pos = [], uvs = [], cols = [], idx = [];
        const earLen = 0.156;
        for (let i = 0; i <= lenSegs; i++) {
          const v = i / lenSegs; // 0 = base, 1 = tip
          // Fuller rounded rabbit-ear silhouette (widest at 55%, softly rounded apex at top!)
          const width = Math.sin(Math.pow(v, 0.62) * Math.PI) * 0.031 + (1 - v) * 0.006;
          const cupDepth = Math.sin(v * Math.PI) * 0.011;
          const curveZ = -Math.sin(v * Math.PI * 0.90) * 0.014;
          const y = v * earLen;
          for (let j = 0; j <= widSegs; j++) {
            const u = j / widSegs;
            const s = (u - 0.5) * 2;
            const px = s * width;
            const pz = curveZ - (1 - s * s) * cupDepth;
            pos.push(px, y, pz);
            uvs.push(v * 1.4, u);
            const tipDark = Math.max(0, (v - 0.78) / 0.22);
            const innerMix = (1 - s * s) * Math.sin(v * Math.PI);
            const rC = (0.88 + innerMix * 0.24) * (1 - tipDark * 0.52);
            const gC = (0.78 + innerMix * 0.08) * (1 - tipDark * 0.56);
            const bC = (0.66 + innerMix * 0.07) * (1 - tipDark * 0.58);
            cols.push(rC, gC, bC);
          }
        }
        const stride = widSegs + 1;
        for (let i = 0; i < lenSegs; i++) {
          for (let j = 0; j < widSegs; j++) {
            const a = i * stride + j, b = a + 1, c = (i + 1) * stride + j, d = c + 1;
            idx.push(a, b, c, b, d, c);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };

      // Agouti Fur PBR Material with subtle sunlit velvety fresnel rim-light fuzz!
      const furMat = new THREE.MeshStandardMaterial({
        map: this.texCache.rabbitFurColor,
        bumpMap: this.texCache.rabbitFurBump,
        bumpScale: 0.012,
        color: isDay ? 0xffffff : 0xd6dcd4,
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: isDay ? 0.28 : 0.24,
      });
      furMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `// Soft velvety backlit fur rim-light fuzz around silhouette
          vec3 fViewDir = normalize(vViewPosition);
          float fRim = pow(1.0 - clamp(abs(dot(normalize(vNormal), fViewDir)), 0.0, 1.0), 2.5);
          gl_FragColor.rgb += vec3(0.20, 0.17, 0.12) * fRim * ${isDay ? '0.62' : '0.40'};
          #include <dithering_fragment>`
        );
      };
      furMat.customProgramCacheKey = () => isDay ? 'dalmafence_rabbit_fur_day_v1' : 'dalmafence_rabbit_fur_studio_v1';

      const earMat = new THREE.MeshStandardMaterial({
        map: this.texCache.rabbitFurColor,
        bumpMap: this.texCache.rabbitFurBump,
        bumpScale: 0.008,
        color: isDay ? 0xffffff : 0xd6dcd4,
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 0.08, metalness: 0.18 });
      const eyeRingMat = new THREE.MeshStandardMaterial({ color: isDay ? 0xd9cbb4 : 0xb5ab9a, roughness: 0.90 });
      const noseMat = new THREE.MeshStandardMaterial({ color: isDay ? 0xc48789 : 0x9e6c6e, roughness: 0.55 });
      const specMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

      const bunnyRoot = new THREE.Group();
      const bodyPivot = new THREE.Group();
      bunnyRoot.add(bodyPivot);

      // Natural counter-shading: darker rich agouti spine -> warm sandy-tawny flanks -> soft creamy-white belly!
      const agoutiColor = (v, sa) => {
        // sa = +1 dorsal top, -1 ventral belly; v = 0 tail, 1 neck
        const belly = Math.max(0, (-sa - 0.15) / 0.85);
        const spine = Math.max(0, (sa - 0.25) / 0.75);
        const napeWarm = (v > 0.76 && sa > 0.0) ? ((v - 0.76) / 0.24) * 0.18 : 0; // classic rufous wild-rabbit nape!
        const r = 1.02 - spine * 0.24 + belly * 0.34 + napeWarm;
        const g = 0.96 - spine * 0.26 + belly * 0.36 + napeWarm * 0.35;
        const b = 0.86 - spine * 0.28 + belly * 0.42 - napeWarm * 0.25;
        return [r, g, b];
      };

      // A. CONTINUOUS SCULPTED BODY (tail root -> high arched rump -> tucked waist -> chest -> tapered neck!)
      const bodyGeo = buildLoftGeo([
        { z: -0.195, y: 0.105, rx: 0.004, ry: 0.004 },
        { z: -0.175, y: 0.125, rx: 0.048, ry: 0.056, flatBot: 0.15 },
        { z: -0.135, y: 0.145, rx: 0.088, ry: 0.098, flatBot: 0.22 },
        { z: -0.085, y: 0.154, rx: 0.102, ry: 0.112, flatBot: 0.25 }, // muscular arched haunches
        { z: -0.030, y: 0.146, rx: 0.094, ry: 0.104, flatBot: 0.24 }, // mid-back
        { z:  0.025, y: 0.136, rx: 0.082, ry: 0.090, flatBot: 0.20 }, // ribcage
        { z:  0.075, y: 0.134, rx: 0.072, ry: 0.078, flatBot: 0.14 }, // sloping shoulders
        { z:  0.115, y: 0.148, rx: 0.054, ry: 0.058, flatBot: 0.08 }, // muscular neck
        { z:  0.142, y: 0.162, rx: 0.032, ry: 0.034 },
        { z:  0.150, y: 0.166, rx: 0.003, ry: 0.003 },
      ], 20, agoutiColor);
      const bodyMesh = new THREE.Mesh(bodyGeo, furMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      bodyPivot.add(bodyMesh);

      // B. PLUMP FLUFFY TUCKED COTTON SCUT TAIL (curled softly upward against the rump, white fluffy underside!)
      const tailGeo = buildLoftGeo([
        { z: -0.052, y: 0.044, rx: 0.004, ry: 0.004 },
        { z: -0.046, y: 0.040, rx: 0.024, ry: 0.026 },
        { z: -0.032, y: 0.028, rx: 0.035, ry: 0.036 },
        { z: -0.015, y: 0.014, rx: 0.034, ry: 0.034 },
        { z:  0.004, y: 0.002, rx: 0.022, ry: 0.022 },
      ], 14, (v, sa) => sa > 0.35 ? [0.76, 0.68, 0.58] : [1.36, 1.35, 1.32]);
      const tailMesh = new THREE.Mesh(tailGeo, furMat);
      tailMesh.position.set(0, 0.118, -0.172);
      tailMesh.castShadow = true;
      bodyPivot.add(tailMesh);

      // C. SCULPTED ANATOMICAL RABBIT HEAD (plump curved cheeks, domed forehead, soft BLUNT Roman nose!)
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.184, 0.122);
      bodyPivot.add(headGroup);

      const headGeo = buildLoftGeo([
        { z: -0.054, y:  0.012, rx: 0.004, ry: 0.004 },
        { z: -0.042, y:  0.016, rx: 0.046, ry: 0.048 }, // occiput
        { z: -0.014, y:  0.020, rx: 0.060, ry: 0.058, flatBot: 0.08 }, // full rounded cranium & plump jowls
        { z:  0.016, y:  0.016, rx: 0.058, ry: 0.054, flatBot: 0.12 }, // broad rabbit cheeks
        { z:  0.044, y:  0.008, rx: 0.046, ry: 0.044, flatBot: 0.16 }, // arched Roman nasal bridge
        { z:  0.064, y: -0.002, rx: 0.032, ry: 0.031, flatBot: 0.18 }, // soft rounded rabbit muzzle
        { z:  0.075, y: -0.007, rx: 0.018, ry: 0.018, flatBot: 0.14 }, // blunt nose tip
        { z:  0.080, y: -0.008, rx: 0.003, ry: 0.003 },
      ], 20, (v, sa) => {
        const chin = Math.max(0, (-sa - 0.25) / 0.75);
        const top = Math.max(0, (sa - 0.2) / 0.8);
        const muzzleSoft = v > 0.65 ? ((v - 0.65) / 0.35) * 0.16 : 0;
        return [
          1.00 - top * 0.20 + chin * 0.34 + muzzleSoft,
          0.95 - top * 0.22 + chin * 0.36 + muzzleSoft,
          0.86 - top * 0.24 + chin * 0.40 + muzzleSoft,
        ];
      });
      const headMesh = new THREE.Mesh(headGeo, furMat);
      headMesh.castShadow = true;
      headMesh.receiveShadow = true;
      headGroup.add(headMesh);

      // Side-set large expressive dark-brown rabbit eyes with subtle pale eye-ring + bright specular catchlight
      for (const sgn of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0035, 6, 14), eyeRingMat);
        ring.position.set(sgn * 0.049, 0.025, 0.018);
        ring.rotation.y = sgn * 1.12;
        headGroup.add(ring);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 10), eyeMat);
        eye.scale.set(0.76, 0.96, 1.08);
        eye.position.set(sgn * 0.048, 0.025, 0.018);
        headGroup.add(eye);

        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 6), specMat);
        glint.position.set(sgn * 0.056, 0.030, 0.025);
        headGroup.add(glint);
      }

      // Delicate pinkish-grey blunt rabbit nose + fine translucent whiskers!
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 10, 8), noseMat);
      nose.scale.set(1.22, 0.74, 0.72);
      nose.position.set(0, -0.004, 0.078);
      headGroup.add(nose);

      const whiskPts = [];
      for (const sgn of [-1, 1]) {
        for (let wi = 0; wi < 4; wi++) {
          const y0 = -0.010 + (wi - 1.5) * 0.004;
          const z0 = 0.062 + (wi % 2) * 0.004;
          whiskPts.push(
            new THREE.Vector3(sgn * 0.022, y0, z0),
            new THREE.Vector3(sgn * (0.072 + wi * 0.005), y0 - 0.006 + (wi - 1.5) * 0.005, z0 - 0.012)
          );
        }
      }
      const whiskMat = new THREE.LineBasicMaterial({ color: 0xe6dfd2, transparent: true, opacity: 0.55 });
      headGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(whiskPts), whiskMat));

      // D. 2 LONG SCULPTED CONCAVE LEAF-SHAPED EARS (naturally swept backward along the back!)
      const earGeo = buildEarGeo();
      const ears = [];
      for (const sgn of [-1, 1]) {
        const earPivot = new THREE.Group();
        earPivot.position.set(sgn * 0.022, 0.052, -0.018);
        earPivot.rotation.set(-0.78, sgn * 0.34, sgn * -0.22); // realistic relaxed backward sweep (~45°)
        const eMesh = new THREE.Mesh(sgn === -1 ? earGeo : earGeo.clone(), earMat);
        eMesh.castShadow = true;
        earPivot.add(eMesh);
        headGroup.add(earPivot);
        ears.push(earPivot);
      }

      // E. MUSCULAR FOLDED HAUNCHES + LONG FLAT FURRY HIND FEET
      const thighGeo = buildLoftGeo([
        { z: -0.048, y:  0.008, rx: 0.004, ry: 0.004 },
        { z: -0.025, y:  0.005, rx: 0.036, ry: 0.058 },
        { z:  0.008, y: -0.012, rx: 0.042, ry: 0.064 },
        { z:  0.038, y: -0.034, rx: 0.028, ry: 0.042 },
        { z:  0.055, y: -0.050, rx: 0.004, ry: 0.004 },
      ], 14, agoutiColor);
      const hindFootGeo = buildLoftGeo([
        { z: -0.022, y: 0.000, rx: 0.004, ry: 0.004 },
        { z: -0.008, y: 0.000, rx: 0.016, ry: 0.014, flatBot: 0.45 },
        { z:  0.042, y: -0.002, rx: 0.020, ry: 0.014, flatBot: 0.50 },
        { z:  0.078, y: -0.003, rx: 0.018, ry: 0.012, flatBot: 0.50 },
        { z:  0.092, y: -0.004, rx: 0.004, ry: 0.004 },
      ], 12, (v, sa) => sa < 0 ? [1.22, 1.18, 1.10] : [1.05, 0.98, 0.88]);

      const hindLegs = [];
      for (const sgn of [-1, 1]) {
        const legPivot = new THREE.Group();
        legPivot.position.set(sgn * 0.074, 0.112, -0.088);
        const thMesh = new THREE.Mesh(sgn === -1 ? thighGeo : thighGeo.clone(), furMat);
        thMesh.castShadow = true;
        legPivot.add(thMesh);
        const ftMesh = new THREE.Mesh(sgn === -1 ? hindFootGeo : hindFootGeo.clone(), furMat);
        ftMesh.position.set(sgn * 0.006, -0.094, 0.008);
        ftMesh.castShadow = true;
        legPivot.add(ftMesh);
        bodyPivot.add(legPivot);
        hindLegs.push(legPivot);
      }

      // F. SLENDER TAPERED FORELEG ARMS & SMALL FURRY PAWS
      const frontPaws = [];
      const foreArmGeo = new THREE.CylinderGeometry(0.019, 0.013, 0.092, 10);
      const foreArmCols = new Float32Array(foreArmGeo.attributes.position.count * 3);
      for (let i = 0; i < foreArmGeo.attributes.position.count; i++) {
        foreArmCols[i * 3] = 1.04; foreArmCols[i * 3 + 1] = 0.97; foreArmCols[i * 3 + 2] = 0.87;
      }
      foreArmGeo.setAttribute('color', new THREE.BufferAttribute(foreArmCols, 3));
      const forePawGeo = buildLoftGeo([
        { z: -0.010, y: 0.000, rx: 0.003, ry: 0.003 },
        { z:  0.000, y: 0.000, rx: 0.014, ry: 0.011, flatBot: 0.45 },
        { z:  0.022, y: -0.001, rx: 0.015, ry: 0.009, flatBot: 0.50 },
        { z:  0.034, y: -0.002, rx: 0.003, ry: 0.003 },
      ], 10, () => [1.14, 1.08, 0.98]);
      for (const sgn of [-1, 1]) {
        const pawPivot = new THREE.Group();
        pawPivot.position.set(sgn * 0.044, 0.114, 0.080);
        const armM = new THREE.Mesh(sgn === -1 ? foreArmGeo : foreArmGeo.clone(), furMat);
        armM.position.set(0, -0.046, 0.005);
        armM.rotation.x = 0.14;
        armM.castShadow = true;
        pawPivot.add(armM);
        const pawM = new THREE.Mesh(sgn === -1 ? forePawGeo : forePawGeo.clone(), furMat);
        pawM.position.set(0, -0.094, 0.014);
        pawM.castShadow = true;
        pawPivot.add(pawM);
        bodyPivot.add(pawPivot);
        frontPaws.push(pawPivot);
      }

      // Pick a clear scenic meadow stroll loop right in front of the fence (always visible in default iso view!)
      const loopRx = Math.min(2.8, Math.max(1.35, spanX * 0.24));
      const loopRz = 0.88;
      let pathCx = centerX + Math.min(0.6, spanX * 0.08);
      let pathCz = b.maxZ * S + 1.85;
      const testLoop = (cx, cz) => {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          if (!isClear(cx + Math.cos(a) * loopRx, cz + Math.sin(a) * loopRz, 0.35)) return false;
        }
        return true;
      };
      if (!testLoop(pathCx, pathCz)) {
        if (testLoop(centerX, b.maxZ * S + 2.45)) { pathCx = centerX; pathCz = b.maxZ * S + 2.45; }
        else if (testLoop(centerX, b.minZ * S - 2.15)) { pathCx = centerX; pathCz = b.minZ * S - 2.15; }
      }

      bunnyRoot.position.set(pathCx + loopRx, 0, pathCz);
      this.easterGroup.add(bunnyRoot);

      this._bunnyAnim = {
        root: bunnyRoot,
        body: bodyPivot,
        head: headGroup,
        ears,
        hindLegs,
        frontPaws,
        cx: pathCx,
        cz: pathCz,
        rx: loopRx,
        rz: loopRz,
      };
      this._updateEasterBunny(0);
    }

    _updateEasterBunny(tSec) {
      const b = this._bunnyAnim;
      if (!b || !this.easterMode) return;

      // Realistic Wild-Rabbit Behavior Cycle (5.6 s):
      //  - 0.00..2.04 s: 3 fluid low meadow bounds (hind legs thrust back, body uncoils forward, ears sweep back)
      //  - 2.04..4.10 s: Grazing in the grass (head dips gently down nibbling clover/grass, ears relaxed back)
      //  - 4.10..5.60 s: Alert listening pause (head rises, ears perk up & scan smoothly left-right)
      const hopDur = 0.68;
      const hopsPerCycle = 3;
      const moveDur = hopDur * hopsPerCycle; // 2.04 s
      const grazeDur = 2.06;
      const alertDur = 1.50;
      const cycleDur = moveDur + grazeDur + alertDur; // 5.60 s
      const radPerHop = 0.22;

      const cycleIdx = Math.floor(tSec / cycleDur);
      const localT = tSec - cycleIdx * cycleDur;

      let theta = cycleIdx * hopsPerCycle * radPerHop;
      let jumpY = 0;
      let bodyPitch = 0;
      let hindRot = 0;
      let frontRot = 0;
      let earTilt = -0.78; // natural relaxed 45° sweep back
      let headYaw = 0;
      let headPitch = 0;

      if (localT < moveDur) {
        const hopNum = Math.floor(localT / hopDur);
        const u = (localT - hopNum * hopDur) / hopDur;
        const smoothU = u < 0.16 ? 0 : (u > 0.88 ? 1 : (u - 0.16) / 0.72);
        const easeU = smoothU * smoothU * (3 - 2 * smoothU);
        theta += (hopNum + easeU) * radPerHop;

        const air = Math.sin(smoothU * Math.PI);
        jumpY = air * 0.095; // natural low fluid rabbit bound (not cartoonish vertical bounce!)
        bodyPitch = (u < 0.16)
          ? 0.12 * (u / 0.16)
          : ((smoothU < 0.48 ? -0.22 : 0.16) * air);
        hindRot = 0.68 * air;
        frontRot = -0.52 * air;
        earTilt = -0.82 - 0.34 * air; // ears streamline smoothly back during leap
        headPitch = -0.06 * air;
      } else if (localT < moveDur + grazeDur) {
        // Grazing: head dips gently down into the grass blades nibbling!
        theta += hopsPerCycle * radPerHop;
        const gU = (localT - moveDur) / grazeDur;
        const dip = Math.sin(Math.min(1, gU * 3.5) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - gU) * 3.5) * Math.PI * 0.5);
        const nibble = Math.sin(gU * Math.PI * 14) * 0.055;
        bodyPitch = 0.14 * dip;
        headPitch = 0.42 * dip + nibble * dip;
        headYaw = Math.sin(gU * Math.PI * 2) * 0.18 * dip;
        earTilt = -0.88 + Math.sin(gU * Math.PI * 6) * 0.05;
      } else {
        // Alert listening: sits slightly upright, perks ears upward, scans calmly left & right!
        theta += hopsPerCycle * radPerHop;
        const aU = (localT - moveDur - grazeDur) / alertDur;
        const perk = Math.sin(aU * Math.PI);
        bodyPitch = -0.14 * perk;
        headPitch = -0.12 * perk;
        headYaw = Math.sin(aU * Math.PI * 2) * 0.46 * perk;
        earTilt = -0.78 + 0.52 * perk; // ears perk up cleanly to listen!
      }

      const posAt = (a) => [
        b.cx + Math.cos(a) * b.rx,
        b.cz + Math.sin(a) * b.rz + Math.sin(a * 2) * 0.22,
      ];
      const [px, pz] = posAt(theta);
      const [nx, nz] = posAt(theta + 0.03);
      const heading = Math.atan2(nx - px, nz - pz);

      b.root.position.set(px, 0.01 + jumpY, pz);
      b.root.rotation.y = heading;
      b.body.rotation.x = bodyPitch;
      b.head.rotation.y = headYaw;
      b.head.rotation.x = headPitch;
      for (let i = 0; i < b.ears.length; i++) {
        b.ears[i].rotation.x = earTilt + (i === 0 ? 0.03 : -0.03) * Math.sin(tSec * 2.8);
      }
      for (const hl of b.hindLegs) hl.rotation.x = hindRot;
      for (const fp of b.frontPaws) fp.rotation.x = frontRot;
    }

    /* ==================== NEW YEAR'S EVE 3D GPU FIREWORKS (AUTO 31.12. – 02.01.) ====================
     *  - 6 staggered pyrotechnic shells (Gold Willow, Ruby Crimson, Electric Cyan, Emerald, Violet, Silver Brocade)
     *  - Rising sizzling rocket trail -> blazing burst flash -> 4-bead comet-tail chrysanthemum/willow arcs
     *    with real aerodynamic drag, gravity droop, shimmering strobe crackle & pseudo-random sky variety!
     *  - 100% GPU vertex shader (1 draw call) + dynamic burst sky-flash PointLight @ 60 FPS!
     * =============================================================================================== */
    _rebuildFireworks(model) {
      if (!this.fireworksGroup) return;
      this._clearGroup(this.fireworksGroup);
      this._fireworksAnim = null;
      if (!this.fireworksMode || !model || !model.bounds) return;

      const b = model.bounds;
      const centerX = ((b.minX + b.maxX) * 0.5) * S;
      const baseZ = b.minZ * S - 19.0;
      const rnd = seededRng(2027);

      const palettes = [
        { core: [1.00, 0.94, 0.62], tip: [1.00, 0.68, 0.18], light: 0xffcc55 }, // Champagne Gold Willow
        { core: [1.00, 0.30, 0.42], tip: [1.00, 0.78, 0.32], light: 0xff445e }, // Ruby Crimson & Gold
        { core: [0.32, 0.80, 1.00], tip: [0.92, 0.97, 1.00], light: 0x55bbff }, // Electric Sapphire & Silver
        { core: [0.24, 0.96, 0.58], tip: [1.00, 0.88, 0.36], light: 0x38e88a }, // Emerald Jade & Gold
        { core: [0.86, 0.42, 1.00], tip: [1.00, 0.76, 0.88], light: 0xd068ff }, // Royal Violet & Rose
        { core: [0.96, 0.98, 1.00], tip: [1.00, 0.82, 0.48], light: 0xeaf2ff }, // Silver Brocade Crown
      ];

      const shells = [
        { x: centerX - 7.8, y:  7.8, z: baseZ - 1.0, period: 4.3, offset: 2.9, speed: 6.4, pal: palettes[0] },
        { x: centerX + 6.4, y:  8.8, z: baseZ - 2.0, period: 4.8, offset: 1.2, speed: 6.8, pal: palettes[1] },
        { x: centerX - 1.4, y:  9.6, z: baseZ - 3.5, period: 4.5, offset: 0.1, speed: 7.2, pal: palettes[2] },
        { x: centerX + 10.5,y:  7.2, z: baseZ + 0.5, period: 5.0, offset: 2.1, speed: 6.0, pal: palettes[3] },
        { x: centerX - 11.2,y:  8.4, z: baseZ - 0.5, period: 4.6, offset: 3.7, speed: 6.5, pal: palettes[4] },
        { x: centerX + 2.6, y:  7.6, z: baseZ - 1.5, period: 4.1, offset: 0.8, speed: 6.3, pal: palettes[5] },
      ];

      const raysPerShell = 96;
      const tailBeads = 6;
      const rocketBeads = 18;
      const vertsPerShell = raysPerShell * tailBeads + rocketBeads;
      const totalVerts = shells.length * vertsPerShell;

      const aOrigin = new Float32Array(totalVerts * 3);
      const aVel    = new Float32Array(totalVerts * 3);
      const aCol    = new Float32Array(totalVerts * 3);
      const aMeta   = new Float32Array(totalVerts * 4); // x: period, y: offset, z: trailLag (negative = rocket!), w: sizeScale
      const aSeed   = new Float32Array(totalVerts);

      let ptr = 0;
      for (let si = 0; si < shells.length; si++) {
        const sh = shells[si];
        // A. Rising golden rocket trail (negative z in aMeta signals rocket ascent phase!)
        for (let rb = 0; rb < rocketBeads; rb++) {
          const frac = rb / (rocketBeads - 1);
          aOrigin[ptr * 3] = sh.x; aOrigin[ptr * 3 + 1] = sh.y; aOrigin[ptr * 3 + 2] = sh.z;
          aVel[ptr * 3] = 0; aVel[ptr * 3 + 1] = 0; aVel[ptr * 3 + 2] = 0;
          aCol[ptr * 3] = 1.0; aCol[ptr * 3 + 1] = 0.88 - frac * 0.25; aCol[ptr * 3 + 2] = 0.52 - frac * 0.30;
          aMeta[ptr * 4] = sh.period;
          aMeta[ptr * 4 + 1] = sh.offset;
          aMeta[ptr * 4 + 2] = -(0.01 + frac * 0.16); // negative => rocket bead lag
          aMeta[ptr * 4 + 3] = 1.15 - frac * 0.72;
          aSeed[ptr] = si * 13.7 + rb;
          ptr++;
        }

        // B. Spherical 3D Chrysanthemum / Weeping Willow explosion rays with 4 trailing comet-tail beads each!
        for (let r = 0; r < raysPerShell; r++) {
          // Uniform Fibonacci-perturbed 3D sphere direction
          const u = (r + 0.5) / raysPerShell;
          const zDir = 1 - 2 * u + (rnd() - 0.5) * 0.08;
          const rXY = Math.sqrt(Math.max(0, 1 - zDir * zDir));
          const phi = r * 2.3999632 + (rnd() - 0.5) * 0.28;
          const isInnerRing = (r % 5 === 0);
          const spd = sh.speed * (isInnerRing ? (0.58 + rnd() * 0.16) : (0.86 + rnd() * 0.26));
          const vx = Math.cos(phi) * rXY * spd;
          const vy = zDir * spd;
          const vz = Math.sin(phi) * rXY * spd;
          const rSeed = rnd() * 100.0;

          for (let tb = 0; tb < tailBeads; tb++) {
            const tFrac = tb / (tailBeads - 1); // 0 = bright head, 1 = glowing ember tail
            aOrigin[ptr * 3] = sh.x; aOrigin[ptr * 3 + 1] = sh.y; aOrigin[ptr * 3 + 2] = sh.z;
            aVel[ptr * 3] = vx; aVel[ptr * 3 + 1] = vy; aVel[ptr * 3 + 2] = vz;
            // Blend crisp pyrotechnic core color -> warm ember tip color along the comet tail
            aCol[ptr * 3]     = sh.pal.core[0] * (1 - tFrac) + sh.pal.tip[0] * tFrac;
            aCol[ptr * 3 + 1] = sh.pal.core[1] * (1 - tFrac) + sh.pal.tip[1] * tFrac;
            aCol[ptr * 3 + 2] = sh.pal.core[2] * (1 - tFrac) + sh.pal.tip[2] * tFrac;
            aMeta[ptr * 4] = sh.period;
            aMeta[ptr * 4 + 1] = sh.offset;
            aMeta[ptr * 4 + 2] = tb * 0.036; // tight 6-bead glowing comet-tail streak!
            aMeta[ptr * 4 + 3] = (isInnerRing ? 0.95 : 1.35) * (1.0 - tFrac * 0.60);
            aSeed[ptr] = rSeed;
            ptr++;
          }
        }
      }

      const fwGeo = new THREE.BufferGeometry();
      fwGeo.setAttribute('position', new THREE.BufferAttribute(aOrigin, 3));
      fwGeo.setAttribute('aVel', new THREE.BufferAttribute(aVel, 3));
      fwGeo.setAttribute('aColor', new THREE.BufferAttribute(aCol, 3));
      fwGeo.setAttribute('aMeta', new THREE.BufferAttribute(aMeta, 4));
      fwGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));

      const fwMat = new THREE.ShaderMaterial({
        uniforms: {
          uWindTime: this._windUniform,
          uPR: { value: Math.min(window.devicePixelRatio || 1, 2) },
        },
        vertexShader: `
          attribute vec3 aVel;
          attribute vec3 aColor;
          attribute vec4 aMeta;
          attribute float aSeed;
          uniform float uWindTime;
          uniform float uPR;
          varying vec3 vColor;
          varying float vAlpha;

          float fwHash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }

          void main() {
            float period = aMeta.x;
            float offset = aMeta.y;
            float lag = aMeta.z;
            float szScale = aMeta.w;

            float rawT = uWindTime + offset;
            float cycle = floor(rawT / period);
            float t = mod(rawT, period);

            // Pseudo-random per-cycle position jitter so shells burst in fresh sky spots every time!
            vec3 jitter = vec3(
              (fwHash(cycle * 3.1 + offset) - 0.5) * 6.5,
              (fwHash(cycle * 5.7 + offset) - 0.5) * 2.4,
              (fwHash(cycle * 2.3 + offset) - 0.5) * 3.5
            );
            vec3 burstPos = position + jitter;

            float launchDur = 0.92;
            vec3 worldPos = burstPos;
            float alpha = 0.0;
            float ptSz = 1.0;
            vec3 col = aColor;

            if (lag < 0.0) {
              // ROCKET ASCENT STREAK
              float rLag = -lag;
              float rt = t - rLag;
              if (rt > 0.0 && rt < launchDur) {
                float u = rt / launchDur;
                float easeY = 1.0 - pow(1.0 - u, 1.85);
                worldPos = vec3(
                  burstPos.x + sin(u * 3.14159) * 0.45,
                  mix(1.2, burstPos.y, easeY),
                  burstPos.z
                );
                alpha = (1.0 - rLag * 5.2) * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.94, u);
                ptSz = (4.8 * szScale);
              }
            } else {
              // SPHERICAL CHRYSANTHEMUM / WILLOW BURST WITH REAL DRAG + GRAVITY DROOP + STROBE CRACKLE!
              float bt = t - launchDur - lag;
              float burstLife = period - launchDur - 0.45;
              if (bt > 0.0 && bt < burstLife) {
                float u = bt / burstLife;
                // Real air resistance: fast initial burst slowing gracefully into hanging willow arcs
                float drag = 1.55;
                float disp = (1.0 - exp(-drag * bt)) / drag;
                float grav = 1.85;
                worldPos = burstPos + aVel * disp + vec3(0.0, -0.5 * grav * bt * bt, 0.0);

                // Intense white-hot core flash right at burst -> rich saturated color -> shimmering strobe burnout!
                float hotFlash = exp(-bt * 6.5);
                col = mix(aColor, vec3(1.0, 0.98, 0.92), hotFlash * 0.72);

                float fadeIn = smoothstep(0.0, 0.06, bt);
                float fadeOut = pow(max(0.0, 1.0 - u), 1.45);
                float crackle = u > 0.52 ? (0.45 + 0.55 * sin(uWindTime * 28.0 + aSeed * 19.0)) : 1.0;
                float tailFade = max(0.22, 1.0 - lag * 4.2);
                alpha = fadeIn * fadeOut * crackle * tailFade;
                ptSz = (5.4 * szScale) * (0.55 + 0.55 * fadeOut);
              }
            }

            vColor = col;
            vAlpha = alpha;
            vec4 mv = modelViewMatrix * vec4(worldPos, 1.0);
            gl_Position = projectionMatrix * mv;
            float dist = max(6.0, -mv.z);
            gl_PointSize = alpha > 0.01 ? clamp((ptSz * 46.0 * uPR) / dist, 2.2, 17.5) : 0.0;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            if (vAlpha < 0.015) discard;
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float glow = exp(-d * d * 14.0);
            float hot = smoothstep(0.24, 0.0, d);
            vec3 c = vColor * 1.95 + vec3(0.85) * hot;
            gl_FragColor = vec4(c, clamp(glow * 1.35, 0.0, 1.0) * vAlpha);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });

      const fwPoints = new THREE.Points(fwGeo, fwMat);
      fwPoints.frustumCulled = false;
      this.fireworksGroup.add(fwPoints);

      // Detonation flash sprites (1 per shell) + subtle dynamic PointLight casting festive shimmer onto snow & fence!
      const flashes = [];
      for (let si = 0; si < shells.length; si++) {
        const sh = shells[si];
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.texCache.lightGlowTex,
          color: sh.pal.light,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }));
        sp.position.set(sh.x, sh.y, sh.z);
        this.fireworksGroup.add(sp);
        flashes.push({ sp, sh });
      }
      const skyFlashLight = new THREE.PointLight(0xffcc66, 0.0, 48, 1.4);
      skyFlashLight.position.set(centerX, 12.0, baseZ);
      this.fireworksGroup.add(skyFlashLight);

      this._fireworksAnim = { flashes, skyFlashLight };
      this._updateFireworks(0);
    }

    _updateFireworks(tSec) {
      const fa = this._fireworksAnim;
      if (!fa || !this.fireworksMode) return;
      const fwHash = (n) => {
        const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return v - Math.floor(v);
      };

      let bestGlow = 0;
      let bestColor = 0xffcc66;
      let bestX = 0, bestY = 12, bestZ = -18;

      for (const fl of fa.flashes) {
        const sh = fl.sh;
        const rawT = tSec + sh.offset;
        const cycle = Math.floor(rawT / sh.period);
        const t = rawT - cycle * sh.period;
        const bt = t - 0.92;
        if (bt > -0.02 && bt < 0.65) {
          const jx = (fwHash(cycle * 3.1 + sh.offset) - 0.5) * 6.5;
          const jy = (fwHash(cycle * 5.7 + sh.offset) - 0.5) * 2.4;
          const jz = (fwHash(cycle * 2.3 + sh.offset) - 0.5) * 3.5;
          const env = bt < 0.05 ? ((bt + 0.02) / 0.07) : Math.exp(-(bt - 0.05) * 5.4);
          fl.sp.position.set(sh.x + jx, sh.y + jy, sh.z + jz);
          const sc = 4.5 + env * 8.5;
          fl.sp.scale.set(sc, sc, 1);
          fl.sp.material.opacity = Math.max(0, Math.min(0.92, env * 0.92));
          if (env > bestGlow) {
            bestGlow = env;
            bestColor = sh.pal.light;
            bestX = sh.x + jx; bestY = sh.y + jy; bestZ = sh.z + jz;
          }
        } else {
          fl.sp.material.opacity = 0;
        }
      }

      if (fa.skyFlashLight) {
        fa.skyFlashLight.intensity = bestGlow * 2.6;
        fa.skyFlashLight.color.setHex(bestColor);
        fa.skyFlashLight.position.set(bestX, bestY, bestZ);
      }
    }

    /* ==================== ST. PATRICK'S DAY IRISH EMERALD SCENE (AUTO 14.03. – 18.03.) ====================
     *  1. Sweeping 7-Band Physical Prism Double Rainbow arching across the sunny blue sky right down into the meadow!
     *  2. Overflowing Black Cast-Iron Pot of Gold (Kotlić pun zlatnika) + scattered glinting gold coins & rising magic sparkles
     *  3. Classic Emerald Green Leprechaun Top Hat with golden buckle & lucky shamrock perched beside the pot
     *  4. 480 Wind-Swaying 3D Irish Shamrocks (3-leaf & lucky 4-leaf clovers) across the emerald lawn (1 GPU draw call!)
     * ====================================================================================================== */
    _rebuildStPatricksDecor(model) {
      if (!this.stPatricksGroup) return;
      this._clearGroup(this.stPatricksGroup);
      if (!this.stPatricksMode || !model || !model.bounds) return;

      const isDay = this.sceneLighting === 'daylight';
      const b = model.bounds;
      const m = model.metrics;
      const segs = model.segments || [];
      const rnd = seededRng(1703);
      const centerX = ((b.minX + b.maxX) * 0.5) * S;
      const centerZ = ((b.minZ + b.maxZ) * 0.5) * S;
      const spanX = Math.max(4.5, b.spanX * S);
      const spanZ = Math.max(3.5, b.spanZ * S);
      const wallHalfT = ((m.wallThickness || 150) * 0.5) * S;
      const clearDist = wallHalfT + 0.22;

      const isClear = (px, pz, padExtra = 0) => {
        const lim = clearDist + padExtra;
        const limSq = lim * lim;
        for (const s of segs) {
          const ax = s.x0 * S, az = s.z0 * S, bx = s.x1 * S, bz = s.z1 * S;
          const dx = bx - ax, dz = bz - az;
          const l2 = dx * dx + dz * dz;
          const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
          const qx = ax + t * dx, qz = az + t * dz;
          if ((px - qx) * (px - qx) + (pz - qz) * (pz - qz) < limSq) return false;
        }
        return true;
      };

      // Pick a clear hero lawn spot BEHIND the fence where the Rainbow lands in the Pot of Gold!
      const potCandidates = [
        [centerX + Math.min(3.4, spanX * 0.34), b.minZ * S - 2.35],
        [centerX - Math.min(3.2, spanX * 0.32), b.minZ * S - 2.35],
        [centerX + 1.5, b.minZ * S - 2.95],
        [b.maxX * S + 1.25, b.minZ * S - 1.85],
      ];
      let potX = potCandidates[0][0], potZ = potCandidates[0][1];
      for (const [cx, cz] of potCandidates) {
        if (isClear(cx, cz, 0.65)) { potX = cx; potZ = cz; break; }
      }

      // 1. SWEEPING LUMINOUS DOUBLE RAINBOW STRICTLY BEHIND THE FENCE & DESCENDING INTO THE POT OF GOLD!
      const rbCenterX = centerX - Math.min(3.2, spanX * 0.30);
      const rbCenterZ = potZ - 2.4; // strictly behind potZ so BOTH legs stay cleanly behind the fence!
      const rbPlaneYaw = Math.atan2(potZ - rbCenterZ, potX - rbCenterX); // exact azimuth so right foot hits (potX, potZ)!
      const rbDist = Math.hypot(potX - rbCenterX, potZ - rbCenterZ);
      const rbWidth = Math.max(1.35, Math.min(2.15, rbDist * 0.22));
      const rInner = Math.max(2.0, rbDist - rbWidth * 0.55);
      const rOuter = rbDist + rbWidth * 1.18;

      const rbGeo = new THREE.RingGeometry(rInner, rOuter, 96, 1, 0, Math.PI);
      const rbMat = new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: isDay ? 0.58 : 0.44 },
        },
        vertexShader: `
          varying vec2 vLoc;
          void main() {
            vLoc = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec2 vLoc;
          vec3 spectralColor(float t) {
            // Vivid physical 7-band rainbow prism: Violet (0) -> Indigo -> Blue -> Emerald Green -> Yellow -> Orange -> Red (1)
            vec3 c0 = vec3(0.46, 0.14, 0.88); // Violet
            vec3 c1 = vec3(0.14, 0.42, 0.96); // Indigo / Blue
            vec3 c2 = vec3(0.08, 0.78, 0.74); // Cyan
            vec3 c3 = vec3(0.18, 0.82, 0.22); // Emerald Green
            vec3 c4 = vec3(0.99, 0.90, 0.12); // Golden Yellow
            vec3 c5 = vec3(0.99, 0.46, 0.08); // Vivid Orange
            vec3 c6 = vec3(0.94, 0.12, 0.16); // Deep Red
            float s = clamp(t, 0.0, 1.0) * 6.0;
            if (s < 1.0) return mix(c0, c1, s);
            if (s < 2.0) return mix(c1, c2, s - 1.0);
            if (s < 3.0) return mix(c2, c3, s - 2.0);
            if (s < 4.0) return mix(c3, c4, s - 3.0);
            if (s < 5.0) return mix(c4, c5, s - 4.0);
            return mix(c5, c6, s - 5.0);
          }
          void main() {
            float r = length(vLoc);
            float rMin = ${rInner.toFixed(2)};
            float rMax = ${rOuter.toFixed(2)};
            float u = (r - rMin) / (rMax - rMin); // 0..1 radial across primary + secondary rainbow!

            // Primary vivid 7-band rainbow in u = 0.06..0.52 (NormalBlending keeps red/orange/yellow/violet rich on blue sky!)
            float pT = (u - 0.06) / 0.46;
            float pEnv = pow(sin(clamp(pT, 0.0, 1.0) * 3.14159), 0.72);
            float pMask = smoothstep(0.04, 0.12, u) * smoothstep(0.54, 0.46, u);
            float pAlpha = pEnv * pMask;
            vec3 pCol = spectralColor(pT);

            // Delicate realistic secondary outer rainbow (reversed colors, Alexander's dark band gap!) in u = 0.68..0.95
            float sT = 1.0 - (u - 0.68) / 0.27;
            float sEnv = pow(sin(clamp(sT, 0.0, 1.0) * 3.14159), 0.85);
            float sMask = smoothstep(0.66, 0.73, u) * smoothstep(0.97, 0.90, u);
            float sAlpha = sEnv * sMask * 0.34;
            vec3 sCol = spectralColor(sT);

            float totalA = pAlpha + sAlpha;
            vec3 col = (pCol * pAlpha + sCol * sAlpha) / max(0.0001, totalA);

            // Soft atmospheric melt near the meadow & right into the gleaming Pot of Gold!
            float gFade = smoothstep(0.02, 1.35, vLoc.y);
            float outA = clamp(totalA * uOpacity * gFade, 0.0, 0.78);
            if (outA < 0.01) discard;
            gl_FragColor = vec4(col, outA);
          }
        `,
        transparent: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const rbMesh = new THREE.Mesh(rbGeo, rbMat);
      rbMesh.position.set(rbCenterX, 0.02, rbCenterZ);
      rbMesh.rotation.y = -rbPlaneYaw;
      this.stPatricksGroup.add(rbMesh);

      // 2. BLACK CAST-IRON POT OF GOLD (KOTLIĆ PUN ZLATNIKA) AT THE FOOT OF THE RAINBOW!
      const potGroup = new THREE.Group();
      potGroup.position.set(potX, 0, potZ);
      this.stPatricksGroup.add(potGroup);

      const ironMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.62, metalness: 0.78 });
      const goldCoinMat = new THREE.MeshStandardMaterial({
        color: 0xffd24c,
        emissive: 0x422a04,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.92,
        envMapIntensity: 1.5,
      });

      // Sculpted cast-iron cauldron profile (LatheGeometry)
      const potPts = [
        new THREE.Vector2(0.001, 0.03),
        new THREE.Vector2(0.16,  0.04),
        new THREE.Vector2(0.25,  0.14),
        new THREE.Vector2(0.27,  0.26),
        new THREE.Vector2(0.22,  0.37),
        new THREE.Vector2(0.205, 0.41),
        new THREE.Vector2(0.245, 0.45), // flared lip
        new THREE.Vector2(0.225, 0.46),
        new THREE.Vector2(0.185, 0.40),
      ];
      const cauldron = new THREE.Mesh(new THREE.LatheGeometry(potPts, 24), ironMat);
      cauldron.castShadow = true;
      cauldron.receiveShadow = true;
      potGroup.add(cauldron);

      // 3 stubby iron cauldron feet + 2 curved iron side ring handles
      for (let f = 0; f < 3; f++) {
        const fa = (f / 3) * Math.PI * 2;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.06, 8), ironMat);
        foot.position.set(Math.cos(fa) * 0.14, 0.03, Math.sin(fa) * 0.14);
        potGroup.add(foot);
      }
      for (const sgn of [-1, 1]) {
        const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 16), ironMat);
        hnd.position.set(sgn * 0.255, 0.30, 0);
        hnd.rotation.y = Math.PI / 2;
        potGroup.add(hnd);
      }

      // Gleaming gold mound inside the cauldron + 75 individual metallic 3D gold coins piled on top & spilled in the grass!
      const goldMound = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 12), goldCoinMat);
      goldMound.scale.set(1.0, 0.62, 1.0);
      goldMound.position.y = 0.41;
      potGroup.add(goldMound);

      const coinGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.007, 14);
      const coinMatrices = [];
      const dummy = new THREE.Object3D();
      // 52 coins heaped generously over the rim
      for (let c = 0; c < 52; c++) {
        const rad = Math.pow(rnd(), 0.6) * 0.19;
        const ang = rnd() * Math.PI * 2;
        const domeY = 0.44 + Math.sqrt(Math.max(0, 1 - (rad / 0.20) * (rad / 0.20))) * 0.095;
        dummy.position.set(potX + Math.cos(ang) * rad, domeY, potZ + Math.sin(ang) * rad);
        dummy.rotation.set((rnd() - 0.5) * 0.85, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.85);
        dummy.scale.setScalar(0.85 + rnd() * 0.35);
        dummy.updateMatrix();
        coinMatrices.push(dummy.matrix.clone());
      }
      // 26 spilled lucky gold coins gleaming in the clover right around the pot!
      for (let c = 0; c < 26; c++) {
        const rad = 0.28 + rnd() * 0.52;
        const ang = rnd() * Math.PI * 2;
        dummy.position.set(potX + Math.cos(ang) * rad, 0.022 + rnd() * 0.015, potZ + Math.sin(ang) * rad);
        dummy.rotation.set((rnd() - 0.5) * 0.35, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35);
        dummy.scale.setScalar(0.95 + rnd() * 0.30);
        dummy.updateMatrix();
        coinMatrices.push(dummy.matrix.clone());
      }
      const coinMesh = new THREE.InstancedMesh(coinGeo, goldCoinMat, coinMatrices.length);
      coinMesh.castShadow = true;
      for (let i = 0; i < coinMatrices.length; i++) coinMesh.setMatrixAt(i, coinMatrices[i]);
      coinMesh.instanceMatrix.needsUpdate = true;
      this.stPatricksGroup.add(coinMesh);

      // Warm golden shimmer PointLight + rising golden magic sparkles drifting out of the Pot of Gold!
      const potGlow = new THREE.PointLight(0xffcf48, isDay ? 1.1 : 2.2, 5.5, 1.8);
      potGlow.position.set(0, 0.65, 0);
      potGroup.add(potGlow);

      const nSpk = 45;
      const spkPos = new Float32Array(nSpk * 3);
      const spkMeta = new Float32Array(nSpk * 3); // x: speed, y: phase, z: size
      for (let i = 0; i < nSpk; i++) {
        const a = rnd() * Math.PI * 2, r = rnd() * 0.34;
        spkPos[i * 3]     = potX + Math.cos(a) * r;
        spkPos[i * 3 + 1] = rnd() * 2.2;
        spkPos[i * 3 + 2] = potZ + Math.sin(a) * r;
        spkMeta[i * 3]     = 0.35 + rnd() * 0.45;
        spkMeta[i * 3 + 1] = rnd() * Math.PI * 2;
        spkMeta[i * 3 + 2] = 14.0 + rnd() * 16.0;
      }
      const spkGeo = new THREE.BufferGeometry();
      spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
      spkGeo.setAttribute('aSpk', new THREE.BufferAttribute(spkMeta, 3));
      const spkMat = new THREE.ShaderMaterial({
        uniforms: { uWindTime: this._windUniform, uMap: { value: this.texCache.lightGlowTex } },
        vertexShader: `
          attribute vec3 aSpk;
          uniform float uWindTime;
          varying float vAlpha;
          void main() {
            float h = mod(position.y + uWindTime * aSpk.x, 2.3);
            vec3 p = vec3(
              position.x + sin(uWindTime * 1.8 + aSpk.y) * 0.14,
              0.42 + h,
              position.z + cos(uWindTime * 1.5 + aSpk.y) * 0.14
            );
            vAlpha = smoothstep(0.0, 0.35, h) * smoothstep(2.3, 0.9, h) * (0.65 + 0.35 * sin(uWindTime * 7.0 + aSpk.y));
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(aSpk.z / max(1.2, -mv.z), 2.0, 11.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          varying float vAlpha;
          void main() {
            vec4 t = texture2D(uMap, gl_PointCoord);
            float a = t.a * vAlpha;
            if (a < 0.02) discard;
            gl_FragColor = vec4(1.0, 0.90, 0.42, a);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const spkPts = new THREE.Points(spkGeo, spkMat);
      spkPts.frustumCulled = false;
      this.stPatricksGroup.add(spkPts);

      // 3. CLASSIC EMERALD VELVET LEPRECHAUN TOP HAT WITH GOLDEN BUCKLE BESIDE THE POT OF GOLD (BEHIND FENCE)!
      const hatGrp = new THREE.Group();
      hatGrp.position.set(potX - 0.62, 0.015, potZ + 0.22);
      hatGrp.rotation.set(0.04, 0.18, -0.06);
      const hatGreenMat = new THREE.MeshStandardMaterial({ color: 0x0b5e27, roughness: 0.88, metalness: 0.02 });
      const hatBandMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.52, metalness: 0.12 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.026, 24), hatGreenMat);
      brim.position.y = 0.016;
      brim.castShadow = true;
      hatGrp.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.148, 0.34, 24), hatGreenMat);
      crown.position.y = 0.19;
      crown.castShadow = true;
      hatGrp.add(crown);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.154, 0.074, 24), hatBandMat);
      band.position.y = 0.068;
      hatGrp.add(band);
      // Shiny golden buckle facing cleanly toward the viewer!
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.086, 0.028), goldCoinMat);
      buckle.position.set(0, 0.070, 0.158);
      hatGrp.add(buckle);
      const buckleHole = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.046, 0.034), hatBandMat);
      buckleHole.position.set(0, 0.070, 0.158);
      hatGrp.add(buckleHole);
      this.stPatricksGroup.add(hatGrp);

      // 3B. FROTHY 3D GLASS BEER MUGS / STEINS (KRIGLE PIVE) DECORATING THE LAWN IN FRONT OF THE FENCE!
      const glassBodyMat = new THREE.MeshStandardMaterial({
        color: 0xeaf6ff,
        roughness: 0.08,
        metalness: 0.14,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      const glassHandleMat = new THREE.MeshStandardMaterial({
        color: 0xdff2ff,
        roughness: 0.10,
        metalness: 0.16,
        transparent: true,
        opacity: 0.56,
      });
      const lagerMat = new THREE.MeshStandardMaterial({
        color: 0xe69514,
        emissive: 0x5c2d00,
        emissiveIntensity: 0.32,
        roughness: 0.16,
        metalness: 0.08,
      });
      const stoutMat = new THREE.MeshStandardMaterial({
        color: 0x1e0d06,
        emissive: 0x1c0802,
        emissiveIntensity: 0.22,
        roughness: 0.15,
        metalness: 0.06,
      });
      const foamMat = new THREE.MeshStandardMaterial({
        color: 0xfffaf0,
        roughness: 0.86,
        metalness: 0.0,
      });

      const mugBaseGeo   = new THREE.CylinderGeometry(0.072, 0.077, 0.036, 12);
      const mugWallGeo   = new THREE.CylinderGeometry(0.077, 0.072, 0.215, 12);
      const mugRimGeo    = new THREE.TorusGeometry(0.076, 0.0055, 8, 18);
      const mugHandleGeo = new THREE.TorusGeometry(0.056, 0.0125, 8, 14, Math.PI);
      const mugJoinGeo   = new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8);
      const mugBeerGeo   = new THREE.CylinderGeometry(0.067, 0.064, 0.168, 16);
      const mugFoamBand  = new THREE.CylinderGeometry(0.076, 0.069, 0.048, 16);
      const mugFoamTop   = new THREE.SphereGeometry(0.075, 14, 10);
      const mugPuffGeo   = new THREE.SphereGeometry(0.029, 10, 8);
      const mugDripGeo   = new THREE.SphereGeometry(0.014, 8, 6);

      const createBeerMug = (isStout) => {
        const g = new THREE.Group();
        // Thick clear glass base
        const base = new THREE.Mesh(mugBaseGeo, glassHandleMat);
        base.position.y = 0.018;
        base.castShadow = true;
        g.add(base);
        // Golden amber lager or dark Irish stout inside
        const beer = new THREE.Mesh(mugBeerGeo, isStout ? stoutMat : lagerMat);
        beer.position.y = 0.118;
        beer.castShadow = true;
        g.add(beer);
        // Faceted transparent glass wall + crisp top rim
        const wall = new THREE.Mesh(mugWallGeo, glassBodyMat);
        wall.position.y = 0.142;
        g.add(wall);
        const rim = new THREE.Mesh(mugRimGeo, glassHandleMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.248;
        g.add(rim);
        // Classic thick curved glass beer-mug handle on +X side!
        const handle = new THREE.Mesh(mugHandleGeo, glassHandleMat);
        handle.rotation.z = -Math.PI / 2;
        handle.position.set(0.076, 0.138, 0);
        handle.castShadow = true;
        g.add(handle);
        for (const jy of [0.192, 0.084]) {
          const jn = new THREE.Mesh(mugJoinGeo, glassHandleMat);
          jn.rotation.z = Math.PI / 2;
          jn.position.set(0.076, jy, 0);
          g.add(jn);
        }
        // Thick frothy overflowing creamy white beer foam head + puffs + side drips!
        const fBand = new THREE.Mesh(mugFoamBand, foamMat);
        fBand.position.y = 0.224;
        g.add(fBand);
        const fCap = new THREE.Mesh(mugFoamTop, foamMat);
        fCap.scale.set(1.02, 0.56, 1.02);
        fCap.position.y = 0.246;
        fCap.castShadow = true;
        g.add(fCap);
        for (let p = 0; p < 6; p++) {
          const pa = (p / 6) * Math.PI * 2 + 0.25;
          const pf = new THREE.Mesh(mugPuffGeo, foamMat);
          pf.position.set(Math.cos(pa) * 0.056, 0.250 + (p % 2) * 0.014, Math.sin(pa) * 0.056);
          pf.scale.setScalar(0.82 + (p % 3) * 0.16);
          g.add(pf);
        }
        // 2 playful creamy foam drips running slightly down the side of the glass!
        for (const da of [0.85, 2.35]) {
          const dr = new THREE.Mesh(mugDripGeo, foamMat);
          dr.position.set(Math.cos(da) * 0.077, 0.205, Math.sin(da) * 0.077);
          dr.scale.set(0.85, 2.2, 0.85);
          g.add(dr);
        }
        return g;
      };

      // Place festive clusters of frothy beer mugs across the green foreground lawn (in front of the fence)!
      const mugSpots = [
        // Cozy hero trio right in foreground center-right
        [centerX + 1.35, b.maxZ * S + 1.25, 0.40, 1.15, false],
        [centerX + 1.62, b.maxZ * S + 1.16, 2.45, 1.08, false],
        [centerX + 1.48, b.maxZ * S + 1.48, 1.30, 1.04, true],
        // Cozy pair foreground left-center
        [centerX - 2.15, b.maxZ * S + 1.35, 0.75, 1.12, false],
        [centerX - 1.88, b.maxZ * S + 1.52, -0.85, 1.06, true],
        // Foreground right near zidić
        [centerX + 3.85, b.maxZ * S + 1.05, 0.20, 1.10, false],
        [centerX + 4.14, b.maxZ * S + 1.24, 2.10, 1.00, false],
        // Foreground left near zidić
        [centerX - 4.45, b.maxZ * S + 1.18, 0.95, 1.08, false],
        [centerX - 4.20, b.maxZ * S + 0.98, 2.80, 1.02, false],
        // Mid-foreground scattered singles & pairs across the lawn
        [centerX - 0.35, b.maxZ * S + 1.95, 0.55, 1.10, false],
        [centerX - 0.08, b.maxZ * S + 2.12, 2.65, 1.05, false],
        [centerX + 2.75, b.maxZ * S + 2.35, 1.15, 1.06, true],
        [centerX - 3.35, b.maxZ * S + 2.45, 0.35, 1.08, false],
        [centerX + 0.55, b.maxZ * S + 3.10, 1.80, 1.12, false],
        [centerX + 0.84, b.maxZ * S + 3.22, -0.45, 1.02, false],
        [centerX - 1.45, b.maxZ * S + 3.25, 0.90, 1.05, true],
        [centerX + 4.95, b.maxZ * S + 2.25, 1.50, 1.06, false],
        [centerX - 5.25, b.maxZ * S + 2.10, 0.60, 1.05, false],
        [centerX + 2.20, b.maxZ * S + 0.78, 0.15, 0.98, false],
        [centerX - 0.95, b.maxZ * S + 0.82, 2.10, 1.02, false],
      ];
      for (const [mx, mz, yaw, sc, isStout] of mugSpots) {
        if (!isClear(mx, mz, 0.16)) continue;
        const mug = createBeerMug(isStout);
        mug.position.set(mx, 0.005, mz);
        mug.rotation.y = yaw;
        mug.scale.setScalar(sc);
        this.stPatricksGroup.add(mug);
      }

      // 4. 560 WIND-SWAYING 3D IRISH SHAMROCKS (3-LEAF CLOVERS) RISING ABOVE THE GRASS ACROSS THE MEADOW (1 DRAW CALL!)
      const makeShamrockGeo = () => {
        const positions = [], normals = [], colors = [], indices = [];
        let vc = 0;
        const stemH = 0.112;
        // Slender emerald stem rising just above the grass tips!
        for (let r = 0; r <= 2; r++) {
          const v = r / 2, y = stemH * v, rad = 0.0028 * (1 - v * 0.25);
          for (let k = 0; k < 3; k++) {
            const a = (k / 3) * Math.PI * 2;
            positions.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
            normals.push(0, 1, 0);
            colors.push(0.10, 0.52, 0.18);
          }
        }
        for (let r = 0; r < 2; r++) {
          const b0 = r * 3, b1 = (r + 1) * 3;
          for (let k = 0; k < 3; k++) {
            const kn = (k + 1) % 3;
            indices.push(b0 + k, b0 + kn, b1 + kn, b0 + k, b1 + kn, b1 + k);
          }
        }
        vc += 9;

        // 3 lush heart-shaped emerald clover leaflets radiating cleanly at 120°!
        for (let lf = 0; lf < 3; lf++) {
          const ang = (lf / 3) * Math.PI * 2;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const tx = -sa, tz = ca;
          const len = 0.036, w = 0.023;
          const base = vc;
          // Center stem join
          positions.push(0, stemH, 0);
          normals.push(0, 1, 0);
          colors.push(0.08, 0.54, 0.18);
          // Left lobe, heart notch, right lobe
          const pts = [
            [ca * len * 0.55 - tx * w,         stemH + 0.006, sa * len * 0.55 - tz * w,         0.10, 0.72, 0.24],
            [ca * len * 1.05 - tx * w * 0.52,  stemH + 0.003, sa * len * 1.05 - tz * w * 0.52,  0.14, 0.84, 0.28],
            [ca * len * 0.80,                  stemH + 0.005, sa * len * 0.80,                  0.12, 0.78, 0.26],
            [ca * len * 1.05 + tx * w * 0.52,  stemH + 0.003, sa * len * 1.05 + tz * w * 0.52,  0.14, 0.84, 0.28],
            [ca * len * 0.55 + tx * w,         stemH + 0.006, sa * len * 0.55 + tz * w,         0.10, 0.72, 0.24],
          ];
          for (const [px, py, pz, cr, cg, cb] of pts) {
            positions.push(px, py, pz);
            normals.push(ca * 0.15, 0.98, sa * 0.15);
            colors.push(cr, cg, cb);
          }
          indices.push(
            base, base + 1, base + 2,
            base, base + 2, base + 3,
            base, base + 3, base + 4,
            base, base + 4, base + 5
          );
          vc += 6;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.setIndex(indices);
        return geo;
      };

      const shMatrices = [];
      const shColors = [];
      const shCol = new THREE.Color();
      const pushShamrock = (sx, sz, scMul = 1.0) => {
        const sc = (0.90 + rnd() * 0.65) * scMul;
        dummy.position.set(sx, 0, sz);
        dummy.rotation.set((rnd() - 0.5) * 0.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2);
        dummy.scale.set(sc, 0.88 + rnd() * 0.42, sc);
        dummy.updateMatrix();
        shMatrices.push(dummy.matrix.clone());
        shCol.setHSL(0.365 + (rnd() - 0.5) * 0.035, 0.78, isDay ? (0.36 + rnd() * 0.14) : (0.24 + rnd() * 0.10));
        shColors.push(shCol.clone());
      };
      // Extra rich shamrock clumps right around the Pot of Gold & Leprechaun Hat!
      for (let h = 0; h < 42; h++) {
        const a = rnd() * Math.PI * 2;
        const r = 0.42 + rnd() * 1.45;
        const sx = potX + Math.cos(a) * r;
        const sz = potZ + Math.sin(a) * r;
        if (isClear(sx, sz, -0.05)) pushShamrock(sx, sz, 1.15);
      }
      const maxX = Math.min(10.5, spanX * 0.5 + 4.2);
      const maxZ = Math.min(8.5, spanZ * 0.5 + 4.2);
      for (let cl = 0; cl < 96; cl++) {
        const cx = centerX + (rnd() * 2 - 1) * maxX;
        const cz = centerZ + (rnd() * 2 - 1) * maxZ;
        if (!isClear(cx, cz, 0.0)) continue;
        const cnt = 3 + Math.floor(rnd() * 5);
        for (let k = 0; k < cnt; k++) {
          const sx = cx + (rnd() - 0.5) * 0.65;
          const sz = cz + (rnd() - 0.5) * 0.65;
          if (!isClear(sx, sz, -0.05)) continue;
          pushShamrock(sx, sz, 1.0);
        }
      }

      if (shMatrices.length > 0) {
        const shGeo = makeShamrockGeo();
        const shMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.72,
          metalness: 0.0,
          side: THREE.DoubleSide,
        });
        const windUniform = this._windUniform;
        shMat.onBeforeCompile = (shader) => {
          shader.uniforms.uWindTime = windUniform;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              float sH = clamp(position.y / 0.09, 0.0, 1.0);
              float sBend = sH * sH;
              #ifdef USE_INSTANCING
                vec3 sRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
              #else
                vec3 sRoot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
              #endif
              float sWave = sin(uWindTime * 0.88 - sRoot.x * 0.36 - sRoot.z * 0.22);
              float sLean = (0.018 + 0.025 * sWave) * sBend;
              vec2 sWind = vec2(sLean, sLean * 0.40);
              #ifdef USE_INSTANCING
                vec2 sIx = instanceMatrix[0].xz;
                vec2 sIz = instanceMatrix[2].xz;
                transformed.x += dot(sWind, sIx) / max(dot(sIx, sIx), 0.0001);
                transformed.z += dot(sWind, sIz) / max(dot(sIz, sIz), 0.0001);
              #else
                transformed.x += sWind.x;
                transformed.z += sWind.y;
              #endif`
            );
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <normal_fragment_begin>',
            '#include <normal_fragment_begin>\nnormal = normalize( vNormal );\ngeometryNormal = normal;'
          );
        };
        shMat.customProgramCacheKey = () => 'dalmafence_wind_shamrock_v1';

        const shMesh = new THREE.InstancedMesh(shGeo, shMat, shMatrices.length);
        shMesh.receiveShadow = true;
        for (let i = 0; i < shMatrices.length; i++) {
          shMesh.setMatrixAt(i, shMatrices[i]);
          shMesh.setColorAt(i, shColors[i]);
        }
        shMesh.instanceMatrix.needsUpdate = true;
        if (shMesh.instanceColor) shMesh.instanceColor.needsUpdate = true;
        shMesh.frustumCulled = false;
        this.stPatricksGroup.add(shMesh);
      }
    }

    /**
     * Build a folded sheet-metal laser-cut cassette prototype for a segment
     * with TRUE smooth 90° bend radii (R_in = t, R_out = R_in + t),
     * exact SolidWorks bending order (Left/Right 40 mm first, Top 40+20 LED
     * & Bottom 40 tucked inside with visible ripGap Tear seam), and Ø9 mm holes!
     */
    _buildPanelPrototype(seg, m, steelMat, edgeMat) {
      const W = seg.panelWidth * S;
      const H = seg.panelHeight * S;
      const D = m.flangeDepth * S;
      const t = m.thickness * S;
      const rIn = Math.max(0.0005, (m.bendRadius || m.thickness) * S);
      const rOut = Math.min(D * 0.35, rIn + t);
      const lip = m.enableReturnLip ? m.returnLip * S : 0;
      const ripGap = Math.max(0.0002, (m.cornerRipGap != null ? m.cornerRipGap : 0.5) * S);
      const inset = t + ripGap; // 2.5 mm inset -> exact 0.500 mm SolidWorks template_dxf.DXF Tear gap!
      const dFlare = Math.max(0.0002, t - ripGap / Math.SQRT2); // 1.6464 mm exact SW Tear flare!
      const slopeRad = (seg.slopeDeg || 0) * DEG2RAD;
      const tanS = Math.tan(slopeRad);
      const halfRise = (W / 2) * tanS;
      const isHorizontal = Math.abs(slopeRad) < 0.001;
      const arcSegs = 8;

      const proto = new THREE.Group();

      const addSheetMesh = (geo) => {
        const mesh = new THREE.Mesh(geo, steelMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        proto.add(mesh);
        return mesh;
      };

      // 1. FRONT LASER-CUT SHEET (trimmed to bend tangents R_out on horizontal panels so bends join seamlessly!)
      const fxPad = isHorizontal ? rOut : 0;
      const fyPad = isHorizontal ? rOut : 0;
      const shape = new THREE.Shape();
      shape.moveTo(-W / 2 + fxPad, -H / 2 + fyPad - halfRise);
      shape.lineTo(W / 2 - fxPad, -H / 2 + fyPad + halfRise);
      shape.lineTo(W / 2 - fxPad, H / 2 - fyPad + halfRise);
      shape.lineTo(-W / 2 + fxPad, H / 2 - fyPad - halfRise);
      shape.closePath();

      const localCurveLoops = (seg.panelPart && seg.panelPart.panelCurveLoopsLocal) || [];
      const localLoops = (seg.panelPart && seg.panelPart.panelLoopsLocal) || [];
      const effW = seg.panelPart ? seg.panelPart.effW * S : W;
      const xScale = effW > 1e-4 ? (W / effW) : 1;
      const mapPt = (xMm, yMm) => {
        const px = (xMm * S) * xScale - W / 2;
        const py = yMm * S - H / 2 + px * tanS;
        return [px, py];
      };

      if (localCurveLoops.length) {
        for (const clp of localCurveLoops) {
          if (!clp || !clp.length) continue;
          const hole = new THREE.Path();
          for (let i = 0; i < clp.length; i++) {
            const s = clp[i];
            if (i === 0) {
              const p0 = mapPt(s[1], s[2]);
              hole.moveTo(p0[0], p0[1]);
            }
            if (s[0] === 'C') {
              const c1 = mapPt(s[3], s[4]), c2 = mapPt(s[5], s[6]), p3 = mapPt(s[7], s[8]);
              hole.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p3[0], p3[1]);
            } else {
              const p1 = mapPt(s[3], s[4]);
              hole.lineTo(p1[0], p1[1]);
            }
          }
          hole.closePath();
          shape.holes.push(hole);
        }
      } else {
        for (const lp of localLoops) {
          if (!lp || lp.length < 3) continue;
          const hole = new THREE.Path();
          for (let i = 0; i < lp.length; i++) {
            const p = mapPt(lp[i][0], lp[i][1]);
            if (i === 0) hole.moveTo(p[0], p[1]);
            else hole.lineTo(p[0], p[1]);
          }
          hole.closePath();
          shape.holes.push(hole);
        }
      }

      const faceGeo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: localCurveLoops.length ? 12 : 5 });
      faceGeo.translate(0, 0, D / 2 - t);
      addSheetMesh(faceGeo);

      if (isHorizontal) {
        // 2. LEFT & RIGHT 40 MM FLANGES (EXACT SolidWorks SharpBend2 + Convert-Solid1 joint!):
        //    - Flat side wall (x = 0..t, z = -D/2 .. D/2 - rOut) runs FULL outer height H!
        //    - Vertical R_in/R_out bend arc runs between y = -H/2 + rOut .. +H/2 - rOut so it
        //      stops cleanly under the Top/Bottom R_out=4 bends (exact SW corner notch!).
        const bendSpanY = Math.max(0.01, H - 2 * rOut);
        const buildSideFlange = (isRight) => {
          const uOuter = isRight ? W / 2 : -W / 2;
          const uInner = isRight ? (W / 2 - t) : (-W / 2 + t);
          const uc = isRight ? (W / 2 - rOut) : (-W / 2 + rOut);
          const vc = -D / 2 + rOut;

          // 2a. Flat vertical side wall (FULL height H, stops at front bend tangent z = D/2 - rOut!)
          const wallShape = new THREE.Shape();
          if (!isRight) {
            wallShape.moveTo(uOuter, D / 2);
            wallShape.lineTo(uInner, D / 2);
            wallShape.lineTo(uInner, vc);
            wallShape.lineTo(uOuter, vc);
            wallShape.closePath();
          } else {
            wallShape.moveTo(uInner, D / 2);
            wallShape.lineTo(uOuter, D / 2);
            wallShape.lineTo(uOuter, vc);
            wallShape.lineTo(uInner, vc);
            wallShape.closePath();
          }
          const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: H, bevelEnabled: false, curveSegments: 2 });
          wallGeo.rotateX(-Math.PI / 2);
          wallGeo.translate(0, -H / 2, 0);
          addSheetMesh(wallGeo);

          // 2b. Vertical 90° bend arc WITH TRUE 3D HELICAL TEAR CURVE (SharpBend2):
          //     Starts at y = ±(H/2 - t) at the side wall (u=0, z=D/2-rOut) and sweeps smoothly
          //     to y = ±(H/2 - rOut) at the front face (u=1, z=D/2), leaving only the 2×2 mm square
          //     above it and closing the corner hole to the exact tiny SolidWorks Tear sliver!
          const N = 12;
          const pos = [];
          const pushQuad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
          const xSign = isRight ? 1 : -1;
          const xCtr = xSign * (W / 2 - rOut);
          const zCtr = D / 2 - rOut;

          const sRings = [];
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const th = u * (Math.PI / 2);
            const cs = Math.cos(th), sn = Math.sin(th);
            const xO = xCtr + xSign * rOut * cs;
            const zO = zCtr + rOut * sn;
            const xI = xCtr + xSign * rIn * cs;
            const zI = zCtr + rIn * sn;
            const yT = (H / 2 - rOut) + cs * dFlare;
            const yB = -(H / 2 - rOut) - cs * dFlare;
            sRings.push({
              to: [xO, yT, zO], bo: [xO, yB, zO],
              ti: [xI, yT, zI], bi: [xI, yB, zI],
            });
          }

          for (let i = 0; i < N; i++) {
            const r0 = sRings[i], r1 = sRings[i + 1];
            if (!isRight) {
              pushQuad(r0.to, r0.bo, r1.bo, r1.to); // outer R_out vertical cylinder
              pushQuad(r0.ti, r1.ti, r1.bi, r0.bi); // inner R_in vertical cylinder
              pushQuad(r0.to, r1.to, r1.ti, r0.ti); // top 3D helical Tear cut face
              pushQuad(r0.bo, r0.bi, r1.bi, r1.bo); // bottom 3D helical Tear cut face
            } else {
              pushQuad(r0.to, r1.to, r1.bo, r0.bo);
              pushQuad(r0.ti, r0.bi, r1.bi, r1.ti);
              pushQuad(r0.to, r0.ti, r1.ti, r1.to);
              pushQuad(r0.bo, r1.bo, r1.bi, r0.bi);
            }
          }
          // End seals at u=0 (meeting side wall) and u=1 (meeting front face)
          const rs0 = sRings[0], rsN = sRings[N];
          if (!isRight) {
            pushQuad(rs0.to, rs0.ti, rs0.bi, rs0.bo);
            pushQuad(rsN.to, rsN.bo, rsN.bi, rsN.ti);
          } else {
            pushQuad(rs0.to, rs0.bo, rs0.bi, rs0.ti);
            pushQuad(rsN.to, rsN.ti, rsN.bi, rsN.bo);
          }

          const arcGeo = new THREE.BufferGeometry();
          arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          arcGeo.computeVertexNormals();
          addSheetMesh(arcGeo);
        };
        buildSideFlange(false);
        buildSideFlange(true);

        // 3. SWEPT 3D HELICAL-PARABOLA TEAR BEND BUILDER (Top & Bottom front R_in/R_out bends):
        //    As bend angle phi sweeps 0 -> PI/2 from the flat roof/bottom (z = D/2 - rOut) to the front face (z = D/2),
        //    the left/right cut edge sweeps smoothly from x = ±(W/2 - inset) to x = ±(W/2 - rOut), forming the exact
        //    3D parabolic/helical SolidWorks Tear curve landing tangentially on the SharpBend1 corner vertex!
        const buildSweptTearBendGeo = (isTop) => {
          const N = 12;
          const pos = [];
          const pushQuad = (a, b, c, d) => {
            pos.push(...a, ...b, ...c, ...a, ...c, ...d);
          };
          const ySign = isTop ? 1 : -1;
          const yCtr = ySign * (H / 2 - rOut);
          const zCtr = D / 2 - rOut;

          const rings = [];
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const phi = u * (Math.PI / 2);
            const cs = Math.cos(phi), sn = Math.sin(phi);
            const xL = -W / 2 + rOut - cs * dFlare;
            const xR =  W / 2 - rOut + cs * dFlare;
            const yO = yCtr + ySign * rOut * cs;
            const zO = zCtr + rOut * sn;
            const yI = yCtr + ySign * rIn * cs;
            const zI = zCtr + rIn * sn;
            rings.push({
              lo: [xL, yO, zO], ro: [xR, yO, zO],
              li: [xL, yI, zI], ri: [xR, yI, zI],
            });
          }

          for (let i = 0; i < N; i++) {
            const r0 = rings[i], r1 = rings[i + 1];
            if (isTop) {
              pushQuad(r0.lo, r1.lo, r1.ro, r0.ro); // outer R_out cylinder
              pushQuad(r0.li, r0.ri, r1.ri, r1.li); // inner R_in cylinder
              pushQuad(r0.lo, r0.li, r1.li, r1.lo); // left 3D helical Tear cut face
              pushQuad(r0.ro, r1.ro, r1.ri, r0.ri); // right 3D helical Tear cut face
            } else {
              pushQuad(r0.lo, r0.ro, r1.ro, r1.lo);
              pushQuad(r0.li, r1.li, r1.ri, r0.ri);
              pushQuad(r0.lo, r1.lo, r1.li, r0.li);
              pushQuad(r0.ro, r0.ri, r1.ri, r1.ro);
            }
          }
          // End seals at u = 0 (meeting roof/bottom) and u = 1 (meeting front face)
          const rStart = rings[0], rEnd = rings[N];
          if (isTop) {
            pushQuad(rStart.lo, rStart.ro, rStart.ri, rStart.li);
            pushQuad(rEnd.lo, rEnd.li, rEnd.ri, rEnd.ro);
          } else {
            pushQuad(rStart.lo, rStart.li, rStart.ri, rStart.ro);
            pushQuad(rEnd.lo, rEnd.ro, rEnd.ri, rEnd.li);
          }

          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          geo.computeVertexNormals();
          return geo;
        };

        addSheetMesh(buildSweptTearBendGeo(true));
        addSheetMesh(buildSweptTearBendGeo(false));

        // 4. TOP 40 MM ROOF + BACK R_in/R_out BEND + 20 MM LED LIP (x ∈ [-W/2 + inset .. +W/2 - inset]):
        //    Joins the swept front Tear bend cleanly at z = D/2 - rOut with exact 0.5 mm Tear seam!
        const innerSpanX = Math.max(0.01, W - 2 * inset);
        const ucFront = -D / 2 + rOut;
        const vcTop = H / 2 - rOut;

        const topRoofShape = new THREE.Shape();
        if (lip > rOut + 0.001) {
          const ucBack = D / 2 - rOut;
          topRoofShape.moveTo(ucFront, H / 2 - t);
          topRoofShape.lineTo(ucBack, H / 2 - t);
          topRoofShape.absarc(ucBack, vcTop, rIn, Math.PI / 2, 0, true);
          topRoofShape.lineTo(D / 2 - t, H / 2 - lip);
          topRoofShape.lineTo(D / 2, H / 2 - lip);
          topRoofShape.lineTo(D / 2, vcTop);
          topRoofShape.absarc(ucBack, vcTop, rOut, 0, Math.PI / 2, false);
          topRoofShape.lineTo(ucFront, H / 2);
          topRoofShape.closePath();
        } else {
          topRoofShape.moveTo(ucFront, H / 2 - t);
          topRoofShape.lineTo(D / 2, H / 2 - t);
          topRoofShape.lineTo(D / 2, H / 2);
          topRoofShape.lineTo(ucFront, H / 2);
          topRoofShape.closePath();
        }
        const topRoofGeo = new THREE.ExtrudeGeometry(topRoofShape, { depth: innerSpanX, bevelEnabled: false, curveSegments: arcSegs });
        topRoofGeo.rotateY(Math.PI / 2);
        topRoofGeo.translate(-W / 2 + inset, 0, 0);
        addSheetMesh(topRoofGeo);

        // 5. BOTTOM 40 MM LEG ONLY (NO 20 mm lip, x ∈ [-W/2 + inset .. +W/2 - inset]):
        const botLegShape = new THREE.Shape();
        botLegShape.moveTo(ucFront, -H / 2);
        botLegShape.lineTo(D / 2, -H / 2);
        botLegShape.lineTo(D / 2, -H / 2 + t);
        botLegShape.lineTo(ucFront, -H / 2 + t);
        botLegShape.closePath();
        const botLegGeo = new THREE.ExtrudeGeometry(botLegShape, { depth: innerSpanX, bevelEnabled: false, curveSegments: 2 });
        botLegGeo.rotateY(Math.PI / 2);
        botLegGeo.translate(-W / 2 + inset, 0, 0);
        addSheetMesh(botLegGeo);

        // 6. PARAMETRIC SIDE CUTOUTS ON LEFT & RIGHT FLANGES (ALWAYS centered at z = 0 = fl/2 of bočno pero!):
        //    - 2× Ø12 mm top LED holes @ center = ledHoleFromTop (10 mm) from top edge, z = 0 (20 mm @ 40 mm flange)
        //    - 4× 9×30 mm vertical longo slots @ center = holeFromEdge (80 mm) from top/bottom edge, z = 0
        const hZ = 0; // Exact center of bočno pero (D/2 from front face AND D/2 from back cut edge!)
        const holeMat = new THREE.MeshStandardMaterial({ color: 0x0b1010, metalness: 0.2, roughness: 0.9 });

        // 6a. 2× Ø12 mm top LED cable holes
        if (lip > 0.002) {
          const ledR = ((m.ledHoleDia || 12.0) * 0.5) * S;
          const ledY = H / 2 - (m.ledHoleFromTop != null ? m.ledHoleFromTop : 10.0) * S;
          const ledGeo = new THREE.CylinderGeometry(ledR, ledR, t + 0.0005, 20);
          ledGeo.rotateZ(Math.PI / 2);
          for (const sx of [-1, 1]) {
            const lm = new THREE.Mesh(ledGeo, holeMat);
            lm.position.set(sx * (W / 2 - t / 2), ledY, hZ);
            proto.add(lm);
          }
        }

        // 6b. 4× 9×30 mm vertical mounting slots
        const slotR = ((m.panelHoleDia || 9.0) * 0.5) * S;
        const slotHalf = ((m.panelSlotTravel != null ? m.panelSlotTravel : 21.0) * 0.5) * S;
        const hEdgeY = Math.min(H * 0.35, m.holeFromEdge * S);
        const slotShape = new THREE.Shape();
        slotShape.absarc(0, slotHalf, slotR, 0, Math.PI, false);
        slotShape.absarc(0, -slotHalf, slotR, Math.PI, Math.PI * 2, false);
        slotShape.closePath();
        const slotGeo = new THREE.ExtrudeGeometry(slotShape, { depth: t + 0.0006, bevelEnabled: false, curveSegments: 14 });
        slotGeo.rotateY(Math.PI / 2);
        slotGeo.translate(-(t + 0.0006) / 2, 0, 0);
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const sm = new THREE.Mesh(slotGeo, holeMat);
            sm.position.set(sx * (W / 2 - t / 2), sy * (H / 2 - hEdgeY), hZ);
            proto.add(sm);
          }
        }
      } else {
        // Sloped staircase panel flanges
        const leftFlange = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), steelMat);
        leftFlange.position.set(-W / 2 + t / 2, -halfRise, 0);
        leftFlange.castShadow = true;
        proto.add(leftFlange);

        const rightFlange = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), steelMat);
        rightFlange.position.set(W / 2 - t / 2, halfRise, 0);
        rightFlange.castShadow = true;
        proto.add(rightFlange);

        const innerSpanW = Math.max(0.02, W - 2 * inset);
        const slopeLen = Math.hypot(innerSpanW, innerSpanW * tanS);
        const topFlange = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, t, D), steelMat);
        topFlange.position.set(0, H / 2 - t / 2, 0);
        topFlange.rotation.z = slopeRad;
        topFlange.castShadow = true;
        proto.add(topFlange);

        const botFlange = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, t, D), steelMat);
        botFlange.position.set(0, -H / 2 + t / 2, 0);
        botFlange.rotation.z = slopeRad;
        botFlange.castShadow = true;
        proto.add(botFlange);

        if (lip > 0.002) {
          const backZ = -D / 2 + t / 2;
          const topLip = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, lip, t), steelMat);
          topLip.position.set(0, H / 2 - lip / 2, backZ);
          topLip.rotation.z = slopeRad;
          topLip.castShadow = true;
          proto.add(topLip);
        }

        // Parametric Ø12 LED holes & 9×30 longo slots on sloped staircase vertical side flanges (centered at z = 0!)
        const holeMatS = new THREE.MeshStandardMaterial({ color: 0x0b1010, metalness: 0.2, roughness: 0.9 });
        const ledFromTopS = (m.ledHoleFromTop != null ? m.ledHoleFromTop : 10.0) * S;
        const hEdgeYS = Math.min(H * 0.35, m.holeFromEdge * S);
        if (lip > 0.002) {
          const ledGeoS = new THREE.CylinderGeometry(((m.ledHoleDia || 12) * 0.5) * S, ((m.ledHoleDia || 12) * 0.5) * S, t + 0.0005, 18);
          ledGeoS.rotateZ(Math.PI / 2);
          for (const sx of [-1, 1]) {
            const lm = new THREE.Mesh(ledGeoS, holeMatS);
            lm.position.set(sx * (W / 2 - t / 2), sx * halfRise + H / 2 - ledFromTopS, 0);
            proto.add(lm);
          }
        }
        const sR = ((m.panelHoleDia || 9) * 0.5) * S;
        const sH = ((m.panelSlotTravel != null ? m.panelSlotTravel : 21) * 0.5) * S;
        const sSh = new THREE.Shape();
        sSh.absarc(0, sH, sR, 0, Math.PI, false);
        sSh.absarc(0, -sH, sR, Math.PI, Math.PI * 2, false);
        sSh.closePath();
        const sGeo = new THREE.ExtrudeGeometry(sSh, { depth: t + 0.0006, bevelEnabled: false, curveSegments: 12 });
        sGeo.rotateY(Math.PI / 2);
        sGeo.translate(-(t + 0.0006) / 2, 0, 0);
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const sm = new THREE.Mesh(sGeo, holeMatS);
            sm.position.set(sx * (W / 2 - t / 2), sx * halfRise + sy * (H / 2 - hEdgeYS), 0);
            proto.add(sm);
          }
        }
      }

      return proto;
    }

    _buildPostGroup(m, post, steelMat, hardwareMat, capMat, edgeMat) {
      const ps = m.postSize * S;
      const bp = m.basePlateSize * S;
      const bpt = m.basePlateThick * S;
      const weldRecess = (m.postWeldRecess != null ? m.postWeldRecess : 2.0) * S;
      const tubeH = m.postTubeLength * S; // Exact H - 2 mm: sits from Y=2mm (inside 5mm plate for underside welding) to Y=H (flush with fence top!)
      const anchorSp = m.baseHoleSpacing * S;
      const isCorner = post.kind === 'corner';
      const isEnd = post.kind === 'end';

      const grp = new THREE.Group();

      // 1. Exact Marino Octagonal Base Plate (100×100×4 mm, 8× R10 mm fillets + 40.2×40.2 R1.5 mm center socket!)
      const hb = bp / 2;
      const rOct = Math.min(0.010, bp * 0.12); // R10 mm fillets
      const dFlat = hb - rOct;
      const aOff = dFlat * (Math.SQRT2 - 1);
      const octCenters = [
        [ dFlat,  aOff,   0,  45],
        [ aOff,   dFlat, 45,  90],
        [-aOff,   dFlat, 90, 135],
        [-dFlat,  aOff, 135, 180],
        [-dFlat, -aOff, 180, 225],
        [-aOff,  -dFlat,225, 270],
        [ aOff,  -dFlat,270, 315],
        [ dFlat, -aOff, 315, 360],
      ];
      const bs = new THREE.Shape();
      for (let k = 0; k < 8; k++) {
        const [acx, acy, a0, a1] = octCenters[k];
        const r0 = a0 * DEG2RAD, r1 = a1 * DEG2RAD;
        if (k === 0) bs.moveTo(acx + rOct * Math.cos(r0), acy + rOct * Math.sin(r0));
        else bs.lineTo(acx + rOct * Math.cos(r0), acy + rOct * Math.sin(r0));
        bs.absarc(acx, acy, rOct, r0, r1, false);
      }
      bs.closePath();

      // Inner 40.2×40.2 mm rounded square cutout (4× R1.5 mm fillets)
      const hsq = (ps + 0.0002) / 2;
      const rIn = 0.0015;
      const hi = hsq - rIn;
      const inCenters = [
        [ hi,  hi,   0,  90],
        [-hi,  hi,  90, 180],
        [-hi, -hi, 180, 270],
        [ hi, -hi, 270, 360],
      ];
      const holeSq = new THREE.Path();
      for (let k = 0; k < 4; k++) {
        const [icx, icy, a0, a1] = inCenters[k];
        const r0 = a0 * DEG2RAD, r1 = a1 * DEG2RAD;
        if (k === 0) holeSq.moveTo(icx + rIn * Math.cos(r0), icy + rIn * Math.sin(r0));
        else holeSq.lineTo(icx + rIn * Math.cos(r0), icy + rIn * Math.sin(r0));
        holeSq.absarc(icx, icy, rIn, r0, r1, false);
      }
      holeSq.closePath();
      bs.holes.push(holeSq);

      // 2× Ø8 mm anchor holes @ ±35 mm along Z
      for (const sgn of [-1, 1]) {
        const hCirc = new THREE.Path();
        hCirc.absarc(0, sgn * anchorSp / 2, 0.004, 0, Math.PI * 2, true);
        bs.holes.push(hCirc);
      }

      const bpGeo = new THREE.ExtrudeGeometry(bs, { depth: bpt, bevelEnabled: false, curveSegments: 10 });
      bpGeo.rotateX(-Math.PI / 2);
      const bpMesh = new THREE.Mesh(bpGeo, steelMat);
      bpMesh.castShadow = true;
      bpMesh.receiveShadow = true;
      grp.add(bpMesh);

      // 2. Anchor Bolts (2× M8 @ 70 mm)
      const anchorGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.012, 6);
      for (const sgn of [-1, 1]) {
        const aMesh = new THREE.Mesh(anchorGeo, hardwareMat);
        aMesh.position.set(0, bpt + 0.006, sgn * anchorSp / 2);
        grp.add(aMesh);
      }

      // 3. Closed Square Steel Tube (40×40×2 mm) — NO plastic cap, flush in plane with fence top (Y = H),
      //    socketed 2 mm into 4 mm octagonal baseplate with 2 mm underside weld recess (Y = 2 mm .. H)!
      const tubeGeo = scaleBoxUVs(new THREE.BoxGeometry(ps, tubeH, ps), ps, tubeH, ps, 0.6);
      const tubeMesh = new THREE.Mesh(tubeGeo, steelMat);
      tubeMesh.position.set(0, weldRecess + tubeH / 2, 0);
      tubeMesh.castShadow = true;
      tubeMesh.receiveShadow = true;
      grp.add(tubeMesh);

      // 4. M8 Mounting Bolts (80 mm from top, 130 mm from bottom)
      //    - End posts ('end'): ONE-SIDED fastening ONLY on the panel side (outer exposed face is 100% smooth with NO hole/bolt!)
      //    - Middle posts ('middle'): full through-rod fastening both opposite panels
      //    - Corner posts ('corner'): fasteners on both adjacent panel attachment faces
      const yTopBolt = (m.postTotalHeight - m.postTopHole) * S;
      const yBotBolt = m.postBottomHole * S;
      const nutGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.009, 6);
      nutGeo.rotateZ(Math.PI / 2);

      if (isEnd) {
        const sgn = post.attachSide === -1 ? -1 : 1; // +1 = panel on +X, -1 = panel on -X
        const stubLen = m.mountMode === 'spacers' ? (m.spacerGap * S + 0.022) : 0.020;
        const stubGeo = new THREE.CylinderGeometry(0.0045, 0.0045, stubLen, 8);
        stubGeo.rotateZ(Math.PI / 2);
        for (const yB of [yTopBolt, yBotBolt]) {
          // Sits strictly on the inward panel side — ZERO protrusion on the outer face of the end post!
          const bolt = new THREE.Mesh(stubGeo, hardwareMat);
          bolt.position.set(sgn * (ps * 0.5 + stubLen * 0.5 - 0.004), yB, 0);
          grp.add(bolt);
          const nut = new THREE.Mesh(nutGeo, hardwareMat);
          nut.position.set(sgn * (ps * 0.5 + stubLen - 0.006), yB, 0);
          grp.add(nut);
        }
      } else {
        const rodLen = m.mountMode === 'spacers' ? 0.13 : 0.086;
        const rodGeo = new THREE.CylinderGeometry(0.0045, 0.0045, rodLen, 8);
        rodGeo.rotateZ(Math.PI / 2);
        for (const yB of [yTopBolt, yBotBolt]) {
          const rod = new THREE.Mesh(rodGeo, hardwareMat);
          rod.position.set(0, yB, 0);
          grp.add(rod);
          for (const sgn of [-1, 1]) {
            const nut = new THREE.Mesh(nutGeo, hardwareMat);
            nut.position.set(sgn * rodLen / 2, yB, 0);
            grp.add(nut);
          }
          if (isCorner) {
            const rodZ = rod.clone();
            rodZ.rotation.y = Math.PI / 2;
            grp.add(rodZ);
          }
        }
      }

      grp.rotation.y = post.rotY || 0;
      return grp;
    }

    /**
     * Render architectural wall piers at every "Na zid" open endpoint (where post is avoided!)
     */
    _buildWallMountPiers(model, baseY, hardwareMat) {
      const m = model.metrics;
      const isDay = this.sceneLighting === 'daylight';
      const wallMat = new THREE.MeshStandardMaterial({
        map: this.texCache.plasterColor,
        bumpMap: this.texCache.plasterBump,
        bumpScale: 0.024,
        color: isDay ? 0xf5f0e7 : 0xe4ddd2,
        roughness: 0.93,
        metalness: 0.01,
        envMapIntensity: 0.28,
      });

      const pierThick = 0.28; // 280 mm masonry wall thickness
      const pierWidth = 0.85; // 850 mm visible facade return width
      const pierH = baseY + m.fenceHeight * S + 0.65;

      for (const wm of model.wallMounts) {
        // When fence attaches directly to a parametric Wall Segment (kind === 'wall'), the real full wall is already rendered!
        if (wm.fromWallSeg) {
          // Still show the 2× M8 anchor bolts right at the junction!
          const boltGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.045, 8);
          boltGeo.rotateZ(Math.PI / 2);
          const grpB = new THREE.Group();
          const yTop = baseY + wm.y * S + (m.fenceHeight - m.postTopHole) * S;
          const yBot = baseY + wm.y * S + m.postBottomHole * S;
          for (const yb of [yTop, yBot]) {
            const b = new THREE.Mesh(boltGeo, hardwareMat);
            b.position.set(0.012, yb, 0);
            grpB.add(b);
          }
          grpB.position.set(wm.x * S, 0, wm.z * S);
          grpB.rotation.y = -wm.dirRad;
          this.envGroup.add(grpB);
          continue;
        }
        const ux = Math.cos(wm.dirRad);
        const uz = Math.sin(wm.dirRad);
        const wx = wm.x * S - ux * (pierThick / 2);
        const wz = wm.z * S - uz * (pierThick / 2);
        const wy = wm.y * S + pierH / 2;

        const grp = new THREE.Group();
        const geo = scaleBoxUVs(new THREE.BoxGeometry(pierThick, pierH, pierWidth), pierThick, pierH, pierWidth, 1.15);
        const mesh = new THREE.Mesh(geo, wallMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);

        // 2× M8 wall anchor bolts entering the wall directly through the panel flange!
        const boltGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.045, 8);
        boltGeo.rotateZ(Math.PI / 2);
        const yTop = baseY + wm.y * S + (m.fenceHeight - m.postTopHole) * S - wy;
        const yBot = baseY + wm.y * S + m.postBottomHole * S - wy;
        for (const yb of [yTop, yBot]) {
          const b = new THREE.Mesh(boltGeo, hardwareMat);
          b.position.set(pierThick / 2 + 0.015, yb, 0);
          grp.add(b);
        }

        grp.position.set(wx, wy, wz);
        grp.rotation.y = -wm.dirRad;
        this.envGroup.add(grp);
      }
    }

    /**
     * Build environment geometry according to selected installMode ('zidic' | 'balkon' | 'stubiste')
     */
    _buildEnvironment(model) {
      const m = model.metrics;
      const isDay = this.sceneLighting === 'daylight';
      const concreteMat = new THREE.MeshStandardMaterial({
        map: this.texCache.plasterColor,
        bumpMap: this.texCache.plasterBump,
        bumpScale: 0.026,
        color: isDay ? 0xf6f2e8 : 0xe5dfd3,
        roughness: 0.93,
        metalness: 0.01,
        envMapIntensity: 0.28,
      });
      const copingMat = new THREE.MeshStandardMaterial({
        map: this.texCache.stoneColor,
        bumpMap: this.texCache.stoneBump,
        bumpScale: 0.016,
        color: isDay ? 0xffffff : 0xf0eadf,
        roughness: 0.78,
        metalness: 0.02,
        envMapIntensity: 0.35,
      });
      const tileMat = new THREE.MeshStandardMaterial({
        map: this.texCache.balconyTileColor,
        bumpMap: this.texCache.groundBump,
        bumpScale: 0.012,
        color: isDay ? 0xf2ede4 : 0xd2cbc0,
        roughness: 0.72,
        metalness: 0.03,
        envMapIntensity: 0.35,
      });

      let baseY = 0;

      if (m.installMode === 'zidic') {
        const wH = m.wallHeight * S;
        const wT = m.wallThickness * S;
        const cH = m.copingHeight * S;
        const cOv = m.copingOverhang * S;
        const endOv = m.wallEndOverhang * S;
        baseY = wH + cH;

        for (const seg of model.segments) {
          if (seg.kind === 'wall') continue; // Full parametric walls rendered right below with exact wallThickness!
          // Stop zidić cleanly at wall face (0 overhang!) whenever this end connects to a Wall (flush OR inset post!) or is marked Na zid!
          const atWallStart = seg.startWall || seg.startToWallSeg;
          const atWallEnd = seg.endWall || seg.endToWallSeg;
          const extStart = atWallStart ? 0 : (seg.startConnected ? (wT / 2) : endOv);
          const extEnd = atWallEnd ? 0 : (seg.endConnected ? (wT / 2) : endOv);
          const segLen = seg.length * S + extStart + extEnd;
          const ux = Math.cos(seg.dirRad), uz = Math.sin(seg.dirRad);
          const midShift = (extEnd - extStart) / 2;
          const mx = ((seg.x0 + seg.x1) / 2) * S + ux * midShift;
          const mz = ((seg.z0 + seg.z1) / 2) * S + uz * midShift;

          const wGeo = scaleBoxUVs(new THREE.BoxGeometry(segLen, wH, wT), segLen, wH, wT, 1.15);
          const wMesh = new THREE.Mesh(wGeo, concreteMat);
          wMesh.position.set(mx, wH / 2, mz);
          wMesh.rotation.y = -seg.dirRad;
          wMesh.castShadow = true;
          wMesh.receiveShadow = true;
          this.envGroup.add(wMesh);

          const cW = (seg.copingWidth != null ? seg.copingWidth : (m.wallThickness + 2 * m.copingOverhang)) * S;
          const cLen = segLen + (atWallStart ? 0 : cOv) + (atWallEnd ? 0 : cOv);
          const cShift = ((atWallEnd ? 0 : cOv) - (atWallStart ? 0 : cOv)) * 0.5;
          const cGeo = scaleBoxUVs(
            new THREE.BoxGeometry(cLen, cH, cW),
            cLen, cH, cW, 1.05
          );
          const cMesh = new THREE.Mesh(cGeo, copingMat);
          cMesh.position.set(mx + ux * cShift, wH + cH / 2, mz + uz * cShift);
          cMesh.rotation.y = -seg.dirRad;
          cMesh.castShadow = true;
          cMesh.receiveShadow = true;
          this.envGroup.add(cMesh);
        }
      } else if (m.installMode === 'balkon') {
        const slabT = (m.balconySlabThick || 220) * S;
        const slabElev = 0.55;
        baseY = slabElev;

        const b = model.bounds;
        const pad = 0.14;
        const slabW = Math.max(1.2, (b.maxX - b.minX) * S + pad * 2);
        const rawD = (b.maxZ - b.minZ) * S;
        const slabD = rawD < 0.6 ? Math.max(1.5, m.balconyDepth * S) : (rawD + pad * 2);
        const cx = ((b.minX + b.maxX) / 2) * S;
        const cz = rawD < 0.6 ? (b.minZ * S - slabD / 2 + pad) : (((b.minZ + b.maxZ) / 2) * S);

        const slabMesh = new THREE.Mesh(scaleBoxUVs(new THREE.BoxGeometry(slabW, slabT, slabD), slabW, slabT, slabD, 1.15), concreteMat);
        slabMesh.position.set(cx, baseY - slabT / 2, cz);
        slabMesh.castShadow = true;
        slabMesh.receiveShadow = true;
        this.envGroup.add(slabMesh);

        const topDeck = new THREE.Mesh(scaleBoxUVs(new THREE.BoxGeometry(slabW - 0.04, 0.015, slabD - 0.04), slabW - 0.04, 0.015, slabD - 0.04, 1.2), tileMat);
        topDeck.position.set(cx, baseY - 0.006, cz);
        topDeck.receiveShadow = true;
        this.envGroup.add(topDeck);

        const trimMat = new THREE.MeshStandardMaterial({ color: 0x353b40, metalness: 0.15, roughness: 0.65 });
        const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.02, 0.03, slabD + 0.02), trimMat);
        trimMesh.position.set(cx, baseY - 0.015, cz);
        trimMesh.castShadow = true;
        this.envGroup.add(trimMesh);

        if (model.wallMounts.length >= 2) {
          const zs = model.wallMounts.map(w => w.z * S);
          const minWz = Math.min(...zs), maxWz = Math.max(...zs);
          if (Math.abs(maxWz - minWz) < 0.25) {
            const xs = model.wallMounts.map(w => w.x * S);
            const fw = Math.max(slabW + 0.6, Math.max(...xs) - Math.min(...xs) + 1.2);
            const fh = baseY + m.fenceHeight * S + 1.25;
            const fWall = new THREE.Mesh(scaleBoxUVs(new THREE.BoxGeometry(fw, fh, 0.30), fw, fh, 0.30, 1.2), concreteMat);
            fWall.position.set((Math.min(...xs) + Math.max(...xs)) / 2, fh / 2, minWz - 0.15);
            fWall.castShadow = true;
            fWall.receiveShadow = true;
            this.envGroup.add(fWall);
          }
        }
      } else if (m.installMode === 'stubiste') {
        const stairW = (m.stairWidth || 1100) * S;
        const slabT = 0.18;
        baseY = slabT;

        for (const seg of model.segments) {
          const ux = Math.cos(seg.dirRad), uz = Math.sin(seg.dirRad);
          const nx = uz, nz = -ux;
          const runM = seg.length * S;
          const riseM = (seg.y1 - seg.y0) * S;

          if (Math.abs(seg.slopeDeg) > 1.0) {
            const nSteps = Math.max(3, Math.round(Math.abs(riseM) / 0.175));
            const stepRun = runM / nSteps;
            const stepRise = riseM / nSteps;

            for (let st = 0; st < nSteps; st++) {
              const sDist = (st + 0.5) * stepRun;
              const sx = seg.x0 * S + ux * sDist + nx * (stairW / 2 - 0.08);
              const sz = seg.z0 * S + uz * sDist + nz * (stairW / 2 - 0.08);
              const topY = baseY + seg.y0 * S + (st + 1) * stepRise;
              const hBox = Math.max(0.18, Math.abs(stepRise) + 0.16);
              const stepMesh = new THREE.Mesh(scaleBoxUVs(new THREE.BoxGeometry(stepRun + 0.01, hBox, stairW), stepRun + 0.01, hBox, stairW, 1.1), concreteMat);
              stepMesh.position.set(sx, topY - hBox / 2, sz);
              stepMesh.rotation.y = -seg.dirRad;
              stepMesh.castShadow = true;
              stepMesh.receiveShadow = true;
              this.envGroup.add(stepMesh);
            }
          } else {
            const mx = ((seg.x0 + seg.x1) / 2) * S + nx * (stairW / 2 - 0.08);
            const mz = ((seg.z0 + seg.z1) / 2) * S + nz * (stairW / 2 - 0.08);
            const topY = baseY + seg.y0 * S;
            const landMesh = new THREE.Mesh(scaleBoxUVs(new THREE.BoxGeometry(runM + 0.16, slabT, stairW), runM + 0.16, slabT, stairW, 1.05), copingMat);
            landMesh.position.set(mx, topY - slabT / 2, mz);
            landMesh.rotation.y = -seg.dirRad;
            landMesh.castShadow = true;
            landMesh.receiveShadow = true;
            this.envGroup.add(landMesh);
          }
        }
      }

      // Render standalone bare Zidić (kind === 'parapet') in non-zidic modes (in zidic mode it's already rendered above!)
      if (m.installMode !== 'zidic') {
        const pwH = (m.wallHeight || 500) * S;
        const pwT = (m.wallThickness || 150) * S;
        const pcH = (m.copingHeight || 30) * S;
        const pcOv = (m.copingOverhang || 25) * S;
        const pEndOv = (m.wallEndOverhang || 75) * S;
        for (const seg of model.segments) {
          if (seg.kind !== 'parapet') continue;
          const atWallStart = !!seg.startToWallSeg;
          const atWallEnd = !!seg.endToWallSeg;
          const extStart = atWallStart ? 0 : (seg.startConnected ? (pwT / 2) : pEndOv);
          const extEnd = atWallEnd ? 0 : (seg.endConnected ? (pwT / 2) : pEndOv);
          const segLen = seg.length * S + extStart + extEnd;
          const ux = Math.cos(seg.dirRad), uz = Math.sin(seg.dirRad);
          const midShift = (extEnd - extStart) / 2;
          const mx = ((seg.x0 + seg.x1) / 2) * S + ux * midShift;
          const mz = ((seg.z0 + seg.z1) / 2) * S + uz * midShift;

          const wGeo = scaleBoxUVs(new THREE.BoxGeometry(segLen, pwH, pwT), segLen, pwH, pwT, 1.15);
          const wMesh = new THREE.Mesh(wGeo, concreteMat);
          wMesh.position.set(mx, pwH / 2, mz);
          wMesh.rotation.y = -seg.dirRad;
          wMesh.castShadow = true;
          wMesh.receiveShadow = true;
          this.envGroup.add(wMesh);

          const cW = (seg.copingWidth != null ? seg.copingWidth : (m.wallThickness + 2 * m.copingOverhang)) * S;
          const cLen = segLen + (atWallStart ? 0 : pcOv) + (atWallEnd ? 0 : pcOv);
          const cShift = ((atWallEnd ? 0 : pcOv) - (atWallStart ? 0 : pcOv)) * 0.5;
          const cGeo = scaleBoxUVs(new THREE.BoxGeometry(cLen, pcH, cW), cLen, pcH, cW, 1.05);
          const cMesh = new THREE.Mesh(cGeo, copingMat);
          cMesh.position.set(mx + ux * cShift, pwH + pcH / 2, mz + uz * cShift);
          cMesh.rotation.y = -seg.dirRad;
          cMesh.castShadow = true;
          cMesh.receiveShadow = true;
          this.envGroup.add(cMesh);
        }
      }

      // Parametric full-height Wall Segments (kind === 'wall'): EXACT same width/thickness as zidić (wallThickness)!
      // Only extend half-thickness across corner when the joint is angled (< 179°), NEVER when straight (180°)!
      const wallSegThick = (m.wallThickness || 150) * S;
      const wallSegCapH = (m.copingHeight || 30) * S;
      const wallSegCapOv = Math.min(0.018, (m.copingOverhang || 25) * S * 0.72);
      const wallSegTotalH = baseY + m.fenceHeight * S;
      for (const seg of model.segments) {
        if (seg.kind !== 'wall') continue;
        const extStart = seg.startBent ? (wallSegThick * 0.5) : 0;
        const extEnd = seg.endBent ? (wallSegThick * 0.5) : 0;
        const segLen = seg.length * S + extStart + extEnd;
        const ux = Math.cos(seg.dirRad), uz = Math.sin(seg.dirRad);
        const midShift = (extEnd - extStart) / 2;
        const mx = ((seg.x0 + seg.x1) / 2) * S + ux * midShift;
        const mz = ((seg.z0 + seg.z1) / 2) * S + uz * midShift;
        const bodyH = Math.max(0.3, wallSegTotalH - wallSegCapH);

        const wGeo = scaleBoxUVs(new THREE.BoxGeometry(segLen, bodyH, wallSegThick), segLen, bodyH, wallSegThick, 1.15);
        const wMesh = new THREE.Mesh(wGeo, concreteMat);
        wMesh.position.set(mx, seg.y0 * S + bodyH / 2, mz);
        wMesh.rotation.y = -seg.dirRad;
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;
        this.envGroup.add(wMesh);

        const wCopingW = (seg.copingWidth != null ? seg.copingWidth : (m.wallThickness + 2 * m.copingOverhang)) * S;
        const cGeo = scaleBoxUVs(
          new THREE.BoxGeometry(segLen + 2 * wallSegCapOv, wallSegCapH, wCopingW),
          segLen + 2 * wallSegCapOv, wallSegCapH, wCopingW, 1.05
        );
        const cMesh = new THREE.Mesh(cGeo, copingMat);
        cMesh.position.set(mx, seg.y0 * S + bodyH + wallSegCapH / 2, mz);
        cMesh.rotation.y = -seg.dirRad;
        cMesh.castShadow = true;
        cMesh.receiveShadow = true;
        this.envGroup.add(cMesh);
      }

      return baseY;
    }

    _buildDimensionsAndGaps(model, baseY) {
      const m = model.metrics;
      const H = m.fenceHeight * S;
      const isLight = this.sceneLighting === 'daylight' || this.theme === 'light';
      const lineMat = new THREE.LineBasicMaterial({ color: isLight ? 0x183a34 : 0xd6bc86, transparent: true, opacity: 0.72 });
      const tickMat = new THREE.LineBasicMaterial({ color: isLight ? 0x183a34 : 0xe5c870, transparent: true, opacity: 0.52 });
      const gapMat = new THREE.LineDashedMaterial({ color: 0xe5c870, dashSize: 0.09, gapSize: 0.06 });

      const addLine = (p1, p2, mat = lineMat) => {
        const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        this.dimGroup.add(new THREE.Line(geo, mat));
      };

      // Clean CAD witness + dimension lines per segment (interactive clickable HTML pills sit on midpoints!)
      for (const seg of model.segments) {
        const yTop0 = baseY + seg.y0 * S + H;
        const yTop1 = baseY + seg.y1 * S + H;
        const p1 = new THREE.Vector3(seg.x0 * S, yTop0 + 0.19, seg.z0 * S);
        const p2 = new THREE.Vector3(seg.x1 * S, yTop1 + 0.19, seg.z1 * S);
        addLine(p1, p2, lineMat);
        addLine(new THREE.Vector3(seg.x0 * S, yTop0 + 0.03, seg.z0 * S), new THREE.Vector3(seg.x0 * S, yTop0 + 0.23, seg.z0 * S), tickMat);
        addLine(new THREE.Vector3(seg.x1 * S, yTop1 + 0.03, seg.z1 * S), new THREE.Vector3(seg.x1 * S, yTop1 + 0.23, seg.z1 * S), tickMat);
      }

      // Height witness line on rightmost end of L1
      const s0 = model.segments[0];
      const ux = Math.cos(s0.dirRad), uz = Math.sin(s0.dirRad);
      const hx = s0.x1 * S + ux * 0.26, hz = s0.z1 * S + uz * 0.26;
      const hy0 = baseY + s0.y1 * S;
      addLine(new THREE.Vector3(hx, hy0, hz), new THREE.Vector3(hx, hy0 + H, hz), lineMat);
      addLine(new THREE.Vector3(s0.x1 * S + ux * 0.04, hy0, s0.z1 * S + uz * 0.04), new THREE.Vector3(hx + ux * 0.05, hy0, hz + uz * 0.05), tickMat);
      addLine(new THREE.Vector3(s0.x1 * S + ux * 0.04, hy0 + H, s0.z1 * S + uz * 0.04), new THREE.Vector3(hx + ux * 0.05, hy0 + H, hz + uz * 0.05), tickMat);

      // Passage gap floor lines (clickable Prolaz pill sits on midpoint!)
      for (const g of model.gaps) {
        const p1 = new THREE.Vector3(g.x0 * S, 0.025, g.z0 * S);
        const p2 = new THREE.Vector3(g.x1 * S, 0.025, g.z1 * S);
        const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        const line = new THREE.Line(geo, gapMat);
        line.computeLineDistances();
        this.dimGroup.add(line);
      }
    }

    /* ==================== FLOOR ANGLE ARCS + MAGNETIC SNAP PADS ==================== */
    _shortestArcAngles(a0, a1) {
      let diff = a1 - a0;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return { start: a0, delta: diff, mid: a0 + diff * 0.5 };
    }

    _buildFloorArcsAndMagneticPads(model, baseY) {
      this._clearGroup(this.floorArcGroup);
      const isDay = this.sceneLighting === 'daylight';
      const goldHex = isDay ? 0xb38324 : 0xe5c870;

      // 1. Floor CAD Angle Arcs & Sectors in EVERY Corner between two zidići!
      for (const c of (model.corners || [])) {
        const segA = model.segments[c.prevSegIndex];
        const segB = model.segments[c.segIndex];
        const maxR = Math.min(
          1.15,
          Math.max(0.52, Math.min(segA ? segA.length * S : 2, segB ? segB.length * S : 2) * 0.42)
        );
        const arc = this._shortestArcAngles(c.inDirRad, c.outDirRad);
        const cx = c.x * S, cz = c.z * S, cy = 0.118;

        // Translucent golden CAD pie sector on floor
        const steps = 28;
        const sectorPos = [];
        const arcPts = [];
        for (let k = 0; k <= steps; k++) {
          const ang = arc.start + (arc.delta * k) / steps;
          const px = cx + Math.cos(ang) * maxR;
          const pz = cz + Math.sin(ang) * maxR;
          arcPts.push(new THREE.Vector3(px, cy + 0.005, pz));
          if (k < steps) {
            const ang2 = arc.start + (arc.delta * (k + 1)) / steps;
            sectorPos.push(
              cx, cy, cz,
              px, cy, pz,
              cx + Math.cos(ang2) * maxR, cy, cz + Math.sin(ang2) * maxR
            );
          }
        }

        const secGeo = new THREE.BufferGeometry();
        secGeo.setAttribute('position', new THREE.Float32BufferAttribute(sectorPos, 3));
        const secMat = new THREE.MeshBasicMaterial({
          color: goldHex,
          transparent: true,
          opacity: isDay ? 0.32 : 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.floorArcGroup.add(new THREE.Mesh(secGeo, secMat));

        // Crisp golden arc curve + radial guide rays on floor
        const arcMat = new THREE.LineBasicMaterial({ color: goldHex, transparent: true, opacity: 0.92 });
        this.floorArcGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts), arcMat));
        this.floorArcGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(cx, cy + 0.004, cz),
          new THREE.Vector3(cx + Math.cos(c.inDirRad) * (maxR + 0.12), cy + 0.004, cz + Math.sin(c.inDirRad) * (maxR + 0.12)),
        ]), arcMat));
        this.floorArcGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(cx, cy + 0.004, cz),
          new THREE.Vector3(cx + Math.cos(c.outDirRad) * (maxR + 0.12), cy + 0.004, cz + Math.sin(c.outDirRad) * (maxR + 0.12)),
        ]), arcMat));

        // Corner bullseye ring right under corner post
        const ringGeo = new THREE.RingGeometry(0.08, 0.125, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
          color: goldHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false,
        }));
        ringMesh.position.set(cx, cy + 0.005, cz);
        this.floorArcGroup.add(ringMesh);
      }

      // 2. Magnetic Snap Rings at every extendable open end of the zidić / ograda!
      for (const oe of (model.openEnds || [])) {
        if (!oe.canExtend) continue;
        const ux = Math.cos(oe.outDirRad), uz = Math.sin(oe.outDirRad);
        const px = oe.x * S + ux * 0.16;
        const pz = oe.z * S + uz * 0.16;

        const snapRing = new THREE.RingGeometry(0.085, 0.135, 28);
        snapRing.rotateX(-Math.PI / 2);
        const snapMat = new THREE.MeshBasicMaterial({
          color: oe.isWall ? 0xf08a8a : goldHex,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const rMesh = new THREE.Mesh(snapRing, snapMat);
        rMesh.position.set(px, 0.115, pz);
        this.floorArcGroup.add(rMesh);

        // Glowing magnetic connector dot right on the zidić end face
        const dotGeo = new THREE.SphereGeometry(0.036, 14, 10);
        const dotMat = new THREE.MeshBasicMaterial({
          color: oe.isWall ? 0xf08a8a : 0xf3d67a,
          transparent: true,
          opacity: 0.85,
        });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set(oe.x * S + ux * 0.10, Math.max(0.24, baseY * 0.62) + oe.y * S, oe.z * S + uz * 0.10);
        this.floorArcGroup.add(dot);
      }
    }

    /* ==================== LIVE 3D MAGNETIC GHOST PREVIEW ==================== */
    _clearMagneticGhost() {
      this._clearGroup(this.ghostGroup);
    }

    _showMagneticGhost(oe, spec) {
      this._clearMagneticGhost();
      if (!this.lastModel || !oe || !spec) return;
      const m = this.lastModel.metrics;
      const baseY = this._lastBaseY;

      // Wall ghost preview ("odvojak gdje počinje zid")
      if (spec.kind === 'wall') {
        const ux = Math.cos(oe.outDirRad), uz = Math.sin(oe.outDirRad);
        const pierT = 0.28, pierW = 0.90, pierH = baseY + m.fenceHeight * S + 0.65;
        const gMat = new THREE.MeshBasicMaterial({
          color: oe.isWall ? 0x55c48c : 0xf29b7e,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        });
        const gEdge = new THREE.LineBasicMaterial({ color: oe.isWall ? 0x55c48c : 0xffb399 });
        const box = new THREE.BoxGeometry(pierT, pierH, pierW);
        const mesh = new THREE.Mesh(box, gMat);
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), gEdge));
        mesh.position.set(oe.x * S + ux * (pierT * 0.5), oe.y * S + pierH * 0.5, oe.z * S + uz * (pierT * 0.5));
        mesh.rotation.y = -oe.outDirRad;
        this.ghostGroup.add(mesh);
        return;
      }

      // Segment / Parapet / Wall ghost preview — strictly heading-relative (left = outRad - deflect, right = outRad + deflect)!
      const isWallGhost = spec.kind === 'wall_seg';
      const isParapetGhost = spec.kind === 'parapet_seg';
      const turnDir = spec.turnDir || 'left';
      const gapM = (Number(spec.gapMm) || 0) * S;
      const angleDeg = turnDir === 'straight' ? 180 : Math.max(30, Math.min(170, Number(spec.angleDeg) || 90));
      const deflectRad = (180 - angleDeg) * DEG2RAD;
      let newDir;
      if (turnDir === 'straight' || angleDeg >= 179.9) {
        newDir = oe.outDirRad;
      } else if (turnDir === 'left') {
        newDir = oe.outDirRad - deflectRad;
      } else {
        newDir = oe.outDirRad + deflectRad;
      }

      const ux = Math.cos(newDir), uz = Math.sin(newDir);
      const lenM = Math.max(0.3, (Number(spec.length) || (isWallGhost ? 1500 : (isParapetGhost ? 2000 : 2500))) * S);
      const curIsWall = oe.segKind === 'wall';
      let sx = oe.x * S + ux * gapM;
      let sz = oe.z * S + uz * gapM;
      if (gapM <= 0.001 && isWallGhost !== curIsWall && angleDeg < 179.5) {
        const halfT = ((m.wallThickness || 150) * 0.5) * S;
        const faceShift = Math.min(halfT * 2.0, halfT / Math.max(0.45, Math.abs(Math.sin(deflectRad))));
        if (isWallGhost) {
          sx += Math.cos(oe.outDirRad) * faceShift;
          sz += Math.sin(oe.outDirRad) * faceShift;
        } else {
          sx += ux * faceShift;
          sz += uz * faceShift;
        }
      }
      const mx = sx + ux * (lenM * 0.5);
      const mz = sz + uz * (lenM * 0.5);
      const H = m.fenceHeight * S;

      // Forward heading arrow on floor at the open end so user clearly sees travel direction!
      const hx = Math.cos(oe.outDirRad), hz = Math.sin(oe.outDirRad);
      const arrowMat = new THREE.LineBasicMaterial({ color: 0x55c48c, transparent: true, opacity: 0.95 });
      const ax0 = oe.x * S, az0 = oe.z * S;
      const ax1 = ax0 + hx * 0.65, az1 = az0 + hz * 0.65;
      this.ghostGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ax0, 0.035, az0), new THREE.Vector3(ax1, 0.035, az1),
      ]), arrowMat));
      this.ghostGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ax1 - hx * 0.14 - hz * 0.10, 0.035, az1 - hz * 0.14 + hx * 0.10),
        new THREE.Vector3(ax1, 0.035, az1),
        new THREE.Vector3(ax1 - hx * 0.14 + hz * 0.10, 0.035, az1 - hz * 0.14 - hx * 0.10),
      ]), arrowMat));

      if (isWallGhost || isParapetGhost) {
        const wT = (m.wallThickness || 150) * S;
        const wFullH = isWallGhost ? (baseY + H) : ((m.wallHeight + m.copingHeight) * S);
        const gwMat = new THREE.MeshBasicMaterial({
          color: isWallGhost ? 0xf29b7e : 0xd4cbb4,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        });
        const gwEdge = new THREE.LineBasicMaterial({
          color: isWallGhost ? 0xffb89e : 0xefe6cf,
          transparent: true,
          opacity: 0.95,
        });
        const gwGeo = new THREE.BoxGeometry(lenM, wFullH, wT);
        const gwMesh = new THREE.Mesh(gwGeo, gwMat);
        gwMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(gwGeo), gwEdge));
        gwMesh.position.set(mx, oe.y * S + wFullH * 0.5, mz);
        gwMesh.rotation.y = -newDir;
        this.ghostGroup.add(gwMesh);
        this.ghostGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(oe.x * S, 0.03, oe.z * S),
          new THREE.Vector3(sx + ux * lenM, 0.03, sz + uz * lenM),
        ]), gwEdge));
        return;
      }

      const ghostFenceMat = new THREE.MeshBasicMaterial({
        color: 0xe5c870,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ghostWallMat = new THREE.MeshBasicMaterial({
        color: 0x55c48c,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      const wireGold = new THREE.LineBasicMaterial({ color: 0xf3d67a, transparent: true, opacity: 0.9 });
      const wireGreen = new THREE.LineBasicMaterial({ color: 0x55c48c, transparent: true, opacity: 0.85 });

      // Ghost zidić (or base slab)
      if (m.installMode === 'zidic') {
        const wH = (m.wallHeight + m.copingHeight) * S;
        const wT = m.wallThickness * S;
        const wGeo = new THREE.BoxGeometry(lenM, wH, wT);
        const wMesh = new THREE.Mesh(wGeo, ghostWallMat);
        wMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(wGeo), wireGreen));
        wMesh.position.set(mx, wH * 0.5, mz);
        wMesh.rotation.y = -newDir;
        this.ghostGroup.add(wMesh);
      }

      // Ghost fence cassette
      const fGeo = new THREE.BoxGeometry(lenM, H - m.bottomClearance * S, m.flangeDepth * S);
      const fMesh = new THREE.Mesh(fGeo, ghostFenceMat);
      fMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(fGeo), wireGold));
      fMesh.position.set(mx, baseY + oe.y * S + m.bottomClearance * S + (H - m.bottomClearance * S) * 0.5, mz);
      fMesh.rotation.y = -newDir;
      this.ghostGroup.add(fMesh);

      // Ghost floor guide line (including gap if any!)
      const linePts = [
        new THREE.Vector3(oe.x * S, 0.03, oe.z * S),
        new THREE.Vector3(sx + ux * lenM, 0.03, sz + uz * lenM),
      ];
      this.ghostGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePts), wireGold));
    }

    /* ==================== INTERACTIVE 3D OVERLAY SYSTEM (KAO SA SKALAMA!) ==================== */
    _closeActiveOverlay() {
      if (this.activeOverlayKey && this._overlayNodes[this.activeOverlayKey]) {
        this._overlayNodes[this.activeOverlayKey].wrap.classList.remove('editing');
      }
      this.activeOverlayKey = null;
      this._clearMagneticGhost();
    }

    openOverlay(key) {
      if (this.activeOverlayKey && this.activeOverlayKey !== key) {
        this._closeActiveOverlay();
      }
      const node = this._overlayNodes[key];
      if (!node) return;
      this.activeOverlayKey = key;
      node.wrap.classList.add('editing');
      this._updateOverlayPositions();
      const inp = node.wrap.querySelector('input[type="number"]');
      if (inp) {
        setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) {} }, 20);
      }
    }

    _makeStopWrap(key, extraClass = '') {
      const wrap = document.createElement('div');
      wrap.className = `dim3d-node ${extraClass}`.trim();
      wrap.dataset.overlayKey = key;
      const stopAll = (ev) => ev.stopPropagation();
      wrap.addEventListener('pointerdown', stopAll);
      wrap.addEventListener('pointermove', stopAll);
      wrap.addEventListener('pointerup', stopAll);
      wrap.addEventListener('wheel', stopAll, { passive: true });
      return wrap;
    }

    _syncInteractiveOverlays(model, baseY) {
      if (!this.dimOverlayEl) return;
      const m = model.metrics;
      const H = m.fenceHeight * S;
      const activeKeys = new Set();

      const ensureDimNode = (spec) => {
        activeKeys.add(spec.key);
        let node = this._overlayNodes[spec.key];
        if (!node || node.kind !== 'dim') {
          if (node && node.wrap && node.wrap.parentNode) node.wrap.parentNode.removeChild(node.wrap);
          const wrap = this._makeStopWrap(spec.key);

          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = `dim3d-pill ${spec.pillClass || ''}`.trim();

          const pop = document.createElement('div');
          pop.className = 'dim3d-pop';
          pop.innerHTML = `
            <div class="dim3d-pop-head">
              <span class="dim3d-pop-title"></span>
              <button type="button" class="dim3d-pop-close" title="Zatvori">✕</button>
            </div>
            <div class="dim3d-pop-row">
              <button type="button" class="dim3d-step" data-delta="-100">−100</button>
              <div class="dim3d-inp-wrap">
                <input type="number" class="dim3d-inp" />
                <span class="dim3d-unit">mm</span>
              </div>
              <button type="button" class="dim3d-step" data-delta="100">+100</button>
            </div>
            <input type="range" class="dim3d-rng" />
            <div class="dim3d-extra"></div>
          `;

          const titleEl = pop.querySelector('.dim3d-pop-title');
          const closeBtn = pop.querySelector('.dim3d-pop-close');
          const inpEl = pop.querySelector('.dim3d-inp');
          const unitEl = pop.querySelector('.dim3d-unit');
          const rngEl = pop.querySelector('.dim3d-rng');
          const extraEl = pop.querySelector('.dim3d-extra');
          const stepBtns = pop.querySelectorAll('.dim3d-step');

          pill.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (this.activeOverlayKey === spec.key) this._closeActiveOverlay();
            else this.openOverlay(spec.key);
          });
          closeBtn.addEventListener('click', (ev) => { ev.stopPropagation(); this._closeActiveOverlay(); });

          const emitVal = (rawVal, syncInp, syncRng) => {
            const cur = this._overlayNodes[spec.key];
            if (!cur) return;
            const v = Math.round(Number(rawVal));
            if (!Number.isFinite(v)) return;
            const clamped = Math.max(cur.spec.min, Math.min(cur.spec.max, v));
            if (syncInp) inpEl.value = clamped;
            if (syncRng) rngEl.value = clamped;
            cur.spec.onChange(clamped);
          };

          rngEl.addEventListener('input', () => emitVal(rngEl.value, true, false));
          inpEl.addEventListener('input', () => {
            const raw = Number(inpEl.value);
            const cur = this._overlayNodes[spec.key];
            if (!cur || !Number.isFinite(raw)) return;
            if (raw >= cur.spec.min && raw <= cur.spec.max) emitVal(raw, false, true);
          });
          inpEl.addEventListener('change', () => emitVal(inpEl.value, true, true));
          inpEl.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') { emitVal(inpEl.value, true, true); this._closeActiveOverlay(); }
            else if (ev.key === 'Escape') { this._closeActiveOverlay(); }
          });
          stepBtns.forEach(btn => {
            btn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const cur = this._overlayNodes[spec.key];
              if (!cur) return;
              const baseDelta = Number(btn.dataset.delta);
              const amt = ev.shiftKey ? (baseDelta > 0 ? cur.spec.step : -cur.spec.step) : baseDelta;
              emitVal((Number(inpEl.value) || cur.spec.value) + amt, true, true);
            });
          });

          wrap.appendChild(pill);
          wrap.appendChild(pop);
          this.dimOverlayEl.appendChild(wrap);
          node = { kind: 'dim', wrap, pill, pop, titleEl, inpEl, unitEl, rngEl, extraEl, stepBtns, spec, pos3d: spec.pos3d.clone() };
          this._overlayNodes[spec.key] = node;
        }

        node.spec = spec;
        node.pos3d.copy(spec.pos3d);
        node.pill.title = `${spec.title} — klikni za izmjenu direktno u 3D prikazu`;
        node.pill.innerHTML = spec.pillHtml;
        node.titleEl.textContent = spec.title;
        node.unitEl.textContent = spec.unit || 'mm';
        node.inpEl.min = spec.min; node.inpEl.max = spec.max; node.inpEl.step = spec.step;
        node.rngEl.min = spec.min; node.rngEl.max = spec.max; node.rngEl.step = spec.step;
        const deltaBig = spec.bigStep || 100;
        node.stepBtns[0].dataset.delta = -deltaBig;
        node.stepBtns[0].textContent = `−${deltaBig}`;
        node.stepBtns[1].dataset.delta = deltaBig;
        node.stepBtns[1].textContent = `+${deltaBig}`;
        if (document.activeElement !== node.inpEl) node.inpEl.value = Math.round(spec.value);
        if (document.activeElement !== node.rngEl) node.rngEl.value = Math.max(spec.min, Math.min(spec.max, Math.round(spec.value)));

        // Optional extra actions (presets, angle flip, slope, delete segment!)
        if (spec.renderExtra) spec.renderExtra(node.extraEl, node);
        else node.extraEl.innerHTML = '';
      };

      // 1. Per-segment Length Pills (L1, L2, ... and parametric Z2, Z3 Wall segments!)
      for (const seg of model.segments) {
        const mx = ((seg.x0 + seg.x1) / 2) * S;
        const mz = ((seg.z0 + seg.z1) / 2) * S;
        const my = baseY + ((seg.y0 + seg.y1) / 2) * S + H + 0.25;
        const isWallSeg = seg.kind === 'wall';
        const isParapetSeg = seg.kind === 'parapet';
        const isMasonrySeg = isWallSeg || isParapetSeg;
        const pillY = isParapetSeg ? ((m.wallHeight + m.copingHeight) * S + 0.24) : my;
        ensureDimNode({
          key: `seg_len_${seg.index}`,
          title: isWallSeg
            ? `${seg.id} — Duljina zida (širina ${m.wallThickness} mm)`
            : (isParapetSeg
                ? `${seg.id} — Duljina zidića bez ograde (širina ${m.wallThickness} mm)`
                : `${seg.id} — Duljina zidića / ograde`),
          value: seg.length,
          min: isMasonrySeg ? 300 : 400, max: 30000, step: 50, bigStep: 200,
          unit: 'mm',
          pos3d: new THREE.Vector3(mx, pillY, mz),
          pillClass: isWallSeg ? 'dim3d-pill-wallseg' : (isParapetSeg ? 'dim3d-pill-parapet' : ''),
          pillHtml: isWallSeg
            ? `<span>🧱 ${seg.id} = <strong>${Math.round(seg.length)}</strong> mm</span><small class="dim3d-sub">kapa ${Math.round(seg.copingWidth || 200)}</small><i class="dim3d-pen">✎</i>`
            : (isParapetSeg
                ? `<span>▬ ${seg.id} = <strong>${Math.round(seg.length)}</strong> mm</span><small class="dim3d-sub">Zidić</small><i class="dim3d-pen">✎</i>`
                : `<span>${seg.id} = <strong>${Math.round(seg.length)}</strong> mm</span><small class="dim3d-sub">${seg.panelCount}×${Math.round(seg.panelWidth)}</small><i class="dim3d-pen">✎</i>`),
          onChange: (v) => this.callbacks.onEditSegmentLength(seg.index, v),
          renderExtra: (el) => {
            let html = '';
            const curCW = Math.round(seg.copingWidth || (m.wallThickness + 2 * m.copingOverhang));
            if (isMasonrySeg || m.installMode === 'zidic') {
              html += `
                <div class="dim3d-extra-row">
                  <label>Širina kamene kape</label>
                  <div style="display:flex;align-items:center;gap:4px;">
                    <button type="button" class="dim3d-step" style="height:24px;padding:0 5px;" data-cw-delta="-10">−10</button>
                    <input type="number" class="dim3d-mini-inp" style="width:58px;" data-copingw="1" min="100" max="600" step="10" value="${curCW}"/>
                    <button type="button" class="dim3d-step" style="height:24px;padding:0 5px;" data-cw-delta="10">+10</button>
                  </div>
                </div>
              `;
            }
            if (m.installMode === 'stubiste' && !isMasonrySeg) {
              html += `<div class="dim3d-extra-row"><label>Nagib (°)</label><input type="number" class="dim3d-mini-inp" data-slope="1" min="-42" max="42" step="1" value="${Math.round(seg.slopeDeg || 0)}"/></div>`;
            }
            if (seg.index > 0) {
              html += `<button type="button" class="dim3d-del-btn" data-del="1">🗑 Ukloni ${seg.id}</button>`;
            }
            el.innerHTML = html;
            const cwInp = el.querySelector('[data-copingw]');
            if (cwInp) {
              const emitCW = (val) => {
                const clamped = Math.max(100, Math.min(600, Math.round(Number(val) || 200)));
                cwInp.value = clamped;
                this.callbacks.onEditSegmentCopingWidth(seg.index, clamped);
              };
              cwInp.addEventListener('change', () => emitCW(cwInp.value));
              el.querySelectorAll('[data-cw-delta]').forEach(btn => {
                btn.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  emitCW((Number(cwInp.value) || curCW) + Number(btn.dataset.cwDelta));
                });
              });
            }
            const sl = el.querySelector('[data-slope]');
            if (sl) sl.addEventListener('change', () => this.callbacks.onEditSegmentSlope(seg.index, Number(sl.value) || 0));
            const del = el.querySelector('[data-del]');
            if (del) del.addEventListener('click', (ev) => {
              ev.stopPropagation();
              this._closeActiveOverlay();
              this.callbacks.onDeleteSegment(seg.index);
            });
          },
        });
      }

      // 2. Fence Height Pill (H)
      const s0 = model.segments[0];
      if (s0) {
        const ux = Math.cos(s0.dirRad), uz = Math.sin(s0.dirRad);
        ensureDimNode({
          key: 'fence_h',
          title: 'Visina ograde / stupa (H)',
          value: m.fenceHeight,
          min: 500, max: 2200, step: 10, bigStep: 50,
          unit: 'mm',
          pos3d: new THREE.Vector3(s0.x1 * S + ux * 0.34, baseY + s0.y1 * S + H * 0.56, s0.z1 * S + uz * 0.34),
          pillHtml: `<span>H = <strong>${Math.round(m.fenceHeight)}</strong> mm</span><i class="dim3d-pen">✎</i>`,
          onChange: (v) => this.callbacks.onEditFenceHeight(v),
        });

        // 3. Zidić Height Pill (only in zidic mode!)
        if (m.installMode === 'zidic') {
          const nx = -uz, nz = ux;
          ensureDimNode({
            key: 'wall_h',
            title: 'Visina betonskog zidića',
            value: m.wallHeight,
            min: 200, max: 1500, step: 20, bigStep: 50,
            unit: 'mm',
            pos3d: new THREE.Vector3(((s0.x0 + s0.x1) / 2) * S + nx * 0.20, (m.wallHeight * S) * 0.52, ((s0.z0 + s0.z1) / 2) * S + nz * 0.20),
            pillClass: 'dim3d-pill-wall',
            pillHtml: `<span>Zidić = <strong>${Math.round(m.wallHeight)}</strong> mm</span><i class="dim3d-pen">✎</i>`,
            onChange: (v) => this.callbacks.onEditWallHeight(v),
          });
        }
      }

      // 4. FLOOR CORNER ANGLE PILLS (na podu u kantunu između dva zidića!)
      for (const c of (model.corners || [])) {
        const segA = model.segments[c.prevSegIndex];
        const segB = model.segments[c.segIndex];
        const maxR = Math.min(1.15, Math.max(0.52, Math.min(segA ? segA.length * S : 2, segB ? segB.length * S : 2) * 0.42));
        const arc = this._shortestArcAngles(c.inDirRad, c.outDirRad);
        const rMid = maxR * 0.72;
        const bx = c.x * S + Math.cos(arc.mid) * rMid;
        const bz = c.z * S + Math.sin(arc.mid) * rMid;
        ensureDimNode({
          key: `corner_${c.segIndex}`,
          title: `Kut u kantunu (${c.prevSegId} ↔ ${c.segId})`,
          value: c.angleDeg,
          min: 30, max: 170, step: 5, bigStep: 15,
          unit: '°',
          pos3d: new THREE.Vector3(bx, 0.06, bz),
          pillClass: 'dim3d-pill-angle',
          pillHtml: `<span>∡ <strong>${Math.round(c.angleDeg)}°</strong></span><i class="dim3d-pen">✎</i>`,
          onChange: (v) => this.callbacks.onEditCornerAngle(c.segIndex, v, c.turnDir),
          renderExtra: (el) => {
            const presets = [45, 60, 90, 120, 135, 150];
            const isLeft = c.turnDir === 'left';
            el.innerHTML = `
              <div class="dim3d-presets">
                ${presets.map(a => `<button type="button" class="dim3d-preset-btn${Math.round(c.angleDeg) === a ? ' active' : ''}" data-ang="${a}">${a}°</button>`).join('')}
              </div>
              <button type="button" class="dim3d-flip-btn" data-flip="1">⇄ Okreni smjer (${isLeft ? 'Desno' : 'Lijevo'})</button>
            `;
            el.querySelectorAll('[data-ang]').forEach(b => {
              b.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const a = Number(b.dataset.ang);
                this.callbacks.onEditCornerAngle(c.segIndex, a, isLeft ? 'left' : 'right');
              });
            });
            const flipBtn = el.querySelector('[data-flip]');
            if (flipBtn) {
              flipBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const nextDir = isLeft ? 'right' : 'left';
                const nextAng = Math.min(170, Math.max(30, c.angleDeg || 90));
                this.callbacks.onEditCornerAngle(c.segIndex, nextAng, nextDir);
              });
            }
          },
        });
      }

      // 5. FLOOR PASSAGE GAP PILLS (Prolaz / razmak na podu!)
      for (const g of (model.gaps || [])) {
        if (g.segIndex == null) continue;
        ensureDimNode({
          key: `gap_${g.segIndex}`,
          title: `Prolaz / razmak (${g.afterSegId} ↔ ${g.beforeSegId})`,
          value: g.gapMm,
          min: 0, max: 6000, step: 50, bigStep: 100,
          unit: 'mm',
          pos3d: new THREE.Vector3(((g.x0 + g.x1) / 2) * S, 0.08, ((g.z0 + g.z1) / 2) * S),
          pillClass: 'dim3d-pill-gap',
          pillHtml: `<span>↔ Prolaz <strong>${Math.round(g.gapMm)}</strong> mm</span><i class="dim3d-pen">✎</i>`,
          onChange: (v) => this.callbacks.onEditGap(g.segIndex, v),
        });
      }

      // 5b. WALL-JOINT MODE TOGGLE PILLS (1-click in 3D: 'Do zida (bez stupa)' [default] <-> 'Stup −75 mm'!)
      for (const wj of (model.wallJoints || [])) {
        const key = `wj_${wj.segIndex}_${wj.whichEnd}`;
        activeKeys.add(key);
        const ux = Math.cos(wj.dirRad), uz = Math.sin(wj.dirRad);
        const pos3d = new THREE.Vector3(
          wj.x * S + ux * 0.22,
          baseY + wj.y * S + H * 0.52,
          wj.z * S + uz * 0.22
        );
        let node = this._overlayNodes[key];
        if (!node || node.kind !== 'wj') {
          if (node && node.wrap && node.wrap.parentNode) node.wrap.parentNode.removeChild(node.wrap);
          const wrap = this._makeStopWrap(key, 'dim3d-wj-node');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'wj-toggle-pill';
          wrap.appendChild(btn);
          this.dimOverlayEl.appendChild(wrap);
          node = { kind: 'wj', wrap, btn, wj, pos3d: pos3d.clone() };
          this._overlayNodes[key] = node;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const cur = this._overlayNodes[key];
            if (!cur) return;
            this.callbacks.onToggleWallJointMode(cur.wj.segIndex, cur.wj.whichEnd, !cur.wj.usePost);
          });
        }
        node.wj = wj;
        node.pos3d.copy(pos3d);
        node.btn.className = 'wj-toggle-pill' + (wj.usePost ? ' is-post' : '');
        node.btn.title = wj.usePost
          ? `Ograda odmaknuta ${Math.round(wj.insetMm)} mm od zida na stupu — klikni za spoj direktno DO ZIDA (bez stupa)`
          : `Ograda prislonjena DO ZIDA (bez stupa) — klikni za odmak ${Math.round(wj.insetMm)} mm sa stupom 40×40`;
        node.btn.innerHTML = wj.usePost
          ? `<span>▮ Stup (−${Math.round(wj.insetMm)} mm)</span><i class="wj-sw">⇄</i>`
          : `<span>🧱 Do zida (bez stupa)</span><i class="wj-sw">⇄</i>`;
      }

      // 6. MAGNETIC ENDPOINT HANDLES (+ na svakom kraju zidića za dodavanje ograde ili zida!)
      for (const oe of (model.openEnds || [])) {
        // Interior gap-facing end of a masonry Wall or bare Zidić has no fence post to toggle!
        if (!oe.canExtend && (oe.segKind === 'wall' || oe.segKind === 'parapet')) continue;
        const key = `mag_${oe.segIndex}_${oe.whichEnd}`;
        activeKeys.add(key);
        const ux = Math.cos(oe.outDirRad), uz = Math.sin(oe.outDirRad);
        const pos3d = new THREE.Vector3(
          oe.x * S + ux * (oe.isWall ? 0.22 : 0.28),
          Math.max(0.28, baseY * 0.72) + oe.y * S,
          oe.z * S + uz * (oe.isWall ? 0.22 : 0.28)
        );

        let node = this._overlayNodes[key];
        if (!node || node.kind !== 'mag') {
          if (node && node.wrap && node.wrap.parentNode) node.wrap.parentNode.removeChild(node.wrap);
          const wrap = this._makeStopWrap(key, 'dim3d-mag-node');

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mag-plus-btn';

          const pop = document.createElement('div');
          pop.className = 'dim3d-pop mag-pop';
          wrap.appendChild(btn);
          wrap.appendChild(pop);
          this.dimOverlayEl.appendChild(wrap);

          node = {
            kind: 'mag', wrap, btn, pop, oe, pos3d: pos3d.clone(),
            pickMode: 'ograda', pickProlazKind: 'fence', pickWallKind: 'wall',
            pickAngle: 90, pickLen: 2500, pickWallLen: 1500, pickGap: 1200,
          };
          this._overlayNodes[key] = node;

          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const cur = this._overlayNodes[key];
            if (!cur) return;
            if (!cur.oe.canExtend) {
              // Interior open end (next to gap): direct 1-click Wall / Post toggle
              this.callbacks.onToggleWallEnd(cur.oe.segIndex, cur.oe.whichEnd, !cur.oe.isWall);
              return;
            }
            if (this.activeOverlayKey === key) this._closeActiveOverlay();
            else this.openOverlay(key);
          });
        }

        node.oe = oe;
        node.pos3d.copy(pos3d);

        if (oe.canExtend) {
          node.btn.className = 'mag-plus-btn' + (oe.isWall ? ' is-wall' : '');
          node.btn.title = `${oe.label} — klikni za magnetsko dodavanje zidića/ograde ili početak zida`;
          node.btn.innerHTML = oe.isWall
            ? `<span class="mag-wall-tag">🧱 ZID</span><span class="mag-plus-ic">+</span>`
            : `<span class="mag-plus-ic">+</span>`;

          // Render 3-Mode Magnetic Popover (Ograda | Prolaz | Zid — Zid has length, width = zidić, and Lijevo/Ravno/Desno!)
          const activeInp = node.pop.querySelector('input:focus');
          if (!activeInp) {
            const renderMagPop = () => {
              const mode = node.pickMode || 'ograda';
              const prolazKind = node.pickProlazKind || 'fence';
              const wallKind = node.pickWallKind || 'wall';
              const defLen = node.pickLen || (m.installMode === 'balkon' ? 1800 : 2500);
              const defWallLen = node.pickWallLen || 1500;
              const defGap = node.pickGap || 1200;
              const pickAng = node.pickAngle || 90;
              const curKind = node.oe.segKind || 'fence';

              let bodyHtml = '';
              if (mode === 'ograda') {
                // Continuous Fence->Fence can ONLY turn Lijevo/Desno; after Wall or Zidić, Fence CAN also go Ravno!
                const allowFenceStraight = curKind !== 'fence';
                bodyHtml = `
                  <div class="mag-sec-lbl">Smjer ograde (u odnosu na smjer kretanja):</div>
                  <div class="mag-dir-grid ${allowFenceStraight ? '' : 'mag-dir-grid-2'}">
                    <button type="button" class="mag-dir-btn" data-mag-dir="left" data-seg-kind="fence">↰ Lijevo<span>${pickAng}°</span></button>
                    ${allowFenceStraight ? '<button type="button" class="mag-dir-btn mag-dir-primary" data-mag-dir="straight" data-seg-kind="fence">→ Ravno<span>180°</span></button>' : ''}
                    <button type="button" class="mag-dir-btn" data-mag-dir="right" data-seg-kind="fence">↱ Desno<span>${pickAng}°</span></button>
                  </div>
                  <div class="mag-quick-row">
                    <div class="mag-ang-pills">
                      ${[60, 90, 120, 135].map(a => `<button type="button" class="mag-ang-btn${pickAng === a ? ' active' : ''}" data-mag-ang="${a}">${a}°</button>`).join('')}
                    </div>
                    <div class="dim3d-inp-wrap mag-len-wrap">
                      <input type="number" class="dim3d-inp mag-len-inp" min="400" max="20000" step="100" value="${defLen}" />
                      <span>mm</span>
                    </div>
                  </div>
                `;
              } else if (mode === 'prolaz') {
                const pBtnCls = prolazKind === 'wall' ? ' mag-dir-wall' : (prolazKind === 'parapet' ? ' mag-dir-parapet' : '');
                const pLenVal = prolazKind === 'wall' ? defWallLen : defLen;
                const pLenCls = prolazKind === 'wall' ? 'mag-walllen-inp' : 'mag-len-inp';
                bodyHtml = `
                  <div class="mag-sec-lbl">Nakon prolaza nastavi s:</div>
                  <div class="mag-sub-tabs">
                    <button type="button" class="mag-sub-tab${prolazKind === 'fence' ? ' active' : ''}" data-prolaz-kind="fence">🛡 Ograda</button>
                    <button type="button" class="mag-sub-tab${prolazKind === 'parapet' ? ' active' : ''}" data-prolaz-kind="parapet">▬ Zidić</button>
                    <button type="button" class="mag-sub-tab${prolazKind === 'wall' ? ' active' : ''}" data-prolaz-kind="wall">🧱 Zid</button>
                  </div>
                  <div class="mag-quick-row" style="margin-bottom:7px;">
                    <div class="dim3d-inp-wrap mag-len-wrap" title="Širina praznog prostora / prolaza (mm)">
                      <span style="margin-right:3px;">↔</span>
                      <input type="number" class="dim3d-inp mag-gap-inp" min="300" max="6000" step="50" value="${defGap}" />
                      <span>mm</span>
                    </div>
                    <div class="dim3d-inp-wrap mag-len-wrap" title="Duljina nastavka (mm)">
                      <span style="margin-right:3px;">L</span>
                      <input type="number" class="dim3d-inp ${pLenCls}" min="${prolazKind === 'fence' ? 400 : 300}" max="20000" step="100" value="${pLenVal}" />
                      <span>mm</span>
                    </div>
                  </div>
                  <div class="mag-dir-grid" style="margin-bottom:6px;">
                    <button type="button" class="mag-dir-btn${pBtnCls}" data-mag-dir="left" data-seg-kind="${prolazKind}" data-with-gap="1">↰ Lijevo<span>${pickAng}°</span></button>
                    <button type="button" class="mag-dir-btn mag-dir-primary${pBtnCls}" data-mag-dir="straight" data-seg-kind="${prolazKind}" data-with-gap="1">→ Ravno<span>180°</span></button>
                    <button type="button" class="mag-dir-btn${pBtnCls}" data-mag-dir="right" data-seg-kind="${prolazKind}" data-with-gap="1">↱ Desno<span>${pickAng}°</span></button>
                  </div>
                  <div class="mag-ang-pills" style="justify-content:center;">
                    ${[60, 90, 120, 135].map(a => `<button type="button" class="mag-ang-btn${pickAng === a ? ' active' : ''}" data-mag-ang="${a}">${a}°</button>`).join('')}
                  </div>
                `;
              } else {
                // Parametric Wall (full height) OR Bare Zidić (low parapet without metal fence!)
                const allowWStr = wallKind !== curKind;
                const wBtnCls = wallKind === 'wall' ? ' mag-dir-wall' : ' mag-dir-parapet';
                bodyHtml = `
                  <div class="mag-sub-tabs">
                    <button type="button" class="mag-sub-tab${wallKind === 'wall' ? ' active' : ''}" data-wall-kind="wall">🧱 Puni zid</button>
                    <button type="button" class="mag-sub-tab${wallKind === 'parapet' ? ' active' : ''}" data-wall-kind="parapet">▬ Samo zidić</button>
                  </div>
                  <div class="mag-sec-lbl">${wallKind === 'wall' ? `Puni zid (${m.wallThickness} mm) — bez ograde i stupa:` : `Niski betonski zidić (${m.wallHeight} mm) — bez ograde:`}</div>
                  <div class="mag-dir-grid ${allowWStr ? '' : 'mag-dir-grid-2'}">
                    <button type="button" class="mag-dir-btn${wBtnCls}" data-mag-dir="left" data-seg-kind="${wallKind}">↰ Lijevo<span>${pickAng}°</span></button>
                    ${allowWStr ? `<button type="button" class="mag-dir-btn${wBtnCls}" data-mag-dir="straight" data-seg-kind="${wallKind}">→ Ravno<span>180°</span></button>` : ''}
                    <button type="button" class="mag-dir-btn${wBtnCls}" data-mag-dir="right" data-seg-kind="${wallKind}">↱ Desno<span>${pickAng}°</span></button>
                  </div>
                  <div class="mag-quick-row">
                    <div class="mag-ang-pills">
                      ${[60, 90, 120, 135].map(a => `<button type="button" class="mag-ang-btn${pickAng === a ? ' active' : ''}" data-mag-ang="${a}">${a}°</button>`).join('')}
                    </div>
                    <div class="dim3d-inp-wrap mag-len-wrap" title="Duljina (mm)">
                      <input type="number" class="dim3d-inp mag-walllen-inp" min="300" max="20000" step="100" value="${defWallLen}" />
                      <span>mm</span>
                    </div>
                  </div>
                  ${curKind === 'fence' && wallKind === 'wall' ? `<button type="button" class="mag-wall-btn${oe.isWall ? ' active' : ''}" data-mag-wall="1">${oe.isWall ? '✓ Ukloni čelni zid — vrati stup' : '🧱 Samo nasloni na fasadu (bez stupa)'}</button>` : ''}
                `;
              }

              node.pop.innerHTML = `
                <div class="dim3d-pop-head">
                  <span>🧲 ${oe.label}</span>
                  <button type="button" class="dim3d-pop-close" title="Zatvori">✕</button>
                </div>
                <div class="mag-type-tabs">
                  <button type="button" class="mag-type-tab${mode === 'ograda' ? ' active' : ''}" data-mag-mode="ograda">🛡 Ograda</button>
                  <button type="button" class="mag-type-tab${mode === 'prolaz' ? ' active' : ''}" data-mag-mode="prolaz">↔ Prolaz</button>
                  <button type="button" class="mag-type-tab${mode === 'zid' ? ' active' : ''}" data-mag-mode="zid">🧱 Zid / Zidić</button>
                </div>
                ${bodyHtml}
              `;

              node.pop.querySelector('.dim3d-pop-close').addEventListener('click', (ev) => {
                ev.stopPropagation();
                this._closeActiveOverlay();
              });

              node.pop.querySelectorAll('[data-mag-mode]').forEach(tb => {
                tb.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  node.pickMode = tb.dataset.magMode;
                  this._clearMagneticGhost();
                  renderMagPop();
                });
              });

              node.pop.querySelectorAll('[data-prolaz-kind]').forEach(pk => {
                pk.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  node.pickProlazKind = pk.dataset.prolazKind;
                  this._clearMagneticGhost();
                  renderMagPop();
                });
              });

              node.pop.querySelectorAll('[data-wall-kind]').forEach(wk => {
                wk.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  node.pickWallKind = wk.dataset.wallKind;
                  this._clearMagneticGhost();
                  renderMagPop();
                });
              });

              const lenInp = node.pop.querySelector('.mag-len-inp');
              if (lenInp) {
                lenInp.addEventListener('input', () => {
                  node.pickLen = Math.max(400, Math.min(20000, Number(lenInp.value) || 2500));
                });
              }
              const wLenInp = node.pop.querySelector('.mag-walllen-inp');
              if (wLenInp) {
                wLenInp.addEventListener('input', () => {
                  node.pickWallLen = Math.max(300, Math.min(20000, Number(wLenInp.value) || 1500));
                });
              }
              const gapInp = node.pop.querySelector('.mag-gap-inp');
              if (gapInp) {
                gapInp.addEventListener('input', () => {
                  node.pickGap = Math.max(300, Math.min(6000, Number(gapInp.value) || 1200));
                });
              }

              node.pop.querySelectorAll('[data-mag-ang]').forEach(ab => {
                ab.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  node.pickAngle = Number(ab.dataset.magAng) || 90;
                  node.pop.querySelectorAll('[data-mag-ang]').forEach(x => x.classList.toggle('active', x === ab));
                  node.pop.querySelectorAll('[data-mag-dir="left"] span, [data-mag-dir="right"] span').forEach(sp => {
                    sp.textContent = `${node.pickAngle}°`;
                  });
                });
              });

              node.pop.querySelectorAll('[data-mag-dir]').forEach(db => {
                const dir = db.dataset.magDir;
                const segKind = db.dataset.segKind === 'wall' ? 'wall' : (db.dataset.segKind === 'parapet' ? 'parapet' : 'fence');
                const withGap = db.dataset.withGap === '1';
                const ghostKind = segKind === 'wall' ? 'wall_seg' : (segKind === 'parapet' ? 'parapet_seg' : 'seg');
                const pickLenForKind = () => (segKind === 'wall' || (segKind === 'parapet' && !withGap))
                  ? (node.pickWallLen || 1500)
                  : (node.pickLen || 2500);
                db.addEventListener('mouseenter', () => {
                  this._showMagneticGhost(node.oe, {
                    kind: ghostKind,
                    turnDir: dir,
                    angleDeg: dir === 'straight' ? 180 : node.pickAngle,
                    length: pickLenForKind(),
                    gapMm: withGap ? (node.pickGap || 1200) : 0,
                  });
                });
                db.addEventListener('mouseleave', () => this._clearMagneticGhost());
                db.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  this._closeActiveOverlay();
                  this.callbacks.onMagneticAdd({
                    kind: segKind,
                    side: node.oe.extendSide,
                    segIndex: node.oe.segIndex,
                    whichEnd: node.oe.whichEnd,
                    turnDir: dir,
                    angleDeg: dir === 'straight' ? 180 : node.pickAngle,
                    length: pickLenForKind(),
                    gapMm: withGap ? (node.pickGap || 1200) : 0,
                  });
                });
              });

              const wallBtn = node.pop.querySelector('[data-mag-wall]');
              if (wallBtn) {
                wallBtn.addEventListener('mouseenter', () => this._showMagneticGhost(node.oe, { kind: 'wall' }));
                wallBtn.addEventListener('mouseleave', () => this._clearMagneticGhost());
                wallBtn.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  this._closeActiveOverlay();
                  this.callbacks.onToggleWallEnd(node.oe.segIndex, node.oe.whichEnd, !node.oe.isWall);
                });
              }
            };
            renderMagPop();
          }
        } else {
          // Interior open end (facing a passage gap): direct compact Wall/Post pill
          node.btn.className = 'mag-mini-wall-btn' + (oe.isWall ? ' is-wall' : '');
          node.btn.title = `${oe.label} — klikni za prebacivanje Stup / Na zid`;
          node.btn.innerHTML = oe.isWall ? '🧱 ZID' : '▮ Stup';
          node.pop.innerHTML = '';
        }
      }

      // Remove stale overlays from deleted segments/corners
      for (const k of Object.keys(this._overlayNodes)) {
        if (!activeKeys.has(k)) {
          if (this.activeOverlayKey === k) {
            this.activeOverlayKey = null;
            this._clearMagneticGhost();
          }
          if (this._overlayNodes[k].wrap && this._overlayNodes[k].wrap.parentNode) {
            this._overlayNodes[k].wrap.parentNode.removeChild(this._overlayNodes[k].wrap);
          }
          delete this._overlayNodes[k];
        }
      }
      this._updateOverlayPositions();
    }

    _updateOverlayPositions() {
      if (!this.dimOverlayEl || !this.camera || !this.renderer) return;
      if (!this.showDimensions) {
        this.dimOverlayEl.style.display = 'none';
        return;
      }
      this.dimOverlayEl.style.display = 'block';
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;
      for (const k of Object.keys(this._overlayNodes)) {
        const node = this._overlayNodes[k];
        const v = this._projVec.copy(node.pos3d).project(this.camera);
        if (v.z > 1 || v.z < -1) {
          node.wrap.style.display = 'none';
          continue;
        }
        node.wrap.style.display = 'block';
        let sx = (v.x * 0.5 + 0.5) * w;
        let sy = (-v.y * 0.5 + 0.5) * h;
        const isEditing = this.activeOverlayKey === k;
        const padX = isEditing ? 142 : 52;
        const padTop = isEditing ? 185 : 54;
        const padBot = isEditing ? 115 : 108;
        sx = Math.max(padX, Math.min(w - padX, sx));
        sy = Math.max(padTop, Math.min(h - padBot, sy));
        node.wrap.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    }

    updateModel(model, resetCamera = false) {
      this.lastModel = model;
      this._clearGroup(this.envGroup);
      this._clearGroup(this.fenceGroup);
      this._clearGroup(this.dimGroup);
      this.partNodes = [];

      const m = model.metrics;
      const fin = (global.SMF.Math.FINISH_CATALOG[m.finish]) || global.SMF.Math.FINISH_CATALOG.ral7016;
      const isDay = this.sceneLighting === 'daylight';

      // True PBR Finish Material (Matte Fine-Structure Powder-Coat / Patinated Corten / HDG Zinc Spangle)
      const steelOpts = {
        color: fin.color,
        metalness: fin.metalness,
        roughness: fin.roughness,
        wireframe: this.wireframe,
        envMapIntensity: fin.finishType === 'hdg' ? 1.05 : (fin.finishType === 'corten' ? 0.28 : 0.22),
      };
      if (fin.finishType === 'corten') {
        steelOpts.map = this.texCache.cortenColor;
        steelOpts.bumpMap = this.texCache.cortenBump;
        steelOpts.bumpScale = 0.0065;
      } else if (fin.finishType === 'hdg') {
        steelOpts.map = this.texCache.hdgColor;
        steelOpts.bumpMap = this.texCache.powderBump;
        steelOpts.bumpScale = 0.0014;
      } else {
        // Real matte fine-structure powder-coat micro-grain (plastifikacija fina struktura mat)
        steelOpts.bumpMap = this.texCache.powderBump;
        steelOpts.bumpScale = 0.0022;
      }
      const steelMat = new THREE.MeshStandardMaterial(steelOpts);
      const hardwareMat = new THREE.MeshStandardMaterial({
        color: 0xd8dfe4,
        metalness: 0.88,
        roughness: 0.24,
        envMapIntensity: 1.1,
      });
      const capMat = steelMat;
      const edgeMat = new THREE.LineBasicMaterial({
        color: isDay ? 0x183a34 : 0xc4a464,
        transparent: true,
        opacity: 0.16,
      });

      // 1. ARCHITECTURAL ENVIRONMENT (Zidić / Balkon / Stubište)
      const baseY = this._buildEnvironment(model);
      this._lastBaseY = baseY;

      // 2. WALL PIERS AT "NA ZID" OPEN ENDPOINTS
      this._buildWallMountPiers(model, baseY, hardwareMat);

      // 3. DEDUPLICATED POSTS (incl. shared corner posts!)
      for (const p of model.posts) {
        const postGrp = this._buildPostGroup(m, p, steelMat, hardwareMat, capMat, edgeMat);
        postGrp.position.set(p.x * S, baseY + p.y * S, p.z * S);
        this.fenceGroup.add(postGrp);

        this.partNodes.push({
          obj: postGrp,
          basePos: postGrp.position.clone(),
          explodeVec: new THREE.Vector3(p.x * S * 0.08, 0.10, p.z * S * 0.08),
        });
      }

      // 4. LASER-CUT FOLDED PANELS FOR EVERY FENCE SEGMENT (skip parametric Wall segments!)
      for (const seg of model.segments) {
        if (seg.kind === 'wall' || !seg.panels || !seg.panels.length) continue;
        const panelProto = this._buildPanelPrototype(seg, m, steelMat, edgeMat);
        // Outward normal for exploded view separation
        const outNx = -Math.sin(seg.dirRad);
        const outNz = Math.cos(seg.dirRad);

        for (let k = 0; k < seg.panels.length; k++) {
          const pan = seg.panels[k];
          const pInst = k === 0 ? panelProto : panelProto.clone();
          const py = baseY + pan.cyBase * S + m.bottomClearance * S + (pan.height * S) / 2;
          pInst.position.set(pan.cx * S, py, pan.cz * S);
          pInst.rotation.y = -seg.dirRad;
          this.fenceGroup.add(pInst);

          this.partNodes.push({
            obj: pInst,
            basePos: pInst.position.clone(),
            explodeVec: new THREE.Vector3(outNx * 0.42 + pan.cx * S * 0.06, 0.22, outNz * 0.42 + pan.cz * S * 0.06),
          });
        }
      }

      // Tight architectural shadow frustum + golden oblique front-left sun so BOTH true RAL matte color AND crisp laser-cut Dezen shadows pop in iso view!
      const halfSpan = Math.max(3.6, Math.max(model.bounds.spanX, model.bounds.spanZ) * S * 0.68);
      const sunDist = Math.max(12, halfSpan * 2.2);
      this.keyLight.position.set(-sunDist * 0.80, sunDist * 0.60, sunDist * 0.56);
      this.keyLight.shadow.camera.left = -halfSpan * 1.25;
      this.keyLight.shadow.camera.right = halfSpan * 1.25;
      this.keyLight.shadow.camera.top = halfSpan * 1.25;
      this.keyLight.shadow.camera.bottom = -halfSpan * 1.25;
      this.keyLight.shadow.camera.far = sunDist * 3.8;
      this.keyLight.shadow.camera.updateProjectionMatrix();

      // 5. DIMENSIONS, FLOOR CORNER ARCS, MAGNETIC PADS, WIND-SWAYING GRASS, SEASONAL DECOR & INTERACTIVE 3D OVERLAYS
      this._buildDimensionsAndGaps(model, baseY);
      this._buildFloorArcsAndMagneticPads(model, baseY);
      this._rebuildGrassField(model);
      this._rebuildHolidayDecor(model, baseY);
      this._rebuildEasterDecor(model, baseY);
      this._rebuildStPatricksDecor(model);
      this._rebuildFireworks(model);
      this._clearMagneticGhost();
      this.dimGroup.visible = this.showDimensions;
      if (this.floorArcGroup) this.floorArcGroup.visible = this.showDimensions;

      if (this.explodeAmount > 0) this.setExplode(this.explodeAmount * 100);
      if (resetCamera) this.setCameraPreset('iso');
      this._syncInteractiveOverlays(model, baseY);
    }

    setCameraPreset(preset) {
      if (!this.lastModel) return;
      const m = this.lastModel.metrics;
      const b = this.lastModel.bounds;
      const span = Math.max(b.spanX, b.spanZ, 1600) * S;
      const H = m.fenceHeight * S;
      const baseY = m.installMode === 'zidic' ? (m.wallHeight + m.copingHeight) * S : (m.installMode === 'balkon' ? 0.55 : 0.18);
      const cy = baseY + (b.spanY * S) * 0.5 + H * 0.48;
      const dist = Math.max(3.0, span * 1.05);

      if (preset === 'iso') {
        this.controls.target.set(0, cy, 0);
        this.camera.position.set(dist * 0.44, cy + dist * 0.21, dist * 0.88);
      } else if (preset === 'front') {
        this.controls.target.set(0, cy, 0);
        this.camera.position.set(0, cy + 0.2, dist * 1.05);
      } else if (preset === 'side') {
        this.controls.target.set(0, cy, 0);
        this.camera.position.set(dist * 0.98, cy + 0.3, 0.3);
      } else if (preset === 'top') {
        this.controls.target.set(0, cy, 0);
        this.camera.position.set(0, baseY + dist * 1.05, 0.05);
      } else if (preset === 'detail') {
        // Focus on first corner post, or first wall mount, or post #2
        const targetPt = this.lastModel.posts.find(p => p.kind === 'corner')
          || this.lastModel.wallMounts[0]
          || this.lastModel.posts[Math.min(1, this.lastModel.posts.length - 1)]
          || { x: 0, z: 0, y: 0 };
        const tx = targetPt.x * S, tz = targetPt.z * S, ty = baseY + (targetPt.y || 0) * S + H * 0.42;
        this.controls.target.set(tx, ty, tz);
        this.camera.position.set(tx + 1.05, ty + 0.45, tz + 1.48);
      } else if (preset === 'corner') {
        // Macro zoom straight onto the front-top-left 3D corner (exact SolidWorks Edge-Flange1 / SharpBend2 Tear angle!)
        const seg0 = this.lastModel.segments[0];
        const pan0 = seg0 && seg0.panels && seg0.panels[0];
        if (pan0) {
          const ux = Math.cos(seg0.dirRad), uz = Math.sin(seg0.dirRad);
          const nx = -uz, nz = ux; // front (+Z) normal
          const halfW = (pan0.width * 0.5) * S;
          const cx = pan0.cx * S - ux * (halfW - 0.010);
          const cz = pan0.cz * S - uz * (halfW - 0.010);
          const cyTop = baseY + pan0.cyBase * S + m.bottomClearance * S + pan0.height * S - 0.014;
          this.controls.target.set(cx, cyTop, cz);
          // View from front-right-above looking toward the left corner (avoiding post occlusion while showing R4 + Tear!)
          this.camera.position.set(
            cx + ux * 0.085 + nx * 0.135,
            cyTop + 0.055,
            cz + uz * 0.085 + nz * 0.135
          );
        }
      }
      this.controls.update();
    }

    _animate() {
      this._rafId = requestAnimationFrame(() => this._animate());
      const tSec = (performance.now() - this._windStartMs) * 0.001;
      if (this._windUniform) {
        this._windUniform.value = tSec;
      }
      if (this._bunnyAnim && this.easterMode) {
        this._updateEasterBunny(tSec);
      }
      if (this._santaAnim && this.holidayMode) {
        this._updateSantaSleigh(tSec);
      }
      if (this._fireworksAnim && this.fireworksMode) {
        this._updateFireworks(tSec);
      }
      this._updateSkyProps(tSec);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this._updateOverlayPositions();
    }
  }

  FenceView3D.getAutoScheduleInfo = getAutoScheduleInfo;
  FenceView3D.computeAutoEnvironment = computeAutoEnvironment;

  global.SMF = global.SMF || {};
  global.SMF.View3D = FenceView3D;
})(window);
