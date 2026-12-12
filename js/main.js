import { createFlower, createPetal, smooth, glowTexture } from './flower.js';
import { Music } from './audio.js';

const $ = s => document.querySelector(s);
const setP = (p, txt) => { $('#bar').style.width = p + '%'; if (txt) $('#loadText').textContent = txt; };
const fail = e => {
  console.error(e); $('#loader').classList.add('gone');
  const el = $('#error'); el.classList.remove('hidden');
  el.innerHTML = '<h2>The magic needs a moment 💜</h2><p>' + (e && e.message || 'Something went wrong') +
    '</p><p class="small">Check your connection (or run <code>npm install</code>) and try again.</p><button class="btn primary" onclick="location.reload()">Try again</button>';
};

async function loadThree() {
  const srcs = ['../vendor/three.module.js', '../node_modules/three/build/three.module.js', 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'];
  let last;
  for (const s of srcs) { try { return await import(s); } catch (e) { last = e; } }
  throw new Error('Could not load Three.js. ' + (last && last.message || ''));
}

(async () => {
  try {
    setP(10, 'Summoning the garden…');
    const THREE = await loadThree();
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL is not supported on this device.');
    setP(45, 'Weaving petals…');
    const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
    const canvas = $('#scene');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !mobile; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(new Error('Graphics context was lost.')); });

    const scene = new THREE.Scene();
    const bg = document.createElement('canvas'); bg.width = 2; bg.height = 256;
    { const g = bg.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#080218'); gr.addColorStop(.55, '#2a0f4d'); gr.addColorStop(1, '#140632'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); }
    const bgTex = new THREE.CanvasTexture(bg); bgTex.colorSpace = THREE.SRGBColorSpace; scene.background = bgTex;
    scene.fog = new THREE.FogExp2(0x1a0836, .03);
    const camera = new THREE.PerspectiveCamera(48, 1, .1, 200);

    // lights
    const hemi = new THREE.HemisphereLight(0xc9a7ff, 0x1a0a2e, 1);
    const sun = new THREE.DirectionalLight(0xd8b8ff, 1.3); sun.position.set(3, 7, 4); sun.castShadow = !mobile;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -2, near: 1, far: 20 });
    const rim = new THREE.DirectionalLight(0x7a5cff, 1.4); rim.position.set(-4, 3, -5);
    scene.add(hemi, sun, rim);

    // ground, grass
    const ground = new THREE.Mesh(new THREE.CircleGeometry(8, 48), new THREE.MeshStandardMaterial({ color: 0x1a0b33, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const N = mobile ? 260 : 520, grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.03, .5, 4), new THREE.MeshStandardMaterial({ color: 0x2e6b4f, emissive: 0x1b0b3a, emissiveIntensity: .6 }), N);
    { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
      for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = .5 + Math.sqrt(Math.random()) * 5.5, h = .4 + Math.random() * .9;
        p.set(Math.cos(a) * r, h * .25, Math.sin(a) * r); e.set((Math.random() - .5) * .3, 0, (Math.random() - .5) * .3); q.setFromEuler(e); s.set(1, h, 1); m.compose(p, q, s); grass.setMatrixAt(i, m); } }
    scene.add(grass);

    const glow = glowTexture(THREE);
    const mkPts = (n, fn, size, op) => {
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color(), d = [];
      for (let i = 0; i < n; i++) { fn(pos, i); c.setHSL(.72 + Math.random() * .1, .9, .65 + Math.random() * .25).toArray(col, i * 3); d.push({ v: .08 + Math.random() * .25, ph: Math.random() * 6 }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size, map: glow, vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
      pts.userData = { d, pos }; scene.add(pts); return pts;
    };
    const dust = mkPts(mobile ? 220 : 420, (p, i) => { const a = Math.random() * 6.283, r = .3 + Math.random() * 5; p.set([Math.cos(a) * r, Math.random() * 6, Math.sin(a) * r], i * 3); }, .09, .8);
    const stars = mkPts(500, (p, i) => { const a = Math.random() * 6.283, b = Math.random() * 1.3, r = 45; p.set([Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r + 2, Math.sin(a) * Math.cos(b) * r], i * 3); }, .9, .8);
    stars.material.fog = false; stars.material.sizeAttenuation = true;
    const mist = []; for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x8a4fff, transparent: true, opacity: .09, depthWrite: false }));
      const a = i / 9 * 6.283; s.position.set(Math.cos(a) * 3, .5 + Math.random(), Math.sin(a) * 3); s.scale.setScalar(7); s.userData.a = a; scene.add(s); mist.push(s);
    }
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xc58bff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    scene.add(orb);
    setP(70, 'Lighting the night…');

    const flower = createFlower(THREE); scene.add(flower.root);
    flower.root.traverse(o => { if (o.isMesh) o.castShadow = true; });

    // drifting petals
    const fpMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .5, emissive: 0x7a3bd0, emissiveIntensity: .45 });
    const fpGeo = createPetal(THREE, .3, .16); fpGeo.shape(.6, 1);
    const fps = Array.from({ length: 14 }, (_, i) => ({ m: new THREE.Mesh(fpGeo.geo, fpMat), d: i * .7 })); fps.forEach(p => { scene.add(p.m); resetPetal(p); });
    function resetPetal(p) {
      Object.assign(p, { x: (Math.random() - .5) * 1.6, y: 3.2 + Math.random() * 1.2, z: (Math.random() - .5) * 1.6, vx: (Math.random() - .3) * .5, vy: .15 + Math.random() * .2, ph: Math.random() * 6, r: [Math.random(), Math.random(), Math.random()] });
      p.m.scale.setScalar(.8 + Math.random() * .6);
    }

    // Fixed elevated camera: front-top composition, no orbit or zoom.
    const cam = { th: -.5, ph: .92, r: 8.8, ty: 3.0 };
    const resize = () => {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize);
    resize();

    const camGoal = t => {
      const portrait = innerWidth < innerHeight * .9;
      const distance = portrait ? 9.0 : 8.0;
      if (t < 0) return { r: distance, ty: 3.0, ph: .92 };
      const reveal = smooth(1.6, 6, t);
      return {
        r: distance - .35 * reveal,
        ty: 3.0,
        ph: .92
      };
    };

    // timeline + UI
    let t = -1, running = false, shown = false, time = 0, last = performance.now();
    const msg = $('#message'), hint = $('#hint');
    let messageDismissed = false;
    let bloomStarted = false;

    function showMessage() {
      messageDismissed = false;
      msg.classList.remove('dismissed', 'show');
      void msg.offsetWidth;
      msg.classList.add('show');
      hint.classList.add('on');
    }

    msg.addEventListener('click', () => {
      if (messageDismissed) return;
      messageDismissed = true;
      msg.classList.add('dismissed');
      hint.classList.remove('on');
    });

    const music = new Music();
    let musicStarted = false;

    function start() {
      t = 0; running = true; shown = false; msg.classList.remove('show'); hint.classList.remove('on');
      fps.forEach(resetPetal);

      if (!musicStarted) {
        music.toggle().then(on => { musicStarted = on; });
      }
    }
    $('#bloomBtn').addEventListener('click', () => {
      if (!bloomStarted) {
        bloomStarted = true;
        start();
      } else {
        showMessage();
      }
    });
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt; if (running) t += dt;
      const lit = .25 + .75 * smooth(0, 3, t); hemi.intensity = lit; sun.intensity = 1.3 * lit; rim.intensity = 1.4 * lit;
      flower.update(t, time);
      flower.root.rotation.y = time * .12;
      flower.root.rotation.z = Math.sin(time * .6) * .015;

      const sp = smooth(1.6, 6, t), ov = smooth(.5, 1.6, t) * (1 - smooth(6, 8, t));
      orb.position.copy(flower.curve.getPointAt(Math.max(.001, sp))); orb.position.y += .05;
      orb.scale.setScalar(1.2 * (.8 + .2 * Math.sin(time * 4))); orb.material.opacity = ov;
      dust.material.size = .06 + .05 * smooth(7, 13, t);
      for (const pts of [dust]) { const a = pts.geometry.attributes.position, { d } = pts.userData;
        for (let i = 0; i < d.length; i++) { let y = a.getY(i) + d[i].v * dt; if (y > 6) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(time * .4 + d[i].ph) * .003); }
        a.needsUpdate = true; }
      stars.material.opacity = .6 + .25 * Math.sin(time * 1.3);
      mist.forEach(m => { const a = m.userData.a + time * .03; m.position.x = Math.cos(a) * 3.2; m.position.z = Math.sin(a) * 3.2; });
      fps.forEach(p => {
        p.m.visible = t > 12.5 + p.d; if (!p.m.visible) return;
        p.y -= p.vy * dt; p.x += p.vx * dt + Math.sin(time * .8 + p.ph) * .004; p.z += Math.sin(time * .5 + p.ph) * .003;
        p.m.position.set(p.x, p.y, p.z); p.m.rotation.x += p.r[0] * dt; p.m.rotation.y += p.r[1] * dt; p.m.rotation.z += p.r[2] * dt;
        if (p.y < .05) resetPetal(p);
      });
      if (t > 15 && !shown) { shown = true; msg.classList.add('show'); hint.classList.add('on'); }

      const g = camGoal(t), a = 1 - Math.exp(-dt * 1.8);
      cam.r += (g.r - cam.r) * a; cam.ty += (g.ty - cam.ty) * a; cam.ph += (g.ph - cam.ph) * a;
      camera.position.set(cam.r * Math.sin(cam.ph) * Math.sin(cam.th), cam.ty + cam.r * Math.cos(cam.ph), cam.r * Math.sin(cam.ph) * Math.cos(cam.th));
      camera.lookAt(0, cam.ty, 0);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
    setP(100, 'Ready'); await new Promise(r => setTimeout(r, 600));
    $('#loader').classList.add('gone'); $('#intro').classList.remove('hidden');
  } catch (e) { fail(e); }
})();
