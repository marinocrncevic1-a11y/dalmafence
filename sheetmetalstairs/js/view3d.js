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
      const dropCorner = Math.max(dropLow, dropUp, R + lipH + m.stringerThroat * SCALE + t);
      const yEndU = yEntry + 6.0 * R;

      const D = landing.depth * SCALE, Bw = landing.width * SCALE;
      const outTot = 2 * D + Bw, inTot = 2 * inWingM + gapM;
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
        const bridges = model.bottomBridges || null;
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
        const bridgesU = model.bottomBridges || null;
        const t = m.thickness * SCALE, flW = m.stringerFlange * SCALE;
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
        const uz = -B / 2 + W / 2;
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
