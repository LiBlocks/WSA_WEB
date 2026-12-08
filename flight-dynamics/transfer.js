// WSA Transfer Window Planner: the astrodynamics. Pure functions, SI units, angles in radians, no DOM.
// Patched conics, as KSP itself flies: a Lambert arc round the shared parent body, then a hyperbola out of the
// origin's sphere of influence and into the destination's. Frame: z is the parent's equator / reference plane.

const TAU = 2 * Math.PI, DEG = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const clamp = x => Math.max(-1, Math.min(1, x));
const wrap = x => ((x % TAU) + TAU) % TAU;

export const period = (orbit, mu) => TAU * Math.sqrt(orbit.a ** 3 / mu);
export const sphereOfInfluence = (body, parent) => body.soi ?? body.orbit.a * (body.mu / parent.mu) ** 0.4;

/** Position and velocity at time t (s) of an elliptical orbit round a body of gravitational parameter mu */
export function stateAt(orbit, mu, t) {
    const { a, e } = orbit;
    const n = Math.sqrt(mu / a ** 3);
    const M = wrap(orbit.m0 + n * (t - orbit.epoch));
    let E = e < 0.8 ? M : Math.PI;
    for (let i = 0; i < 30; i++) {                                  // Newton's method on Kepler's equation
        const step = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
        E -= step;
        if (Math.abs(step) < 1e-13) break;
    }
    const cE = Math.cos(E), sE = Math.sin(E), b = Math.sqrt(1 - e * e);
    const rate = n / (1 - e * cE);
    const x = a * (cE - e), y = a * b * sE, vx = -a * sE * rate, vy = a * b * cE * rate;
    const O = orbit.lan * DEG, w = orbit.argPe * DEG, i = orbit.inc * DEG;
    const cO = Math.cos(O), sO = Math.sin(O), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(i), si = Math.sin(i);
    const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
    const Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
    return { r: add(mul(P, x), mul(Q, y)), v: add(mul(P, vx), mul(Q, vy)) };
}

// Stumpff functions
function stumpff(z) {
    if (z > 1e-6) { const s = Math.sqrt(z); return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / s ** 3]; }
    if (z < -1e-6) { const s = Math.sqrt(-z); return [(Math.cosh(s) - 1) / -z, (Math.sinh(s) - s) / s ** 3]; }
    return [0.5 - z / 24, 1 / 6 - z / 120];
}

/**
 * Lambert's problem, less than one revolution (universal variables, Curtis algorithm 5.2): the velocities at
 * r1 and r2 of the orbit that gets from one to the other in dt seconds, turning the same way as `normal`.
 * Solved by bisection, which cannot run away. null when there is no solution (or the arc is a straight line).
 */
export function lambert(mu, r1, r2, dt, normal = [0, 0, 1]) {
    const R1 = len(r1), R2 = len(r2);
    let theta = Math.acos(clamp(dot(r1, r2) / (R1 * R2)));
    if (dot(cross(r1, r2), normal) < 0) theta = TAU - theta;
    const A = Math.sin(theta) * Math.sqrt(R1 * R2 / (1 - Math.cos(theta)));
    if (!Number.isFinite(A) || Math.abs(A) < 1e-6 * Math.sqrt(R1 * R2) || !(dt > 0)) return null;   // at 0° or 180° the plane is undefined
    const yAt = (z, C, S) => R1 + R2 + A * (z * S - 1) / Math.sqrt(C);
    let lo = -400, hi = TAU * TAU, z = 0, y = 0, C = 0, S = 0, time = 0;
    for (let i = 0; i < 100; i++) {
        z = (lo + hi) / 2;
        [C, S] = stumpff(z);
        y = yAt(z, C, S);
        if (y < 0) { lo = z; continue; }                            // below the shortest possible arc
        time = ((y / C) ** 1.5 * S + A * Math.sqrt(y)) / Math.sqrt(mu);
        if (time < dt) lo = z; else hi = z;
        if (Math.abs(time - dt) < 1e-9 * dt) break;
    }
    if (!(y > 0) || Math.abs(time - dt) > 1e-5 * dt) return null;
    const f = 1 - y / R1, g = A * Math.sqrt(y / mu), gdot = 1 - y / R2;
    return { v1: mul(sub(r2, mul(r1, f)), 1 / g), v2: mul(sub(mul(r2, gdot), r1), 1 / g), angle: theta };
}

/**
 * Whether the arc from (r, v), turning through `angle`, stays between the parent's surface (`floor`) and the
 * edge of its sphere of influence (`ceiling`). Only the apsides it actually passes count.
 */
export function flyable(mu, r, v, angle, floor = 0, ceiling = Infinity) {
    const R = len(r), rv = dot(r, v);
    const ev = mul(sub(mul(r, dot(v, v) - mu / R), mul(v, rv)), 1 / mu), e = len(ev);
    const h = cross(r, v), p = dot(h, h) / mu;
    const nu = wrap(Math.sign(rv || 1) * Math.acos(clamp(dot(ev, r) / (e * R || 1))));
    const passes = at => wrap(at - nu) <= angle;
    if (passes(0) && p / (1 + e) < floor) return false;
    return !(passes(Math.PI) && (e >= 1 || p / (1 - e) > ceiling));
}

// Speed at the periapsis of the hyperbola that has speed vSoi where it crosses the sphere of influence
const periapsisSpeed = (vSoi, mu, r, soi) => Math.sqrt(vSoi * vSoi + 2 * mu / r - 2 * mu / soi);

const captureBurn = (ctx, speed) => ctx.captureR == null ? 0
    : periapsisSpeed(speed, ctx.target.mu, ctx.captureR, ctx.targetSoi) - Math.sqrt(ctx.target.mu / ctx.captureR);

/**
 * The burn from an equatorial circular parking orbit (radius r) that leaves the sphere of influence with
 * velocity `rel` relative to the planet, whose own velocity is `prograde`.
 */
export function ejection(rel, prograde, mu, r, soi) {
    const vSoi = len(rel), d = mul(rel, 1 / vSoi);
    const vp = periapsisSpeed(vSoi, mu, r, soi), v0 = Math.sqrt(mu / r);
    // The hyperbola: semi-latus rectum, eccentricity, and how far it turns from periapsis to the edge
    const p = (r * vp) ** 2 / mu, e = p / r - 1;
    // Too gentle a departure: the orbit turns back before the edge and the craft never leaves
    const cosNu = (p / soi - 1) / e;
    if (cosNu < -1) return null;
    const nu = Math.acos(clamp(cosNu));
    const turn = nu + Math.PI / 2 - Math.atan2(e * Math.sin(nu), 1 + e * Math.cos(nu));
    // The burn point is on the equator, `turn` behind the departure direction. Leaving a big moon the turn can
    // pass 180°, which puts the burn on the other side and flips which way a tilted departure leans.
    const lean = Math.sin(turn) >= 0 ? 1 : -1;
    const flat = Math.hypot(d[0], d[1]);
    const c = Math.cos(turn) / flat;
    if (Math.abs(c) > 1) return null;                               // too steep to leave from an equatorial orbit
    const at = Math.atan2(d[1], d[0]) - (lean > 0 ? Math.acos(c) : TAU - Math.acos(c));
    const peri = [Math.cos(at), Math.sin(at), 0];
    const h = mul(cross(peri, d), lean);
    const inc = Math.acos(clamp(h[2] / len(h))) * Math.sign(d[2] || 1) * lean;
    // Where and how long after the burn the craft crosses the edge (Kepler's equation for the hyperbola, or
    // for the ellipse when the sphere of influence is so small the craft leaves before escaping)
    const half = Math.sqrt(Math.abs((e - 1) / (e + 1))) * Math.tan(nu / 2);
    const E = e > 1 ? 2 * Math.atanh(half) : 2 * Math.atan(half);
    const M = e > 1 ? e * Math.sinh(E) - E : E - e * Math.sin(E);
    const axis = mul(h, 1 / len(h)), side = cross(axis, peri);
    const exitOffset = mul(add(mul(peri, Math.cos(nu)), mul(side, Math.sin(nu))), soi);
    const progradeNow = vp * Math.cos(inc) - v0, normal = vp * Math.sin(inc);
    // How far the craft still has to travel to be "under" the planet's prograde (or retrograde) direction
    const toPrograde = wrap(Math.atan2(prograde[1], prograde[0]) - at);
    const outward = dot(rel, prograde) >= 0;
    return {
        dv: Math.hypot(progradeNow, normal), prograde: progradeNow, normal, inclination: inc,
        angle: outward ? toPrograde : wrap(toPrograde - Math.PI), angleTo: outward ? 'prograde' : 'retrograde',
        vInf: Math.sqrt(Math.max(0, vSoi * vSoi - 2 * mu / soi)),
        exitOffset, exitTime: M * Math.sqrt(Math.abs(p / (1 - e * e)) ** 3 / mu),
    };
}

/**
 * One transfer. ctx: { mu (parent), origin, target (bodies with .orbit, .mu, .radius), originSoi, targetSoi,
 * parkingR, captureR (null for no capture burn: flyby or aerocapture), floor, ceiling (see flyable) }.
 * null when it cannot be flown.
 */
export function transfer(ctx, depart, flight, from = stateAt(ctx.origin.orbit, ctx.mu, depart)) {
    const to = stateAt(ctx.target.orbit, ctx.mu, depart + flight);
    const arc = lambert(ctx.mu, from.r, to.r, flight, cross(from.r, from.v));
    if (!arc || !flyable(ctx.mu, from.r, arc.v1, arc.angle, ctx.floor, ctx.ceiling)) return null;
    const rel = sub(arc.v1, from.v);
    const out = ejection(rel, from.v, ctx.origin.mu, ctx.parkingR, ctx.originSoi);
    if (!out) return null;
    const arrive = len(sub(arc.v2, to.v));
    const capture = captureBurn(ctx, arrive);
    // How far ahead of the origin the destination is at departure (−180°…180°)
    const there = stateAt(ctx.target.orbit, ctx.mu, depart);
    const phase = Math.atan2(dot(cross(from.r, there.r), cross(from.r, from.v)) / len(cross(from.r, from.v)), dot(from.r, there.r));
    return {
        depart, flight, rel, arrive: depart + flight, ejection: out, capture, total: out.dv + capture,
        arrivalSpeed: arrive, angle: arc.angle, phase,
    };
}

/**
 * Corrects a transfer for what the quick model leaves out: the craft starts its trip round the parent from the
 * edge of the origin's sphere of influence, hours or days after the burn, not from the planet's centre. Finds
 * by Newton's method the departure velocity that, flown from where the craft really exits, still arrives on
 * time. If none is found the quick transfer comes back marked `rough`.
 */
export function aim(ctx, quick) {
    const prograde = stateAt(ctx.origin.orbit, ctx.mu, quick.depart).v;
    const to = stateAt(ctx.target.orbit, ctx.mu, quick.arrive);
    // How far velocity x is from the one needed from the exit point it produces
    const solve = x => {
        const out = ejection(x, prograde, ctx.origin.mu, ctx.parkingR, ctx.originSoi);
        if (!out) return null;
        const left = quick.depart + out.exitTime;
        const planet = stateAt(ctx.origin.orbit, ctx.mu, left);
        const arc = lambert(ctx.mu, add(planet.r, out.exitOffset), to.r, quick.arrive - left, cross(planet.r, planet.v));
        return arc && { x, out, arc, miss: sub(sub(arc.v1, planet.v), x) };
    };
    let now = solve(quick.rel);
    for (let i = 0; now && i < 30 && len(now.miss) > 0.01; i++) {
        const columns = [0, 1, 2].map(k => {
            const near = solve(now.x.map((v, n) => v + (n === k ? 0.05 : 0)));
            return near && mul(sub(near.miss, now.miss), 20);
        });
        if (columns.includes(null)) break;
        const [a, b, c] = columns, det = dot(a, cross(b, c)), m = mul(now.miss, -1);
        const step = [dot(m, cross(b, c)) / det, dot(a, cross(m, c)) / det, dot(a, cross(b, m)) / det];      // Cramer
        let next = null;
        for (let part = 1; part > 0.01 && !next; part /= 2) {      // shorten a step that overshoots
            const trial = solve(add(now.x, mul(step, part)));
            if (trial && len(trial.miss) < len(now.miss)) next = trial;
        }
        if (!next) break;
        now = next;
    }
    if (!now || !(len(now.miss) < 0.5)) return { ...quick, rough: true };
    const arrive = len(sub(now.arc.v2, to.v));
    const capture = captureBurn(ctx, arrive);
    return { ...quick, ejection: now.out, capture, total: now.out.dv + capture, arrivalSpeed: arrive, rough: false };
}

/** Time between windows, and the flight times worth searching (round the Hohmann half-orbit) */
export function searchSpan(ctx) {
    const T1 = period(ctx.origin.orbit, ctx.mu), T2 = period(ctx.target.orbit, ctx.mu);
    const retro = o => o.orbit.inc > 90 ? -1 : 1;
    const synodic = 1 / Math.abs(retro(ctx.origin) / T1 - retro(ctx.target) / T2);
    const hohmann = Math.PI * Math.sqrt(((ctx.origin.orbit.a + ctx.target.orbit.a) / 2) ** 3 / ctx.mu);
    return { synodic, hohmann, minFlight: 0.35 * hohmann, maxFlight: 2 * hohmann };
}

/** Total Δv over departure × flight time. Cells that cannot be flown are Infinity. */
export function porkchop(ctx, { from, to, minFlight, maxFlight }, width, height) {
    const grid = new Float64Array(width * height).fill(Infinity);
    let best = null;
    for (let x = 0; x < width; x++) {
        const depart = from + (to - from) * x / (width - 1);
        const state = stateAt(ctx.origin.orbit, ctx.mu, depart);
        for (let y = 0; y < height; y++) {
            const t = transfer(ctx, depart, minFlight + (maxFlight - minFlight) * y / (height - 1), state);
            if (!t) continue;
            grid[y * width + x] = t.total;
            if (!best || t.total < best.total) best = t;
        }
    }
    return { grid, best };
}

// Cheapest transfer near (depart, flight): a shrinking grid
function refine(ctx, start, stepD, stepF, earliest) {
    let best = start;
    for (let pass = 0; pass < 14; pass++) {
        const centre = best;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const t = transfer(ctx, Math.max(earliest, centre.depart + i * stepD / 2), centre.flight + j * stepF / 2);
            if (t && t.total < best.total) best = t;
        }
        stepD *= 0.6; stepF *= 0.6;
    }
    return best;
}

// aim(), and where the cheapest spot cannot be corrected (the edge of what can leave a big moon), the cheapest
// nearby flight time that can
function settle(ctx, quick) {
    const first = aim(ctx, quick);
    if (!first.rough) return first;
    const others = [0.97, 1.03, 0.92, 1.08, 0.85, 1.18, 0.75, 1.35]
        .map(k => transfer(ctx, quick.depart, quick.flight * k)).filter(Boolean)
        .map(t => aim(ctx, t)).filter(t => !t.rough);
    return others.sort((a, b) => a.total - b.total)[0] || first;
}

/** The next `count` windows from `earliest`: the cheapest transfer of each, in date order */
export function findWindows(ctx, earliest, count = 5) {
    const { synodic, minFlight, maxFlight } = searchSpan(ctx);
    const PER = 72, F = 60;
    const stepD = synodic / PER, stepF = (maxFlight - minFlight) / (F - 1);
    const columns = [];
    for (let x = 0; x <= PER * (count + 1); x++) {
        const depart = earliest + x * stepD;
        const state = stateAt(ctx.origin.orbit, ctx.mu, depart);
        let best = null;
        for (let y = 0; y < F; y++) {
            const t = transfer(ctx, depart, minFlight + y * stepF, state);
            if (t && (!best || t.total < best.total)) best = t;
        }
        columns.push(best);
    }
    // Local minima, cheapest first, one per synodic period
    const cost = i => columns[i]?.total ?? Infinity;
    const minima = [];
    for (let i = 0; i < columns.length - 1; i++) {
        if (columns[i] && (i === 0 || cost(i) <= cost(i - 1)) && cost(i) <= cost(i + 1)) minima.push(columns[i]);
    }
    const picked = [];
    for (const m of minima.sort((a, b) => a.total - b.total)) {
        if (picked.every(p => Math.abs(p.depart - m.depart) > 0.6 * synodic)) picked.push(m);
    }
    const windows = picked.sort((a, b) => a.depart - b.depart).map(w => refine(ctx, w, stepD, stepF, earliest));
    // A "window" that is cheapest right now and much dearer than the rest is only the tail of one just missed
    const usual = Math.min(...windows.slice(1).map(w => w.total));
    if (windows.length > 1 && windows[0].depart - earliest < stepD && windows[0].total > 1.15 * usual) windows.shift();
    return windows.slice(0, count).map(w => settle(ctx, w));
}
