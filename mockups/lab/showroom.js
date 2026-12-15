// Experiment: one craft, big and live, or the same craft as a flat drawing sheet.
// The line art and bp.json in mockups/lab/bp/ are orthographic renders of the same model files.
import * as THREE from 'three';
import { createStage, clamp, smooth, reduced } from '../../stage3d.js';

const CRAFT = [
    { id: 'aegis', tab: 'Aegis', name: 'Aegis', url: 'models/aegis-mk17.glb.gz', poster: 'images/aegis-mk17/full.webp', el: 0.08, az: 0.6,
      sheet: { title: 'Aegis Mk1.7', dims: { front: 'wh', side: 'w' }, part: ['front', 'SideBoosterA', 'h', 'Booster'],
        facts: [['Mass at launch', '608.6 t'], ['Parts', '115'], ['Stages', '3']], note: 'As on the pad, legs stowed. Struts, fuel lines and launch clamps are not drawn.' },
      line: 'Mk1.7, the newest Aegis to fly. Drag to turn it.', calls: [
        { h: '2 side boosters', p: 'Not recovered yet. Planned for Mark II.', node: 'SideBoosterB', side: 1 },
        { h: '8 flaps', p: 'They turn right over to fly it home.', clip: 'FlapsFlip', side: -1 },
        { h: '4 landing legs', p: 'AutoLand V2.3 has landed it on its pad.', clip: 'LegsDeploy', side: 1 },
        { h: 'Catch hinges', p: 'A concept. No catch has flown yet.', clip: 'HingesOut', side: -1 }] },
    { id: 'kgoss-1', tab: 'KGOSS-1', name: 'KGOSS-1', url: 'models/kgoss-1.glb.gz', poster: 'images/kgoss-1/full.webp', el: 0.3, az: 0.5, spin: 'Spin',
      sheet: { title: 'KGOSS-1', dims: { front: 'wh', side: 'w' }, part: ['top', 'Module3', 'w', 'Centrifuge'],
        facts: [['Orbit', '200 × 204 km'], ['Crew aboard', '38']], note: 'As saved, centrifuge stopped.' },
      line: 'The station in Kerbin orbit, about 200 × 204 km.', calls: [
        { h: '38 crew', p: 'Aboard the station now.', node: 'Module0', side: -1 },
        { h: 'Haven', p: 'The rescue capsule that stays docked.', node: 'Module2', side: 1 },
        { h: '43 t centrifuge', p: 'Turning at 35 degrees a second.', node: 'Module3', side: -1 },
        { h: '84 t fuel module', p: 'A second matching tank is planned.', node: 'Module4', side: 1 }] },
    { id: 'astra-1', tab: 'Astra-1', name: 'Astra-1', url: 'models/astra-1.glb.gz', poster: 'images/astra-1/deployed.webp', el: 0.2, az: 0.6,
      hide: ['Launcher', 'Fairing'], open: 'PayloadDeploy', line: 'The Kerbin Space Telescope.',
      sheet: { title: 'Astra-1', dims: { front: 'wh', side: 'w' },
        facts: [['Orbit', '561 × 562 km'], ['Launch mass, with rocket', '765.8 t'], ['Parts, with rocket', '141'], ['Stages', '6']], note: 'Telescope unfolded; rocket not drawn.' }, calls: [
        { h: '561 × 562 km', p: 'A near-circular orbit round Kerbin.', node: 'Payload', side: 1 },
        { h: 'It unfolds', p: 'Panels, dishes and doors.', clip: 'PayloadDeploy', side: -1 }] },
    { id: 'mk2-ssto', tab: 'Mk2 SSTO', name: 'SSTO', url: 'models/ssto.glb.gz', poster: 'mockups/lab/ssto.png', el: 0.5, az: 0.9,
      sheet: { title: 'Mk2 SSTO', dims: { top: 'wh', front: 'h' },
        facts: [['Mass', '44.1 t'], ['Parts', '87'], ['Stages', '4'], ['Engines', '4 RAPIER, 2 NERV, 1 ion']], note: 'The docking-test version. Landing gear is not drawn, so heights are without it.' },
      line: 'A spaceplane that goes to orbit without dropping anything.', calls: [
        { h: 'About 200 km', p: 'Its best flight reached KGOSS\'s orbit.', frac: [0, 0.5, 0.35], side: 1 },
        { h: '7 engines', p: '4 RAPIER, 2 NERV and a small ion engine on this docking-test version.', frac: [0, 0, -0.4], side: -1 },
        { h: 'Docking aborted', p: 'The centrifuge was too close a risk. It landed at KSC.', frac: [0.35, 0, 0], side: -1 }] },
];

CRAFT.splice(1, 0, { id: 'skyhook', tab: 'SkyHook', name: 'SkyHook', url: 'models/skyhook-dev.glb.gz', only: 'skyhook1', poster: 'images/skyhook/full.webp', el: 0.16, az: 0.75,
    sheet: { title: 'SkyHook-1', dims: { front: 'wh', side: 'w' }, facts: [['Mass', '1129.1 t'], ['Parts', '187'], ['Status', 'In development']], note: 'Loose struts are not drawn.' },
    line: 'The booster catching arms. SkyHook-1 is in development.', calls: [
        { h: 'Soft catch', p: 'Springy arms let the booster slide down slowly.', frac: [0, 0.42, 0.3], side: -1 },
        { h: 'Not flown yet', p: 'No catch has been demonstrated.', frac: [0, -0.2, 0], side: 1 }] });

const root = document.querySelector('.sr');
const host = root.querySelector('.sr-stage'), svg = root.querySelector('.sr-lines'), calls = root.querySelector('.sr-calls');
const paper = root.querySelector('.sr-drawing'), sheet = root.querySelector('.sr-sheet'), title = root.querySelector('.sr-title');
const modes = [...root.querySelectorAll('.sr-mode button')], open = root.querySelector('.sr-open'), development = root.querySelector('.sr-dev');
const picker = root.querySelector('.sr-picker');
const narrow = matchMedia('(max-width: 760px)');
const drawings = fetch('mockups/lab/bp/bp.json').then(r => r.json());
const NS = 'http://www.w3.org/2000/svg';

let stage, craft, cam, group, size3, mixer, actions = {}, anchors = [], yaw = 0, drag = null, covered = Infinity;

const el = (tag, attrs, to = svg, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; to.append(e); return e; };
const toScreen = (v, w, h) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; };

function fit(w, h) {
    const wide = Math.hypot(size3.x, size3.z) * 0.86, t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), phone = narrow.matches;
    const d = Math.max(size3.y / 2 / t / (phone ? 0.52 : 0.68), wide / 2 / (t * cam.aspect) / (phone ? 0.84 : 0.46)) + wide / 3;
    cam.position.set(0, Math.sin(craft.el) * d, Math.cos(craft.el) * d); cam.lookAt(0, 0, 0);
    // the words sit top left, so the craft sits a little right and low; on a phone, under the words
    cam.setViewOffset(w, h, phone ? 0 : -w * 0.04, phone ? -h * 0.14 : -h * 0.01, w, h);
    cam.updateMatrixWorld();
}

function overlay() {
    const { w, h } = stage.size();
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.replaceChildren();
    const boxes = [...calls.children], phone = narrow.matches;
    // two columns of notes, kept apart, each joined to its part
    for (const side of [-1, 1]) {
        const col = anchors.map((a, i) => ({ a, i })).filter(c => craft.calls[c.i].side === side)
            .map(c => ({ ...c, at: toScreen(group.localToWorld(c.a.clone()), w, h) })).sort((p, q) => p.at[1] - q.at[1]);
        const head = root.querySelector('.sr-head').offsetTop + root.querySelector('.sr-head').offsetHeight;
        let last = side < 0 ? head - 80 : 90;
        for (const c of col) {
            const x = w / 2 + (side < 0 ? -Math.min(w * 0.3, 430) - 190 : Math.min(w * 0.27, 390)) + (phone ? 0 : w * 0.02);
            const y = Math.max(last + 110, Math.min(h - 250, c.at[1] - 30));
            last = y;
            if (phone) { el('circle', { cx: c.at[0], cy: c.at[1], r: 4 }); continue; }
            const left = side < 0 ? Math.max(x, 40) : Math.min(x, w - 250);
            boxes[c.i].style.left = left + 'px'; boxes[c.i].style.top = y + 'px';
            el('path', { d: `M${side < 0 ? left + 190 : left} ${y} L${c.at[0]} ${c.at[1]}` });
            el('circle', { cx: c.at[0], cy: c.at[1], r: 3.5 });
        }
    }
}

// ---- the drawing sheet: flat views at one scale, with dimension lines measured from the model ----
const VIEW = { front: 'Front view', side: 'Side view', top: 'Top view' };
const LAYOUTS = [[['front'], ['side'], ['top']], [['front'], ['side', 'top']], [['front', 'top'], ['side']], [['top'], ['front', 'side']], [['front', 'side', 'top']]];
const m = v => `${v.toFixed(1)} m`;

function dimension(across, a, b, at, from, text) {      // from a to b, on the line at `at`; extension lines start at `from`
    const p = (u, v) => across ? `${u} ${v}` : `${v} ${u}`, over = at > from ? 6 : -6;
    el('path', { class: 'ext', d: `M${p(a, from)}L${p(a, at + over)} M${p(b, from)}L${p(b, at + over)}` }, sheet);
    el('path', { d: `M${p(a, at)}L${p(b, at)}`, 'marker-start': 'url(#arrow)', 'marker-end': 'url(#arrow)' }, sheet);
    const mid = (a + b) / 2;
    el('text', across ? { x: mid, y: at - 5 } : { x: at - 5, y: mid, transform: `rotate(-90 ${at - 5} ${mid})` }, sheet, text);
}

async function plot() {
    const c = craft, data = (await drawings)[c.id];
    if (c !== craft) return;
    const w = paper.clientWidth, h = paper.clientHeight, phone = narrow.matches, head = root.querySelector('.sr-head');
    const headRight = head.offsetLeft + Math.max(root.querySelector('.sr-name').scrollWidth, root.querySelector('.sr-actions').offsetWidth);
    title.replaceChildren(Object.assign(document.createElement('b'), { textContent: c.sheet.title }), document.createElement('dl'), document.createElement('p'));
    for (const [k, v] of c.sheet.facts) title.children[1].append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
    title.children[2].textContent = `${c.sheet.note} Sizes are measured on the drawn model (KSP 1.12.5).`;
    const area = phone ? { x: 14, y: head.offsetTop + head.offsetHeight + 16, x1: w - 14, y1: h - title.offsetHeight - 30 }
        : { x: Math.max(headRight + 30, title.offsetLeft + title.offsetWidth + 30), y: 34, x1: w - 34, y1: h - 116 };
    const aw = area.x1 - area.x, ah = area.y1 - area.y - 34;            // the last 34 px hold the scale bar
    const part = c.sheet.part && { view: c.sheet.part[0], name: c.sheet.part[1], axis: c.sheet.part[2], label: c.sheet.part[3] };
    const room = col => ({ left: 30, right: part?.axis === 'h' && col.includes(part.view) ? 26 : 8, top: n => part?.axis === 'w' && part.view === n ? 24 : 4, under: 46 });

    // the arrangement that draws the craft biggest wins
    let best = null;
    for (const cols of LAYOUTS) {
        const sides = cols.reduce((t, col) => t + room(col).left + room(col).right, 0);
        let s = (aw - sides) / cols.reduce((t, col) => t + Math.max(...col.map(n => data.views[n].w)), 0);
        for (const col of cols) s = Math.min(s, (ah - col.reduce((t, n) => t + room(col).top(n) + room(col).under, 0)) / col.reduce((t, n) => t + data.views[n].h, 0));
        if (!best || s > best.s) best = { s, cols };
    }
    const { s, cols } = best;

    sheet.setAttribute('viewBox', `0 0 ${w} ${h}`);
    sheet.replaceChildren();
    const arrow = el('marker', { id: 'arrow', viewBox: '0 0 8 8', refX: 8, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, el('defs', {}, sheet));
    el('path', { d: 'M0 1L8 4L0 7z', style: 'fill: var(--bp-ink); stroke: none' }, arrow);
    el('rect', { class: 'frame', x: 8, y: 8, width: w - 16, height: h - 16 }, sheet);

    const wide = col => room(col).left + Math.max(...col.map(n => data.views[n].w)) * s + room(col).right;
    let x = area.x + (aw - cols.reduce((t, col) => t + wide(col), 0)) / 2;
    for (const col of cols) {
        const r = room(col), tall = col.reduce((t, n) => t + r.top(n) + data.views[n].h * s + r.under, 0);
        let y = area.y + (ah - tall) / 2;
        for (const n of col) {
            const v = data.views[n], vw = v.w * s, vh = v.h * s, pad = v.pad / data.ppm * s, dims = c.sheet.dims[n] || '';
            const left = x + r.left + (wide(col) - r.left - r.right - vw) / 2;
            y += r.top(n);
            el('image', { href: `mockups/lab/bp/${c.id}-${n}.png`, x: left - pad, y: y - pad, width: v.W / data.ppm * s, height: v.H / data.ppm * s, preserveAspectRatio: 'none' }, sheet);
            if (dims.includes('w')) dimension(true, left, left + vw, y + vh + 22, y + vh + 3, m(v.w));
            if (dims.includes('h')) dimension(false, y, y + vh, left - 16, left - 3, m(v.h));
            if (part?.view === n) {
                const [x0, y0, x1, y1] = v.parts[part.name];
                if (part.axis === 'h') dimension(false, y + y0 * s, y + y1 * s, left + vw + 22, left + x1 * s + 3, `${part.label} ${m(y1 - y0)}`);
                else dimension(true, left + x0 * s, left + x1 * s, y - 10, y + y0 * s - 3, `${part.label} ${m(x1 - x0)}`);
            }
            el('text', { class: 'view', x: left + vw / 2, y: y + vh + 40 }, sheet, VIEW[n]);
            y += vh + r.under;
        }
        x += wide(col);
    }
    // a scale bar stays true however big the screen is
    const step = [20, 10, 5, 2, 1].find(v => v * s <= 140) || 1, len = step * s, bx = area.x + aw / 2 - len / 2, by = area.y1 - 18;
    el('path', { d: `M${bx} ${by}h${len}v6h${-len}z` }, sheet);
    el('rect', { x: bx, y: by, width: len / 2, height: 6, style: 'fill: var(--bp-ink); stroke: none' }, sheet);
    el('text', { x: bx - 10, y: by + 7 }, sheet, '0');
    el('text', { x: bx + len + 22, y: by + 7 }, sheet, `${step} m`);
    const sizes = Object.entries(data.views).map(([n, v]) => `${VIEW[n]} ${m(v.w)} by ${m(v.h)}`).join('; ');
    sheet.setAttribute('aria-label', `Line drawing of ${c.sheet.title}. ${sizes}.`);
}

function draw(on) {
    root.classList.toggle('blueprint', on);
    root.classList.add('wiping'); setTimeout(() => root.classList.remove('wiping'), 1200);
    covered = on ? performance.now() + 1300 : Infinity;
    paper.inert = !on; paper.setAttribute('aria-hidden', String(!on));
    modes.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mode === '0') === on)));
    if (on) plot();
    stage?.kick();
}

function setup({ gltf, model, scene, camera, renderer }) {
    cam = camera;
    const q = new URLSearchParams(location.search);
    for (const n of craft.hide || []) model.getObjectByName(n).removeFromParent();
    // the development model holds every version: keep the one on show
    if (craft.only) model.children.filter(o => o.userData.version && o.userData.version !== craft.only).forEach(o => o.removeFromParent());
    mixer = new THREE.AnimationMixer(model); actions = {};
    for (const clip of gltf.animations) {
        const a = mixer.clipAction(clip); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true;
        actions[clip.name] = a;
    }
    if (craft.open) { const a = actions[craft.open]; a.play(); a.time = a.getClip().duration; a.paused = true; }
    mixer.update(0); scene.updateMatrixWorld(true);

    const box = new THREE.Box3();
    model.traverse(o => { if (o.isMesh) box.expandByObject(o); });
    size3 = box.getSize(new THREE.Vector3());
    const mid = box.getCenter(new THREE.Vector3());
    group = new THREE.Group(); scene.add(group); group.add(model); model.position.sub(mid);
    scene.updateMatrixWorld(true);

    // where each note points: a named part, the first part its animation moves, or a spot in the bounding box
    anchors = craft.calls.map(c => {
        if (c.frac) return new THREE.Vector3(c.frac[0] * size3.x, c.frac[1] * size3.y, c.frac[2] * size3.z);
        let node = c.node && model.getObjectByName(c.node);
        if (!node && c.clip) node = model.getObjectByName(THREE.PropertyBinding.parseTrackName(actions[c.clip].getClip().tracks[0].name).nodeName);
        const b = new THREE.Box3().setFromObject(node || model);
        return b.getCenter(new THREE.Vector3());
    });

    if (craft.spin && actions[craft.spin] && !reduced.matches) actions[craft.spin].setLoop(THREE.LoopRepeat).play();
    yaw = q.has('az') ? +q.get('az') : craft.az;
}

function frame(dt) {
    const { w, h } = stage.size();
    if (!reduced.matches && !drag) yaw += dt * 0.1;
    group.rotation.y = yaw;
    mixer.update(dt);
    if (document.body.classList.contains('dialog-open') || performance.now() > covered) return false;      // nothing to see behind a pop-up or the sheet
    fit(w, h); group.updateMatrixWorld(true); overlay(); root.classList.add('ready');
    return !reduced.matches || Object.values(actions).some(a => a.isRunning());
}

function move(name, forward) {
    const a = actions[name];
    if (!a || name === craft.spin) return;
    a.paused = false; a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.enabled = true;
    a.timeScale = forward ? 1 : -1;
    a.play();
    stage.kick();
}

function show(c) {
    stage?.dispose(); root.classList.remove('ready'); craft = c; group = null; anchors = [];
    host.replaceChildren(); svg.replaceChildren();
    const status = document.createElement('p'); status.className = 'st-status'; status.setAttribute('role', 'status'); host.append(status);
    root.querySelector('.sr-name').textContent = c.name;
    root.querySelector('.sr-line').textContent = c.line;
    const v = window.WSA?.VEHICLES.find(x => x.id === c.id);
    open.textContent = !v?.story ? 'Open its record' : v.story.endsWith('-dev') ? 'Show development in 3D' : 'Fly it in 3D';
    development.hidden = !v?.development;
    calls.replaceChildren(...c.calls.map(k => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'sr-call';
        b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = k.h; b.children[1].textContent = k.p;
        if (k.clip) {
            b.dataset.clip = k.clip;
            let out = !!c.open;                                  // the telescope starts unfolded
            b.addEventListener('click', () => { out = !out; if (out && actions[k.clip].time >= actions[k.clip].getClip().duration) actions[k.clip].reset(); move(k.clip, out); });
        }
        return b;
    }));
    [...picker.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === c.id)));
    if (root.classList.contains('blueprint')) plot();
    stage = createStage(host, { url: c.url, setup, frame, say: t => { status.textContent = t; }, fps: 30 });
}

picker.replaceChildren(...CRAFT.map(c => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sr-pick'; b.dataset.id = c.id;
    b.innerHTML = `<img src="${c.poster}" alt="">`; b.append(c.tab);
    b.addEventListener('click', () => show(c));
    return b;
}));
modes.forEach(b => b.addEventListener('click', () => draw(b.dataset.mode === '0')));
new ResizeObserver(() => { if (root.classList.contains('blueprint')) plot(); }).observe(paper);
open.addEventListener('click', () => window.WSAHangar?.open(craft.id));
development.addEventListener('click', () => window.WSAHangar?.open(craft.id, window.WSA.VEHICLES.find(x => x.id === craft.id).development));
host.addEventListener('pointerdown', e => { drag = e.clientX; host.setPointerCapture(e.pointerId); });
host.addEventListener('pointermove', e => { if (drag === null) return; yaw += (e.clientX - drag) * 0.008; drag = e.clientX; stage.kick(); });
for (const type of ['pointerup', 'pointercancel']) host.addEventListener(type, () => { drag = null; });

document.addEventListener('close', () => stage.kick(), true);
const q = new URLSearchParams(location.search);
show(CRAFT.find(c => c.id === q.get('craft')) || CRAFT[0]);
if (q.get('view') === 'blueprint') draw(true);
