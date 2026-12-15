// Concept A: the whole site is one sky. A slider moves through WSA's history; buttons fly you to a place (no page loads).
import { THREE, V, stage, stars, planet, model, flag, reduced } from './kit.js';

const canvas = document.getElementById('tm-canvas'), view = stage(canvas, { fov: 42 }), { scene, camera } = view;
stars(scene);
const data = window.WSA, steps = data.MILESTONES, stageName = id => data.STAGES.find(s => s.id === id)?.title || '';

// a toy layout, not to scale
const WORLDS = { kerbin: [V(0, 0, 0), 10], mun: [V(34, 5, -14), 2.8], minmus: [V(-44, 12, -34), 1.8], duna: [V(70, -8, -100), 6] };
const clouds = [];
for (const [id, [at, r]] of Object.entries(WORLDS)) {
    const w = planet(id, r); w.group.position.copy(at); scene.add(w.group); clouds.push(w.uniforms.uClouds);
}

// standing on a world: a holder whose "up" points out of the ground
function stand(world, dir, object, parent = scene) {
    const [at, r] = WORLDS[world], up = dir.clone().normalize(), holder = new THREE.Group();
    holder.position.copy(at).addScaledVector(up, r * 0.995); holder.quaternion.setFromUnitVectors(V(0, 1, 0), up); holder.add(object); parent.add(holder);
    return holder;
}
const PAD = V(0.22, 0.5, 0.84).normalize(), KGOSS = V(-12.5, 6, 8.5), ASTRA = V(13, 7.5, 6), LINK = V(30, 8.5, -9), SSTO = V(8.5, -4.5, 11.5);
const ring = (centre, r, color) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.0018, 6, 220), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false }));
    m.position.copy(centre); m.rotation.x = Math.PI / 2 - 0.35; scene.add(m); return m;
};

// each thing appears at the milestone that first records it
const index = id => steps.findIndex(s => s.id === id), things = [], modules = [];
const thing = (from, object) => { things.push({ from: index(from), object, born: 0 }); object.visible = false; return object; };
thing('astra-1', ring(V(0, 0, 0), ASTRA.length(), 0x8fd0ff));
thing('kgoss-assembly', ring(V(0, 0, 0), KGOSS.length(), 0xffa860));

const relay = new THREE.Group(); {
    const metal = new THREE.MeshStandardMaterial({ color: 0xc8cedd, roughness: 0.5 });
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, 0.9), metal); dish.material.side = THREE.DoubleSide; dish.rotation.x = -1.2;
    relay.add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), metal), dish); relay.position.copy(LINK); scene.add(relay);
}
thing('lunalink-1', relay);
for (const [from, world, dir] of [['fammok-1', 'mun', V(0.2, 0.7, 0.7)], ['fammok-2', 'minmus', V(0.3, 0.75, 0.6)], ['fammok-2', 'duna', V(-0.25, 0.65, 0.72)]]) thing(from, stand(world, dir, flag(world === 'duna' ? 1.5 : 0.9)));
thing('minmus-firework', stand('minmus', V(-0.35, 0.7, 0.62), flag(0.9, 0x7fe0b0)));

const late = (from, url, size, place, opts) => {
    const holder = thing(from, new THREE.Group()); scene.add(holder);
    model(url, size, opts).then(m => { place(holder, m); }).catch(() => {});
    return holder;
};
late('aegis-early', 'models/aegis-mk17.glb.gz', 3.2, (h, m) => stand('kerbin', PAD, m.object, h), { stand: true });
late('kgoss-assembly', 'models/kgoss-1.glb.gz', 7, (h, m) => {
    h.add(m.object); h.position.copy(KGOSS);
    for (let i = 0; i < 5; i++) { const o = m.root.getObjectByName('Module' + i); if (o) modules[i] = o; }
});
late('astra-1', 'models/astra-1.glb.gz', 3, (h, m) => { h.add(m.object); h.position.copy(ASTRA); }, { hide: ['Launcher', 'Fairing'] });
late('dawn-1', 'mockups/lab/dawn.glb.gz', 1.4, (h, m) => stand('duna', V(0.28, 0.6, 0.75), m.object, h), { stand: true });
late('ssto-orbit', 'models/ssto.glb.gz', 2.6, (h, m) => { h.add(m.object); h.position.copy(SSTO); m.object.rotation.set(0.25, 1.1, 0.2); });
// where the camera goes: [centre, distance, direction]
const AT = {
    home: [V(0, 0, 0), 44, V(0.12, 0.28, 1)],
    pad: [PAD.clone().multiplyScalar(11.5), 11.5, V(0, 1, 0).cross(PAD).normalize().addScaledVector(PAD, 0.28).negate().addScaledVector(PAD, 0.56), PAD],
    kgoss: [KGOSS, 13, V(-0.35, 0.2, 1)],
    astra: [ASTRA, 8, V(0.45, 0.15, 1)],
    mun: [WORLDS.mun[0], 12, V(-0.1, 0.35, 1)],
    minmus: [WORLDS.minmus[0], 9, V(0.2, 0.35, 1)],
    duna: [WORLDS.duna[0], 23, V(0.05, 0.3, 1)],
    ssto: [SSTO, 8, V(0.5, 0.05, 1)],
    all: [V(12, 0, -30), 190, V(0.1, 0.55, 1)],
};
const FOCUS = { 'kgoss-assembly': 'kgoss', 'kgoss-fuel': 'kgoss', 'kgoss-3': 'kgoss', 'astra-1': 'astra', 'lunalink-1': 'mun', 'fammok-1': 'mun', 'fammok-2': 'duna', 'silver-bridge': 'mun', 'fammok-3': 'duna', odysseus: 'duna', 'minmus-firework': 'minmus', 'project-kepler': 'all', 'dawn-1': 'duna', 'ssto-orbit': 'ssto' };

const $ = id => document.getElementById(id), range = $('tm-range');
range.max = steps.length - 1;
let step = 0, focus = AT.home, playing = 0;
function panel(title, meta, text, href, label) {
    $('tm-title').textContent = title; $('tm-meta').textContent = meta; $('tm-text').textContent = text;
    $('tm-link').hidden = !href; if (href) { $('tm-link').href = href; $('tm-link').textContent = label; }
}
function show(i) {
    step = i; range.value = i;
    const s = steps[i];
    focus = AT[FOCUS[s.id] || 'pad'];
    panel(s.title, `${i + 1} of ${steps.length}, ${stageName(s.stage)}`, s.description, s.href, s.linkLabel || 'Open the record');
    for (const b of document.querySelectorAll('[data-fly]')) b.setAttribute('aria-pressed', 'false');
}
const PLACES = {
    home: ['Woody Space Agency', 'The whole site as one sky', 'Each menu item flies the camera to a place and opens a glass panel beside it. Nothing reloads.', 'index.html', 'Today’s home page'],
    pad: ['Vehicles', 'At the launch pad', 'The Hangar opens here: walk the craft lined up on the pad.', 'vehicles-programs.html', 'Today’s Vehicles page'],
    kgoss: ['KGOSS-1', 'In Kerbin orbit', data.VEHICLES.find(v => v.id === 'kgoss-1')?.summary || '', 'kgoss.html', 'Today’s station page'],
    mun: ['Missions', 'Out at the Mun', 'Mission records open beside the world where they happened.', 'missions-archive.html', 'Today’s Missions page'],
    duna: ['Duna', 'The furthest WSA has landed', 'Flags and the rover mark what reached the ground here.', 'mission-map.html', 'Today’s Mission Map'],
};
for (const b of document.querySelectorAll('[data-fly]')) b.addEventListener('click', () => {
    const id = b.dataset.fly, [t, m, x, href, label] = PLACES[id];
    stop(); focus = AT[id]; range.value = step = steps.length - 1;
    panel(t, m, x, href, label);
    for (const o of document.querySelectorAll('[data-fly]')) o.setAttribute('aria-pressed', String(o === b));
});
function stop() { clearInterval(playing); playing = 0; $('tm-play').textContent = 'Play history'; }
$('tm-play').addEventListener('click', () => {
    if (playing) return stop();
    if (step >= steps.length - 1) show(0);
    $('tm-play').textContent = 'Pause';
    playing = setInterval(() => step >= steps.length - 1 ? stop() : show(step + 1), 2600);
});
range.addEventListener('input', () => { stop(); show(+range.value); });
$('tm-prev').addEventListener('click', () => { stop(); show(Math.max(0, step - 1)); });
$('tm-next').addEventListener('click', () => { stop(); show(Math.min(steps.length - 1, step + 1)); });

const UP = V(0, 1, 0), target = V(0, 0, 0), eye = V(0, 40, 90), goal = V(0, 0, 0);
show(Math.max(0, Math.min(steps.length - 1, +new URLSearchParams(location.search).get('at') || 0)));
view.run((dt, time) => {
    const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 2.6);
    const narrow = camera.aspect < 0.9, [centre, dist, dir, up] = focus;
    camera.up.lerp(up || UP, k).normalize();                 // on the pad, "up" is away from the ground
    target.lerp(centre, k);
    goal.copy(dir).normalize().multiplyScalar(dist * (narrow ? 1.55 : 1)).add(centre);
    eye.lerp(goal, k);
    camera.position.copy(eye); camera.lookAt(target);
    // the panel sits on the right on a wide screen, along the bottom on a phone: keep the subject clear of it
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w, h, narrow ? 0 : w * 0.16, narrow ? h * 0.17 : h * 0.06, w, h);
    for (const t of things) {
        const on = step >= t.from;
        if (on !== t.object.visible) { t.object.visible = on; t.born = time; }
    }
    for (const c of clouds) c.value = reduced.matches ? 0 : time * 0.006;
    const fuel = step >= index('kgoss-fuel');
    if (modules[4]) modules[4].visible = fuel;
    if (!reduced.matches) relay.rotation.y = time * 0.3;
});
