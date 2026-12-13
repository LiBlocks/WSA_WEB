// WSA's own orbits, for the homepage's "Where everything is now": each draws itself round its world as the camera
// arrives there. Heights are kilometres in the game, scaled by the drawn size of the world, so every ellipse keeps
// its true proportion to the planet under it. Craft go round by Kepler's equation: quicker at the low point.
import * as THREE from 'three';

const ORBITS = [       // stop: the camera pose it belongs to. radius: the real radius of the world, km
    { stop: 'nowKgoss', body: 'kerbin', radius: 600, pe: 200, ap: 204, color: '#7fe0b0', turn: 0.4, craft: true },
    { stop: 'nowAstra', body: 'kerbin', radius: 600, pe: 561, ap: 562, color: '#9ac6ff', turn: 2.1, craft: true },
    { stop: 'nowLuna', body: 'mun', radius: 200, pe: 80, ap: 80, color: '#c3a6ff', turn: 1.0, craft: true },
    { stop: 'nowOdysseus', body: 'duna', radius: 320, pe: 95, ap: 108, color: '#ffd27a', turn: 0.9, craft: false },      // it came home: the path, and nothing on it
    { stop: 'nowFammok', body: 'duna', radius: 320, pe: 81, ap: 202, color: '#ff8a70', turn: 4.0, craft: true },
];

function glow() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(0.18, '#fff'); r.addColorStop(0.45, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createFlights(ctx, system, rig) {
    const object = new THREE.Group(), owned = [], dot = glow();
    owned.push(dot);
    const list = ORBITS.map(o => {
        const body = system.bodies.get(o.body), R = body.def.r, k = R / o.radius;
        const a = (o.radius + (o.pe + o.ap) / 2) * k, c = (o.ap - o.pe) / 2 * k, e = c / a, b = Math.sqrt(a * a - c * c);
        // E is the eccentric anomaly; the focus (the world) sits at the origin
        const at = (E, out = new THREE.Vector3()) => out.set(a * Math.cos(E) - c, 0, b * Math.sin(E)).applyAxisAngle(UP, o.turn);
        const curve = new THREE.Curve();
        curve.getPoint = (u, out) => at(u * Math.PI * 2, out);
        const group = new THREE.Group(); group.visible = false; object.add(group);
        const lines = [[0.008 * R + 0.001, 0.95], [0.035 * R, 0.16]].map(([width, strength]) => {
            const geometry = new THREE.TubeGeometry(curve, 256, width, 6, false);
            const material = new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: 0, depthWrite: false });
            const mesh = new THREE.Mesh(geometry, material); mesh.renderOrder = 15; group.add(mesh);
            owned.push(geometry, material);
            return { geometry, material, strength, count: geometry.index.count };
        });
        let craft = null;
        if (o.craft) {
            const material = new THREE.SpriteMaterial({ map: dot, color: o.color, transparent: true, depthWrite: false });
            craft = new THREE.Sprite(material); craft.scale.setScalar(R * 0.3); craft.renderOrder = 16; group.add(craft);
            owned.push(material);
        }
        return { ...o, at, e, a: a / R, group, lines, craft, body, drawn: 0, M: o.turn };
    });

    return {
        object,
        update(c) {
            const light = c.themeMix > 0.5;
            for (const o of list) {
                // 1 at its own stop, fading to nothing half way to the next
                const i = rig.path.indexOf(o.stop), near = i < 0 || rig.explore ? 0 : Math.max(0, 1 - Math.abs(rig.scroll - i) * 1.6);
                if (!near) { o.group.visible = false; o.drawn = 0; continue; }
                o.group.visible = true;
                o.group.position.copy(o.body.pos);
                o.drawn = c.motion ? Math.min(1, o.drawn + c.dt / 1.8) : 1;
                for (const l of o.lines) {
                    l.geometry.setDrawRange(0, Math.floor(l.count * o.drawn / 36) * 36);
                    l.material.opacity = l.strength * near;
                    const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
                    if (l.material.blending !== blend) { l.material.blending = blend; l.material.needsUpdate = true; }
                }
                if (o.craft) {
                    o.M += c.dt * c.motion * 0.55 / Math.pow(o.a, 1.5);          // Kepler's third law between the orbits of one world
                    let E = o.M;
                    for (let n = 0; n < 4; n++) E -= (E - o.e * Math.sin(E) - o.M) / (1 - o.e * Math.cos(E));
                    o.at(E, o.craft.position);
                    o.craft.material.opacity = near;
                }
            }
        },
        dispose() { owned.forEach(x => x.dispose()); },
    };
}

const UP = new THREE.Vector3(0, 1, 0);
