// AMARANTHINE v2 — botanical fantasy flower built entirely from Three.js geometry.
// Keeps the original createFlower/createPetal API so the existing scene remains compatible.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };

export function glowTexture(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(.22, 'rgba(255,255,255,.62)');
  r.addColorStop(.58, 'rgba(255,255,255,.14)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Sculpted petal surface: tapered base, softly rounded tip, cupped cross-section,
// raised midrib and fine natural striations. The surface is real subdivided geometry.
export function createPetal(THREE, L, W, U = 16, V = 24) {
  const geo = new THREE.PlaneGeometry(1, 1, U, V);
  const pos = geo.attributes.position;
  const count = pos.count;
  const cols = new Float32Array(count * 3);
  const uv = new Array(count);
  const deep = new THREE.Color(0x6500ff);
  const mid = new THREE.Color(0xb000ff);
  const light = new THREE.Color(0xf080ff);
  const rim = new THREE.Color(0xffffff);
  const c = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const u = (i % (U + 1)) / U * 2 - 1;
    const v = 1 - Math.floor(i / (U + 1)) / V;
    uv[i] = [u, v];
    const edge = Math.pow(Math.abs(u), 5);
    const vein = Math.exp(-Math.pow((Math.abs(u) - .23) / .018, 2)) * .12;
    const baseShade = smooth(0, .34, v);
    c.copy(deep).lerp(mid, smooth(0, .42, v));
    c.lerp(light, smooth(.42, .92, v) * .66 + .08 * (1 - edge));
    c.lerp(rim, smooth(.82, 1, v) * .22 + edge * .28);
    c.multiplyScalar(1 + vein + Math.sin(v * 38 + u * 2) * .012 * baseShade);
    c.toArray(cols, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  function shape(open, phase = 0) {
    const bloom = clamp(open);
    for (let i = 0; i < count; i++) {
      const [u, v] = uv[i];
      // A broad shoulder and a softly pointed, natural petal tip.
      const widthProfile = Math.pow(Math.sin(Math.PI * Math.pow(v, .86)), .72);
      const baseTaper = .72 + .28 * smooth(0, .22, v);
      const w = W * widthProfile * baseTaper;
      const curl = .28 + .48 * (1 - bloom);
      const y = L * v;
      const droop = (1 - bloom) * .22 * v * v;
      const longitudinal = curl * v * v + .10 * Math.sin(v * Math.PI) * bloom;
      const cup = (u * u) * w * .34 * (.45 + bloom * .55);
      const ridge = Math.exp(-Math.pow(u / .16, 2)) * .035 * Math.sin(v * Math.PI);
      const ripple = Math.sin(v * 17 + phase) * Math.pow(Math.abs(u), 3) * .012 * bloom;
      const z = longitudinal + cup + ridge + ripple - droop;
      const x = u * w * (1 + .035 * Math.sin(v * 13 + phase));
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  shape(0);
  return { geo, shape };
}

export function createFlower(THREE) {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(head);

  // Gracefully curved, tapered stem.
  const pts = [[0, 0, 0], [.16, .82, .10], [-.13, 1.72, -.08], [.12, 2.55, .04], [0, 3.12, 0]].map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts);
  head.position.copy(pts[4]);
  const SEG = 100, RAD = 10;
  const sg = new THREE.TubeGeometry(curve, SEG, .052, RAD, false);
  const sp = sg.attributes.position;
  for (let i = 0; i <= SEG; i++) {
    const p = curve.getPointAt(i / SEG), taper = 1 - .48 * i / SEG;
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j;
      sp.setXYZ(k, p.x + (sp.getX(k) - p.x) * taper, p.y + (sp.getY(k) - p.y) * taper, p.z + (sp.getZ(k) - p.z) * taper);
    }
  }
  sg.computeVertexNormals();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x397c48, roughness: .72, metalness: .02 });
  root.add(new THREE.Mesh(sg, stemMat));

  // Leaves with a raised central rib and gently curled silhouette.
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x438b51, side: THREE.DoubleSide, roughness: .68, metalness: .015 });
  const leaves = [[.19, .65, .98, 4.15], [.43, 3.65, .82, 5.05], [.66, 2.25, .68, 5.8]].map(([at, yaw, len, phase]) => {
    const U = 10, V = 18, g = new THREE.PlaneGeometry(1, 1, U, V), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), v = p.getY(i) + .5;
      const width = Math.sin(Math.PI * Math.pow(v, .82)) * .23 * len;
      const xx = x * 2 * width * (1 + .08 * Math.sin(v * 15 + phase));
      const zz = .13 * Math.sin(v * Math.PI) + .10 * x * x * Math.sin(v * Math.PI) + .018 * Math.sin(v * 20 + phase) * Math.abs(x);
      p.setXYZ(i, xx, v * len, zz);
    }
    g.computeVertexNormals();
    const pivot = new THREE.Group(), tilt = new THREE.Group();
    const mesh = new THREE.Mesh(g, leafMat); mesh.castShadow = true; mesh.receiveShadow = true;
    tilt.add(mesh); pivot.add(tilt); pivot.position.copy(curve.getPointAt(at)); pivot.rotation.y = yaw; root.add(pivot);
    return { pivot, tilt, phase };
  });

  // Layered peony-like bloom: outer petals are larger and more open; inner petals are shorter and upright.
  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,

    // Smooth liquid-glass surface
    roughness: 0.075,
    metalness: 0.025,

    // Deep glossy reflections
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,

    // Liquid iridescent violet highlights
    sheen: 1.0,
    sheenColor: new THREE.Color(0xe5baff),
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [180, 700],

    // Translucent glass body
    transmission: 0.25,
    thickness: 0.65,
    ior: 1.46,
    attenuationColor: new THREE.Color(0x8b35ff),
    attenuationDistance: 2.0,

    // Neon purple inner glow
    emissive: 0xa000ff,
    emissiveIntensity: 0.90
  });
  const rings = [
    { n: 9, tilt: 1.38, L: 1.38, W: .53, d: 0, spread: 1.00 },
    { n: 10, tilt: 1.16, L: 1.25, W: .49, d: .65, spread: .91 },
    { n: 11, tilt: .91, L: 1.08, W: .43, d: 1.3, spread: .78 },
    { n: 9, tilt: .68, L: .91, W: .37, d: 2.0, spread: .63 },
    { n: 7, tilt: .43, L: .72, W: .31, d: 2.65, spread: .48 }
  ];
  const petals = [];
  rings.forEach((r, ri) => {
    for (let i = 0; i < r.n; i++) {
      const pt = createPetal(THREE, r.L * (.94 + Math.random() * .12), r.W * (.92 + Math.random() * .16));
      const yaw = new THREE.Group(), tilt = new THREE.Group();
      const mesh = new THREE.Mesh(pt.geo, petalMat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      tilt.add(mesh); yaw.add(tilt);
      yaw.rotation.y = (i / r.n) * Math.PI * 2 + ri * .31 + (Math.random() - .5) * .10;
      yaw.rotation.z = (Math.random() - .5) * .10;
      head.add(yaw);
      petals.push({ pt, tl: tilt, tilt: r.tilt + (Math.random() - .5) * .12, d: r.d + Math.random() * .28, ph: Math.random() * 6, last: -1, spread: r.spread });
    }
  });

  // A detailed golden pollen heart with fine filaments.
  const core = new THREE.Mesh(new THREE.SphereGeometry(.145, 28, 20), new THREE.MeshPhysicalMaterial({
    color: 0xffff36,
    roughness: .20,
    metalness: .12,
    clearcoat: 1.0,
    clearcoatRoughness: .08,
    emissive: 0xffc400,
    emissiveIntensity: 1.35
  }));
  core.position.y = .10; head.add(core);
  const pollenMat = new THREE.MeshStandardMaterial({
    color: 0xffff70,
    roughness: .24,
    metalness: .08,
    emissive: 0xffb900,
    emissiveIntensity: 1.0
  });
  const pollen = new THREE.InstancedMesh(new THREE.SphereGeometry(.018, 7, 6), pollenMat, 72);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 72; i++) {
    const a = i * 2.39996, r = .09 + .20 * Math.sqrt(i / 72);
    dummy.position.set(Math.cos(a) * r, .12 + .035 * Math.sin(i * 1.7), Math.sin(a) * r);
    const s = .65 + (i % 5) * .13; dummy.scale.setScalar(s); dummy.updateMatrix(); pollen.setMatrixAt(i, dummy.matrix);
  }
  head.add(pollen);

  const stam = new THREE.Group(); head.add(stam);
  const filamentMat = new THREE.MeshStandardMaterial({ color: 0xf0c5ff, roughness: .42, metalness: .08 });
  const antherMat = new THREE.MeshStandardMaterial({
    color: 0xffff45,
    roughness: .22,
    metalness: .08,
    emissive: 0xffa900,
    emissiveIntensity: 1.1
  });
  for (let i = 0; i < 24; i++) {
    const g = new THREE.Group();
    const h = .34 + (i % 5) * .045;
    const filament = new THREE.Mesh(new THREE.CylinderGeometry(.005, .009, h, 6), filamentMat);
    filament.position.y = h * .5;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.027, 9, 7), antherMat);
    tip.position.y = h + .018;
    g.add(filament, tip); g.rotation.y = i * 2.39996; g.rotation.x = .12 + (i % 4) * .08; g.position.y = .12; stam.add(g);
  }

  const glow = glowTexture(THREE);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xb77aff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .0 }));
  halo.position.y = .16; halo.scale.setScalar(1.05); head.add(halo);
  const light = new THREE.PointLight(0xb77aff, 0, 8, 1.7); light.position.set(0, .35, .15); head.add(light);

  function update(t, time) {
    sg.setDrawRange(0, Math.floor(smooth(1.6, 6, t) * SEG) * RAD * 6);
    leaves.forEach((l, i) => {
      const start = 2.2 + i * .8, s = smooth(start, start + 2.1, t);
      l.pivot.scale.setScalar(Math.max(s, 1e-4));
      l.tilt.rotation.x = .18 + .58 * s + Math.sin(time * .7 + l.phase) * .025 * s;
      l.pivot.visible = s > .001;
    });
    head.visible = t > 5.4;
    const b = t - 7;
    head.scale.setScalar(.3 + .7 * smooth(0, 6, b));
    petals.forEach(p => {
      const o = smooth(p.d, p.d + 3.7, b);
      const open = o + (o >= 1 ? Math.sin(time * .65 + p.ph) * .012 : 0);

      if (Math.abs(open - p.last) > 1e-4) {
        p.last = open;
        p.pt.shape(open, p.ph);
      }

      // Natural living-petal movement
      const sway = Math.sin(time * .8 + p.ph) * .035 * open;
      const flutter = Math.sin(time * 1.15 + p.ph * 1.7) * .018 * open;
      const breathe = Math.sin(time * .55 + p.ph) * .012 * open;

      p.tl.rotation.x = p.tilt * (.08 + .92 * open) + sway;
      p.tl.rotation.z = Math.sin(p.ph) * .035 * open + flutter;
      p.tl.rotation.y = breathe;
    });
    const bloom = smooth(7, 13, t);
    halo.material.opacity = .12 + .68 * bloom;
    halo.scale.setScalar(.75 + 1.0 * bloom + Math.sin(time * 1.6) * .035);
    stam.children.forEach(g => g.scale.setScalar(.25 + .75 * smooth(9, 13, t)));
    light.intensity = 1.7 * bloom;
  }
  return { root, head, curve, update };
}
