// WSA Transfer Window Planner: the card at the top of the Flight Dynamics Center. The astrodynamics is in
// transfer.js; this reads the inputs, lists the next windows, draws the porkchop plot and the burn.
import { body as findBody, bodiesOf } from '../celestial-bodies.js';
import * as T from './transfer.js?v=1';

const SAVE_KEY = 'wsa-fdc-planner';
const CALENDARS = { kerbin: { day: 21600, year: 426 }, earth: { day: 86400, year: 365 } };
const W = 200, H = 150;                 // porkchop resolution
const DEG = 180 / Math.PI;
// Colour stops from cheapest to three times the cheapest
const STOPS = [[124, 232, 178], [154, 208, 255], [74, 111, 190], [60, 52, 120], [22, 22, 46]];

export function setupPlanner({ parseNumber, formatNumber, env }) {
    const card = document.getElementById('planner');
    const form = card.querySelector('form');
    const $ = name => card.querySelector(`[data-p="${name}"]`);
    const f = name => form.elements[name];
    const canvas = $('plot'), paint = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;

    let ctx = null, windows = [], plot = null, chosen = null, earliest = 0, job = 0;

    const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
    const save = () => {
        const data = Object.fromEntries(['from', 'to', 'year', 'day', 'calendar', 'park', 'arrival', 'capture'].map(n => [n, f(n).value]));
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* storage blocked */ }
    };

    // transfer.js runs in a worker; if that cannot start, here instead
    let worker = null, calls = 0;
    const pending = new Map();
    const direct = (fn, args) => T[fn](...args);
    try {
        worker = new Worker(new URL('./worker.js?v=1', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => { pending.get(data.id)?.resolve(data.result); pending.delete(data.id); };
        worker.onerror = () => {
            worker = null;
            for (const p of pending.values()) p.resolve(direct(p.fn, p.args));
            pending.clear();
        };
    } catch { /* no module workers */ }
    const call = (fn, ...args) => !worker ? Promise.resolve(direct(fn, args)) : new Promise(resolve => {
        pending.set(++calls, { resolve, fn, args });
        worker.postMessage({ id: calls, fn, args });
    });

    const cal = () => CALENDARS[f('calendar').value];
    const siblings = b => bodiesOf(env()).filter(o => o.parent === b.parent && o.id !== b.id);
    const get = id => findBody(id, env());
    const group = v => Math.round(v).toLocaleString('en-US');
    const num = (v, u, sig = 4) => `<span class="fdc-num">${formatNumber(v, sig)}</span> <span class="fdc-u">${u}</span>`;
    const sub = text => `<span class="fdc-sub">${text}</span>`;

    function date(t) {
        const { day, year } = cal();
        const days = Math.floor(t / day), rest = t - days * day;
        return {
            text: `Year ${Math.floor(days / year) + 1}, Day ${days % year + 1}`,
            clock: `${Math.floor(rest / 3600)}:${String(Math.floor(rest / 60) % 60).padStart(2, '0')}`,
        };
    }
    const span = s => {
        const days = s / cal().day;
        return `${formatNumber(days, days < 10 ? 2 : Math.max(3, String(Math.round(days)).length))} days`;
    };

    /* ---------- Inputs ---------- */

    function fillBodies() {
        const list = bodiesOf(env()).filter(b => b.parent && siblings(b).length);
        const keep = f('from').value || saved.from;
        const groups = new Map();
        for (const b of list) {
            if (!groups.has(b.parent)) {
                const g = document.createElement('optgroup');
                g.label = b.parent === 'kerbol' ? 'Planets' : `Moons of ${get(b.parent).name}`;
                groups.set(b.parent, g);
            }
            groups.get(b.parent).append(new Option(b.name, b.id));
        }
        f('from').replaceChildren(...groups.values());
        if (list.length) f('from').value = list.some(b => b.id === keep) ? keep : 'kerbin';
        fillTargets();
    }

    function fillTargets() {
        const origin = get(f('from').value);
        const keep = f('to').value || saved.to;
        const list = origin ? siblings(origin) : [];
        f('to').replaceChildren(...list.map(b => new Option(b.name, b.id)));
        if (list.length) f('to').value = list.some(b => b.id === keep) ? keep : (list.find(b => b.id === 'duna') || list[0]).id;
    }

    // A low orbit that clears the atmosphere and fits inside a small moon's sphere of influence
    function lowOrbit(b) {
        const soi = T.sphereOfInfluence(b, get(b.parent));
        let alt = b.atmosphere >= 100e3 ? b.atmosphere + 20e3 : 100e3;
        if (b.radius + alt > soi / 2) alt = Math.max(5e3, Math.round((soi / 2 - b.radius) / 1e3) * 1e3);
        return alt / 1000;
    }

    function readContext() {
        const errors = {};
        const origin = get(f('from').value), target = get(f('to').value), parent = get(origin.parent);
        const originSoi = T.sphereOfInfluence(origin, parent), targetSoi = T.sphereOfInfluence(target, parent);
        const altitude = (name, b, soi) => {
            const alt = parseNumber(f(name).value) * 1000;
            if (!(alt >= 0)) errors[name] = 'Enter the altitude.';
            else if (b.radius + alt >= soi) errors[name] = `That is outside the sphere of influence of ${b.name}.`;
            return alt;
        };
        const park = altitude('park', origin, originSoi);
        const capturing = f('arrival').value === 'orbit';
        const cap = capturing ? altitude('capture', target, targetSoi) : null;
        const year = parseNumber(f('year').value), day = parseNumber(f('day').value);
        if (!(year >= 1 && year <= 10000 && Number.isInteger(year))) errors.year = 'Enter a year from 1 to 10000.';
        if (!(day >= 1 && day <= cal().year && Number.isInteger(day))) errors.day = `Enter a day from 1 to ${cal().year}.`;
        showErrors(errors);
        if (Object.keys(errors).length) return null;
        earliest = ((year - 1) * cal().year + day - 1) * cal().day;
        return {
            mu: parent.mu, parent, origin, target, originSoi, targetSoi, park, cap,
            parkingR: origin.radius + park, captureR: capturing ? target.radius + cap : null,
            floor: parent.radius + parent.atmosphere,
            ceiling: parent.parent ? T.sphereOfInfluence(parent, get(parent.parent)) : Infinity,
        };
    }

    function showErrors(errors) {
        form.querySelectorAll('.fdc-error').forEach(e => e.remove());
        form.querySelectorAll('[aria-invalid]').forEach(e => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
        for (const [name, message] of Object.entries(errors)) {
            const input = f(name), p = document.createElement('p');
            p.className = 'fdc-error';
            p.id = `${input.id}-error`;
            p.textContent = message;
            input.closest('.fdc-field').append(p);
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', p.id);
        }
    }

    /* ---------- Search ---------- */

    function message(text) {
        $('status').textContent = text;
        $('status').hidden = !text;
    }

    function clear(text) {
        job++;                              // drop any search still running
        windows = []; plot = chosen = null;
        card.classList.add('fdc-no-result');
        message(text);
    }

    function search() {
        const supported = bodiesOf(env()).length > 0;
        for (const el of form.elements) el.disabled = !supported;
        $('plot-box').hidden = !supported;
        if (!supported) { showErrors({}); return clear('No orbit data for this planet system. Choose the stock or Outer Planets Mod system above.'); }
        f('capture').closest('.fdc-field').hidden = f('arrival').value !== 'orbit';
        ctx = readContext();
        if (!ctx) return clear('Check the highlighted inputs.');
        save();
        if (!(T.searchSpan(ctx).synodic < 1000 * T.searchSpan(ctx).hohmann)) return clear('These two share the same orbit, so no transfer window ever comes round.');
        card.classList.add('fdc-no-result');       // old results must not sit under new inputs
        message('Calculating…');
        const mine = ++job;
        call('findWindows', ctx, earliest, 5).then(async found => {
            if (mine !== job) return;
            if (!found.length) return clear('No transfer found. Try another parking orbit.');
            windows = found;
            listWindows();
            if (!await openWindow(0)) return;
            card.classList.remove('fdc-no-result');
            message('');
            $('live').textContent = `Next window: ${date(windows[0].depart).text}. Total ${group(windows[0].total)} metres per second.`;
        });
    }

    function listWindows() {
        const cheapest = Math.min(...windows.map(w => w.total));
        $('windows').innerHTML = windows.map((w, i) => `
            <tr>
                <th scope="row"><button type="button" data-window="${i}">${date(w.depart).text}</button>${w.total === cheapest ? '<span class="fdc-best">Cheapest</span>' : ''}</th>
                <td>${span(w.flight)}</td>
                <td>${group(w.ejection.dv)}</td>
                <td>${ctx.captureR == null ? '—' : group(w.capture)}</td>
                <td>${group(w.total)}</td>
            </tr>`).join('');
    }

    // false when a newer search or window has taken over while the plot was computed
    async function openWindow(i) {
        const w = windows[i], mine = ++job;
        $('windows').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.window) === i)));
        const { synodic, minFlight, maxFlight } = T.searchSpan(ctx);
        const from = Math.max(earliest, w.depart - synodic / 2);
        const range = { from, to: from + synodic, minFlight, maxFlight };
        const result = await call('porkchop', ctx, range, W, H);
        if (mine !== job) return false;
        plot = { ...range, ...result, min: w.total };
        for (const v of plot.grid) if (v < plot.min) plot.min = v;
        plot.image = paint.createImageData(W, H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const v = plot.grid[y * W + x], o = ((H - 1 - y) * W + x) * 4;
            const k = Number.isFinite(v) ? Math.min(1, Math.log(v / plot.min) / Math.log(3)) * (STOPS.length - 1) : null;
            const a = k == null ? 0 : Math.min(STOPS.length - 2, Math.floor(k));
            for (let c = 0; c < 3; c++) plot.image.data[o + c] = k == null ? 8 : STOPS[a][c] + (STOPS[a + 1][c] - STOPS[a][c]) * (k - a);
            plot.image.data[o + 3] = 255;
        }
        $('x-from').textContent = date(range.from).text;
        $('x-to').textContent = date(range.to).text;
        $('y-from').textContent = span(range.minFlight);
        $('y-to').textContent = span(range.maxFlight);
        $('legend-min').textContent = `${group(plot.min)} m/s`;
        $('legend-max').textContent = `${group(plot.min * 3)} m/s or more`;
        show(w);
        return true;
    }

    /* ---------- One transfer ---------- */

    function show(t) {
        chosen = t;
        paint.putImageData(plot.image, 0, 0);
        const x = (t.depart - plot.from) / (plot.to - plot.from) * (W - 1);
        const y = (H - 1) * (1 - (t.flight - plot.minFlight) / (plot.maxFlight - plot.minFlight));
        paint.lineWidth = 1;
        for (const [colour, r] of [['#000', 5], ['#fff', 4]]) {
            paint.strokeStyle = colour;
            paint.beginPath();
            paint.arc(x, y, r, 0, 2 * Math.PI);
            paint.stroke();
        }
        const e = t.ejection, phase = t.phase * DEG, angle = e.angle * DEG;
        const leave = date(t.depart), land = date(t.arrive);
        const values = {
            depart: `<span class="fdc-num">${leave.text}</span>${sub(`${leave.clock} · UT ${group(t.depart)} s`)}`,
            arrive: `<span class="fdc-num">${land.text}</span>${sub(`${land.clock} · UT ${group(t.arrive)} s`)}`,
            wait: `<span class="fdc-num">${span(t.depart - earliest)}</span>`,
            flight: `<span class="fdc-num">${span(t.flight)}</span>`,
            prograde: num(e.prograde, 'm/s'),
            normal: num(Math.abs(e.normal) < 0.05 ? 0 : e.normal, 'm/s'),
            ejection: num(e.dv, 'm/s'),
            angle: num(angle, '°') + sub(e.angleTo === 'prograde' ? `before ${ctx.origin.name}'s prograde` : `before ${ctx.origin.name}'s retrograde`),
            phase: num(phase, '°') + sub(phase >= 0 ? `${ctx.target.name} is ahead` : `${ctx.target.name} is behind`),
            capture: ctx.captureR == null ? '<span class="fdc-text">No capture burn</span>' : num(t.capture, 'm/s'),
            total: num(t.total, 'm/s'),
            approach: num(t.arrivalSpeed, 'm/s'),
        };
        for (const dd of card.querySelectorAll('[data-out]')) dd.innerHTML = values[dd.dataset.out];
        const warnings = [];
        if (t.rough) warnings.push('This burn could not be corrected for leaving the sphere of influence: treat it as a rough guide.');
        if (ctx.park < ctx.origin.atmosphere) warnings.push(`The parking orbit is inside the atmosphere of ${ctx.origin.name}.`);
        if (ctx.cap != null && ctx.cap < ctx.target.atmosphere) warnings.push(`The arrival orbit is inside the atmosphere of ${ctx.target.name}.`);
        $('note').innerHTML = warnings.map(w => `<span class="fdc-warn">${w}</span> `).join('');
        drawBurn(e);
    }

    // Looking down on the origin: its prograde points up, the craft circles anticlockwise
    function drawBurn(e) {
        const ahead = (e.angleTo === 'prograde' ? e.angle : e.angle + Math.PI) % (2 * Math.PI);
        const at = Math.PI / 2 - ahead;
        const point = (a, r) => `${(r * Math.cos(a)).toFixed(1)} ${(-r * Math.sin(a)).toFixed(1)}`;
        const mark = e.angleTo === 'prograde' ? Math.PI / 2 : -Math.PI / 2;
        const sweep = e.angle;
        $('burn').innerHTML = `
            <circle class="fdc-d-body" r="24"/>
            <circle class="fdc-d-orbit1" r="52"/>
            <path class="fdc-d-prograde" d="M 0 -28 L 0 -92 M -6 -83 L 0 -92 L 6 -83"/>
            <text class="fdc-d-label" x="8" y="-84">prograde</text>
            <path class="fdc-d-transfer" d="M 0 0 L ${point(mark, 52)} M 0 0 L ${point(at, 52)}"/>
            <path class="fdc-d-orbit2" d="M ${point(at, 36)} A 36 36 0 ${sweep > Math.PI ? 1 : 0} 0 ${point(mark, 36)}"/>
            <circle class="fdc-d-burn" cx="${(52 * Math.cos(at)).toFixed(1)}" cy="${(-52 * Math.sin(at)).toFixed(1)}" r="5"/>
            <text class="fdc-d-label" x="${(72 * Math.cos(at)).toFixed(1)}" y="${(-72 * Math.sin(at) + 3).toFixed(1)}" text-anchor="middle">burn</text>`;
    }

    /* ---------- Picking on the plot ---------- */

    function pick(depart, flight) {
        const t = T.transfer(ctx, Math.min(plot.to, Math.max(plot.from, depart)), Math.min(plot.maxFlight, Math.max(plot.minFlight, flight)));
        if (t) show(T.aim(ctx, t));
        else $('note').innerHTML = '<span class="fdc-warn">That date and flight time cannot be flown from this parking orbit.</span>';
    }
    canvas.addEventListener('click', e => {
        if (!plot) return;
        const r = canvas.getBoundingClientRect();
        pick(plot.from + (plot.to - plot.from) * (e.clientX - r.left) / r.width,
            plot.minFlight + (plot.maxFlight - plot.minFlight) * (1 - (e.clientY - r.top) / r.height));
    });
    canvas.addEventListener('keydown', e => {
        const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (!move || !plot) return;
        e.preventDefault();
        const k = e.shiftKey ? 10 : 1;
        pick(chosen.depart + move[0] * k * (plot.to - plot.from) / (W - 1), chosen.flight + move[1] * k * (plot.maxFlight - plot.minFlight) / (H - 1));
        $('live').textContent = `Total ${group(chosen.total)} metres per second.`;
    });
    $('windows').addEventListener('click', e => {
        const b = e.target.closest('button[data-window]');
        if (b) openWindow(Number(b.dataset.window));
    });

    /* ---------- Start ---------- */

    for (const name of ['year', 'day', 'calendar', 'park', 'arrival', 'capture']) {
        const el = f(name), was = el.value;
        if (saved[name] != null) el.value = saved[name];
        if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.value = was;     // a saved choice that no longer exists
    }
    fillBodies();
    const defaults = which => { const b = get(f(which === 'park' ? 'from' : 'to').value); if (b) f(which).value = lowOrbit(b); };
    if (saved.park == null) defaults('park');
    if (saved.capture == null) defaults('capture');

    form.addEventListener('change', e => {
        if (e.target.name === 'from') { fillTargets(); defaults('park'); defaults('capture'); }
        if (e.target.name === 'to') defaults('capture');
        search();
    });
    form.addEventListener('submit', e => { e.preventDefault(); search(); });
    search();

    return { refresh() { fillBodies(); if (bodiesOf(env()).length) { defaults('park'); defaults('capture'); } search(); } };
}
