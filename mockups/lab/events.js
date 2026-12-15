// Experiment: the moments in a flight log that play while the reader reads. Each is drawn in its own small frame,
// 1 unit = the craft's height, feet at y = 0; journey.js stands the frame on a world and frames it the same way.
import * as THREE from 'three';
import { plume, clamp, smooth } from '../../stage3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);

// a cloud of dots, moved by hand
function dots(count, color, size = 3, blend = THREE.AdditiveBlending) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, depthWrite: false, blending: blend }));
    p.frustumCulled = false;
    return p;
}
const put = (points, i, x, y, z) => points.geometry.attributes.position.setXYZ(i, x, y, z);
const done = points => { points.geometry.attributes.position.needsUpdate = true; };

function chute() {
    const group = new THREE.Group(), g = new THREE.SphereGeometry(0.8, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
    const colours = [], a = new THREE.Color(0xff8a3c), b = new THREE.Color(0xf4f1ea), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const c = Math.floor((Math.atan2(p.getZ(i), p.getX(i)) / Math.PI + 1) * 4) % 2 ? a : b; colours.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    const gores = [new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }))];
    const lines = [];
    for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; lines.push(Math.cos(t) * 0.77, 0.2, Math.sin(t) * 0.77, 0, -1.15, 0); }
    const strings = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: 0xc8cede }));
    group.add(...gores, strings);
    return group;
}

// a suited figure for the spacewalk, about a fifth of the craft's height
function astronaut() {
    const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xe9eef8, roughness: 0.6 }), visor = new THREE.MeshStandardMaterial({ color: 0x1a2740, roughness: 0.2, metalness: 0.4 });
    const part = (geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); };
    part(new THREE.CapsuleGeometry(0.055, 0.08, 4, 10), white, 0, 0, 0);
    part(new THREE.SphereGeometry(0.065, 16, 12), white, 0, 0.14, 0);
    part(new THREE.SphereGeometry(0.05, 16, 12), visor, 0.028, 0.145, 0);
    part(new THREE.BoxGeometry(0.05, 0.1, 0.09), white, -0.07, 0.01, 0);
    for (const z of [-0.035, 0.035]) { part(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), white, -0.01, -0.12, z); part(new THREE.CapsuleGeometry(0.018, 0.09, 4, 8), white, 0.075, 0.03, z * 1.9, Math.PI / 2 - 0.2); }
    return g;
}

/**
 * kind: 'fireworks' | 'land' | 'reentry' | 'splash' | 'slam' | 'tear' | 'push'. craft: an Object3D to scale to height 1,
 * or null for a plain capsule. Returns { group, seconds, at(t) } with t in seconds from the start.
 */
export function moment(kind, craft) {
    const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
    if (craft) {
        const box = new THREE.Box3().setFromObject(craft), size = box.getSize(V(0, 0, 0)), mid = box.getCenter(V(0, 0, 0)), k = 1 / Math.max(size.x, size.y, size.z);
        const inner = new THREE.Group(); inner.add(craft); craft.position.sub(mid); inner.scale.setScalar(k); inner.position.y = size.y * k / 2; body.add(inner);
    } else {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 24), new THREE.MeshStandardMaterial({ color: 0xb9c0cc, roughness: 0.5, metalness: 0.3 }));
        m.position.y = 0.4; body.add(m);
    }
    const dust = dots(160, 0xd8d2c4, 3, THREE.NormalBlending), seeds = Array.from({ length: 160 }, () => [rand(0, Math.PI * 2), rand(0.4, 1.6), rand(0.05, 0.5)]);
    const kick = (t, spread = 1) => {                       // dust or spray thrown out from the feet
        dust.visible = t > 0 && t < 1.4;
        seeds.forEach(([a, r, h], i) => put(dust, i, Math.cos(a) * r * spread * (1 - (1 - t / 1.4) ** 2), Math.max(0, h * 2.4 * t - 1.8 * t * t), Math.sin(a) * r * spread * (1 - (1 - t / 1.4) ** 2)));
        done(dust); dust.material.opacity = clamp(1.3 - t);
    };
    group.add(dust); dust.visible = false;

    if (kind === 'fireworks') {
        const bursts = Array.from({ length: 8 }, (_, i) => {                         // eight, as the crew set off
            const points = dots(110, [0xff6a5a, 0xffd166, 0x7fe0b0, 0x7fb4ff, 0xd59bff, 0xffffff, 0xff9ad0, 0x9ff3ff][i], 3.5);
            const at = V(rand(-2.2, 2.2), rand(2.3, 4.6), rand(-1.6, 1)), start = 0.25 + i * 0.36;
            const dirs = Array.from({ length: 110 }, () => V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(0.8, 1.35)));
            const trail = dots(14, 0xffe9c4, 2.5);
            group.add(points, trail);
            return t => {
                const u = t - start;
                trail.visible = u > -0.35 && u < 0;
                for (let k = 0; k < 14; k++) { const s = clamp((u + 0.35 - k * 0.012) / 0.35); put(trail, k, at.x * s, at.y * (1 - (1 - s) ** 2), at.z * s); }
                done(trail);
                points.visible = u >= 0 && u < 1.5;
                const r = 1.25 * (1 - Math.exp(-u * 4));
                dirs.forEach((d, k) => put(points, k, at.x + d.x * r, at.y + d.y * r - 0.35 * u * u, at.z + d.z * r));
                done(points); points.material.opacity = clamp(1.5 - u * 1.1);
            };
        });
        return { group, seconds: 4.6, at: t => bursts.forEach(b => b(t)) };
    }

    if (kind === 'land') {
        const flame = plume(0.16, 1.1); flame.position.y = 0.04; body.add(flame);
        return { group, seconds: 3, at: t => {
            const u = clamp(t / 2.3);
            body.position.y = 4.2 * (1 - u) ** 2;
            flame.visible = t < 2.3; flame.scale.y = 0.6 + Math.random() * 0.25 + 0.5 * u;
            kick(t - 2.0, 1.1);
        } };
    }

    if (kind === 'reentry') {
        const glow = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a2f, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        glow.position.y = 1.35;
        const shock = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        shock.position.y = 0.42;
        const sparks = dots(120, 0xffb061, 3), s = Array.from({ length: 120 }, () => [rand(-0.45, 0.45), rand(0, 1), rand(-0.45, 0.45)]);
        const tilt = new THREE.Group(); tilt.add(body, glow, shock, sparks); tilt.rotation.z = -0.65; group.add(tilt);
        return { group, seconds: 60, at: t => {
            tilt.position.set(-1.1 + 1.1 * smooth(clamp(t / 3.5)), 1.5 - 0.8 * smooth(clamp(t / 3.5)), 0);
            const f = 0.85 + Math.random() * 0.3; glow.scale.set(f, f, f); shock.material.opacity = 0.55 + Math.random() * 0.35;
            s.forEach(([x, o, z], i) => { const u = (o + t * 1.7) % 1; put(sparks, i, x * (1 + u * 1.4), 0.4 + u * 3.4, z * (1 + u * 1.4)); });
            done(sparks);
        } };
    }

    if (kind === 'splash' || kind === 'slam' || kind === 'tear') {
        const canopy = chute(); canopy.position.y = 2.15; body.add(canopy);
        const scraps = Array.from({ length: 7 }, (_, i) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.25, 0.5), rand(0.2, 0.4)), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xff8a3c : 0xf4f1ea, side: THREE.DoubleSide }));
            group.add(m); m.visible = false;
            return { m, v: V(rand(-1.4, 1.4), rand(0.3, 1.5), rand(-0.8, 0.8)), spin: V(rand(-6, 6), rand(-6, 6), rand(-6, 6)) };
        });
        const flash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        group.add(flash);
        const HIGH = 2.7, TORN = 1.1;
        return { group, seconds: 4.2, still: kind === 'tear' ? 1.5 : 2.4, at: t => {
            let y, hit;
            if (kind === 'splash') { hit = 3; y = HIGH * (1 - clamp(t / hit)); }
            else if (kind === 'slam') { hit = 1.6; y = HIGH * (1 - clamp(t / hit) ** 1.4); }        // a canopy that barely slows it
            else { hit = 2.2; y = t < TORN ? HIGH - t * 0.55 : Math.max(0, HIGH - TORN * 0.55 - (t - TORN) ** 2 * 3.4); }
            body.position.y = y;
            body.rotation.z = kind === 'tear' && t > TORN && y > 0 ? (t - TORN) * 1.9 : Math.sin(t * 2.2) * 0.07 * (y > 0 ? 1 : 0);
            canopy.visible = y > 0.02 && !(kind === 'tear' && t > TORN);
            canopy.scale.setScalar(kind === 'slam' ? 0.55 + Math.sin(t * 17) * 0.1 : smooth(clamp(t / 0.35)));
            canopy.position.y = 1 + 1.15 * canopy.scale.y;                  // its lines stay tied to the capsule
            for (const s of scraps) {
                const u = t - TORN;
                s.m.visible = kind === 'tear' && u > 0 && u < 2.6;
                s.m.position.set(s.v.x * u, HIGH + 1.4 - TORN * 0.55 + s.v.y * u - 0.9 * u * u, s.v.z * u); s.m.rotation.set(s.spin.x * u, s.spin.y * u, s.spin.z * u);
            }
            const after = t - hit;
            kick(after, kind === 'splash' ? 1 : 1.9);
            flash.visible = kind === 'tear' && after > 0 && after < 0.6; flash.scale.setScalar(0.4 + after * 5); flash.material.opacity = clamp(1 - after / 0.6);
            if (kind === 'tear') body.visible = after < 0.1;
        } };
    }

    // push: a kerbal outside, nudging the craft along with its own hands
    const tilt = new THREE.Group(); tilt.add(body); group.add(tilt);
    body.rotation.z = -Math.PI / 2; body.position.set(-0.5, 0.9, 0);
    const walker = astronaut(); group.add(walker);
    return { group, seconds: 60, at: t => {
        const shove = smooth(clamp((t % 1.6) / 0.5)), drift = 0.5 * smooth(clamp(t / 5));
        walker.position.set(-0.85 - 0.12 * (1 - shove) + drift, 0.9, 0);
        tilt.position.x = drift;
    } };
}
