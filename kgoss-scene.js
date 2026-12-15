// KGOSS page: the station stays behind the whole page. Each chapter (data-scene) moves the camera and runs its own
// small animation: pick a module, watch it being assembled, watch the spaceplane come in.
import * as THREE from 'three';
import { createStage, clamp, smooth, lerp, reduced } from './stage3d.js';
import { loadGlb } from './load-glb.js';
import { element, offset, stationRig, moduleAt, moduleControls, snapStops } from './stories.js?v=4';

const BUILD = [                                   // module group (in the save's order) and its caption, in the order they flew
    [1, 'The core', 'Launched first and released in a 200 km orbit.'],
    [0, 'Habitation', 'The KGOSS-1A habitation module flew up to the core.'],
    [3, 'Centrifuge', 'Launched as "Centri KGOSS-1", it met the station and docked.'],
    [4, 'Fuel', 'The first fuel module made its rendezvous and docked.'],
    [2, 'A way home', 'Seraph SPC-1 "Haven" flew up with three crew and stays docked.'],
];
const DOCK = [                                    // out: metres from the station's middle to the plane; side: metres off that line
    { h: 'Docking a spaceplane', p: 'Match the station\'s orbit, close in slowly, then meet one port with one port. WSA\'s Mk2 spaceplane has flown up to this orbit.', out: 38, side: 9 },
    { h: 'Line up', p: 'Turn the plane\'s docking port to face the station\'s, and stay on that line all the way in.', out: 33, side: 0 },
    { h: 'How close it came', p: 'One of WSA\'s saves has the plane 28 m from KGOSS. Docking had never been done with it and the risk of hitting the centrifuge was too great, so the docking was called off.', out: 28, side: 0 },
    { h: 'If it had gone in', tag: 'Concept', p: 'This has not happened, and which port WSA was aiming for is not recorded. One on the fuel module fits the plane and leaves it well clear of the centrifuge.', docked: true },
    { h: 'Home again', p: 'The real flight turned for home and landed safely at KSC.', out: 37, side: -10 },
];
const PORT = 6;                                   // free port of the plane's size with a clear way in (checked against every part box)

const root = document.querySelector('[data-kgoss-stage]');
const scenes = [...document.querySelectorAll('[data-scene]')];
const say = t => { root.querySelector('.kg-status').textContent = t; };
let cam, rig, craft, show, chosen = 0, spun = 0, now = null, parts, dock;

const explore = document.querySelector('[data-scene="explore"] .kg-window');
show = moduleControls(explore, i => { chosen = i; spun = 0; three.kick(); });
for (const [, h, p] of BUILD) {
    const card = element('div', 'st-card', element('section', 'st-beat', document.querySelector('[data-scene="build"]')));
    element('h3', '', card, h); element('p', '', card, p);
}
for (const b of DOCK) {
    const card = element('div', 'st-card', element('section', 'st-beat', document.querySelector('[data-scene="dock"]')));
    if (b.tag) element('span', 'st-tag', card, b.tag);
    element('h3', '', card, b.h); element('p', '', card, b.p);
}

// the chapter under the middle of the screen, and how far through its captions the reader is (0 … captions - 1)
function reading() {
    const mid = innerHeight / 2;
    let name = 'overview', at = 0;
    for (const s of scenes) {
        const r = s.getBoundingClientRect();
        if (r.top > mid || r.bottom < mid) continue;
        name = s.dataset.scene;
        const c = [...s.querySelectorAll('.st-beat')].map(e => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; });
        let i = 0;
        while (i < c.length - 1 && mid >= c[i + 1]) i++;
        const f = !c.length || i === c.length - 1 ? 0 : clamp((mid - c[i]) / (c[i + 1] - c[i]));      // the stops do the holding
        at = reduced.matches ? Math.round(i + f) : i + f;
    }
    return { name, at };
}

snapStops(window, () => document.body.classList.contains('kg-flat') ? [] : ['build', 'dock'].map(n => [...document.querySelectorAll(`[data-scene="${n}"] .st-beat`)]));

const V = (x, y, z) => new THREE.Vector3(x, y, z);
async function setup(ctx) {
    cam = ctx.camera; rig = stationRig(ctx);
    const center = rig.boxes[0].getCenter(new THREE.Vector3());
    parts = rig.groups.map((g, i) => ({ g, rest: g.position.clone(), from: rig.boxes[i + 1].getCenter(new THREE.Vector3()).sub(rig.boxes[2].getCenter(new THREE.Vector3())).normalize() }));
    parts[1].from.set(0, 0, 0);                                        // the core is where the others come to
    dock = { center };
    const [meta, plane, planeMeta] = await Promise.all([
        fetch('models/kgoss-1.meta.json').then(r => r.json()), loadGlb('models/ssto.glb.gz'), fetch('models/ssto.meta.json').then(r => r.json()),
    ]).catch(() => []);
    if (!plane) return;                                                // the station still works without the spaceplane
    const port = meta.ports.filter(p => p.free)[PORT], own = planeMeta.ports[0];
    const out = V(...port.dir).normalize();
    // turn the plane so its port faces the station's; `ref` fixes the roll (the one the clearance check used)
    const frame = (axis, ref) => { const z = axis.clone().normalize(), x = ref.clone().cross(z).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z); };
    const ref = Math.abs(out.x) < 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const turn = frame(out.clone().negate(), ref.cross(out).normalize()).multiply(frame(V(...own.dir), V(0, 0, -1)).transpose());
    craft = plane.scene;
    craft.quaternion.setFromRotationMatrix(turn);
    craft.visible = false;
    ctx.scene.add(craft);
    // the save gives how far off the plane was (28 m, middle to middle), not from which side: it waits face on
    const face = V(0, 0, 1), side = V(1, 0, 0).cross(face).normalize(), mid = V(0, 1.3, 0).applyQuaternion(craft.quaternion);
    const nose = V(...own.pos).applyQuaternion(craft.quaternion), port_ = V(...port.pos);
    const docked = port_.clone().sub(nose), via = port_.clone().addScaledVector(out, 22).sub(nose);
    dock.at = DOCK.map(b => b.docked ? docked : center.clone().addScaledVector(face, b.out).addScaledVector(side, b.side).sub(mid));
    Object.assign(dock, { port: port_, via });
    three.kick();
}

function goalFor({ name, at }) {
    const size = three.size(), whole = rig.view(0, cam, size);
    if (name === 'explore') { const v = rig.view(chosen, cam, size); v.az += spun; return v; }
    if (name === 'build') { whole.dist *= 1.15; whole.az = 0.35 + at * 0.14; return whole; }
    if (name === 'dock' && dock?.port) return { at: dock.center.clone().add(dock.port).multiplyScalar(0.5).add(V(0, 0, 15)), dist: size.w > 700 ? 120 : 165, az: -1.4, el: 0.42 };
    if (name === 'rest') return { ...whole, dist: whole.dist * 1.5, az: -0.5, el: 0.18 };
    return { ...whole, dist: whole.dist * 1.08, az: 0.55, el: 0.16 };
}

function frame(dt) {
    const r = reading(), goal = goalFor(r), k = reduced.matches ? 1 : Math.min(1, dt * 3.2);
    rig.light(r.name === 'explore' ? chosen : 0);
    // assembly: the i-th flight is in place by caption i
    BUILD.forEach(([g], i) => {
        const p = parts[g], seen = r.name === 'build' ? smooth(r.at - i + 1) : 1;
        p.g.position.copy(p.rest).addScaledVector(p.from, (1 - seen) * 55);
        p.g.visible = seen > 0.001;
    });
    if (craft && dock.port) {
        craft.visible = r.name === 'dock';
        const i = Math.min(DOCK.length - 2, Math.floor(r.at)), f = clamp(r.at - i), a = dock.at[i], b = dock.at[i + 1];
        // in and out of the port round a point straight in front of it, so the last stretch is along its axis
        if (DOCK[i].docked || DOCK[i + 1].docked) craft.position.copy(a).multiplyScalar((1 - f) ** 2).addScaledVector(dock.via, 2 * f * (1 - f)).addScaledVector(b, f * f);
        else craft.position.lerpVectors(a, b, f);
    }
    if (!now) now = { ...goal, at: goal.at.clone() };
    now.at.lerp(goal.at, k); now.dist = lerp(now.dist, goal.dist, k); now.az = lerp(now.az, goal.az, k); now.el = lerp(now.el, goal.el, k);
    cam.position.set(Math.sin(now.az) * Math.cos(now.el), Math.sin(now.el), Math.cos(now.az) * Math.cos(now.el)).multiplyScalar(now.dist).add(now.at);
    cam.lookAt(now.at); offset(cam, size());
    const still = r.name === 'rest';                                // text to read: the picture holds still, nothing is drawn
    if (!still) rig.turn(dt);
    return (rig.spinning && !still) || Math.abs(now.dist - goal.dist) > 0.05 || Math.abs(now.az - goal.az) > 0.002 || now.at.distanceTo(goal.at) > 0.02;
}
const size = () => three.size();

const three = createStage(root, { url: 'models/kgoss-1.glb.gz', setup, frame, say, fps: 30, fail: () => document.body.classList.add('kg-flat') });
document.addEventListener('scroll', () => three.kick(), { passive: true });
explore.addEventListener('click', e => {
    if (!rig || e.target.closest('button, .st-card')) return;
    chosen = moduleAt(rig, cam, root.getBoundingClientRect(), e.clientX, e.clientY);
    spun = 0; show(chosen); three.kick();
});
