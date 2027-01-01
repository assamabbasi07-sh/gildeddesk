// Illustrative 3D floor: drag to turn, pick a space to highlight it. The layout is not the real floor plan.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

// x, z = centre of the zone on a 12 x 8 floor; w, d = size
const ROOMS = [
  { name: 'Private Offices', x: -3.9, z: -2.1, w: 3.8, d: 3.4, info: 'Lockable suites for about 2 to 12+ people. From PKR 45,000 per seat per month.' },
  { name: 'Meeting Room', x: 0.2, z: -2.1, w: 3.8, d: 3.4, info: 'About 6 to 14 seats, by the hour or half day. From PKR 3,000 per hour.' },
  { name: 'Lounge', x: 4.1, z: -2.1, w: 3.4, d: 3.4, info: 'Coffee, refreshments and a place to step away from the desk.' },
  { name: 'Dedicated Desks', x: -2.9, z: 2.0, w: 5.8, d: 3.6, info: 'The same desk reserved for you. From PKR 32,000 per month.' },
  { name: 'Hot Desks', x: 3.1, z: 2.0, w: 5.4, d: 3.6, info: 'Take any open seat. From PKR 22,000 per month, or PKR 2,000 for a day.' }
];

const root = document.querySelector('[data-floor]');
const stage = root?.querySelector('.floor__stage');
const picks = root?.querySelector('.floor__picks');
const info = root?.querySelector('.floor__info');
let active = -1, onPick = () => {};

const select = (i) => {
  active = i;
  [...picks.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  info.textContent = ROOMS[i].info;
  onPick(i);
};

if (root) {
  ROOMS.forEach((room, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = room.name;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => select(i));
    picks.append(b);
  });
  // load three.js only when the section is close
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    build().catch(() => { stage.hidden = true; }); // no WebGL or no network: list still works
  }, { rootMargin: '400px' });
  near.observe(root);
}

async function build() {
  const THREE = await import(THREE_URL);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(0, 12, 13);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.8);
  sun.position.set(5, 10, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  scene.add(sun);

  const floor = new THREE.Group();
  scene.add(floor);
  const materials = new Map();
  const mat = (color, extra) => {
    const key = color + JSON.stringify(extra || {});
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
    return materials.get(key);
  };
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, w, h, d, color, x, y, z, extra) => add(parent, new THREE.BoxGeometry(w, h, d), mat(color, extra), x, y, z);
  const disc = (parent, r, h, color, x, y, z) => add(parent, new THREE.CylinderGeometry(r, r, h, 24), mat(color), x, y, z);

  const WOOD = 0xb98b52, DARK = 0x3d2d0f, GOLD = 0xa87d2a, CREAM = 0xf2ead8, GREEN = 0x5f7a4d;
  const glass = { transparent: true, opacity: 0.28 };
  const chair = (g, x, z, facing) => { // facing: 1 = backrest towards +z
    disc(g, 0.22, 0.1, DARK, x, 0.42, z);
    disc(g, 0.04, 0.34, DARK, x, 0.22, z);
    box(g, 0.4, 0.45, 0.08, DARK, x, 0.7, z + 0.2 * facing);
  };
  const table = (g, w, d, x, z) => {
    box(g, w, 0.09, d, WOOD, x, 0.75, z);
    [-1, 1].forEach((sx) => box(g, 0.08, 0.72, d * 0.8, DARK, x + sx * (w / 2 - 0.12), 0.36, z));
  };
  const plant = (g, x, z) => {
    disc(g, 0.2, 0.35, CREAM, x, 0.18, z);
    add(g, new THREE.IcosahedronGeometry(0.32, 1), mat(GREEN), x, 0.64, z);
  };

  box(floor, 12.4, 0.3, 8.4, 0xd9caa6, 0, -0.16, 0);
  box(floor, 12.4, 0.9, 0.12, CREAM, 0, 0.45, -4.16);
  box(floor, 0.12, 0.9, 8.4, CREAM, -6.16, 0.45, 0);

  const zones = ROOMS.map((room, i) => {
    const g = new THREE.Group();
    g.position.set(room.x, 0, room.z);
    floor.add(g);
    const rug = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 1 });
    add(g, new THREE.BoxGeometry(room.w, 0.04, room.d), rug, 0, 0.02, 0);

    if (i === 0) { // two glazed offices
      [-0.95, 0.95].forEach((x) => { table(g, 1.2, 0.7, x, -0.5); chair(g, x, 0.25, 1); box(g, 0.5, 0.32, 0.05, DARK, x, 1, -0.6); });
      [-1.9, 0, 1.9].forEach((x) => box(g, 0.05, 1.1, 2.6, GOLD, x, 0.55, -0.4, glass));
    } else if (i === 1) {
      table(g, 2.4, 1.1, 0, 0);
      [-0.8, 0, 0.8].forEach((x) => { chair(g, x, -0.85, -1); chair(g, x, 0.85, 1); });
      box(g, 1.5, 0.8, 0.08, DARK, 0, 1.15, -1.65);
      [-1.9, 1.9].forEach((x) => box(g, 0.05, 1.1, 3.4, GOLD, x, 0.55, 0, glass));
    } else if (i === 2) {
      box(g, 2.2, 0.4, 0.8, GOLD, 0, 0.25, -1.1);
      box(g, 2.2, 0.5, 0.22, GOLD, 0, 0.65, -1.45);
      disc(g, 0.55, 0.08, WOOD, 0, 0.42, 0.1);
      disc(g, 0.08, 0.4, DARK, 0, 0.2, 0.1);
      chair(g, -1.1, 0.3, 1);
      plant(g, 1.3, 1.2);
      plant(g, -1.3, -1.2);
    } else if (i === 3) {
      [-1.8, 0, 1.8].forEach((x) => [-0.8, 0.8].forEach((z) => {
        table(g, 1.4, 0.7, x, z); box(g, 0.5, 0.32, 0.05, DARK, x, 1, z - 0.15); chair(g, x, z + 0.65, 1);
      }));
    } else {
      [-0.8, 0.8].forEach((z) => {
        table(g, 4, 0.75, -0.3, z);
        [-1.7, -0.75, 0.2, 1.15].forEach((x) => chair(g, x, z + 0.65, 1));
      });
      plant(g, 2.3, 1.3);
    }

    const tag = document.createElement('span');
    tag.className = 'floor__tag';
    tag.textContent = room.name;
    stage.append(tag);
    return { g, rug, tag };
  });

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let turn = -0.5, aim = -0.5, dragX = null, touched = false, visible = true, raf = 0, width = 0, height = 0;
  const point = new THREE.Vector3();

  function frame(time) {
    raf = 0;
    const idle = !touched && !still.matches;
    if (idle) aim = -0.5 + Math.sin(time / 3500) * 0.28;
    turn = still.matches ? aim : turn + (aim - turn) * 0.1;
    floor.rotation.y = turn;
    let moving = idle || Math.abs(aim - turn) > 0.001;
    zones.forEach((zone, i) => {
      const lift = i === active ? 0.35 : 0;
      zone.g.position.y = still.matches ? lift : zone.g.position.y + (lift - zone.g.position.y) * 0.15;
      if (Math.abs(lift - zone.g.position.y) > 0.002) moving = true;
    });
    floor.updateMatrixWorld();
    zones.forEach((zone) => {
      zone.g.localToWorld(point.set(0, 1.5, 0)).project(camera);
      zone.tag.style.left = (point.x + 1) / 2 * width + 'px';
      zone.tag.style.top = (1 - point.y) / 2 * height + 'px';
    });
    renderer.render(scene, camera);
    if (moving && visible) draw();
  }
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    // fit the floor's 15-unit diagonal on narrow screens and its depth on wide ones
    const span = Math.max(14.6, 9.6 * width / height), tall = span * height / width;
    Object.assign(camera, { left: -span / 2, right: span / 2, top: tall / 2, bottom: -tall / 2 });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    draw();
  }

  onPick = (i) => {
    touched = true;
    zones.forEach((z, n) => { z.rug.color.setHex(n === i ? 0xd3ad60 : CREAM); z.tag.classList.toggle('is-active', n === i); });
    draw();
  };
  stage.addEventListener('pointerdown', (e) => { dragX = e.clientX; touched = true; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    aim += (e.clientX - dragX) * 0.008;
    dragX = e.clientX;
    draw();
  });
  ['pointerup', 'pointercancel'].forEach((type) => stage.addEventListener(type, () => { dragX = null; }));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) draw(); }).observe(stage);
  new ResizeObserver(resize).observe(stage);
  if (active >= 0) onPick(active);
}
