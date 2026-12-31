/* ============================================================================
 * view3d.js — DALMAFENCE Interactive Three.js 3D Sheet Metal Stairs Viewport
 * Supports Straight, L-Shaped (90° landing), and U-Shaped (180° return landing)
 * with Flip L-R, Exploded View, Modular Split Seams, Tab & Slot Weld Pockets,
 * M12 Mounting Plates, Railing, Wood/Checkered Treads, and Studio Lighting.
 * ========================================================================== */
(function (global) {
  'use strict';

  const SCALE = 0.001; // 1 mm = 0.001 m

  class StairsView3D {
    constructor(container, options = {}) {
      this.container = container;
      this.onHoverPart = options.onHoverPart || (() => {});
      this.onSelectTurnDir = options.onSelectTurnDir || (() => {});
      this.onEditDimension = options.onEditDimension || (() => {});
      this.onCadPtsChange = options.onCadPtsChange || (() => {});
      this.onCadDrawModeChange = options.onCadDrawModeChange || (() => {});
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.stairsGroup = null;
      this.envGroup = null;
      this.dimGroup = null;
      this.floorCtrlGroup = null;
      this.cadSketchGroup = null;
      this.cadPreviewGroup = null;
      this.cadHandleMeshes = [];
      this.cadDrawMode = false;
      this.cadSnapMode = 'ortho90'; // 'ortho90' | 'snap45' | 'free'
      this.cadDraftPts = [];
      this.cadExtendMode = 'new'; // 'new' | 'append' | 'prepend'
      this.cadAllowSnapExisting = true;
      this.cadCursorPt = null;
      this.cadTypedLen = '';
      this.draggingHandleIdx = -1;
      this._floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this._cadCursorEl = null;
      this.dimOverlayEl = null;
      this._dimNodes = {};
      this.activeDimKey = null;
      this._projVec = new THREE.Vector3();
      this.explodeAmount = 0;
      this.wireframe = false;
      this.showDimensions = true;
      this.showSlabs = true;
      this.showTreads = true;
      this.highlightParts = true;
      this.theme = 'dark';
      this.lastModel = null;
      this.partNodes = [];
      this.hoverItems = [];
      this.hoverMeshes = [];
      this.hoveredItem = null;
      this.floorControlMeshes = [];
      this.hoveredFloorMesh = null;
      this._floorArrowTexCache = {};
      this._downPos = null;
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2(-10, -10);
      this._rafId = null;
      this._init();
    }

    _init() {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;

      // CRITICAL for Three.js r147: enable true sRGB -> Linear ColorManagement so RAL hex colors
      // render at their exact physical darkness/saturation instead of washing out pale/white!
      if (THREE.ColorManagement) {
        if ('legacyMode' in THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
        if ('enabled' in THREE.ColorManagement) THREE.ColorManagement.enabled = true;
      }

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xcfd5db);
      this.scene.fog = new THREE.FogExp2(0xcfd5db, 0.015);

      this.camera = new THREE.PerspectiveCamera(38, w / h, 0.005, 90);
      this.camera.position.set(-4.2, 4.1, 4.8);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      this.renderer.localClippingEnabled = true;
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.SRGBColorSpace && 'outputColorSpace' in this.renderer) {
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      } else if (THREE.sRGBEncoding) {
        this.renderer.outputEncoding = THREE.sRGBEncoding;
      }
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;

      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      // Interactive 3D-Projected Dimension Overlay (click any Y/X/A/B/W badge in 3D to edit live!)
      this.dimOverlayEl = document.createElement('div');
      this.dimOverlayEl.className = 'dim3d-layer';
      this.container.appendChild(this.dimOverlayEl);

      // Live floating CAD cursor length & angle pill when sketching on the 3D floor!
      this._cadCursorEl = document.createElement('div');
      this._cadCursorEl.className = 'cad-cursor-badge';
      this._cadCursorEl.style.display = 'none';
      this.container.appendChild(this._cadCursorEl);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.07;
      this.controls.maxPolarAngle = Math.PI * 0.495;
      this.controls.minDistance = 0.06;
      this.controls.maxDistance = 28;

      // Natural Architectural Sunlight + Cool Sky Fill (real golden sun on floor/highlights + crisp neutral shadows so RAL 9005 stays true black!)
      this.ambientLight = new THREE.AmbientLight(0xdfe8f5, 0.14);
      this.scene.add(this.ambientLight);

      this.hemiLight = new THREE.HemisphereLight(0xddebfa, 0x9aa3ab, 0.44);
      this.scene.add(this.hemiLight);

      // Primary Natural Golden Sunlight Key Light (warm sunlit architectural glow + crisp long soft shadows!)
      this.keyLight = new THREE.DirectionalLight(0xffefd4, 1.48);
      this.keyLight.position.set(-4.6, 7.6, 5.2);
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 2048;
      this.keyLight.shadow.mapSize.height = 2048;
      this.keyLight.shadow.camera.near = 1.2;
      this.keyLight.shadow.camera.far = 24;
      const d = 4.2;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.00018;
      this.keyLight.shadow.normalBias = 0.0022;
      this.keyLight.shadow.radius = 2.2;
      this.scene.add(this.keyLight);
      this.scene.add(this.keyLight.target);

      // Cool Open-Sky Bounce Fill (balances warm sun so matte black RAL 9005 never turns muddy brown!)
      this.rimLight = new THREE.DirectionalLight(0xc2dcf8, 0.48);
      this.rimLight.position.set(6.5, 5.0, -5.2);
      this.scene.add(this.rimLight);

      // Subtle Soft Sun-Bounced Front Fill (highlights rounded R_out=8mm bends & matte fine-structure grain!)
      this.fillLight = new THREE.DirectionalLight(0xf6f0e4, 0.24);
      this.fillLight.position.set(2.2, 2.4, 6.8);
      this.scene.add(this.fillLight);

      this._texCache = null;
      this._envTex = null;
      this._skyTex = null;
      this._buildStudioSky();
      this._buildStudioEnvironment();

      this.envGroup = new THREE.Group();
      this.stairsGroup = new THREE.Group();
      this.dimGroup = new THREE.Group();
      this.floorCtrlGroup = new THREE.Group();
      this.cadSketchGroup = new THREE.Group();
      this.cadPreviewGroup = new THREE.Group();
      this.scene.add(this.envGroup);
      this.scene.add(this.stairsGroup);
      this.scene.add(this.dimGroup);
      this.scene.add(this.floorCtrlGroup);
      this.scene.add(this.cadSketchGroup);
      this.scene.add(this.cadPreviewGroup);

      this.matHighlight = new THREE.MeshStandardMaterial({
        color: 0xd8b45f,
        emissive: 0x8a6d36,
        emissiveIntensity: 0.34,
        metalness: 0.58,
        roughness: 0.30,
        side: THREE.DoubleSide,
      });

      this._buildFloorGrid();
      this._bindHoverEvents();
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);
      this._animate();
    }

    /**
     * Bright natural sunlit architectural sky backdrop (soft pale sky overhead fading to warm sunlit horizon!).
     */
    _buildStudioSky() {
      if (this._skyTex) { this._skyTex.dispose(); this._skyTex = null; }
      const isLight = this.theme === 'light';
      const c = document.createElement('canvas');
      c.width = 32; c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      if (isLight) {
        g.addColorStop(0.00, '#d8e6f2');
        g.addColorStop(0.48, '#f5efe2');
        g.addColorStop(1.00, '#ede7da');
      } else {
        g.addColorStop(0.00, '#c6d8e8');
        g.addColorStop(0.50, '#eee6d6');
        g.addColorStop(1.00, '#e3dac8');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 256);
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace && 'colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      this._skyTex = tex;
      this.scene.background = tex;
    }

    /**
     * Procedural Natural Sunlight + Blue Sky Architectural HDRI baked via PMREMGenerator!
     * Warm golden sun disk + cool sky dome gives authentic sunlit architectural reflections while keeping RAL 9005 crisp.
     */
    _buildStudioEnvironment() {
      if (typeof THREE.PMREMGenerator !== 'function') return;
      if (this._envTex) { this._envTex.dispose(); this._envTex = null; }
      const isLight = this.theme === 'light';
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(isLight ? 0x99a9b8 : 0x8092a3);

      const addPanel = (col, inten, w, h, px, py, pz, rx, ry) => {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(inten), side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        mesh.position.set(px, py, pz);
        mesh.rotation.set(rx, ry, 0);
        envScene.add(mesh);
      };
      // Warm natural golden sun skylight overhead
      addPanel(0xfff0d0, isLight ? 1.90 : 1.80, 6.8, 4.8, -2.5, 8.0, 2.2, Math.PI / 2, 0);
      // Cool blue-white architectural sky window on opposite side (keeps shadows crisp & neutral!)
      addPanel(0xcde2fc, isLight ? 1.30 : 1.25, 7.2, 4.2, 8.5, 3.6, -2.2, 0, -Math.PI / 2);
      // Warm sunlit wall bounce left
      addPanel(0xfff2dc, isLight ? 1.10 : 1.05, 6.2, 3.4, -8.5, 3.0, 2.0, 0, Math.PI / 2);
      // Warm limestone studio floor bounce
      addPanel(isLight ? 0xc2b9a7 : 0xb0a795, 0.72, 16, 16, 0, -4.5, 0, -Math.PI / 2, 0);

      const rt = pmrem.fromScene(envScene, 0.04);
      this._envTex = rt.texture;
      this.scene.environment = this._envTex;
      envScene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      pmrem.dispose();
    }

    /**
     * Build and cache high-resolution procedural PBR surface textures (zero external CDN files!):
     *  - Fine-structure matte powder coat micro-grain NORMAL + ROUGHNESS maps ("mat fina struktura")
     *  - Hot-rolled mill-scale raw steel map + normal + roughness
     *  - Crystalline galvanized zinc spangle map + roughness
     *  - Natural oiled European oak wood grain map
     *  - Architectural poured concrete slab map
     */
    _ensureTextures() {
      if (this._texCache) return this._texCache;
      const maxAniso = Math.min(8, (this.renderer.capabilities && this.renderer.capabilities.getMaxAnisotropy) ? this.renderer.capabilities.getMaxAnisotropy() : 4);
      const prep = (c, repX, repY, isColor) => {
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repX, repY);
        tex.anisotropy = maxAniso;
        if (isColor) {
          if (THREE.SRGBColorSpace && 'colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
          else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
        }
        return tex;
      };
      // Deterministic PRNG for clean repeatable grain
      let seed = 13379;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

      // 1. Fine-structure Matte Powder Coat (RAL Fina Struktura) — Heightfield -> Sobel Normal Map + Matte Roughness!
      const N = 256;
      const hField = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) {
        hField[i] = rnd() * 0.65 + rnd() * 0.35;
      }
      // Add micro-stipple powder domes (fine sandblasted texture visible up-close & medium distance)
      for (let s = 0; s < 2600; s++) {
        const cx = Math.floor(rnd() * N), cy = Math.floor(rnd() * N);
        const amp = (rnd() > 0.5 ? 1 : -1) * (0.28 + rnd() * 0.32);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const wx = (cx + dx + N) & 255, wy = (cy + dy + N) & 255;
            const w = (dx === 0 && dy === 0) ? 1.0 : 0.42;
            hField[wy * N + wx] += amp * w;
          }
        }
      }
      const pNormC = document.createElement('canvas'); pNormC.width = pNormC.height = N;
      const pRoughC = document.createElement('canvas'); pRoughC.width = pRoughC.height = N;
      const pnCtx = pNormC.getContext('2d'), prCtx = pRoughC.getContext('2d');
      const pnImg = pnCtx.createImageData(N, N), prImg = prCtx.createImageData(N, N);
      const strength = 2.6;
      for (let y = 0; y < N; y++) {
        const ym = (y - 1 + N) & 255, yp = (y + 1) & 255;
        for (let x = 0; x < N; x++) {
          const xm = (x - 1 + N) & 255, xp = (x + 1) & 255;
          const dX = (hField[y * N + xp] - hField[y * N + xm]) * strength;
          const dY = (hField[yp * N + x] - hField[ym * N + x]) * strength;
          const invL = 1 / Math.hypot(dX, dY, 1.0);
          const nx = -dX * invL, ny = -dY * invL, nz = invL;
          const k = (y * N + x) * 4;
          pnImg.data[k]     = Math.round((nx * 0.5 + 0.5) * 255);
          pnImg.data[k + 1] = Math.round((ny * 0.5 + 0.5) * 255);
          pnImg.data[k + 2] = Math.round((nz * 0.5 + 0.5) * 255);
          pnImg.data[k + 3] = 255;
          // Matte fine-structure roughness ~0.76..0.92 with subtle micro-sparkle variation
          const rv = Math.max(185, Math.min(242, Math.round(196 + hField[y * N + x] * 38)));
          prImg.data[k] = prImg.data[k + 1] = prImg.data[k + 2] = rv;
          prImg.data[k + 3] = 255;
        }
      }
      pnCtx.putImageData(pnImg, 0, 0);
      prCtx.putImageData(prImg, 0, 0);

      // 2. Raw Hot-Rolled Mill-Scale Steel (S235/S355)
      const rsC = document.createElement('canvas'); rsC.width = rsC.height = 256;
      const rsCtx = rsC.getContext('2d');
      rsCtx.fillStyle = '#5e666e'; rsCtx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 95; i++) {
        const x = rnd() * 256, y = rnd() * 256, r = 18 + rnd() * 44;
        const gr = rsCtx.createRadialGradient(x, y, 2, x, y, r);
        const dark = rnd() > 0.45;
        gr.addColorStop(0, dark ? 'rgba(32,37,42,0.28)' : 'rgba(135,146,156,0.20)');
        gr.addColorStop(1, 'rgba(94,102,110,0)');
        rsCtx.fillStyle = gr; rsCtx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let y = 0; y < 256; y++) {
        rsCtx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        rsCtx.fillRect(0, y, 256, 1);
      }

      // 3. Galvanized Zinc Spangle (Pocinčani lim / HDG)
      const gC = document.createElement('canvas'); gC.width = gC.height = 256;
      const gR = document.createElement('canvas'); gR.width = gR.height = 256;
      const gCtx = gC.getContext('2d'), grCtx = gR.getContext('2d');
      const seeds = [];
      for (let i = 0; i < 72; i++) seeds.push([rnd() * 256, rnd() * 256, 152 + Math.round(rnd() * 58), 58 + Math.round(rnd() * 76)]);
      const gImg = gCtx.createImageData(256, 256), grImg = grCtx.createImageData(256, 256);
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          let best = 1e9, bs = seeds[0];
          for (let s = 0; s < seeds.length; s++) {
            let dx = Math.abs(x - seeds[s][0]); if (dx > 128) dx = 256 - dx;
            let dy = Math.abs(y - seeds[s][1]); if (dy > 128) dy = 256 - dy;
            const d2 = dx * dx + dy * dy;
            if (d2 < best) { best = d2; bs = seeds[s]; }
          }
          const k = (y * 256 + x) * 4;
          const v = bs[2] + Math.round((rnd() - 0.5) * 6);
          gImg.data[k] = Math.min(255, v - 4); gImg.data[k + 1] = Math.min(255, v); gImg.data[k + 2] = Math.min(255, v + 6); gImg.data[k + 3] = 255;
          grImg.data[k] = grImg.data[k + 1] = grImg.data[k + 2] = bs[3]; grImg.data[k + 3] = 255;
        }
      }
      gCtx.putImageData(gImg, 0, 0); grCtx.putImageData(grImg, 0, 0);

      // 4. Natural Oiled European Oak Wood Grain
      const wC = document.createElement('canvas'); wC.width = 512; wC.height = 256;
      const wCtx = wC.getContext('2d');
      wCtx.fillStyle = '#996a3b'; wCtx.fillRect(0, 0, 512, 256);
      for (let y = 0; y < 256; y++) {
        const wave = Math.sin(y * 0.14) * 14 + Math.sin(y * 0.045) * 22;
        const shade = Math.round(wave + (rnd() - 0.5) * 12);
        wCtx.fillStyle = `rgb(${152 + shade},${106 + Math.round(shade * 0.72)},${58 + Math.round(shade * 0.45)})`;
        wCtx.fillRect(0, y, 512, 1.5);
      }
      for (let s = 0; s < 260; s++) {
        const x = rnd() * 512, y = rnd() * 256, l = 35 + rnd() * 90;
        wCtx.fillStyle = rnd() > 0.4 ? 'rgba(55,32,12,0.18)' : 'rgba(210,170,115,0.12)';
        wCtx.fillRect(x, y, l, 1.2);
      }

      // 5. Architectural Poured Concrete (upper AB slab) + Realistic Cement Screed / Estrih Floor (512×512 seamless)!
      const cC = document.createElement('canvas'); cC.width = cC.height = 256;
      const cCtx = cC.getContext('2d');
      cCtx.fillStyle = '#8b908e'; cCtx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 160; i++) {
        const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 34;
        const gr = cCtx.createRadialGradient(x, y, 1, x, y, r);
        gr.addColorStop(0, rnd() > 0.5 ? 'rgba(58,62,61,0.16)' : 'rgba(215,218,215,0.14)');
        gr.addColorStop(1, 'rgba(139,144,142,0)');
        cCtx.fillStyle = gr; cCtx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 650; i++) {
        cCtx.fillStyle = rnd() > 0.5 ? 'rgba(38,40,40,0.16)' : 'rgba(235,235,230,0.14)';
        cCtx.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
      }

      // Authentic Grey Cement Screed / Estrih (512×512 seamless wrap — cool-neutral Portland cement grey!)
      const E = 512;
      const fC = document.createElement('canvas'); fC.width = fC.height = E;
      const fB = document.createElement('canvas'); fB.width = fB.height = E;
      const fCtx = fC.getContext('2d'), fbCtx = fB.getContext('2d');
      fCtx.fillStyle = '#7f858c'; fCtx.fillRect(0, 0, E, E);
      fbCtx.fillStyle = '#808080'; fbCtx.fillRect(0, 0, E, E);
      // Seamless wrapped radial helper so 512×512 tiles invisibly with zero seams
      const drawWrapBlob = (ctx, x, y, r, c0, c1) => {
        for (let ox = -E; ox <= E; ox += E) {
          for (let oy = -E; oy <= E; oy += E) {
            const cx = x + ox, cy = y + oy;
            if (cx + r < 0 || cx - r > E || cy + r < 0 || cy - r > E) continue;
            const gr = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
            gr.addColorStop(0, c0);
            gr.addColorStop(1, c1);
            ctx.fillStyle = gr;
            ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          }
        }
      };
      // Large cement hydration & trowel clouds (neutral-cool cement grey)
      for (let i = 0; i < 85; i++) {
        const x = rnd() * E, y = rnd() * E, r = 38 + rnd() * 96;
        const dark = rnd() > 0.46;
        drawWrapBlob(fCtx, x, y, r, dark ? 'rgba(84,90,96,0.18)' : 'rgba(166,172,178,0.16)', 'rgba(127,133,140,0)');
        drawWrapBlob(fbCtx, x, y, r * 0.7, dark ? 'rgba(96,96,96,0.22)' : 'rgba(164,164,164,0.20)', 'rgba(128,128,128,0)');
      }
      // Subtle troweled swirl arcs (gleter / helikopter tragovi u estrihu)
      fCtx.lineCap = 'round';
      for (let i = 0; i < 42; i++) {
        const x = rnd() * E, y = rnd() * E, r = 24 + rnd() * 58;
        const a0 = rnd() * Math.PI * 2, a1 = a0 + 0.6 + rnd() * 1.1;
        fCtx.strokeStyle = rnd() > 0.5 ? 'rgba(94,100,106,0.08)' : 'rgba(174,180,186,0.08)';
        fCtx.lineWidth = 4 + rnd() * 8;
        fCtx.beginPath(); fCtx.arc(x, y, r, a0, a1); fCtx.stroke();
      }
      // Fine quartz sand aggregate speckles & micro-pores (pravi granulirani sivi estrih!)
      const fImg = fCtx.getImageData(0, 0, E, E);
      const fbImg = fbCtx.getImageData(0, 0, E, E);
      for (let i = 0; i < E * E; i++) {
        const n = (rnd() - 0.5) * 18 + (rnd() - 0.5) * 10;
        const k = i * 4;
        fImg.data[k]     = Math.max(0, Math.min(255, fImg.data[k] + n));
        fImg.data[k + 1] = Math.max(0, Math.min(255, fImg.data[k + 1] + n));
        fImg.data[k + 2] = Math.max(0, Math.min(255, fImg.data[k + 2] + n + 1));
        const bn = (rnd() - 0.5) * 52;
        const bv = Math.max(0, Math.min(255, fbImg.data[k] + bn));
        fbImg.data[k] = fbImg.data[k + 1] = fbImg.data[k + 2] = bv;
      }
      fCtx.putImageData(fImg, 0, 0);
      fbCtx.putImageData(fbImg, 0, 0);
      // Tiny dark cement pores & grey quartz pebbles
      for (let i = 0; i < 900; i++) {
        const x = rnd() * E, y = rnd() * E, s = 0.8 + rnd() * 1.4;
        fCtx.fillStyle = rnd() > 0.45 ? 'rgba(58,62,67,0.22)' : 'rgba(188,194,200,0.20)';
        fCtx.fillRect(x, y, s, s);
      }

      this._texCache = {
        powderNormal:  prep(pNormC, 16, 16, false),
        powderRough:   prep(pRoughC, 16, 16, false),
        rawSteelMap:   prep(rsC, 2.5, 2.5, true),
        galvMap:       prep(gC, 3.2, 3.2, true),
        galvRough:     prep(gR, 3.2, 3.2, false),
        oakMap:        prep(wC, 2.2, 1.6, true),
        concreteMap:   prep(cC, 2.0, 2.0, true),
        floorConcrete: prep(fC, 8, 8, true),
        floorBump:     prep(fB, 8, 8, false),
      };
      return this._texCache;
    }

    _bindHoverEvents() {
      const dom = this.renderer.domElement;
      const updatePointer = (e) => {
        const rect = dom.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return false;
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        return true;
      };
      const intersectFloorMm = () => {
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hit = new THREE.Vector3();
        if (!this.raycaster.ray.intersectPlane(this._floorPlane, hit)) return null;
        return [Math.round((hit.x / SCALE) / 50) * 50, Math.round((hit.z / SCALE) / 50) * 50];
      };
      const snapCadPoint = (rawPt, anchorPt) => {
        if (!anchorPt || this.cadSnapMode === 'free') return rawPt;
        const dx = rawPt[0] - anchorPt[0], dz = rawPt[1] - anchorPt[1];
        const dist = Math.hypot(dx, dz);
        if (dist < 40) return rawPt;
        const stepRad = this.cadSnapMode === 'ortho90' ? (Math.PI / 2) : (Math.PI / 4);
        const ang = Math.round(Math.atan2(dz, dx) / stepRad) * stepRad;
        const snappedDist = Math.max(100, Math.round(dist / 50) * 50);
        return [
          Math.round(anchorPt[0] + Math.cos(ang) * snappedDist),
          Math.round(anchorPt[1] + Math.sin(ang) * snappedDist),
        ];
      };

      dom.addEventListener('pointermove', (e) => {
        if (!updatePointer(e)) return;
        const rect = dom.getBoundingClientRect();

        // 0A. Active dragging of a CAD floor vertex handle!
        if (this.draggingHandleIdx >= 0 && this.lastModel && this.lastModel.cfg.shape === 'custom_cad') {
          const raw = intersectFloorMm();
          if (!raw) return;
          const pts = (this.lastModel.cfg.cadWallPts || []).map(p => [p[0], p[1]]);
          const anchor = this.draggingHandleIdx > 0 ? pts[this.draggingHandleIdx - 1] : (pts.length > 1 ? pts[1] : null);
          const snapped = snapCadPoint(raw, anchor);
          pts[this.draggingHandleIdx] = snapped;
          this.onCadPtsChange(pts, false);
          this._showCadCursorBadge(e.clientX - rect.left, e.clientY - rect.top, anchor, snapped);
          dom.style.cursor = 'grabbing';
          return;
        }

        // 0B. Active 3D Floor CAD Drawing Mode (rubberband line + stair width preview!)
        if (this.cadDrawMode) {
          if (e.buttons !== 0) return;
          const raw = intersectFloorMm();
          if (!raw) return;
          let anchor = null;
          let snapHint = '';
          if (this.cadDraftPts.length > 0) {
            anchor = this.cadExtendMode === 'prepend' ? this.cadDraftPts[0] : this.cadDraftPts[this.cadDraftPts.length - 1];
            this.cadCursorPt = snapCadPoint(raw, anchor);
          } else {
            // Awaiting first click: snap to P1 or Pn if hovering near an endpoint of existing line, otherwise fresh point!
            const ex = (this.cadAllowSnapExisting && this.lastModel && this.lastModel.cfg && Array.isArray(this.lastModel.cfg.cadWallPts))
              ? this.lastModel.cfg.cadWallPts : null;
            if (ex && ex.length >= 2) {
              const dStart = Math.hypot(raw[0] - ex[0][0], raw[1] - ex[0][1]);
              const dEnd   = Math.hypot(raw[0] - ex[ex.length - 1][0], raw[1] - ex[ex.length - 1][1]);
              if (dStart < 280 && dStart <= dEnd) {
                this.cadCursorPt = [ex[0][0], ex[0][1]];
                snapHint = 'Klikni P1 za nastavak od početka skala';
              } else if (dEnd < 280) {
                this.cadCursorPt = [ex[ex.length - 1][0], ex[ex.length - 1][1]];
                snapHint = `Klikni P${ex.length} za nastavak od vrha skala`;
              } else {
                this.cadCursorPt = raw;
                snapHint = 'Klikni početak nove linije (ili klikni P1 / kraj za nastavak)';
              }
            } else {
              this.cadCursorPt = raw;
              snapHint = 'Klikni na estrih za početak zida (P1)';
            }
          }
          this._renderCadDrawPreview();
          this._showCadCursorBadge(e.clientX - rect.left, e.clientY - rect.top, anchor, this.cadCursorPt, snapHint);
          dom.style.cursor = 'crosshair';
          return;
        }

        if (e.buttons !== 0) return;

        // 0C. Hovering draggable CAD vertex handle on the floor
        if (this.cadHandleMeshes.length > 0) {
          this.raycaster.setFromCamera(this.pointer, this.camera);
          const hHits = this.raycaster.intersectObjects(this.cadHandleMeshes, false);
          if (hHits.length) {
            this._clearHover();
            dom.style.cursor = 'grab';
            return;
          }
        }

        // 1. Check clickable 3D floor turn arrows first!
        if (this.floorControlMeshes.length > 0) {
          this.raycaster.setFromCamera(this.pointer, this.camera);
          const fHits = this.raycaster.intersectObjects(this.floorControlMeshes, false);
          const hitFloor = fHits.length ? fHits[0].object : null;
          if (hitFloor !== this.hoveredFloorMesh) {
            this._setFloorHover(hitFloor);
          }
          if (hitFloor) {
            this._clearHover();
            dom.style.cursor = 'pointer';
            return;
          }
        }
        // 2. Otherwise check stair sheet-metal parts hover highlight
        if (!this.highlightParts || this.hoverMeshes.length === 0) return;
        this._checkHover({ x: e.clientX, y: e.clientY });
      });

      dom.addEventListener('pointerdown', (e) => {
        this._downPos = { x: e.clientX, y: e.clientY };
        this._clearHover();
        if (this.activeDimKey) this._closeDimEditor();
        if (e.button === 2 && this.cadDrawMode) {
          e.preventDefault();
          this.finishCadDraw();
          return;
        }
        if (e.button !== 0) return;
        if (!updatePointer(e)) return;

        // Start dragging a CAD floor vertex handle (pause OrbitControls while dragging!)
        if (!this.cadDrawMode && this.cadHandleMeshes.length > 0) {
          this.raycaster.setFromCamera(this.pointer, this.camera);
          const hHits = this.raycaster.intersectObjects(this.cadHandleMeshes, false);
          if (hHits.length && typeof hHits[0].object.userData.cadIdx === 'number') {
            this.draggingHandleIdx = hHits[0].object.userData.cadIdx;
            this.controls.enabled = false;
            dom.style.cursor = 'grabbing';
            e.stopImmediatePropagation();
            return;
          }
        }
      }, true);

      dom.addEventListener('pointerup', (e) => {
        if (this.draggingHandleIdx >= 0) {
          this.draggingHandleIdx = -1;
          this.controls.enabled = true;
          this._hideCadCursorBadge();
          dom.style.cursor = '';
          this._downPos = null;
          return;
        }
        if (!this._downPos) return;
        const moved = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
        this._downPos = null;
        if (moved > 7 || e.button !== 0) return; // orbit drag, not a click
        if (!updatePointer(e)) return;

        // CAD Floor Draw Mode: place next wall vertex!
        if (this.cadDrawMode) {
          const raw = intersectFloorMm();
          if (!raw) return;
          if (this.cadDraftPts.length === 0) {
            const ex = (this.cadAllowSnapExisting && this.lastModel && this.lastModel.cfg && Array.isArray(this.lastModel.cfg.cadWallPts))
              ? this.lastModel.cfg.cadWallPts : null;
            if (ex && ex.length >= 2) {
              const dStart = Math.hypot(raw[0] - ex[0][0], raw[1] - ex[0][1]);
              const dEnd   = Math.hypot(raw[0] - ex[ex.length - 1][0], raw[1] - ex[ex.length - 1][1]);
              if (dStart < 280 && dStart <= dEnd) {
                this.cadDraftPts = ex.map(p => [p[0], p[1]]);
                this.cadExtendMode = 'prepend';
                this.cadTypedLen = '';
                this._renderCadDrawPreview();
                return;
              } else if (dEnd < 280) {
                this.cadDraftPts = ex.map(p => [p[0], p[1]]);
                this.cadExtendMode = 'append';
                this.cadTypedLen = '';
                this._renderCadDrawPreview();
                return;
              }
            }
            this.cadExtendMode = 'new';
            this.cadDraftPts = [raw];
            this.cadTypedLen = '';
            this._renderCadDrawPreview();
            return;
          }
          const anchor = this.cadExtendMode === 'prepend' ? this.cadDraftPts[0] : this.cadDraftPts[this.cadDraftPts.length - 1];
          const pt = snapCadPoint(raw, anchor);
          if (Math.hypot(pt[0] - anchor[0], pt[1] - anchor[1]) >= 120) {
            if (this.cadExtendMode === 'prepend') this.cadDraftPts.unshift(pt);
            else this.cadDraftPts.push(pt);
            this.cadTypedLen = '';
            this._renderCadDrawPreview();
            if (this.cadDraftPts.length >= 2) {
              this.onCadPtsChange(this.cadDraftPts.map(p => [p[0], p[1]]), false);
            }
          }
          return;
        }

        if (this.floorControlMeshes.length === 0) return;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const fHits = this.raycaster.intersectObjects(this.floorControlMeshes, false);
        if (fHits.length && fHits[0].object && fHits[0].object.userData && fHits[0].object.userData.turnDir) {
          this.onSelectTurnDir(fHits[0].object.userData.turnDir);
        }
      });

      dom.addEventListener('dblclick', () => {
        if (this.cadDrawMode) this.finishCadDraw();
      });

      dom.addEventListener('contextmenu', (e) => {
        if (this.cadDrawMode) { e.preventDefault(); this.finishCadDraw(); }
      });

      dom.addEventListener('pointerleave', () => {
        this._downPos = null;
        this._setFloorHover(null);
        this._clearHover();
        if (this.draggingHandleIdx < 0) this._hideCadCursorBadge();
      });

      // AutoCAD Direct Distance Entry on keyboard while drawing on the 3D floor!
      window.addEventListener('keydown', (e) => {
        if (!this.cadDrawMode) return;
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (e.key === 'Escape') {
          e.preventDefault();
          this.finishCadDraw();
        } else if (e.key === 'Backspace') {
          if (this.cadTypedLen.length > 0) {
            e.preventDefault();
            this.cadTypedLen = this.cadTypedLen.slice(0, -1);
          } else if (this.cadDraftPts.length > 0) {
            e.preventDefault();
            this.undoCadPoint();
          }
        } else if (/^[0-9]$/.test(e.key)) {
          if (this.cadTypedLen.length < 5) {
            this.cadTypedLen += e.key;
            if (this._cadCursorEl && this._cadCursorEl.style.display !== 'none') {
              this._cadCursorEl.innerHTML = `Upiši duljinu: <strong>${this.cadTypedLen} mm</strong> · Enter za potvrdu`;
            }
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (this.cadTypedLen.length > 0) {
            const len = Number(this.cadTypedLen);
            this.cadTypedLen = '';
            if (len >= 200 && len <= 12000) this.addCadPointAtDistance(len);
          } else {
            this.finishCadDraw();
          }
        }
      });
    }

    setCadDrawMode(active, clearExisting = false) {
      this.cadDrawMode = !!active;
      this.cadTypedLen = '';
      if (this.cadDrawMode) {
        this._clearHover();
        this._disposeGroup(this.floorCtrlGroup);
        this.floorControlMeshes = [];
        this.hoveredFloorMesh = null;
        this.cadDraftPts = [];
        this.cadExtendMode = 'new';
        this.cadAllowSnapExisting = !clearExisting;
        this.cadCursorPt = null;
        this._renderCadDrawPreview();
        if (this.renderer && this.renderer.domElement) this.renderer.domElement.style.cursor = 'crosshair';
      } else {
        this._disposeGroup(this.cadPreviewGroup);
        this._hideCadCursorBadge();
        if (this.renderer && this.renderer.domElement) this.renderer.domElement.style.cursor = '';
        if (this.lastModel) this._buildFloorTurnArrows(this.lastModel.metrics, this.lastModel.cfg);
      }
      this.onCadDrawModeChange(this.cadDrawMode);
    }

    setCadSnapMode(mode) {
      this.cadSnapMode = ['ortho90', 'snap45', 'free'].includes(mode) ? mode : 'ortho90';
    }

    undoCadPoint() {
      if (this.cadDrawMode) {
        if (this.cadDraftPts.length > 0) {
          if (this.cadExtendMode === 'prepend') this.cadDraftPts.shift();
          else this.cadDraftPts.pop();
          this._renderCadDrawPreview();
          if (this.cadDraftPts.length >= 2) this.onCadPtsChange(this.cadDraftPts.map(p => [p[0], p[1]]), false);
        }
      } else if (this.lastModel && this.lastModel.cfg && Array.isArray(this.lastModel.cfg.cadWallPts) && this.lastModel.cfg.cadWallPts.length > 2) {
        const nextPts = this.lastModel.cfg.cadWallPts.slice(0, -1).map(p => [p[0], p[1]]);
        this.onCadPtsChange(nextPts, false);
      }
    }

    addCadPointAtDistance(distMm) {
      const pts = (this.cadDrawMode && this.cadDraftPts.length > 0)
        ? this.cadDraftPts
        : ((this.lastModel && this.lastModel.cfg.cadWallPts) ? this.lastModel.cfg.cadWallPts.map(p => [p[0], p[1]]) : []);
      if (pts.length === 0) {
        const start = [-Math.round(distMm / 2), 0];
        const end = [Math.round(distMm / 2), 0];
        if (this.cadDrawMode) this.cadDraftPts = [start, end];
        this.onCadPtsChange([start, end], false);
        this._renderCadDrawPreview();
        return;
      }
      const isPre = this.cadDrawMode && this.cadExtendMode === 'prepend';
      const anchor = isPre ? pts[0] : pts[pts.length - 1];
      let dir = [1, 0];
      if (this.cadCursorPt && Math.hypot(this.cadCursorPt[0] - anchor[0], this.cadCursorPt[1] - anchor[1]) > 20) {
        const dx = this.cadCursorPt[0] - anchor[0], dz = this.cadCursorPt[1] - anchor[1];
        const l = Math.hypot(dx, dz);
        dir = [dx / l, dz / l];
      } else if (pts.length >= 2) {
        const prev = isPre ? pts[1] : pts[pts.length - 2];
        const dx = anchor[0] - prev[0], dz = anchor[1] - prev[1];
        const l = Math.hypot(dx, dz) || 1;
        dir = [-dz / l, dx / l];
      }
      const nextPt = [Math.round(anchor[0] + dir[0] * distMm), Math.round(anchor[1] + dir[1] * distMm)];
      if (isPre) pts.unshift(nextPt); else pts.push(nextPt);
      if (this.cadDrawMode) this.cadDraftPts = pts;
      this._renderCadDrawPreview();
      if (pts.length >= 2) this.onCadPtsChange(pts.map(p => [p[0], p[1]]), false);
    }

    finishCadDraw() {
      if (!this.cadDrawMode) return;
      const finalPts = this.cadDraftPts.slice();
      this.setCadDrawMode(false, false);
      if (finalPts.length >= 2) {
        this.onCadPtsChange(finalPts, true);
      }
    }

    _showCadCursorBadge(px, py, anchor, cur, customHint = '') {
      if (!this._cadCursorEl || !cur) return;
      this._cadCursorEl.style.display = 'block';
      this._cadCursorEl.style.left = `${Math.min((this.container.clientWidth || 600) - 220, Math.max(12, px + 16))}px`;
      this._cadCursorEl.style.top = `${Math.max(48, py - 34)}px`;
      if (this.cadTypedLen.length > 0) {
        this._cadCursorEl.innerHTML = `Duljina: <strong>${this.cadTypedLen} mm</strong> · Enter`;
      } else if (anchor) {
        const dx = cur[0] - anchor[0], dz = cur[1] - anchor[1];
        const len = Math.round(Math.hypot(dx, dz));
        let angDeg = Math.round((Math.atan2(-dz, dx) * 180) / Math.PI);
        if (angDeg < 0) angDeg += 360;
        const snapLbl = this.cadSnapMode === 'ortho90' ? '90°' : (this.cadSnapMode === 'snap45' ? '45°' : 'Slob.');
        this._cadCursorEl.innerHTML = `<strong>L = ${len} mm</strong> · ${angDeg}° <span style="opacity:.7">(${snapLbl} · upiši mm)</span>`;
      } else {
        this._cadCursorEl.innerHTML = customHint || `Klikni na estrih za početak zida (P1)`;
      }
    }

    _hideCadCursorBadge() {
      if (this._cadCursorEl) this._cadCursorEl.style.display = 'none';
    }

    _renderCadDrawPreview() {
      this._disposeGroup(this.cadPreviewGroup);
      if (!this.cadDrawMode) return;
      const isPre = this.cadExtendMode === 'prepend';
      const pts = this.cadDraftPts.slice();
      if (this.cadCursorPt) {
        if (isPre) pts.unshift(this.cadCursorPt);
        else pts.push(this.cadCursorPt);
      }
      if (pts.length === 0) return;

      const yG = 0.018;
      // Glowing gold wall polyline preview
      if (pts.length >= 2) {
        const v3 = pts.map(p => new THREE.Vector3(p[0] * SCALE, yG, p[1] * SCALE));
        const lineMat = new THREE.LineBasicMaterial({ color: 0xf5d469 });
        this.cadPreviewGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(v3), lineMat));

        // Translucent stair-width W footprint preview along the active rubberband segment!
        const W = ((this.lastModel && this.lastModel.cfg.totalWidth) || 1000) * SCALE;
        const sideSign = (this.lastModel && this.lastModel.cfg.cadWallSide === 'left') ? -1 : 1;
        const pA = isPre ? pts[0] : pts[pts.length - 2];
        const pB = isPre ? pts[1] : pts[pts.length - 1];
        const dx = (pB[0] - pA[0]) * SCALE, dz = (pB[1] - pA[1]) * SCALE;
        const len = Math.hypot(dx, dz);
        if (len > 0.08) {
          const tx = dx / len, tz = dz / len;
          const sh = new THREE.Shape();
          sh.moveTo(0, 0); sh.lineTo(len, 0); sh.lineTo(len, -W); sh.lineTo(0, -W); sh.closePath();
          const g = new THREE.ShapeGeometry(sh);
          g.rotateX(-Math.PI / 2);
          // Rotate local +X -> (tx, tz) and local +Z -> (nx, nz)
          const fpMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
          const fp = new THREE.Mesh(g, fpMat);
          fp.position.set(pA[0] * SCALE, yG - 0.003, pA[1] * SCALE);
          fp.rotation.y = -Math.atan2(tz, tx);
          if (sideSign < 0) fp.scale.z = -1;
          this.cadPreviewGroup.add(fp);
        }
      }
      // Crisp floor markers for every drafted vertex (Start P1 in emerald green, others in gold!)
      const pinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.016, 20);
      const startMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
      const pinMat = new THREE.MeshBasicMaterial({ color: 0xf7df8b });
      pts.forEach((p, idx) => {
        const m = new THREE.Mesh(pinGeo, idx === 0 ? startMat : pinMat);
        m.position.set(p[0] * SCALE, yG, p[1] * SCALE);
        const isCursor = this.cadCursorPt && (isPre ? idx === 0 : idx === pts.length - 1);
        if (isCursor) m.scale.set(0.88, 1, 0.88);
        this.cadPreviewGroup.add(m);
      });
    }

    _buildCadFloorOverlay(cad) {
      this._disposeGroup(this.cadSketchGroup);
      this.cadHandleMeshes = [];
      const refPts = (cad && cad.drawnPts && cad.drawnPts.length >= 2) ? cad.drawnPts : (cad && cad.wallPts);
      if (!refPts || refPts.length < 2) return;

      const yLine = 0.014;
      // Crisp drawn reference wall polyline on the grey estrih floor!
      const v3 = refPts.map(p => new THREE.Vector3(p[0] * SCALE, yLine, p[1] * SCALE));
      const wallLineMat = new THREE.LineBasicMaterial({ color: 0xe5c870 });
      this.cadSketchGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(v3), wallLineMat));

      // Draggable 3D vertex handle pins on the estrih floor (P1 Start = Emerald Green, P2..Pn = Gold!)
      const ringGeo = new THREE.RingGeometry(0.075, 0.115, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x131c1a, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const pinGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.022, 24);
      const startPinMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
      const pinMat = new THREE.MeshBasicMaterial({ color: 0xf0d27a });

      refPts.forEach((pt, idx) => {
        const x = pt[0] * SCALE, z = pt[1] * SCALE;
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(x, yLine - 0.002, z);
        this.cadSketchGroup.add(ring);

        const pin = new THREE.Mesh(pinGeo, idx === 0 ? startPinMat : pinMat);
        pin.position.set(x, yLine + 0.006, z);
        pin.userData = { cadIdx: idx };
        this.cadSketchGroup.add(pin);
        this.cadHandleMeshes.push(pin);
      });
    }

    _setFloorHover(mesh) {
      if (this.hoveredFloorMesh && this.hoveredFloorMesh.userData) {
        const ud = this.hoveredFloorMesh.userData;
        this.hoveredFloorMesh.material.map = this._getFloorArrowTexture(ud.shape, ud.turnDir, ud.isActive ? 'active' : 'idle');
        this.hoveredFloorMesh.material.needsUpdate = true;
      }
      this.hoveredFloorMesh = mesh || null;
      if (this.hoveredFloorMesh && this.hoveredFloorMesh.userData) {
        const ud = this.hoveredFloorMesh.userData;
        this.hoveredFloorMesh.material.map = this._getFloorArrowTexture(ud.shape, ud.turnDir, ud.isActive ? 'active' : 'hover');
        this.hoveredFloorMesh.material.needsUpdate = true;
      } else if (!this.hoveredItem && this.renderer && this.renderer.domElement) {
        this.renderer.domElement.style.cursor = '';
      }
    }

    _getFloorArrowTexture(shape, dir, mode) {
      const key = `${shape}_${dir}_${mode}`;
      if (this._floorArrowTexCache[key]) return this._floorArrowTexCache[key];

      const S = 512;
      const c = document.createElement('canvas');
      c.width = c.height = S;
      const ctx = c.getContext('2d');

      const isActive = mode === 'active';
      const isHover = mode === 'hover';

      // Architectural rounded floor pad painted cleanly onto the grey estrih floor
      ctx.fillStyle = isActive
        ? 'rgba(16, 26, 24, 0.84)'
        : (isHover ? 'rgba(22, 36, 33, 0.88)' : 'rgba(24, 32, 34, 0.42)');
      ctx.strokeStyle = isActive
        ? '#e5c870'
        : (isHover ? '#f6de8a' : 'rgba(245, 248, 250, 0.72)');
      ctx.lineWidth = isActive ? 14 : (isHover ? 15 : 9);
      ctx.beginPath();
      ctx.roundRect(22, 22, S - 44, S - 44, 58);
      ctx.fill();
      ctx.stroke();

      // Subtle inner accent ring when active
      if (isActive) {
        ctx.strokeStyle = 'rgba(229, 200, 112, 0.30)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(40, 40, S - 80, S - 80, 44);
        ctx.stroke();
      }

      // Bold curved architectural directional arrow
      const col = isActive ? '#f0d684' : (isHover ? '#fff0b8' : '#f4f7f9');
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 34;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawArrowHead = (x, y, ang, sz) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(sz, 0);
        ctx.lineTo(-sz * 0.72, -sz * 0.76);
        ctx.lineTo(-sz * 0.38, 0);
        ctx.lineTo(-sz * 0.72, sz * 0.76);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      if (shape === 'custom_cad') {
        // Double-sided CAD wall flip icon: dashed gold wall line in center + bold arrow pointing to the other side!
        ctx.save();
        ctx.strokeStyle = '#e5c870';
        ctx.lineWidth = 10;
        ctx.setLineDash([22, 14]);
        ctx.beginPath();
        ctx.moveTo(256, 86);
        ctx.lineTo(256, 354);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = isHover ? '#ffffff' : '#f5dfa0';
        ctx.fillStyle = isHover ? '#ffffff' : '#f5dfa0';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        // Arrow across the wall line
        ctx.beginPath();
        ctx.moveTo(148, 220);
        ctx.lineTo(364, 220);
        ctx.stroke();
        drawArrowHead(112, 220, Math.PI, 42);
        drawArrowHead(400, 220, 0, 42);
      } else if (shape === 'l_shaped') {
        if (dir === 'left') {
          ctx.beginPath();
          ctx.moveTo(334, 344);
          ctx.lineTo(334, 212);
          ctx.quadraticCurveTo(334, 152, 274, 152);
          ctx.lineTo(176, 152);
          ctx.stroke();
          drawArrowHead(138, 152, Math.PI, 48);
        } else {
          ctx.beginPath();
          ctx.moveTo(178, 344);
          ctx.lineTo(178, 212);
          ctx.quadraticCurveTo(178, 152, 238, 152);
          ctx.lineTo(336, 152);
          ctx.stroke();
          drawArrowHead(374, 152, 0, 48);
        }
      } else {
        // U-shaped 180° return arrow
        if (dir === 'left') {
          ctx.beginPath();
          ctx.moveTo(342, 342);
          ctx.lineTo(342, 210);
          ctx.arc(256, 210, 86, 0, Math.PI, true);
          ctx.lineTo(170, 304);
          ctx.stroke();
          drawArrowHead(170, 344, Math.PI / 2, 46);
        } else {
          ctx.beginPath();
          ctx.moveTo(170, 342);
          ctx.lineTo(170, 210);
          ctx.arc(256, 210, 86, Math.PI, 0, false);
          ctx.lineTo(342, 304);
          ctx.stroke();
          drawArrowHead(342, 344, Math.PI / 2, 46);
        }
      }

      // Crisp architectural stencil label at bottom of floor pad
      const label = shape === 'custom_cad'
        ? (dir === 'left' ? '⇄ NA LIJEVO' : '⇄ NA DESNO')
        : (shape === 'l_shaped'
            ? (dir === 'left' ? 'LIJEVO 90°' : 'DESNO 90°')
            : (dir === 'left' ? 'LIJEVO 180°' : 'DESNO 180°'));
      ctx.fillStyle = isActive ? '#f5dfa0' : (isHover ? '#ffffff' : 'rgba(244, 247, 249, 0.92)');
      ctx.font = '800 44px Segoe UI, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, S / 2, 434);

      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace && 'colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      const maxAniso = Math.min(8, (this.renderer.capabilities && this.renderer.capabilities.getMaxAnisotropy) ? this.renderer.capabilities.getMaxAnisotropy() : 4);
      tex.anisotropy = maxAniso;
      this._floorArrowTexCache[key] = tex;
      return tex;
    }

    _buildFloorTurnArrows(m, cfg) {
      this._disposeGroup(this.floorCtrlGroup);
      this.floorControlMeshes = [];
      this.hoveredFloorMesh = null;

      // In Custom CAD mode (when not actively sketching), place a clickable 3D floor pad right on the opposite side of segment 1!
      if (m.shape === 'custom_cad' && this.lastModel && this.lastModel.customCad && !this.cadDrawMode) {
        const cad = this.lastModel.customCad;
        const refPts = cad.drawnPts || cad.wallPts;
        const lg0 = cad.legs && cad.legs[0];
        if (!lg0 || !refPts || refPts.length < 2) return;
        const a = refPts[0], b = refPts[1];
        const mx = (a[0] + b[0]) * 0.5 * SCALE;
        const mz = (a[1] + b[1]) * 0.5 * SCALE;
        const inN = lg0.inwardNorm || lg0.norm;
        // Place pad cleanly on the EMPTY side of drawn line 1 (-inN) so user clicks the empty side to flip stairs over!
        const offM = 0.62;
        const px = mx - inN[0] * offM;
        const pz = mz - inN[1] * offM;
        const curSide = lg0.segSide || cfg.cadWallSide;
        const targetSide = curSide === 'left' ? 'right' : 'left';
        const tex = this._getFloorArrowTexture('custom_cad', targetSide, 'idle');
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.94, depthWrite: false });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(px, 0.009, pz);
        mesh.userData = { shape: 'custom_cad', turnDir: targetSide, isActive: false };
        this.floorCtrlGroup.add(mesh);
        this.floorControlMeshes.push(mesh);
        return;
      }

      if (m.shape !== 'l_shaped' && m.shape !== 'u_shaped') return;

      const A = m.planLengthA * SCALE;
      const B = m.planDepthB * SCALE;
      const activeDir = m.shape === 'l_shaped'
        ? (cfg.flipLR ? 'left' : 'right')
        : (cfg.flipLR ? 'right' : 'left');

      // Consistent sunlit estrih floor zone right in open floor beside stairs (completely clear of stairs & bottom toolbar!)
      const padSize = 0.62;
      const gap = 0.12;
      const cx = m.shape === 'l_shaped' ? (A * 0.36) : (A * 0.32);
      const cz = m.shape === 'l_shaped' ? (B / 2 + 0.34) : (B / 2 + 0.38);
      const yPad = 0.008;

      for (const dir of ['left', 'right']) {
        const isActive = (dir === activeDir);
        const tex = this._getFloorArrowTexture(m.shape, dir, isActive ? 'active' : 'idle');
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(padSize, padSize), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(cx + (dir === 'left' ? -(padSize / 2 + gap / 2) : (padSize / 2 + gap / 2)), yPad, cz);
        mesh.renderOrder = 5;
        mesh.userData = { shape: m.shape, turnDir: dir, isActive };
        this.floorCtrlGroup.add(mesh);
        this.floorControlMeshes.push(mesh);
      }
    }

    _registerHoverable(rootObj, partInfo) {
      if (!rootObj || !partInfo) return;
      const meshes = [];
      rootObj.traverse((child) => {
        if (child.isMesh && !child.userData.isSeamMarker) {
          meshes.push({ mesh: child, baseMat: child.material });
        }
      });
      if (meshes.length === 0) return;
      const item = { rootObj, meshes, partInfo };
      for (const entry of meshes) {
        entry.mesh.userData.hoverItem = item;
        this.hoverMeshes.push(entry.mesh);
      }
      this.hoverItems.push(item);
    }

    _checkHover(clientPos) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hoverMeshes, false);
      let hitItem = null;
      for (let i = 0; i < hits.length; i++) {
        const it = hits[i].object && hits[i].object.userData && hits[i].object.userData.hoverItem;
        if (it) { hitItem = it; break; }
      }
      if (hitItem !== this.hoveredItem) {
        if (this.hoveredItem) {
          for (const entry of this.hoveredItem.meshes) {
            entry.mesh.material = entry.baseMat;
          }
        }
        this.hoveredItem = hitItem;
        if (this.hoveredItem) {
          this.matHighlight.wireframe = this.wireframe;
          for (const entry of this.hoveredItem.meshes) {
            entry.mesh.material = this.matHighlight;
          }
          this.renderer.domElement.style.cursor = 'pointer';
        } else {
          this.renderer.domElement.style.cursor = '';
        }
      }
      if (this.hoveredItem) {
        this.onHoverPart(this.hoveredItem.partInfo, clientPos);
      } else {
        this.onHoverPart(null, null);
      }
    }

    _clearHover() {
      if (this.hoveredItem) {
        for (const entry of this.hoveredItem.meshes) {
          entry.mesh.material = entry.baseMat;
        }
        this.hoveredItem = null;
      }
      if (this.renderer && this.renderer.domElement) {
        this.renderer.domElement.style.cursor = '';
      }
      this.onHoverPart(null, null);
    }

    setHighlightParts(enabled) {
      this.highlightParts = !!enabled;
      if (!this.highlightParts) this._clearHover();
    }

    _buildFloorGrid() {
      if (this.gridHelper) { this.scene.remove(this.gridHelper); this.gridHelper.geometry && this.gridHelper.geometry.dispose(); }
      if (this.shadowPlane) { this.scene.remove(this.shadowPlane); this.shadowPlane.geometry && this.shadowPlane.geometry.dispose(); this.shadowPlane.material && this.shadowPlane.material.dispose(); }
      const isLight = this.theme === 'light';

      // Authentic Grey Raw Cement Screed ("Sivi Estrih") Floor receiving crisp sunlit shadows!
      const tex = this._ensureTextures();
      const floorMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xb4bcc5 : 0x9ca5af,
        map: tex.floorConcrete,
        bumpMap: tex.floorBump,
        bumpScale: 0.008,
        roughness: 0.93,
        metalness: 0.01,
        envMapIntensity: isLight ? 0.28 : 0.24,
      });
      this.shadowPlane = new THREE.Mesh(new THREE.CircleGeometry(18, 64), floorMat);
      this.shadowPlane.rotation.x = -Math.PI / 2;
      this.shadowPlane.position.y = -0.002;
      this.shadowPlane.receiveShadow = true;
      this.scene.add(this.shadowPlane);

      // Subtle architectural control-joint grid floating 1mm above grey estrih floor
      this.gridHelper = new THREE.GridHelper(18, 18, isLight ? 0x767c82 : 0x646b72, isLight ? 0x949ba2 : 0x80878f);
      this.gridHelper.position.y = -0.0005;
      if (this.gridHelper.material) {
        this.gridHelper.material.transparent = true;
        this.gridHelper.material.opacity = isLight ? 0.22 : 0.20;
      }
      this.scene.add(this.gridHelper);
    }

    setTheme(theme) {
      this.theme = theme;
      const isLight = theme === 'light';
      const fogHex = isLight ? 0xdde2e6 : 0xcfd5db;
      this.scene.fog = new THREE.FogExp2(fogHex, isLight ? 0.014 : 0.015);
      this.ambientLight.intensity = isLight ? 0.18 : 0.14;
      this.hemiLight.intensity = isLight ? 0.48 : 0.44;
      this.keyLight.intensity = isLight ? 1.52 : 1.48;
      this._buildStudioSky();
      this._buildStudioEnvironment();
      this._buildFloorGrid();
      if (this.lastModel) this.updateModel(this.lastModel, false);
    }

    setExplode(val) {
      this.explodeAmount = val;
      for (const node of this.partNodes) {
        node.obj.position.set(
          node.basePos.x + node.explodeVec.x * val,
          node.basePos.y + node.explodeVec.y * val,
          node.basePos.z + node.explodeVec.z * val
        );
      }
    }

    setWireframe(enabled) {
      this.wireframe = !!enabled;
      if (this.matHighlight) this.matHighlight.wireframe = this.wireframe;
      this.stairsGroup.traverse(obj => {
        if (obj.isMesh && obj.material) obj.material.wireframe = this.wireframe;
      });
    }

    setShowDimensions(show) {
      this.showDimensions = !!show;
      this.dimGroup.visible = this.showDimensions;
      if (this.dimOverlayEl) this.dimOverlayEl.style.display = this.showDimensions ? 'block' : 'none';
      if (!this.showDimensions) this._closeDimEditor();
    }

    _closeDimEditor() {
      if (!this.activeDimKey) return;
      const node = this._dimNodes[this.activeDimKey];
      if (node && node.wrap) node.wrap.classList.remove('editing');
      this.activeDimKey = null;
    }

    _openDimEditor(key) {
      if (this.activeDimKey && this.activeDimKey !== key) this._closeDimEditor();
      const node = this._dimNodes[key];
      if (!node) return;
      this.activeDimKey = key;
      node.wrap.classList.add('editing');
      node.inpEl.value = Math.round(node.spec.value);
      node.rngEl.value = Math.max(node.spec.min, Math.min(node.spec.max, Math.round(node.spec.value)));
      setTimeout(() => {
        try { node.inpEl.focus(); node.inpEl.select(); } catch (_) {}
      }, 20);
    }

    _syncDimOverlays(specs) {
      if (!this.dimOverlayEl) return;
      const activeKeys = new Set(specs.map(s => s.key));
      // Remove stale dimension badges from previous shape
      for (const k of Object.keys(this._dimNodes)) {
        if (!activeKeys.has(k)) {
          if (this.activeDimKey === k) this.activeDimKey = null;
          if (this._dimNodes[k].wrap && this._dimNodes[k].wrap.parentNode) {
            this._dimNodes[k].wrap.parentNode.removeChild(this._dimNodes[k].wrap);
          }
          delete this._dimNodes[k];
        }
      }

      for (const sp of specs) {
        let node = this._dimNodes[sp.key];
        if (!node) {
          const wrap = document.createElement('div');
          wrap.className = 'dim3d-node';
          wrap.dataset.dimKey = sp.key;

          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = 'dim3d-pill';
          pill.title = `${sp.title} — klikni za izmjenu direktno u 3D prikazu`;

          const pop = document.createElement('div');
          pop.className = 'dim3d-pop';
          pop.innerHTML = `
            <div class="dim3d-pop-head">
              <span class="dim3d-pop-title"></span>
              <button type="button" class="dim3d-pop-close" title="Zatvori">✕</button>
            </div>
            <div class="dim3d-pop-row">
              <button type="button" class="dim3d-step" data-delta="-50">−50</button>
              <div class="dim3d-inp-wrap">
                <input type="number" class="dim3d-inp" />
                <span>mm</span>
              </div>
              <button type="button" class="dim3d-step" data-delta="50">+50</button>
            </div>
            <input type="range" class="dim3d-rng" />
          `;

          const titleEl = pop.querySelector('.dim3d-pop-title');
          const closeBtn = pop.querySelector('.dim3d-pop-close');
          const inpEl = pop.querySelector('.dim3d-inp');
          const rngEl = pop.querySelector('.dim3d-rng');

          // Prevent OrbitControls from stealing clicks/drags/wheel inside 3D dimension editor!
          const stopAll = (ev) => ev.stopPropagation();
          wrap.addEventListener('pointerdown', stopAll);
          wrap.addEventListener('pointermove', stopAll);
          wrap.addEventListener('pointerup', stopAll);
          wrap.addEventListener('wheel', stopAll, { passive: true });

          pill.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (this.activeDimKey === sp.key) this._closeDimEditor();
            else this._openDimEditor(sp.key);
          });
          closeBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this._closeDimEditor();
          });

          const emitVal = (rawVal, syncInp, syncRng) => {
            const cur = this._dimNodes[sp.key];
            if (!cur) return;
            const v = Math.round(Number(rawVal));
            if (!Number.isFinite(v)) return;
            const clamped = Math.max(cur.spec.min, Math.min(cur.spec.max, v));
            if (syncInp) inpEl.value = clamped;
            if (syncRng) rngEl.value = clamped;
            this.onEditDimension(sp.key, clamped);
          };

          rngEl.addEventListener('input', () => emitVal(rngEl.value, true, false));
          inpEl.addEventListener('input', () => {
            const raw = Number(inpEl.value);
            const cur = this._dimNodes[sp.key];
            if (!cur || !Number.isFinite(raw)) return;
            if (raw >= cur.spec.min && raw <= cur.spec.max) emitVal(raw, false, true);
          });
          inpEl.addEventListener('change', () => emitVal(inpEl.value, true, true));
          inpEl.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') { emitVal(inpEl.value, true, true); this._closeDimEditor(); }
            else if (ev.key === 'Escape') { this._closeDimEditor(); }
          });
          pop.querySelectorAll('.dim3d-step').forEach(btn => {
            btn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const cur = this._dimNodes[sp.key];
              if (!cur) return;
              const stepAmt = ev.shiftKey ? (Number(btn.dataset.delta) > 0 ? 10 : -10) : Number(btn.dataset.delta);
              emitVal((Number(inpEl.value) || cur.spec.value) + stepAmt, true, true);
            });
          });

          const roleRow = document.createElement('div');
          roleRow.className = 'dim3d-role-row';
          roleRow.style.display = 'none';
          roleRow.innerHTML = `
            <button type="button" class="dim3d-role-btn" data-role="outer">Vanjska</button>
            <button type="button" class="dim3d-role-btn" data-role="inner">Unutarnja</button>
          `;
          roleRow.querySelectorAll('.dim3d-role-btn').forEach(btn => {
            btn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              const cur = this._dimNodes[sp.key];
              if (!cur || typeof cur.spec.segIdx !== 'number') return;
              this.onEditDimension(`cadRole_${cur.spec.segIdx}`, btn.dataset.role);
            });
          });
          pop.appendChild(roleRow);

          wrap.appendChild(pill);
          wrap.appendChild(pop);
          this.dimOverlayEl.appendChild(wrap);
          node = { wrap, pill, pop, titleEl, inpEl, rngEl, roleRow, spec: sp, pos3d: sp.pos3d.clone() };
          this._dimNodes[sp.key] = node;
        }

        node.spec = sp;
        node.pos3d.copy(sp.pos3d);
        const roleTag = sp.cadRole ? `<em class="dim3d-tag ${sp.cadRole === 'outer' ? 'is-outer' : 'is-inner'}">${sp.cadRole === 'outer' ? 'Vanj.' : 'Unut.'}</em>` : '';
        node.pill.innerHTML = `<span>${sp.prefix} = <strong>${Math.round(sp.value)}</strong> mm</span>${roleTag}<i class="dim3d-pen">✎</i>`;
        if (node.roleRow) {
          if (sp.cadRole) {
            node.roleRow.style.display = 'grid';
            node.roleRow.querySelectorAll('.dim3d-role-btn').forEach(b => b.classList.toggle('active', b.dataset.role === sp.cadRole));
          } else {
            node.roleRow.style.display = 'none';
          }
        }
        node.titleEl.textContent = sp.title;
        node.inpEl.min = sp.min; node.inpEl.max = sp.max; node.inpEl.step = sp.step;
        node.rngEl.min = sp.min; node.rngEl.max = sp.max; node.rngEl.step = sp.step;
        if (document.activeElement !== node.inpEl) node.inpEl.value = Math.round(sp.value);
        if (document.activeElement !== node.rngEl) node.rngEl.value = Math.max(sp.min, Math.min(sp.max, Math.round(sp.value)));
      }
      this._updateDimOverlayPositions();
    }

    _updateDimOverlayPositions() {
      if (!this.dimOverlayEl || !this.camera || !this.renderer) return;
      if (!this.showDimensions) {
        this.dimOverlayEl.style.display = 'none';
        return;
      }
      this.dimOverlayEl.style.display = 'block';
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;
      for (const k of Object.keys(this._dimNodes)) {
        const node = this._dimNodes[k];
        const v = this._projVec.copy(node.pos3d).project(this.camera);
        if (v.z > 1 || v.z < -1) {
          node.wrap.style.display = 'none';
          continue;
        }
        node.wrap.style.display = 'block';
        let sx = (v.x * 0.5 + 0.5) * w;
        let sy = (-v.y * 0.5 + 0.5) * h;
        // Keep badges cleanly inside viewport bounds (below top HUD & above bottom toolbar!)
        const isEditing = this.activeDimKey === k;
        const padX = isEditing ? 118 : 62;
        const padTop = isEditing ? 132 : 56;
        const padBot = isEditing ? 118 : 114;
        sx = Math.max(padX, Math.min(w - padX, sx));
        sy = Math.max(padTop, Math.min(h - padBot, sy));
        node.wrap.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    }
    setShowSlabs(show) { this.showSlabs = !!show; this.envGroup.visible = this.showSlabs; }
    setShowTreads(show) {
      this.showTreads = !!show;
      if (this.lastModel) this.updateModel(this.lastModel, false);
    }

    _disposeGroup(grp) {
      const keepMat = this.matHighlight;
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
        ch.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material !== keepMat) {
            if (Array.isArray(o.material)) o.material.forEach(m => { if (m !== keepMat) m.dispose(); });
            else o.material.dispose();
          }
        });
      }
    }

    _makeCheckeredTexture(baseHex) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      const col = new THREE.Color(baseHex);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let y = 0; y < 128; y += 32) {
        for (let x = 0; x < 128; x += 32) {
          ctx.save();
          ctx.translate(x + 16, y + 16);
          ctx.rotate(((x + y) / 32) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 3);
      return tex;
    }

    _makeTextSprite(text, bg = '#131c1a', border = '#c4a464', fg = '#f0e2be') {
      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 84;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg; ctx.strokeStyle = border; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(6, 6, 308, 72, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = fg; ctx.font = 'bold 30px Segoe UI, Inter, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 160, 44);
      const tex = new THREE.CanvasTexture(canvas);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(0.85, 0.22, 1);
      sp.renderOrder = 999;
      return sp;
    }

    /**
     * Build a TRUE SOLID extruded 2-bend Inverted-U sheet metal tread (exact SolidWorks Convert-Solid5)
     * with real wall thickness `t` and real circular R6 inner / (R6+t) outer bend fillets!
     */
    _buildTreadGroup(fl, m, cfg, mats) {
      const grp = new THREE.Group();
      const plateD = fl.treadPlateDepth * SCALE;
      const nos = (m.treadNosing || 0) * SCALE;
      // Keep tread strictly inside the inner face of the 4/5/6 mm L-stringers (0.4 mm visual clearance prevents any Z-fighting!)
      const w = Math.max(0.1, (m.clearWidth - 0.5) * SCALE);
      const t = m.thickness * SCALE;
      const lipH = m.stepFrontLip * SCALE;
      const rIn = Math.min(m.bendRadius * SCALE, lipH * 0.4, plateD * 0.2);
      const rOut = rIn + t;
      const tabD = m.tabDepth * SCALE;
      const tabL = m.tabLength * SCALE;

      // Cross-section in XY plane: x from xF (-nos) to xB (fl.going), top surface at y = 0, bent down to -lipH
      const xF = -nos;
      const xB = plateD - nos;
      const shape = new THREE.Shape();
      // Start at bottom-outer of front flange
      shape.moveTo(xF, -lipH);
      shape.lineTo(xF, -rOut);
      shape.absarc(xF + rOut, -rOut, rOut, Math.PI, Math.PI / 2, true);
      shape.lineTo(xB - rOut, 0);
      shape.absarc(xB - rOut, -rOut, rOut, Math.PI / 2, 0, true);
      shape.lineTo(xB, -lipH);
      // Inner contour back to front
      shape.lineTo(xB - t, -lipH);
      shape.lineTo(xB - t, -t - rIn);
      shape.absarc(xB - t - rIn, -t - rIn, rIn, 0, Math.PI / 2, false);
      shape.lineTo(xF + t + rIn, -t);
      shape.absarc(xF + t + rIn, -t - rIn, rIn, Math.PI / 2, Math.PI, false);
      shape.lineTo(xF + t, -lipH);
      shape.closePath();

      const extrGeo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: 8 });
      extrGeo.translate(0, 0, -w / 2);
      const treadMesh = new THREE.Mesh(extrGeo, mats.treadTop);
      treadMesh.castShadow = true;
      treadMesh.receiveShadow = true;
      grp.add(treadMesh);

      // Solid Tab & Slot protruding tabs with TRUE 1.5 mm x 45° outer corner chamfers (depth = t - 1 mm!)
      const nTabs = m.tabCount;
      const off = m.tabEdgeOffset * SCALE;
      const ch = Math.min((m.tabChamfer || 1.5) * SCALE, tabD * 0.9, tabL * 0.35);
      // Build 2D chamfered tab shape in XZ (x: -tabL/2..+tabL/2, z: 0..tabD), extrude vertically by thickness `t`
      const tabShape = new THREE.Shape();
      tabShape.moveTo(-tabL / 2, 0);
      tabShape.lineTo(-tabL / 2, tabD - ch);
      tabShape.lineTo(-tabL / 2 + ch, tabD);
      tabShape.lineTo(tabL / 2 - ch, tabD);
      tabShape.lineTo(tabL / 2, tabD - ch);
      tabShape.lineTo(tabL / 2, 0);
      tabShape.closePath();
      const tabGeoBase = new THREE.ExtrudeGeometry(tabShape, { depth: t, bevelEnabled: false });
      tabGeoBase.rotateX(Math.PI / 2); // now shape X is X, shape Y (0..tabD) is +Z, extrusion depth is -Y (0..-t)!

      for (let k = 0; k < nTabs; k++) {
        const tx = xF + (nTabs === 1 ? plateD / 2 : (off + tabL / 2) + (k / (nTabs - 1)) * Math.max(0.01, plateD - 2 * off - tabL));
        // Right tab (+Z side) — TRUE solid sheet-metal continuation of the tread with 45° chamfer & recessed weld depth!
        const rTab = new THREE.Mesh(tabGeoBase, mats.tabBody || mats.treadTop);
        rTab.position.set(tx, 0, w / 2);
        rTab.castShadow = true;
        rTab.receiveShadow = true;
        grp.add(rTab);
        // Left tab (-Z side, mirrored Z)
        const lTab = new THREE.Mesh(tabGeoBase, mats.tabBody || mats.treadTop);
        lTab.scale.z = -1;
        lTab.position.set(tx, 0, -w / 2);
        lTab.castShadow = true;
        lTab.receiveShadow = true;
        grp.add(lTab);
      }

      if (cfg.treadSurface === 'wood_inlay') {
        const woodMesh = new THREE.Mesh(new THREE.BoxGeometry(plateD - 0.006, 0.028, w - 0.006), mats.wood);
        woodMesh.position.set(plateD / 2 - nos, 0.015, 0);
        woodMesh.castShadow = true; woodMesh.receiveShadow = true;
        grp.add(woodMesh);
      }
      return grp;
    }

    /**
     * Rounded hollow RHS/SHS steel tube cross-section centered at (0, 0) (width tw along X, height th along Y, wall t).
     * Outer corner R_out = 2t, inner corner R_in = t (exact cold-formed EN 10219 structural hollow section).
     */
    _makeHollowTubeSectionShape(tw, th, t, yBottomAligned = false, splitYPerp = null) {
      const hw = tw * 0.5, hh = th * 0.5;
      const yOff = yBottomAligned ? -hh : 0; // if true: y in [-th, 0] (0 = top face of spine!)
      const rOut = Math.min(2 * t, tw * 0.16, th * 0.16);
      const rIn = Math.max(0.001, rOut - t);
      const yMinO = -hh + yOff + rOut, yMaxO = hh + yOff - rOut;
      const hasSplitO = splitYPerp !== null && splitYPerp > yMinO + 0.001 && splitYPerp < yMaxO - 0.001;
      const s = new THREE.Shape();
      s.moveTo(-hw + rOut, -hh + yOff);
      s.lineTo(hw - rOut, -hh + yOff);
      s.absarc(hw - rOut, yMinO, rOut, -Math.PI / 2, 0, false);
      if (hasSplitO) s.lineTo(hw, splitYPerp);
      s.lineTo(hw, yMaxO);
      s.absarc(hw - rOut, yMaxO, rOut, 0, Math.PI / 2, false);
      s.lineTo(-hw + rOut, hh + yOff);
      s.absarc(-hw + rOut, yMaxO, rOut, Math.PI / 2, Math.PI, false);
      if (hasSplitO) s.lineTo(-hw, splitYPerp);
      s.lineTo(-hw, yMinO);
      s.absarc(-hw + rOut, yMinO, rOut, Math.PI, Math.PI * 1.5, false);
      s.closePath();

      const ihw = Math.max(0.004, hw - t), ihh = Math.max(0.004, hh - t);
      const yMinI = -ihh + yOff + rIn, yMaxI = ihh + yOff - rIn;
      const hasSplitI = splitYPerp !== null && splitYPerp > yMinI + 0.001 && splitYPerp < yMaxI - 0.001;
      const h = new THREE.Path();
      h.moveTo(-ihw + rIn, -ihh + yOff);
      h.lineTo(ihw - rIn, -ihh + yOff);
      h.absarc(ihw - rIn, yMinI, rIn, -Math.PI / 2, 0, false);
      if (hasSplitI) h.lineTo(ihw, splitYPerp);
      h.lineTo(ihw, yMaxI);
      h.absarc(ihw - rIn, yMaxI, rIn, 0, Math.PI / 2, false);
      h.lineTo(-ihw + rIn, ihh + yOff);
      h.absarc(-ihw + rIn, yMaxI, rIn, Math.PI / 2, Math.PI, false);
      if (hasSplitI) h.lineTo(-ihw, splitYPerp);
      h.lineTo(-ihw, yMinI);
      h.absarc(-ihw + rIn, yMinI, rIn, Math.PI, Math.PI * 1.5, false);
      h.closePath();
      s.holes.push(h);
      return s;
    }

    /**
     * Chamfered 45° laser-cut steel tab geometry: length `tabL` along X, depth `tabD` along +Y, wall `t` centered on Z.
     */
    _makeChamferedTabGeo(tabL, tabD, t, ch) {
      const c = Math.min(ch, tabD * 0.85, tabL * 0.35);
      const s = new THREE.Shape();
      s.moveTo(-tabL / 2, 0);
      s.lineTo(tabL / 2, 0);
      s.lineTo(tabL / 2, tabD - c);
      s.lineTo(tabL / 2 - c, tabD);
      s.lineTo(-tabL / 2 + c, tabD);
      s.lineTo(-tabL / 2, tabD - c);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
      g.translate(0, 0, -t * 0.5);
      return g;
    }

    /**
     * Inverted-U Folded Sheet-Metal Tread for Central-Spine Tube Stairs:
     * Full stair width W, 2×90° downward 50 mm lips (R_in = t / R_out = 2t),
     * with 4 REAL punched-through laser slots (+0.20 mm/side) + crisp slotRim outlines centered over the vertical riser's ±Z walls!
     */
    _buildCentralTubeTread(fl, m, cfg, mats) {
      const grp = new THREE.Group();
      const plateD = fl.treadPlateDepth * SCALE;
      const nos = (m.treadNosing || 0) * SCALE;
      const w = m.totalWidth * SCALE;
      const t = m.thickness * SCALE;
      const lipH = m.stepFrontLip * SCALE;
      const rIn = Math.min(m.bendRadius * SCALE, lipH * 0.4, plateD * 0.2);
      const rOut = rIn + t;
      const xF = -nos;
      const xB = plateD - nos;
      const xMid = (xF + xB) * 0.5;

      // 1. Perforated Top Walking Plate (x in [xF+rOut .. xB-rOut], z in [-w/2 .. +w/2]) with 4 REAL punched-through laser slots!
      const topX0 = xF + rOut, topX1 = xB - rOut;
      const topShape = new THREE.Shape();
      // Shape coords: sx = xWorld, sy = -zWorld -> rotateX(-PI/2) -> x = sx, y = extrude [0..t], z = -sy!
      topShape.moveTo(topX0, -w * 0.5);
      topShape.lineTo(topX1, -w * 0.5);
      topShape.lineTo(topX1,  w * 0.5);
      topShape.lineTo(topX0,  w * 0.5);
      topShape.closePath();

      const tw = (m.tubeW || 140) * SCALE;
      const th = (m.tubeH || 140) * SCALE;
      const tubeD = Math.min(th, Math.max(0.08, plateD - 0.024));
      const cl = m.tabClearance * SCALE;
      // ALWAYS 2+2 = 4 LONG punched laser slots per tread across EVERY tube size (e.g. 2×44 mm on 140×140!)
      const topUsable = Math.max(0.044, tubeD - 4 * t - 0.020);
      const topGap = Math.max(0.012, Math.min(0.018, tubeD * 0.11));
      const tabL = Math.min(0.068, Math.max(0.026, (topUsable - topGap) * 0.5));
      const topTabXOff = (tabL + topGap) * 0.5;
      const slotL = tabL + 2 * cl; // along X
      const slotW = t + 2 * cl;    // along Z (vertical riser's ±Z wall thickness!)
      const halfZW = Math.max(0.02, (tw - t) * 0.5);
      const xOffs = [-topTabXOff, topTabXOff];

      for (const zSign of [-1, 1]) {
        const cz = zSign * halfZW;
        const syC = -cz;
        for (const dx of xOffs) {
          const cx = xMid + dx;
          if (cx - slotL * 0.5 > topX0 + 0.003 && cx + slotL * 0.5 < topX1 - 0.003) {
            const hole = new THREE.Path();
            hole.moveTo(cx - slotL * 0.5, syC - slotW * 0.5);
            hole.lineTo(cx + slotL * 0.5, syC - slotW * 0.5);
            hole.lineTo(cx + slotL * 0.5, syC + slotW * 0.5);
            hole.lineTo(cx - slotL * 0.5, syC + slotW * 0.5);
            hole.closePath();
            topShape.holes.push(hole);

            if (mats.slotRim) {
              const rimPts = [
                new THREE.Vector3(cx - slotL * 0.5, 0.0004, cz - slotW * 0.5),
                new THREE.Vector3(cx + slotL * 0.5, 0.0004, cz - slotW * 0.5),
                new THREE.Vector3(cx + slotL * 0.5, 0.0004, cz + slotW * 0.5),
                new THREE.Vector3(cx - slotL * 0.5, 0.0004, cz + slotW * 0.5),
              ];
              const rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rimPts), mats.slotRim);
              rim.userData.isSeamMarker = true;
              grp.add(rim);
            }
          }
        }
      }

      const topGeo = new THREE.ExtrudeGeometry(topShape, { depth: t, bevelEnabled: false });
      topGeo.rotateX(-Math.PI / 2);
      const topMesh = new THREE.Mesh(topGeo, mats.treadTop);
      topMesh.position.y = -t;
      topMesh.castShadow = true; topMesh.receiveShadow = true;
      grp.add(topMesh);

      // 2. Front & Rear Rounded 90° Bends + 50 mm Downward Lips (full width W, seamless with top plate!)
      const frontLipShape = new THREE.Shape();
      frontLipShape.moveTo(xF, -lipH);
      frontLipShape.lineTo(xF, -rOut);
      frontLipShape.absarc(xF + rOut, -rOut, rOut, Math.PI, Math.PI / 2, true);
      frontLipShape.lineTo(xF + rOut, -t);
      frontLipShape.absarc(xF + t + rIn, -t - rIn, rIn, Math.PI / 2, Math.PI, false);
      frontLipShape.lineTo(xF + t, -lipH);
      frontLipShape.closePath();
      const fLipGeo = new THREE.ExtrudeGeometry(frontLipShape, { depth: w, bevelEnabled: false, curveSegments: 8 });
      fLipGeo.translate(0, 0, -w * 0.5);
      const fLipMesh = new THREE.Mesh(fLipGeo, mats.treadTop);
      fLipMesh.castShadow = true; fLipMesh.receiveShadow = true;
      grp.add(fLipMesh);

      // Rear 50 mm downward lip: 100% clean full-width symmetric U-tread (ZERO notch — central spine clears cleanly underneath!)
      const backLipShape = new THREE.Shape();
      backLipShape.moveTo(xB - rOut, 0);
      backLipShape.absarc(xB - rOut, -rOut, rOut, Math.PI / 2, 0, true);
      backLipShape.lineTo(xB, -lipH);
      backLipShape.lineTo(xB - t, -lipH);
      backLipShape.lineTo(xB - t, -t - rIn);
      backLipShape.absarc(xB - t - rIn, -t - rIn, rIn, 0, Math.PI / 2, false);
      backLipShape.closePath();
      const bLipGeo = new THREE.ExtrudeGeometry(backLipShape, { depth: w, bevelEnabled: false, curveSegments: 8 });
      bLipGeo.translate(0, 0, -w * 0.5);
      const bLipMesh = new THREE.Mesh(bLipGeo, mats.treadTop);
      bLipMesh.castShadow = true; bLipMesh.receiveShadow = true;
      grp.add(bLipMesh);

      if (cfg.treadSurface === 'wood_inlay') {
        const woodMesh = new THREE.Mesh(new THREE.BoxGeometry(plateD - 0.006, 0.028, w - 0.006), mats.wood);
        woodMesh.position.set(xMid, 0.015, 0);
        woodMesh.castShadow = true; woodMesh.receiveShadow = true;
        grp.add(woodMesh);
      }
      return grp;
    }

    /**
     * Build a Heavy Central Steel Anchor Plate with 4 realistic M12 hex bolt heads (PL_GORNJA or PL_DONJA).
     */
    _buildCentralAnchorPlateMesh(pw, ph, pt, mats, orient = 'vertical') {
      const grp = new THREE.Group();
      const geo = orient === 'horizontal'
        ? new THREE.BoxGeometry(ph, pt, pw)
        : new THREE.BoxGeometry(pt, ph, pw);
      const plate = new THREE.Mesh(geo, mats.steel);
      plate.castShadow = true; plate.receiveShadow = true;
      grp.add(plate);
      const mx = Math.max(0.024, ph * 0.5 - 0.028);
      const mz = Math.max(0.024, pw * 0.5 - 0.028);
      const bGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.010, 6);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bolt = new THREE.Mesh(bGeo, mats.bolt);
          if (orient === 'horizontal') {
            bolt.position.set(sx * mx, pt * 0.5 + 0.005, sz * mz);
          } else {
            bolt.rotation.z = Math.PI / 2;
            bolt.position.set(-pt * 0.5 - 0.005, sx * mx, sz * mz);
          }
          grp.add(bolt);
        }
      }
      return grp;
    }

    /**
     * Build a complete CENTRAL MONO-STRINGER TUBE FLIGHT:
     *   - True hollow sloped RHS/SHS central spine tube (tw × th × t) with horizontal floor cut & vertical top plumb cut
     *   - Transverse laser-cut Tab & Slot pockets on the spine TOP FACE under every riser's FRONT (-X) & REAR (+X) walls!
     *   - Same-size hollow vertical mitered riser tubes (tw × th × t, 100% FLUSH ±Z walls with spine!) with:
     *       • Bottom chamfered Tabs on FRONT & REAR walls (±X) locking into central spine top slots
     *       • Top chamfered Tabs on LEFT & RIGHT walls (±Z) locking UP into U-tread's 4 punched laser slots
     *   - Full-width inverted-U folded treads (2×90° downward 50 mm lips)
     *   - Central floor anchor plate PL_DONJA (4×M12) when starting on ground floor!
     */
    _buildCentralSpineFlight(fl, m, cfg, mats, partMap, spineOpts = null) {
      const fGrp = new THREE.Group();
      const g = fl.going * SCALE;
      const h = fl.riserHeight * SCALE;
      const nosM = (m.treadNosing || 0) * SCALE;
      const plateD = fl.treadPlateDepth * SCALE;
      const runM = fl.run * SCALE;
      const alphaNat = fl.angleRad;
      const tanNat = Math.tan(alphaNat);
      const t = m.thickness * SCALE;
      const tw = (m.tubeW || 140) * SCALE;
      const th = (m.tubeH || 140) * SCALE;
      const tubeD = Math.min(th, Math.max(0.08, plateD - 0.024));
      const spineOffM = m.spineOffsetV * SCALE;
      const cl = m.tabClearance * SCALE;
      const tabD = m.tabDepth * SCALE;
      const ch = (m.tabChamfer || 1.5) * SCALE;
      const isGroundFlight = (fl.startY || 0) <= 1;

      const yNat = (x) => h + (x + nosM) * tanNat - spineOffM;
      const pT = Math.max(0.008, t * 2);
      const floorY = isGroundFlight ? pT : 0;

      // Single continuous straight spine line (can extend smoothly into adjacent 90°/45° corner vertices with ZERO extra stub pieces!)
      const hasFloorPedestal = isGroundFlight && fl.treads >= 1;
      const xCenter1 = -nosM + plateD * 0.5;
      const xFront1 = xCenter1 - tubeD * 0.5;
      const xRear1 = xCenter1 + tubeD * 0.5;
      const xLineStart = (spineOpts && spineOpts.extStartX != null) ? spineOpts.extStartX : (hasFloorPedestal ? xRear1 : 0);
      const xLineEnd = runM + ((spineOpts && spineOpts.extEndX) || 0);
      const yLineStart = (spineOpts && spineOpts.startTopY != null) ? spineOpts.startTopY : yNat(xLineStart);
      const yLineEnd = (spineOpts && spineOpts.endTopY != null) ? spineOpts.endTopY : yNat(xLineEnd);
      const lineSpan = Math.max(0.05, xLineEnd - xLineStart);
      const tanA = (yLineEnd - yLineStart) / lineSpan;
      const alpha = Math.atan(tanA);
      const cosA = Math.cos(alpha);
      const ySpineTop = (x) => yLineStart + (x - xLineStart) * tanA;
      const xFloorAt = (yPerp) => xLineStart + (floorY - yLineStart - yPerp / cosA) / Math.max(0.08, tanA);

      const ySpTopAt1 = ySpineTop(xRear1);
      const ySpBotAt1 = ySpTopAt1 - th / cosA;
      const splitYPerp = (hasFloorPedestal && ySpBotAt1 < floorY) ? (floorY - ySpTopAt1) * cosA : null;

      // Part lookup IDs
      const suf = fl.tag ? `_${fl.tag}` : (fl.id === 'lower' ? '_D' : (fl.id === 'upper' ? '_G' : ''));
      const spinePart = partMap[`CIJEV_CENT${suf}`] || partMap['CIJEV_CENT'] || {
        id: `CIJEV_CENT${suf}`, nameHr: `Centralna kosa cijev ${m.tubeLabel}×${m.thickness}`, thickness: m.thickness, bends: 0, qty: 1,
      };
      const riserPart = partMap[`CIJEV_STUP${suf}`] || partMap['CIJEV_STUP'] || {
        id: `CIJEV_STUP${suf}`, nameHr: `Okomiti stupić cijevi ${m.tubeLabel}×${m.thickness}`, thickness: m.thickness, bends: 0, qty: fl.treads,
      };
      const treadPart = partMap[`GAZISTE${suf}`] || partMap['GAZISTE'] || {
        id: `GAZISTE${suf}`, nameHr: `Savijeno U-gazište (${m.totalWidth} mm)`, thickness: m.thickness, bends: 2, qty: fl.treads,
      };

      // 1. TRUE HOLLOW SLOPED CENTRAL SPINE TUBE (ONE unbroken straight tube from start/Stupić #1 all the way to xLineEnd!)
      const spineGrp = new THREE.Group();
      const spineSec = this._makeHollowTubeSectionShape(tw, th, t, true, splitYPerp);
      const spineGeo = new THREE.ExtrudeGeometry(spineSec, { depth: 1.0, bevelEnabled: false, curveSegments: 6 });
      const sPos = spineGeo.attributes.position;
      for (let vi = 0; vi < sPos.count; vi++) {
        const vx = sPos.getX(vi);    // [-tw/2 .. +tw/2]
        const yPerp = sPos.getY(vi); // [-th .. 0]
        const uFrac = sPos.getZ(vi); // [0 .. 1]
        let x0;
        if (hasFloorPedestal) {
          x0 = Math.min(xLineEnd - 0.05, Math.max(xRear1, xFloorAt(yPerp)));
        } else if (isGroundFlight) {
          x0 = Math.min(xLineEnd - 0.05, xFloorAt(yPerp));
        } else {
          x0 = xLineStart;
        }
        const xW = x0 + (xLineEnd - x0) * uFrac;
        const yW = ySpineTop(xW) + yPerp / cosA;
        sPos.setXYZ(vi, xW, yW, -vx);
      }
      sPos.needsUpdate = true;
      spineGeo.computeVertexNormals();
      const spineMesh = new THREE.Mesh(spineGeo, mats.steel);
      spineMesh.castShadow = true; spineMesh.receiveShadow = true;
      spineGrp.add(spineMesh);

      // ALWAYS 2+2 = 4 LONG transverse laser-cut Tab & Slot pockets on the TOP FACE of the central spine per riser!
      const botUsable = Math.max(0.044, tw - 4 * t - 0.020);
      const botGap = Math.max(0.012, Math.min(0.018, tw * 0.11));
      const botTabW = Math.min(0.068, Math.max(0.026, (botUsable - botGap) * 0.5));
      const botTabZOff = (botTabW + botGap) * 0.5;
      const botSlotW = botTabW + 2 * cl;          // across Z (each of the 2 long slots per wall!)
      const botSlotS = (t / cosA) + 2 * cl;       // along sloped spine top face!
      const slotDarkMat = new THREE.MeshStandardMaterial({ color: 0x090b0d, roughness: 0.95, metalness: 0.1 });

      for (let i = (hasFloorPedestal ? 2 : 1); i <= fl.treads; i++) {
        const xCenter = (i - 1) * g - nosM + plateD * 0.5;
        for (const xWall of [xCenter - tubeD * 0.5 + t * 0.5, xCenter + tubeD * 0.5 - t * 0.5]) {
          const ys = ySpineTop(xWall);
          if (ys <= floorY + 0.008 || xWall <= (hasFloorPedestal ? xRear1 + 0.004 : 0.01) || xWall >= runM - 0.01) continue;
          for (const zSgn of [-1, 1]) {
            const zc = zSgn * botTabZOff;
            const slotGrp = new THREE.Group();
            slotGrp.position.set(xWall, ys + 0.0002, zc);
            slotGrp.rotation.z = alpha;
            const pocket = new THREE.Mesh(new THREE.BoxGeometry(botSlotS, 0.0022, botSlotW), slotDarkMat);
            pocket.position.y = -0.0008;
            pocket.userData.isSeamMarker = true;
            slotGrp.add(pocket);
            if (mats.slotRim) {
              const rimPts = [
                new THREE.Vector3(-botSlotS * 0.5, 0.0006, -botSlotW * 0.5),
                new THREE.Vector3( botSlotS * 0.5, 0.0006, -botSlotW * 0.5),
                new THREE.Vector3( botSlotS * 0.5, 0.0006,  botSlotW * 0.5),
                new THREE.Vector3(-botSlotS * 0.5, 0.0006,  botSlotW * 0.5),
              ];
              const rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rimPts), mats.slotRim);
              rim.userData.isSeamMarker = true;
              slotGrp.add(rim);
            }
            spineGrp.add(slotGrp);
          }
        }
      }
      fGrp.add(spineGrp);
      this._registerHoverable(spineGrp, spinePart);
      const spineExpX = hasFloorPedestal ? 0.22 : 0;
      const spineExpY = hasFloorPedestal ? 0.08 : 0;
      this.partNodes.push({ obj: spineGrp, basePos: spineGrp.position.clone(), explodeVec: new THREE.Vector3(spineExpX, spineExpY, 0) });

      // Compact Floor Base Plate (PL_DONJA, 4×M12) sitting flat on floor under Stupić #1 + spine foot!
      if (isGroundFlight) {
        const xFootMin = hasFloorPedestal ? xFront1 : Math.min(xFloorAt(0), xFloorAt(-th));
        const xFootMax = hasFloorPedestal ? Math.max(xRear1, ySpBotAt1 < floorY ? xFloorAt(-th) : xRear1) : Math.max(xFloorAt(0), xFloorAt(-th));
        const footCx = (xFootMin + xFootMax) * 0.5;
        const pW = Math.max(0.22, tw + 0.09);
        const pD = Math.max(0.24, (xFootMax - xFootMin) + 0.08);
        const floorPl = this._buildCentralAnchorPlateMesh(pW, pD, pT, mats, 'horizontal');
        floorPl.position.set(footCx, pT * 0.5, 0);
        fGrp.add(floorPl);
        if (partMap['PL_DONJA']) this._registerHoverable(floorPl, partMap['PL_DONJA']);
        this.partNodes.push({ obj: floorPl, basePos: floorPl.position.clone(), explodeVec: new THREE.Vector3(0, 0, 0) });
      }

      // 2. SAME-SIZE HOLLOW VERTICAL RISER TUBES:
      //    • Step 1 (`CIJEV_STUP1`): straight down to floor plate `PL_DONJA` (clean butt weld to spine — NO Tab & Slot on rear wall!).
      //    • Steps 2..N (`CIJEV_STUP`): mitered onto central spine with 2+2 bottom Tabs (±X) into spine transverse slots!
      //    • ALL steps 1..N: 2+2 LONG & shorter-height chamfered top Tabs (`topTabD = 0.5*t`, generous 45° chamfer) on ±Z walls!
      const topUsable = Math.max(0.044, tubeD - 4 * t - 0.020);
      const topGap = Math.max(0.012, Math.min(0.018, tubeD * 0.11));
      const topTabL = Math.min(0.068, Math.max(0.026, (topUsable - topGap) * 0.5));
      const topTabXOff = (topTabL + topGap) * 0.5;
      const topTabD = (m.tubeTopTabDepth != null ? m.tubeTopTabDepth : m.thickness * 0.50) * SCALE;
      const topTabCh = (m.tubeTopTabChamfer != null ? m.tubeTopTabChamfer : Math.min(topTabD * 0.78 / SCALE, m.thickness * 0.38)) * SCALE;
      const botTabD = (m.tubeBotTabDepth != null ? m.tubeBotTabDepth : m.thickness * 2.5) * SCALE;
      const botTabCh = (m.tubeBotTabChamfer != null ? m.tubeBotTabChamfer : m.thickness * 0.62) * SCALE;
      const topTabGeo = this._makeChamferedTabGeo(topTabL, topTabD, t, topTabCh);
      const botTabGeo = this._makeChamferedTabGeo(botTabW, botTabD / cosA, t, botTabCh);
      const riserSec = this._makeHollowTubeSectionShape(tubeD, tw, t, false);
      const topXOffs = [-topTabXOff, topTabXOff];
      const halfZW = Math.max(0.02, (tw - t) * 0.5);

      for (let i = 1; i <= fl.treads; i++) {
        const isPedestal = hasFloorPedestal && i === 1;
        const xCenter = (i - 1) * g - nosM + plateD * 0.5;
        const yStepTop = i * h;
        const yRiserTop = yStepTop - t;

        const rGrp = new THREE.Group();
        const rGeo = new THREE.ExtrudeGeometry(riserSec, { depth: 1.0, bevelEnabled: false, curveSegments: 6 });
        const rPos = rGeo.attributes.position;
        for (let vi = 0; vi < rPos.count; vi++) {
          const dx = rPos.getX(vi);    // [-tubeD/2 .. +tubeD/2]
          const dz = rPos.getY(vi);    // [-tw/2 .. +tw/2]
          const uFrac = rPos.getZ(vi); // [0 = bottom .. 1 = top under tread]
          const xW = xCenter + dx;
          const yBot = isPedestal ? floorY : Math.max(floorY, ySpineTop(xW));
          const yW = yBot + Math.max(0.015, yRiserTop - yBot) * uFrac;
          rPos.setXYZ(vi, xW, yW, -dz);
        }
        rPos.needsUpdate = true;
        rGeo.computeVertexNormals();
        const rMesh = new THREE.Mesh(rGeo, mats.steel);
        rMesh.castShadow = true; rMesh.receiveShadow = true;
        rGrp.add(rMesh);

        if (!isPedestal) {
          // Joint 1 (Bottom): ALWAYS 2+2 Chamfered Tabs on FRONT (-X) & REAR (+X) walls dropping into spine's 4 transverse slots!
          for (const xWall of [xCenter - tubeD * 0.5 + t * 0.5, xCenter + tubeD * 0.5 - t * 0.5]) {
            const yB = ySpineTop(xWall);
            if (yB > floorY + 0.008) {
              for (const zSgn of [-1, 1]) {
                const bt = new THREE.Mesh(botTabGeo, mats.tabBody || mats.steel);
                bt.position.set(xWall, yB, zSgn * botTabZOff);
                bt.rotation.y = Math.PI / 2;
                bt.scale.y = -1;
                bt.castShadow = true; bt.receiveShadow = true;
                rGrp.add(bt);
              }
            }
          }
        }

        // Joint 2 (Top): ALWAYS 2+2 SHORTER Chamfered Tabs on LEFT (-Z) & RIGHT (+Z) walls protruding UP into U-tread (50% t weld pocket!)
        for (const zSign of [-1, 1]) {
          for (const dx of topXOffs) {
            const tt = new THREE.Mesh(topTabGeo, mats.tabBody || mats.steel);
            tt.position.set(xCenter + dx, yRiserTop, zSign * halfZW);
            tt.castShadow = true; tt.receiveShadow = true;
            rGrp.add(tt);
          }
        }

        fGrp.add(rGrp);
        const pedPart = isPedestal ? (partMap[`CIJEV_STUP1${suf}`] || partMap['CIJEV_STUP1'] || riserPart) : riserPart;
        this._registerHoverable(rGrp, Object.assign({}, pedPart, {
          instanceTag: isPedestal
            ? `Podni stupić #1 (do poda, 2+2 Tab & Slot gore)${fl.labelHr ? ` · ${fl.labelHr}` : ''}`
            : `Stupić #${i}${fl.labelHr ? ` · ${fl.labelHr}` : ''}`,
        }));
        this.partNodes.push({
          obj: rGrp, basePos: rGrp.position.clone(),
          explodeVec: isPedestal
            ? new THREE.Vector3(0, 0.08, 0)
            : new THREE.Vector3(spineExpX, spineExpY + 0.22, 0),
        });

        // 3. Inverted-U Folded Tread with 4 REAL punched laser slots & notched rear 50 mm lip!
        if (this.showTreads) {
          const tread = this._buildCentralTubeTread(fl, m, cfg, mats);
          const tPos = new THREE.Vector3((i - 1) * g, yStepTop, 0);
          tread.position.copy(tPos);
          fGrp.add(tread);
          this._registerHoverable(tread, Object.assign({}, treadPart, {
            instanceTag: `U-Gazište #${i}${fl.labelHr ? ` · ${fl.labelHr}` : ''}`,
          }));
          this.partNodes.push({
            obj: tread, basePos: tPos.clone(),
            explodeVec: isPedestal
              ? new THREE.Vector3(0, 0.34, 0)
              : new THREE.Vector3(spineExpX, spineExpY + 0.46 + (i / Math.max(1, fl.treads)) * 0.08, 0),
          });
        }
      }

      // 4. Optional Railing attached directly to outer edges of the full-width U-treads
      if (cfg.railing !== 'none') {
        const halfW = (m.totalWidth / 2) * SCALE;
        const sides = cfg.railing === 'both' ? [-1, 1] : (cfg.railing === 'left' ? [-1] : [1]);
        const riseM = fl.riseTotal * SCALE, slM = fl.slopeLength * SCALE;
        const postH = 0.95;
        for (const zSign of sides) {
          const rGrp = new THREE.Group();
          const rz = zSign * (halfW + 0.022);
          const nPosts = Math.max(2, Math.round(runM / 0.95) + 1);
          const pGeo = new THREE.BoxGeometry(0.04, postH, 0.014);
          for (let i = 0; i < nPosts; i++) {
            const frac = i / (nPosts - 1);
            const post = new THREE.Mesh(pGeo, mats.rail);
            post.position.set(frac * runM, frac * riseM + postH / 2, rz);
            rGrp.add(post);
          }
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(slM + 0.08, 0.032, 0.044), mats.rail);
          topRail.position.set(runM / 2, riseM / 2 + postH, rz);
          topRail.rotation.z = alpha;
          rGrp.add(topRail);
          for (const fh of [0.35, 0.57, 0.78]) {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, slM, 8), mats.rail);
            rod.rotation.z = alpha - Math.PI / 2;
            rod.position.set(runM / 2, riseM / 2 + postH * fh, rz);
            rGrp.add(rod);
          }
          fGrp.add(rGrp);
          this.partNodes.push({ obj: rGrp, basePos: new THREE.Vector3(0, 0, 0), explodeVec: new THREE.Vector3(0, 0.42, zSign * 0.36) });
        }
      }

      return fGrp;
    }

    /**
     * Build a CENTRAL SPINE TUBE CORNER (L-90°, U-180°, or arbitrary CAD corner):
     *   - Continuous mitered hollow central spine tube segments along centerline waypoints `spinePts` (`[xM, yTopM, zM]`)
     *   - Same-size vertical mitered riser tubes under every winder tread (Front/Rear bottom Tabs into spine + Left/Right top Tabs into U-treads!)
     *   - Full-contour folded winder U-treads (ZERO side stringers!) OR flat landing deck with central support column!
     */
    _buildCentralSpineCorner(spinePts, winderSteps, isWinders, platformPolyM, platformYM, m, cfg, mats, partMap, ids, opts = {}) {
      const grp = new THREE.Group();
      const t = m.thickness * SCALE;
      const tw = (m.tubeW || 140) * SCALE;
      const th = (m.tubeH || 140) * SCALE;
      const lipH = m.stepFrontLip * SCALE;
      const cl = m.tabClearance * SCALE;
      const tabD = m.tabDepth * SCALE;
      const ch = (m.tabChamfer || 1.5) * SCALE;
      const spineSec = this._makeHollowTubeSectionShape(tw, th, t, true);
      const spinePart = partMap[ids.spine] || { id: ids.spine, nameHr: `Centralna cijev zaokreta ${m.tubeLabel}×${m.thickness}`, thickness: m.thickness, bends: 0, qty: 1 };
      const riserPart = partMap[ids.riser] || { id: ids.riser, nameHr: `Okomiti stupić zaokreta ${m.tubeLabel}×${m.thickness}`, thickness: m.thickness, bends: 0, qty: winderSteps ? winderSteps.length : 1 };
      const drawSet = Array.isArray(opts.drawSegIndices) ? new Set(opts.drawSegIndices) : null;

      // 1. Centerline metadata + ONLY truly needed corner bridge segment(s) (ZERO redundant collinear corner stubs!)
      const spineGrp = new THREE.Group();
      const segsMeta = [];
      for (let s = 0; s < spinePts.length - 1; s++) {
        const a = spinePts[s], b = spinePts[s + 1];
        const dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1];
        const hLen = Math.hypot(dx, dz);
        if (hLen < 0.015) continue;
        const alpha = Math.atan2(dy, hLen);
        const cosA = Math.max(0.35, Math.cos(alpha));
        const rotY = -Math.atan2(dz, dx);
        segsMeta.push({ a, b, dx, dz, dy, hLen, tx: dx / hLen, tz: dz / hLen, alpha, cosA, rotY });

        const shouldDrawSeg = !drawSet || drawSet.has(s);
        if (shouldDrawSeg) {
          const segGeo = new THREE.ExtrudeGeometry(spineSec, { depth: 1.0, bevelEnabled: false, curveSegments: 6 });
          const pos = segGeo.attributes.position;
          for (let vi = 0; vi < pos.count; vi++) {
            const vx = pos.getX(vi);
            const yPerp = pos.getY(vi);
            const uFrac = pos.getZ(vi);
            const xLoc = uFrac * hLen;
            const yLoc = a[1] + dy * uFrac + yPerp / cosA;
            pos.setXYZ(vi, xLoc, yLoc, -vx);
          }
          pos.needsUpdate = true;
          segGeo.computeVertexNormals();
          const segMesh = new THREE.Mesh(segGeo, mats.steel);
          segMesh.position.set(a[0], 0, a[2]);
          segMesh.rotation.y = rotY;
          segMesh.castShadow = true; segMesh.receiveShadow = true;
          spineGrp.add(segMesh);
        }

        // Clean corner miter elbow cap at interior vertices so 90°/45° bends between continuous straight tubes have zero open V-seam
        if (s > 0) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(tw, th / cosA, tw), mats.steel);
          cap.position.set(a[0], a[1] - (th / cosA) * 0.5, a[2]);
          cap.rotation.y = rotY;
          cap.castShadow = true; cap.receiveShadow = true;
          spineGrp.add(cap);
        }
      }
      grp.add(spineGrp);
      if (!drawSet || drawSet.size > 0) {
        this._registerHoverable(spineGrp, spinePart);
      }
      this.partNodes.push({ obj: spineGrp, basePos: spineGrp.position.clone(), explodeVec: new THREE.Vector3(0, 0, 0) });

      // Helper to project any (x, z) onto closest corner spine segment
      const sampleSpine = (px, pz) => {
        let best = null, bestD = Infinity;
        for (const sg of segsMeta) {
          const fr = Math.max(0.06, Math.min(0.94, ((px - sg.a[0]) * sg.dx + (pz - sg.a[2]) * sg.dz) / (sg.hLen * sg.hLen)));
          const sx = sg.a[0] + sg.dx * fr, sz = sg.a[2] + sg.dz * fr;
          const d = Math.hypot(px - sx, pz - sz);
          if (d < bestD) { bestD = d; best = { sx, sz, yTop: sg.a[1] + sg.dy * fr, sg }; }
        }
        return best;
      };

      // 2. Winder Risers (same size tw × th × t) + Full-Contour Winder U-Treads with ALWAYS 2+2 Dual Tab & Slot!
      if (isWinders && winderSteps && winderSteps.length) {
        const riserTubeD = Math.min(th, 0.14);
        const botUsable = Math.max(0.044, tw - 4 * t - 0.020);
        const botGap = Math.max(0.012, Math.min(0.018, tw * 0.11));
        const botTabW = Math.min(0.068, Math.max(0.026, (botUsable - botGap) * 0.5));
        const botTabZOff = (botTabW + botGap) * 0.5;
        const topUsable = Math.max(0.044, riserTubeD - 4 * t - 0.020);
        const topGap = Math.max(0.012, Math.min(0.018, riserTubeD * 0.11));
        const topTabL = Math.min(0.068, Math.max(0.026, (topUsable - topGap) * 0.5));
        const topTabXOff = (topTabL + topGap) * 0.5;
        const topTabD = (m.tubeTopTabDepth != null ? m.tubeTopTabDepth : m.thickness * 0.50) * SCALE;
        const topTabCh = (m.tubeTopTabChamfer != null ? m.tubeTopTabChamfer : Math.min(topTabD * 0.78 / SCALE, m.thickness * 0.38)) * SCALE;
        const topTabGeo = this._makeChamferedTabGeo(topTabL, topTabD, t, topTabCh);
        const riserSec = this._makeHollowTubeSectionShape(riserTubeD, tw, t, false);
        const halfZW = Math.max(0.02, (tw - t) * 0.5);
        const topXOffs = [-topTabXOff, topTabXOff];
        const slotL = topTabL + 2 * cl, slotW = t + 2 * cl;

        winderSteps.forEach((ws, wIdx) => {
          const yTop = ws.elevationY * SCALE;
          const ptsM = ws.pts.map(([u, v]) => [u * SCALE, v * SCALE]);
          let cx = 0, cz = 0;
          for (const [px, pz] of ptsM) { cx += px; cz += pz; }
          cx /= ptsM.length; cz /= ptsM.length;

          const sp = sampleSpine(cx, cz);
          if (sp) {
            const tanS = Math.tan(sp.sg.alpha);
            const rGrp = new THREE.Group();
            const rGeo = new THREE.ExtrudeGeometry(riserSec, { depth: 1.0, bevelEnabled: false, curveSegments: 6 });
            const rPos = rGeo.attributes.position;
            const yRiserTop = yTop - t;
            for (let vi = 0; vi < rPos.count; vi++) {
              const dx = rPos.getX(vi);
              const dz = rPos.getY(vi);
              const uFrac = rPos.getZ(vi);
              const yBot = Math.max(0.008, sp.yTop + dx * tanS);
              const yW = yBot + Math.max(0.02, yRiserTop - yBot) * uFrac;
              rPos.setXYZ(vi, dx, yW, -dz);
            }
            rPos.needsUpdate = true;
            rGeo.computeVertexNormals();
            const rMesh = new THREE.Mesh(rGeo, mats.steel);
            rMesh.castShadow = true; rMesh.receiveShadow = true;
            rGrp.add(rMesh);

            // ALWAYS 2+2 Deep Bottom Front/Rear Tabs (2.5×t) into corner spine (NEVER 1 per wall!)
            const botTabD = (m.tubeBotTabDepth != null ? m.tubeBotTabDepth : m.thickness * 2.5) * SCALE;
            const botTabCh = (m.tubeBotTabChamfer != null ? m.tubeBotTabChamfer : m.thickness * 0.62) * SCALE;
            const botTabGeo = this._makeChamferedTabGeo(botTabW, botTabD / sp.sg.cosA, t, botTabCh);
            for (const dxW of [-riserTubeD * 0.5 + t * 0.5, riserTubeD * 0.5 - t * 0.5]) {
              for (const zSgn of [-1, 1]) {
                const bt = new THREE.Mesh(botTabGeo, mats.tabBody || mats.steel);
                bt.position.set(dxW, Math.max(0.01, sp.yTop + dxW * tanS), zSgn * botTabZOff);
                bt.rotation.y = Math.PI / 2;
                bt.scale.y = -1;
                rGrp.add(bt);
              }
            }
            // ALWAYS 2+2 Shorter Chamfered Top Left/Right Tabs into winder U-tread!
            for (const zSign of [-1, 1]) {
              for (const dx of topXOffs) {
                const tt = new THREE.Mesh(topTabGeo, mats.tabBody || mats.steel);
                tt.position.set(dx, yRiserTop, zSign * halfZW);
                rGrp.add(tt);
              }
            }
            rGrp.position.set(sp.sx, 0, sp.sz);
            rGrp.rotation.y = sp.sg.rotY;
            grp.add(rGrp);
            this._registerHoverable(rGrp, Object.assign({}, riserPart, { instanceTag: `Stupić zaokreta #${ws.stepNum}` }));
            this.partNodes.push({ obj: rGrp, basePos: rGrp.position.clone(), explodeVec: new THREE.Vector3(0, 0.22, 0) });
          }

          if (this.showTreads) {
            const wGrp = new THREE.Group();
            const pts2 = ptsM.map(([px, pz]) => new THREE.Vector2(px, -pz));
            const sh = new THREE.Shape(pts2);
            const topGeo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
            topGeo.rotateX(-Math.PI / 2);
            const topMesh = new THREE.Mesh(topGeo, mats.treadTop);
            topMesh.position.y = yTop - t;
            topMesh.castShadow = true; topMesh.receiveShadow = true;
            wGrp.add(topMesh);

            // 50 mm downward folded lips around all edges of the winder U-tread
            for (let ei = 0; ei < ptsM.length; ei++) {
              const [x1, z1] = ptsM[ei], [x2, z2] = ptsM[(ei + 1) % ptsM.length];
              const elen = Math.hypot(x2 - x1, z2 - z1);
              if (elen < 0.02) continue;
              const sk = new THREE.Mesh(new THREE.BoxGeometry(elen, lipH - t, t), mats.treadTop);
              sk.position.set((x1 + x2) * 0.5, yTop - t - (lipH - t) * 0.5, (z1 + z2) * 0.5);
              sk.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
              sk.castShadow = true; sk.receiveShadow = true;
              wGrp.add(sk);
            }

            // Crisp top-surface laser-cut slot rims aligned with the vertical riser's ±Z top tabs!
            if (sp && mats.slotRim) {
              const rimGrp = new THREE.Group();
              rimGrp.position.set(sp.sx, yTop + 0.0005, sp.sz);
              rimGrp.rotation.y = sp.sg.rotY;
              for (const zSign of [-1, 1]) {
                const cz = zSign * halfZW;
                for (const dx of topXOffs) {
                  const rPts = [
                    new THREE.Vector3(dx - slotL * 0.5, 0, cz - slotW * 0.5),
                    new THREE.Vector3(dx + slotL * 0.5, 0, cz - slotW * 0.5),
                    new THREE.Vector3(dx + slotL * 0.5, 0, cz + slotW * 0.5),
                    new THREE.Vector3(dx - slotL * 0.5, 0, cz + slotW * 0.5),
                  ];
                  const rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rPts), mats.slotRim);
                  rim.userData.isSeamMarker = true;
                  rimGrp.add(rim);
                }
              }
              wGrp.add(rimGrp);
            }

            if (cfg.treadSurface === 'wood_inlay') {
              const wg = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: false });
              wg.rotateX(-Math.PI / 2);
              const wm = new THREE.Mesh(wg, mats.wood);
              wm.position.y = yTop + 0.001;
              wGrp.add(wm);
            }

            grp.add(wGrp);
            const wId = ids.winderPrefix ? `${ids.winderPrefix}${ws.index}` : `ZAVOJ_${ws.index}`;
            this._registerHoverable(wGrp, partMap[wId] || { id: wId, nameHr: `Zavojno U-gazište #${ws.stepNum}`, thickness: m.thickness, bends: 2, qty: 1 });
            this.partNodes.push({ obj: wGrp, basePos: wGrp.position.clone(), explodeVec: new THREE.Vector3(0, 0.46 + wIdx * 0.05, 0) });
          }
        });
      } else if (platformPolyM && platformPolyM.length >= 3) {
        // Flat Platform Deck + Central Spine Support Column to Floor!
        const sh = new THREE.Shape(platformPolyM.map(([px, pz]) => new THREE.Vector2(px, -pz)));
        const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false });
        pg.rotateX(-Math.PI / 2);
        const pm = new THREE.Mesh(pg, mats.treadTop);
        pm.position.y = platformYM - 0.055;
        pm.castShadow = true; pm.receiveShadow = true;
        grp.add(pm);
        this._registerHoverable(pm, partMap['PODEST'] || { id: 'PODEST', nameHr: 'Savijeni podest', thickness: m.thickness, bends: 4, qty: 1 });
        // Central steel support leg under corner spine vertex
        const midPt = spinePts[Math.floor(spinePts.length / 2)];
        if (midPt && midPt[1] > 0.15) {
          const colH = Math.max(0.1, midPt[1] - th);
          const col = new THREE.Mesh(new THREE.BoxGeometry(tw, colH, tw), mats.steel);
          col.position.set(midPt[0], colH * 0.5, midPt[2]);
          col.castShadow = true; col.receiveShadow = true;
          grp.add(col);
        }
      }

      return grp;
    }

    /**
     * Build a complete Flight (treads + left/right modular C-channel stringers + optional railing)
     * in local flight coordinates: starts at (0, 0, 0), rises along +X and +Y, width centered on Z.
     */
    _buildFlightAssembly(fl, segBounds, m, cfg, mats, partMap, flightBlends, flightBridges) {
      const fGrp = new THREE.Group();
      const g = fl.going * SCALE;
      const h = fl.riserHeight * SCALE;
      const webH = m.stringerHeight * SCALE;
      const flW = m.stringerFlange * SCALE;
      const t = m.thickness * SCALE;
      const halfW = (m.totalWidth / 2) * SCALE;
      const alpha = fl.angleRad;
      const cosA = Math.cos(alpha), sinA = Math.sin(alpha);
      const prefix = fl.tag ? `${fl.tag}_` : '';
      const treadPart = (fl.id === 'lower' && partMap['GAZISTE_D'])
        ? partMap['GAZISTE_D']
        : ((fl.id === 'upper' && partMap['GAZISTE_G']) ? partMap['GAZISTE_G'] : partMap['GAZISTE']);

      // 1. Folded Treads
      if (this.showTreads) {
        for (let i = 1; i <= fl.treads; i++) {
          const tread = this._buildTreadGroup(fl, m, cfg, mats);
          const basePos = new THREE.Vector3((i - 1) * g, i * h, 0);
          tread.position.copy(basePos);
          fGrp.add(tread);
          this.partNodes.push({
            obj: tread, basePos: basePos.clone(),
            explodeVec: new THREE.Vector3(0, 0.16 + (i / fl.treads) * 0.2, 0),
          });
          if (treadPart) {
            this._registerHoverable(tread, Object.assign({}, treadPart, {
              instanceTag: `Korak #${i}${fl.labelHr ? ` · ${fl.labelHr}` : ''}`,
            }));
          }
        }
      }

      // 2. Modular L-Profile Stringer Segments (Left & Right)
      // EXACT GEOMETRY:
      //   - TOP EDGE (y_local = 0) passes through (-nosM, h) at Step 1 and rises at angle alpha,
      //     kissing the exact theoretical sharp front nosing corner ("nevidljivi špic") of EVERY step!
      //   - BOTTOM END (si === 0): extends ALL THE WAY DOWN to the floor (y = 0) with a vertical front drop
      //     flush with Step 1 and a 100% HORIZONTAL FLAT FLOOR SEAT CUT flush with y = 0!
      //   - TOP END (si === last): vertical plumb cut flush with the upper concrete slab / landing (x = fl.run)!
      const nosM = (m.treadNosing || 0) * SCALE;
      const runM = fl.run * SCALE;
      const riseM = fl.riseTotal * SCALE;
      const rIn = Math.min(m.bendRadius * SCALE, flW * 0.35);
      const rOut = rIn + t;

      // Exact slope coordinates (in meters) relative to Step 1 sharp nosing (-nosM, h)
      const isUpperFlight = fl.id === 'upper' || ((fl.startY || 0) > 1);
      const sBotFloorM = (webH * cosA - h) / sinA;
      const sBotUpperPlumbM = -webH * Math.tan(alpha); // exact vertical plumb miter at x = -nosM for upper flight!
      const sTopTopM = Math.min((runM + nosM) / cosA, (riseM - h) / sinA);
      const sTopBotM = ((runM + nosM) - webH * sinA) / cosA;

      for (const side of ['L', 'R']) {
        const zSign = side === 'L' ? -1 : 1;
        const cutNose = isUpperFlight || (side === 'L' ? !!m.removeBottomNoseLeft : !!m.removeBottomNoseRight);
        const isSlopedFoot = !cutNose;
        const sBotFrontM = isSlopedFoot ? (-h / sinA) : (-h * sinA);
        const vBotFrontM = isSlopedFoot ? 0 : Math.min(webH - 0.001, h * cosA);

        for (let si = 0; si < segBounds.length - 1; si++) {
          const s0 = segBounds[si], s1 = segBounds[si + 1];
          const s0M = s0 * SCALE, s1M = s1 * SCALE;
          const isFirst = si === 0, isLast = si === segBounds.length - 2;
          const seg = new THREE.Group();

          // Local sloped X bounds relative to s0M
          const xTopL = 0;
          const xTopR = (isLast ? sTopTopM : s1M) - s0M;
          const xBotL = (isFirst ? (isUpperFlight ? sBotUpperPlumbM : Math.max(sBotFrontM + 0.005, sBotFloorM)) : s0M) - s0M;
          const xBotR = (isLast ? (isUpperFlight ? sTopBotM : Math.max(sBotFloorM + 0.03, sTopBotM)) : s1M) - s0M;
          const xFrontBot = sBotFrontM - s0M;
          const yFrontBot = -vBotFrontM;
          const gapR = 0; // Seamless flush butt-weld joints (no artificial gap when assembled!)

          const bSide = flightBlends && flightBlends[side];
          const startBlend = (isFirst && isUpperFlight && bSide && bSide.startPts) ? bSide.startPts : null;
          const endBlend = (isLast && bSide && bSide.endPts) ? bSide.endPts : null;
          const brSide = flightBridges && flightBridges[side];
          const startBr = (isFirst && isUpperFlight && brSide && brSide.startBridge) ? brSide.startBridge : null;
          const endBr = (isLast && brSide && brSide.endBridge) ? brSide.endBridge : null;
          const segOxPre = -nosM + s0M * cosA;
          const segOyPre = h + s0M * sinA;
          const toSegLoc = (xw, yw) => {
            const dx = xw - segOxPre, dy = yw - segOyPre;
            return [dx * cosA + dy * sinA, -dx * sinA + dy * cosA];
          };
          const dropFl = webH / Math.max(0.25, cosA);
          const xBotLFl = startBr ? (xBotL + startBr.dCut * SCALE) : xBotL;
          const xBotRFl = endBr ? (xBotR - endBr.dCut * SCALE) : (xBotR - gapR);

          // (A) TRUE SOLID VERTICAL WEB WITH REAL PUNCHED-THROUGH LASER SLOTS, ROUNDED TOP BLENDS & BRIDGE SEATS!
          const xBotRWeb = isLast ? (endBr ? (xBotRFl) : (xBotR + rOut * Math.tan(alpha))) : (xBotR - gapR);
          const xBotLWeb = (isFirst && isUpperFlight) ? (startBr ? (xBotLFl) : (-(webH - rOut) * Math.tan(alpha) - s0M)) : 0;
          const webVerts = [];
          const pushTopEnd = () => {
            if (endBlend && endBlend.length) {
              for (const [dxMm, dyMm] of endBlend) {
                const dx = dxMm * SCALE, dy = dyMm * SCALE;
                webVerts.push([xTopR + dx * cosA + dy * sinA, -dx * sinA + dy * cosA]);
              }
            } else {
              webVerts.push([xTopR - gapR, 0]);
            }
          };
          if (isFirst && isUpperFlight) {
            if (startBr) {
              webVerts.push(toSegLoc(-nosM, (h - dropFl) + startBr.yChordMid * SCALE + rOut / Math.max(0.25, Math.cos(startBr.beta))));
            } else {
              webVerts.push([xBotLWeb, -(webH - rOut)]);
            }
            if (startBlend && startBlend.length) {
              for (const [dxMm, dyMm] of startBlend) {
                const dx = dxMm * SCALE, dy = dyMm * SCALE;
                webVerts.push([xTopL + dx * cosA + dy * sinA, -dx * sinA + dy * cosA]);
              }
            } else {
              webVerts.push([xTopL, 0]);
            }
            pushTopEnd();
            webVerts.push([xBotRWeb, -(webH - rOut)]);
            if (startBr) webVerts.push([xBotLFl, -(webH - rOut)]);
          } else if (isFirst) {
            webVerts.push([xFrontBot, yFrontBot]);
            if (!isSlopedFoot) webVerts.push([xTopL, 0]);
            pushTopEnd();
            if (endBr) {
              webVerts.push(toSegLoc(runM, (riseM - dropFl) + endBr.yChordMid * SCALE + rOut / Math.max(0.25, Math.cos(endBr.beta))));
            }
            webVerts.push([xBotRWeb, -(webH - rOut)]);
            webVerts.push([xBotL, -(webH - rOut)]);
            webVerts.push([xBotL, -webH]);
          } else {
            webVerts.push([0, -(webH - rOut)]);
            webVerts.push([0, 0]);
            pushTopEnd();
            if (endBr) {
              webVerts.push(toSegLoc(runM, (riseM - dropFl) + endBr.yChordMid * SCALE + rOut / Math.max(0.25, Math.cos(endBr.beta))));
            }
            webVerts.push([xBotRWeb, -(webH - rOut)]);
          }

          const webShape = new THREE.Shape();
          webVerts.forEach(([vx, vy], idx) => {
            if (idx === 0) webShape.moveTo(vx, vy);
            else webShape.lineTo(vx, vy);
          });
          webShape.closePath();

          // Exact point-in-polygon + edge clearance check so punched holes NEVER intersect outer web boundary
          const ptStrictlyInside = (px, py, margin) => {
            let inside = false;
            for (let a = 0, b = webVerts.length - 1; a < webVerts.length; b = a++) {
              const [xi, yi] = webVerts[a], [xj, yj] = webVerts[b];
              if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
              const dxE = xj - xi, dyE = yj - yi;
              const l2 = dxE * dxE + dyE * dyE || 1e-9;
              const proj = Math.max(0, Math.min(1, ((px - xi) * dxE + (py - yi) * dyE) / l2));
              if (Math.hypot(px - (xi + proj * dxE), py - (yi + proj * dyE)) < margin) return false;
            }
            return inside;
          };

          // Punch REAL laser-cut Tab & Slot rectangular openings (+0.20 mm clearance on all 4 sides!)
          // Transformed directly from exact 3D tread tab world centers -> segment local (u, yLocal)
          const slotW = (m.tabLength + 2 * m.tabClearance) * SCALE;
          const slotH = (m.thickness + 2 * m.tabClearance) * SCALE;
          const hwS = slotW / 2, hhS = slotH / 2;
          const plateDM = fl.treadPlateDepth * SCALE;
          const tabLM = m.tabLength * SCALE;
          const offM = m.tabEdgeOffset * SCALE;
          const segOx = -nosM + s0M * cosA;
          const segOy = h + s0M * sinA;

          for (let i = 1; i <= fl.treads; i++) {
            for (let k = 0; k < m.tabCount; k++) {
              const distFromFrontM = m.tabCount === 1
                ? plateDM / 2
                : (offM + tabLM / 2) + (k / (m.tabCount - 1)) * Math.max(0.01, plateDM - 2 * offM - tabLM);
              const xf = (i - 1) * g - nosM + distFromFrontM;
              const yf = i * h - t / 2;
              const dx = xf - segOx, dy = yf - segOy;
              const u = dx * cosA + dy * sinA;
              const yLoc = -dx * sinA + dy * cosA;

              // 4 corners of horizontal slot rotated by -alpha into segment-local frame
              const corners = [[-hwS, -hhS], [hwS, -hhS], [hwS, hhS], [-hwS, hhS]].map(([lx, ly]) => [
                u + lx * cosA + ly * sinA,
                yLoc - lx * sinA + ly * cosA,
              ]);
              if (corners.every(([cx, cy]) => ptStrictlyInside(cx, cy, 0.0025))) {
                const hole = new THREE.Path();
                hole.moveTo(corners[0][0], corners[0][1]);
                hole.lineTo(corners[1][0], corners[1][1]);
                hole.lineTo(corners[2][0], corners[2][1]);
                hole.lineTo(corners[3][0], corners[3][1]);
                hole.closePath();
                webShape.holes.push(hole);
                // Crisp outer laser-cut slot rim so punched slots are unmistakably readable even on RAL 9005 matte black!
                if (mats.slotRim) {
                  const zRim = zSign === -1 ? (-halfW - 0.0003) : (halfW + 0.0003);
                  const rimPts = corners.map(([cx, cy]) => new THREE.Vector3(cx, cy, zRim));
                  const rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rimPts), mats.slotRim);
                  rim.userData.isSeamMarker = true;
                  seg.add(rim);
                }
              }
            }
          }

          const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: t, bevelEnabled: false, curveSegments: 8 });
          if (zSign === -1) {
            webGeo.translate(0, 0, -halfW);
          } else {
            webGeo.translate(0, 0, halfW - t);
          }
          const webMesh = new THREE.Mesh(webGeo, mats.steel);
          webMesh.castShadow = true;
          webMesh.receiveShadow = true;
          seg.add(webMesh);

          // (B) TRUE SOLID ROUNDED 90° BEND (R_in = t / R_out = 2t) + 80 mm BOTTOM INWARD FLANGE
          // Trimmed cleanly at elbow bridge seats (PL_SPOJ_UNUT_D / G) or sheared vertically flush at straight miter joints!
          const flangeLen = Math.max(0.01, xBotRFl - xBotLFl);
          const cornerShape = new THREE.Shape();
          const yBot = -webH;
          cornerShape.moveTo(0, yBot + rOut);
          cornerShape.lineTo(t, yBot + rOut);
          cornerShape.absarc(t + rIn, yBot + t + rIn, rIn, Math.PI, Math.PI * 1.5, false);
          cornerShape.lineTo(flW, yBot + t);
          cornerShape.lineTo(flW, yBot);
          cornerShape.lineTo(rOut, yBot);
          cornerShape.absarc(rOut, yBot + rOut, rOut, Math.PI * 1.5, Math.PI, true);
          cornerShape.closePath();

          const flGeo = new THREE.ExtrudeGeometry(cornerShape, { depth: flangeLen, bevelEnabled: false, curveSegments: 8 });
          flGeo.rotateY(Math.PI / 2);
          if (zSign === -1) {
            flGeo.scale(1, 1, -1);
            flGeo.translate(xBotLFl, 0, -halfW);
          } else {
            flGeo.translate(xBotLFl, 0, halfW);
          }
          // EXACT VERTICAL MITER SHEAR on non-bridged ends so bottom bend & 80mm flange meet with 0.00 mm V-notch!
          const flPos = flGeo.attributes.position;
          const tanA = Math.tan(alpha);
          for (let vi = 0; vi < flPos.count; vi++) {
            const vx = flPos.getX(vi), vy = flPos.getY(vi);
            if (isFirst && isUpperFlight && !startBr && Math.abs(vx - xBotLFl) < 0.0005) {
              flPos.setX(vi, vx + (vy - yBot) * tanA);
            } else if (isLast && !endBr && Math.abs(vx - xBotRFl) < 0.0005) {
              flPos.setX(vi, vx + (vy - yBot) * tanA);
            }
          }
          flPos.needsUpdate = true;
          flGeo.computeVertexNormals();
          const flMesh = new THREE.Mesh(flGeo, mats.steel);
          flMesh.castShadow = true;
          flMesh.receiveShadow = true;
          seg.add(flMesh);

          // Seamless welded look when assembled (individual pieces still highlight bright gold on hover & separate with Rastavi!)

          // Origin of segment s0 on the exact theoretical nosing line starting at (-nosM, h)
          const basePos = new THREE.Vector3(segOx, segOy, 0);
          seg.position.copy(basePos);
          seg.rotation.z = alpha;
          fGrp.add(seg);

          const strId = `OBR_${prefix}${side === 'R' ? 'D' : 'L'}_S${si + 1}`;
          const strPart = partMap[strId] || {
            id: strId,
            nameHr: `${side === 'R' ? 'Desna' : 'Lijeva'} L-obrazina — Segm. ${si + 1}`,
            thickness: m.thickness, bends: 1, qty: 1,
          };
          this._registerHoverable(seg, strPart);

          const spread = (si - (segBounds.length - 2) / 2) * 0.2;
          this.partNodes.push({
            obj: seg, basePos: basePos.clone(),
            explodeVec: new THREE.Vector3(spread * cosA, spread * sinA, zSign * 0.34),
          });
        }
      }

      // 3. Optional Railing on this flight
      if (cfg.railing !== 'none') {
        const sides = cfg.railing === 'both' ? [-1, 1] : (cfg.railing === 'left' ? [-1] : [1]);
        const runM = fl.run * SCALE, riseM = fl.riseTotal * SCALE, slM = fl.slopeLength * SCALE;
        const postH = 0.95;
        for (const zSign of sides) {
          const rGrp = new THREE.Group();
          const rz = zSign * (halfW + 0.022);
          const nPosts = Math.max(2, Math.round(runM / 0.95) + 1);
          const pGeo = new THREE.BoxGeometry(0.04, postH, 0.014);
          for (let i = 0; i < nPosts; i++) {
            const frac = i / (nPosts - 1);
            const post = new THREE.Mesh(pGeo, mats.rail);
            post.position.set(frac * runM, frac * riseM + postH / 2, rz);
            rGrp.add(post);
          }
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(slM + 0.08, 0.032, 0.044), mats.rail);
          topRail.position.set(runM / 2, riseM / 2 + postH, rz);
          topRail.rotation.z = alpha;
          rGrp.add(topRail);
          for (const fh of [0.35, 0.57, 0.78]) {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, slM, 8), mats.rail);
            rod.rotation.z = alpha - Math.PI / 2;
            rod.position.set(runM / 2, riseM / 2 + postH * fh, rz);
            rGrp.add(rod);
          }
          fGrp.add(rGrp);
          this._registerHoverable(rGrp, {
            id: zSign < 0 ? 'OGRADA_L' : 'OGRADA_D',
            nameHr: `Čelična ograda — ${zSign < 0 ? 'Lijeva strana' : 'Desna strana'}`,
            flatW: Math.round(fl.slopeLength), flatH: 950, thickness: 14, bends: 0, qty: 1,
          });
          this.partNodes.push({ obj: rGrp, basePos: new THREE.Vector3(0, 0, 0), explodeVec: new THREE.Vector3(0, 0.32, zSign * 0.38) });
        }
      }

      return fGrp;
    }

    /**
     * Build a TRUE SOLID mitered sheet-metal L-Profile corner stringer segment (vertical web + rounded R_in/R_out bend + 80mm bottom inward flange)
     * spanning horizontally from (x1, z1) at top height y1 (vertical drop d1) to (x2, z2) at top height y2 (vertical drop d2),
     * so BOTH top and bottom edges meet neighboring straight & corner L-profiles with 0.00 mm step!
     * Plus REAL PUNCHED-THROUGH LASER SLOTS for winder tread tabs!
     */
    _buildMiteredLStringerSeg(x1, z1, y1, d1, x2, z2, y2, d2, inwardSign, slotSpecs, m, mats, topBlend, flangeOpts) {
      const grp = new THREE.Group();
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.02) return grp;
      const t = m.thickness * SCALE;
      const flW = m.stringerFlange * SCALE;
      const rIn = Math.min(m.bendRadius * SCALE, flW * 0.35);
      const rOut = rIn + t;
      const dyTop = y2 - y1;
      const yb1 = y1 - d1, yb2 = y2 - d2;
      const dyBot = yb2 - yb1;
      const capStart = (flangeOpts && flangeOpts.horzCapStart) ? Math.min(len * 0.4, flangeOpts.horzCapStart * SCALE) : 0;
      const capEnd = (flangeOpts && flangeOpts.horzCapEnd) ? Math.min(len * 0.4, flangeOpts.horzCapEnd * SCALE) : 0;
      const brStart = flangeOpts && flangeOpts.startBridge;
      const brEnd = flangeOpts && flangeOpts.endBridge;
      const uFlStart = capStart > 0 ? capStart : (brStart ? Math.min(len * 0.4, Math.max(0, brStart.p2x * SCALE)) : 0);
      const uFlEnd = capEnd > 0 ? (len - capEnd) : (brEnd ? Math.max(len * 0.6, Math.min(len, len + brEnd.p1x * SCALE)) : len);
      const bendSpan = Math.max(0.01, uFlEnd - uFlStart);
      const alphaBot = Math.atan2(dyBot, bendSpan);
      const cosB = Math.cos(alphaBot);
      const rOutDropV = rOut / Math.max(0.25, cosB);

      // Vertical web in local (uAlong: 0..len, yWorld) plane — EXACT vertical miter edges at u=0 and u=len
      // with continuous one-line sweeping top ribbon AND flat horizontal seat over PL_KUT_VANJ!
      const webShape = new THREE.Shape();
      if (capStart > 0) {
        webShape.moveTo(0, yb1 + t);
      } else if (brStart) {
        webShape.moveTo(0, yb1 + brStart.yChordMid * SCALE + rOut / Math.max(0.25, Math.cos(brStart.beta)));
      } else {
        webShape.moveTo(0, yb1 + rOutDropV);
      }
      if (topBlend && topBlend.fullPts && topBlend.fullPts.length) {
        for (const [uMm, yWMm] of topBlend.fullPts) webShape.lineTo(uMm * SCALE, yWMm * SCALE);
      } else {
        if (topBlend && topBlend.startPts && topBlend.startPts.length) {
          for (const [dxMm, dyMm] of topBlend.startPts) webShape.lineTo(dxMm * SCALE, y1 + dyMm * SCALE);
        } else {
          webShape.lineTo(0, y1);
        }
        if (topBlend && topBlend.endPts && topBlend.endPts.length) {
          for (const [dxMm, dyMm] of topBlend.endPts) webShape.lineTo(len + dxMm * SCALE, y2 + dyMm * SCALE);
        } else {
          webShape.lineTo(len, y2);
        }
      }
      if (capEnd > 0) {
        webShape.lineTo(len, yb2 + t);
        webShape.lineTo(uFlEnd, yb2 + t);
        webShape.lineTo(uFlEnd, yb2 + rOutDropV);
      } else if (brEnd) {
        webShape.lineTo(len, yb2 + brEnd.yChordMid * SCALE + rOut / Math.max(0.25, Math.cos(brEnd.beta)));
        webShape.lineTo(uFlEnd, yb1 + (yb2 - yb1) * (uFlEnd / len) + rOutDropV);
      } else {
        webShape.lineTo(len, yb2 + rOutDropV);
      }
      if (capStart > 0) {
        webShape.lineTo(uFlStart, yb1 + rOutDropV);
        webShape.lineTo(uFlStart, yb1 + t);
      } else if (brStart) {
        webShape.lineTo(uFlStart, yb1 + (yb2 - yb1) * (uFlStart / len) + rOutDropV);
      }
      webShape.closePath();

      // Punch REAL horizontal laser slots (30.4 x (t+0.4) mm) cleanly through the corner L-stringer web!
      // Evaluate the ACTUAL curved topBlend.fullPts height at u so slots on concave/convex curves are NEVER skipped!
      const evalTopAtU = (uM) => {
        if (topBlend && topBlend.fullPts && topBlend.fullPts.length >= 2) {
          const pts = topBlend.fullPts;
          const uMm = uM / SCALE;
          if (uMm <= pts[0][0]) return pts[0][1] * SCALE;
          if (uMm >= pts[pts.length - 1][0]) return pts[pts.length - 1][1] * SCALE;
          for (let i = 0; i < pts.length - 1; i++) {
            if (uMm <= pts[i + 1][0] + 1e-4) {
              const span = Math.max(1e-6, pts[i + 1][0] - pts[i][0]);
              const fr = (uMm - pts[i][0]) / span;
              return (pts[i][1] + (pts[i + 1][1] - pts[i][1]) * fr) * SCALE;
            }
          }
        }
        return y1 + (uM / len) * dyTop;
      };
      if (slotSpecs && slotSpecs.length) {
        const slotW = (m.tabLength + 2 * m.tabClearance) * SCALE;
        const slotH = (m.thickness + 2 * m.tabClearance) * SCALE;
        const hw = slotW / 2, hh = slotH / 2;
        for (const sl of slotSpecs) {
          const u = sl.u, cy = sl.y;
          const yTopAtU = Math.min(evalTopAtU(u - hw), evalTopAtU(u + hw));
          const yBotAtU = yb1 + (u / len) * dyBot + rOutDropV;
          if (u - hw > 0.006 && u + hw < len - 0.006 && cy + hh < yTopAtU - 0.0015 && cy - hh > yBotAtU + 0.003) {
            const hole = new THREE.Path();
            hole.moveTo(u - hw, cy - hh);
            hole.lineTo(u + hw, cy - hh);
            hole.lineTo(u + hw, cy + hh);
            hole.lineTo(u - hw, cy + hh);
            hole.closePath();
            webShape.holes.push(hole);
            if (mats.slotRim) {
              const zRim = inwardSign < 0 ? 0.0003 : -0.0003;
              const rimPts = [
                new THREE.Vector3(u - hw, cy - hh, zRim),
                new THREE.Vector3(u + hw, cy - hh, zRim),
                new THREE.Vector3(u + hw, cy + hh, zRim),
                new THREE.Vector3(u - hw, cy + hh, zRim),
              ];
              const rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rimPts), mats.slotRim);
              rim.userData.isSeamMarker = true;
              grp.add(rim);
            }
          }
        }
      }

      const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: t, bevelEnabled: false });
      if (inwardSign < 0) webGeo.translate(0, 0, -t);
      const webMesh = new THREE.Mesh(webGeo, mats.steel);
      webMesh.castShadow = true;
      webMesh.receiveShadow = true;
      grp.add(webMesh);

      // ZERO-NOTCH VERTEX-SHEARED 90° BEND + 80 mm BOTTOM INWARD FLANGE!
      // Both ends lie 100% flush on the exact vertical miter planes u = 0 and u = len (0.00 mm V-gap with neighbors!),
      // with optional 45° inward relief on outer 90° corners so perpendicular flanges never clash!
      const cornerShape = new THREE.Shape();
      cornerShape.moveTo(0, rOut);
      cornerShape.lineTo(t, rOut);
      cornerShape.absarc(t + rIn, t + rIn, rIn, Math.PI, Math.PI * 1.5, false);
      cornerShape.lineTo(flW, t);
      cornerShape.lineTo(flW, 0);
      cornerShape.lineTo(rOut, 0);
      cornerShape.absarc(rOut, rOut, rOut, Math.PI * 1.5, Math.PI, true);
      cornerShape.closePath();

      const miter45Start = !!(flangeOpts && flangeOpts.miter45Start);
      const miter45End = !!(flangeOpts && flangeOpts.miter45End);
      const flSpan = Math.max(0.01, uFlEnd - uFlStart);
      const flGeo = new THREE.ExtrudeGeometry(cornerShape, { depth: flSpan, bevelEnabled: false, curveSegments: 8 });
      const pos = flGeo.attributes.position;
      const invCosB = 1 / Math.max(0.25, cosB);
      for (let i = 0; i < pos.count; i++) {
        const xS = pos.getX(i); // 0..flW inward from outer web face
        const yS = pos.getY(i); // 0..rOut perpendicular height above outer bottom face
        let u = uFlStart + pos.getZ(i); // [uFlStart .. uFlEnd]
        if (miter45Start && !brStart && !capStart && u < 0.0005) u = Math.min(len * 0.45, Math.max(0, xS - t));
        if (miter45End && !brEnd && !capEnd && u > len - 0.0005) u = len - Math.min(len * 0.45, Math.max(0, xS - t));
        const frac = (u - uFlStart) / bendSpan;
        const yBase = yb1 + (yb2 - yb1) * frac;
        pos.setXYZ(i, u, yBase + yS * invCosB, inwardSign * xS);
      }
      pos.needsUpdate = true;
      flGeo.computeVertexNormals();
      const flMesh = new THREE.Mesh(flGeo, mats.steel);
      flMesh.castShadow = true;
      flMesh.receiveShadow = true;
      grp.add(flMesh);

      // Seamless welded appearance when assembled (hover turns each piece bright gold; Rastavi separates every piece!)
      grp.position.set(x1, 0, z1);
      grp.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      return grp;
    }

    /**
     * Build TRUE SOLID 3D Triangular/Winder Turn:
     * - L-Shaped (SteelCalcPro Side-Stringer style!): 5 balanced fanned folded sheet-metal winder treads
     *   supported by 4 continuous self-supporting mitered L-profile corner stringers (NO corner post!)
     *   with REAL punched Tab & Slot joints and smooth rounded top-edge transitions!
     * - U-Shaped: 6×30° folded winder treads + outer corner stringers + center pivot support.
     */
    _buildWinderTurn(shape, landing, flights, m, cfg, mats, partMap, blends, bridges) {
      const grp = new THREE.Group();
      const t = m.thickness * SCALE;
      const lipH = m.stepFrontLip * SCALE;
      const webH = m.stringerHeight * SCALE;
      const tabD = m.tabDepth * SCALE;
      const tabL = m.tabLength * SCALE;
      const ch = Math.min((m.tabChamfer || 1.5) * SCALE, tabD * 0.9, tabL * 0.35);
      const yEntry = landing.elevationY * SCALE;
      const yExit = landing.exitY * SCALE;

      // Helper to build one chamfered sheet-metal tab along a directed wall edge
      const makeChamferedTab = (cx, yTop, cz, rotY, outSign) => {
        const ts = new THREE.Shape();
        ts.moveTo(-tabL / 2, 0);
        ts.lineTo(-tabL / 2, tabD - ch);
        ts.lineTo(-tabL / 2 + ch, tabD);
        ts.lineTo(tabL / 2 - ch, tabD);
        ts.lineTo(tabL / 2, tabD - ch);
        ts.lineTo(tabL / 2, 0);
        ts.closePath();
        const tg = new THREE.ExtrudeGeometry(ts, { depth: t, bevelEnabled: false });
        tg.rotateX(Math.PI / 2);
        const mesh = new THREE.Mesh(tg, mats.tabBody || mats.treadTop);
        if (outSign < 0) mesh.scale.z = -1;
        mesh.position.set(cx, yTop, cz);
        mesh.rotation.y = rotY;
        mesh.castShadow = true;
        return mesh;
      };

      if (shape === 'l_shaped' && landing.dIn > 0) {
        // Local origin (0, 0) = EXACT outer corner O! Inner corner I = (W, W); turnSpan L = W + 2.5*dIn!
        const W = landing.width * SCALE;
        const L = landing.turnSpan * SCALE;
        const R = m.riserHeight * SCALE;
        const flLow = flights[0], flUp = flights[1] || flights[0];
        const dropLow = webH / Math.cos(flLow.angleRad);
        const dropUp = webH / Math.cos(flUp.angleRad);
        const innerRunM = 2.5 * landing.dIn * SCALE;
        const steepAngL = Math.atan2(5.0 * R, Math.max(0.12, 2 * innerRunM));
        const dropSteepL = (webH * 0.90) / Math.max(0.56, Math.cos(steepAngL));
        const dropCorner = Math.max(dropLow, dropUp, R + lipH + m.stringerThroat * SCALE + t, dropSteepL);
        const yMid = yEntry + 2.5 * R;
        const yEnd = yEntry + 5.0 * R; // exact top-edge height at start of upper straight flight!

        // Collect real Tab & Slot positions on each of the 4 mitered corner L-stringers!
        const slotsOutLow = [], slotsOutUp = [], slotsInLow = [], slotsInUp = [];

        // 1. Solid Folded 5 Fanned Winder Treads — EACH REGISTERED AS ITS OWN SEPARATE PIECE FOR EXPLODED VIEW!
        if (this.showTreads) {
          landing.winderSteps.forEach((ws, wIdx) => {
            const wGrp = new THREE.Group();
            const yTop = ws.elevationY * SCALE;
            const insetPts = ws.pts.map(([uMm, vMm]) => {
              let u = uMm * SCALE, v = vMm * SCALE;
              if (u < 0.001) u = t + 0.0004;
              if (v < 0.001) v = t + 0.0004;
              if (Math.abs(u - W) < 0.001 && v >= W - 0.001) u = W - t - 0.0004;
              if (Math.abs(v - W) < 0.001 && u >= W - 0.001) v = W - t - 0.0004;
              return [u, v];
            });
            const pts2 = insetPts.map(([u, v]) => new THREE.Vector2(u, -v));
            const sh = new THREE.Shape(pts2);
            const topGeo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
            topGeo.rotateX(-Math.PI / 2);
            const topMesh = new THREE.Mesh(topGeo, mats.treadTop);
            topMesh.position.y = yTop - t;
            topMesh.castShadow = true;
            topMesh.receiveShadow = true;
            wGrp.add(topMesh);

            // Folded downward skirts ONLY on free front/rear step edges (never poking sideways into L-stringer webs!)
            for (let i = 0; i < insetPts.length; i++) {
              const [x1, z1] = insetPts[i], [x2, z2] = insetPts[(i + 1) % insetPts.length];
              const edgeLen = Math.hypot(x2 - x1, z2 - z1);
              if (edgeLen < 0.015) continue;
              const [u1, v1] = ws.pts[i], [u2, v2] = ws.pts[(i + 1) % ws.pts.length];
              const onWall = (Math.abs(u1) < 1 && Math.abs(u2) < 1)
                || (Math.abs(v1) < 1 && Math.abs(v2) < 1)
                || (Math.abs(u1 - landing.width) < 1 && Math.abs(u2 - landing.width) < 1 && v1 >= landing.width - 1 && v2 >= landing.width - 1)
                || (Math.abs(v1 - landing.width) < 1 && Math.abs(v2 - landing.width) < 1 && u1 >= landing.width - 1 && u2 >= landing.width - 1);
              if (onWall) continue;
              const skirt = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, lipH - t, t), mats.treadTop);
              skirt.position.set((x1 + x2) / 2, yTop - t - (lipH - t) / 2, (z1 + z2) / 2);
              skirt.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
              skirt.castShadow = true;
              skirt.receiveShadow = true;
              wGrp.add(skirt);
            }

            for (let i = 0; i < ws.pts.length; i++) {
              const [u1, v1] = ws.pts[i], [u2, v2] = ws.pts[(i + 1) % ws.pts.length];
              const x1 = u1 * SCALE, z1 = v1 * SCALE, x2 = u2 * SCALE, z2 = v2 * SCALE;
              const elen = Math.hypot(x2 - x1, z2 - z1);
              if (elen < 0.045) continue;
              const nT = elen > 0.19 ? 2 : 1;
              const fracs = nT === 2 ? [0.28, 0.72] : [0.5];
              if (Math.abs(x1) < 0.001 && Math.abs(x2) < 0.001) {
                for (const fr of fracs) {
                  const zc = z1 + (z2 - z1) * fr;
                  slotsOutLow.push({ u: L - zc, y: yTop - t / 2 });
                  wGrp.add(makeChamferedTab(t, yTop, zc, -Math.PI / 2, 1));
                }
              } else if (Math.abs(z1) < 0.001 && Math.abs(z2) < 0.001) {
                for (const fr of fracs) {
                  const xc = x1 + (x2 - x1) * fr;
                  slotsOutUp.push({ u: xc, y: yTop - t / 2 });
                  wGrp.add(makeChamferedTab(xc, yTop, t, 0, -1));
                }
              } else if (Math.abs(x1 - W) < 0.001 && Math.abs(x2 - W) < 0.001) {
                for (const fr of fracs) {
                  const zc = z1 + (z2 - z1) * fr;
                  slotsInLow.push({ u: L - zc, y: yTop - t / 2 });
                  wGrp.add(makeChamferedTab(W - t, yTop, zc, Math.PI / 2, 1));
                }
              } else if (Math.abs(z1 - W) < 0.001 && Math.abs(z2 - W) < 0.001) {
                for (const fr of fracs) {
                  const xc = x1 + (x2 - x1) * fr;
                  slotsInUp.push({ u: xc - W, y: yTop - t / 2 });
                  wGrp.add(makeChamferedTab(xc, yTop, W - t, 0, 1));
                }
              }
            }

            if (cfg.treadSurface === 'wood_inlay') {
              const woodGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: false });
              woodGeo.rotateX(-Math.PI / 2);
              const woodMesh = new THREE.Mesh(woodGeo, mats.wood);
              woodMesh.position.y = yTop + 0.001;
              woodMesh.castShadow = true;
              woodMesh.receiveShadow = true;
              wGrp.add(woodMesh);
            }

            grp.add(wGrp);
            const wPart = partMap[`ZAVOJ_${ws.index}`] || {
              id: `ZAVOJ_${ws.index}`, nameHr: `Zavojno gazište #${ws.stepNum}`, thickness: m.thickness, bends: 2, qty: 1,
            };
            this._registerHoverable(wGrp, wPart);
            this.partNodes.push({
              obj: wGrp,
              basePos: wGrp.position.clone(),
              explodeVec: new THREE.Vector3(0, 0.16 + wIdx * 0.07, 0),
            });
          });
        }

        // 2. FOUR SEPARATE, INDIVIDUALLY BENT MITERED L-PROFILE CORNER PIECES (each explodes & highlights independently!)
        const addCornerPiece = (partId, segObj, expX, expY, expZ) => {
          grp.add(segObj);
          this._registerHoverable(segObj, partMap[partId] || { id: partId, nameHr: partId, thickness: m.thickness, bends: 1, qty: 1 });
          this.partNodes.push({
            obj: segObj,
            basePos: segObj.position.clone(),
            explodeVec: new THREE.Vector3(expX, expY, expZ),
          });
        };
        addCornerPiece('OBR_ZAVOJ_VANJ_D', this._buildMiteredLStringerSeg(0, L, yEntry, dropLow, 0, 0, yMid, dropCorner, +1, slotsOutLow, m, mats, blends && blends.outLow, { horzCapEnd: m.stringerFlange }), -0.38, -0.04, 0.08);
        addCornerPiece('OBR_ZAVOJ_VANJ_G', this._buildMiteredLStringerSeg(0, 0, yMid, dropCorner, L, 0, yEnd, dropUp, +1, slotsOutUp, m, mats, blends && blends.outUp, { horzCapStart: m.stringerFlange }), 0.08, 0.04, -0.38);
        addCornerPiece('OBR_ZAVOJ_UNUT_D', this._buildMiteredLStringerSeg(W, L, yEntry, dropLow, W, W, yMid, dropCorner, -1, slotsInLow, m, mats, blends && blends.inLow, { startBridge: bridges && bridges.inLow }), 0.34, -0.04, 0.14);
        addCornerPiece('OBR_ZAVOJ_UNUT_G', this._buildMiteredLStringerSeg(W, W, yMid, dropCorner, L, W, yEnd, dropUp, -1, slotsInUp, m, mats, blends && blends.inUp, { endBridge: bridges && bridges.inUp }), 0.14, 0.04, 0.34);

        // 3. Laser-cut Inner 90° Bottom Corner Closing Plate (PL_KUT_UNUT — SolidWorks 80×80 square with crisp R4 corner!)
        const flW = m.stringerFlange * SCALE;
        const rCor = ((bridges && bridges.rCorner) || 4) * SCALE;
        const gusShape = new THREE.Shape();
        // Shape (sx in [-flW..0], sy in [0..flW]) -> rotateX(-PI/2) -> world x in [W-flW..W], z in [W-flW..W]
        gusShape.moveTo(-rCor, 0);
        gusShape.lineTo(-flW, 0);
        gusShape.lineTo(-flW, flW - rCor);
        gusShape.absarc(-flW + rCor, flW - rCor, rCor, Math.PI, Math.PI / 2, true);
        gusShape.lineTo(0, flW);
        gusShape.lineTo(0, rCor);
        gusShape.absarc(-rCor, rCor, rCor, 0, -Math.PI / 2, true);
        gusShape.closePath();
        const gusGeo = new THREE.ExtrudeGeometry(gusShape, { depth: t, bevelEnabled: false, curveSegments: 12 });
        gusGeo.rotateX(-Math.PI / 2);
        const gusMesh = new THREE.Mesh(gusGeo, mats.steel);
        gusMesh.position.set(W, yMid - dropCorner, W);
        gusMesh.castShadow = true;
        gusMesh.receiveShadow = true;
        addCornerPiece('PL_KUT_UNUT', gusMesh, 0.24, -0.22, 0.24);

        // 3B. Matching Laser-cut Outer 90° Horizontal Bottom Corner Plate (PL_KUT_VANJ — identical 80×80 R4 twin at (0,0)!)
        const outGusShape = new THREE.Shape();
        // sx in [0..flW], sy in [-flW..0] -> rotateX(-PI/2) -> world x in [0..flW], z in [0..flW], outer corner (0,0) rounded rCor!
        outGusShape.moveTo(rCor, 0);
        outGusShape.lineTo(flW, 0);
        outGusShape.lineTo(flW, -flW + rCor);
        outGusShape.absarc(flW - rCor, -flW + rCor, rCor, 0, -Math.PI / 2, true);
        outGusShape.lineTo(0, -flW);
        outGusShape.lineTo(0, -rCor);
        outGusShape.absarc(rCor, -rCor, rCor, Math.PI, Math.PI / 2, true);
        outGusShape.closePath();
        const outGusGeo = new THREE.ExtrudeGeometry(outGusShape, { depth: t, bevelEnabled: false, curveSegments: 12 });
        outGusGeo.rotateX(-Math.PI / 2);
        const outGusMesh = new THREE.Mesh(outGusGeo, mats.steel);
        outGusMesh.position.set(0, yMid - dropCorner, 0);
        outGusMesh.castShadow = true;
        outGusMesh.receiveShadow = true;
        addCornerPiece('PL_KUT_VANJ', outGusMesh, -0.24, -0.22, -0.24);

        // 4. Laser-cut Rounded-Corner Bottom Elbow Weld Bridge Plates (PL_SPOJ_UNUT_D & PL_SPOJ_UNUT_G)
        const buildBridgePlate = (br, ox, oy, oz, rotY, expX, expY, expZ) => {
          if (!br) return;
          const cl = br.chordLen * SCALE, rPl = br.rPl * SCALE;
          const ps = new THREE.Shape();
          // sx in [0..cl], sy in [0..flW] (outer corners at sy=0 rounded rPl!) -> rotateX(-PI/2) -> x:[0..cl], y:[0..t], z:[-flW..0]
          ps.moveTo(rPl, 0);
          ps.lineTo(cl - rPl, 0);
          ps.absarc(cl - rPl, rPl, rPl, -Math.PI / 2, 0, false);
          ps.lineTo(cl, flW);
          ps.lineTo(0, flW);
          ps.lineTo(0, rPl);
          ps.absarc(rPl, rPl, rPl, Math.PI, Math.PI * 1.5, false);
          ps.closePath();
          const pg = new THREE.ExtrudeGeometry(ps, { depth: t, bevelEnabled: false, curveSegments: 10 });
          pg.rotateX(-Math.PI / 2);
          const pm = new THREE.Mesh(pg, mats.steel);
          pm.rotation.order = 'YXZ';
          pm.rotation.set(0, rotY, br.beta);
          pm.position.set(ox, oy, oz);
          pm.castShadow = true;
          pm.receiveShadow = true;
          addCornerPiece(br.id, pm, expX, expY, expZ);
        };
        if (bridges && bridges.inLow) {
          const b = bridges.inLow;
          buildBridgePlate(b, W, (yEntry - dropLow) + b.p1y * SCALE, L - b.p1x * SCALE, Math.PI / 2, 0.36, -0.20, 0.16);
        }
        if (bridges && bridges.inUp) {
          const b = bridges.inUp;
          buildBridgePlate(b, L + b.p1x * SCALE, (yEnd - dropUp) + b.p1y * SCALE, W, 0, 0.16, -0.18, 0.36);
        }

        return grp;
      }

      // U-Shaped 6-step balanced winder turn (centered at 0,0) — EXACT same policy as L-Oblik!
      // ZERO center post: 3 outer 1×90° L-stringers + 3 inner 1×90° L-stringers + 4 horizontal 80×80 R4 corner plates + Tab & Slot!
      const hW = (landing.width / 2) * SCALE;
      const hD = (landing.depth / 2) * SCALE;
      const gapM = (landing.gap || 160) * SCALE;
      const inWingM = (landing.inWing || 250) * SCALE;
      const hG = gapM / 2, xIn = -hD + inWingM;
      const flLow = flights[0], flUp = flights[1] || flights[0];
      const R = m.riserHeight * SCALE;
      const dropLow = webH / Math.cos(flLow.angleRad);
      const dropUp  = webH / Math.cos(flUp.angleRad);
      const yEndU = yEntry + 6.0 * R;

      const D = landing.depth * SCALE, Bw = landing.width * SCALE;
      const outTot = 2 * D + Bw, inTot = 2 * inWingM + gapM;
      const steepAngU = Math.atan2(6.0 * R, Math.max(0.12, inTot));
      const dropSteepU = (webH * 0.90) / Math.max(0.56, Math.cos(steepAngU));
      const dropCorner = Math.max(dropLow, dropUp, R + lipH + m.stringerThroat * SCALE + t, dropSteepU);
      const yO1 = yEntry + (D / outTot) * 6 * R;
      const yO2 = yEntry + ((D + Bw) / outTot) * 6 * R;
      const yI1 = yEntry + (inWingM / inTot) * 6 * R;
      const yI2 = yEntry + ((inWingM + gapM) / inTot) * 6 * R;

      const slU1 = [], slU2 = [], slU3 = [], slInD = [], slInS = [], slInG = [];

      if (this.showTreads) {
        landing.winderSteps.forEach((ws, wIdx) => {
          const wGrp = new THREE.Group();
          const yTop = ws.elevationY * SCALE;
          const insetU = ws.pts.map(([uMm, vMm]) => {
            let u = uMm * SCALE, v = vMm * SCALE;
            if (u > hD - 0.001) u = hD - t - 0.0004;
            if (v > hW - 0.001) v = hW - t - 0.0004;
            if (v < -hW + 0.001) v = -hW + t + 0.0004;
            if (Math.abs(v - hG) < 0.001 && u <= xIn + 0.001) v = hG + t + 0.0004;
            if (Math.abs(v + hG) < 0.001 && u <= xIn + 0.001) v = -hG - t - 0.0004;
            if (Math.abs(u - xIn) < 0.001 && Math.abs(v) <= hG + 0.001) u = xIn + t + 0.0004;
            return [u, v];
          });
          const pts2 = insetU.map(([u, v]) => new THREE.Vector2(u, -v));
          const sh = new THREE.Shape(pts2);
          const topGeo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
          topGeo.rotateX(-Math.PI / 2);
          const topMesh = new THREE.Mesh(topGeo, mats.treadTop);
          topMesh.position.y = yTop - t;
          topMesh.castShadow = true;
          topMesh.receiveShadow = true;
          wGrp.add(topMesh);

          const hDm = landing.depth / 2, hWm = landing.width / 2, hGm = (landing.gap || 160) / 2, xInMm = -hDm + (landing.inWing || 250);
          for (let i = 0; i < insetU.length; i++) {
            const [x1, z1] = insetU[i], [x2, z2] = insetU[(i + 1) % insetU.length];
            const edgeLen = Math.hypot(x2 - x1, z2 - z1);
            if (edgeLen < 0.01) continue;
            const [u1, v1] = ws.pts[i], [u2, v2] = ws.pts[(i + 1) % ws.pts.length];
            const onWall = (Math.abs(u1 - hDm) < 1 && Math.abs(u2 - hDm) < 1)
              || (Math.abs(v1 - hWm) < 1 && Math.abs(v2 - hWm) < 1)
              || (Math.abs(v1 + hWm) < 1 && Math.abs(v2 + hWm) < 1)
              || (Math.abs(v1 - hGm) < 1 && Math.abs(v2 - hGm) < 1 && u1 <= xInMm + 1 && u2 <= xInMm + 1)
              || (Math.abs(v1 + hGm) < 1 && Math.abs(v2 + hGm) < 1 && u1 <= xInMm + 1 && u2 <= xInMm + 1)
              || (Math.abs(u1 - xInMm) < 1 && Math.abs(u2 - xInMm) < 1 && Math.abs(v1) <= hGm + 1 && Math.abs(v2) <= hGm + 1);
            if (onWall) continue;
            const skirt = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, lipH - t, t), mats.treadTop);
            skirt.position.set((x1 + x2) / 2, yTop - t - (lipH - t) / 2, (z1 + z2) / 2);
            skirt.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
            skirt.castShadow = true;
            wGrp.add(skirt);
          }

          // Real chamfered Tab & Slot tabs into all 6 U-corner L-stringers!
          for (let i = 0; i < ws.pts.length; i++) {
            const [u1, v1] = ws.pts[i], [u2, v2] = ws.pts[(i + 1) % ws.pts.length];
            const x1 = u1 * SCALE, z1 = v1 * SCALE, x2 = u2 * SCALE, z2 = v2 * SCALE;
            const elen = Math.hypot(x2 - x1, z2 - z1);
            if (elen < 0.045) continue;
            const fracs = elen > 0.19 ? [0.28, 0.72] : [0.5];
            if (Math.abs(z1 - hW) < 0.001 && Math.abs(z2 - hW) < 0.001) {
              fracs.forEach(fr => { const xc = x1 + (x2 - x1) * fr; slU1.push({ u: xc + hD, y: yTop - t / 2 }); wGrp.add(makeChamferedTab(xc, yTop, hW - t, 0, 1)); });
            } else if (Math.abs(x1 - hD) < 0.001 && Math.abs(x2 - hD) < 0.001) {
              fracs.forEach(fr => { const zc = z1 + (z2 - z1) * fr; slU2.push({ u: hW - zc, y: yTop - t / 2 }); wGrp.add(makeChamferedTab(hD - t, yTop, zc, Math.PI / 2, 1)); });
            } else if (Math.abs(z1 + hW) < 0.001 && Math.abs(z2 + hW) < 0.001) {
              fracs.forEach(fr => { const xc = x1 + (x2 - x1) * fr; slU3.push({ u: hD - xc, y: yTop - t / 2 }); wGrp.add(makeChamferedTab(xc, yTop, -hW + t, 0, -1)); });
            } else if (Math.abs(z1 - hG) < 0.001 && Math.abs(z2 - hG) < 0.001 && x1 <= xIn + 0.001 && x2 <= xIn + 0.001) {
              fracs.forEach(fr => { const xc = x1 + (x2 - x1) * fr; slInD.push({ u: xc + hD, y: yTop - t / 2 }); wGrp.add(makeChamferedTab(xc, yTop, hG + t, 0, -1)); });
            } else if (Math.abs(x1 - xIn) < 0.001 && Math.abs(x2 - xIn) < 0.001 && Math.abs(z1) <= hG + 0.001 && Math.abs(z2) <= hG + 0.001) {
              fracs.forEach(fr => { const zc = z1 + (z2 - z1) * fr; slInS.push({ u: hG - zc, y: yTop - t / 2 }); wGrp.add(makeChamferedTab(xIn + t, yTop, zc, -Math.PI / 2, 1)); });
            } else if (Math.abs(z1 + hG) < 0.001 && Math.abs(z2 + hG) < 0.001 && x1 <= xIn + 0.001 && x2 <= xIn + 0.001) {
              fracs.forEach(fr => { const xc = x1 + (x2 - x1) * fr; slInG.push({ u: xIn - xc, y: yTop - t / 2 }); wGrp.add(makeChamferedTab(xc, yTop, -hG - t, 0, 1)); });
            }
          }

          if (cfg.treadSurface === 'wood_inlay') {
            const woodGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: false });
            woodGeo.rotateX(-Math.PI / 2);
            const woodMesh = new THREE.Mesh(woodGeo, mats.wood);
            woodMesh.position.y = yTop + 0.001;
            wGrp.add(woodMesh);
          }
          grp.add(wGrp);
          this._registerHoverable(wGrp, partMap[`ZAVOJ_${ws.index}`] || {
            id: `ZAVOJ_${ws.index}`, nameHr: `Trokut gazište #${ws.stepNum}`, thickness: m.thickness, bends: 2, qty: 1,
          });
          this.partNodes.push({ obj: wGrp, basePos: wGrp.position.clone(), explodeVec: new THREE.Vector3(0, 0.16 + wIdx * 0.06, 0) });
        });
      }

      const addUC = (partId, segObj, ex, ey, ez, instTag) => {
        grp.add(segObj);
        const baseP = partMap[partId] || { id: partId, nameHr: partId, thickness: m.thickness, bends: 1, qty: 1 };
        this._registerHoverable(segObj, instTag ? Object.assign({}, baseP, { instanceTag: instTag }) : baseP);
        this.partNodes.push({ obj: segObj, basePos: segObj.position.clone(), explodeVec: new THREE.Vector3(ex, ey, ez) });
      };

      // 3 Separate Outer 1×90° L-Stringers (with horizontal cap seats over PL_KUT_VANJ_1/2!)
      addUC('OBR_ZAVOJ_U1', this._buildMiteredLStringerSeg(-hD, hW, yEntry, dropLow, hD, hW, yO1, dropCorner, -1, slU1, m, mats, blends && blends.u1, { horzCapEnd: m.stringerFlange }), 0, -0.04, 0.36);
      addUC('OBR_ZAVOJ_U2', this._buildMiteredLStringerSeg(hD, hW, yO1, dropCorner, hD, -hW, yO2, dropCorner, -1, slU2, m, mats, blends && blends.u2, { horzCapStart: m.stringerFlange, horzCapEnd: m.stringerFlange }), 0.38, 0, 0);
      addUC('OBR_ZAVOJ_U3', this._buildMiteredLStringerSeg(hD, -hW, yO2, dropCorner, -hD, -hW, yEndU, dropUp, -1, slU3, m, mats, blends && blends.u3, { horzCapStart: m.stringerFlange }), 0, 0.04, -0.36);

      // 3 Separate Inner 1×90° L-Stringers around the stairwell well (ZERO center post!)
      addUC('OBR_ZAVOJ_U_UNUT_D', this._buildMiteredLStringerSeg(-hD, hG, yEntry, dropLow, xIn, hG, yI1, dropCorner, +1, slInD, m, mats, blends && blends.uInD), -0.14, -0.04, 0.22);
      addUC('OBR_ZAVOJ_U_UNUT_S', this._buildMiteredLStringerSeg(xIn, hG, yI1, dropCorner, xIn, -hG, yI2, dropCorner, +1, slInS, m, mats, blends && blends.uInS), -0.26, 0, 0);
      addUC('OBR_ZAVOJ_U_UNUT_G', this._buildMiteredLStringerSeg(xIn, -hG, yI2, dropCorner, -hD, -hG, yEndU, dropUp, +1, slInG, m, mats, blends && blends.uInG), -0.14, 0.04, -0.22);

      // 4 Identical Horizontal 80×80 R4 Corner Plates (2 Outer + 2 Inner — exact same policy as L-Oblik!)
      const flW = m.stringerFlange * SCALE;
      const rCor = ((bridges && bridges.rCorner) || 4) * SCALE;
      const makeHorzPlate = (x0, x1, z0, z1, yBot, roundBL, roundBR, roundTR, roundTL) => {
        // sx in [x0..x1], sy in [-z1..-z0] -> rotateX(-PI/2) -> world x in [x0..x1], y in [yBot..yBot+t], z in [z0..z1]
        const sy0 = -z1, sy1 = -z0;
        const ps = new THREE.Shape();
        const rBL = roundBL ? rCor : 0, rBR = roundBR ? rCor : 0, rTR = roundTR ? rCor : 0, rTL = roundTL ? rCor : 0;
        ps.moveTo(x0 + rBL, sy0);
        ps.lineTo(x1 - rBR, sy0);
        if (rBR > 0) ps.absarc(x1 - rBR, sy0 + rBR, rBR, -Math.PI / 2, 0, false);
        ps.lineTo(x1, sy1 - rTR);
        if (rTR > 0) ps.absarc(x1 - rTR, sy1 - rTR, rTR, 0, Math.PI / 2, false);
        ps.lineTo(x0 + rTL, sy1);
        if (rTL > 0) ps.absarc(x0 + rTL, sy1 - rTL, rTL, Math.PI / 2, Math.PI, false);
        ps.lineTo(x0, sy0 + rBL);
        if (rBL > 0) ps.absarc(x0 + rBL, sy0 + rBL, rBL, Math.PI, Math.PI * 1.5, false);
        ps.closePath();
        const pg = new THREE.ExtrudeGeometry(ps, { depth: t, bevelEnabled: false, curveSegments: 10 });
        pg.rotateX(-Math.PI / 2);
        const pm = new THREE.Mesh(pg, mats.steel);
        pm.position.set(0, yBot, 0);
        pm.castShadow = true; pm.receiveShadow = true;
        return pm;
      };
      // Outer Corner 1 (+hD, +hW): round BL(x0,z1) & TR(x1,z0)? Check: sy0=-z1=-hW, sy1=-z0=-(hW-flW); outer (+hD,+hW) is BR(x1,sy0), inner is TL(x0,sy1)!
      addUC('PL_KUT_VANJ', makeHorzPlate(hD - flW, hD, hW - flW, hW, yO1 - dropCorner, false, true, false, true), 0.24, -0.22, 0.24, 'Vanjski donji 90° kut');
      // Outer Corner 2 (+hD, -hW): sy0=-z1=-(-hW+flW), sy1=-z0=+hW; outer (+hD,-hW) is TR(x1,sy1), inner is BL(x0,sy0)!
      addUC('PL_KUT_VANJ', makeHorzPlate(hD - flW, hD, -hW, -hW + flW, yO2 - dropCorner, true, false, true, false), 0.24, -0.22, -0.24, 'Vanjski gornji 90° kut');
      // Inner Corner 1 (xIn, +hG): x in [xIn..xIn+flW], z in [hG..hG+flW]; outer (xIn,+hG) is TL(x0,sy1), inner is BR(x1,sy0)!
      addUC('PL_KUT_UNUT', makeHorzPlate(xIn, xIn + flW, hG, hG + flW, yI1 - dropCorner, false, true, false, true), -0.22, -0.22, 0.22, 'Unutarnji donji 90° kut');
      // Inner Corner 2 (xIn, -hG): x in [xIn..xIn+flW], z in [-hG-flW..-hG]; outer (xIn,-hG) is BL(x0,sy0), inner is TR(x1,sy1)!
      addUC('PL_KUT_UNUT', makeHorzPlate(xIn, xIn + flW, -hG - flW, -hG, yI2 - dropCorner, true, false, true, false), -0.22, -0.22, -0.22, 'Unutarnji gornji 90° kut');

      return grp;
    }

    _buildLandingDeck(lwMm, ldMm, elevYMm, m, cfg, mats, partMap) {
      const grp = new THREE.Group();
      const lw = lwMm * SCALE, ld = ldMm * SCALE, y = elevYMm * SCALE;
      const lip = 0.06;

      // Top folded deck tray (centered at X=0, Z=0, top surface at y)
      const deckGrp = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(ld, lip, lw), mats.treadTop);
      deck.position.set(0, y - lip / 2, 0);
      deck.castShadow = true; deck.receiveShadow = true;
      deckGrp.add(deck);

      if (cfg.treadSurface === 'wood_inlay') {
        const wDeck = new THREE.Mesh(new THREE.BoxGeometry(ld - 0.01, 0.028, lw - 0.01), mats.wood);
        wDeck.position.set(0, y + 0.015, 0);
        deckGrp.add(wDeck);
      }
      grp.add(deckGrp);
      this._registerHoverable(deckGrp, (partMap && partMap['PODEST']) || {
        id: 'PODEST', nameHr: `Savijeni čelični podest (${Math.round(lwMm)}×${Math.round(ldMm)} mm)`,
        flatW: Math.round(lwMm), flatH: Math.round(ldMm), thickness: m.thickness, bends: 4, qty: 1,
      });

      // SHS 80x80 steel support columns under the outer corners of the landing
      const postGeo = new THREE.BoxGeometry(0.08, y - lip, 0.08);
      for (const [px, pz] of [[-ld / 2 + 0.08, -lw / 2 + 0.08], [ld / 2 - 0.08, -lw / 2 + 0.08], [ld / 2 - 0.08, lw / 2 - 0.08]]) {
        const post = new THREE.Mesh(postGeo, mats.steel);
        post.position.set(px, (y - lip) / 2, pz);
        post.castShadow = true;
        grp.add(post);
        this._registerHoverable(post, {
          id: 'STUP_PODESTA', nameHr: 'Potporni stup podesta (SHS 80×80)',
          flatW: 80, flatH: Math.round(elevYMm - 60), thickness: 4, bends: 0, qty: 3,
        });
      }
      return grp;
    }

    updateModel(model, resetCamera = false) {
      this.lastModel = model;
      this._clearHover();
      this._disposeGroup(this.stairsGroup);
      this._disposeGroup(this.envGroup);
      this._disposeGroup(this.dimGroup);
      this.partNodes = [];
      this.hoverItems = [];
      this.hoverMeshes = [];

      const partMap = {};
      for (const p of (model.parts || [])) partMap[p.id] = p;

      const m = model.metrics, cfg = model.cfg, fin = model.finishInfo;
      const isLight = this.theme === 'light';
      const tex = this._ensureTextures();

      const isGalvRaw = m.sheetMaterial === 'galvanized_sheet' && cfg.finish === 'raw';
      const effectiveKind = isGalvRaw ? 'galv' : (fin.kind || 'powder');
      const baseColor = isGalvRaw ? 0xc8d1d8 : fin.color;
      const baseMetal = isGalvRaw ? 0.82 : fin.metalness;
      const baseRough = isGalvRaw ? 0.32 : fin.roughness;

      // Photorealistic PBR Steel / Matte Fine-Structure Powder Coat / Galvanized Spangle material!
      const isMetallicPowder = effectiveKind === 'powder' && baseMetal > 0.35;
      const steelOpts = {
        color: baseColor,
        metalness: baseMetal,
        roughness: baseRough,
        wireframe: this.wireframe,
        side: THREE.DoubleSide,
        envMapIntensity: (effectiveKind === 'powder' && !isMetallicPowder) ? 0.30 : 0.95,
      };
      if (effectiveKind === 'powder') {
        // Real RAL Fine-Structure Matte Texture (mat fina struktura plastifikacija) via crisp Sobel normalMap + matte roughnessMap!
        steelOpts.normalMap = tex.powderNormal;
        steelOpts.normalScale = isMetallicPowder ? new THREE.Vector2(0.36, 0.36) : new THREE.Vector2(0.58, 0.58);
        steelOpts.roughnessMap = tex.powderRough;
        steelOpts.roughness = isMetallicPowder ? 0.56 : 1.0;
      } else if (effectiveKind === 'galv') {
        steelOpts.color = 0xdce4ea;
        steelOpts.map = tex.galvMap;
        steelOpts.roughnessMap = tex.galvRough;
        steelOpts.roughness = 1.0;
        steelOpts.normalMap = tex.powderNormal;
        steelOpts.normalScale = new THREE.Vector2(0.18, 0.18);
      } else {
        // Raw hot-rolled mill-scale steel S235/S355
        steelOpts.color = 0xb8c0c8;
        steelOpts.map = tex.rawSteelMap;
        steelOpts.normalMap = tex.powderNormal;
        steelOpts.normalScale = new THREE.Vector2(0.22, 0.22);
      }
      const steelMat = new THREE.MeshStandardMaterial(steelOpts);

      const treadTopMat = cfg.treadSurface === 'checkered'
        ? new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this._makeCheckeredTexture(baseColor),
            normalMap: tex.powderNormal,
            normalScale: new THREE.Vector2(0.45, 0.45),
            metalness: Math.min(0.82, baseMetal + 0.08),
            roughness: effectiveKind === 'powder' ? 0.80 : Math.max(0.30, baseRough - 0.04),
            envMapIntensity: effectiveKind === 'powder' ? 0.48 : 0.95,
            wireframe: this.wireframe,
            side: THREE.DoubleSide,
          })
        : steelMat;
      const isDarkFin = ['ral9005', 'ral7016', 'ral8019'].includes(cfg.finish) && !isGalvRaw;
      const mats = {
        steel: steelMat,
        treadTop: treadTopMat,
        tabBody: new THREE.MeshStandardMaterial({
          color: isDarkFin ? 0x3a4149 : baseColor,
          metalness: isDarkFin ? 0.34 : baseMetal,
          roughness: isDarkFin ? 0.54 : baseRough,
          wireframe: this.wireframe,
          side: THREE.DoubleSide,
        }),
        slotRim: new THREE.LineBasicMaterial({
          color: isDarkFin ? 0x8e99a4 : 0x2a3238,
          transparent: true,
          opacity: isDarkFin ? 0.72 : 0.62,
        }),
        tab: new THREE.MeshStandardMaterial({ color: 0xc4a464, metalness: 0.72, roughness: 0.3, wireframe: this.wireframe, side: THREE.DoubleSide }),
        seam: new THREE.MeshBasicMaterial({ color: 0xe5c870 }),
        slot: new THREE.MeshBasicMaterial({ color: 0xd4af37 }),
        bolt: new THREE.MeshStandardMaterial({ color: 0xd8dee4, metalness: 0.88, roughness: 0.22 }),
        wood: new THREE.MeshStandardMaterial({
          color: 0xffffff, map: tex.oakMap, bumpMap: tex.oakMap, bumpScale: 0.0022,
          metalness: 0.02, roughness: 0.56, envMapIntensity: 0.48,
        }),
        rail: new THREE.MeshStandardMaterial({
          color: cfg.finish === 'ral9003' ? 0x1a1d21 : baseColor,
          metalness: effectiveKind === 'powder' ? (isMetallicPowder ? 0.65 : 0.06) : 0.75,
          roughness: effectiveKind === 'powder' ? (isMetallicPowder ? 0.52 : 0.84) : 0.36,
          normalMap: tex.powderNormal,
          normalScale: new THREE.Vector2(0.42, 0.42),
          envMapIntensity: effectiveKind === 'powder' ? 0.45 : 0.95,
        }),
      };

      const root = new THREE.Group();
      const slabH = m.topSlabThickness * SCALE;
      const H = m.totalHeight * SCALE;
      const W = m.totalWidth * SCALE;

      // Realistic poured architectural concrete slab (clean bright concrete matching daylight studio!)
      const slabMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xd6d8d4 : 0xc2c6c5,
        map: tex.concreteMap,
        bumpMap: tex.concreteMap,
        bumpScale: 0.003,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.35,
      });
      const slabEdgeMat = new THREE.LineBasicMaterial({ color: isLight ? 0x999d99 : 0x828989, transparent: true, opacity: 0.35 });

      const addUpperSlab = (cx, cz, sx, sz) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(sx, slabH, sz), slabMat);
        s.position.set(cx, H - slabH / 2, cz);
        s.castShadow = true;
        s.receiveShadow = true;
        this.envGroup.add(s);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(s.geometry), slabEdgeMat);
        e.position.copy(s.position);
        this.envGroup.add(e);
      };

      const dimSpecs = [];
      const addDim = (p1, p2, spec) => {
        const lineMat = new THREE.LineBasicMaterial({ color: isLight ? 0x8f6e30 : 0x7e612a });
        this.dimGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), lineMat));
        // Clean CAD end-tick marks at both endpoints of the dimension line
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const tick = Math.abs(dir.y) > Math.hypot(dir.x, dir.z)
          ? new THREE.Vector3(0.055, 0, 0)
          : new THREE.Vector3(0, 0.055, 0);
        this.dimGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1.clone().sub(tick), p1.clone().add(tick)]), lineMat));
        this.dimGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p2.clone().sub(tick), p2.clone().add(tick)]), lineMat));
        dimSpecs.push(Object.assign({}, spec, { pos3d: p1.clone().add(p2).multiplyScalar(0.5) }));
      };

      const zFlip = cfg.flipLR ? -1 : 1;
      const isCentralTube = m.structureType === 'central_tube';
      const twM = (m.tubeW || 140) * SCALE, thM = (m.tubeH || 140) * SCALE;
      const spineOffM = (m.spineOffsetV || 240) * SCALE;

      if (m.shape === 'straight') {
        const fl = model.flights[0];
        const L = fl.run * SCALE;
        const fGrp = isCentralTube
          ? this._buildCentralSpineFlight(fl, m, cfg, mats, partMap)
          : this._buildFlightAssembly(fl, model.flightSegBounds[0], m, cfg, mats, partMap);
        fGrp.position.set(-L / 2, 0, 0);
        root.add(fGrp);

        // Top mounting plates (PL_GORNJA) flush against upper concrete slab face!
        const t = m.thickness * SCALE, flW = m.stringerFlange * SCALE, halfW = W / 2;
        if (isCentralTube) {
          const pT = Math.max(0.008, t * 2);
          const pW = Math.max(0.22, twM + 0.09);
          const topH = Math.max(0.24, thM / Math.cos(fl.angleRad) + 0.07);
          const ySpEnd = (fl.riserHeight + (fl.run + (m.treadNosing || 0)) * Math.tan(fl.angleRad)) * SCALE - spineOffM;
          const p = this._buildCentralAnchorPlateMesh(pW, topH, pT, mats, 'vertical');
          p.position.set(L / 2 + pT / 2, ySpEnd - (thM / Math.cos(fl.angleRad)) * 0.5, 0);
          root.add(p);
          if (partMap['PL_GORNJA']) this._registerHoverable(p, partMap['PL_GORNJA']);
          addUpperSlab(L / 2 + pT + 0.70, 0, 1.4, W + 0.9);
        } else {
          const topH = (m.stringerHeight / Math.cos(fl.angleRad)) * SCALE;
          for (const zSign of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(t, topH, flW), mats.steel);
            p.position.set(L / 2 + t / 2, H - topH / 2, zSign * (halfW - flW / 2));
            root.add(p);
            if (partMap['PL_GORNJA']) {
              this._registerHoverable(p, Object.assign({}, partMap['PL_GORNJA'], {
                instanceTag: zSign < 0 ? 'Lijeva gornja ploča' : 'Desna gornja ploča',
              }));
            }
          }
          addUpperSlab(L / 2 + t + 0.70, 0, 1.4, W + 0.9);
        }
        addDim(new THREE.Vector3(L / 2 + 0.25, 0, W / 2 + 0.35), new THREE.Vector3(L / 2 + 0.25, H, W / 2 + 0.35),
          { key: 'totalHeight', prefix: 'Y', title: 'Visina kata (Y)', value: m.totalHeight, min: 900, max: 5000, step: 10 });
        addDim(new THREE.Vector3(-L / 2, 0.04, W / 2 + 0.45), new THREE.Vector3(L / 2, 0.04, W / 2 + 0.45),
          { key: 'totalRun', prefix: 'X', title: 'Duljina otvora (X)', value: m.totalRun, min: 1200, max: 9000, step: 10 });
        addDim(new THREE.Vector3(0, H * 0.5 + 0.08, -W / 2), new THREE.Vector3(0, H * 0.5 + 0.08, W / 2),
          { key: 'totalWidth', prefix: 'W', title: 'Vanjska širina skala (W)', value: m.totalWidth, min: 600, max: 1600, step: 10 });
      } else if (m.shape === 'l_shaped') {
        const flLow = model.flights[0], flUp = model.flights[1], land = model.landing;
        const A = m.planLengthA * SCALE, B = m.planDepthB * SCALE;
        const landW = land.width * SCALE, landD = land.depth * SCALE;
        const turnSpanM = (land.turnSpan || land.width) * SCALE;
        const exitY = (land.exitY != null ? land.exitY : land.elevationY) * SCALE;
        const t = m.thickness * SCALE, flW = m.stringerFlange * SCALE;

        // Place turn group: for 5-step winders, origin (0,0) = outer corner (-A/2, -B/2); for platform, center at (-A/2 + W/2, -B/2 + W/2)
        const lx = -A / 2 + landW / 2, lz = -B / 2 + landD / 2;
        const blends = model.topJointBlends || null;
        const bridges = model.bottomBridges || null;

        if (isCentralTube) {
          // L-Oblik: ONLY 2 continuous straight central spine tubes meeting at ONE 90° miter corner (ZERO extra corner stub segments!)
          const extLow = Math.max(0, turnSpanM - landD * 0.5);
          const extUp  = Math.max(0, turnSpanM - landW * 0.5);
          const yLowEndNat = (flLow.riserHeight + (flLow.run + (m.treadNosing || 0)) * Math.tan(flLow.angleRad)) * SCALE - spineOffM;
          const yUpStartNat = exitY + (flUp.riserHeight + (m.treadNosing || 0) * Math.tan(flUp.angleRad)) * SCALE - spineOffM;
          const ySpEndUp = exitY + (flUp.riserHeight + (flUp.run + (m.treadNosing || 0)) * Math.tan(flUp.angleRad)) * SCALE - spineOffM;
          const yCorMid = ((yLowEndNat + extLow * Math.tan(flLow.angleRad)) + (yUpStartNat - extUp * Math.tan(flUp.angleRad))) * 0.5;

          const lowGrp = this._buildCentralSpineFlight(flLow, m, cfg, mats, partMap, {
            extEndX: extLow,
            endTopY: yCorMid,
          });
          lowGrp.position.set(lx, 0, B / 2);
          lowGrp.rotation.y = Math.PI / 2;
          root.add(lowGrp);

          const upGrp = this._buildCentralSpineFlight(flUp, m, cfg, mats, partMap, {
            extStartX: -extUp,
            startTopY: yCorMid - exitY,
            endTopY: ySpEndUp - exitY,
          });
          upGrp.position.set(-A / 2 + turnSpanM, exitY, lz);
          root.add(upGrp);

          // Evaluate exact entry/exit heights along the 2 continuous straight tubes so corner winder risers sit 100% flush!
          const xStartLow = -(m.treadNosing || 0) * SCALE + flLow.treadPlateDepth * SCALE * 0.5 + Math.min(thM, Math.max(0.08, flLow.treadPlateDepth * SCALE - 0.024)) * 0.5;
          const yStartLow = (flLow.riserHeight + (xStartLow / SCALE + (m.treadNosing || 0)) * Math.tan(flLow.angleRad)) * SCALE - spineOffM;
          const lowRunM = flLow.run * SCALE;
          const yLowTurn = yStartLow + ((lowRunM - xStartLow) / Math.max(0.05, lowRunM + extLow - xStartLow)) * (yCorMid - yStartLow);
          const upRunM = flUp.run * SCALE;
          const yUpTurn = yCorMid + (extUp / Math.max(0.05, upRunM + extUp)) * (ySpEndUp - yCorMid);
          const spPtsL = [
            [landW * 0.5, yLowTurn, turnSpanM],
            [landW * 0.5, yCorMid,  landD * 0.5],
            [turnSpanM,   yUpTurn,  landD * 0.5],
          ];
          const platPolyL = [[0, 0], [landW, 0], [landW, landD], [0, landD]];
          const turnMesh = this._buildCentralSpineCorner(
            spPtsL, land.winderSteps, land.turnStyle === 'winders', platPolyL, land.elevationY * SCALE,
            m, cfg, mats, partMap, { spine: 'CIJEV_KUT', riser: 'CIJEV_STUP_ZAV', winderPrefix: 'ZAVOJ_' },
            { drawSegIndices: [] }
          );
          turnMesh.position.set(-A / 2, 0, -B / 2);
          root.add(turnMesh);

          const pT = Math.max(0.008, t * 2), pW = Math.max(0.22, twM + 0.09);
          const topH = Math.max(0.24, thM / Math.cos(flUp.angleRad) + 0.07);
          const p = this._buildCentralAnchorPlateMesh(pW, topH, pT, mats, 'vertical');
          p.position.set(A / 2 + pT / 2, ySpEndUp - (thM / Math.cos(flUp.angleRad)) * 0.5, lz);
          root.add(p);
          if (partMap['PL_GORNJA']) this._registerHoverable(p, partMap['PL_GORNJA']);
          addUpperSlab(A / 2 + pT + 0.65, lz, 1.3, W + 0.7);
        } else {
          if (land.turnStyle === 'winders') {
            const turnMesh = this._buildWinderTurn('l_shaped', land, model.flights, m, cfg, mats, partMap, blends, bridges);
            turnMesh.position.set(-A / 2, 0, -B / 2);
            root.add(turnMesh);
          } else {
            const landMesh = this._buildLandingDeck(land.width, land.depth, land.elevationY, m, cfg, mats, partMap);
            landMesh.position.set(lx, 0, lz);
            root.add(landMesh);
          }

          // Lower straight flight starts at (lx, 0, B/2) and travels in -Z to (-B/2 + turnSpanM)
          const lowGrp = this._buildFlightAssembly(flLow, model.flightSegBounds[0], m, cfg, mats, partMap, blends ? blends.lowFlight : null, bridges ? bridges.lowFlight : null);
          lowGrp.position.set(lx, 0, B / 2);
          lowGrp.rotation.y = Math.PI / 2; // local +X points along -Z!
          root.add(lowGrp);

          // Upper straight flight starts at (-A/2 + turnSpanM, exitY, lz) and travels along +X to A/2
          const upGrp = this._buildFlightAssembly(flUp, model.flightSegBounds[1], m, cfg, mats, partMap, blends ? blends.upFlight : null, bridges ? bridges.upFlight : null);
          upGrp.position.set(-A / 2 + turnSpanM, exitY, lz);
          root.add(upGrp);

          // Top anchor plates (PL_GORNJA) on both inner & outer upper stringer ends flush against concrete slab!
          const topH = (m.stringerHeight / Math.cos(flUp.angleRad)) * SCALE;
          for (const zSign of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(t, topH, flW), mats.steel);
            p.position.set(A / 2 + t / 2, H - topH / 2, lz + zSign * (W / 2 - flW / 2));
            root.add(p);
            if (partMap['PL_GORNJA']) {
              this._registerHoverable(p, Object.assign({}, partMap['PL_GORNJA'], {
                instanceTag: zSign < 0 ? 'Vanjska gornja ploča' : 'Unutarnja gornja ploča',
              }));
            }
          }

          addUpperSlab(A / 2 + t + 0.65, lz, 1.3, W + 0.7);
        }
        addDim(new THREE.Vector3(A / 2 + 0.25, 0, (lz + W / 2 + 0.35) * zFlip), new THREE.Vector3(A / 2 + 0.25, H, (lz + W / 2 + 0.35) * zFlip),
          { key: 'totalHeight', prefix: 'Y', title: 'Visina kata (Y)', value: m.totalHeight, min: 900, max: 5000, step: 10 });
        addDim(new THREE.Vector3(-A / 2, 0.04, (-B / 2 - 0.32) * zFlip), new THREE.Vector3(A / 2, 0.04, (-B / 2 - 0.32) * zFlip),
          { key: 'planLengthA', prefix: 'A', title: 'Plan duljina (A)', value: m.planLengthA, min: 1800, max: 7500, step: 10 });
        addDim(new THREE.Vector3(-A / 2 - 0.32, 0.04, -B / 2), new THREE.Vector3(-A / 2 - 0.32, 0.04, B / 2),
          { key: 'planDepthB', prefix: 'B', title: 'Plan dubina (B)', value: m.planDepthB, min: 1500, max: 6500, step: 10 });
        const xMidL = (-A / 2 + turnSpanM + A / 2) * 0.5;
        const yMidL = (exitY + H) * 0.5 + 0.08;
        addDim(new THREE.Vector3(xMidL, yMidL, (lz - W / 2) * zFlip), new THREE.Vector3(xMidL, yMidL, (lz + W / 2) * zFlip),
          { key: 'totalWidth', prefix: 'W', title: 'Širina skala (W)', value: m.totalWidth, min: 650, max: 1500, step: 10 });
      } else if (m.shape === 'u_shaped') {
        // U-Shaped (180° return)
        const flLow = model.flights[0], flUp = model.flights[1], land = model.landing;
        const A = m.planLengthA * SCALE, B = m.planDepthB * SCALE;
        const landD = land.depth * SCALE;
        const exitY = (land.exitY != null ? land.exitY : land.elevationY) * SCALE;

        // Full-width turn box at +X end: x center = A/2 - landD/2, z center = 0
        const blendsU = model.topJointBlends || null;
        const bridgesU = model.bottomBridges || null;
        const t = m.thickness * SCALE, flW = m.stringerFlange * SCALE;
        const uz = -B / 2 + W / 2;

        if (isCentralTube) {
          // U-Oblik: ONLY 3 continuous straight central spine tubes (lower + 1 single cross-bridge CIJEV_KUT + upper)!
          const hD = landD * 0.5, hW = (land.width * 0.5) * SCALE;
          const extU = Math.max(0, landD - W * 0.5);
          const yLowEndNat = (flLow.riserHeight + (flLow.run + (m.treadNosing || 0)) * Math.tan(flLow.angleRad)) * SCALE - spineOffM;
          const yUpStartNat = exitY + (flUp.riserHeight + (m.treadNosing || 0) * Math.tan(flUp.angleRad)) * SCALE - spineOffM;
          const ySpEndUp = exitY + (flUp.riserHeight + (flUp.run + (m.treadNosing || 0)) * Math.tan(flUp.angleRad)) * SCALE - spineOffM;
          let yU1 = yLowEndNat + extU * Math.tan(flLow.angleRad);
          let yU2 = yUpStartNat - extU * Math.tan(flUp.angleRad);
          if (yU2 < yU1 + 0.02) {
            const ym = (yLowEndNat + yUpStartNat) * 0.5;
            yU1 = ym - (yUpStartNat - yLowEndNat) * 0.16;
            yU2 = ym + (yUpStartNat - yLowEndNat) * 0.16;
          }
          const zLowC = B / 2 - W / 2;
          const zUpC = -B / 2 + W / 2;
          const xTurnC = hD - W * 0.5;

          const lowGrp = this._buildCentralSpineFlight(flLow, m, cfg, mats, partMap, {
            extEndX: extU,
            endTopY: yU1,
          });
          lowGrp.position.set(-A / 2, 0, zLowC);
          root.add(lowGrp);

          const upGrp = this._buildCentralSpineFlight(flUp, m, cfg, mats, partMap, {
            extStartX: -extU,
            startTopY: yU2 - exitY,
            endTopY: ySpEndUp - exitY,
          });
          upGrp.position.set(A / 2 - landD, exitY, zUpC);
          upGrp.rotation.y = Math.PI;
          root.add(upGrp);

          const spPtsU = [
            [-hD,    yLowEndNat, zLowC],
            [xTurnC, yU1,        zLowC],
            [xTurnC, yU2,        zUpC],
            [-hD,    yUpStartNat, zUpC],
          ];
          const platPolyU = [[-hD, -hW], [hD, -hW], [hD, hW], [-hD, hW]];
          const turnMesh = this._buildCentralSpineCorner(
            spPtsU, land.winderSteps, land.turnStyle === 'winders', platPolyU, land.elevationY * SCALE,
            m, cfg, mats, partMap, { spine: 'CIJEV_KUT', riser: 'CIJEV_STUP_ZAV', winderPrefix: 'ZAVOJ_' },
            { drawSegIndices: [1] }
          );
          turnMesh.position.set(A / 2 - landD / 2, 0, 0);
          root.add(turnMesh);

          const pT = Math.max(0.008, t * 2), pW = Math.max(0.22, twM + 0.09);
          const topH = Math.max(0.24, thM / Math.cos(flUp.angleRad) + 0.07);
          const p = this._buildCentralAnchorPlateMesh(pW, topH, pT, mats, 'vertical');
          p.position.set(-A / 2 - pT / 2, ySpEndUp - (thM / Math.cos(flUp.angleRad)) * 0.5, uz);
          p.rotation.y = Math.PI;
          root.add(p);
          if (partMap['PL_GORNJA']) this._registerHoverable(p, partMap['PL_GORNJA']);
          addUpperSlab(-A / 2 - pT - 0.65, uz, 1.3, W + 0.7);
        } else {
          const turnMesh = land.turnStyle === 'winders'
            ? this._buildWinderTurn('u_shaped', land, model.flights, m, cfg, mats, partMap, blendsU, bridgesU)
            : this._buildLandingDeck(land.width, land.depth, land.elevationY, m, cfg, mats, partMap);
          turnMesh.position.set(A / 2 - landD / 2, 0, 0);
          root.add(turnMesh);

          // Lower flight along +X on +Z side (z = B/2 - W/2)
          const lowGrp = this._buildFlightAssembly(flLow, model.flightSegBounds[0], m, cfg, mats, partMap, blendsU ? blendsU.lowFlight : null);
          lowGrp.position.set(-A / 2, 0, B / 2 - W / 2);
          root.add(lowGrp);

          // Upper flight returns along -X on -Z side (z = -B/2 + W/2) starting at exitY
          const upGrp = this._buildFlightAssembly(flUp, model.flightSegBounds[1], m, cfg, mats, partMap, blendsU ? blendsU.upFlight : null);
          upGrp.position.set(A / 2 - landD, exitY, -B / 2 + W / 2);
          upGrp.rotation.y = Math.PI; // local +X points along -X!
          root.add(upGrp);

          // Top anchor plates (PL_GORNJA) at x = -A/2 flush against upper concrete slab!
          const topH = (m.stringerHeight / Math.cos(flUp.angleRad)) * SCALE;
          for (const zSign of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(t, topH, flW), mats.steel);
            p.position.set(-A / 2 - t / 2, H - topH / 2, uz + zSign * (W / 2 - flW / 2));
            root.add(p);
            if (partMap['PL_GORNJA']) {
              this._registerHoverable(p, Object.assign({}, partMap['PL_GORNJA'], {
                instanceTag: zSign < 0 ? 'Vanjska gornja ploča' : 'Unutarnja gornja ploča',
              }));
            }
          }

          addUpperSlab(-A / 2 - t - 0.65, uz, 1.3, W + 0.7);
        }
        addDim(new THREE.Vector3(A / 2 + 0.3, 0, (B / 2 + 0.2) * zFlip), new THREE.Vector3(A / 2 + 0.3, H, (B / 2 + 0.2) * zFlip),
          { key: 'totalHeight', prefix: 'Y', title: 'Visina kata (Y)', value: m.totalHeight, min: 900, max: 5000, step: 10 });
        addDim(new THREE.Vector3(-A / 2, 0.04, (B / 2 + 0.35) * zFlip), new THREE.Vector3(A / 2, 0.04, (B / 2 + 0.35) * zFlip),
          { key: 'planLengthA', prefix: 'A', title: 'Plan duljina (A)', value: m.planLengthA, min: 1800, max: 7500, step: 10 });
        addDim(new THREE.Vector3(A / 2 + 0.35, 0.04, -B / 2), new THREE.Vector3(A / 2 + 0.35, 0.04, B / 2),
          { key: 'planDepthB', prefix: 'B', title: 'Ukupna širina (B)', value: m.planDepthB, min: 1600, max: 4500, step: 10 });
        const xMidU = -landD * 0.5;
        const yMidU = (land.elevationY * SCALE) * 0.5 + 0.08;
        addDim(new THREE.Vector3(xMidU, yMidU, (B / 2 - W) * zFlip), new THREE.Vector3(xMidU, yMidU, (B / 2) * zFlip),
          { key: 'totalWidth', prefix: 'W', title: 'Širina kraka (W)', value: m.totalWidth, min: 650, max: 1400, step: 10 });
      } else if (m.shape === 'custom_cad' && model.customCad) {
        // HYBRID 3D CAD POLYLINE STAIRCASE: arbitrary legs, 90° & 45°/135° turns, winders or platforms!
        const cad = model.customCad;
        const t = m.thickness * SCALE, flW = m.stringerFlange * SCALE, lipH = m.stepFrontLip * SCALE;
        const sideSign = cad.sideSign;

        // 1. Straight Flights along every active CAD leg
        //    In Central-Tube mode: EXACTLY 1 continuous straight spine tube per CAD leg (ZERO redundant corner stub pieces!)
        let flCounter = 0;
        const cadLegLines = {};
        for (const lg of cad.legs) {
          if (isCentralTube) {
            const prevCor = cad.corners.find(c => c.nextLegIndex === lg.index);
            const nextCor = cad.corners.find(c => c.prevLegIndex === lg.index);
            const cPrev = prevCor ? [(prevCor.pCor[0] + prevCor.qCor[0]) * 0.5 * SCALE, (prevCor.pCor[1] + prevCor.qCor[1]) * 0.5 * SCALE] : [lg.cStart[0] * SCALE, lg.cStart[1] * SCALE];
            const cNext = nextCor ? [(nextCor.pCor[0] + nextCor.qCor[0]) * 0.5 * SCALE, (nextCor.pCor[1] + nextCor.qCor[1]) * 0.5 * SCALE] : [lg.cEnd[0] * SCALE, lg.cEnd[1] * SCALE];
            const extStartX = prevCor ? -Math.hypot(lg.cStart[0] * SCALE - cPrev[0], lg.cStart[1] * SCALE - cPrev[1]) : null;
            const extEndX   = nextCor ? Math.hypot(cNext[0] - lg.cEnd[0] * SCALE, cNext[1] - lg.cEnd[1] * SCALE) : 0;
            const startYWorld = prevCor ? (prevCor.yMid * SCALE - spineOffM) : null;
            const endYWorld   = nextCor ? (nextCor.yMid * SCALE - spineOffM) : null;
            cadLegLines[lg.index] = { cPrev, cNext, startYWorld, endYWorld };

            if (lg.flight && lg.flight.treads > 0) {
              flCounter++;
              const spOpts = (prevCor || nextCor) ? {
                extStartX,
                startTopY: startYWorld != null ? (startYWorld - lg.startY * SCALE) : null,
                extEndX,
                endTopY: endYWorld != null ? (endYWorld - lg.startY * SCALE) : null,
              } : null;
              const fGrp = this._buildCentralSpineFlight(lg.flight, m, cfg, mats, partMap, spOpts);
              fGrp.position.set(lg.cStart[0] * SCALE, lg.startY * SCALE, lg.cStart[1] * SCALE);
              fGrp.rotation.y = -Math.atan2(lg.dir[1], lg.dir[0]);
              root.add(fGrp);
            } else {
              // Compact zero-tread CAD leg between two corners: 1 single continuous straight hollow spine tube!
              const yA = startYWorld != null ? startYWorld : (lg.startY * SCALE - spineOffM);
              const yB = endYWorld != null ? endYWorld : ((lg.endY || lg.startY) * SCALE - spineOffM);
              const segGrp = this._buildCentralSpineCorner(
                [[cPrev[0], yA, cPrev[1]], [cNext[0], yB, cNext[1]]],
                [], false, null, 0, m, cfg, mats, partMap,
                { spine: `CIJEV_CENT_K${lg.index + 1}`, riser: `CIJEV_STUP_K${lg.index + 1}`, winderPrefix: '' },
                { drawSegIndices: [0] }
              );
              root.add(segGrp);
            }
            continue;
          }
          if (!lg.flight || lg.flight.treads <= 0) continue;
          const segB = model.flightSegBounds[flCounter++] || [0, lg.flight.slopeLength];
          const fGrp = this._buildFlightAssembly(lg.flight, segB, m, cfg, mats, partMap, cad.legBlends ? cad.legBlends[lg.index] : null, null);
          fGrp.position.set(lg.cStart[0] * SCALE, lg.startY * SCALE, lg.cStart[1] * SCALE);
          fGrp.rotation.y = -Math.atan2(lg.dir[1], lg.dir[0]);
          root.add(fGrp);
        }

        // 2. Corner Turns (Central Spine Tube Corners with ZERO redundant corner spine stubs OR Side L-Profile Corners!)
        for (const cor of cad.corners) {
          if (isCentralTube) {
            const c1 = [(cor.pEntry[0] + cor.qEntry[0]) * 0.5 * SCALE, (cor.pEntry[1] + cor.qEntry[1]) * 0.5 * SCALE];
            const cM = [(cor.pCor[0] + cor.qCor[0]) * 0.5 * SCALE, (cor.pCor[1] + cor.qCor[1]) * 0.5 * SCALE];
            const c2 = [(cor.pExit[0] + cor.qExit[0]) * 0.5 * SCALE, (cor.pExit[1] + cor.qExit[1]) * 0.5 * SCALE];
            const yE = cor.yEntry * SCALE - spineOffM;
            const yM = cor.yMid * SCALE - spineOffM;
            const yEndC = cor.yEnd * SCALE - spineOffM;
            const platPolyC = [cor.pEntry, cor.pCor, cor.pExit, cor.qExit, cor.qCor, cor.qEntry].map(([u, v]) => [u * SCALE, v * SCALE]);
            const cGrp = this._buildCentralSpineCorner(
              [[c1[0], yE, c1[1]], [cM[0], yM, cM[1]], [c2[0], yEndC, c2[1]]],
              cor.winderSteps, cor.turnStyle === 'winders', platPolyC, cor.platformY * SCALE,
              m, cfg, mats, partMap, { spine: `CIJEV_CENT_K${cor.prevLegIndex + 1}`, riser: `CIJEV_STUP_K${cor.index}`, winderPrefix: `ZAVOJ_K${cor.index}_` },
              { drawSegIndices: [] }
            );
            root.add(cGrp);
            continue;
          }
          const cGrp = new THREE.Group();
          const dropPrev = cor.dropPrev * SCALE, dropNext = cor.dropNext * SCALE, dropCor = cor.dropCor * SCALE;
          const yE = cor.yEntry * SCALE, yM = cor.yMid * SCALE, yEndC = cor.yEnd * SCALE;

          if (this.showTreads) {
            if (cor.turnStyle === 'winders' && cor.winderSteps && cor.winderSteps.length) {
              const prevLgC = cad.legs[cor.prevLegIndex];
              const nextLgC = cad.legs[cor.nextLegIndex];
              const nPrev = prevLgC ? prevLgC.norm : [1, 0];
              const nNext = nextLgC ? nextLgC.norm : [0, 1];
              const insetDist = t + 0.0006; // strictly inside the 4/5/6 mm L-stringer web (zero bleed-through!)
              const tabD = m.tabDepth * SCALE, tabL = m.tabLength * SCALE;
              const ch = Math.min((m.tabChamfer || 1.5) * SCALE, tabD * 0.9, tabL * 0.35);
              const makeCadTab = (cx, yTop, cz, dirX, dirZ, outX, outZ) => {
                const ts = new THREE.Shape();
                ts.moveTo(-tabL / 2, 0);
                ts.lineTo(-tabL / 2, tabD - ch);
                ts.lineTo(-tabL / 2 + ch, tabD);
                ts.lineTo(tabL / 2 - ch, tabD);
                ts.lineTo(tabL / 2, tabD - ch);
                ts.lineTo(tabL / 2, 0);
                ts.closePath();
                const tg = new THREE.ExtrudeGeometry(ts, { depth: t, bevelEnabled: false });
                tg.rotateX(Math.PI / 2); // local +X along edge, local +Z = out (+tabD), depth = -Y (0..-t)
                const mesh = new THREE.Mesh(tg, mats.tabBody || mats.treadTop);
                // Orient local +X -> (dirX, dirZ), check if local +Z aligns with (outX, outZ)
                const rY = -Math.atan2(dirZ, dirX);
                const locZx = -dirZ, locZz = dirX;
                if (locZx * outX + locZz * outZ < 0) mesh.scale.z = -1;
                mesh.position.set(cx, yTop, cz);
                mesh.rotation.y = rY;
                mesh.castShadow = true; mesh.receiveShadow = true;
                return mesh;
              };
              const distSeg = (px, pz, a, b) => {
                const ax = a[0] * SCALE, az = a[1] * SCALE, bx = b[0] * SCALE, bz = b[1] * SCALE;
                const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
                const fr = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
                return Math.hypot(px - (ax + fr * dx), pz - (az + fr * dz));
              };
              // 4 wall segments with exact inward unit normals pointing INTO the stair corridor!
              const wallDefs = [
                { a: cor.pEntry, b: cor.pCor,  inN: [ nPrev[0],  nPrev[1]] },
                { a: cor.pCor,   b: cor.pExit, inN: [ nNext[0],  nNext[1]] },
                { a: cor.qEntry, b: cor.qCor,  inN: [-nPrev[0], -nPrev[1]] },
                { a: cor.qCor,   b: cor.qExit, inN: [-nNext[0], -nNext[1]] },
              ];
              const insetPoint = (uMm, vMm) => {
                const px = uMm * SCALE, pz = vMm * SCALE;
                const hits = [];
                for (const wd of wallDefs) {
                  if (distSeg(px, pz, wd.a, wd.b) < 0.0025) hits.push(wd.inN);
                }
                if (hits.length === 1) {
                  return [px + hits[0][0] * insetDist, pz + hits[0][1] * insetDist];
                }
                if (hits.length >= 2) {
                  const n1 = hits[0], n2 = hits[1];
                  const denom = Math.max(0.25, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
                  return [px + ((n1[0] + n2[0]) / denom) * insetDist, pz + ((n1[1] + n2[1]) / denom) * insetDist];
                }
                return [px, pz];
              };

              cor.winderSteps.forEach((ws, wIdx) => {
                const wGrp = new THREE.Group();
                const yTop = ws.elevationY * SCALE;
                const insetPts = ws.pts.map(([uMm, vMm]) => insetPoint(uMm, vMm));
                const pts2 = insetPts.map(([x, z]) => new THREE.Vector2(x, -z));
                const sh = new THREE.Shape(pts2);
                const topGeo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
                topGeo.rotateX(-Math.PI / 2);
                const topMesh = new THREE.Mesh(topGeo, mats.treadTop);
                topMesh.position.y = yTop - t;
                topMesh.castShadow = true; topMesh.receiveShadow = true;
                wGrp.add(topMesh);

                // Downward 50 mm folded front/rear riser lips on free edges + REAL chamfered Tabs on wall edges!
                for (let ei = 0; ei < insetPts.length; ei++) {
                  const [x1, z1] = insetPts[ei], [x2, z2] = insetPts[(ei + 1) % insetPts.length];
                  const elen = Math.hypot(x2 - x1, z2 - z1);
                  if (elen < 0.025) continue;
                  const [ru1, rv1] = ws.pts[ei], [ru2, rv2] = ws.pts[(ei + 1) % ws.pts.length];
                  const rmx = ((ru1 + ru2) * 0.5) * SCALE, rmz = ((rv1 + rv2) * 0.5) * SCALE;
                  const hitWall = wallDefs.find(wd => distSeg(rmx, rmz, wd.a, wd.b) < 0.008);
                  if (hitWall) {
                    // Add 1 or 2 real chamfered sheet-metal Tabs entering the punched laser slots!
                    if (elen >= 0.045) {
                      const fracs = elen > 0.19 ? [0.28, 0.72] : [0.5];
                      const dirX = (x2 - x1) / elen, dirZ = (z2 - z1) / elen;
                      const outX = -hitWall.inN[0], outZ = -hitWall.inN[1];
                      for (const fr of fracs) {
                        const tx = x1 + (x2 - x1) * fr, tz = z1 + (z2 - z1) * fr;
                        wGrp.add(makeCadTab(tx, yTop, tz, dirX, dirZ, outX, outZ));
                      }
                    }
                    continue;
                  }
                  const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
                  const sk = new THREE.Mesh(new THREE.BoxGeometry(elen, lipH - t, t), mats.treadTop);
                  sk.position.set(mx, yTop - t - (lipH - t) / 2, mz);
                  sk.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
                  sk.castShadow = true; sk.receiveShadow = true;
                  wGrp.add(sk);
                }

                if (cfg.treadSurface === 'wood_inlay') {
                  const wg = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: false });
                  wg.rotateX(-Math.PI / 2);
                  const wm = new THREE.Mesh(wg, mats.wood);
                  wm.position.y = yTop + 0.001;
                  wGrp.add(wm);
                }
                cGrp.add(wGrp);
                const pid = `ZAVOJ_K${cor.index}_${ws.index}`;
                this._registerHoverable(wGrp, partMap[pid] || { id: pid, nameHr: `Zavojno gazište #${ws.stepNum}`, thickness: m.thickness, bends: 2, qty: 1 });
                this.partNodes.push({ obj: wGrp, basePos: wGrp.position.clone(), explodeVec: new THREE.Vector3(0, 0.16 + wIdx * 0.06, 0) });
              });
            } else {
              // Flat polygonal landing platform spanning (pEntry -> pCor -> pExit -> qExit -> qCor -> qEntry)
              const platPts = [cor.pEntry, cor.pCor, cor.pExit, cor.qExit, cor.qCor, cor.qEntry];
              const sh = new THREE.Shape(platPts.map(([u, v]) => new THREE.Vector2(u * SCALE, -v * SCALE)));
              const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false });
              pg.rotateX(-Math.PI / 2);
              const pm = new THREE.Mesh(pg, mats.treadTop);
              pm.position.y = cor.platformY * SCALE - 0.055;
              pm.castShadow = true; pm.receiveShadow = true;
              cGrp.add(pm);
              this._registerHoverable(pm, { id: `PODEST_${cor.index}`, nameHr: `Podest Kuta ${cor.index}`, thickness: m.thickness, bends: 4, qty: 1 });
            }
          }

          // 4 Separate 1×90° L-Profile Corner Stringers with smooth C1 ribbons & punched Tab & Slot holes!
          const addCadSeg = (id, segObj, expV) => {
            cGrp.add(segObj);
            this._registerHoverable(segObj, partMap[id] || { id, nameHr: id, thickness: m.thickness, bends: 1, qty: 1 });
            this.partNodes.push({ obj: segObj, basePos: segObj.position.clone(), explodeVec: expV });
          };
          const slP1 = (cor.slots && cor.slots.p1 || []).map(s => ({ u: s.u * SCALE, y: s.y * SCALE }));
          const slP2 = (cor.slots && cor.slots.p2 || []).map(s => ({ u: s.u * SCALE, y: s.y * SCALE }));
          const slQ1 = (cor.slots && cor.slots.q1 || []).map(s => ({ u: s.u * SCALE, y: s.y * SCALE }));
          const slQ2 = (cor.slots && cor.slots.q2 || []).map(s => ({ u: s.u * SCALE, y: s.y * SCALE }));
          const capP = cor.pIsOuter && Math.abs(cor.turnDeg - 90) < 12;
          const capQ = !cor.pIsOuter && Math.abs(cor.turnDeg - 90) < 12;

          addCadSeg(`OBR_KUT${cor.index}_Z1`, this._buildMiteredLStringerSeg(cor.pEntry[0] * SCALE, cor.pEntry[1] * SCALE, yE, dropPrev, cor.pCor[0] * SCALE, cor.pCor[1] * SCALE, yM, dropCor, sideSign, slP1, m, mats, cor.blendsP && cor.blendsP.seg1, capP ? { horzCapEnd: m.stringerFlange } : null), new THREE.Vector3(0, -0.05, 0.25));
          addCadSeg(`OBR_KUT${cor.index}_Z2`, this._buildMiteredLStringerSeg(cor.pCor[0] * SCALE, cor.pCor[1] * SCALE, yM, dropCor, cor.pExit[0] * SCALE, cor.pExit[1] * SCALE, yEndC, dropNext, sideSign, slP2, m, mats, cor.blendsP && cor.blendsP.seg2, capP ? { horzCapStart: m.stringerFlange } : null), new THREE.Vector3(0.25, 0.05, 0));
          addCadSeg(`OBR_KUT${cor.index}_U1`, this._buildMiteredLStringerSeg(cor.qEntry[0] * SCALE, cor.qEntry[1] * SCALE, yE, dropPrev, cor.qCor[0] * SCALE, cor.qCor[1] * SCALE, yM, dropCor, -sideSign, slQ1, m, mats, cor.blendsQ && cor.blendsQ.seg1, capQ ? { horzCapEnd: m.stringerFlange } : null), new THREE.Vector3(0, -0.05, -0.20));
          addCadSeg(`OBR_KUT${cor.index}_U2`, this._buildMiteredLStringerSeg(cor.qCor[0] * SCALE, cor.qCor[1] * SCALE, yM, dropCor, cor.qExit[0] * SCALE, cor.qExit[1] * SCALE, yEndC, dropNext, -sideSign, slQ2, m, mats, cor.blendsQ && cor.blendsQ.seg2, capQ ? { horzCapStart: m.stringerFlange } : null), new THREE.Vector3(-0.20, 0.05, 0));

          // Bottom horizontal corner closing plates at both pCor and qCor
          const addCornerPad = (pt, dirA, dirB, inSgn) => {
            const pad = new THREE.Mesh(new THREE.BoxGeometry(flW, t, flW), mats.steel);
            const nA = inSgn > 0 ? [-dirA[1], dirA[0]] : [dirA[1], -dirA[0]];
            const nB = inSgn > 0 ? [-dirB[1], dirB[0]] : [dirB[1], -dirB[0]];
            const bx = nA[0] + nB[0], bz = nA[1] + nB[1], bl = Math.hypot(bx, bz) || 1;
            const shift = (flW * 0.52);
            pad.position.set(pt[0] * SCALE + (bx / bl) * shift, yM - dropCor + t / 2, pt[1] * SCALE + (bz / bl) * shift);
            pad.rotation.y = -Math.atan2(dirA[1], dirA[0]);
            pad.castShadow = true; pad.receiveShadow = true;
            addCadSeg(`PL_KUT_${cor.index}`, pad, new THREE.Vector3(0, -0.22, 0));
          };
          const dPrev = cad.legs[cor.prevLegIndex].dir, dNext = cad.legs[cor.nextLegIndex].dir;
          addCornerPad(cor.pCor, dPrev, dNext, sideSign);
          addCornerPad(cor.qCor, dPrev, dNext, -sideSign);
          root.add(cGrp);
        }

        // 3. Top Anchor Plates (PL_GORNJA) + Upper Concrete Slab aligned cleanly with final CAD leg!
        const lastLg = cad.legs[cad.legs.length - 1];
        const endRotY = -Math.atan2(lastLg.dir[1], lastLg.dir[0]);
        const endAngle = lastLg.angleRad || (model.flights[model.flights.length - 1].angleRad);
        const endGrp = new THREE.Group();
        endGrp.position.set(lastLg.cEnd[0] * SCALE, 0, lastLg.cEnd[1] * SCALE);
        endGrp.rotation.y = endRotY;
        const slabShiftT = isCentralTube ? Math.max(0.008, t * 2) : t;
        if (isCentralTube) {
          const pW = Math.max(0.22, twM + 0.09);
          const topH = Math.max(0.24, thM / Math.cos(endAngle) + 0.07);
          const ySpEnd = H - spineOffM;
          const p = this._buildCentralAnchorPlateMesh(pW, topH, slabShiftT, mats, 'vertical');
          p.position.set(slabShiftT / 2, ySpEnd - (thM / Math.cos(endAngle)) * 0.5, 0);
          endGrp.add(p);
          if (partMap['PL_GORNJA']) this._registerHoverable(p, partMap['PL_GORNJA']);
        } else {
          const topH = (m.stringerHeight / Math.cos(endAngle)) * SCALE;
          for (const zSign of [-1, 1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(t, topH, flW), mats.steel);
            p.position.set(t / 2, H - topH / 2, zSign * (W / 2 - flW / 2));
            endGrp.add(p);
            if (partMap['PL_GORNJA']) {
              this._registerHoverable(p, Object.assign({}, partMap['PL_GORNJA'], { instanceTag: zSign < 0 ? 'Lijeva gornja ploča' : 'Desna gornja ploča' }));
            }
          }
        }
        root.add(endGrp);

        // Concrete upper slab aligned to final leg exit!
        const slabGrp = new THREE.Group();
        slabGrp.position.set(lastLg.cEnd[0] * SCALE, 0, lastLg.cEnd[1] * SCALE);
        slabGrp.rotation.y = endRotY;
        const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, slabH, W + 0.7), slabMat);
        slabMesh.position.set(slabShiftT + 0.65, H - slabH / 2, 0);
        slabMesh.castShadow = true; slabMesh.receiveShadow = true;
        slabGrp.add(slabMesh);
        const slabEdges = new THREE.LineSegments(new THREE.EdgesGeometry(slabMesh.geometry), slabEdgeMat);
        slabEdges.position.copy(slabMesh.position);
        slabGrp.add(slabEdges);
        this.envGroup.add(slabGrp);

        // 4. Interactive 3D Dimensions: Y (height), W (width) & every CAD wall segment length L1, L2, L3...
        const firstLg = cad.legs[0];
        const yOffX = lastLg.cEnd[0] * SCALE + lastLg.dir[0] * 0.25 + lastLg.norm[0] * (W / 2 + 0.32);
        const yOffZ = lastLg.cEnd[1] * SCALE + lastLg.dir[1] * 0.25 + lastLg.norm[1] * (W / 2 + 0.32);
        addDim(new THREE.Vector3(yOffX, 0, yOffZ), new THREE.Vector3(yOffX, H, yOffZ),
          { key: 'totalHeight', prefix: 'Y', title: 'Visina kata (Y)', value: m.totalHeight, min: 900, max: 5000, step: 10 });
        // Place W badge cleanly across the middle of the longest active CAD leg (right above the middle step!)
        let wLg = cad.legs[0];
        for (const lg of cad.legs) {
          if ((lg.runLen || 0) > (wLg.runLen || 0)) wLg = lg;
        }
        const wpMidX = (wLg.pStart[0] + wLg.pEnd[0]) * 0.5 * SCALE;
        const wpMidZ = (wLg.pStart[1] + wLg.pEnd[1]) * 0.5 * SCALE;
        const wqMidX = (wLg.qStart[0] + wLg.qEnd[0]) * 0.5 * SCALE;
        const wqMidZ = (wLg.qStart[1] + wLg.qEnd[1]) * 0.5 * SCALE;
        const wMidY = ((wLg.startY + (wLg.endY || wLg.startY + m.totalHeight * 0.5)) * 0.5) * SCALE + 0.08;
        addDim(
          new THREE.Vector3(wpMidX, wMidY, wpMidZ),
          new THREE.Vector3(wqMidX, wMidY, wqMidZ),
          { key: 'totalWidth', prefix: 'W', title: 'Širina skala (W)', value: m.totalWidth, min: 650, max: 1500, step: 10 }
        );
        const refPts = cad.drawnPts || cad.wallPts;
        cad.legs.forEach((lg, idx) => {
          const pA = refPts[idx], pB = refPts[idx + 1];
          const inN = lg.inwardNorm || lg.norm;
          const outOff = -0.28; // slightly outside the drawn reference line so it's super easy to click!
          const ox = inN[0] * outOff, oz = inN[1] * outOff;
          addDim(
            new THREE.Vector3(pA[0] * SCALE + ox, 0.04, pA[1] * SCALE + oz),
            new THREE.Vector3(pB[0] * SCALE + ox, 0.04, pB[1] * SCALE + oz),
            {
              key: `cadSeg_${idx}`,
              prefix: `L${idx + 1}`,
              title: `Linija L${idx + 1} (${lg.isOuterLine ? 'Vanjska' : 'Unutarnja'})`,
              value: Math.round(lg.drawnLen || lg.wallLen),
              min: 600, max: 8000, step: 50,
              cadRole: lg.isOuterLine ? 'outer' : 'inner',
              segIdx: idx,
            }
          );
        });
      }

      // Flip Left-Right if requested (SteelCalcPro option — not applied to custom_cad where user draws exact side!)
      if (cfg.flipLR && m.shape !== 'custom_cad') {
        root.scale.z = -1;
        this.envGroup.scale.z = -1;
      } else {
        this.envGroup.scale.z = 1;
      }

      // Ensure every stair mesh casts & receives rich self-shadows in the studio!
      root.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      // Clean solid PBR rendering (no distracting wireframe box edges!)
      this.stairsGroup.add(root);
      this.envGroup.visible = this.showSlabs;
      this.dimGroup.visible = this.showDimensions;
      this._buildFloorTurnArrows(m, cfg);
      if (m.shape === 'custom_cad' && model.customCad) {
        this._buildCadFloorOverlay(model.customCad);
      } else {
        this._disposeGroup(this.cadSketchGroup);
        this.cadHandleMeshes = [];
        if (this.cadDrawMode) this.setCadDrawMode(false, false);
      }
      this._syncDimOverlays(dimSpecs);

      // Tightly fit directional keyLight shadow frustum to the actual stair bounding box for ultra-crisp shadows!
      if (this.keyLight) {
        const box = new THREE.Box3().setFromObject(root);
        if (!box.isEmpty()) {
          const ctr = new THREE.Vector3(), sz = new THREE.Vector3();
          box.getCenter(ctr);
          box.getSize(sz);
          const rad = Math.max(2.6, Math.hypot(sz.x, sz.y, sz.z) * 0.62);
          this.keyLight.target.position.set(ctr.x, ctr.y * 0.5, ctr.z);
          this.keyLight.target.updateMatrixWorld();
          this.keyLight.position.set(ctr.x - rad * 1.15, ctr.y + rad * 2.15, ctr.z + rad * 1.45);
          this.keyLight.shadow.camera.left = -rad;
          this.keyLight.shadow.camera.right = rad;
          this.keyLight.shadow.camera.top = rad;
          this.keyLight.shadow.camera.bottom = -rad;
          this.keyLight.shadow.camera.near = Math.max(0.5, rad * 0.4);
          this.keyLight.shadow.camera.far = rad * 5.2;
          this.keyLight.shadow.camera.updateProjectionMatrix();
        }
      }

      if (this.explodeAmount > 0) this.setExplode(this.explodeAmount);
      if (resetCamera) this.setCameraPreset('iso');
    }

    setCameraPreset(preset) {
      if (!this.lastModel) return;
      const m = this.lastModel.metrics;
      const cad = this.lastModel.customCad;
      const L = (m.shape === 'custom_cad' && cad)
        ? Math.max(cad.bounds.w, cad.bounds.d, 2600) * SCALE
        : Math.max(m.totalRun, m.planLengthA || 0, m.planDepthB || 0) * SCALE;
      const H = m.totalHeight * SCALE;
      const W = m.totalWidth * SCALE;
      const span = Math.max(L, H, 2.8);
      const cx = (m.shape === 'custom_cad' && cad) ? (cad.bounds.cx * SCALE) : 0;
      const cz = (m.shape === 'custom_cad' && cad) ? (cad.bounds.cz * SCALE) : 0;
      const target = new THREE.Vector3(cx, preset === 'top' ? 0 : H * 0.48, cz);

      if (preset === 'iso') {
        const isoMult = (m.shape === 'custom_cad' && cad) ? 1.18 : 1.0;
        this.camera.position.set(cx - span * 0.94 * isoMult, (H * 1.16 + 1.15) * isoMult, cz + span * 1.08 * isoMult);
      } else if (preset === 'side') {
        this.camera.position.set(cx, H * 0.5, cz + span * 1.48);
      } else if (preset === 'front') {
        this.camera.position.set(cx - span * 1.38, H * 0.55, cz + 0.01);
      } else if (preset === 'top') {
        this.camera.position.set(cx, span * 1.65, cz + 0.02);
      } else if (preset === 'detail') {
        // Close-up macro view of real punched-through laser slots, chamfered tabs & matte fine-structure texture!
        const fl0 = this.lastModel.flights[0];
        const fl1 = this.lastModel.flights[1];
        const land = this.lastModel.landing;
        const zFlip = (this.lastModel.cfg && this.lastModel.cfg.flipLR) ? -1 : 1;
        const isCT = m.structureType === 'central_tube';
        if (m.shape === 'straight' && fl0) {
          const stepIdx = Math.min(4, Math.max(2, Math.floor(fl0.treads / 2)));
          const tx = -fl0.run * SCALE / 2 + (stepIdx - 0.5) * fl0.going * SCALE;
          const ty = stepIdx * fl0.riserHeight * SCALE;
          if (isCT) {
            target.set(tx, ty - 0.08, 0);
            this.camera.position.set(tx - 0.42, ty + 0.16, zFlip * 0.58);
          } else {
            target.set(tx, ty - 0.03, zFlip * W * 0.5);
            this.camera.position.set(tx - 0.24, ty + 0.14, zFlip * (W * 0.5 + 0.48));
          }
        } else if (m.shape === 'l_shaped' && fl1 && land) {
          const A = m.planLengthA * SCALE, B = m.planDepthB * SCALE;
          const turnSpanM = (land.turnSpan || land.width) * SCALE;
          const exitY = (land.exitY != null ? land.exitY : land.elevationY) * SCALE;
          const stepIdx = Math.min(3, Math.max(1, Math.floor(fl1.treads / 2)));
          const tx = -A / 2 + turnSpanM + (stepIdx - 0.5) * fl1.going * SCALE;
          const ty = exitY + stepIdx * fl1.riserHeight * SCALE;
          const tz = (-B / 2 + land.depth * SCALE / 2 + (isCT ? 0 : W * 0.5)) * zFlip;
          target.set(tx, ty - (isCT ? 0.08 : 0.03), tz);
          this.camera.position.set(tx - (isCT ? 0.38 : 0.24), ty + 0.16, tz + zFlip * 0.54);
        } else if (m.shape === 'u_shaped' && fl0) {
          const A = m.planLengthA * SCALE, B = m.planDepthB * SCALE;
          const stepIdx = Math.min(3, Math.max(1, Math.floor(fl0.treads / 2)));
          const tx = -A / 2 + (stepIdx - 0.5) * fl0.going * SCALE;
          const ty = stepIdx * fl0.riserHeight * SCALE;
          const tz = (B / 2 - (isCT ? W * 0.5 : 0)) * zFlip;
          target.set(tx, ty - (isCT ? 0.08 : 0.03), tz);
          this.camera.position.set(tx - (isCT ? 0.38 : 0.24), ty + 0.16, tz + zFlip * 0.54);
        } else if (m.shape === 'custom_cad' && cad && cad.legs && cad.legs.length) {
          let bestLg = cad.legs.find(l => l.flight && l.treads > 0) || cad.legs[0];
          for (const lg of cad.legs) if (lg.flight && lg.treads > (bestLg.treads || 0)) bestLg = lg;
          const tx = (isCT ? (bestLg.cStart[0] + bestLg.cEnd[0]) : (bestLg.qStart[0] + bestLg.qEnd[0])) * 0.5 * SCALE;
          const tz = (isCT ? (bestLg.cStart[1] + bestLg.cEnd[1]) : (bestLg.qStart[1] + bestLg.qEnd[1])) * 0.5 * SCALE;
          const ty = ((bestLg.startY + (bestLg.endY || H / SCALE * 0.5)) * 0.5) * SCALE;
          target.set(tx, ty - (isCT ? 0.08 : 0.03), tz);
          this.camera.position.set(tx + bestLg.norm[0] * 0.56 - bestLg.dir[0] * 0.32, ty + 0.16, tz + bestLg.norm[1] * 0.56 - bestLg.dir[1] * 0.32);
        } else {
          target.set(0, H * 0.48, isCT ? 0 : W * 0.45);
          this.camera.position.set(-0.35, H * 0.54, (isCT ? 0 : W * 0.5) + 0.50);
        }
      }
      this.controls.target.copy(target);
      this.controls.update();
    }

    resize() {
      const w = this.container.clientWidth, h = this.container.clientHeight;
      if (w < 10 || h < 10) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    _animate() {
      this._rafId = requestAnimationFrame(() => this._animate());
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this._updateDimOverlayPositions();
    }
  }

  global.SMS = global.SMS || {};
  global.SMS.View3D = StairsView3D;
})(window);
