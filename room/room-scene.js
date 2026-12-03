import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

export function startRoomScene(canvas) {
  const THREE = window.THREE;
  if (!THREE || !canvas) return;

  const mobile = window.matchMedia('(max-width: 699px)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Every device renders the same room. Only cost knobs change: weak GPUs
  // skip real-time shadows. Crucially, phones still render at retina density
  // (up to 2x) with MSAA on, or the model looks upscaled and blurry.
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency || 8) <= 3;
  const dprCap = weak ? 1.5 : mobile ? 2 : 1.75;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14100f);

  // Match Blender's 22mm lens framing inside the room (3.6, 2.9, 2.35 Z-up -> 3.6, 2.35, -2.9 Y-up)
  const camera = new THREE.PerspectiveCamera(
    mobile ? 90 : 62,
    (canvas.clientWidth || window.innerWidth) / (canvas.clientHeight || window.innerHeight),
    0.1,
    60
  );
  camera.position.set(3.6, 2.35, -2.9);
  camera.lookAt(1.2, 1.05, 1.7);

  // Warm daylight from left + key light + soft ambient matching Blender render
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x3b221b, 0.85);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff0df, 2.4);
  key.position.set(3.8, 4.7, -3.4);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 22 });
  key.shadow.normalBias = 0.025;
  key.shadow.bias = -0.00015;
  key.shadow.radius = 3;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xfff4e6, 0.65);
  fill.position.set(-5.5, 3.6, -4.0);
  scene.add(fill);

  // A tiny prefiltered studio environment gives metals real reflections without
  // shipping an HDR file or rendering a reflection probe every frame.
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x8d8173);
  for (const [x, y, z, power] of [[-4, 3, -2, 4], [3, 5, 1, 2]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power * 0.91, power * 0.8), side: THREE.DoubleSide }));
    panel.position.set(x, y, z); panel.lookAt(0, 1, 0); envScene.add(panel);
  }
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(envScene, 0.08, 0.1, 30);
    scene.environment = environment.texture;
    pmrem.dispose();
  }
  envScene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });

  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  // Load GLB while keeping the poster visible until the real room is ready
  const loader = new GLTFLoader();
  // Keep angled surfaces (floor, rug, walls) crisp — vital at the wide mobile FOV.
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  // Flaky mobile links drop big requests; retry twice with backoff.
  let attempts = 0;
  const loadRoom = () => loader.load(
    'assets/room/the-design-edit-room-v2.glb',
    (gltf) => {
      // Hide FrontReturn so wide camera orbits inside the room are never occluded
      gltf.scene.traverse((obj) => {
        if (obj.name === 'FrontReturn') obj.visible = false;
        if (obj.isMesh) {
          obj.castShadow = !/Wall|Ceiling|Floor|Reed|Cord|Leaf_branch/.test(obj.name);
          obj.receiveShadow = true;
          const m = obj.material;
          if (m) {
            m.envMapIntensity = 0.45;
            for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
              if (t) { t.anisotropy = Math.min(8, maxAniso); t.needsUpdate = true; }
            }
          }
        }
      });
      roomGroup.add(gltf.scene);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      canvas.classList.add('is-live');
    },
    undefined,
    (err) => {
      if (++attempts <= 2) return setTimeout(loadRoom, 1500 * attempts);
      console.warn('GLB room failed to load; keeping poster fallback', err);
    }
  );
  loadRoom();

  // 4-chapter architectural camera path (Y-up Three.js coordinates)
  const keyframes = [
    { pos: [3.6, 2.35, -2.9], look: [1.2, 1.65, 1.7] },   // 01 · Enter
    { pos: [1.8, 1.65, -2.2], look: [0.4, 0.95, 1.4] },   // 02 · Material (closer to sofa & brass)
    { pos: [-1.5, 1.9, -2.4], look: [0.2, 1.65, 0.9] },   // 03 · Light
    { pos: [0.5, 2.45, -3.0], look: [0.2, 1.1, 1.1] },    // 04 · Complete (composed wide view)
  ];

  const hero = document.querySelector('.room-hero');
  let targetProgress = 0;
  let curProgress = 0;
  let targetMouseX = 0;
  let targetMouseY = 0;
  let curMouseX = 0;
  let curMouseY = 0;
  let inView = true;
  let rafId = 0;
  let lastFrame = 0;
  const wake = () => { if (!rafId && inView && !document.hidden) rafId = requestAnimationFrame(() => loop()); };

  const updateScroll = () => {
    if (!hero) return;
    const rect = hero.getBoundingClientRect();
    const max = Math.max(1, hero.offsetHeight - window.innerHeight);
    targetProgress = Math.min(1, Math.max(0, -rect.top / max));
    wake();
  };
  updateScroll();
  window.addEventListener('scroll', updateScroll, { passive: true });

  window.addEventListener(
    'pointermove',
    (e) => {
      targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      wake();
    },
    { passive: true }
  );

  const onResize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };
  window.addEventListener('resize', onResize, { passive: true });

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      if (inView && !document.hidden && !rafId) loop();
    },
    { threshold: 0.01 }
  );
  if (hero) io.observe(hero);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && inView && !rafId) loop();
  });

  const samplePath = (t, outPos, outLook) => {
    const segs = keyframes.length - 1;
    const scaled = Math.min(segs, Math.max(0, t * segs));
    const i = Math.min(segs - 1, Math.floor(scaled));
    const u = scaled - i;
    const smooth = u * u * (3 - 2 * u);
    const a = keyframes[i];
    const b = keyframes[i + 1];
    for (let k = 0; k < 3; k++) {
      outPos[k] = a.pos[k] + (b.pos[k] - a.pos[k]) * smooth;
      outLook[k] = a.look[k] + (b.look[k] - a.look[k]) * smooth;
    }
  };

  const pos = [0, 0, 0];
  const look = [0, 0, 0];

  const loop = () => {
    rafId = 0;
    if (!inView || document.hidden) return;
    lastFrame = performance.now();

    // Smooth damped interpolation for both scroll dolly and pointer parallax
    curProgress += ((reduced ? 0 : targetProgress) - curProgress) * 0.07;
    curMouseX += (targetMouseX - curMouseX) * 0.06;
    curMouseY += (targetMouseY - curMouseY) * 0.06;

    samplePath(curProgress, pos, look);

    camera.position.set(
      pos[0] + curMouseX * 0.22,
      pos[1] - curMouseY * 0.14,
      pos[2]
    );
    camera.lookAt(
      look[0] - curMouseX * 0.18,
      look[1] + curMouseY * 0.12,
      look[2]
    );

    renderer.render(scene, camera);
    if (Math.abs(targetProgress-curProgress) > 0.0001 || Math.abs(targetMouseX-curMouseX) > 0.001 || Math.abs(targetMouseY-curMouseY) > 0.001) {
      rafId = requestAnimationFrame(loop);
    }
  };

  wake();
}
