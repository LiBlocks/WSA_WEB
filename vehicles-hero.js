// The top of Vehicles & Programs: the craft's name huge behind it, the craft turning in front, a pane of glass in front of both.
// Pick a craft and the row of craft slides along. The 3D loads when the page is near, the rest of the craft when picked.
import * as THREE from 'three';
import { createStage, clamp, lerp, reduced } from './stage3d.js';
import { loadGlb } from './load-glb.js';

const root = document.getElementById('dp');
const stageHost = root.querySelector('.dp-stage'), word = root.querySelector('.dp-word'), line = root.querySelector('.dp-line');
const open = root.querySelector('.dp-open'), poster = root.querySelector('.dp-poster'), credit = root.querySelector('.dp-info p');
const status = root.querySelector('.dp-status');
const buttons = [...root.querySelectorAll('[data-craft]')];

const KSP = 'Kerbal Space Program parts (Squad and Take-Two Interactive)';
// text: said once in the pane; model: the file; tilt, turn: how it is first seen
const CRAFT = [
    { id: 'aegis', name: 'Aegis', open: 'Fly Aegis in 3D', model: 'models/aegis-mk17.glb.gz', poster: 'images/aegis-mk17/full.webp', turn: 0.5, tilt: 0.04,
      text: 'WSA\'s reusable booster family. An Aegis booster has now touched down on its landing pad.',
      credit: `Made from WSA's craft file with ${KSP}, ReStock and ReStock+, Station Parts Expansion Redux, Hullcam VDS, Airplane Plus, FreeIva, kOS and the Kerbal Reusability Expansion by EmbersArc. Unofficial fan content.` },
    { id: 'kgoss-1', name: 'KGOSS', open: 'See KGOSS-1', model: 'models/kgoss-1.glb.gz', poster: 'images/kgoss-1/full.webp', turn: 0.3, tilt: 0.42,
      text: 'The station in Kerbin orbit, built from separate launches. In the current save it has 38 crew aboard.',
      credit: `Made from WSA's save file with ${KSP}, ReStock and ReStock+, Station Parts Expansion Redux, FreeIva and RasterPropMonitor. Unofficial fan content.` },
    { id: 'astra-1', name: 'Astra', open: 'See Astra-1', model: 'models/astra-1.glb.gz', poster: 'images/astra-1/full.webp', turn: 0.6, tilt: 0.05, hide: ['Launcher', 'Fairing'],
      text: 'WSA\'s space telescope, about 561 km above Kerbin in the current save.',
      credit: `Made from WSA's craft file with ${KSP}, ReStock and ReStock+, Station Parts Expansion Redux, Hullcam VDS, Kerbal Telemetry, kOS and the Kerbal Reusability Expansion by EmbersArc. Unofficial fan content.` },
    { id: 'dawn-1', name: 'DAWN', open: 'See DAWN-1', model: 'models/dawn.glb.gz', poster: '', turn: 0.9, tilt: 0.3, lift: 1.3,
      text: 'The uncrewed rover that landed on Duna.',
      credit: `Made from WSA's craft file with ${KSP}, ReStock and ReStock+. Unofficial fan content.` },
];

const here = new Map();                 // id -> { group, x, ready }
let chosen = 0, previous = 0, spin = 0, flick = 0, drag = null, seen = 0, parallax = 0, three, camera, scene, failed = false;
const FIT = { tall: 10.5, wide: 17 };

/** The word, letter by letter, so a new name can arrive letter by letter. */
function setWord(text, animate) {
    word.replaceChildren(...[...text].map(ch => { const s = document.createElement('span'); s.textContent = ch; return s; }));
    word.setAttribute('data-name', text);
    fitWord();
    if (animate && !reduced.matches && word.firstChild?.animate) {
        [...word.children].forEach((s, i) => s.animate(
            [{ transform: 'translateY(38%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 650, delay: i * 45, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' }));
    }
}
/** Large enough to span most of the width, but never taller than the sky. */
function fitWord() {
    word.style.fontSize = '100px';
    const w = word.scrollWidth || 1, narrow = root.clientWidth < 761;
    const size = Math.min(100 * root.clientWidth * (narrow ? 0.96 : 0.88) / w, root.clientHeight * (narrow ? 0.34 : 0.52));
    word.style.fontSize = `${size.toFixed(1)}px`;
}

function choose(i) {
    previous = chosen; chosen = i;
    const c = CRAFT[i];
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    setWord(c.name, true);
    line.textContent = c.text;
    open.textContent = c.open; open.dataset.openVehicle = c.id;
    credit.textContent = c.credit;
    if (c.poster) { poster.src = c.poster; poster.hidden = false; } else poster.hidden = true;
    spin = 0; flick = 0;
    load(i);
    three?.kick();
}

/** A model, put in a group centred on its middle and sized so its tall side or its wide side fills the same room. */
async function load(i) {
    const c = CRAFT[i];
    if (!scene || here.has(c.id)) return;                   // before the stage is up, setup() asks for the chosen one
    const entry = { group: null, x: 0, ready: false };
    here.set(c.id, entry);
    try {
        const gltf = await loadGlb(c.model);
        for (const n of c.hide || []) gltf.scene.getObjectByName(n)?.removeFromParent();
        dress(c, entry, gltf.scene);
    } catch { here.delete(c.id); if (i === chosen) fall(); }
}
function dress(c, entry, model) {
    model.traverse(o => {
        if (!o.isMesh) return;
        for (const m of [].concat(o.material)) { m.metalness = Math.min(m.metalness, 0.25); m.roughness = Math.max(m.roughness, 0.45); }
    });
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    model.position.sub(mid);
    const inner = new THREE.Group(), group = new THREE.Group();
    inner.add(model); group.add(inner);
    group.scale.setScalar(Math.min(FIT.tall / size.y, FIT.wide / Math.max(size.x, size.z)));
    inner.rotation.x = c.tilt; group.rotation.y = c.turn; inner.position.y = c.lift || 0;
    group.visible = false;
    scene.add(group);
    Object.assign(entry, { group, inner, ready: true });
    entry.x = CRAFT.indexOf(c) < chosen ? -40 : 40;
    if (CRAFT[chosen] === c) { root.classList.add('dp-live'); status.textContent = ''; three.kick(); }
}
const fall = () => { failed = true; root.classList.remove('dp-live'); status.textContent = ''; };

// ---------- turning it by hand ----------
stageHost.addEventListener('pointerdown', e => {
    if (e.button) return;
    drag = { x: e.clientX, id: e.pointerId, moved: false }; flick = 0;
    stageHost.setPointerCapture(e.pointerId); stageHost.classList.add('is-dragging');
});
stageHost.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') parallax = e.clientX / innerWidth - 0.5;
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved = true;
    spin += dx * 0.009; flick = dx * 0.009 * 60; three?.kick();
});
const release = e => { if (drag && e.pointerId === drag.id) { drag = null; stageHost.classList.remove('is-dragging'); three?.kick(); } };
stageHost.addEventListener('pointerup', release); stageHost.addEventListener('pointercancel', release);

buttons.forEach((b, i) => {
    b.addEventListener('click', () => { if (i !== chosen) choose(i); });
    const warm = () => load(i);                  // the model is on its way before the click lands
    b.addEventListener('pointerenter', warm); b.addEventListener('focus', warm);
});

// ---------- the 3D stage ----------
function setup(ctx) {
    scene = ctx.scene; camera = ctx.camera;
    const first = CRAFT[0], entry = { group: null, x: 0, ready: false };
    here.set(first.id, entry);
    dress(first, entry, ctx.model);
    // createStage put the model in the scene itself: the group owns it now
    entry.group.visible = true; entry.x = 0;
    if (chosen) { entry.x = chosen > 0 ? -40 : 40; }
    load(chosen);
    seen = performance.now();
}

function frame(dt) {
    const size = three.size(), aspect = size.w / size.h, fov = THREE.MathUtils.degToRad(camera.fov);
    // far enough to fit the tall side (about 58% of the height) and, on a phone, the wide side too
    const dist = Math.max(FIT.tall / 2 / (Math.tan(fov / 2) * 0.58), FIT.wide / 2 / (Math.tan(fov / 2) * aspect * 0.92));
    camera.position.set(parallax * 1.2, 1.1, dist); camera.lookAt(0, aspect < 0.9 ? -0.4 : 0.4, 0);
    let busy = !!drag || Math.abs(flick) > 0.02;
    spin += flick * dt; flick *= Math.pow(0.04, dt);
    for (const [id, e] of here) {
        if (!e.ready) continue;
        const i = CRAFT.findIndex(c => c.id === id), goal = (i - chosen) * 42, ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 5.5);
        e.x = lerp(e.x, goal, ease);
        if (Math.abs(e.x - goal) > 0.02) busy = true; else e.x = goal;
        e.group.visible = Math.abs(e.x) < 40;
        e.group.position.set(e.x, 0, 0);
        const idle = reduced.matches || i !== chosen ? 0 : dt * 0.22;
        e.group.rotation.y += idle + (i === chosen ? 0 : 0);
        if (i === chosen && spin) { e.group.rotation.y += spin; spin = 0; }
        if (i === chosen && !reduced.matches) busy = true;                 // it keeps turning
    }
    word.style.transform = `translate(calc(-50% + ${(-parallax * 28).toFixed(1)}px), -50%)`;
    return busy;
}

three = createStage(stageHost, {
    url: CRAFT[0].model, setup, frame, fps: 30,
    say: t => { status.textContent = t; },
    fail: fall,
});
setWord(CRAFT[0].name, false);
new ResizeObserver(fitWord).observe(root);
document.fonts?.ready.then(fitWord);
buttons[0].setAttribute('aria-pressed', 'true');
