/* global THREE */
// 首屏的 3D 岛：从 Chunkwise-3D/docs/island.js 拷来，改了名牌的中英文、去掉「首发」的区分、手机上不挡页面滚动
(function () {
  const host = document.getElementById('island');
  if (!host || !window.THREE || !THREE.OrbitControls) return;
  const stage = host.querySelector('.stage');
  let renderer;
  try {
    // 首屏不要天空和海的淡蓝底：画布透明，岛直接浮在页面的深绿上
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { return; }
  if (!renderer.getContext()) return;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 颜色表里写的是 sRGB 十六进制，r128 不会自动换算，不转一下画出来会发白
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  function seeded(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 和 App 里 Look.swift 的四季配色一致
  const LOOK = {
    spring: { sky: ['#BFE1EE', '#EDF6EA'], ground: ['#A5D38C', '#B9DE9C'], pine: '#62A678', leaf: ['#BFE39B', '#F5BBCD', '#FAD7E2', '#A6D788'], path: '#E6D6B2', alpine: '#9DBB82', birch: '#B9DE8C', larch: '#A9D387', fir: '#2B4A3F', vine: '#A6D788', field: ['#8FCB74', '#F2D34A'], fruit: ['#BFE39B'], water: '#A9D5DE' },
    summer: { sky: ['#A3D5EC', '#E0F2E2'], ground: ['#74B868', '#8AC873'], pine: '#2F7554', leaf: ['#4FA058', '#6FBA63', '#3F8E56'], path: '#DDC99C', alpine: '#8FA676', birch: '#8CBF63', larch: '#6FA05A', fir: '#2B4A3F', vine: '#4FA058', field: ['#E3C766', '#7DBB63'], fruit: ['#5FA85A'], water: '#97CCD8' },
    autumn: { sky: ['#EFD3AE', '#F9EDDA'], ground: ['#AEB068', '#BFB267'], pine: '#4F7254', leaf: ['#E68B3B', '#D9573B', '#F2BE48', '#C96C2F'], path: '#E3CFA2', alpine: '#A39A6A', birch: '#F0C23B', larch: '#E2B23A', fir: '#2B4A3F', vine: '#B7A04A', field: ['#B58B55', '#9DB86A'], fruit: ['#E9963E', '#D9573B'], water: '#A6C9CD' },
    winter: { sky: ['#C6DAE9', '#EFF5F8'], ground: ['#F3F7F9', '#E4EDF2'], pine: '#3F685A', leaf: ['#E8F0F4'], path: '#DDE6EB', alpine: '#EEF3F6', birch: '#E8F0F4', larch: '#C9B58E', fir: '#3A5A52', vine: '#C9B58E', field: ['#EEF3F6', '#E2EAEF'], fruit: ['#E6EDF0'], water: '#D5E8F0' },
  };
  const NIGHT_SKY = ['#0B1622', '#1C3040'];

  // ---------- 地形 ----------
  const C = { x: 0, z: -8 };
  const ZONES = [
    { id: 'a1', code: 'A1', name: '山脚小镇', en: 'Foothill Town', a: 100, r: 76, rad: 16, built: false, launch: true },
    { id: 'a2', code: 'A2', name: '峡谷瀑布', en: 'Canyon Falls', a: 35, r: 62, rad: 14, built: false, launch: true },
    { id: 'b1', code: 'B1', name: '松栎林', en: 'Pine & Oak Woods', a: -35, r: 50, rad: 19, built: true, launch: true },
    { id: 'b2', code: 'B2', name: '红桦坪', en: 'Red Birch Meadow', a: -115, r: 45, rad: 14, built: false, launch: false },
    { id: 'c1', code: 'C1', name: '冷杉石海', en: 'Fir & Boulder Field', a: 175, r: 27, rad: 10, built: false, launch: false },
    { id: 'c2', code: 'C2', name: '拔仙台', en: 'Baxian Summit', a: 0, r: 0, rad: 7, built: false, launch: false },
  ];
  const LESSONS = [50, 50, 90, 80, 60, 30];
  for (const z of ZONES) {
    const a = (z.a * Math.PI) / 180;
    z.x = C.x + z.r * Math.cos(a);
    z.z = C.z + z.r * Math.sin(a);
  }
  const coast = (t) => 90 + 7 * Math.sin(3 * t + 0.5) + 4 * Math.sin(7 * t);
  function raw(x, z) {
    const land = smooth(0, 16, coast(Math.atan2(z, x)) - Math.hypot(x, z));
    const d = Math.hypot(x - C.x, z - C.z);
    const ang = Math.atan2(z - C.z, x - C.x);
    // 3 条放射状山脊棱线 + 轻微鞍部，打破纯圆锥感，同时保持山顶和海岸平滑
    const ridge = 1 + 0.13 * Math.sin(3 * ang + 0.6) + 0.07 * Math.cos(2 * ang - 0.5);
    const effD = d / (1 + (ridge - 1) * smooth(6, 26, d) * (1 - smooth(52, 82, d)));
    const peak = 60 * Math.exp(-((effD / 36) ** 2));
    const noise = 1.1 * Math.sin(x * 0.17 + 1) * Math.cos(z * 0.14) + 0.6 * Math.sin(x * 0.41 - z * 0.33);
    return { h: mix(-5, 2.2, land) + land * (peak + noise * (1 - smooth(30, 46, peak))), land };
  }
  for (const z of ZONES) { const p = raw(z.x, z.z); z.y = p.h - (z.id === 'c2' ? 0 : 0); }
  // 大爷海：拔仙台下面的冰斗湖
  const TARN = { x: C.x + 6, z: C.z + 10, r: 3.2 };
  TARN.y = raw(TARN.x, TARN.z).h - 1.2;
  function height(x, z) {
    let { h } = raw(x, z);
    for (const zone of ZONES) {
      const w = 1 - smooth(zone.rad * 0.55, zone.rad, Math.hypot(x - zone.x, z - zone.z));
      if (w > 0) h = mix(h, zone.y, w);
    }
    const w = 1 - smooth(TARN.r, TARN.r * 1.8, Math.hypot(x - TARN.x, z - TARN.z));
    if (w > 0) h = mix(h, TARN.y, w);
    return h;
  }

  // 小路：从海边一圈圈绕上山顶，经过每个地带
  function polar(a, r) { const t = (a * Math.PI) / 180; return [C.x + r * Math.cos(t), C.z + r * Math.sin(t)]; }
  const waypoints = [polar(100, 88), [ZONES[0].x, ZONES[0].z], polar(68, 70), [ZONES[1].x, ZONES[1].z], polar(0, 57),
    [ZONES[2].x, ZONES[2].z], polar(-75, 48), [ZONES[3].x + 4, ZONES[3].z + 3], polar(-150, 37), [ZONES[4].x, ZONES[4].z],
    polar(120, 19), polar(62, 19), polar(10, 13.5), polar(-45, 7.5), [C.x, C.z]];
  const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const pathPts = curve.getSpacedPoints(700).map((p) => new THREE.Vector3(p.x, height(p.x, p.z) + 0.12, p.z));
  function pathDistance(x, z) {
    let best = 1e9;
    for (let i = 0; i < pathPts.length; i += 2) {
      const dx = pathPts[i].x - x, dz = pathPts[i].z - z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  const scene = new THREE.Scene();
  const SIZE = 230, SEG = 150;
  const terrainGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2).toNonIndexed();
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  // 原来海面盖住了海岸外的海床，去掉海以后海床是一整块方地。先沿每个方向找出地面高出海面的那条岸线，
  // 海面以下的点都挪到岸线上：岛的边就顺着岸线走，不是网格的锯齿台阶
  const SHORE_Y = 0.25, SHORE_N = 720;
  const shore = [];
  for (let k = 0; k < SHORE_N; k++) {
    const t = (k / SHORE_N) * Math.PI * 2, cx = Math.cos(t), cz = Math.sin(t);
    let r = coast(t) + 2;
    while (r > 0 && height(cx * r, cz * r) < SHORE_Y) r -= 0.25;
    let lo = r, hi = r + 0.25;
    for (let j = 0; j < 12; j++) { const m = (lo + hi) / 2; if (height(cx * m, cz * m) >= SHORE_Y) lo = m; else hi = m; }
    shore.push(lo);
  }
  const shoreAt = (t) => {
    const f = (((t / (Math.PI * 2)) % 1) + 1) % 1 * SHORE_N, i = Math.floor(f) % SHORE_N;
    return mix(shore[i], shore[(i + 1) % SHORE_N], f - Math.floor(f));
  };
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) >= SHORE_Y) continue;
    const t = Math.atan2(pos.getZ(i), pos.getX(i)), r = shoreAt(t);
    pos.setXYZ(i, Math.cos(t) * r, SHORE_Y - 0.05, Math.sin(t) * r);
  }
  terrainGeo.computeVertexNormals();
  const colors = new Float32Array(pos.count * 3);
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // 每个面的分类只算一次，换季只重新上色
  const faces = [];
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const rnd = seeded(7);
  for (let i = 0; i < pos.count; i += 3) {
    va.fromBufferAttribute(pos, i); vb.fromBufferAttribute(pos, i + 1); vc.fromBufferAttribute(pos, i + 2);
    const cx = (va.x + vb.x + vc.x) / 3, cy = (va.y + vb.y + vc.y) / 3, cz = (va.z + vb.z + vc.z) / 3;
    const n = new THREE.Vector3().subVectors(vb, va).cross(new THREE.Vector3().subVectors(vc, va)).normalize();
    let zone = null;
    for (const z of ZONES) if (Math.hypot(cx - z.x, cz - z.z) < z.rad * 0.9) zone = z.id;
    faces.push({
      y: cy, ny: Math.abs(n.y), zone, pick: rnd(), jitter: (rnd() - 0.5) * 0.06,
      path: cy > 0.6 && pathDistance(cx, cz) < 1.25,
      tarn: Math.hypot(cx - TARN.x, cz - TARN.z) < TARN.r,
      field: Math.floor(cx / 4.6) + Math.floor(cz / 4.6),
    });
  }
  const skirtPts = [];
  for (let k = 0; k < SHORE_N; k++) {
    const k2 = (k + 1) % SHORE_N, t0 = (k / SHORE_N) * Math.PI * 2, t1 = (k2 / SHORE_N) * Math.PI * 2;
    const top0 = [Math.cos(t0) * shore[k], SHORE_Y - 0.05, Math.sin(t0) * shore[k]], top1 = [Math.cos(t1) * shore[k2], SHORE_Y - 0.05, Math.sin(t1) * shore[k2]];
    const bot0 = [Math.cos(t0) * shore[k] * 0.86, -7, Math.sin(t0) * shore[k] * 0.86], bot1 = [Math.cos(t1) * shore[k2] * 0.86, -7, Math.sin(t1) * shore[k2] * 0.86];
    skirtPts.push(...top0, ...bot0, ...bot1, ...top0, ...bot1, ...top1);
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPts, 3));
  skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeo, new THREE.MeshStandardMaterial({ color: lin('#6E5B44'), flatShading: true, roughness: 1, side: THREE.DoubleSide }));
  scene.add(skirt);
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  function paintTerrain(season) {
    const L = LOOK[season], winter = season === 'winter';
    const sand = lin(winter ? '#E9EEF0' : '#E3D3AC'), rock = lin(winter ? '#C9D3D8' : '#9C978B');
    const cliff = lin('#8E8A80'), path = lin(L.path), alpine = lin(L.alpine), tarn = lin('#7FAFB8'), snow = lin('#F4F8FA');
    const meadow = lin(winter ? '#F1F6F8' : season === 'autumn' ? '#C4B873' : '#B7DD95');
    const g0 = lin(L.ground[0]), g1 = lin(L.ground[1]), fields = L.field.map(lin);
    const c = new THREE.Color();
    for (let f = 0; f < faces.length; f++) {
      const F = faces[f];
      if (F.y < 1.0) c.copy(sand);
      else {
        c.copy(F.pick < 0.5 ? g0 : g1);
        // 山脚一块块的田：麦子和油菜隔着种，颜色跟着季节走
        if (F.zone === 'a1') c.copy(fields[Math.abs(F.field) % 2]);
        if (F.zone === 'b2') c.lerp(meadow, 0.35);
        c.lerp(alpine, smooth(16, 32, F.y));
        if (F.zone === 'c1') c.lerp(rock, 0.45);
        if (F.y > 38) c.lerp(rock, smooth(38, 46, F.y));
        // 林带里的陡坡是长着树的土坡，石海往上和特别陡的地方才露石头
        if (F.ny < 0.74) { if (F.y > 34 || F.ny < 0.5) c.copy(winter && F.ny > 0.55 ? rock : cliff); else c.multiplyScalar(0.9); }
        // 山顶一年到头有雪；雪线压在大爷海上沿，湖边留给杜鹃
        c.lerp(snow, smooth(54.5, 58.5, F.y) * 0.92);
        if (F.tarn) c.copy(tarn);
        if (F.path) c.copy(path);
      }
      c.offsetHSL(0, 0, F.jitter);
      for (let k = 0; k < 3; k++) { colors[(f * 3 + k) * 3] = c.r; colors[(f * 3 + k) * 3 + 1] = c.g; colors[(f * 3 + k) * 3 + 2] = c.b; }
    }
    terrainGeo.attributes.color.needsUpdate = true;
  }

  // ---------- 海、浅滩浪环、天、光 ----------
  const sea = new THREE.Mesh(new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: lin('#8FC3CF'), roughness: 0.55 }));
  sea.position.y = 0.25;
  sea.receiveShadow = true;
  function coastRibbon(innerPad, outerPad, y, matObj) {
    const segs = 128, v = [];
    for (let i = 0; i < segs; i++) {
      const t0 = (i / segs) * Math.PI * 2, t1 = ((i + 1) / segs) * Math.PI * 2;
      const r0i = coast(t0) + innerPad, r0o = coast(t0) + outerPad;
      const r1i = coast(t1) + innerPad, r1o = coast(t1) + outerPad;
      v.push(
        Math.cos(t0) * r0i, y, Math.sin(t0) * r0i,
        Math.cos(t0) * r0o, y, Math.sin(t0) * r0o,
        Math.cos(t1) * r1o, y, Math.sin(t1) * r1o,
        Math.cos(t0) * r0i, y, Math.sin(t0) * r0i,
        Math.cos(t1) * r1o, y, Math.sin(t1) * r1o,
        Math.cos(t1) * r1i, y, Math.sin(t1) * r1i,
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, matObj);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const shallowMat = new THREE.MeshBasicMaterial({ color: lin('#B2DFE3'), transparent: true, opacity: 0.42, depthWrite: false });
  const foamMat = new THREE.MeshBasicMaterial({ color: lin('#F4FAFB'), transparent: true, opacity: 0.52, depthWrite: false });

  const foamRing = coastRibbon(-0.4, 1.8, 0.33, foamMat);
  // 浪环画在原来的海岸外圈，没有海以后会悬在岛外面
  foamRing.visible = false;
  const skyGeo = new THREE.SphereGeometry(900, 32, 16);
  skyGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  function paintSky(top, horizon) {
    const p = skyGeo.attributes.position, col = skyGeo.attributes.color, a = lin(top), b = lin(horizon), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.copy(b).lerp(a, smooth(0, 0.6, p.getY(i) / 900)); col.setXYZ(i, c.r, c.g, c.b); }
    col.needsUpdate = true;
  }
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445544, 0.7);
  const sun = new THREE.DirectionalLight(0xffffff, 0.95);
  sun.position.set(90, 140, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 400 });
  sun.shadow.bias = -0.0008;
  scene.add(hemi, sun);
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  const sr = seeded(3);
  for (let i = 0; i < 700; i++) {
    const t = sr() * Math.PI * 2, u = 0.08 + sr() * 0.9;
    starPos.push(Math.cos(t) * Math.sqrt(1 - u * u) * 800, u * 800, Math.sin(t) * Math.sqrt(1 - u * u) * 800);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
  scene.add(stars);

  // ---------- 小零件 ----------
  const solids = []; // 季节会改颜色的：{ mesh, colors: {season: hex} }
  function mat(hex) { return new THREE.MeshStandardMaterial({ color: lin(hex), flatShading: true, roughness: 0.95, metalness: 0 }); }
  function add(parent, geo, hex, x, y, z) {
    const m = new THREE.Mesh(geo, typeof hex === 'string' ? mat(hex) : hex);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function gable(w, h, d) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  }
  const windowMat = new THREE.MeshStandardMaterial({ color: lin('#DCE9EC'), emissive: lin('#FFB84D'), emissiveIntensity: 0 });
  const roofs = [];
  function place(group, x, z, face) {
    group.position.set(x, height(x, z), z);
    if (face) group.rotation.y = Math.atan2(face[0] - x, face[1] - z);
    scene.add(group);
    return group;
  }
  function cabin(x, z, face, o = {}) {
    const w = o.w || 3.6, d = o.d || 3, wh = o.wh || 2.2, g = new THREE.Group();
    add(g, new THREE.BoxGeometry(w, wh, d), o.wall || '#A77F5C', 0, wh / 2, 0);
    const roof = add(g, gable(w + 0.6, o.rh || 1.6, d + 0.6), o.roof || '#4E6E66', 0, wh, 0);
    roofs.push({ mesh: roof, base: o.roof || '#4E6E66' });
    add(g, new THREE.BoxGeometry(0.7, 1.3, 0.1), '#5B4334', 0, 0.65, d / 2 + 0.02);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.6, 0.6, 0.08), windowMat, s * (w / 2 - 0.8), 1.3, d / 2 + 0.03);
    if (o.chimney !== false) add(g, new THREE.BoxGeometry(0.45, 1.2, 0.45), '#8E8B86', w / 2 - 0.8, wh + 1.1, -0.5);
    return place(g, x, z, face);
  }

  // ---------- 各地带的东西 ----------
  const [A1, A2, B1, B2, C1, C2] = ZONES;
  const blocked = []; // 树要避开的圆
  const isBlocked = (x, z, pad) => blocked.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + pad);
  const block = (x, z, r) => blocked.push({ x, z, r });
  const around = (zone, a, r) => { const t = (a * Math.PI) / 180; return [zone.x + r * Math.cos(t), zone.z + r * Math.sin(t)]; };

  // A1 山脚小镇（含南广场大本营四合一：单词屋、玻璃花房、学堂、森林地图 + 小镇屋群、猕猴桃架、温泉）
  { const [x, z] = around(A1, 145, 7.5); cabin(x, z, [A1.x, A1.z], { w: 4.2, d: 3.2, wh: 2.4, rh: 1.7, wall: '#EADEC9', roof: '#3B5E4A' }); block(x, z, 3.8); }
  { const [x, z] = around(A1, 55, 7.5); cabin(x, z, [A1.x, A1.z], { w: 4.6, d: 3.2, wh: 2.5, rh: 1.8, wall: '#E5DAC5', roof: '#5B6266' }); block(x, z, 4.0); }
  const ghGlassMat = new THREE.MeshStandardMaterial({ color: lin('#CBE4E6'), emissive: lin('#FFC978'), emissiveIntensity: 0.08, transparent: true, opacity: 0.62, roughness: 0.25 });
  {
    const [x, z] = around(A1, 115, 9.5), g = new THREE.Group();
    add(g, new THREE.BoxGeometry(3.2, 0.55, 2.5), '#A39C90', 0, 0.28, 0);
    add(g, new THREE.BoxGeometry(3.0, 1.5, 2.3), ghGlassMat, 0, 1.25, 0).castShadow = false;
    add(g, gable(3.2, 1.1, 2.5), ghGlassMat, 0, 2.0, 0).castShadow = false;
    add(g, new THREE.BoxGeometry(3.25, 0.14, 0.14), '#2B4D3A', 0, 3.05, 0);
    place(g, x, z, [A1.x, A1.z]); block(x, z, 3.2);
  }
  [
    { a: -50, r: 5.5, w: 3.1, d: 2.6, roof: '#5B6266' },
    { a: -95, r: 6.2, w: 3.3, d: 2.6, roof: '#7A4B3E' },
    { a: -135, r: 7.5, w: 3.0, d: 2.5, roof: '#6B5A3E' },
    { a: -20, r: 8.5, w: 2.9, d: 2.4, roof: '#4E6E66' },
  ].forEach((b) => {
    const [x, z] = around(A1, b.a, b.r);
    cabin(x, z, [A1.x, A1.z + 2], { wall: '#E5D6BA', roof: b.roof, w: b.w, d: b.d, wh: 2.0, rh: 1.3 });
    block(x, z, 3.0);
  });
  const vines = [];
  {
    const [x, z] = around(A1, 15, 11);
    for (let k = 0; k < 4; k++) {
      const g = new THREE.Group();
      vines.push(add(g, new THREE.BoxGeometry(6, 0.25, 1.1), '#5FA85A', 0, 1.5, 0));
      for (const s of [-2.6, 0, 2.6]) add(g, new THREE.BoxGeometry(0.12, 1.5, 0.12), '#6A4B37', s, 0.75, 0);
      place(g, x, z + (k - 1.5) * 1.9).rotation.y = 0.25;
    }
    block(x, z, 5.5);
  }
  const steamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.55, roughness: 1 });
  {
    const [x, z] = around(A1, 200, 11), g = new THREE.Group();
    add(g, new THREE.CircleGeometry(1.8, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: lin('#7FD0D6'), roughness: 0.3 }), 0, 0.12, 0);
    for (let k = 0; k < 7; k++) add(g, new THREE.IcosahedronGeometry(0.4, 0), '#9C978B', Math.cos(k * 0.9) * 2, 0.2, Math.sin(k * 0.9) * 2);
    for (let k = 0; k < 3; k++) add(g, new THREE.IcosahedronGeometry(0.5 + k * 0.15, 0), steamMat, (k - 1) * 0.5, 1.2 + k * 0.8, 0.2 * k).castShadow = false;
    place(g, x, z); block(x, z, 3);
  }
  // A2 峡谷瀑布：一道石壁、一条瀑布、一汪潭、一条往山下流的溪
  const fallMat = new THREE.MeshBasicMaterial({ color: lin('#EAF6FA') });
  {
    const inward = Math.atan2(C.z - A2.z, C.x - A2.x), side = inward + Math.PI / 2;
    const cx = A2.x + Math.cos(inward) * A2.rad * 0.62, cz = A2.z + Math.sin(inward) * A2.rad * 0.62;
    const rr = seeded(31);
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const x = cx + Math.cos(side) * k * 2.3 + Math.cos(inward) * Math.abs(k) * 0.5, z = cz + Math.sin(side) * k * 2.3 + Math.sin(inward) * Math.abs(k) * 0.5;
      const tall = 8 + rr() * 6 - Math.abs(k) * 0.9, g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(1 + rr() * 0.6, 1.8 + rr() * 0.6, tall, 6), ['#8E8A80', '#9C978B', '#857F74'][Math.abs(k) % 3], 0, tall / 2 - 1, 0).rotation.y = rr() * 0.6;
      place(g, x, z); block(x, z, 2);
    }
    const waterMat = new THREE.MeshStandardMaterial({ color: lin('#8FCBDA'), roughness: 0.3 });
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(3.2, 14, 2.4), '#7F7A70', 0, 6, -0.6);
    add(g, new THREE.PlaneGeometry(1.7, 13), fallMat, 0, 6.3, 0.62).castShadow = false;
    add(g, new THREE.CircleGeometry(2.6, 18).rotateX(-Math.PI / 2), waterMat, 0, 0.12, 2.9);
    place(g, cx, cz, [A2.x, A2.z]); block(cx, cz, 4.5);
    for (let k = 0; k < 40; k++) {
      const far = 5 + k * 1.05, wig = Math.sin(k * 0.4) * 1.3;
      const x = cx - Math.cos(inward) * far + Math.cos(side) * wig, z = cz - Math.sin(inward) * far + Math.sin(side) * wig, y = height(x, z);
      if (y < 0.7) break;
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), waterMat);
      m.position.set(x, y + 0.1, z);
      scene.add(m); block(x, z, 1.3);
    }
  }

  // B1 松栎林：篝火空地与九间木屋（单词屋与讲堂已统一迁至 A1 南广场大本营）
  const fire = new THREE.Group();
  for (let k = 0; k < 8; k++) add(fire, new THREE.IcosahedronGeometry(0.28, 0), '#8F8D88', Math.cos(k * 0.8) * 1, 0.14, Math.sin(k * 0.8) * 1);
  const flame = add(fire, new THREE.ConeGeometry(0.55, 1.5, 5), new THREE.MeshBasicMaterial({ color: lin('#FF8A2B') }), 0, 0.85, 0);
  const fireLight = new THREE.PointLight(0xff9a45, 0, 22, 2);
  fireLight.position.y = 1.6;
  fire.add(fireLight);
  place(fire, B1.x, B1.z); block(B1.x, B1.z, 6);
  for (let k = 0; k < 9; k++) {
    const [x, z] = around(B1, -170 + k * 36, k % 2 ? 12.5 : 10.5);
    cabin(x, z, [B1.x, B1.z], { roof: ['#4E6E66', '#7A4B3E', '#5B6B86', '#6B5A3E'][k % 4], wall: ['#A77F5C', '#B48A62', '#9C7654'][k % 3] });
    block(x, z, 3.2);
  }

  // B2 红桦坪：林间一块平地，一间山间小屋；树在下面种
  { const [x, z] = around(B2, 40, 6); cabin(x, z, [B2.x, B2.z], { roof: '#6B5A3E', w: 3.2, d: 2.6 }); block(x, z, 3.2); }
  block(B2.x, B2.z, 3.5);

  // C1 冷杉石海：石屋，满坡的乱石
  { const [x, z] = around(C1, 0, 2); cabin(x, z, [C1.x - 10, C1.z], { wall: '#8E8B86', roof: '#4E5A5E', w: 3.2, d: 2.8 }); block(x, z, 3.5); }
  {
    const rr = seeded(61), list = [];
    for (let k = 0; k < 900 && list.length < 170; k++) {
      const t = rr() * Math.PI * 2, r = Math.sqrt(rr()) * (C1.rad + 9), x = C1.x + Math.cos(t) * r, z = C1.z + Math.sin(t) * r;
      if (isBlocked(x, z, 0.3) || pathDistance(x, z) < 1.4) continue;
      list.push({ x, z, y: height(x, z), s: 0.35 + rr() * 1.1, turn: rr() * 3 });
    }
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.7, 0), mat('#9A968C'), list.length);
    const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((r, i) => { qq.setFromEuler(e.set(r.turn, r.turn * 1.7, 0)); rocks.setMatrixAt(i, m.compose(new THREE.Vector3(r.x, r.y + 0.15 * r.s, r.z), qq, new THREE.Vector3(r.s, r.s * 0.7, r.s))); });
    rocks.castShadow = true; rocks.receiveShadow = true;
    scene.add(rocks);
  }
  // C2 拔仙台：峰顶不盖房子（太白山顶没有天文台），一圈花岗岩块围着一座石堆、一块界碑；下面一汪冰斗湖
  {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) add(g, new THREE.DodecahedronGeometry(0.7 + (k % 3) * 0.2, 0), k % 2 ? '#8E8B86' : '#A29F97', Math.cos(k * 1.05) * 1.8, 0.3, Math.sin(k * 1.05) * 1.8);
    [[1.1, 0.5], [0.85, 0.45], [0.65, 0.4], [0.45, 0.35]].reduce((y, [w, h], k) => {
      add(g, new THREE.BoxGeometry(w, h, w * 0.85), '#7E7B76', 0, y + h / 2, 0).rotation.y = k * 0.6;
      return y + h;
    }, 0);
    add(g, new THREE.BoxGeometry(0.6, 1.2, 0.24), '#D8D3C7', 0.6, 0.6, 1.3);
    place(g, C2.x, C2.z);
  }
  const water = new THREE.Mesh(new THREE.CircleGeometry(TARN.r * 0.95, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: lin('#97CCD8'), roughness: 0.25 }));
  water.position.set(TARN.x, TARN.y + 0.35, TARN.z);
  scene.add(water);
  const clouds = new THREE.Group();
  const cr = seeded(19), cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.9, roughness: 1 });
  for (let k = 0; k < 30; k++) {
    const t = (k / 30) * Math.PI * 2 + cr() * 0.2, r = 15 + cr() * 7;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2 + cr() * 2.2, 0), cloudMat);
    const x = C.x + Math.cos(t) * r, z = C.z + Math.sin(t) * r;
    m.position.set(x, height(x, z) + 2 + cr() * 2.5, z);
    m.scale.y = 0.55;
    clouds.add(m);
  }
  scene.add(clouds);

  // ---------- 树和花 ----------
  const r2 = seeded(42), spots = [];
  const angleAround = (x, z) => (Math.atan2(z - C.z, x - C.x) * 180) / Math.PI;
  const dist = (zone, x, z) => Math.hypot(x - zone.x, z - zone.z);
  for (let i = 0; i < 9000 && spots.length < 1200; i++) {
    const x = (r2() - 0.5) * 200, z = (r2() - 0.5) * 200, h = height(x, z);
    if (h < 1.6 || h > 40) continue;
    const d = Math.hypot(x - C.x, z - C.z), a = angleAround(x, z);
    let p = 0.12, kind = r2() < 0.5 ? 'pine' : 'leaf';
    if (a > -100 && a < 12 && d > 30 && d < 66) { p = 0.95; kind = r2() < 0.55 ? 'pine' : 'leaf'; }
    // 往上是冷杉和太白红杉，越高越稀
    if (h > 24) { p = 0.28; kind = r2() < 0.6 ? 'fir' : 'larch'; }
    if (dist(C1, x, z) < C1.rad + 8) { p = 0.5; kind = r2() < 0.5 ? 'fir' : 'larch'; }
    if (dist(B2, x, z) < B2.rad + 5) { p = 0.9; kind = 'birch'; }
    if (dist(A2, x, z) < A2.rad + 6) { p = 0.5; kind = 'leaf'; }
    if (dist(A1, x, z) < A1.rad + 3 || dist(TARN, x, z) < 5) continue;
    if (r2() > p || isBlocked(x, z, 0.6) || pathDistance(x, z) < 2.2) continue;
    if (kind === 'pine' && raw(x, z).land < 0.5) continue;
    spots.push({ x, z, y: h, kind, s: 0.75 + r2() * 0.6, pick: r2(), turn: r2() * Math.PI });
  }
  // 山脚农舍边的几棵柿子树
  for (let k = 0; k < 7; k++) {
    const [x, z] = around(A1, 95 + k * 14, 10.5 + (k % 2) * 2);
    if (height(x, z) < 1.6 || isBlocked(x, z, 0.8) || pathDistance(x, z) < 1.8) continue;
    spots.push({ x, z, y: height(x, z), kind: 'fruit', s: 0.8, pick: r2(), turn: 0 });
  }
  const isConifer = (s) => s.kind === 'pine' || s.kind === 'fir' || s.kind === 'larch';
  const pines = spots.filter(isConifer), rounds = spots.filter((s) => !isConifer(s));
  const plain = spots.filter((s) => s.kind !== 'birch'), birches = spots.filter((s) => s.kind === 'birch');
  const stdMat = () => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95, metalness: 0 });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1.4, 5).translate(0, 0.7, 0), mat('#6F4E3A'), plain.length);
  // 红桦树干适度加粗提亮，让 B2 红桦坪在远景也能一眼认出橘红树干
  const birchTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.23, 3.2, 5).translate(0, 1.6, 0), mat('#D26A3C'), birches.length);
  const pineLow = new THREE.InstancedMesh(new THREE.ConeGeometry(1.35, 2.4, 6).translate(0, 2.2, 0), stdMat(), pines.length);
  const pineTop = new THREE.InstancedMesh(new THREE.ConeGeometry(0.95, 1.9, 6).translate(0, 3.6, 0), stdMat(), pines.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.3, 0).translate(0, 2.3, 0), stdMat(), rounds.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
  plain.forEach((s, i) => { q.setFromAxisAngle(up, s.turn); trunks.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, s.y, s.z), q, sc.set(s.s, s.s, s.s))); });
  birches.forEach((s, i) => { q.setFromAxisAngle(up, s.turn); birchTrunks.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, s.y, s.z), q, sc.set(s.s, s.s, s.s))); });
  pines.forEach((s, i) => { q.setFromAxisAngle(up, s.turn); m4.compose(new THREE.Vector3(s.x, s.y, s.z), q, sc.set(s.s, s.s * 1.1, s.s)); pineLow.setMatrixAt(i, m4); pineTop.setMatrixAt(i, m4); });
  rounds.forEach((s, i) => { q.setFromAxisAngle(up, s.turn); const k = s.kind === 'birch' ? [0.72, 1.25, 0.72] : [1, 1, 1]; crowns.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, s.y, s.z), q, sc.set(s.s * k[0], s.s * k[1], s.s * k[2]))); });
  for (const m of [trunks, birchTrunks, pineLow, pineTop, crowns]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < pines.length; i++) { pineLow.setColorAt(i, white); pineTop.setColorAt(i, white); }
  for (let i = 0; i < rounds.length; i++) crowns.setColorAt(i, white);

  // 花：田埂上的野花，山顶一带贴地的太白山杜鹃（浅紫）
  const flowerSpots = [];
  const r3 = seeded(77);
  const scatter = (zone, n, pal, rad, keep) => {
    for (let k = 0; k < n * 4 && n > 0; k++) {
      const t = r3() * Math.PI * 2, r = Math.sqrt(r3()) * rad, x = zone.x + Math.cos(t) * r, z = zone.z + Math.sin(t) * r;
      if (isBlocked(x, z, 0.4) || pathDistance(x, z) < 1.2 || (keep && !keep(x, z))) continue;
      flowerSpots.push({ x, z, y: height(x, z), color: pal[Math.floor(r3() * pal.length)] }); n--;
    }
  };
  scatter(A1, 30, ['#F2D34A', '#FFFFFF'], A1.rad);
  scatter(C1, 25, ['#B79AD8'], C1.rad + 3);
  scatter(TARN, 60, ['#B79AD8', '#C9B2E6'], 10, (x, z) => dist(TARN, x, z) > TARN.r + 0.6 && height(x, z) < 56.5);
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3, 0).translate(0, 0.3, 0), stdMat(), flowerSpots.length);
  flowerSpots.forEach((f, i) => { flowers.setMatrixAt(i, m4.makeTranslation(f.x, f.y, f.z)); flowers.setColorAt(i, lin(f.color)); });
  scene.add(flowers);

  function paintPlants(season) {
    const L = LOOK[season], c = new THREE.Color();
    pines.forEach((s, i) => {
      const base = s.kind === 'fir' ? L.fir : s.kind === 'larch' ? L.larch : L.pine;
      c.copy(lin(base)).offsetHSL(0, 0, (s.pick - 0.5) * 0.06); pineLow.setColorAt(i, c); c.offsetHSL(0, 0, 0.03); pineTop.setColorAt(i, c);
    });
    rounds.forEach((s, i) => {
      const pal = s.kind === 'birch' ? [L.birch] : s.kind === 'fruit' ? L.fruit : L.leaf;
      crowns.setColorAt(i, c.copy(lin(pal[Math.floor(s.pick * pal.length)])));
    });
    for (const m of [pineLow, pineTop, crowns]) m.instanceColor.needsUpdate = true;
    for (const v of vines) v.material.color.copy(lin(L.vine));
    // 冬天花都不开
    flowerSpots.forEach((f, i) => { const sz = season === 'winter' ? 0.001 : 1; flowers.setMatrixAt(i, m4.compose(new THREE.Vector3(f.x, f.y, f.z), q.identity(), sc.set(sz, sz, sz))); });
    flowers.instanceMatrix.needsUpdate = true;
    for (const r of roofs) r.mesh.material.color.copy(lin(season === 'winter' ? '#F4F8FA' : r.base));
    water.material.color.copy(lin(L.water));
  }

  // ---------- 首发时没开放的地带罩着雾 ----------
  const mists = {};
  const mr = seeded(5), mistMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f6, flatShading: true, transparent: true, opacity: 0.88, roughness: 1, depthWrite: false });
  for (const z of ZONES) {
    const g = new THREE.Group();
    for (let k = 0; k < 14; k++) {
      const t = mr() * Math.PI * 2, r = mr() * z.rad * 0.9;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(z.rad * (0.28 + mr() * 0.2), 0), mistMat);
      m.position.set(z.x + Math.cos(t) * r, z.y + 2 + mr() * 4, z.z + Math.sin(t) * r);
      m.scale.y = 0.6;
      g.add(m);
    }
    g.visible = false;
    scene.add(g);
    mists[z.id] = g;
  }
  const LAUNCH = new Set(['a1', 'a2', 'b1']);

  // ---------- 镜头 ----------
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 2500);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  // 不开缩放：滚轮会被图截住，读的人往下滚到这里就卡住了；拉近用「看」里的地带按钮
  // OrbitControls 会把画布设成 touch-action:none，手机上手指落在占了大半屏的 3D 上就滚不动页面；留出竖向滚动，横着拖照样转
  renderer.domElement.style.touchAction = 'pan-y';
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, enableZoom: false, maxPolarAngle: 1.38, autoRotateSpeed: 0.35 });
  let view = 'all', tween = null, touched = false;
  controls.addEventListener('start', () => { touched = true; tween = null; controls.autoRotate = false; });
  function framing(id) {
    // 首屏的画布比说明书里扁（宽高比到 2 以上），全岛镜头不往后退，山顶会被裁掉
    const aspect = camera.aspect || 1.6, widen = Math.max(1, 1.55 / aspect) * (id === 'all' ? Math.max(1, aspect / 2.4) : 1);
    if (id === 'all') return { target: new THREE.Vector3(0, 8, 0), pos: new THREE.Vector3(36, 128, 188).multiplyScalar(widen) };
    const z = ZONES.find((v) => v.id === id);
    const dir = z.r ? new THREE.Vector3(z.x - C.x, 0, z.z - C.z).normalize() : new THREE.Vector3(0.4, 0, 1).normalize();
    const D = (z.rad * 3.4 + 18) * widen;
    // 拔仙台的镜头往大爷海那边偏一点，湖和山顶一起入镜
    const target = id === 'c2' ? new THREE.Vector3((z.x + TARN.x) / 2, z.y - 1.5, (z.z + TARN.z) / 2) : new THREE.Vector3(z.x, z.y + 1, z.z);
    return { target, pos: target.clone().addScaledVector(dir, D * 0.78).add(new THREE.Vector3(0, D * 0.62, 0)) };
  }
  function focus(id) {
    view = id;
    const to = framing(id);
    controls.autoRotate = !reduced && id === 'all' && !touched;
    if (reduced) { camera.position.copy(to.pos); controls.target.copy(to.target); return; }
    tween = { t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), to };
  }

  // ---------- 地带名牌 ----------
  const labels = ZONES.map((z) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tag';
    el.addEventListener('click', () => host.dispatchEvent(new CustomEvent('zone', { detail: z.id })));
    stage.appendChild(el);
    return { z, el, anchor: new THREE.Vector3(z.x, z.y + 6, z.z) };
  });
  function nameLabels(lang) {
    for (const l of labels) l.el.innerHTML = `<b>${l.z.code}</b>${lang === 'zh' ? l.z.name : l.z.en}`;
  }
  nameLabels(document.documentElement.lang.startsWith('zh') ? 'zh' : 'en');
  const v = new THREE.Vector3();
  function placeLabels(w, h) {
    const cx = camera.position.x - C.x, cz = camera.position.z - C.z, far = Math.hypot(cx, cz) || 1;
    for (const l of labels) {
      v.copy(l.anchor).project(camera);
      // 山背面的地带，名牌会透过山叠到别的地带上
      const behind = l.z.r > 0 && ((l.z.x - C.x) * cx + (l.z.z - C.z) * cz) / (l.z.r * far) < -0.6;
      const hidden = behind || v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
      l.el.hidden = hidden;
      // 名牌是往上长的，贴着画面上沿的（全景里的山顶）往下让一点，免得被裁掉
      if (!hidden) l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${Math.max(30, ((1 - v.y) / 2) * h)}px) translate(-50%, -100%)`;
    }
  }

  // ---------- 状态 ----------
  const state = { season: 'autumn', night: false, scope: 'full' };
  function apply() {
    const L = LOOK[state.season], night = state.night;
    paintTerrain(state.season);
    paintPlants(state.season);
    paintSky(night ? NIGHT_SKY[0] : L.sky[0], night ? NIGHT_SKY[1] : L.sky[1]);
    hemi.intensity = night ? 0.34 : 0.72;
    hemi.color.copy(lin(night ? '#7F95B8' : '#FFFFFF'));
    sun.intensity = night ? 0.22 : 0.95;
    sun.color.copy(lin(night ? '#9FB4D6' : '#FFF4E2'));
    sea.material.color.copy(lin(night ? '#1E3A4A' : state.season === 'winter' ? '#A9CBD6' : '#8FC3CF'));
    shallowMat.color.copy(lin(night ? '#2A5466' : state.season === 'winter' ? '#C7DFE6' : '#B2DFE3'));
    foamMat.opacity = night ? 0.22 : 0.52;
    ghGlassMat.emissiveIntensity = night ? 1.1 : 0.08;
    fallMat.color.copy(lin(night ? '#5E7386' : '#EAF6FA'));
    windowMat.emissiveIntensity = night ? 1.4 : 0;
    fireLight.intensity = night ? 2.2 : 0;
    stars.visible = night;
    for (const z of ZONES) mists[z.id].visible = state.scope === 'launch' && !LAUNCH.has(z.id);
    for (const l of labels) l.el.classList.toggle('locked', state.scope === 'launch' && !LAUNCH.has(l.z.id));
  }

  host.addEventListener('island:set', (e) => {
    const d = e.detail;
    if (d.season) state.season = d.season;
    if (d.time) state.night = d.time === 'night';
    if (d.scope) state.scope = d.scope;
    if (d.lang) nameLabels(d.lang);
    if (d.season || d.time || d.scope) apply();
    if (d.zone) focus(d.zone);
  });

  // ---------- 循环 ----------
  let visible = true, w = 0, h = 0, last = performance.now();
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(stage);
  function resize() {
    w = stage.clientWidth; h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  const start = framing('all');
  camera.position.copy(start.pos); controls.target.copy(start.target);
  host.dispatchEvent(new CustomEvent('island:ready', { detail: state }));
  apply();
  focus('all');
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible) return;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 1.4);
      const k = ease(tween.t);
      camera.position.lerpVectors(tween.fromPos, tween.to.pos, k);
      controls.target.lerpVectors(tween.fromTarget, tween.to.target, k);
      if (tween.t >= 1) tween = null;
    }
    if (!reduced) {
      flame.scale.y = 0.85 + Math.sin(now * 0.011) * 0.08 + Math.sin(now * 0.0237) * 0.07;
      clouds.rotation.y += dt * 0.01;
      const wave = 1 + Math.sin(now * 0.0014) * 0.007;
      foamRing.scale.set(wave, 1, wave);
    }
    controls.update();
    renderer.render(scene, camera);
    placeLabels(w, h);
    if (!host.classList.contains('live')) host.classList.add('live');
  }
  requestAnimationFrame(frame);
})();
