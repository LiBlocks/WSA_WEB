// Places WSA's KGOSS-1 (built from the save file, see models/kgoss-1.meta.json) in the docking frame: the free
// port used for docking sits at the origin facing +Z. Also turns the model's per-part boxes into the collision
// boxes physics.js tests. No three.js here, so it can run (and be tested) on its own.
import { qrot, cross } from './physics.js';

// One name per docked module, in the save's order, for "you struck ..." messages
const MODULES = ['the habitation section', 'the station core', 'the Seraph capsule "Haven"', 'the centrifuge', 'the fuel module'];
const SLABS = 10;       // the spinning ring sweeps a disc: that many strips follow the circle closely enough

function nameOf(box) {
    if (/solarPanel|Solar/.test(box.part)) return 'a solar array';
    if (/docking/i.test(box.part)) return 'a docking port';
    if (/centrifuge/.test(box.part)) return 'the centrifuge';
    return MODULES[box.module] || 'the station';
}

/** meta: the model's JSON. Returns { quaternion: [w, x, y, z], offset, colliders } (model point v sits at q·(v + offset)). */
export function placeStation(meta) {
    const port = meta.ports.find(p => p.free && p.dir[2] > 0.99);
    if (!port) throw new Error('no free port faces the approach');
    const axis = cross(port.dir, [0, 0, 1]), s = Math.hypot(...axis), half = Math.atan2(s, port.dir[2]) / 2;
    const k = s > 1e-9 ? Math.sin(half) / s : 0;
    const q = [Math.cos(half), axis[0] * k, axis[1] * k, axis[2] * k];
    const offset = port.pos.map(v => -v);

    const colliders = [];
    const add = (name, lo, hi) => {
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let c = 0; c < 8; c++) {
            const p = qrot(q, [0, 1, 2].map(i => ((c >> i) & 1 ? hi[i] : lo[i]) + offset[i]));
            for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i] - 0.05); max[i] = Math.max(max[i], p[i] + 0.05); }
        }
        colliders.push({ name, min, max });
    };
    for (const b of meta.boxes) {
        if (!b.spin) { add(nameOf(b), b.lo, b.hi); continue; }
        const cx = (b.lo[0] + b.hi[0]) / 2, cz = (b.lo[2] + b.hi[2]) / 2, r = (b.hi[0] - b.lo[0]) / 2;
        for (let i = 0; i < SLABS; i++) {
            const x0 = -r + 2 * r * i / SLABS, x1 = x0 + 2 * r / SLABS;
            const near = x0 < 0 && x1 > 0 ? 0 : Math.min(Math.abs(x0), Math.abs(x1));
            const w = Math.sqrt(r * r - near * near);
            add('the centrifuge', [cx + x0, b.lo[1], cz - w], [cx + x1, b.hi[1], cz + w]);
        }
    }
    return { quaternion: q, offset, colliders };
}
