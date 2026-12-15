// Experiment: one 3D scene behind the Missions page and its flight logs. Every screen names a view, and the camera
// flies from one to the next as the screens turn. Orbit heights round Kerbin are real (Kerbin's radius = 1); the
// craft are enlarged and the worlds are moved close together.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGlb } from '../../load-glb.js';
import { createWorld } from '../../home/universe/system.js';
import { SYSTEM } from '../../home/universe/bodies.js';
import { parsePlace } from '../../mission-map/routes.js';
import { clamp, smooth, lerp, reduced } from '../../stage3d.js';
import { createPadScene } from './pad.js';
import { rocket, docking } from './craft.js';
import { moment } from './events.js';
import { plume } from '../../stage3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SUN = V(-300, 150, 200), S = SUN.clone().normalize();
// id: [centre, drawn radius, real radius in km]
const BODIES = {
    kerbin: [V(0, 0, 0), 1, 600], mun: [V(9, 1.2, -6), 0.333, 200], minmus: [V(15, 3, 4), 0.1, 60],
    duna: [V(27, 0, -12), 0.533, 320], jool: [V(58, 4, -40), 3, 6000],
};
const DEEP = V(20, 10, 18);       // open solar orbit

// the orbit plane round Kerbin: tilted towards the sun, so a ring shows as a ring and its near side is lit
const N = V(0, 1, 0).addScaledVector(S, -S.y).normalize().addScaledVector(S, 0.55).normalize();
const E = N.clone().cross(S).normalize(), F = E.clone().cross(N).normalize();
const onRing = (r, a) => F.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(E, Math.sin(a) * r);
const KGOSS_R = 1 + 201 / 600, ASTRA_R = 1 + 561 / 600;
const KGOSS = onRing(KGOSS_R, -0.25), ASTRA = onRing(ASTRA_R, 0.5), SSTO = onRing(KGOSS_R, 0.22);

// a point on a world's lit side, and the two ways along the ground from it
function ground(id, turn = 0.55) {
    const [c, R] = BODIES[id];
    const up = S.clone().applyAxisAngle(V(0, 1, 0), turn).normalize();
    const along = V(0, 1, 0).cross(up).normalize();
    return { up, along, at: c.clone().addScaledVector(up, R) };
}
const PAD = ground('kerbin', 0.75), COAST = ground('kerbin', -0.15), DUNA_PAD = ground('duna', 0.4), MUN_PAD = ground('mun', 0.5), MINMUS_PAD = ground('minmus', 0.4);

const view = (target, dir, dist, up = V(0, 1, 0), craft = []) => ({ target, dir: dir.clone().normalize(), dist, up: up.clone().normalize(), craft });
// low over a spot on the ground, looking along it: the horizon curves behind whatever stands there
const onGround = (g, height, dist, craft) => view(g.at.clone().addScaledVector(g.up, height), g.along.clone().addScaledVector(g.up, 0.34), dist, g.up, craft);
const fromOrbit = (id, dist, turn = 0.5, lift = 0.35, craft = []) => view(BODIES[id][0].clone(), S.clone().applyAxisAngle(V(0, 1, 0), turn).add(V(0, lift, 0)), dist, V(0, 1, 0), craft);
const near = (p, dist, craft, side = 0.75, lift = 0.28) => {      // close to a craft in orbit, its world behind it
    const out = p.clone().normalize(), t = N.clone().cross(out).normalize();
    return view(p.clone(), out.multiplyScalar(0.7).addScaledVector(t, side).addScaledVector(N, lift), dist, p, craft);
};

export const VIEWS = {
    space: view(BODIES.kerbin[0].clone(), PAD.up.clone().addScaledVector(S, 0.4), 4.6),
    pad: { ...view(PAD.at.clone(), PAD.up, 0.035, PAD.along, ['launch:aegis-tests', 'skyhook']), local: true, launch: 'aegis-tests' },
    emptyPad: { ...view(PAD.at.clone(), PAD.up, 0.035, PAD.along, []), local: true },
    boosterPad: { ...view(PAD.at.clone(), PAD.up, 0.035, PAD.along, ['aegis']), local: true },
    dawnPad: { ...view(PAD.at.clone(), PAD.up, 0.035, PAD.along, ['aegis', 'skyhook']), local: true },
    coast: onGround(COAST, 0.035, 0.26),                             // anywhere on Kerbin that is not the pad
    air: view(COAST.at.clone().addScaledVector(COAST.up, 0.12), COAST.along.clone().addScaledVector(COAST.up, 0.35), 0.45, COAST.up),
    kgoss: near(KGOSS, 0.42, ['kgoss']),
    low: near(onRing(KGOSS_R, -0.7), 0.5, []),                        // low orbit, nowhere near the station
    rings: near(ASTRA, 0.52, ['astra'], 0.35, 0.5),
    astra: near(ASTRA, 0.3, ['astra'], -0.6),
    ssto: near(SSTO, 0.28, ['ssto']),
    munOrbit: fromOrbit('mun', 1.35, 0.55, 0.3),
    munGround: onGround(MUN_PAD, 0.035, 0.3),
    minmusOrbit: fromOrbit('minmus', 0.46, 0.5, 0.35),
    minmusGround: onGround(MINMUS_PAD, 0.006, 0.07),
    dunaOrbit: fromOrbit('duna', 2.2, -0.45, 0.25),
    dunaGround: onGround(ground('duna', -0.3), 0.025, 0.2),
    dawn: onGround(DUNA_PAD, 0.02, 0.14, ['dawn']),
    jool: fromOrbit('jool', 13, 0.7, 0.2),
    deep: view(DEEP.clone(), S.clone().applyAxisAngle(V(0, 1, 0), 0.9), 0.9, V(0, 1, 0), ['asteroid']),
};

/** Missions whose launcher has been built from its craft file. */
export const LAUNCHERS = ['aegis-tests', 'aegis-crew-2', 'minmus-firework', 'dawn-1', 'project-kepler', 'odysseus', 'fammok-3', 'fammok-2', 'silver-bridge',
    'silver-connect', 'mun-isru-2', 'lunalink', 'kgoss-1', 'astra-telescope'];
/** On the pad, ready to go. skyhook: only for the present day and the launches it was really standing for. */
export const padFor = (id, skyhook) => ({ ...view(PAD.at.clone(), PAD.up, 0.035, PAD.along, ['launch:' + id, ...(skyhook ? ['skyhook'] : [])]), local: true, launch: id });

/**
 * The view for a mission record's place string, such as kerbin/low, mun/surface or solar:kerbin>duna@0.5.
 * pad: 'booster' or 'dawn' for a flight of the Mk1.7 the model is of, 'empty' for any other launch from the pad; descending: still coming down.
 */
export function viewFor(spec, vehicles = [], { pad, descending = false } = {}) {
    const p = parsePlace(spec);
    if (!p) return VIEWS.low;
    if (p.solar) return VIEWS.deep;
    if (p.station) return VIEWS.kgoss;
    if (p.body === 'kerbin') {
        if (p.alt === 'surface') return descending ? VIEWS.air : pad === 'booster' ? VIEWS.boosterPad : pad === 'dawn' ? VIEWS.dawnPad : pad === 'empty' ? VIEWS.emptyPad : VIEWS.coast;
        if (p.alt === 'air' || p.alt === 'apex') return VIEWS.air;
        if (p.alt === 'high' && vehicles.includes('astra-1')) return VIEWS.astra;
        return vehicles.includes('mk2-ssto') ? VIEWS.ssto : VIEWS.low;
    }
    if (p.body === 'jool' || p.body === 'laythe' || p.body === 'vall') return VIEWS.jool;
    if (p.body === 'duna' && p.alt === 'surface' && vehicles.includes('dawn-1')) return VIEWS.dawn;
    const key = p.body + (p.alt === 'surface' ? 'Ground' : 'Orbit');
    return VIEWS[key] || VIEWS.deep;
}

const MODELS = {       // drawn size (largest side), where it sits, how it stands
    aegis: { local: [0, 0], url: 'models/aegis-mk17.glb.gz' },
    skyhook: { local: [-22, -72, 0.9], url: 'models/skyhook-dev.glb.gz', only: 'skyhook1' },
    kgoss: { url: 'models/kgoss-1.glb.gz', size: 0.19, at: KGOSS, up: KGOSS, spin: 'Spin' },
    astra: { url: 'models/astra-1.glb.gz', size: 0.13, at: ASTRA, up: ASTRA, hide: ['Launcher', 'Fairing'], open: 'PayloadDeploy' },
    ssto: { passing: true, url: 'models/ssto.glb.gz', size: 0.1, at: SSTO, up: SSTO },
    dawn: { url: 'mockups/lab/dawn.glb.gz', size: 0.045, at: DUNA_PAD.at, up: DUNA_PAD.up, stand: true },
};

function ring(centre, r, color, normal = V(0, 1, 0), opacity = 0.55) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.0016, 6, 256), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.position.copy(centre); m.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
    return m;
}

function rock(radius) {
    const g = new THREE.IcosahedronGeometry(radius, 4), p = g.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const bump = 1 + 0.22 * Math.sin(v.x * 40 / radius * 0.12) * Math.sin(v.y * 7 / radius) + 0.14 * Math.sin((v.z + v.x) * 11 / radius);
        v.multiplyScalar(bump); p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8d857c, roughness: 0.95, flatShading: true }));
}

/**
 * Draws into `sky` (a fixed, full-screen element). watch() takes the scroller and its screens, each screen with a view;
 * returns a function that stops watching. Throws if there is no WebGL.
 */
export function createJourney(sky) {
    const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    sky.append(renderer.domElement);

    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x03050c);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.003, 900);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; pm.dispose();
    const light = new THREE.DirectionalLight(0xfff0dd, 2.6); light.position.copy(SUN); scene.add(light);
    scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x10131f, 0.5));

    const stars = new Float32Array(3 * 1600);
    for (let i = 0; i < 1600; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 400, s = Math.sqrt(1 - u * u);
        stars.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
    }
    const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    const sky3d = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcdd8ff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.8 }));
    scene.add(sky3d);

    const clouds = [], bodyGroups = {};
    let road = null;
    for (const [id, [centre, radius]] of Object.entries(BODIES)) {
        const w = createWorld(SYSTEM.find(b => b.id === id), { radius, sun: SUN, octaves: small ? 4 : 6, segments: id === 'kerbin' ? 192 : 96 });
        w.group.position.copy(centre); scene.add(w.group); clouds.push(w.uniforms.uClouds); bodyGroups[id] = w.group;
    }
    {   // the way out, joining the worlds in the order WSA reached them (seen only when pulled back)
        const way = ['kerbin', 'mun', 'minmus', 'duna', 'jool'].map(id => BODIES[id][0]);
        road = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(way, false, 'centripetal').getPoints(160)),
            new THREE.LineBasicMaterial({ color: 0x9ac6ff, transparent: true, opacity: 0, depthWrite: false })); road.visible = false; scene.add(road);
    }
    scene.add(ring(BODIES.kerbin[0], KGOSS_R, 0x7fe0b0, N), ring(BODIES.kerbin[0], ASTRA_R, 0x9ac6ff, N),
        ring(BODIES.mun[0], BODIES.mun[1] * 1.4, 0xc3a6ff, V(0.2, 1, 0.1).normalize(), 0.4), ring(BODIES.duna[0], BODIES.duna[1] * 1.3, 0xff8a70, V(-0.2, 1, 0.2).normalize(), 0.4));

    // the bottom of the dive is its own scene, in metres; a haze of cloud covers the change over
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    const pad = createPadScene(V(0.55, 0.62, 0.56));
    pad.scene.environment = scene.environment; pad.scene.environmentIntensity = 0.25;
    const haze = document.createElement('div'); haze.className = 'xp-haze'; sky.append(haze);
    const asteroid = rock(0.11); asteroid.position.copy(DEEP); scene.add(asteroid);
    // craft with no 3D model that are still out there: a dot on their orbit
    const dot = document.createElement('canvas'); dot.width = dot.height = 64;
    const g = dot.getContext('2d'), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, '#fff'); fade.addColorStop(0.2, '#fff'); fade.addColorStop(0.5, 'rgba(255,255,255,.3)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
    const glow = new THREE.CanvasTexture(dot);
    for (const [id, over, tilt, color, turn] of [['mun', 1.4, V(0.2, 1, 0.1), 0xc3a6ff, 0.9], ['duna', 1.3, V(-0.2, 1, 0.2), 0xff8a70, -0.6]]) {       // LunaLink-1, FAMMOK-2
        const [c, R] = BODIES[id], n = tilt.normalize(), toward = S.clone().addScaledVector(n, -S.dot(n)).normalize().applyAxisAngle(n, turn);
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false }));
        s.position.copy(c).addScaledVector(toward, R * over); s.scale.setScalar(R * 0.22); scene.add(s);
    }

    // craft: fetched the first time a view near the reader shows them
    const loaded = {}, mixers = [], turning = [], passing = {};
    const launchers = {}, ports = {};
    let station = null, stationMeta = null, dockSet = null;
    const meta = url => fetch(url).then(r => r.json());
    function needLauncher(id) {
        if (launchers[id] !== undefined || !LAUNCHERS.includes(id)) return;
        launchers[id] = null;
        Promise.all([loadGlb(`mockups/lab/launch/${id}.glb.gz`), meta(`mockups/lab/launch/${id}.json`)]).then(([gltf, info]) => {
            const model = gltf.scene, flyer = model.clone(true), upper = model.clone(true);
            for (const m of [model, flyer, upper]) m.traverse(o => { if (o.isMesh) for (const x of [].concat(o.material)) { x.metalness = Math.min(x.metalness, 0.25); x.roughness = Math.max(x.roughness, 0.45); } });
            const standing = rocket(model, info), flying = rocket(flyer, info);
            upper.traverse(o => { if (/^sep\d\d_\d+$/.test(o.name)) o.visible = false; });       // what is left at the end: it can dock
            const holder = new THREE.Group(); holder.add(flyer); holder.visible = false; scene.add(holder);
            flyer.position.y = -flying.height / 2;
            pad.add('launch:' + id, model, 0, 0);
            standing.pose(0, false);
            launchers[id] = { standing, flying, holder, upper };
            ports[id] = info.ports[0];
            shadows = true; renderer.compile(pad.scene, pad.camera); renderer.compile(scene, camera); kick();
        }).catch(() => { delete launchers[id]; });
    }
    function need(id) {
        if (id.startsWith('launch:')) return needLauncher(id.slice(7));
        const def = MODELS[id];
        if (!def || loaded[id]) return;
        loaded[id] = true;
        loadGlb(def.url).then(gltf => {
            const model = gltf.scene;
            for (const n of def.hide || []) model.getObjectByName(n)?.removeFromParent();
            if (def.only) model.children.filter(o => o.userData.version && o.userData.version !== def.only).forEach(o => o.removeFromParent());
            const mixer = new THREE.AnimationMixer(model);
            for (const clip of gltf.animations) {
                if (clip.name === def.spin) { if (!reduced.matches) { mixer.clipAction(clip).play(); mixers.push([mixer, id]); } }
                else if (clip.name === def.open) { const a = mixer.clipAction(clip); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play(); a.time = clip.duration; a.paused = true; }
            }
            mixer.update(0); model.updateMatrixWorld(true);
            model.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = Math.min(m.metalness, 0.25); m.roughness = Math.max(m.roughness, 0.45); } });
            if (def.local) {
                pad.add(id, model, ...def.local); shadows = true; renderer.compile(pad.scene, pad.camera); kick();     // true size
                if (id === 'aegis') {
                    const legs = gltf.animations.find(c => c.name === 'LegsDeploy'), a = legs && mixer.clipAction(legs);
                    if (a) { a.play(); a.paused = true; }
                    const flame = plume(2.4, 16); model.parent.add(flame); flame.position.y = 1;
                    booster = { holder: model.parent, flame, away: false,
                        pose(u) {                                                        // u: 0 high up, 1 standing on its legs
                            const out = smooth(clamp((u - 0.5) / 0.35));
                            if (a) { a.time = out * (legs.duration - 0.001); mixer.update(0); }
                            model.parent.position.y = 60 * (1 - u) ** 2 + 1.7 * out;       // starts just above what a phone frames
                            flame.visible = u > 0 && u < 1; flame.scale.y = 0.8 + Math.random() * 0.35;
                            model.visible = this.away = shadows = true;
                        },
                        wait() { if (model.visible) { model.visible = flame.visible = false; this.away = shadows = true; } },     // not arrived yet
                        stand() {                                                        // as it is before a launch
                            if (!this.away) return;
                            if (a) { a.time = 0; mixer.update(0); }
                            model.parent.position.y = 0; flame.visible = this.away = false; model.visible = shadows = true;
                        } };
                }
                return;
            }
            const box = new THREE.Box3().setFromObject(model), mid = box.getCenter(V(0, 0, 0)), size = box.getSize(V(0, 0, 0));
            model.position.sub(mid); if (def.stand) model.position.y += size.y / 2;       // feet on the ground, or centred in orbit
            const holder = new THREE.Group(), turn = new THREE.Group();
            turn.add(model); holder.add(turn);
            holder.scale.setScalar(def.size / Math.max(size.x, size.y, size.z));
            holder.position.copy(def.at); holder.quaternion.setFromUnitVectors(V(0, 1, 0), def.up.clone().normalize());
            scene.add(holder);
            if (id === 'kgoss') meta('models/kgoss-1.meta.json').then(m => { station = model; stationMeta = m; dockSet = docking(station, m); kick(); });
            if (!def.stand) turning.push(turn);
            if (def.passing) { holder.visible = false; passing[id] = holder; }
            renderer.compile(scene, camera); kick();
        }).catch(() => { loaded[id] = false; });
    }

    const visitors = {};
    function dockOf(d) {
        if (!d) return null;
        if (d.module !== undefined) return { module: d.module };
        if (d.craft === 'ssto') {                                   // the spaceplane that reached KGOSS and turned back
            if (!visitors.ssto) { visitors.ssto = {}; Promise.all([loadGlb(MODELS.ssto.url), meta('models/ssto.meta.json')]).then(([g, m]) => { visitors.ssto = { craft: g.scene, port: m.ports[0], abort: true }; kick(); }); }
            return visitors.ssto.craft ? visitors.ssto : null;
        }
        needLauncher(d.craft);
        const l = launchers[d.craft];
        return l && ports[d.craft] ? (visitors[d.craft] ||= { craft: l.upper, port: ports[d.craft] }) : null;
    }
    // moments that play while their screen is read: fireworks, landings, parachutes (events.js)
    const SITES = {                                // where each happens, which way is up there, and the craft's drawn height
        munGround: [MUN_PAD, 0.011], minmusGround: [MINMUS_PAD, 0.0045], dunaGround: [ground('duna', -0.3), 0.018], coast: [COAST, 0.012],
        air: [{ ...COAST, at: COAST.at.clone().addScaledVector(COAST.up, 0.07) }, 0.014],
        low: [(() => { const at = onRing(KGOSS_R, -0.7), up = at.clone().normalize(); return { at, up, along: N.clone().cross(up).normalize() }; })(), 0.03],
    };
    let booster = null, playing = null;
    const made = {};
    const facing = g => g.along.clone().addScaledVector(g.up, 0.22).normalize();
    function momentViews() {
        for (const s of screens) {
            if (!s.moment?.site || s.framed) continue;
            const [g, size] = SITES[s.moment.site];
            s.view = view(g.at.clone().addScaledVector(g.up, size * (s.moment.kind === 'fireworks' ? 2.4 : 1.5)), facing(g), size * (s.moment.kind === 'fireworks' ? 13 : 9.5), g.up);
            s.framed = true;
        }
    }
    function make(m) {
        const key = m.kind + ':' + m.craft + ':' + m.site;
        if (made[key]) return made[key];
        let craft = null;
        if (m.craft) {
            needLauncher(m.craft);
            if (!launchers[m.craft]) return null;
            craft = launchers[m.craft].upper.clone(true);
            const gone = []; craft.traverse(o => { if (!o.visible) gone.push(o); }); gone.forEach(o => o.removeFromParent());   // only what flew on
        }
        const [g, size] = SITES[m.site], effect = moment(m.kind, craft), z = facing(g), y = g.up.clone(), x = y.clone().cross(z).normalize();
        effect.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
        effect.group.position.copy(g.at); effect.group.scale.setScalar(size); effect.group.visible = false; scene.add(effect.group);
        renderer.compile(scene, camera);
        return (made[key] = effect);
    }
    function endMoment() {
        if (!playing) return;
        if (playing.effect) playing.effect.group.visible = false;
        playing = null;
    }
    function momentFrame(dt) {
        const i = Math.round(at), m = screens[i]?.moment;
        if (playing && playing.screen !== i) endMoment();
        // on the way to a landing the booster is not there yet; anywhere else it stands as usual, even after turning back half way
        if (!playing) (!reduced.matches && screens[Math.round(want())]?.moment?.kind === 'padLanding') ? booster?.wait() : booster?.stand();
        if (!m || Math.abs(at - i) > 0.05) return false;
        if (!playing) { playing = { screen: i, m, t: 0, effect: null }; mark('moment-start', { kind: m.kind }); }
        if (m.kind === 'padLanding') {
            if (!booster) return true;
            playing.t = reduced.matches ? 4 : playing.t + dt;
            booster.pose(clamp(playing.t / 3.4));
            if (playing.t >= 3.4 && !playing.ended) playing.ended = true, mark('moment-end', { kind: m.kind });
            return playing.t < 3.5;
        }
        if (!playing.effect) {
            playing.effect = make(m);
            if (!playing.effect) return true;                                   // the craft is still on its way
            playing.effect.group.visible = true;
        }
        playing.t += dt;
        playing.effect.at(reduced.matches ? playing.effect.still ?? 2.4 : playing.t);       // motion off: one telling picture
        return !reduced.matches && playing.t < playing.effect.seconds;
    }

    // the two timed pieces: a launch owns the camera while it runs; a docking plays on once the camera has arrived
    let flight = null, docked = { screen: -1, t: 0 };
    const trace = (window.__journey = []);
    trace.moment = () => ({ t: playing?.t, height: booster?.holder.position.y, away: booster?.away });     // for tests
    const mark = (what, extra) => trace.push({ what, ms: Math.round(performance.now()), ...extra });
    const P = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], here = V(0, 0, 0), ahead = V(0, 0, 0), sideways = V(0, 0, 0);
    const bezier = (out, t) => out.copy(P[0]).multiplyScalar((1 - t) * (1 - t)).addScaledVector(P[1], 2 * t * (1 - t)).addScaledVector(P[2], t * t);
    function launchFrame(dt) {
        const l = launchers[flight.id], to = screens[flight.to].view, u = flight.t;
        haze.style.opacity = Math.exp(-(((u - 0.42) / 0.07) ** 2)).toFixed(3);
        const phone = w <= 760, lift = phone ? clamp((screens[flight.to].words - 60) / 2 / h, 0, 0.3) * h : 0;
        if (u < 0.42) {                                             // off the pad
            const y = l.standing.height * 2.4 * (u / 0.42) ** 2;
            l.standing.model.parent.position.y = y;
            l.standing.pose(0, true);
            pad.pose(1, w, h, !phone, 0, lift, l.standing.height, y * 0.8);
            renderer.shadowMap.needsUpdate = true;
            renderer.render(pad.scene, pad.camera);
            return;
        }
        const v = (u - 0.42) / 0.58, e = 1 - (1 - v) ** 1.7;       // up and over to where the next screen looks
        P[0].copy(PAD.at).multiplyScalar(1.015); P[2].copy(to.target);
        P[1].copy(PAD.at).addScaledVector(PAD.up, 0.42).addScaledVector(sideways.copy(to.target).sub(PAD.at), 0.12);
        bezier(here, e); bezier(ahead, Math.min(1, e + 0.02)).sub(here).normalize();
        l.holder.visible = v < 0.93;
        l.holder.position.copy(here);
        l.holder.quaternion.setFromUnitVectors(V(0, 1, 0), ahead);
        l.holder.scale.setScalar(0.085 / l.flying.height);
        l.flying.pose(v, true);
        sideways.copy(ahead).cross(PAD.up).normalize(); if (sideways.dot(S) < 0) sideways.negate();
        sideways.addScaledVector(PAD.up, 0.35).normalize();
        const k = smooth(clamp((v - 0.5) / 0.5));
        target.lerpVectors(here, to.target, k);
        slerp(dir, sideways, to.dir, k); slerp(up, PAD.up, to.up, k);
        const dist = Math.exp(Math.log(0.24) * (1 - k) + Math.log(to.dist) * k) * (phone ? 1.3 : 1);
        camera.position.copy(target).addScaledVector(dir, dist);
        camera.up.copy(up); camera.lookAt(target);
        camera.near = 0.004;
        camera.setViewOffset(w, h, phone ? 0 : -w * 0.18, lift, w, h);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
    }
    function endLaunch() {
        const l = launchers[flight.id];
        l.holder.visible = false; l.standing.model.parent.position.y = 0; l.standing.pose(0, false); shadows = true;
        mark('launch-end', { id: flight.id });
        flight = null;
    }
    function dockFrame(dt, goal) {
        const i = Math.round(at), coming = screens[Math.round(goal)];
        if (docked.screen >= 0 && Math.round(goal) !== docked.screen) docked = { screen: -1, t: 0 };
        const s = screens[i], d = s?.dock && Math.abs(at - i) < 0.04 ? dockOf(s.dock) : null;
        if (d) {
            if (docked.screen !== i) { docked = { screen: i, t: reduced.matches ? 1 : 0 }; mark('dock-start', { screen: i }); }
            if (docked.t < 1) { docked.t = Math.min(1, docked.t + dt / 3); if (docked.t === 1) mark('dock-end', { screen: i, ...(d.craft && !d.abort ? dockSet?.check(d) : {}) }); }
        }
        const shown = d || dockOf(coming?.dock);                    // on the way there it waits where it will start from
        const k = d ? 1 - (1 - docked.t) ** 2 : reduced.matches ? 1 : 0;
        dockSet?.(shown, shown?.abort && d ? docked.t : k);
        return d && docked.t < 1;
    }

    // a docking is watched from close by and side on, the arrival coming down the screen
    function dockViews() {
        for (const s of screens) {
            if (!s.dock || s.closeUp || !dockSet) continue;
            const { at: meet, out } = dockSet.where(s.dock.craft ? { craft: true } : s.dock);
            const facing = S.clone().add(meet.clone().normalize()).addScaledVector(out, -S.clone().add(meet.clone().normalize()).dot(out)).normalize();
            const nudged = facing.applyAxisAngle(out, 0.35);                        // a little off square, so depth shows
            // how far up the approach to look, and from how far: a capsule, the spaceplane, or a whole module
            const [along, dist] = s.dock.craft === 'ssto' ? [0.07, 0.34] : s.dock.craft ? [0.022, 0.17] : s.dock.module === 4 ? [0.11, 0.46] : [0.05, 0.3];
            s.view = view(meet.clone().addScaledVector(out, along), nudged, dist, out, ['kgoss']);
            s.closeUp = true;
        }
    }

    const vo = { x: 0, y: 0 };                      // where place() left the view offset, so the roam can blend it away
    const roam = { k: 0, goal: 0, T: V(27, 0, -10), D: 100, pitch: 0.42, cb: null };
    let screens = [], scroller = null, at = 0, raf = 0, last = 0, idle = 0, w = 1, h = 1, dead = false;
    let intro = reduced.matches ? 1 : 0, down = 0, dive = false, slow = false, shadows = true;       // down: how far into the dive to the pad

    // how much of each screen its words take, from the bottom
    const measure = () => { for (const s of screens) s.words = [...(s.el.querySelector('.xp-words')?.children || [])].filter(c => c.offsetHeight > 1).reduce((t, c) => t + c.offsetHeight + 8, 10); };
    function resize() {
        w = sky.clientWidth || innerWidth; h = sky.clientHeight || innerHeight;
        measure();
        renderer.setSize(w, h, false); camera.aspect = w / h; kick();
    }
    // where the reader is, in screens: 2.5 is half way from the third to the fourth
    function want() {
        if (!screens.length) return 0;
        const mid = innerHeight / 2, c = screens.map(s => { const r = s.el.getBoundingClientRect(); return r.top + r.height / 2; });
        let i = 0;
        while (i < c.length - 1 && mid >= c[i + 1]) i++;
        const f = i === c.length - 1 ? 0 : clamp((mid - c[i]) / (c[i + 1] - c[i]));
        return reduced.matches ? Math.round(i + f) : i + f;
    }

    const target = V(0, 0, 0), dir = V(0, 0, 1), up = V(0, 1, 0), turnQ = new THREE.Quaternion(), still = new THREE.Quaternion();
    const slerp = (out, a, b, t) => out.copy(a).applyQuaternion(turnQ.setFromUnitVectors(a, b).slerp(still.identity(), 1 - t)).normalize();
    function place(t) {
        const i = Math.max(0, Math.min(screens.length - 2, Math.floor(t)));
        let a = screens[i].view, b = (screens[i + 1] || screens[i]).view, f = smooth(clamp(t - i));
        dive = !!(a.local || b.local);
        const crossing = !!a.local !== !!b.local;
        slow = crossing;
        down = dive ? ((a.local ? 1 : 0) + ((b.local ? 1 : 0) - (a.local ? 1 : 0)) * f) * intro : 0;
        const near = screens[Math.round(t)].view;
        if (dive) {
            // the first half of a dive is over the globe: from wherever the reader came from to right above the pad
            const from = a.local ? (b.local ? VIEWS.space : b) : a, to = a.local ? a : b;
            a = from; b = to; f = smooth(clamp(down * 2));
        }
        const rise = s => w > 760 || !s ? 0 : clamp((s.words - 60) / 2 / h, 0, 0.3) * h;
        const k = smooth(clamp(t - i)), lift = rise(screens[i]) * (1 - k) + rise(screens[i + 1] || screens[i]) * k;
        haze.style.opacity = dive ? Math.exp(-(((down - 0.5) / 0.14) ** 2)).toFixed(3) : 0;
        for (const id of near.local ? near.craft : []) need(id);
        if (screens[Math.round(t)]?.dock) need('kgoss');
        if (down > 0.5) {
            if (pad.show(near.local ? near.craft : (screens[i].view.local ? screens[i] : screens[i + 1]).view.craft)) shadows = true;
            const stand = near.local && near.launch ? launchers[near.launch]?.standing.height : 0;
            pad.pose(clamp(down * 2 - 1), w, h, w > 760, reduced.matches ? 0 : Math.sin(idle * 0.11) * 0.05, lift, stand || 25.6, 0);
        }
        const travel = a.target.distanceTo(b.target);
        target.lerpVectors(a.target, b.target, f);
        for (const [c, R] of Object.values(BODIES)) {
            const from = a.target.clone().sub(c), to = b.target.clone().sub(c), ra = from.length(), rb = to.length();
            if (ra > R * 0.5 && rb > R * 0.5 && ra < R * 2.5 && rb < R * 2.5) slerp(target, from.normalize(), to.normalize(), f).multiplyScalar(ra + (rb - ra) * f).add(c);
        }
        slerp(dir, a.dir, b.dir, f); slerp(up, a.up, b.up, f);
        // zoom by ratios, and pull out on the way between places so the flight reads as one
        const dist = Math.exp(Math.log(a.dist) * (1 - f) + Math.log(b.dist) * f) + Math.sin(Math.PI * f) * travel * (travel > 2.5 ? 1.35 : 0.55);      // far enough out to keep both worlds in sight
        camera.position.copy(target).addScaledVector(dir, dist * (w > 760 ? 1 : 1.3));
        for (const [c, R] of Object.values(BODIES)) {                        // never through a world
            const off = camera.position.clone().sub(c);
            if (off.length() < R * 1.025) camera.position.copy(c).addScaledVector(off.normalize(), R * 1.025);
        }
        camera.up.copy(up); camera.lookAt(target);
        camera.near = Math.max(0.002, Math.min(0.5, dist * 0.04));
        // the words sit on the left, or at the bottom of a phone: keep the subject clear of them
        vo.x = w > 760 ? -w * 0.18 : 0; vo.y = lift;
        camera.setViewOffset(w, h, vo.x, vo.y, w, h);
        camera.updateProjectionMatrix();
        for (const [id, holder] of Object.entries(passing)) holder.visible = !!screens[Math.round(t)]?.view.craft.includes(id);
        for (const s of [screens[Math.round(t)], screens[Math.round(t) + 1]]) for (const id of s?.view.craft || []) need(id);
    }

    // ---- the whole system as a canvas: pull back from the reading view to a wide view of every world you can drag across
    const roamPos = V(0, 0, 0), roamQ = new THREE.Quaternion(), readQ = new THREE.Quaternion(), readP = V(0, 0, 0), aim = new THREE.Matrix4(), projected = V(0, 0, 0);
    function roamFrame(dt) {
        const before = roam.k;
        roam.k = reduced.matches || Math.abs(roam.goal - roam.k) < 0.002 ? roam.goal : roam.k + (roam.goal - roam.k) * Math.min(1, dt * 3);
        const e = smooth(roam.k);
        road.visible = roam.k > 0.001; road.material.opacity = 0.35 * e;
        for (const g of Object.values(bodyGroups)) g.scale.setScalar(lerp(1, 4.2, e));
        if (roam.k < 0.0005) return before !== roam.k;
        readP.copy(camera.position); readQ.copy(camera.quaternion);
        roamPos.set(Math.sin(0) * Math.cos(roam.pitch), Math.sin(roam.pitch), Math.cos(roam.pitch)).multiplyScalar(roam.D).add(roam.T);
        aim.lookAt(roamPos, roam.T, V(0, 1, 0)); roamQ.setFromRotationMatrix(aim);
        camera.position.lerpVectors(readP, roamPos, e);
        camera.quaternion.slerpQuaternions(readQ, roamQ, e);
        camera.near = lerp(camera.near, 0.5, e);
        camera.setViewOffset(w, h, vo.x * (1 - e), vo.y * (1 - e), w, h);
        camera.updateMatrixWorld(true); camera.updateProjectionMatrix();
        return Math.abs(roam.goal - roam.k) > 0.002 || !!roam.cb;
    }
    // where each world is on the screen, for the labels the page draws over it
    function pins() {
        const out = {};
        for (const [id, [c, R]] of Object.entries(BODIES)) {
            projected.copy(c).project(camera);
            out[id] = { x: (projected.x * 0.5 + 0.5) * w, y: (-projected.y * 0.5 + 0.5) * h, r: R * 4.2 * h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(1, camera.position.distanceTo(c))), behind: projected.z > 1 };
        }
        return out;
    }

    function loop(now) {
        raf = 0;
        if (dead || document.hidden || !screens.length) return;
        if (now - last < 30) { raf = requestAnimationFrame(loop); return; }
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        const goal = want();
        dockViews();
        momentViews();
        const here_ = Math.round(at), on = screens[here_], next = screens[here_ + 1];
        if (!flight && !reduced.matches && on?.view.launch && next && !next.view.local && goal > here_ + 0.02 && goal - here_ < 1.6 && Math.abs(at - here_) < 0.4 && launchers[on.view.launch]) {
            flight = { id: on.view.launch, from: here_, to: here_ + 1, t: 0 };
            intro = 1; mark('launch-start', { id: flight.id });
        }
        if (flight) {
            const back = goal < at - 0.001 && goal < flight.from + 0.5, past = goal > flight.to + 0.6;
            flight.t = Math.min(1, flight.t + dt / 1.05);
            if (back || past) { const to = goal; endLaunch(); at = to; }
            else {
                launchFrame(dt);
                if (flight.t >= 1) { at = flight.to; endLaunch(); }
                raf = requestAnimationFrame(loop);
                return;
            }
        }
        const hurry = screens[Math.round(goal)]?.dock ? 7 : 4;       // to a docking the camera goes quickly
        let step = (goal - at) * Math.min(1, dt * hurry);
        if (slow) step = Math.sign(step) * Math.min(Math.abs(step), dt * 0.55);      // the dive takes its time
        at = reduced.matches || Math.abs(goal - at) < 0.001 ? goal : at + step;
        if (dive) intro = reduced.matches ? 1 : Math.min(1, intro + dt / 3.2);      // on arrival: in from space; with motion off, just be there
        place(at);
        const docking_ = dockFrame(dt, goal), busy = momentFrame(dt) || docking_;
        if (!reduced.matches) {                                              // a little life while the reader rests
            idle += dt;
            for (const c of clouds) c.value = idle * 0.006;
            for (const t of turning) if (t !== station?.parent) t.rotation.y = idle * 0.12;
            for (const [m] of mixers) m.update(dt);
        }
        const flying = roamFrame(dt);
        if (down > 0.5 && roam.k < 0.002) { renderer.shadowMap.needsUpdate ||= shadows; shadows = false; renderer.render(pad.scene, pad.camera); }
        else renderer.render(scene, camera);
        if (roam.k > 0.002) roam.cb?.(pins());
        if (!reduced.matches || at !== goal || busy || flying) raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf && !dead) { last = performance.now() - 33; raf = requestAnimationFrame(loop); } }

    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', kick);
    renderer.domElement.addEventListener('webglcontextlost', () => { document.body.classList.add('no3d'); dead = true; });
    resize();

    return {
        // the sky moves into a pop-up with the reader (one 3D context for the whole page)
        // roaming: on/off, with a function that is told where the worlds are on screen after each frame
        roam(on, cb) { if (on && !roam.goal) { roam.T.x = w > 760 ? 27 : 12; roam.D = w > 760 ? 100 : 88; roam.pitch = 0.42; } roam.goal = on ? 1 : 0; roam.cb = on ? cb : null; kick(); },
        roamMove(dx, dy, zoom = 1) {
            roam.T.x = Math.min(66, Math.max(-6, roam.T.x - dx * roam.D * 0.00085));
            roam.pitch = Math.min(1.15, Math.max(0.02, roam.pitch + dy * 0.003));
            roam.D = Math.min(150, Math.max(26, roam.D / zoom)); kick();
        },
        jump() { at = want(); kick(); },
        watch(nextScroller, nextScreens, home) {
            if (home && sky.parentElement !== home) home.prepend(sky);
            scroller?.removeEventListener('scroll', kick);
            if (flight) endLaunch();
            endMoment();
            docked = { screen: -1, t: 0 };
            scroller = nextScroller; screens = nextScreens; scroller.addEventListener('scroll', kick, { passive: true });
            resize(); at = want(); dive = !!screens[Math.round(at)]?.view.local; if (!dive) intro = 1; kick();
        },
    };
}
