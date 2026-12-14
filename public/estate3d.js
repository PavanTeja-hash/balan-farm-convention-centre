/* Illustrative 3D walk through of the estate (not a survey model): flower arch, twin open halls,
   water stage, lawns and cottage. Driven by scroll progress from script.js; morning turns to night. */
import * as THREE from "./vendor/three.module.min.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const canvas = document.getElementById("estate3d");
const fallback = document.getElementById("walkFallback");
const small = matchMedia("(max-width: 760px)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const lowPower = small || coarse || (navigator.hardwareConcurrency || 8) <= 4;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

function webgl() {
  try {
    const c = document.createElement("canvas"); const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return false; const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); return true;
  } catch (e) { return false; }
}

/* ---------- small canvas textures ---------- */
function tex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1.4 : 1.8));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const SH = renderer.shadowMap.enabled;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  const DAY = new THREE.Color("#cfe0e6"), DUSK = new THREE.Color("#e7a27a"), NIGHT = new THREE.Color("#0c1424");
  scene.background = DAY.clone();
  scene.fog = new THREE.Fog(DAY.clone(), 80, 210);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 420);

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0xf4f1e6, 0x40502c, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.castShadow = SH; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 240 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const warm = [];
  [[-19, 5, -2], [19, 5, -2], [0, 4, -5], [0, 4, 24]].forEach(([x, y, z]) => { const l = new THREE.PointLight(0xffb45c, 0, 36, 1.6); l.position.set(x, y, z); scene.add(l); warm.push(l); });

  /* ---------- textures & materials ---------- */
  const grassT = tex(512, 512, (x, w, h) => {
    x.fillStyle = "#5b8236"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const g = rnd(95, 170); x.strokeStyle = `rgba(${g * 0.5 | 0},${g | 0},${g * 0.32 | 0},.55)`; x.beginPath(); const px = rnd(0, w), py = rnd(0, h); x.moveTo(px, py); x.lineTo(px + rnd(-1.5, 1.5), py - rnd(2, 5)); x.stroke(); }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,95,35,${rnd(0.05, 0.15)})`; x.beginPath(); x.arc(rnd(0, w), rnd(0, h), rnd(20, 60), 0, 7); x.fill(); }
  }, [26, 22]);
  const paverT = tex(256, 256, (x, w, h) => {
    x.fillStyle = "#b9ab90"; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { const off = r % 2 ? 32 : 0; const l = rnd(175, 215); x.fillStyle = `rgb(${l},${l - 10},${l - 30})`; x.fillRect(c * 64 + off + 2, r * 32 + 2, 60, 28); }
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(80,70,50,${rnd(0.03, 0.12)})`; x.fillRect(rnd(0, w), rnd(0, h), 1.5, 1.5); }
  }, [1, 6]);
  const tileT = tex(256, 256, (x, w, h) => {
    x.fillStyle = "#7c3a22"; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      const l = rnd(0.85, 1.12), off = r % 2 ? 8 : 0, cx = c * 16 + off, cy = r * 16;
      const g = x.createLinearGradient(cx, cy, cx + 16, cy); g.addColorStop(0, `rgb(${110 * l | 0},${48 * l | 0},${28 * l | 0})`); g.addColorStop(0.5, `rgb(${170 * l | 0},${78 * l | 0},${44 * l | 0})`); g.addColorStop(1, `rgb(${110 * l | 0},${48 * l | 0},${28 * l | 0})`);
      x.fillStyle = g; x.fillRect(cx, cy, 15, 15); x.fillStyle = "rgba(40,15,8,.45)"; x.fillRect(cx, cy + 13, 16, 3);
    }
  }, [6, 6]);
  const woodT = tex(64, 256, (x, w, h) => {
    x.fillStyle = "#5a3a24"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(${rnd(30, 60) | 0},${rnd(18, 35) | 0},10,.5)`; x.lineWidth = rnd(0.5, 2); x.beginPath(); const px = rnd(0, w); x.moveTo(px, 0); x.bezierCurveTo(px + rnd(-4, 4), h / 3, px + rnd(-4, 4), h * 0.6, px + rnd(-3, 3), h); x.stroke(); }
  }, [1, 1]);
  const stoneT = tex(256, 256, (x, w, h) => {
    x.fillStyle = "#d6cab1"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const l = rnd(170, 230); x.fillStyle = `rgba(${l},${l - 8},${l - 25},.4)`; x.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
  }, [4, 4]);
  const leafT = tex(64, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#4f8a3a"); g.addColorStop(1, "#2c5a26");
    x.fillStyle = g; x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(62, 18, 56, 50, 32, 62); x.bezierCurveTo(8, 50, 2, 18, 32, 2); x.fill();
    x.strokeStyle = "rgba(200,230,150,.5)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(32, 6); x.lineTo(32, 60); x.stroke();
  });

  const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const stone = M({ map: stoneT, color: "#efe6d4" });
  const paver = M({ map: paverT });
  const wood = M({ map: woodT, roughness: 0.65 });
  const roofM = M({ map: tileT, roughness: 0.7 });
  const white = M({ color: "#f4efe4", roughness: 0.6 });
  const linen = M({ color: "#fbf6ea", roughness: 0.9 });
  const goldM = M({ color: "#c9a24f", metalness: 0.9, roughness: 0.35 });
  const bark = M({ color: "#4b3726", roughness: 0.95 });
  const hedgeM = M({ color: "#3d6b2c", roughness: 0.95 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 150), M({ map: grassT, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = SH; scene.add(ground);

  const pick = []; // meshes that open an information card on hover
  const add = (m, spot) => { m.castShadow = SH; m.receiveShadow = SH; scene.add(m); if (spot !== undefined) { m.userData.spot = spot; pick.push(m); } return m; };
  const box = (w, h, d, mat, x, y, z, spot) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, spot); };
  const rbox = (w, h, d, r, mat, x, y, z) => { // rounded box from an extruded rounded rect
    const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r;
    s.moveTo(-a, -d / 2); s.lineTo(a, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -b); s.lineTo(w / 2, b); s.quadraticCurveTo(w / 2, d / 2, a, d / 2); s.lineTo(-a, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, b); s.lineTo(-w / 2, -b); s.quadraticCurveTo(-w / 2, -d / 2, -a, -d / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 3, curveSegments: 6 });
    g.rotateX(-Math.PI / 2); g.translate(0, r, 0);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return add(m);
  };

  /* ---------- paths and hedges ---------- */
  const path = (w, d, x, z, rep) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paver.clone()); m.material.map = paverT.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set(rep[0], rep[1]); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.receiveShadow = SH; scene.add(m); };
  path(5, 44, 0, 18, [1.2, 11]); path(60, 4, 0, 10, [15, 1]); path(4, 26, 0, -21, [1, 6.5]);
  for (const s of [-1, 1]) { rbox(0.9, 0.9, 18, 0.3, hedgeM, s * 3.4, 0, 30 - 9 - 4); }

  /* ---------- twin open halls ---------- */
  const drapes = [];
  const chairGeo = (() => { const g = new THREE.BoxGeometry(0.46, 0.08, 0.46); g.translate(0, 0.46, 0); const b = new THREE.BoxGeometry(0.46, 0.55, 0.06); b.translate(0, 0.76, -0.2); const leg = new THREE.BoxGeometry(0.42, 0.42, 0.42); leg.translate(0, 0.21, 0); return [g, b, leg]; })();
  function hall(cx, cz) {
    const W = 20, D = 15, H = 4.6, base = 0.45;
    box(W + 1.2, base, D + 1.2, stone, cx, base / 2, cz, 1);
    box(W + 1.6, 0.12, D + 1.6, M({ color: "#bfb08f" }), cx, 0.06, cz);
    const pg = new THREE.CylinderGeometry(0.2, 0.25, H, 14);
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 3; j++) {
      if (i > 0 && i < 4 && j > 0 && j < 3) continue;
      const p = new THREE.Mesh(pg, wood); p.position.set(cx - W / 2 + (i * W) / 4, base + H / 2, cz - D / 2 + (j * D) / 3); add(p, 1);
      const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.25, 14), goldM); capital.position.set(p.position.x, base + H - 0.1, p.position.z); add(capital);
    }
    // hip roof with tiles, eaves and a ridge finial
    const rg = new THREE.ConeGeometry(1, 1, 4, 1, false); rg.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(rg, roofM); roof.scale.set((W + 3.4) / Math.SQRT2, 4.4, (D + 3.4) / Math.SQRT2); roof.position.set(cx, base + H + 2.35, cz); add(roof, 1);
    box(W + 3.4, 0.28, D + 3.4, wood, cx, base + H + 0.12, cz);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1, 12), goldM); fin.position.set(cx, base + H + 4.9, cz); add(fin);
    // ceiling drapes, lit at night
    const dm = new THREE.MeshStandardMaterial({ color: "#f3dcc0", emissive: "#ffb867", emissiveIntensity: 0, roughness: 1, side: THREE.DoubleSide });
    const drapeG = new THREE.PlaneGeometry(W - 1, D - 1, 24, 18); const dp = drapeG.attributes.position;
    for (let i = 0; i < dp.count; i++) dp.setZ(i, Math.sin(dp.getX(i) * 0.9) * 0.25 + Math.cos(dp.getY(i) * 0.7) * 0.18);
    drapeG.computeVertexNormals();
    const drape = new THREE.Mesh(drapeG, dm); drape.rotation.x = Math.PI / 2; drape.position.set(cx, base + H - 0.45, cz); scene.add(drape); drapes.push(dm);
    // round tables with linen and chairs
    const T = 12, C = T * 8;
    const tables = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.06, 0.76, 28), linen, T);
    const seats = chairGeo.map((g) => new THREE.InstancedMesh(g, white, C));
    const sash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.48, 0.12, 0.07), M({ color: "#a01d38", roughness: 0.6 }), C);
    const o = new THREE.Object3D(); let k = 0, ci = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const tx = cx - 6.6 + i * 4.4, tz = cz - 4 + j * 4;
      o.position.set(tx, base + 0.38, tz); o.rotation.set(0, 0, 0); o.updateMatrix(); tables.setMatrixAt(k++, o.matrix);
      for (let c = 0; c < 8; c++) {
        const a = (c / 8) * Math.PI * 2; o.position.set(tx + Math.cos(a) * 1.5, base, tz + Math.sin(a) * 1.5); o.rotation.set(0, -a - Math.PI / 2, 0); o.updateMatrix();
        seats.forEach((s) => s.setMatrixAt(ci, o.matrix));
        o.position.y = base + 0.78; o.translateZ(-0.24); o.updateMatrix(); sash.setMatrixAt(ci, o.matrix); ci++;
      }
    }
    [tables, sash, ...seats].forEach((m) => { m.castShadow = SH; m.receiveShadow = SH; scene.add(m); });
  }
  hall(-19, -2); hall(19, -2);

  /* ---------- water stage ---------- */
  box(12, 1, 6.5, stone, 0, 0.5, -8, 2);
  box(12.4, 0.12, 6.9, goldM, 0, 1.04, -8);
  const backT = tex(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#9e2440"); g.addColorStop(0.5, "#e19a3a"); g.addColorStop(1, "#9e2440");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? "rgba(255,214,120,.45)" : "rgba(255,255,255,.2)"; x.fillRect(i * 11.4, 0, 3, h); }
    for (let i = 0; i < 1400; i++) { x.fillStyle = ["#f6b73c", "#f08a24", "#fff3d6", "#c8203f"][i % 4]; x.beginPath(); x.arc(rnd(0, w), rnd(0, 90) + (i % 7 === 0 ? rnd(0, h) : 0), rnd(4, 8), 0, 7); x.fill(); }
  });
  const backMat = new THREE.MeshStandardMaterial({ map: backT, emissive: "#ffffff", emissiveMap: backT, emissiveIntensity: 0.05, roughness: 0.9 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(11, 5), backMat); back.position.set(0, 3.5, -11.1); add(back, 2);
  box(0.4, 5.6, 0.4, goldM, -5.7, 3.8, -11.1, 2); box(0.4, 5.6, 0.4, goldM, 5.7, 3.8, -11.1, 2); box(11.8, 0.4, 0.4, goldM, 0, 6.4, -11.1, 2);
  // couple's seats on stage
  [-1, 1].forEach((s) => { box(1.2, 0.5, 1, M({ color: "#7d1a2e", roughness: 0.5 }), s * 0.8, 1.35, -9.4); box(1.2, 1.4, 0.18, goldM, s * 0.8, 1.9, -9.9); });
  // pool with stone rim
  box(15, 0.5, 0.6, stone, 0, 0.25, -4.2, 2); box(15, 0.5, 0.6, stone, 0, 0.25, 5.2, 2);
  box(0.6, 0.5, 9.4, stone, -7.2, 0.25, 0.5, 2); box(0.6, 0.5, 9.4, stone, 7.2, 0.25, 0.5, 2);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 9, 48, 32), new THREE.MeshPhysicalMaterial({ color: "#245760", metalness: 0.15, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.36, 0.5); water.receiveShadow = SH; scene.add(water); water.userData.spot = 2; pick.push(water);
  const wpos = water.geometry.attributes.position, wbase = Float32Array.from(wpos.array);
  const diyaMat = new THREE.MeshBasicMaterial({ color: "#ffd590" });
  const diyas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 10, 6), diyaMat, 26); const od = new THREE.Object3D();
  for (let i = 0; i < 26; i++) { od.position.set(rnd(-6, 6), 0.42, rnd(-3.4, 4.4)); od.scale.set(1, 0.45, 1); od.updateMatrix(); diyas.setMatrixAt(i, od.matrix); }
  scene.add(diyas);
  const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 6), new THREE.MeshStandardMaterial({ color: "#b81d3c", roughness: 0.6, side: THREE.DoubleSide }), lowPower ? 140 : 300);
  for (let i = 0; i < petals.count; i++) { od.position.set(rnd(-6.6, 6.6), 0.4, rnd(-3.6, 4.6)); od.rotation.set(-Math.PI / 2, 0, rnd(0, 6)); od.scale.setScalar(rnd(0.7, 1.3)); od.updateMatrix(); petals.setMatrixAt(i, od.matrix); }
  scene.add(petals);
  // fountains
  const jets = [[-4.5, 0.5], [0, 0.5], [4.5, 0.5]], PER = lowPower ? 160 : 300;
  const fGeo = new THREE.BufferGeometry(), fPos = new Float32Array(jets.length * PER * 3), fSeed = [];
  for (let j = 0; j < jets.length; j++) for (let i = 0; i < PER; i++) fSeed.push({ j, t: Math.random(), a: Math.random() * Math.PI * 2, s: rnd(0.6, 1.1) });
  fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  const dot = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, null, false);
  scene.add(new THREE.Points(fGeo, new THREE.PointsMaterial({ color: "#e4f6f7", size: 0.2, map: dot, transparent: true, depthWrite: false, opacity: 0.85 })));
  jets.forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.3, 16), stone); b.position.set(x, 0.4, z); add(b); });

  /* ---------- arrival arch (marigold) ---------- */
  box(0.7, 7, 0.7, wood, -4.4, 3.5, 30, 0); box(0.7, 7, 0.7, wood, 4.4, 3.5, 30, 0);
  // marigold garlands: strands of small flower heads wrapped along the arch and down the posts
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 2600); const of = new THREE.Object3D(); const fc = new THREE.Color(); let fi = 0;
  const FC = ["#f39a1d", "#f7b52a", "#e8741a", "#f6c444"];
  for (let sIdx = 0; sIdx < 8; sIdx++) {
    const ang = (sIdx / 8) * Math.PI * 2, rr = 0.32;
    for (let i = 0; i < 170; i++) {
      const a = Math.PI * (i / 169), r = 4.4 + Math.cos(ang) * rr;
      of.position.set(Math.cos(a) * r, 7 + Math.sin(a) * (3.1 + Math.cos(ang) * rr * 0.7), 30 + Math.sin(ang) * rr);
      of.scale.set(rnd(0.9, 1.25), rnd(0.75, 1), rnd(0.9, 1.25)); of.rotation.set(rnd(0, 6), rnd(0, 6), 0); of.updateMatrix();
      flowers.setMatrixAt(fi, of.matrix); flowers.setColorAt(fi++, fc.set(sIdx === 3 ? "#f8f1e2" : sIdx === 6 ? "#c8203f" : FC[(i + sIdx) % 4]));
    }
  }
  for (let s = -1; s <= 1; s += 2) for (let sIdx = 0; sIdx < 5; sIdx++) { // hanging strands on each post
    const ox = s * 4.4 + (sIdx - 2) * 0.17;
    for (let i = 0; i < 80; i++) { of.position.set(ox, 0.35 + i * 0.085, 30.42); of.scale.setScalar(rnd(0.85, 1.15)); of.updateMatrix(); flowers.setMatrixAt(fi, of.matrix); flowers.setColorAt(fi++, fc.set(i % 9 === 0 ? "#c8203f" : FC[(i + sIdx) % 4])); }
  }
  for (let k = 0; k < 13; k++) { // tassels hanging from the arch
    const a = Math.PI * (0.1 + (k / 12) * 0.8), x = Math.cos(a) * 4.4, y = 7 + Math.sin(a) * 3.1;
    for (let i = 0; i < 12; i++) { of.position.set(x, y - 0.35 - i * 0.12, 30.05); of.scale.setScalar(0.8); of.updateMatrix(); flowers.setMatrixAt(fi, of.matrix); flowers.setColorAt(fi++, fc.set(i === 11 ? "#c8203f" : "#f7b52a")); }
  }
  flowers.count = fi; flowers.castShadow = SH; flowers.userData.spot = 0; pick.push(flowers); scene.add(flowers);
  // lamp posts along the main path
  const lampGlow = new THREE.MeshBasicMaterial({ color: "#fff0cc" }); const lampHeads = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = 26 - i * 5.2; box(0.12, 2.6, 0.12, M({ color: "#2a2420", metalness: 0.6, roughness: 0.4 }), s * 2.9, 1.3, z);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), lampGlow); head.position.set(s * 2.9, 2.75, z); scene.add(head); lampHeads.push(head);
  }

  /* ---------- cottage ---------- */
  box(18, 5, 8, white, 0, 2.5, -34, 4);
  box(18.6, 0.3, 8.6, stone, 0, 0.15, -34);
  const crg = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false); crg.rotateZ(Math.PI / 2); crg.rotateX(Math.PI / 6);
  const cRoof = new THREE.Mesh(crg, roofM); cRoof.scale.set(19.5, 3.3, 6.2); cRoof.position.set(0, 6.55, -34); add(cRoof, 4);
  const winMat = new THREE.MeshStandardMaterial({ color: "#3a2b20", emissive: "#ffc27a", emissiveIntensity: 0 });
  for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.7), winMat); w.position.set(-7.6 + i * 2.17, 2.9, -29.98); scene.add(w); box(1.5, 0.12, 0.2, wood, -7.6 + i * 2.17, 2.0, -29.9); }
  box(1.6, 2.6, 0.1, wood, 0, 1.3, -29.95);

  /* ---------- camera path (defined before trees so none sit on it) ---------- */
  const P = (a) => new THREE.Vector3(...a);
  const camCurve = new THREE.CatmullRomCurve3([[0, 40, 86], [0, 7, 48], [-4, 6.5, 22], [-26, 7, 20], [0, 4.6, 14.5], [34, 15, 26], [4, 22, 8], [-22, 16, -16], [0, 52, 46]].map(P), false, "centripetal");
  const tgtCurve = new THREE.CatmullRomCurve3([[0, 0, 6], [0, 5, 28], [-18, 3, -2], [-16, 3, -2], [0, 2.6, -8], [0, 2, -3], [0, 3, -20], [0, 3.5, -32], [0, 0, -6]].map(P), false, "centripetal");
  const camSamples = camCurve.getPoints(260);

  /* ---------- trees: trunk, branches and real leaves ---------- */
  const spots = [];
  const ring = (n, rx, rz, cz, j) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; spots.push([Math.cos(a) * rx + rnd(-j, j), cz + Math.sin(a) * rz + rnd(-j, j)]); } };
  ring(lowPower ? 26 : 38, 54, 46, -2, 8);
  [[-31, -24], [32, -22], [-15, -27], [16, -27], [-41, 4], [42, 2], [-34, 34], [35, 33]].forEach((p) => spots.push(p));
  const clear = (x, z, reach) => camSamples.every((c) => Math.hypot(c.x - x, c.z - z) > reach + 4 || c.y > 16) && !(Math.abs(x) < 15 && z > 18) && Math.hypot(x, z - 30) > 12;
  const trees = spots.filter(([x, z]) => clear(x, z, 7));

  const branchSegs = [], leafPts = [];
  const up = new THREE.Vector3(0, 1, 0);
  function grow(start, dir, len, rad, depth) {
    const end = start.clone().addScaledVector(dir, len);
    branchSegs.push([start, end, rad]);
    if (depth === 0) { for (let k = 0; k < (lowPower ? 26 : 46); k++) leafPts.push(end.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 0.8), rnd(-1, 1)).multiplyScalar(1.5))); return; }
    const n = depth === 3 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.4, 0.4);
      const d = dir.clone().multiplyScalar(0.55).add(new THREE.Vector3(Math.cos(a), rnd(0.15, 0.55), Math.sin(a)).multiplyScalar(0.75)).normalize();
      grow(end, d, len * rnd(0.55, 0.72), rad * 0.6, depth - 1);
    }
  }
  trees.forEach(([x, z]) => { const h = rnd(3.2, 4.8); grow(new THREE.Vector3(x, 0, z), up.clone().add(new THREE.Vector3(rnd(-0.08, 0.08), 0, rnd(-0.08, 0.08))).normalize(), h, rnd(0.38, 0.55), 3); });
  const segM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1, 1, 7, 1, true), bark, branchSegs.length);
  const ob = new THREE.Object3D(), q = new THREE.Quaternion(), dv = new THREE.Vector3();
  branchSegs.forEach(([a, b, r], i) => { dv.subVectors(b, a); const L = dv.length(); q.setFromUnitVectors(up, dv.normalize()); ob.position.copy(a).add(b).multiplyScalar(0.5); ob.quaternion.copy(q); ob.scale.set(r, L, r); ob.updateMatrix(); segM.setMatrixAt(i, ob.matrix); });
  segM.castShadow = SH; scene.add(segM);
  const leafGeo = new THREE.PlaneGeometry(0.55, 0.55);
  const leafMat = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafPts.length); const lc = new THREE.Color();
  leafPts.forEach((p, i) => { ob.position.copy(p); ob.rotation.set(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)); ob.scale.setScalar(rnd(0.75, 1.3)); ob.updateMatrix(); leaves.setMatrixAt(i, ob.matrix); leaves.setColorAt(i, lc.setHSL(rnd(0.22, 0.31), rnd(0.35, 0.6), rnd(0.32, 0.52))); });
  leaves.castShadow = SH; leaves.receiveShadow = SH;
  leaves.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafT, alphaTest: 0.5 });
  scene.add(leaves);

  /* ---------- string lights ---------- */
  const strands = [];
  const sag = (a, b, n, s) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * s, a.z + (b.z - a.z) * t)); } return pts; };
  const V = (p) => new THREE.Vector3(...p);
  for (let k = 0; k < 4; k++) strands.push(sag(V([-8.6, 5.4, -8 + k * 4.4]), V([8.6, 5.4, -8 + k * 4.4]), 28, 1.2));
  strands.push(sag(V([-3, 4.6, 8]), V([-3.6, 6.4, 29.5]), 34, 1.4), sag(V([3, 4.6, 8]), V([3.6, 6.4, 29.5]), 34, 1.4));
  const A = [[-30.7, 5.3, -9.7], [-30.7, 5.3, 5.7], [-7.3, 5.3, 5.7], [-7.3, 5.3, -9.7]];
  [A, A.map(([x, y, z]) => [-x, y, z])].forEach((Q) => { for (let i = 0; i < 4; i++) strands.push(sag(V(Q[i]), V(Q[(i + 1) % 4]), 24, 0.6)); });
  strands.push(sag(V([-9, 6, -29.8]), V([9, 6, -29.8]), 30, 0.8));
  for (let k = 0; k < 3; k++) strands.push(sag(V([-28, 5, 14 + k * 6]), V([28, 5, 14 + k * 6]), 50, 1.6));
  // fairy lights wrapped through tree canopies
  const canopy = []; for (let i = 0; i < leafPts.length; i += lowPower ? 9 : 5) canopy.push(leafPts[i].clone().add(new THREE.Vector3(0, 0.2, 0)));
  const bulbs = []; strands.forEach((s) => s.forEach((p) => bulbs.push(p)));
  const bulbMat = new THREE.PointsMaterial({ color: "#ffd18a", size: 0.5, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.25 });
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(bulbs), bulbMat));
  const fairyMat = new THREE.PointsMaterial({ color: "#ffe3a8", size: 0.35, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(canopy), fairyMat));
  const wireMat = new THREE.LineBasicMaterial({ color: "#2a241c", transparent: true, opacity: 0.45 });
  strands.forEach((s) => scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(s), wireMat)));

  /* ---------- hover markers anchored in the scene ---------- */
  const anchors = [P([0, 11, 30]), P([-19, 8.2, -2]), P([0, 7.4, -11]), P([10, 6.2, 12]), P([0, 9.6, -34])];
  const spotEls = [...document.querySelectorAll(".spot")];
  const tmpV = new THREE.Vector3();

  /* ---------- state ---------- */
  let target = window.__walkP || 0, cur = target, running = false, raf = 0, last = 0, w = 0, h = 0;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const tmpC = new THREE.Color();
  function resize() {
    const r = canvas.getBoundingClientRect(); if (r.width === w && r.height === h) return;
    w = r.width; h = r.height; renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 0.8 ? 58 : 42; camera.updateProjectionMatrix();
  }

  // hover on objects opens their card
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let hoverSpot = -1, mouseIn = false, pending = false;
  if (finePointer) {
    canvas.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); mouseIn = true; pending = true; });
    canvas.addEventListener("pointerleave", () => { mouseIn = false; if (hoverSpot >= 0 && window.__walkInfo) window.__walkInfo.close(400); hoverSpot = -1; canvas.style.cursor = ""; });
  }
  canvas.addEventListener("click", () => { if (hoverSpot >= 0 && window.__walkInfo) window.__walkInfo.open(hoverSpot); });

  function frame(time) {
    const t = time / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    cur += (target - cur) * Math.min(1, dt * 4);
    const p = cur;
    camera.position.copy(camCurve.getPoint(p)); camera.lookAt(tgtCurve.getPoint(p));

    const dusk = smooth(0.5, 0.7, p), night = smooth(0.66, 0.88, p), glow = smooth(0.55, 0.85, p);
    tmpC.copy(DAY).lerp(DUSK, dusk).lerp(NIGHT, night); scene.background.copy(tmpC); scene.fog.color.copy(tmpC);
    const sa = 0.95 - p * 0.9;
    sun.position.set(Math.cos(sa) * 70, 12 + Math.sin(sa) * 70 * (1 - night), 40);
    sun.color.setRGB(1, 0.95 - dusk * 0.3, 0.86 - dusk * 0.46);
    sun.intensity = 2.6 * (1 - night * 0.93) * (1 - dusk * 0.3);
    hemi.intensity = 0.9 - night * 0.72; hemi.color.set(night > 0.5 ? "#8aa0c8" : "#f4f1e6");
    scene.environmentIntensity = 0.45 * (1 - night * 0.92);
    renderer.toneMappingExposure = 1.0 + night * 0.12;
    warm.forEach((l, i) => (l.intensity = glow * (i < 2 ? 120 : 75)));
    drapes.forEach((m) => (m.emissiveIntensity = glow * 0.95));
    winMat.emissiveIntensity = glow * 1.6; backMat.emissiveIntensity = 0.05 + glow * 0.55;
    bulbMat.opacity = 0.12 + glow * 0.88; bulbMat.size = 0.38 + glow * 0.9;
    fairyMat.opacity = glow * 0.95;
    lampGlow.color.setRGB(1, 0.94, 0.8).multiplyScalar(0.55 + glow * 1.6);
    diyaMat.color.setRGB(1, 0.84, 0.56).multiplyScalar(0.6 + glow * 1.4);

    let k = 0;
    for (const s of fSeed) {
      s.t += dt * s.s * 0.9; if (s.t > 1) { s.t -= 1; s.a = Math.random() * Math.PI * 2; }
      const [jx, jz] = jets[s.j], u = s.t, r = u * 0.9;
      fPos[k++] = jx + Math.cos(s.a) * r; fPos[k++] = 0.5 + 3.6 * u * (1 - u) * 2.2; fPos[k++] = jz + Math.sin(s.a) * r;
    }
    fGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < wpos.count; i++) { const x = wbase[i * 3], y = wbase[i * 3 + 1]; wpos.array[i * 3 + 2] = Math.sin(x * 1.3 + t * 1.6) * 0.025 + Math.cos(y * 1.7 + t * 1.2) * 0.025; }
    wpos.needsUpdate = true; water.geometry.computeVertexNormals();

    // markers follow their objects on screen
    spotEls.forEach((el, i) => {
      tmpV.copy(anchors[i]).project(camera);
      const vis = tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1;
      // position with the translate property (the button's own transform handles its show/hide scale)
      el.style.translate = ((tmpV.x * 0.5 + 0.5) * w).toFixed(1) + "px " + ((-tmpV.y * 0.5 + 0.5) * h).toFixed(1) + "px";
      const want = vis ? "" : "none"; if (el.style.display !== want) el.style.display = want;
    });

    if (pending && mouseIn) {
      pending = false; ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(pick, false)[0];
      const s = hit ? hit.object.userData.spot : -1;
      if (s !== hoverSpot) {
        hoverSpot = s; canvas.style.cursor = s >= 0 ? "pointer" : "";
        if (window.__walkInfo) { if (s >= 0) window.__walkInfo.open(s); else window.__walkInfo.close(500); }
      }
    }

    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  resize();
  addEventListener("resize", () => { resize(); if (!running) frame(performance.now()); });
  new IntersectionObserver((es) => (es.some((e) => e.isIntersecting) ? start() : stop()), { rootMargin: "120px 0px" }).observe(canvas);
  window.__estate = { progress(p) { target = p; }, active(on) { if (on) start(); } };
  frame(performance.now());
}

// Build the estate only after the opening has finished, so the gateway animation gets the whole frame budget.
function boot() {
  if (!canvas || !webgl()) { if (fallback) fallback.hidden = false; return; }
  const go = () => { try { init(); } catch (e) { console.warn(e); if (fallback) fallback.hidden = false; } };
  const idle = () => ("requestIdleCallback" in window) ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 200);
  // Build the estate only when the walk section is close to the screen, so the first sections keep the frame budget.
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); idle(); } }, { rootMargin: "150% 0px" });
    io.observe(canvas);
  } else idle();
}
if (document.body.classList.contains("is-loading")) {
  let booted = false; const once = () => { if (!booted) { booted = true; setTimeout(boot, 250); } };
  window.addEventListener("intro:done", once); window.addEventListener("intro:skip", once); setTimeout(once, 7500);
} else boot();
