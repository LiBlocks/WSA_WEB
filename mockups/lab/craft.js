// Experiment: the timed pieces of the Missions journey. A launcher that drops its stages (models from
// wsa-craft-to-glb/launch.sh, one per mission, built from that mission's craft file) and things docking at KGOSS.
import * as THREE from 'three';
import { plume, clamp, smooth } from '../../stage3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** A launcher in metres, feet at y = 0. pose(p): p from 0 (stacked, engines off unless lit) to 1 (all stages gone). */
export function rocket(model, meta) {
    const groups = [];
    model.updateMatrixWorld(true);
    model.traverse(o => { if (/^(sep\d\d_\d+|keep)$/.test(o.name)) groups.push(o); });
    const axis = new THREE.Box3().setFromObject(model).getCenter(V(0, 0, 0));
    const stages = groups.map(o => {
        const rank = o.name.startsWith('keep') ? Infinity : +o.name.slice(3, 5);
        const at = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)).sub(axis);
        const side = V(at.x, 0, at.z), radial = side.length() > 1.2 || +o.name.split('_')[1] >= 8000;       // side boosters and fairing panels peel away
        return { o, rank, rest: o.position.clone(), out: radial ? side.normalize() : V(0, 0, 0), engines: [] };
    });
    const count = Math.max(1, ...stages.filter(s => s.rank < Infinity).map(s => s.rank + 1));
    for (const e of meta.engines) {
        const s = stages.find(x => x.o.name === e.group);
        if (!s) continue;
        const flame = plume(1.1, 12);
        flame.position.fromArray(e.pos).y -= 0.8;
        model.add(flame);
        s.engines.push({ flame, y: e.pos[1], rest: flame.position.clone() });
    }
    const height = new THREE.Box3().setFromObject(model).max.y;
    return {
        model, height,
        pose(p, lit) {
            // separations are spread through the flight, the first a quarter of the way up
            const dropped = s => s.rank < Infinity && p > 0.25 + 0.65 * s.rank / count;
            const left = stages.filter(s => !dropped(s));
            const low = Math.min(...left.flatMap(s => s.engines.map(e => e.y)), Infinity);
            for (const s of stages) {
                const gone = s.rank < Infinity ? Math.max(0, p - (0.25 + 0.65 * s.rank / count)) : 0;
                s.o.position.copy(s.rest).addScaledVector(s.out, gone * 90);
                s.o.position.y -= gone * gone * height * 9 + gone * height * 0.9;
                s.o.visible = gone < 0.22;
                for (const e of s.engines) {
                    e.flame.visible = lit && !gone && e.y < low + 4;
                    e.flame.scale.y = 0.85 + 0.3 * Math.random();
                }
            }
        },
    };
}

// What docks, and how: a module of the station's own model, a launched craft's upper part, or an attempt that stops short
const FUEL = 4, HAVEN = 2, REACH = 22;      // metres out at the start
const MODULE_PORT = { [HAVEN]: 4, [FUEL]: 10 };          // the port each module is docked by (kgoss-1.meta.json)
const FREE_PORT = 2;                                     // a free port of the right size on the core

/**
 * station: the loaded KGOSS model (metres). meta: its ports. Returns a function set(dock, k) that shows `dock` a fraction
 * k of the way in (k = 1 is docked). dock: { module }, { craft, port } or { craft, port, abort } with craft an Object3D.
 */
export function docking(station, meta) {
    const modules = [0, 1, 2, 3, 4].map(i => station.getObjectByName('Module' + i)), rest = modules.map(m => m.position.clone());
    const visitors = new Map();
    const glowing = new Map();
    function light(object, amount) {
        if (!glowing.has(object)) {
            const own = [];
            object.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive.set(0xff9a1f); own.push(o.material); } });
            glowing.set(object, own);
        }
        for (const m of glowing.get(object)) m.emissiveIntensity = amount;
    }
    function visitor(d) {
        if (!visitors.has(d.craft)) {
            const holder = new THREE.Group(), port = meta.ports[FREE_PORT];
            const out = V(...port.dir).normalize(), own = V(...d.port.dir).normalize();
            holder.add(d.craft);
            holder.quaternion.setFromUnitVectors(own, out.clone().negate());                 // its port faces ours
            const home = V(...port.pos).sub(V(...d.port.pos).applyQuaternion(holder.quaternion));
            station.add(holder);
            visitors.set(d.craft, { holder, home, out, port, own: d.port });
        }
        return visitors.get(d.craft);
    }
    const set = (dock, k) => {
        modules.forEach((m, i) => m.position.copy(rest[i]));
        for (const v of visitors.values()) v.holder.visible = false;
        for (const o of glowing.keys()) light(o, 0);
        if (!dock) return;
        if (dock.module !== undefined) {
            const out = V(...meta.ports[MODULE_PORT[dock.module]].dir).normalize();     // it came in the way its port points
            modules[dock.module].position.addScaledVector(out, -(1 - k) * REACH);
            light(modules[dock.module], 0.75 * clamp((1 - k) * 8));
            return;
        }
        const v = visitor(dock);
        v.holder.visible = true;
        light(v.holder, dock.abort ? 0.6 : 0.3 + 0.45 * clamp((1 - k) * 8));          // small, so it stays marked
        // an abort closes to six metres and backs away again
        const away = !dock.abort ? (1 - k) * REACH : k < 0.65 ? REACH - (REACH - 6) * smooth(clamp(k / 0.65)) : 6 + 10 * smooth(clamp((k - 0.65) / 0.35));
        v.holder.position.copy(v.home).addScaledVector(v.out, away);
    };
    /** Where the two meet and which way the arrival comes from, in the scene: for the camera. */
    set.where = dock => {
        station.updateMatrixWorld(true);
        const port = meta.ports[dock.module !== undefined ? MODULE_PORT[dock.module] : FREE_PORT];
        const out = V(...port.dir).normalize().multiplyScalar(dock.module !== undefined ? -1 : 1);
        return { at: station.localToWorld(V(...port.pos)), out: out.applyQuaternion(station.getWorldQuaternion(new THREE.Quaternion())).normalize() };
    };
    /** How far apart the two ports are, and whether they face each other (-1), for the checks. */
    set.check = dock => {
        const v = visitors.get(dock.craft), at = V(...v.own.pos).applyQuaternion(v.holder.quaternion).add(v.holder.position);
        return { gap: at.distanceTo(V(...v.port.pos)), facing: V(...v.own.dir).applyQuaternion(v.holder.quaternion).normalize().dot(v.out) };
    };
    return set;
}
