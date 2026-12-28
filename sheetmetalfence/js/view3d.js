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
    constructor(container) {
      this.container = container;
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.envGroup = null;
      this.fenceGroup = null;
      this.dimGroup = null;
      this.partNodes = [];
      this.explodeAmount = 0;
      this.wireframe = false;
      this.showDimensions = true;
      this.theme = 'dark';
      this.lastModel = null;
      this._rafId = null;

      this._init();
    }

    _init() {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b1211);

      this.camera = new THREE.PerspectiveCamera(38, w / h, 0.005, 160);
      this.camera.position.set(5.5, 3.0, 8.2);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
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
      this.controls.maxPolarAngle = Math.PI * 0.92;
      this.controls.minDistance = 0.045;
      this.controls.maxDistance = 70;

      // Studio + Sunlight Rig
      this.ambientLight = new THREE.AmbientLight(0xdce8e6, 0.85);
      this.scene.add(this.ambientLight);

      this.hemiLight = new THREE.HemisphereLight(0xfff7e6, 0x203633, 0.90);
      this.scene.add(this.hemiLight);

      this.keyLight = new THREE.DirectionalLight(0xfff7e6, 1.75);
      this.keyLight.position.set(8, 13, 10);
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 2048;
      this.keyLight.shadow.mapSize.height = 2048;
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 55;
      this.keyLight.shadow.bias = -0.0005;
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0x9bd6cc, 0.65);
      this.rimLight.position.set(-9, 6, -8);
      this.scene.add(this.rimLight);

      this.fillLight = new THREE.DirectionalLight(0xd4af37, 0.35);
      this.fillLight.position.set(0, 3, -10);
      this.scene.add(this.fillLight);

      this.envGroup = new THREE.Group();
      this.fenceGroup = new THREE.Group();
      this.dimGroup = new THREE.Group();
      this.scene.add(this.envGroup);
      this.scene.add(this.fenceGroup);
      this.scene.add(this.dimGroup);

      this._buildFloorGrid();
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);
      this._animate();
    }

    _buildFloorGrid() {
      if (this.gridHelper) this.scene.remove(this.gridHelper);
      if (this.shadowPlane) this.scene.remove(this.shadowPlane);

      const isLight = this.theme === 'light';
      this.gridHelper = new THREE.GridHelper(36, 72, isLight ? 0x8ea09c : 0x2b4541, isLight ? 0xd2dad7 : 0x152321);
      this.gridHelper.position.y = 0;
      this.scene.add(this.gridHelper);

      const spGeo = new THREE.PlaneGeometry(60, 60);
      const spMat = new THREE.ShadowMaterial({ opacity: isLight ? 0.16 : 0.32 });
      this.shadowPlane = new THREE.Mesh(spGeo, spMat);
      this.shadowPlane.rotation.x = -Math.PI / 2;
      this.shadowPlane.position.y = 0.001;
      this.shadowPlane.receiveShadow = true;
      this.scene.add(this.shadowPlane);
    }

    setTheme(theme) {
      this.theme = theme;
      this.scene.background = new THREE.Color(theme === 'light' ? 0xf2f0eb : 0x0b1211);
      this._buildFloorGrid();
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
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 32), edgeMat);
        proto.add(edges);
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

      const localLoops = (seg.panelPart && seg.panelPart.panelLoopsLocal) || [];
      const effW = seg.panelPart ? seg.panelPart.effW * S : W;
      const xScale = effW > 1e-4 ? (W / effW) : 1;

      for (const lp of localLoops) {
        if (!lp || lp.length < 3) continue;
        const hole = new THREE.Path();
        for (let i = 0; i < lp.length; i++) {
          const px = (lp[i][0] * S) * xScale - W / 2;
          const py = lp[i][1] * S - H / 2 + px * tanS;
          if (i === 0) hole.moveTo(px, py);
          else hole.lineTo(px, py);
        }
        hole.closePath();
        shape.holes.push(hole);
      }

      const faceGeo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 5 });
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

      // 1. Beveled Base Plate (100×100×5 mm) with 40×40 center socket cutout
      const ch = 0.01, hb = bp / 2, hps = ps / 2;
      const bs = new THREE.Shape();
      bs.moveTo(-hb + ch, -hb); bs.lineTo(hb - ch, -hb);
      bs.lineTo(hb, -hb + ch); bs.lineTo(hb, hb - ch);
      bs.lineTo(hb - ch, hb); bs.lineTo(-hb + ch, hb);
      bs.lineTo(-hb, hb - ch); bs.lineTo(-hb, -hb + ch);
      bs.closePath();

      const holeSq = new THREE.Path();
      holeSq.moveTo(-hps, -hps); holeSq.lineTo(-hps, hps);
      holeSq.lineTo(hps, hps); holeSq.lineTo(hps, -hps);
      holeSq.closePath();
      bs.holes.push(holeSq);

      const bpGeo = new THREE.ExtrudeGeometry(bs, { depth: bpt, bevelEnabled: false });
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
      //    socketed 3 mm into 5 mm baseplate with 2 mm underside weld recess (Y = 2 mm .. H)!
      const tubeGeo = new THREE.BoxGeometry(ps, tubeH, ps);
      const tubeMesh = new THREE.Mesh(tubeGeo, steelMat);
      tubeMesh.position.set(0, weldRecess + tubeH / 2, 0);
      tubeMesh.castShadow = true;
      tubeMesh.receiveShadow = true;
      grp.add(tubeMesh);
      const tubeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(tubeGeo), edgeMat);
      tubeEdges.position.copy(tubeMesh.position);
      grp.add(tubeEdges);

      // 4. M8 Mounting Bolts (80 mm from top, 130 mm from bottom)
      const yTopBolt = (m.postTotalHeight - m.postTopHole) * S;
      const yBotBolt = m.postBottomHole * S;
      const rodLen = m.mountMode === 'spacers' ? (isEnd ? 0.095 : 0.13) : (isEnd ? 0.064 : 0.086);
      const rodGeo = new THREE.CylinderGeometry(0.0045, 0.0045, rodLen, 8);
      rodGeo.rotateZ(Math.PI / 2);
      const nutGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.009, 6);
      nutGeo.rotateZ(Math.PI / 2);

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

      grp.rotation.y = post.rotY || 0;
      return grp;
    }

    /**
     * Render architectural wall piers at every "Na zid" open endpoint (where post is avoided!)
     */
    _buildWallMountPiers(model, baseY, hardwareMat) {
      const m = model.metrics;
      const isLight = this.theme === 'light';
      const wallMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xe5dfd4 : 0x5c635f,
        roughness: 0.86,
        metalness: 0.03,
      });
      const accentEdge = new THREE.LineBasicMaterial({ color: 0xc4a464, transparent: true, opacity: 0.45 });

      const pierThick = 0.28; // 280 mm masonry wall thickness
      const pierWidth = 0.85; // 850 mm visible facade return width
      const pierH = baseY + m.fenceHeight * S + 0.65;

      for (const wm of model.wallMounts) {
        const ux = Math.cos(wm.dirRad);
        const uz = Math.sin(wm.dirRad);
        // Wall face sits flush at (wm.x, wm.z); body extends backward along -u by pierThick/2
        const wx = wm.x * S - ux * (pierThick / 2);
        const wz = wm.z * S - uz * (pierThick / 2);
        const wy = wm.y * S + pierH / 2;

        const grp = new THREE.Group();
        const geo = new THREE.BoxGeometry(pierThick, pierH, pierWidth);
        const mesh = new THREE.Mesh(geo, wallMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);
        grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), accentEdge));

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

        // Floating "NA ZID (bez stupa)" label above wall pier
        if (this.showDimensions) {
          const spr = makeLabelSprite('NA ZID (bez stupa)', isLight, true);
          spr.position.set(wm.x * S - ux * 0.14, baseY + wm.y * S + m.fenceHeight * S + 0.24, wm.z * S - uz * 0.14);
          spr.scale.set(0.82, 0.19, 1);
          this.dimGroup.add(spr);
        }
      }
    }

    /**
     * Build environment geometry according to selected installMode ('zidic' | 'balkon' | 'stubiste')
     */
    _buildEnvironment(model) {
      const m = model.metrics;
      const isLight = this.theme === 'light';
      const concreteMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xd9d5cc : 0x4f5856,
        roughness: 0.88,
        metalness: 0.04,
      });
      const copingMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xebe6db : 0x6f7672,
        roughness: 0.72,
        metalness: 0.06,
      });
      const tileMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xded9cf : 0x3a4341,
        roughness: 0.68,
        metalness: 0.06,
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
          const extStart = seg.startConnected ? (wT / 2) : (seg.startWall ? 0 : endOv);
          const extEnd = seg.endConnected ? (wT / 2) : (seg.endWall ? 0 : endOv);
          const segLen = seg.length * S + extStart + extEnd;
          const ux = Math.cos(seg.dirRad), uz = Math.sin(seg.dirRad);
          const midShift = (extEnd - extStart) / 2;
          const mx = ((seg.x0 + seg.x1) / 2) * S + ux * midShift;
          const mz = ((seg.z0 + seg.z1) / 2) * S + uz * midShift;

          const wMesh = new THREE.Mesh(new THREE.BoxGeometry(segLen, wH, wT), concreteMat);
          wMesh.position.set(mx, wH / 2, mz);
          wMesh.rotation.y = -seg.dirRad;
          wMesh.castShadow = true;
          wMesh.receiveShadow = true;
          this.envGroup.add(wMesh);

          const cMesh = new THREE.Mesh(new THREE.BoxGeometry(segLen + 2 * cOv, cH, wT + 2 * cOv), copingMat);
          cMesh.position.set(mx, wH + cH / 2, mz);
          cMesh.rotation.y = -seg.dirRad;
          cMesh.castShadow = true;
          cMesh.receiveShadow = true;
          this.envGroup.add(cMesh);
        }
      } else if (m.installMode === 'balkon') {
        const slabT = (m.balconySlabThick || 220) * S;
        const slabElev = 0.55; // Elevate balcony deck slightly so architectural overhang is clearly visible!
        baseY = slabElev;

        // Compute balcony slab bounding footprint from all segments
        const b = model.bounds;
        const pad = 0.14;
        const slabW = Math.max(1.2, (b.maxX - b.minX) * S + pad * 2);
        const rawD = (b.maxZ - b.minZ) * S;
        const slabD = rawD < 0.6 ? Math.max(1.5, m.balconyDepth * S) : (rawD + pad * 2);
        const cx = ((b.minX + b.maxX) / 2) * S;
        // If single horizontal line (rawD < 0.6), extend balcony slab backward (-Z) behind the railing!
        const cz = rawD < 0.6 ? (b.minZ * S - slabD / 2 + pad) : (((b.minZ + b.maxZ) / 2) * S);

        const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabT, slabD), concreteMat);
        slabMesh.position.set(cx, baseY - slabT / 2, cz);
        slabMesh.castShadow = true;
        slabMesh.receiveShadow = true;
        this.envGroup.add(slabMesh);

        // Ceramic terrace top surface
        const topDeck = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.04, 0.015, slabD - 0.04), tileMat);
        topDeck.position.set(cx, baseY - 0.006, cz);
        topDeck.receiveShadow = true;
        this.envGroup.add(topDeck);

        // Architectural drip-edge trim
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a3230, metalness: 0.4, roughness: 0.5 });
        const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.02, 0.03, slabD + 0.02), trimMat);
        trimMesh.position.set(cx, baseY - 0.015, cz);
        this.envGroup.add(trimMesh);

        // If 2+ wall mounts align along the back edge (e.g. U-shape balcony), add a continuous house facade wall!
        if (model.wallMounts.length >= 2) {
          const zs = model.wallMounts.map(w => w.z * S);
          const minWz = Math.min(...zs), maxWz = Math.max(...zs);
          if (Math.abs(maxWz - minWz) < 0.25) {
            const xs = model.wallMounts.map(w => w.x * S);
            const fw = Math.max(slabW + 0.6, Math.max(...xs) - Math.min(...xs) + 1.2);
            const fh = baseY + m.fenceHeight * S + 1.25;
            const fWall = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.30), copingMat);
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
          // Stair mass extends inward (-normal direction, i.e., -Z when going +X)
          const nx = uz, nz = -ux;
          const runM = seg.length * S;
          const riseM = (seg.y1 - seg.y0) * S;

          if (Math.abs(seg.slopeDeg) > 1.0) {
            // Generate concrete steps along the sloped segment
            const nSteps = Math.max(3, Math.round(Math.abs(riseM) / 0.175));
            const stepRun = runM / nSteps;
            const stepRise = riseM / nSteps;

            for (let st = 0; st < nSteps; st++) {
              const sDist = (st + 0.5) * stepRun;
              const sx = seg.x0 * S + ux * sDist + nx * (stairW / 2 - 0.08);
              const sz = seg.z0 * S + uz * sDist + nz * (stairW / 2 - 0.08);
              const topY = baseY + seg.y0 * S + (st + 1) * stepRise;
              const hBox = Math.max(0.18, Math.abs(stepRise) + 0.16);
              const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepRun + 0.01, hBox, stairW), concreteMat);
              stepMesh.position.set(sx, topY - hBox / 2, sz);
              stepMesh.rotation.y = -seg.dirRad;
              stepMesh.castShadow = true;
              stepMesh.receiveShadow = true;
              this.envGroup.add(stepMesh);
            }
          } else {
            // Horizontal concrete landing slab
            const mx = ((seg.x0 + seg.x1) / 2) * S + nx * (stairW / 2 - 0.08);
            const mz = ((seg.z0 + seg.z1) / 2) * S + nz * (stairW / 2 - 0.08);
            const topY = baseY + seg.y0 * S;
            const landMesh = new THREE.Mesh(new THREE.BoxGeometry(runM + 0.16, slabT, stairW), copingMat);
            landMesh.position.set(mx, topY - slabT / 2, mz);
            landMesh.rotation.y = -seg.dirRad;
            landMesh.castShadow = true;
            landMesh.receiveShadow = true;
            this.envGroup.add(landMesh);
          }
        }
      }

      return baseY;
    }

    _buildDimensionsAndGaps(model, baseY) {
      const m = model.metrics;
      const H = m.fenceHeight * S;
      const isLight = this.theme === 'light';
      const lineMat = new THREE.LineBasicMaterial({ color: isLight ? 0x183a34 : 0xd6bc86 });
      const gapMat = new THREE.LineDashedMaterial({ color: 0xe5c870, dashSize: 0.09, gapSize: 0.06 });

      const addDimLine = (p1, p2, labelText, labelOffset, scaleFactor = 1.0) => {
        const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        this.dimGroup.add(new THREE.Line(geo, lineMat));
        const spr = makeLabelSprite(labelText, isLight, false);
        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5).add(labelOffset);
        spr.position.copy(mid);
        const sc = Math.max(0.46, Math.min(0.95, (model.bounds.spanX * S) * 0.07)) * scaleFactor;
        spr.scale.set(sc * 1.55, sc * 0.33, 1);
        this.dimGroup.add(spr);
      };

      // Per-segment top length dimension
      for (const seg of model.segments) {
        const p1 = new THREE.Vector3(seg.x0 * S, baseY + seg.y0 * S + H + 0.22, seg.z0 * S);
        const p2 = new THREE.Vector3(seg.x1 * S, baseY + seg.y1 * S + H + 0.22, seg.z1 * S);
        const lbl = `${seg.id}: ${Math.round(seg.length)} mm (${seg.panelCount}× ${seg.panelWidth.toFixed(0)})`;
        addDimLine(p1, p2, lbl, new THREE.Vector3(0, 0.14, 0));
      }

      // Height dimension on rightmost end of L1
      const s0 = model.segments[0];
      const ux = Math.cos(s0.dirRad), uz = Math.sin(s0.dirRad);
      const hx = s0.x1 * S + ux * 0.26, hz = s0.z1 * S + uz * 0.26;
      const hy0 = baseY + s0.y1 * S;
      addDimLine(
        new THREE.Vector3(hx, hy0, hz),
        new THREE.Vector3(hx, hy0 + H, hz),
        `H = ${Math.round(m.fenceHeight)} mm`,
        new THREE.Vector3(0.28, 0, 0),
        0.9
      );

      // Passage gap indicators (Razmak između ograda)
      for (const g of model.gaps) {
        const p1 = new THREE.Vector3(g.x0 * S, baseY + g.y0 * S + 0.05, g.z0 * S);
        const p2 = new THREE.Vector3(g.x1 * S, baseY + g.y1 * S + 0.05, g.z1 * S);
        const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        const line = new THREE.Line(geo, gapMat);
        line.computeLineDistances();
        this.dimGroup.add(line);

        const spr = makeLabelSprite(`PROLAZ ${Math.round(g.gapMm)} mm`, isLight, true);
        spr.position.copy(new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5)).add(new THREE.Vector3(0, 0.36, 0));
        spr.scale.set(0.82, 0.19, 1);
        this.dimGroup.add(spr);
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
      const isLight = this.theme === 'light';

      const steelMat = new THREE.MeshStandardMaterial({
        color: fin.color,
        metalness: fin.metalness,
        roughness: fin.roughness,
        wireframe: this.wireframe,
      });
      const hardwareMat = new THREE.MeshStandardMaterial({
        color: 0xd0d7dc,
        metalness: 0.85,
        roughness: 0.25,
      });
      const capMat = new THREE.MeshStandardMaterial({
        color: 0x181a1c,
        metalness: 0.15,
        roughness: 0.65,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: isLight ? 0x223330 : 0xc4a464,
        transparent: true,
        opacity: 0.24,
      });

      // 1. ARCHITECTURAL ENVIRONMENT (Zidić / Balkon / Stubište)
      const baseY = this._buildEnvironment(model);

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

      // 4. LASER-CUT FOLDED PANELS FOR EVERY SEGMENT
      for (const seg of model.segments) {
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

      // Update shadow frustum
      const halfSpan = Math.max(4.5, Math.max(model.bounds.spanX, model.bounds.spanZ) * S * 0.72);
      this.keyLight.shadow.camera.left = -halfSpan;
      this.keyLight.shadow.camera.right = halfSpan;
      this.keyLight.shadow.camera.top = halfSpan;
      this.keyLight.shadow.camera.bottom = -halfSpan;
      this.keyLight.shadow.camera.updateProjectionMatrix();

      // 5. DIMENSIONS & PASSAGE GAPS
      this._buildDimensionsAndGaps(model, baseY);
      this.dimGroup.visible = this.showDimensions;

      if (this.explodeAmount > 0) this.setExplode(this.explodeAmount * 100);
      if (resetCamera) this.setCameraPreset('iso');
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
        this.camera.position.set(dist * 0.46, cy + dist * 0.34, dist * 0.86);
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
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

  global.SMF = global.SMF || {};
  global.SMF.View3D = FenceView3D;
})(window);
