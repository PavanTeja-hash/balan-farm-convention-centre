/* Opening: a carved royal gateway opens onto warm light and falling petals, then the page appears. */
import * as THREE from "./vendor/three.module.min.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const done = () => window.dispatchEvent(new Event("intro:done"));
const canvas = document.getElementById("introCv");
const txt = document.querySelector(".intro__txt");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = false; // plays on every page load

// Probe WebGL support without leaving a live context behind.
function ok() {
  try {
    const c = document.createElement("canvas"); const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return false; const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); return true;
  } catch (e) { return false; }
}

if (!canvas || reduce || !ok()) { setTimeout(done, reduce ? 300 : 900); }
else if (seen) { if (txt) txt.style.cssText = "opacity:1;transform:none;transition:opacity .4s"; setTimeout(done, 700); }
else { try { run(); } catch (e) { console.warn(e); done(); } }

function run() {
  const small = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 100);
  const CY = 4.55; // vertical centre of the gateway (ground to finials)
  let startDist = 16;
  function fitCamera() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    const vHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dH = (9.4 / 2) / vHalf * 1.22;                 // whole height plus breathing room
    const dW = (7.2 / 2) / (vHalf * camera.aspect) * 1.18; // whole width on narrow screens
    startDist = Math.max(dH, dW);
  }
  fitCamera();
  camera.position.set(0, CY, startDist);

  const gold = new THREE.MeshStandardMaterial({ color: "#d4ac5a", metalness: 1, roughness: 0.28 });
  const goldDim = new THREE.MeshStandardMaterial({ color: "#a98033", metalness: 1, roughness: 0.4 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: "#5c1222", roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2 });
  const stone = new THREE.MeshStandardMaterial({ color: "#3a0b16", roughness: 0.8 });
  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x1a0306, 0.8));
  const key = new THREE.DirectionalLight(0xffd9a0, 1.6); key.position.set(-4, 6, 8); scene.add(key);

  /* gateway frame */
  const W = 4.6, H = 6.2; // opening width/height (door pair)
  const gate = new THREE.Group(); scene.add(gate);
  const pillarG = new THREE.BoxGeometry(1.1, H + 0.6, 1.1);
  [-1, 1].forEach((s) => {
    const p = new THREE.Mesh(pillarG, stone); p.position.set(s * (W / 2 + 0.55), (H + 0.6) / 2 - 0.3, 0); gate.add(p);
    for (let k = 0; k < 3; k++) { const band = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 1.22), gold); band.position.set(s * (W / 2 + 0.55), 0.3 + k * 2.6, 0); gate.add(band); }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gold); cap.position.set(s * (W / 2 + 0.55), H + 0.3, 0); gate.add(cap);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 16), gold); fin.position.set(s * (W / 2 + 0.55), H + 1.0, 0); gate.add(fin);
  });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(W / 2 + 0.55, 0.32, 24, 80, Math.PI), gold); arch.position.set(0, H - W / 2 + 0.3, 0); gate.add(arch);
  const arch2 = new THREE.Mesh(new THREE.TorusGeometry(W / 2 + 0.95, 0.12, 16, 80, Math.PI), goldDim); arch2.position.copy(arch.position); gate.add(arch2);
  // jewel at the crown
  // no transmission here: it forces an extra render pass every frame on phones
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshPhysicalMaterial({ color: "#c2183a", roughness: 0.05, metalness: 0.1, clearcoat: 1 }));
  jewel.position.set(0, H - W / 2 + 0.3 + W / 2 + 0.55, 0.3); gate.add(jewel);

  /* light behind the doors */
  const glowT = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); const g = x.createRadialGradient(128, 150, 10, 128, 150, 190); g.addColorStop(0, "#fff8e6"); g.addColorStop(0.45, "#f8e2b4"); g.addColorStop(1, "#e2b766"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glowMat = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0.0 });
  const gs = new THREE.Shape(); gs.moveTo(-W / 2 - 0.1, 0); gs.lineTo(W / 2 + 0.1, 0); gs.lineTo(W / 2 + 0.1, H - W / 2); gs.absarc(0, H - W / 2, W / 2 + 0.1, 0, Math.PI, false); gs.lineTo(-W / 2 - 0.1, 0);
  const glow = new THREE.Mesh(new THREE.ShapeGeometry(gs, 48), glowMat); glow.position.set(0, 0, -0.6); scene.add(glow);
  const back = new THREE.PointLight(0xffc77a, 0, 30, 1.4); back.position.set(0, 3, -2); scene.add(back);
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(0.05, H - 0.2), new THREE.MeshBasicMaterial({ color: "#ffe2a8", transparent: true, opacity: 0.9 })); seam.position.set(0, H / 2, 0.24); scene.add(seam);

  /* doors with an arched top, inset gold panels and studs */
  const doors = [];
  [-1, 1].forEach((side) => {
    const hinge = new THREE.Group(); hinge.position.set(side * (W / 2), 0, 0); scene.add(hinge);
    // door built from the hinge outward: mirror so the open edge meets at x=0
    const shape = new THREE.Shape();
    const w = W / 2, r = W / 2, cx = -side * w;
    shape.moveTo(0, 0); shape.lineTo(cx, 0); shape.lineTo(cx, H);
    shape.absarc(cx, H - r, r, Math.PI / 2, side < 0 ? Math.PI : 0, side > 0);
    shape.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 40 });
    geo.translate(0, 0, -0.18);
    const door = new THREE.Mesh(geo, lacquer); hinge.add(door);
    // gold inset frames
    const fx = -side * w / 2;
    [[1.6, 2.0, 1.25], [1.6, 2.0, 3.55]].forEach(([fw, fh, fy]) => {
      const fr = new THREE.Group();
      const t = 0.07;
      [[fw, t, 0, fh / 2], [fw, t, 0, -fh / 2], [t, fh, fw / 2, 0], [t, fh, -fw / 2, 0]].forEach(([a, b, x, y]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, 0.06), gold); m.position.set(x, y, 0); fr.add(m); });
      const medal = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 12, 40), gold); fr.add(medal);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12), gold); boss.position.z = 0.04; fr.add(boss);
      fr.position.set(fx, fy, 0.24); hinge.add(fr);
    });
    // studs
    const stud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 8), gold, 40); const o = new THREE.Object3D(); let k = 0;
    for (let iy = 0; iy < 10; iy++) for (const ix of [0.18, w - 0.18]) { o.position.set(-side * ix, 0.35 + iy * 0.48, 0.24); o.updateMatrix(); stud.setMatrixAt(k++, o.matrix); }
    stud.count = k; hinge.add(stud);
    // ring handle
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 12, 32), gold); ring.position.set(-side * 0.22, 2.6, 0.3); hinge.add(ring);
    doors.push({ hinge, side });
  });

  /* petals and gold dust */
  const N = small ? 110 : 200;
  const petalGeo = new THREE.PlaneGeometry(0.16, 0.22); petalGeo.translate(0, 0.08, 0);
  const petalMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, N); const pd = []; const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    pd.push({ x: (Math.random() - 0.5) * 14, y: 12 + Math.random() * 12, z: (Math.random() - 0.5) * 8 + 2, vy: 0.8 + Math.random() * 1.2, r: Math.random() * 6, s: 0.6 + Math.random() * 0.8 });
    petals.setColorAt(i, c.set(["#f39a1d", "#f7c235", "#c8203f", "#e8741a", "#fff1d6"][i % 5]));
  }
  scene.add(petals);
  const dummy = new THREE.Object3D();

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const T_OPEN = [0.55, 2.1], T_END = 3.3;
  let t0 = 0, warm = 0, stopped = false, sent = false;
  renderer.compile(scene, camera);
  pmrem.dispose();
  let disposed = false;
  // Free the GPU: geometries, materials, textures, the renderer and its WebGL context.
  function dispose() {
    if (disposed) return; disposed = true;
    removeEventListener("resize", onResize);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); });
    });
    glowT.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
  window.addEventListener("intro:skip", () => { stopped = true; dispose(); });
  if (txt) txt.style.transition = "opacity 1s ease, transform 1.2s cubic-bezier(.2,.7,.1,1)";

  function frame(now) {
    if (stopped || disposed) return;
    if (warm < 3) { warm++; petals.visible = false; renderer.render(scene, camera); requestAnimationFrame(frame); return; }
    petals.visible = true;
    if (!t0) t0 = now;
    const fixedT = +new URLSearchParams(location.search).get("introT");
    const t = fixedT || (now - t0) / 1000;
    const o = ease(Math.min(1, Math.max(0, (t - T_OPEN[0]) / (T_OPEN[1] - T_OPEN[0]))));
    doors.forEach(({ hinge, side }) => (hinge.rotation.y = side * o * 1.75));
    seam.material.opacity = 0.9 * (1 - o);
    glowMat.opacity = Math.min(1, o * 1.4);
    back.intensity = o * 260;
    renderer.toneMappingExposure = 1.1 + o * 0.5;
    // camera moves through the gate
    const push = ease(Math.min(1, Math.max(0, (t - 0.3) / (T_END - 0.3))));
    camera.position.set(Math.sin(t * 0.6) * 0.12, CY - push * 1.2, startDist - push * (startDist - 1.2));
    camera.lookAt(0, CY - push * 1.2, -4);
    jewel.rotation.y = t * 1.4;
    // petals fall once the doors part
    for (let i = 0; i < N; i++) {
      const p = pd[i]; const fall = Math.max(0, t - 0.6) * p.vy;
      let y = p.y - fall * 1.6; if (y < -1) y += 14;
      dummy.position.set(p.x + Math.sin(t * 1.3 + p.r) * 0.4, y, p.z);
      dummy.rotation.set(t * p.s + p.r, t * 0.7 * p.s, p.r); dummy.scale.setScalar(p.s);
      dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
    if (txt) { if (t > 1.8 && t < 3.0) { txt.style.opacity = 1; txt.style.transform = "none"; } else if (t >= 3.0) { txt.style.opacity = 0; } }
    renderer.render(scene, camera);
    if (fixedT) return;
    if (t > T_END && !sent) { sent = true; done(); }
    if (t < T_END + 1.2) requestAnimationFrame(frame);
    else dispose();
  }
  const onResize = () => { if (!disposed) { renderer.setSize(innerWidth, innerHeight, false); fitCamera(); } };
  addEventListener("resize", onResize);
  requestAnimationFrame(frame);
}
