// Interactive 3D cursor for the hero: the arrow from the Clickly logo (docs/images/logo.svg),
// extruded with rounded corners, white with a dark rim. It floats, leans toward the pointer,
// and a click anywhere in the hero makes it tap. Loaded on demand by main.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loaderStartedAt } from './loader.js';

const MIN_LOADER_MS = 2200; // keep the loader up at least this long so it never just flashes

export function initCursor3d(reduce) {
  const canvas = document.getElementById('hero3d');
  const stage = document.getElementById('stage');
  // Throws without WebGL; main.js then removes the stage.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45; // keep the white cursor reading white, not gray
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0, 2.8);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-1.5, 2.5, 3);
  const rim = new THREE.DirectionalLight(0x9fc4ff, 1.2);
  rim.position.set(2, -1, -2);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.35));

  // ---------- cursor geometry ----------
  // Arrow outline from docs/images/logo.svg (100x100 box), corners rounded.
  const S = 0.0125;
  const pts = [[30, 18], [30, 80], [45, 65], [56, 86], [66, 81], [55, 61], [76, 61]]
    .map(([x, y]) => new THREE.Vector2((x - 50) * S, -(y - 52) * S));

  function roundedShape(p, r) {
    const shape = new THREE.Shape();
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const prev = p[(i - 1 + n) % n], cur = p[i], next = p[(i + 1) % n];
      const a = prev.clone().sub(cur), b = next.clone().sub(cur);
      const rr = Math.min(r, a.length() / 2.2, b.length() / 2.2);
      const p1 = cur.clone().add(a.normalize().multiplyScalar(rr));
      const p2 = cur.clone().add(b.normalize().multiplyScalar(rr));
      if (i === 0) shape.moveTo(p1.x, p1.y); else shape.lineTo(p1.x, p1.y);
      shape.quadraticCurveTo(cur.x, cur.y, p2.x, p2.y);
    }
    shape.closePath();
    return shape;
  }

  // Push a polygon's corners outward by d (miter along each corner's bisector).
  function offsetPolygon(p, d) {
    const n = p.length;
    let area = 0;
    for (let i = 0; i < n; i++) area += p[i].x * p[(i + 1) % n].y - p[(i + 1) % n].x * p[i].y;
    const sgn = area > 0 ? 1 : -1; // outward normal side depends on winding
    return p.map((cur, i) => {
      const prev = p[(i - 1 + n) % n], next = p[(i + 1) % n];
      const e1 = cur.clone().sub(prev).normalize(), e2 = next.clone().sub(cur).normalize();
      const n1 = new THREE.Vector2(e1.y, -e1.x).multiplyScalar(sgn);
      const n2 = new THREE.Vector2(e2.y, -e2.x).multiplyScalar(sgn);
      const bis = n1.clone().add(n2).normalize();
      const k = d / Math.max(0.35, bis.dot(n1));
      return cur.clone().add(bis.multiplyScalar(k));
    });
  }

  const geo = new THREE.ExtrudeGeometry(roundedShape(pts, 0.045), {
    depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 10, curveSegments: 16,
  });
  geo.computeBoundingBox();
  const center = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-center.x, -center.y, -center.z);
  const tip = new THREE.Vector3(pts[0].x - center.x + 0.03, pts[0].y - center.y - 0.04, 0);

  // Dark rim, like a classic cursor outline: a slightly larger, thinner copy of
  // the arrow set just behind the white face so it shows as a border around it.
  const RIM = 0.035;
  const rimGeo = new THREE.ExtrudeGeometry(roundedShape(offsetPolygon(pts, RIM), 0.045 + RIM), {
    depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 8, curveSegments: 16,
  });
  rimGeo.translate(-center.x, -center.y, -center.z - 0.03);

  // Glossy white; the sides are a touch cooler so the shape reads on the light page.
  // `blue` is the glow that lights up on clicks (emissive on both materials).
  const blue = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1,
    emissive: 0x4a8cf0, emissiveIntensity: 0,
  });
  const sides = blue.clone();
  sides.color.set(0xdfe5ee);
  const cursor = new THREE.Mesh(geo, [blue, sides]); // ExtrudeGeometry groups: 0 faces, 1 sides

  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0x2b2e36, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  cursor.add(new THREE.Mesh(rimGeo, rimMat));

  const tilt = new THREE.Group();   // pose + pointer lean
  const tap = new THREE.Group();    // tap motion toward the tip
  tap.add(cursor);
  tilt.add(tap);
  scene.add(tilt);

  // soft drop shadow behind the cursor, offset down-right like a UI shadow
  {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(31,40,64,.32)');
    grd.addColorStop(0.55, 'rgba(31,40,64,.1)');
    grd.addColorStop(1, 'rgba(31,40,64,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.95), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    shadow.position.set(0.08, -0.1, -0.35);
    tap.add(shadow);
  }

  // a click ring appears at the tip when the visitor clicks
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4a8cf0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const rings = [];
  function ring() {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.075, 64), ringMat.clone());
    m.position.copy(tip).add(new THREE.Vector3(0, 0, -0.08));
    tilt.add(m);
    rings.push({ m, t: 0 });
  }

  // ---------- interaction ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointer = { x: 0, y: 0 };
  let hovered = false;
  let tapT = 0;

  const hit = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(cursor).length > 0;
  };

  // "+1" floating up from wherever the visitor clicked
  function pop(e) {
    const el = document.createElement('div');
    el.className = 'pop';
    el.textContent = '+1';
    el.style.left = `${e.clientX}px`;
    el.style.top = `${e.clientY - 18}px`;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  function click(withRing) {
    tapT = 1;
    if (withRing && !reduce) ring();
  }

  addEventListener('pointermove', e => {
    pointer.x = e.clientX / innerWidth - 0.5;
    pointer.y = e.clientY / innerHeight - 0.5;
    if (e.target === canvas) hovered = hit(e);
  }, { passive: true });

  // A click anywhere in the hero makes the cursor click (links and buttons still work).
  addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== 2) return;
    if (!e.target.closest('.hero')) return; // only the hero; the sections below have their own controls
    click(true);
    pop(e);
  });

  // ---------- loop ----------
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, pr = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  const tipDir = tip.clone().normalize();
  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    resize();

    // pose: 3/4 view, leaning a little toward the pointer
    const lean = reduce ? 0 : 1;
    tilt.rotation.y += ((0.75 + pointer.x * 0.6 * lean) - tilt.rotation.y) * 0.08;
    tilt.rotation.x += ((-0.3 + pointer.y * 0.4 * lean) - tilt.rotation.x) * 0.08;
    tilt.rotation.z = 0.12;
    tilt.position.y = reduce ? 0 : Math.sin(t * 1.3) * 0.03 + (hovered ? 0.02 : 0);

    // tap: a quick push toward the tip and into the screen, then spring back
    tapT *= 0.78;
    tap.position.copy(tipDir).multiplyScalar(tapT * 0.06);
    tap.position.z = -tapT * 0.14;
    const sq = 1 - tapT * 0.05;
    tap.scale.set(sq, sq, sq);
    blue.emissiveIntensity += ((tapT * 0.25) - blue.emissiveIntensity) * 0.2;
    sides.emissiveIntensity = blue.emissiveIntensity;

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt / 0.7;
      const s = 1 + r.t * 5;
      r.m.scale.set(s, s, s);
      r.m.material.opacity = 0.7 * (1 - r.t);
      if (r.t >= 1) { tilt.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); }
    }

    renderer.render(scene, camera);
    // fade the 3D cursor in once the first frame is drawn, but keep the loader
    // up for at least MIN_LOADER_MS so it never just flashes
    if (!stage.classList.contains('ready') && performance.now() - loaderStartedAt >= MIN_LOADER_MS) stage.classList.add('ready');
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
