// Mission Map: orbital mechanics. Every path here is a Keplerian conic about one body (parking circles, Hohmann
// transfer ellipses, climbs, descents and phasing laps); speed changes only at burns, and samples are evenly spaced
// in TIME, so the craft moves fast low down and slowly far out. The one exception is a drag descent, which no conic
// describes. Pure functions, no DOM and no three.js, so they can be tested alone.
//
// A transfer is the textbook Hohmann case: half an ellipse about the body both ends orbit, leaving one parking orbit
// and arriving at the other exactly touching both, with the small pull of the two bodies themselves left out on the
// way. It needs the ends to sit opposite each other, which the map's layout arranges (bodies.js). Planets and moons
// stay where they are drawn: that is where the craft meets them.
// Work is in the orbital plane: [u, v] = [x, -z], angles counter-clockwise from +u, prograde.
import { body, position } from './bodies.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const len = a => Math.hypot(a[0], a[1]);
const polar = (r, th) => [r * Math.cos(th), r * Math.sin(th)];
const wrap = x => ((x % TAU) + TAU) % TAU;

export const flat = id => { const p = position(id); return [p[0], -p[2]]; };
const radiusOf = id => body(id).radius;
const heightOf = id => position(id)[1];

/* ---------- Conics (gravity is set to 1: it scales the clock, not the shape, and each path is timed on its own) ---------- */

// p: semi-latus rectum, e: eccentricity, w: direction of periapsis; all paths here run prograde
export const conic = (e, p, w) => ({ e, p, w });
export const radiusAt = (c, nu) => c.p / (1 + c.e * Math.cos(nu));
export const pointOf = (c, nu) => polar(radiusAt(c, nu), c.w + nu);
export function velocityOf(c, nu) {
    const th = c.w + nu, k = Math.sqrt(1 / c.p), vr = k * c.e * Math.sin(nu), vt = k * (1 + c.e * Math.cos(nu));
    return [vr * Math.cos(th) - vt * Math.sin(th), vr * Math.sin(th) + vt * Math.cos(th)];
}
/** The ellipse with these low and high points, the low one in direction w */
export const ellipse = (low, high, w) => conic((high - low) / (high + low), 2 * low * high / (low + high), w);
const circle = r => conic(0, r, 0);

/** Time from periapsis at true anomaly nu (ellipses only: every path on the map is one) */
export function timeAt(c, nu) {
    const e = c.e, a = c.p / (1 - e * e), turns = Math.round(nu / TAU), x = nu - turns * TAU;
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(x / 2));
    return (E - e * Math.sin(E) + turns * TAU) * Math.sqrt(a ** 3);
}
// The inverse, by bisection between the ends of the arc (time rises with true anomaly)
function nuAtTime(c, t, lo, hi) {
    for (let i = 0; i < 50; i++) {
        const mid = (lo + hi) / 2;
        if (timeAt(c, mid) < t) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
}
/** n + 1 points along the arc from nu0 to nu1, evenly spaced in time */
export function sample(c, nu0, nu1, n) {
    const t0 = timeAt(c, nu0), t1 = timeAt(c, nu1), out = [];
    for (let i = 0; i <= n; i++) {
        const nu = i === 0 ? nu0 : i === n ? nu1 : nuAtTime(c, t0 + (t1 - t0) * i / n, nu0, nu1);
        out.push(pointOf(c, nu));
    }
    return out;
}

/* ---------- Segments ---------- */

// A segment is a run of points in map coordinates [u, v, y], with its share of the leg's replay time, the burn
// that starts it (if any), and what it is (for tests): centre and conic.
function segment(center, c, nu0, nu1, weight, burn) {
    const o = flat(center), y = heightOf(center);
    // enough points that a whole lap still looks round
    const n = Math.max(24, Math.round(weight * 160), Math.ceil(Math.abs(nu1 - nu0) / (4 * DEG)));
    const points = sample(c, nu0, nu1, n).map(p => { const q = add(o, p); return [q[0], q[1], y]; });
    return { points, weight, burn: burn || null, center, conic: c, nu0, nu1 };
}
// `from` and `to` are angles about the body; the sweep is at least `least` (so a parking orbit can be seen)
function coast(center, r, from, to, weight, least = 100 * DEG, burn) {
    let sweep = wrap(to - from);
    if (sweep < least - 1e-9) sweep += TAU;
    return segment(center, circle(r), from, from + sweep, weight, burn);
}

/* ---------- Climbing and descending ---------- */

// An ellipse with its high point at `top` whose low point is well inside the body, and the anomaly where it meets
// the surface: the part above that is a climb or a fall
function arcToTop(center, top) {
    const R = radiusOf(center), c = ellipse(R * 0.35, top, 0);
    return { c, ground: Math.acos((c.p / R - 1) / c.e) };
}

/** Surface to a circular orbit of radius r: climb on a suborbital ellipse, then burn to circularize at the top */
export function ascent(center, angle, r) {
    const { c, ground } = arcToTop(center, r);
    c.w = angle - ground;
    const end = angle + (Math.PI - ground);
    return { segments: [segment(center, c, ground, Math.PI, 0.75, 'Launch'), coast(center, r, end, end + Math.PI * 0.75, 0.25, 0, 'Circularization burn')], angle: end + Math.PI * 0.75 };
}

/** Circular orbit to the surface: coast, a deorbit burn, fall on the ellipse to the ground */
export function descent(center, r, angle) {
    const { c, ground } = arcToTop(center, r);
    const burnAt = angle + 120 * DEG;
    c.w = burnAt - Math.PI;
    return { segments: [coast(center, r, angle, burnAt, 0.25, 0), segment(center, c, Math.PI, TAU - ground, 0.75, 'Deorbit burn')],
        angle: burnAt + (Math.PI - ground), arrive: 'Landing burn' };
}

/** A ballistic hop: up from the surface to radius `top` and down again `downrange` further round */
export function hop(center, angle, top, downrange) {
    const R = radiusOf(center), half = downrange / 2, ground = Math.PI - half;
    const e = (top - R) / (top + R * Math.cos(ground));
    const c = ellipse(top * (1 - e) / (1 + e), top, angle - ground);
    return {
        up: { segments: [segment(center, c, ground, Math.PI, 1, 'Launch')], angle: angle + half },
        down: { segments: [segment(center, c, Math.PI, TAU - ground, 1)], angle: angle + downrange, arrive: 'Landing burn' },
    };
}

/** Rendezvous with something at `station` on the same circle: one slightly faster lap on a lower ellipse */
export function phasing(center, r, angle, station) {
    const low = Math.max(radiusOf(center) * 1.3, r * 0.82), c = ellipse(low, r, station - Math.PI);
    return { segments: [coast(center, r, angle, station, 0.3), segment(center, c, Math.PI, Math.PI * 3, 0.7, 'Phasing burn')], angle: station, arrive: 'Docking burn' };
}

/* ---------- Transfers ---------- */

/** Half an ellipse about `center`, from radius r1 in direction th to radius r2 on the opposite side */
function hohmann(center, r1, th, r2, weight, burn) {
    const up = r2 >= r1, c = ellipse(Math.min(r1, r2), Math.max(r1, r2), up ? th : th - Math.PI);
    return segment(center, c, up ? 0 : Math.PI, up ? Math.PI : TAU, weight, burn);
}
const bearing = (from, to) => { const a = flat(from), b = flat(to); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
const distance = (a, b) => len([flat(a)[0] - flat(b)[0], flat(a)[1] - flat(b)[1]]);
const opposite = (a, b) => Math.abs(wrap(a - b) - Math.PI) < 2 * DEG;

/** The capture burn, and a good part of the first orbit after it */
export function capture(center, r, angle) {
    return coast(center, r, angle, angle + Math.PI * 1.25, 0.12, 0, 'Capture burn');
}

/**
 * From a parking circle of radius r0 about `origin` to one of radius rt about `target`. Null when the two ends are
 * not opposite each other on the map, or are not a parent, child or sibling pair.
 */
export function transfer(origin, r0, angle, target, rt) {
    const parent = id => body(id).parent;
    const hub = parent(target) === origin ? origin : parent(origin) === target ? target : parent(origin) === parent(target) ? parent(origin) : null;
    if (!hub) return null;
    // the burn is made, and the arrival is, on the far side of each end body as seen from the hub
    let leave, arrive, r1, r2;
    if (origin === hub) {
        arrive = bearing(hub, target); leave = arrive + Math.PI;
        r1 = r0; r2 = distance(hub, target) + rt;
    } else if (target === hub) {
        leave = bearing(hub, origin); arrive = leave + Math.PI;
        r1 = distance(hub, origin) + r0; r2 = rt;
    } else {
        leave = bearing(hub, origin); arrive = bearing(hub, target);
        if (!opposite(leave, arrive)) return null;
        r1 = distance(hub, origin) + r0; r2 = distance(hub, target) + rt;
    }
    const long = hohmann(hub, r1, leave, r2, 0.68, `Transfer burn to ${body(target).name}`);
    // between bodies at different heights (Minmus's orbit is tilted) the arc climbs steadily from one to the other
    const y0 = heightOf(origin), y1 = heightOf(target);
    long.points.forEach((p, i) => { p[2] = y0 + (y1 - y0) * i / (long.points.length - 1); });
    return { segments: [coast(origin, r0, angle, leave, 0.2), long, capture(target, rt, arrive)], angle: arrive + Math.PI * 1.25 };
}

/**
 * A burn that leaves `origin` for an orbit round its parent reaching out to (or in to) radius `far`, followed
 * `sweep` of the way round. Returns the whole orbit as `loop` too.
 */
export function depart(origin, r0, angle, far, sweep) {
    const hub = body(origin).parent, leave = bearing(hub, origin), home = distance(hub, origin) + r0;
    const out = far > home, c = ellipse(Math.min(home, far), Math.max(home, far), out ? leave : leave - Math.PI);
    const from = out ? 0 : Math.PI;
    const segments = [coast(origin, r0, angle, leave, 0.2), segment(hub, c, from, from + sweep, 0.8, 'Escape burn')];
    return { segments, loop: segment(hub, c, from, from + TAU, 1), out: { hub, far, leave } };
}

/** Back from half way round such an orbit, arriving at radius rt about `origin` */
export function comeHome(origin, left, rt) {
    const { hub, far, leave } = left.out, home = distance(hub, origin) + rt;
    // the second half: the same far point, a slightly different near one (a small correction out there)
    const back = hohmann(hub, far, leave + Math.PI, home, 1, 'Course correction');
    return { segments: [back], angle: leave };
}

/** Atmospheric entry from a low pass down to the ground. Drag, not a conic: the path just sinks as it goes round. */
export function entry(center, r, angle, sweep = 75 * DEG) {
    const R = radiusOf(center), o = flat(center), y = heightOf(center), points = [];
    for (let i = 0; i <= 80; i++) {
        const k = i / 80, p = add(o, polar(r - (r - R) * k * k, angle + sweep * (k - 0.25 * k * k)));
        points.push([p[0], p[1], y]);
    }
    return { segments: [{ points, weight: 1, burn: 'Atmospheric entry', center, drag: true }], angle: angle + sweep * 0.75, arrive: 'Touchdown' };
}
