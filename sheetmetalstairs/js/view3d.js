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
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.stairsGroup = null;
      this.envGroup = null;
      this.dimGroup = null;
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
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2(-10, -10);
      this._rafId = null;
      this._init();
    }

    _init() {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b1211);

      this.camera = new THREE.PerspectiveCamera(40, w / h, 0.005, 90);
      this.camera.position.set(-4.2, 4.1, 4.8);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.renderer.localClippingEnabled = true;
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;

      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.07;
      this.controls.maxPolarAngle = Math.PI * 0.495;
      this.controls.minDistance = 0.06;
      this.controls.maxDistance = 28;

      this.ambientLight = new THREE.AmbientLight(0xdce8e6, 0.85);
      this.scene.add(this.ambientLight);

      this.hemiLight = new THREE.HemisphereLight(0xfff6e0, 0x203633, 0.85);
      this.scene.add(this.hemiLight);

      this.keyLight = new THREE.DirectionalLight(0xfff7e6, 1.65);
      this.keyLight.position.set(-5, 11, 8);
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 2048;
      this.keyLight.shadow.mapSize.height = 2048;
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 30;
      const d = 7;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0x9bd6cc, 0.72);
      this.rimLight.position.set(7, 6, -6);
      this.scene.add(this.rimLight);

      this.fillLight = new THREE.DirectionalLight(0xd4af37, 0.4);
      this.fillLight.position.set(2, -1, 5);
      this.scene.add(this.fillLight);

      this.envGroup = new THREE.Group();
      this.stairsGroup = new THREE.Group();
      this.dimGroup = new THREE.Group();
      this.scene.add(this.envGroup);
      this.scene.add(this.stairsGroup);
      this.scene.add(this.dimGroup);

      this.matHighlight = new THREE.MeshStandardMaterial({
        color: 0xd4b062,
        emissive: 0x8a6d36,
        emissiveIntensity: 0.36,
        metalness: 0.60,
        roughness: 0.28,
        side: THREE.DoubleSide,
      });

      this._buildFloorGrid();
      this._bindHoverEvents();
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);
      this._animate();
    }

    _bindHoverEvents() {
      const dom = this.renderer.domElement;
      dom.addEventListener('pointermove', (e) => {
        if (!this.highlightParts || e.buttons !== 0 || this.hoverMeshes.length === 0) return;
        const rect = dom.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this._checkHover({ x: e.clientX, y: e.clientY });
      });
      dom.addEventListener('pointerdown', () => {
        this._clearHover();
      });
      dom.addEventListener('pointerleave', () => {
        this._clearHover();
      });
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
      if (this.gridHelper) this.scene.remove(this.gridHelper);
      if (this.shadowPlane) this.scene.remove(this.shadowPlane);
      const isLight = this.theme === 'light';
      this.gridHelper = new THREE.GridHelper(18, 36, isLight ? 0x8ea09c : 0x2b4541, isLight ? 0xd0d8d5 : 0x162422);
      this.gridHelper.position.y = -0.001;
      this.scene.add(this.gridHelper);

      const spMat = new THREE.ShadowMaterial({ opacity: isLight ? 0.16 : 0.34 });
      this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), spMat);
      this.shadowPlane.rotation.x = -Math.PI / 2;
      this.shadowPlane.receiveShadow = true;
      this.scene.add(this.shadowPlane);
    }

    setTheme(theme) {
      this.theme = theme;
      this.scene.background = new THREE.Color(theme === 'light' ? 0xeeece6 : 0x0b1211);
      this.ambientLight.intensity = theme === 'light' ? 0.95 : 0.85;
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

    setShowDimensions(show) { this.showDimensions = !!show; this.dimGroup.visible = this.showDimensions; }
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
      const w = m.clearWidth * SCALE;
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
        const rTab = new THREE.Mesh(tabGeoBase, mats.treadTop);
        rTab.position.set(tx, 0, w / 2);
        rTab.castShadow = true;
        rTab.receiveShadow = true;
        grp.add(rTab);
        // Left tab (-Z side, mirrored Z)
        const lTab = new THREE.Mesh(tabGeoBase, mats.treadTop);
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
     * Build a complete Flight (treads + left/right modular C-channel stringers + optional railing)
     * in local flight coordinates: starts at (0, 0, 0), rises along +X and +Y, width centered on Z.
     */
    _buildFlightAssembly(fl, segBounds, m, cfg, mats, partMap, flightBlends, flightBotBlends) {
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
      const isUpperFlight = fl.id === 'upper';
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
          const botSide = flightBotBlends && flightBotBlends[side];
          const botStart = (isFirst && isUpperFlight && botSide && botSide.startPts) ? botSide : null;
          const botEnd = (isLast && botSide && botSide.endPts) ? botSide : null;

          // (A) TRUE SOLID VERTICAL WEB WITH REAL PUNCHED-THROUGH LASER SLOTS & ROUNDED TOP/BOTTOM TRANSITIONS!
          const xBotRWeb = isLast ? (xBotR + rOut * Math.tan(alpha)) : (xBotR - gapR);
          const xBotLWeb = (isFirst && isUpperFlight) ? (-(webH - rOut) * Math.tan(alpha) - s0M) : 0;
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
          const pushBotEnd = () => {
            if (botEnd && botEnd.endPts && botEnd.endPts.length) {
              // Trace from seam (last pt, dx=0) back to tangent P1 (first pt, dx<0) along bottom rounded arc (+t inside web)
              for (let bi = botEnd.endPts.length - 1; bi >= 0; bi--) {
                const dx = botEnd.endPts[bi][0] * SCALE, dy = botEnd.endPts[bi][1] * SCALE;
                webVerts.push([xBotR + dx * cosA + dy * sinA, -webH + t - dx * sinA + dy * cosA]);
              }
            } else {
              webVerts.push([xBotRWeb, -(webH - rOut)]);
            }
          };
          if (isFirst && isUpperFlight) {
            if (botStart && botStart.startPts && botStart.startPts.length) {
              for (let bi = botStart.startPts.length - 1; bi >= 0; bi--) {
                const dx = botStart.startPts[bi][0] * SCALE, dy = botStart.startPts[bi][1] * SCALE;
                webVerts.push([xBotL + dx * cosA + dy * sinA, -webH + t - dx * sinA + dy * cosA]);
              }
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
            pushBotEnd();
          } else if (isFirst) {
            webVerts.push([xFrontBot, yFrontBot]);
            if (!isSlopedFoot) webVerts.push([xTopL, 0]);
            pushTopEnd();
            pushBotEnd();
            webVerts.push([xBotL, -(webH - rOut)]);
            webVerts.push([xBotL, -webH]);
          } else {
            webVerts.push([0, -(webH - rOut)]);
            webVerts.push([0, 0]);
            pushTopEnd();
            pushBotEnd();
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
          // Trims cleanly at rounded bottom elbow tangent points so welded underside tie plates fit 0.00 mm flush!
          const flStartX = xBotL + (botStart && botStart.startDt ? botStart.startDt * SCALE : 0);
          const flEndX = (xBotR - gapR) - (botEnd && botEnd.endDt ? botEnd.endDt * SCALE : 0);
          const flangeLen = Math.max(0.01, flEndX - flStartX);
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
            flGeo.translate(flStartX, 0, -halfW);
          } else {
            flGeo.translate(flStartX, 0, halfW);
          }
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
    _buildMiteredLStringerSeg(x1, z1, y1, d1, x2, z2, y2, d2, inwardSign, slotSpecs, m, mats, topBlend, botBlend) {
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
      const botSlopeLen = Math.hypot(len, dyBot);
      const alphaBot = Math.atan2(dyBot, len);
      const cosB = Math.cos(alphaBot), sinB = Math.sin(alphaBot);
      const rOutDropV = rOut / Math.max(0.25, cosB);

      // Vertical web in local (uAlong: 0..len, yWorld) plane — smooth rounded TOP and BOTTOM transitions!
      const webShape = new THREE.Shape();
      if (botBlend && botBlend.startPts && botBlend.startPts.length) {
        const p0 = botBlend.startPts[0];
        webShape.moveTo(p0[0] * SCALE, yb1 + p0[1] * SCALE + t);
      } else {
        webShape.moveTo(0, yb1 + rOutDropV);
      }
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
      if (botBlend && botBlend.endPts && botBlend.endPts.length) {
        for (let bi = botBlend.endPts.length - 1; bi >= 0; bi--) {
          webShape.lineTo(len + botBlend.endPts[bi][0] * SCALE, yb2 + botBlend.endPts[bi][1] * SCALE + t);
        }
      } else {
        webShape.lineTo(len, yb2 + rOutDropV);
      }
      if (botBlend && botBlend.startPts && botBlend.startPts.length) {
        for (let bi = botBlend.startPts.length - 1; bi >= 0; bi--) {
          webShape.lineTo(botBlend.startPts[bi][0] * SCALE, yb1 + botBlend.startPts[bi][1] * SCALE + t);
        }
      }
      webShape.closePath();

      // Punch REAL horizontal laser slots (30.4 x (t+0.4) mm) cleanly through the corner L-stringer web!
      if (slotSpecs && slotSpecs.length) {
        const slotW = (m.tabLength + 2 * m.tabClearance) * SCALE;
        const slotH = (m.thickness + 2 * m.tabClearance) * SCALE;
        const hw = slotW / 2, hh = slotH / 2;
        for (const sl of slotSpecs) {
          const u = sl.u, cy = sl.y;
          const yTopAtU = y1 + (u / len) * dyTop;
          const yBotAtU = yb1 + (u / len) * dyBot + rOutDropV;
          if (u - hw > 0.008 && u + hw < len - 0.008 && cy + hh < yTopAtU - 0.002 && cy - hh > yBotAtU + 0.004) {
            const hole = new THREE.Path();
            hole.moveTo(u - hw, cy - hh);
            hole.lineTo(u + hw, cy - hh);
            hole.lineTo(u + hw, cy + hh);
            hole.lineTo(u - hw, cy + hh);
            hole.closePath();
            webShape.holes.push(hole);
          }
        }
      }

      const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: t, bevelEnabled: false });
      if (inwardSign < 0) webGeo.translate(0, 0, -t);
      const webMesh = new THREE.Mesh(webGeo, mats.steel);
      webMesh.castShadow = true;
      webMesh.receiveShadow = true;
      grp.add(webMesh);

      // Rounded 90° bend + 80 mm bottom inward flange — trims cleanly to rounded elbow tangent points!
      const defTrim = Math.min(botSlopeLen * 0.12, Math.abs(rOut * sinB));
      const startTrim = (botBlend && botBlend.startDt) ? Math.min(botSlopeLen * 0.44, botBlend.startDt * SCALE) : defTrim;
      const endTrim = (botBlend && botBlend.endDt) ? Math.min(botSlopeLen * 0.44, botBlend.endDt * SCALE) : defTrim;
      const flLen = Math.max(0.01, botSlopeLen - startTrim - endTrim);
      const cornerShape = new THREE.Shape();
      cornerShape.moveTo(0, rOut);
      cornerShape.lineTo(t, rOut);
      cornerShape.absarc(t + rIn, t + rIn, rIn, Math.PI, Math.PI * 1.5, false);
      cornerShape.lineTo(flW, t);
      cornerShape.lineTo(flW, 0);
      cornerShape.lineTo(rOut, 0);
      cornerShape.absarc(rOut, rOut, rOut, Math.PI * 1.5, Math.PI, true);
      cornerShape.closePath();

      const flGeo = new THREE.ExtrudeGeometry(cornerShape, { depth: flLen, bevelEnabled: false, curveSegments: 8 });
      flGeo.rotateY(Math.PI / 2); // shape X (0..flW) is -Z, shape Y (0..rOut) is +Y, extrude depth is +X
      if (inwardSign > 0) flGeo.scale(1, 1, -1); // flange bends toward +Z (inward!)
      flGeo.computeVertexNormals();
      const flMesh = new THREE.Mesh(flGeo, mats.steel);
      flMesh.position.set(startTrim * cosB, yb1 + startTrim * sinB, 0);
      flMesh.rotation.z = alphaBot;
      flMesh.castShadow = true;
      flMesh.receiveShadow = true;
      grp.add(flMesh);

      // Seamless welded appearance when assembled (hover turns each piece bright gold; Rastavi separates every piece!)
      grp.position.set(x1, 0, z1);
      grp.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      return grp;
    }

    /**
     * Build a TRUE SOLID curved weld-in underside tie plate (`PL_SPOJ_UNUT_D/G`, `PL_SPOJ_VANJ_D/G`)
     * wrapping smoothly along the rounded bottom elbow (80 mm flange width x t thickness) so both bottom flanges
     * and the rounded corner weld together into one clean monolithic structural transition!
     */
    _buildCurvedBottomTiePlate(ox, oy, oz, rotY, inwardSign, fillet, m, mats) {
      const grp = new THREE.Group();
      if (!fillet || !fillet.allPts || fillet.allPts.length < 3) return grp;
      const t = m.thickness * SCALE;
      const flW = m.stringerFlange * SCALE;
      const pts = fillet.allPts.map(([xMm, yMm]) => [xMm * SCALE, yMm * SCALE]);
      const n = pts.length;
      const innerPts = [];
      for (let i = 0; i < n; i++) {
        const pPrev = pts[Math.max(0, i - 1)];
        const pNext = pts[Math.min(n - 1, i + 1)];
        const dx = pNext[0] - pPrev[0], dy = pNext[1] - pPrev[1];
        const l = Math.hypot(dx, dy) || 1;
        // Upward normal (-dy/l, +dx/l) into the stringer interior
        innerPts.push([pts[i][0] - (dy / l) * t, pts[i][1] + (dx / l) * t]);
      }
      const sh = new THREE.Shape();
      pts.forEach(([x, y], idx) => { if (idx === 0) sh.moveTo(x, y); else sh.lineTo(x, y); });
      for (let i = n - 1; i >= 0; i--) sh.lineTo(innerPts[i][0], innerPts[i][1]);
      sh.closePath();

      const geo = new THREE.ExtrudeGeometry(sh, { depth: flW, bevelEnabled: false });
      if (inwardSign < 0) geo.translate(0, 0, -flW);
      const mesh = new THREE.Mesh(geo, mats.steel);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);
      grp.position.set(ox, oy, oz);
      grp.rotation.y = rotY;
      return grp;
    }

    /**
     * Build a TRUE SOLID flat-plane 90° corner underside tie plate (`PL_SPOJ_KUT_UNUT` / `PL_SPOJ_KUT_VANJ`)
     * with generously rounded outer corner ("zaobljen oštri kantun") sitting 100% flush across BOTH 80 mm bottom flanges!
     */
    _buildCornerFlatTiePlate(origin, v1Raw, v2Raw, legLen, flW, t, outerR, isInnerCorner, mats) {
      const grp = new THREE.Group();
      const e1 = v1Raw.clone().normalize();
      const v2u = v2Raw.clone().normalize();
      const n = new THREE.Vector3().crossVectors(e1, v2u);
      if (n.lengthSq() < 1e-6) return grp;
      n.normalize();
      if (n.y < 0) n.negate(); // ensure +Z local points upward into the stringer!
      const e2 = new THREE.Vector3().crossVectors(n, e1).normalize();

      const c = e1.dot(v2u);
      const s = e2.dot(v2u);
      const sgn = s >= 0 ? 1 : -1;
      const absS = Math.max(0.2, Math.abs(s));

      // Construct rounded 2D polygon in the exact underside plane (e1, e2)
      const poly = isInnerCorner
        ? [
            { x: 0, y: 0, r: outerR },
            { x: legLen, y: 0, r: 0.006 },
            { x: legLen, y: -sgn * flW, r: 0.006 },
            { x: -flW * absS * 0.45, y: -sgn * flW, r: 0.022 },
            { x: legLen * c - sgn * flW * absS, y: legLen * s + sgn * flW * Math.abs(c), r: 0.006 },
            { x: legLen * c, y: legLen * s, r: 0.006 },
          ]
        : [
            { x: 0, y: 0, r: outerR },
            { x: legLen, y: 0, r: 0.006 },
            { x: legLen, y: sgn * flW, r: 0.006 },
            { x: flW + flW * (1 - c) / absS, y: sgn * flW, r: 0.028 },
            { x: legLen * c + sgn * flW * absS, y: legLen * s - sgn * flW * c, r: 0.006 },
            { x: legLen * c, y: legLen * s, r: 0.006 },
          ];

      // Trace rounded polygon into THREE.Shape using clean quadratic corner fillets
      const sh = new THREE.Shape();
      const mN = poly.length;
      for (let i = 0; i < mN; i++) {
        const prev = poly[(i - 1 + mN) % mN], cur = poly[i], next = poly[(i + 1) % mN];
        const vAx = prev.x - cur.x, vAy = prev.y - cur.y, lA = Math.hypot(vAx, vAy) || 1;
        const vBx = next.x - cur.x, vBy = next.y - cur.y, lB = Math.hypot(vBx, vBy) || 1;
        const d = Math.min(cur.r || 0, lA * 0.42, lB * 0.42);
        const p1x = cur.x + (vAx / lA) * d, p1y = cur.y + (vAy / lA) * d;
        const p2x = cur.x + (vBx / lB) * d, p2y = cur.y + (vBy / lB) * d;
        if (i === 0) sh.moveTo(p1x, p1y); else sh.lineTo(p1x, p1y);
        if (d > 0.001) sh.quadraticCurveTo(cur.x, cur.y, p2x, p2y);
      }
      sh.closePath();

      const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 10 });
      // Sit flush underneath the bottom flanges (extrude slightly downward by -t so zero z-fighting with flanges!)
      geo.translate(0, 0, -t * 1.05);
      const mesh = new THREE.Mesh(geo, mats.steel);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);

      const basis = new THREE.Matrix4().makeBasis(e1, e2, n);
      grp.quaternion.setFromRotationMatrix(basis);
      grp.position.copy(origin);
      return grp;
    }

    /**
     * Build TRUE SOLID 3D Triangular/Winder Turn:
     * - L-Shaped (SteelCalcPro Side-Stringer style!): 5 balanced fanned folded sheet-metal winder treads
     *   supported by 4 continuous self-supporting mitered L-profile corner stringers (NO corner post!)
     *   with REAL punched Tab & Slot joints, smooth rounded top/bottom transitions, and welded underside tie plates!
     * - U-Shaped: 6×30° folded winder treads + outer corner stringers + center pivot support.
     */
    _buildWinderTurn(shape, landing, flights, m, cfg, mats, partMap, blends, botBlends) {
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
        const mesh = new THREE.Mesh(tg, mats.treadTop);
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
        const dropCorner = Math.max(dropLow, dropUp, R + lipH + m.stringerThroat * SCALE + t);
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
        addCornerPiece('OBR_ZAVOJ_VANJ_D', this._buildMiteredLStringerSeg(0, L, yEntry, dropLow, 0, 0, yMid, dropCorner, +1, slotsOutLow, m, mats, blends && blends.outLow, botBlends && botBlends.outLow), -0.38, -0.04, 0.08);
        addCornerPiece('OBR_ZAVOJ_VANJ_G', this._buildMiteredLStringerSeg(0, 0, yMid, dropCorner, L, 0, yEnd, dropUp, +1, slotsOutUp, m, mats, blends && blends.outUp, botBlends && botBlends.outUp), 0.08, 0.04, -0.38);
        addCornerPiece('OBR_ZAVOJ_UNUT_D', this._buildMiteredLStringerSeg(W, L, yEntry, dropLow, W, W, yMid, dropCorner, -1, slotsInLow, m, mats, blends && blends.inLow, botBlends && botBlends.inLow), 0.34, -0.04, 0.14);
        addCornerPiece('OBR_ZAVOJ_UNUT_G', this._buildMiteredLStringerSeg(W, W, yMid, dropCorner, L, W, yEnd, dropUp, -1, slotsInUp, m, mats, blends && blends.inUp, botBlends && botBlends.inUp), 0.14, 0.04, 0.34);

        // 3. WELDED CURVED UNDERSIDE TIE PLATES + ROUNDED 90° CORNER PLATES (each highlights gold on hover & explodes!)
        const tp = botBlends && botBlends.tiePlates;
        if (tp) {
          if (tp.inLow) addCornerPiece('PL_SPOJ_UNUT_D', this._buildCurvedBottomTiePlate(W, yEntry - dropLow, L, Math.PI / 2, -1, tp.inLow, m, mats), 0.38, -0.22, 0.22);
          if (tp.inUp)  addCornerPiece('PL_SPOJ_UNUT_G', this._buildCurvedBottomTiePlate(L, yEnd - dropUp, W, 0, -1, tp.inUp, m, mats), 0.22, -0.18, 0.38);
          if (tp.outLow) addCornerPiece('PL_SPOJ_VANJ_D', this._buildCurvedBottomTiePlate(0, yEntry - dropLow, L, Math.PI / 2, +1, tp.outLow, m, mats), -0.42, -0.22, 0.12);
          if (tp.outUp)  addCornerPiece('PL_SPOJ_VANJ_G', this._buildCurvedBottomTiePlate(L, yEnd - dropUp, 0, 0, +1, tp.outUp, m, mats), 0.12, -0.18, -0.42);
        }
        // Flat-plane 90° corner underside tie plates with generous rounded outer corners ("zaobljen oštri kantun")!
        const flWM = m.stringerFlange * SCALE;
        const ybEntry = yEntry - dropLow, ybMid = yMid - dropCorner, ybEnd = yEnd - dropUp;
        const vIn1 = new THREE.Vector3(0, ybEntry - ybMid, L - W);
        const vIn2 = new THREE.Vector3(L - W, ybEnd - ybMid, 0);
        addCornerPiece('PL_SPOJ_KUT_UNUT',
          this._buildCornerFlatTiePlate(new THREE.Vector3(W, ybMid, W), vIn1, vIn2, Math.min(0.14, (L - W) * 0.55), flWM, t, 0.050, true, mats),
          0.32, -0.26, 0.32);
        const vOut1 = new THREE.Vector3(0, ybEntry - ybMid, L);
        const vOut2 = new THREE.Vector3(L, ybEnd - ybMid, 0);
        addCornerPiece('PL_SPOJ_KUT_VANJ',
          this._buildCornerFlatTiePlate(new THREE.Vector3(0, ybMid, 0), vOut1, vOut2, 0.13, flWM, t, 0.040, false, mats),
          -0.36, -0.26, -0.36);

        return grp;
      }

      // U-Shaped 6-step winder turn (centered at 0,0) — cleanly inset inside outer L-stringer webs!
      const hW = (landing.width / 2) * SCALE;
      const hD = (landing.depth / 2) * SCALE;
      if (this.showTreads) {
        landing.winderSteps.forEach((ws, wIdx) => {
          const wGrp = new THREE.Group();
          const yTop = ws.elevationY * SCALE;
          const insetU = ws.pts.map(([uMm, vMm]) => {
            let u = uMm * SCALE, v = vMm * SCALE;
            if (u > hD - 0.001) u = hD - t - 0.0004;
            if (v > hW - 0.001) v = hW - t - 0.0004;
            if (v < -hW + 0.001) v = -hW + t + 0.0004;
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
          for (let i = 0; i < insetU.length; i++) {
            const [x1, z1] = insetU[i], [x2, z2] = insetU[(i + 1) % insetU.length];
            const edgeLen = Math.hypot(x2 - x1, z2 - z1);
            if (edgeLen < 0.01) continue;
            const [u1, v1] = ws.pts[i], [u2, v2] = ws.pts[(i + 1) % ws.pts.length];
            const hDm = landing.depth / 2, hWm = landing.width / 2;
            const onWall = (Math.abs(u1 - hDm) < 1 && Math.abs(u2 - hDm) < 1)
              || (Math.abs(v1 - hWm) < 1 && Math.abs(v2 - hWm) < 1)
              || (Math.abs(v1 + hWm) < 1 && Math.abs(v2 + hWm) < 1);
            if (onWall) continue;
            const skirt = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, lipH - t, t), mats.treadTop);
            skirt.position.set((x1 + x2) / 2, yTop - t - (lipH - t) / 2, (z1 + z2) / 2);
            skirt.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
            skirt.castShadow = true;
            wGrp.add(skirt);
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
      const dropU = Math.max(webH / Math.cos(flights[0].angleRad), m.riserHeight * SCALE + lipH + m.stringerThroat * SCALE + t);
      const yQ1 = yEntry + (yExit - yEntry) * 0.25;
      const yQ3 = yEntry + (yExit - yEntry) * 0.75;
      const addUC = (partId, segObj, ex, ey, ez) => {
        grp.add(segObj);
        this._registerHoverable(segObj, partMap[partId] || { id: partId, nameHr: partId, thickness: m.thickness, bends: 1, qty: 1 });
        this.partNodes.push({ obj: segObj, basePos: segObj.position.clone(), explodeVec: new THREE.Vector3(ex, ey, ez) });
      };
      addUC('OBR_ZAVOJ_U1', this._buildMiteredLStringerSeg(-hD, hW, yEntry, dropU, hD, hW, yQ1, dropU, -1, null, m, mats, blends && blends.u1), 0, -0.04, 0.36);
      addUC('OBR_ZAVOJ_U2', this._buildMiteredLStringerSeg(hD, hW, yQ1, dropU, hD, -hW, yQ3, dropU, -1, null, m, mats, null), 0.38, 0, 0);
      addUC('OBR_ZAVOJ_U3', this._buildMiteredLStringerSeg(hD, -hW, yQ3, dropU, -hD, -hW, yExit, dropU, -1, null, m, mats, blends && blends.u3), 0, 0.04, -0.36);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, yExit, 0.07), mats.steel);
      post.position.set(-hD + 0.035, yExit / 2, 0);
      post.castShadow = true;
      grp.add(post);
      this._registerHoverable(post, {
        id: 'STUP_CENTAR', nameHr: 'Središnji oslonac U-zaokreta (SHS 70×70)',
        flatW: 70, flatH: Math.round(landing.exitY), thickness: 4, bends: 0, qty: 1,
      });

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

      const isGalvRaw = m.sheetMaterial === 'galvanized_sheet' && cfg.finish === 'raw';
      const baseColor = isGalvRaw ? 0xc2ccd4 : fin.color;
      const baseMetal = isGalvRaw ? 0.78 : fin.metalness;
      const baseRough = isGalvRaw ? 0.28 : fin.roughness;

      const steelMat = new THREE.MeshStandardMaterial({
        color: baseColor, metalness: baseMetal, roughness: baseRough, wireframe: this.wireframe, side: THREE.DoubleSide,
      });
      const treadTopMat = cfg.treadSurface === 'checkered'
        ? new THREE.MeshStandardMaterial({
            color: 0xffffff, map: this._makeCheckeredTexture(baseColor),
            metalness: Math.min(0.85, baseMetal + 0.1), roughness: Math.max(0.25, baseRough - 0.08),
            wireframe: this.wireframe, side: THREE.DoubleSide,
          })
        : steelMat;
      const mats = {
        steel: steelMat,
        treadTop: treadTopMat,
        tab: new THREE.MeshStandardMaterial({ color: 0xc4a464, metalness: 0.72, roughness: 0.3, wireframe: this.wireframe, side: THREE.DoubleSide }),
        seam: new THREE.MeshBasicMaterial({ color: 0xe5c870 }),
        slot: new THREE.MeshBasicMaterial({ color: 0xd4af37 }),
        bolt: new THREE.MeshStandardMaterial({ color: 0xd8dee4, metalness: 0.88, roughness: 0.22 }),
        wood: new THREE.MeshStandardMaterial({ color: 0xa67444, metalness: 0.05, roughness: 0.62 }),
        rail: new THREE.MeshStandardMaterial({ color: cfg.finish === 'ral9003' ? 0x2a2f33 : fin.color, metalness: 0.55, roughness: 0.35 }),
      };

      const edgeLineMat = new THREE.LineBasicMaterial({
        color: isLight ? 0x162421 : 0x8ea8a3, transparent: true, opacity: 0.26,
      });

      const root = new THREE.Group();
      const slabH = m.topSlabThickness * SCALE;
      const H = m.totalHeight * SCALE;
      const W = m.totalWidth * SCALE;

      const slabMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xcfd6d3 : 0x1a2a28, roughness: 0.75, metalness: 0.1, transparent: true, opacity: 0.65,
      });
      const slabEdgeMat = new THREE.LineBasicMaterial({ color: 0xc4a464, transparent: true, opacity: 0.45 });

      const addUpperSlab = (cx, cz, sx, sz) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(sx, slabH, sz), slabMat);
        s.position.set(cx, H - slabH / 2, cz);
        s.receiveShadow = true;
        this.envGroup.add(s);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(s.geometry), slabEdgeMat);
        e.position.copy(s.position);
        this.envGroup.add(e);
      };

      const addDim = (p1, p2, text) => {
        const lineMat = new THREE.LineBasicMaterial({ color: isLight ? 0x997634 : 0xd6bc86 });
        this.dimGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), lineMat));
        const sp = this._makeTextSprite(text, isLight ? '#ffffff' : '#131c1a', isLight ? '#a68546' : '#c4a464', isLight ? '#162421' : '#f3d98b');
        sp.position.copy(p1).add(p2).multiplyScalar(0.5);
        this.dimGroup.add(sp);
      };

      if (m.shape === 'straight') {
        const fl = model.flights[0];
        const L = fl.run * SCALE;
        const fGrp = this._buildFlightAssembly(fl, model.flightSegBounds[0], m, cfg, mats, partMap);
        fGrp.position.set(-L / 2, 0, 0);
        root.add(fGrp);

        // Top mounting plates (PL_GORNJA): exact vertical cut height (webH / cosA) flush against upper slab face!
        const t = m.thickness * SCALE, flW = m.stringerFlange * SCALE, halfW = W / 2;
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
        addDim(new THREE.Vector3(L / 2 + 0.25, 0, W / 2 + 0.35), new THREE.Vector3(L / 2 + 0.25, H, W / 2 + 0.35), `Y = ${m.totalHeight} mm`);
        addDim(new THREE.Vector3(-L / 2, 0.04, W / 2 + 0.45), new THREE.Vector3(L / 2, 0.04, W / 2 + 0.45), `X = ${m.totalRun} mm`);
        addDim(new THREE.Vector3(-L / 2 - 0.3, 0.04, -W / 2), new THREE.Vector3(-L / 2 - 0.3, 0.04, W / 2), `W = ${m.totalWidth} mm`);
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
        const botBlends = model.bottomJointBlends || null;
        if (land.turnStyle === 'winders') {
          const turnMesh = this._buildWinderTurn('l_shaped', land, model.flights, m, cfg, mats, partMap, blends, botBlends);
          turnMesh.position.set(-A / 2, 0, -B / 2);
          root.add(turnMesh);
        } else {
          const landMesh = this._buildLandingDeck(land.width, land.depth, land.elevationY, m, cfg, mats, partMap);
          landMesh.position.set(lx, 0, lz);
          root.add(landMesh);
        }

        // Lower straight flight starts at (lx, 0, B/2) and travels in -Z to (-B/2 + turnSpanM)
        const lowGrp = this._buildFlightAssembly(flLow, model.flightSegBounds[0], m, cfg, mats, partMap, blends ? blends.lowFlight : null, botBlends ? botBlends.lowFlight : null);
        lowGrp.position.set(lx, 0, B / 2);
        lowGrp.rotation.y = Math.PI / 2; // local +X points along -Z!
        root.add(lowGrp);

        // Upper straight flight starts at (-A/2 + turnSpanM, exitY, lz) and travels along +X to A/2
        const upGrp = this._buildFlightAssembly(flUp, model.flightSegBounds[1], m, cfg, mats, partMap, blends ? blends.upFlight : null, botBlends ? botBlends.upFlight : null);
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
        addDim(new THREE.Vector3(A / 2 + 0.25, 0, lz + W / 2 + 0.35), new THREE.Vector3(A / 2 + 0.25, H, lz + W / 2 + 0.35), `Y = ${m.totalHeight} mm`);
        addDim(new THREE.Vector3(-A / 2, 0.04, -B / 2 - 0.32), new THREE.Vector3(A / 2, 0.04, -B / 2 - 0.32), `A = ${m.planLengthA} mm`);
        addDim(new THREE.Vector3(-A / 2 - 0.32, 0.04, -B / 2), new THREE.Vector3(-A / 2 - 0.32, 0.04, B / 2), `B = ${m.planDepthB} mm`);
      } else {
        // U-Shaped (180° return)
        const flLow = model.flights[0], flUp = model.flights[1], land = model.landing;
        const A = m.planLengthA * SCALE, B = m.planDepthB * SCALE;
        const landD = land.depth * SCALE;
        const exitY = (land.exitY != null ? land.exitY : land.elevationY) * SCALE;

        // Full-width turn box at +X end: x center = A/2 - landD/2, z center = 0
        const blendsU = model.topJointBlends || null;
        const turnMesh = land.turnStyle === 'winders'
          ? this._buildWinderTurn('u_shaped', land, model.flights, m, cfg, mats, partMap, blendsU)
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

        addUpperSlab(-A / 2 - 0.65, -B / 2 + W / 2, 1.3, W + 0.7);
        addDim(new THREE.Vector3(A / 2 + 0.3, 0, B / 2 + 0.2), new THREE.Vector3(A / 2 + 0.3, H, B / 2 + 0.2), `Y = ${m.totalHeight} mm`);
        addDim(new THREE.Vector3(-A / 2, 0.04, B / 2 + 0.35), new THREE.Vector3(A / 2, 0.04, B / 2 + 0.35), `A = ${m.planLengthA} mm`);
        addDim(new THREE.Vector3(A / 2 + 0.35, 0.04, -B / 2), new THREE.Vector3(A / 2 + 0.35, 0.04, B / 2), `B = ${m.planDepthB} mm`);
      }

      // Flip Left-Right if requested (SteelCalcPro option!)
      if (cfg.flipLR) {
        root.scale.z = -1;
        this.envGroup.scale.z = -1;
      } else {
        this.envGroup.scale.z = 1;
      }

      // Clean solid PBR rendering (no distracting wireframe box edges!)
      this.stairsGroup.add(root);
      this.envGroup.visible = this.showSlabs;
      this.dimGroup.visible = this.showDimensions;

      if (this.explodeAmount > 0) this.setExplode(this.explodeAmount);
      if (resetCamera) this.setCameraPreset('iso');
    }

    setCameraPreset(preset) {
      if (!this.lastModel) return;
      const m = this.lastModel.metrics;
      const L = Math.max(m.totalRun, m.planLengthA || 0, m.planDepthB || 0) * SCALE;
      const H = m.totalHeight * SCALE;
      const W = m.totalWidth * SCALE;
      const span = Math.max(L, H, 2.8);
      const target = new THREE.Vector3(0, H * 0.46, 0);

      if (preset === 'iso') {
        this.camera.position.set(-span * 0.94, H * 1.16 + 1.15, span * 1.08);
      } else if (preset === 'side') {
        this.camera.position.set(0, H * 0.5, span * 1.48);
      } else if (preset === 'front') {
        this.camera.position.set(-span * 1.38, H * 0.55, 0.01);
      } else if (preset === 'top') {
        this.camera.position.set(0, span * 1.55, 0.01);
      } else if (preset === 'detail') {
        // Close-up macro view of real punched-through laser slots & chamfered recessed tabs on Step 3
        const fl0 = this.lastModel.flights[0];
        if (m.shape === 'straight' && fl0) {
          const stepIdx = Math.min(3, Math.max(1, Math.floor(fl0.treads / 2)));
          const tx = -fl0.run * SCALE / 2 + (stepIdx - 0.5) * fl0.going * SCALE;
          const ty = stepIdx * fl0.riserHeight * SCALE;
          target.set(tx, ty - 0.01, W * 0.5);
          this.camera.position.set(tx - 0.14, ty + 0.10, W * 0.5 + 0.24);
        } else {
          target.set(0, H * 0.48, W * 0.45);
          this.camera.position.set(-0.35, H * 0.54, W * 0.5 + 0.42);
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
    }
  }

  global.SMS = global.SMS || {};
  global.SMS.View3D = StairsView3D;
})(window);
