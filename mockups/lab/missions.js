// Experiment: missions as a journey outward from Kerbin. One 3D scene sits behind the page and the flight logs
// (journey.js); each screen is a place and a camera view, with the missions that went there.
import { createJourney, VIEWS, viewFor, padFor, LAUNCHERS } from './journey.js';
import { snapStops } from '../../stories.js?v=3';

    const data = window.WSA, $ = (s, r = document) => r.querySelector(s);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const photo = n => `images/gallery/missions/${n}.jpg`, lab = n => `mockups/lab/${n}`, art = n => `mockups/redesign/assets/${n}`;
    const WORLD = { kerbin: art('u-kgoss.jpg'), mun: art('u-luna.jpg'), minmus: lab('u-minmus.jpg'), duna: art('u-fammok.jpg'), jool: lab('u-jool.jpg'), solar: lab('u-kerbol.jpg') };
    // ordered outward from Kerbin, so that later each step can be one camera move
    const PLACES = [['ground', 'On Kerbin', photo('autoland-pad-landing')], ['orbit', 'Kerbin orbit', WORLD.kerbin], ['mun', 'The Mun', WORLD.mun],
        ['minmus', 'Minmus', WORLD.minmus], ['duna', 'Duna', WORLD.duna], ['further', 'Further out', WORLD.solar]];
    const placeOf = m => { const d = m.destination || ''; return /jool|asteroid/i.test(d) ? 'further' : /minmus/i.test(d) ? 'minmus' : /duna/i.test(d) ? 'duna'
        : /mun\b/i.test(d) ? 'mun' : /kgoss|orbit/i.test(d) ? 'orbit' : 'ground'; };
    const COVER = { 'minmus-firework': photo('minmus-firework-on-surface'), 'aegis-tests': photo('autoland-pad-landing'), 'astra-telescope': photo('astra-telescope-launch'),
        odysseus: photo('odysseus-test'), 'fsx-3': photo('fsx-3-mach-5'), 'manta-ray': photo('manta-ray-sunrise-1') };
    const CUTOUT = { 'kgoss-1': art('kgoss.png'), 'mk2-ssto': art('ssto.png') };    // no photo: the craft's 3D model over its world
    const SHOTS = { 'In Kerbin orbit': 'minmus-firework-kerbin-orbit', 'On the surface of Minmus': 'minmus-firework-on-surface', 'Reentry': 'minmus-firework-reentry-closeup',
        'Landing burn': 'minmus-firework-landing-burn', 'Splashdown': 'minmus-firework-splashdown' };

    // where each photo's subject sits, so a narrow screen crops around it
    const FOCUS = { 'minmus-firework-on-surface': '74% 40%', 'autoland-pad-landing': '50% 30%', 'minmus-firework-landing-burn': '62% 50%' };
    const title = s => esc(s);                                       // as written, so the Chinese dictionary finds it
    const worldOf = text => /jool|laythe|vall/i.test(text) ? 'jool' : /duna/i.test(text) ? 'duna' : /minmus/i.test(text) ? 'minmus'
        : /mun\b/i.test(text) ? 'mun' : /asteroid|solar/i.test(text) ? 'solar' : 'kerbin';
    function placeName(p) {
        if (!p) return '';
        if (p === 'kgoss') return 'KGOSS';
        if (p.startsWith('solar:')) return 'Solar orbit';
        const [body, where = ''] = p.split('/'), name = body[0].toUpperCase() + body.slice(1);
        return /^surface/.test(where) ? `${name} surface` : /^air/.test(where) ? `${name} atmosphere` : where === 'apex' ? 'Top of the climb' : `${name} orbit`;
    }
    const stops = m => m.route?.legs?.length ? [m.route.start, ...m.route.legs.map(l => l.to)] : [];
    const facts = m => [['Crew', Array.isArray(m.crew) ? m.crew.length : m.crew], ['Destination', m.destination], ['Launcher', m.launchVehicle]].filter(([, v]) => v);
    const factList = m => `<dl class="xp-facts">${facts(m).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
    const bg = m => COVER[m.id] || WORLD[worldOf(m.destination || 'Kerbin')];
    const picture = (src, cut) => `<div class="xp-bg" aria-hidden="true"><img src="${src}" alt="" loading="lazy" style="--focus:${FOCUS[src.split('/').pop().replace('.jpg', '')] || ''}">${cut ? `<img class="xp-cut" src="${cut}" alt="" loading="lazy">` : ''}</div>`;

    const card = m => {
        const thumb = COVER[m.id] || CUTOUT[m.id];
        return `<button type="button" class="xp-card" data-id="${esc(m.id)}">
            ${thumb ? `<img src="${thumb}" alt="" loading="lazy">` : ''}
            <span><b>${title(m.name)}</b><small>${esc(m.outcome || '')}</small></span>
        </button>`;
    };
    const at = key => data.MISSIONS.filter(m => placeOf(m) === key);
    const used = PLACES.filter(([key]) => at(key).length);
    const LOOKS = { ground: ['pad'], orbit: ['kgoss', 'rings'], mun: ['munOrbit', 'munGround'], minmus: ['minmusOrbit', 'minmusGround'], duna: ['dunaOrbit', 'dawn'], further: ['jool', 'deep'] };
    const SCALE = 'The pad is at true scale. In space, orbit heights round Kerbin are to scale; craft are enlarged and the worlds moved closer.';
    const threes = list => Array.from({ length: Math.ceil(list.length / 3) }, (_, i) => list.slice(i * 3, i * 3 + 3));
    $('.xp-list').innerHTML = used.map(([key, name, src]) => threes(at(key)).map((group, i) => `
        <section class="xp-frame xp-place" data-place="${key}" data-view="${LOOKS[key][Math.min(i, LOOKS[key].length - 1)]}"${i ? '' : ` id="at-${key}"`}>
            ${picture(src)}
            <div class="xp-words">
                <h2>${name}</h2>
                <div class="xp-cards">${group.map(card).join('')}</div>
                <details class="xp-scale"${matchMedia('(max-width: 760px)').matches ? '' : ' open'}><summary>About the scale</summary><p>${SCALE}</p></details>
            </div>
        </section>`).join('')).join('');
    const bar = $('.xp-filter');
    bar.innerHTML = used.map(([key, name]) => `<button type="button" data-g="${key}">${name} <span>${at(key).length}</span></button>`).join('');
    bar.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (b) scrollTo({ top: $('#at-' + b.dataset.g).getBoundingClientRect().top + scrollY, behavior: 'instant' });
    });
    // the place on screen is marked in the bar
    const seen = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach(e => {
        for (const b of bar.children) {
            const here = b.dataset.g === e.target.dataset.place;
            b.toggleAttribute('aria-current', here);
            if (here) bar.scrollTo({ left: b.offsetLeft - bar.clientWidth / 2 + b.offsetWidth / 2 });
        }
    }), { threshold: 0.6 });
    document.querySelectorAll('.xp-place').forEach(f => seen.observe(f));

    // once the header has scrolled away on a phone, the two floating buttons move up beside the jump bar
    const lifted = () => document.body.classList.toggle('xp-scrolled', scrollY > 90);
    addEventListener('scroll', lifted, { passive: true }); lifted();

    /* ---------- the sky ---------- */
    const sky = $('.xp-sky');
    let journey = null;
    try { journey = createJourney(sky); } catch (e) { document.body.classList.add('no3d'); }
    const DOCKS = { 'kgoss-1': [/docked and assembled/i, { module: 4 }], 'seraph-haven': [/docked/i, { module: 2 }], 'aegis-crew-2': [/crew exchange/i, { craft: 'aegis-crew-2' }],
        'mk2-ssto': [/docking aborted/i, { craft: 'ssto' }] };                  // the aborted one stops short and backs away
    const NOT_RECORDED = { 'aegis-crew-2': 'Illustration: it used one of the main ports on the station core', 'mk2-ssto': 'Illustration: how close it got is not recorded' };
    // which screens play a moment: said outright, from what each record describes
    const at_ = (kind, site, craft = null) => ({ kind, site, craft });
    const MOMENTS = {
        'minmus-firework': [[/eight fireworks/i, at_('fireworks', 'minmusGround', 'minmus-firework')], [/surface of minmus/i, at_('land', 'minmusGround', 'minmus-firework')],
            [/^reentry/i, at_('reentry', 'air', 'minmus-firework')], [/splashdown/i, at_('splash', 'coast', 'minmus-firework')]],
        'project-kepler': [[/^reentry/i, at_('reentry', 'air', 'project-kepler')], [/parachute failure/i, at_('slam', 'coast', 'project-kepler')]],
        'fammok-2': [[/parachute problem/i, at_('slam', 'dunaGround', 'fammok-2')], [/landing on duna/i, at_('land', 'dunaGround', 'fammok-2')]],
        'fammok-2-minmus-mun': [[/landing on minmus/i, at_('land', 'minmusGround', 'fammok-2')]],
        'silver-connect': [[/landed on the mun/i, at_('land', 'munGround', 'silver-connect')]],
        'silver-bridge': [[/recovery/i, at_('push', 'low', 'silver-bridge')]],
        'aegis-tests': [[/target-pad landing/i, at_('padLanding')]],
    };
    const momentFor = (id, el) => (MOMENTS[id] || []).find(([when]) => [...el.querySelectorAll('h3')].some(t => when.test(t.textContent)))?.[1];
    const pageScreens = () => [...document.querySelectorAll('.xp-place')].map(el => ({ el, view: VIEWS[el.dataset.view], dock: el.dataset.view === 'kgoss' ? { module: 2 } : null }));
    const lookAtPage = () => journey?.watch(window, pageScreens(), document.body);
    lookAtPage();

    /* ---------- the whole system: pull back to a wide canvas you can drag across, then tap a world to go there ---------- */
    const WORLD_PINS = { kerbin: [['ground', 'On Kerbin', 1], ['orbit', 'Kerbin orbit', 1]], mun: [['mun', 'The Mun', -1]], minmus: [['minmus', 'Minmus', 1]], duna: [['duna', 'Duna', 1]], jool: [['further', 'Further out', 1]] };
    const sys = document.createElement('div');
    sys.className = 'xp-roam'; sys.hidden = true;
    sys.innerHTML = '<p class="xp-roam-hint">Drag to look across the system. Pinch or scroll to zoom. Tap a place to go there.</p><button type="button" class="xp-roam-back">Back to reading</button><div class="xp-pins"></div>';
    document.body.append(sys);
    const pinBox = $('.xp-pins', sys), pinEls = [];
    for (const [world, list] of Object.entries(WORLD_PINS)) list.forEach(([key, name, side], i) => {
        const n = at(key).length;
        if (!n) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'xp-pin'; b.dataset.key = key;
        b.innerHTML = `<b>${name}</b><small>${n === 1 ? '1 mission' : n + ' missions'}</small>`;
        b.addEventListener('click', () => leave(key));
        pinBox.append(b); pinEls.push({ b, world, i, side });
    });
    const roamBtn = document.createElement('button');
    roamBtn.type = 'button'; roamBtn.className = 'xp-roam-btn'; roamBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="9"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg><span>Whole system</span>';
    if (journey) document.body.append(roamBtn);
    function frameLabels(p) {
        for (const { b, world, i, side } of pinEls) {
            const q = p[world], r = Math.min(q.r, 140);
            b.style.transform = side < 0 ? `translate(${q.x.toFixed(1)}px, ${(q.y - r - 14).toFixed(1)}px) translate(-50%, -100%)` : `translate(${q.x.toFixed(1)}px, ${(q.y + r + 14 + i * 64).toFixed(1)}px) translateX(-50%)`;
            b.style.opacity = q.behind ? 0 : 1;
        }
    }
    function arrive() {
        if (!journey) return;
        document.body.classList.add('xp-roaming'); document.documentElement.classList.add('xp-roaming'); sys.hidden = false;
        journey.roam(true, frameLabels); $('.xp-roam-back', sys).focus({ preventScroll: true });
    }
    function leave(key) {
        journey.roam(false); sys.hidden = true;
        document.body.classList.remove('xp-roaming'); document.documentElement.classList.remove('xp-roaming');
        if (key) { scrollTo({ top: $('#at-' + key).getBoundingClientRect().top + scrollY, behavior: 'instant' }); journey.jump(); }
        roamBtn.focus({ preventScroll: true });
    }
    roamBtn.addEventListener('click', arrive);
    $('.xp-roam-back', sys).addEventListener('click', () => leave());
    addEventListener('keydown', e => { if (e.key === 'Escape' && !sys.hidden) leave(); });
    { // dragging, wheel and pinch on the empty canvas
        const hands = new Map(); let spread = 0;
        sys.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; hands.set(e.pointerId, [e.clientX, e.clientY]); sys.setPointerCapture(e.pointerId); spread = 0; });
        sys.addEventListener('pointermove', e => {
            const was = hands.get(e.pointerId); if (!was) return;
            hands.set(e.pointerId, [e.clientX, e.clientY]);
            if (hands.size === 2) { const [a, b] = [...hands.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) journey.roamMove(0, 0, d / spread); spread = d; }
            else journey.roamMove(e.clientX - was[0], e.clientY - was[1]);
        });
        const up = e => { hands.delete(e.pointerId); spread = 0; };
        sys.addEventListener('pointerup', up); sys.addEventListener('pointercancel', up);
        sys.addEventListener('wheel', e => { e.preventDefault(); journey.roamMove(e.shiftKey ? -e.deltaY : 0, 0, Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    }

    /* ---------- the flight log ---------- */
    const dialog = document.createElement('dialog');
    dialog.className = 'xp-log';
    document.body.append(dialog);

    function open(id) {
        const m = data.MISSIONS.find(x => x.id === id);
        if (!m) return;
        const places = stops(m), legs = places.length - 1;
        const placeAt = at => places[Math.max(0, Math.ceil(at - 1e-6))] || '';
        const screens = [];
        for (const e of m.events || []) {
            const shot = m.id === 'minmus-firework' ? SHOTS[e.title] : undefined, last = screens[screens.length - 1];
            if (last && last.at === e.at && last.shot === shot && last.events.length < 2) last.events.push(e);
            else screens.push({ at: e.at, shot, events: [e] });
        }
        const frames = screens.map(({ at, shot, events }) => {
            const place = placeAt(at), label = at % 1 && place === 'kerbin/surface' ? 'Coming down to Kerbin' : placeName(place), world = WORLD[worldOf(place || m.destination || 'Kerbin')];
            return `<section class="xp-frame xp-step ${shot ? 'has-photo' : 'world'}" data-at="${at}" data-place="${esc(place || '')}">
                ${picture(shot ? photo(shot) : world)}
                <div class="xp-words">
                    ${shot ? `<img class="xp-snap" src="${photo(shot)}" alt="" loading="lazy">` : ''}
                    ${place ? `<p class="xp-outcome">${esc(label)}</p>` : ''}
                    ${events.map(e => `<h3>${esc(e.title)}</h3><p class="xp-text">${esc(e.text)}</p>`).join('')}
                </div>
            </section>`;
        }).join('');
        dialog.setAttribute('aria-label', m.name);
        dialog.innerHTML = `
            <div class="xp-bar">
                <button type="button" class="xp-close" aria-label="Close">✕</button>
                ${legs > 0 ? `<div class="xp-route">
                    <p class="xp-where" aria-live="polite">${esc(placeName(places[0]))}</p>
                    <div class="xp-track" aria-hidden="true">${places.map((p, i) => `<i style="left:${i / legs * 100}%"></i>`).join('')}<b></b></div>
                </div>` : ''}
            </div>
            <section class="xp-frame xp-hero ${COVER[m.id] ? 'has-photo' : 'world'}">
                ${picture(bg(m), CUTOUT[m.id])}
                <div class="xp-words"><p class="xp-outcome">${esc(m.outcome || '')}</p><h2>${title(m.name)}</h2><p class="xp-text">${esc(m.summary || '')}</p>${factList(m)}</div>
            </section>
            ${frames}
            ${m.replayNote ? `<p class="xp-note">${esc(m.replayNote)}</p>` : ''}`;
        if (!dialog.open) { history.pushState({ wsaLog: true }, ''); dialog.showModal(); }
        document.body.classList.add('dialog-open');
        dialog.scrollTop = 0;
        const dot = $('.xp-track b', dialog), where = $('.xp-where', dialog), steps = [...dialog.querySelectorAll('.xp-step')];
        // the booster on its pad is only right for Aegis itself: its test flights, or the launch of something it carried
        // the model is the Mk1.7: it stands for the test flights and for DAWN-1's launch, and no other
        const tests = m.id === 'aegis-tests', aegis = (m.vehicles || []).some(v => /^aegis/.test(v));
        // a mission with a launcher of its own starts on the pad with it, so turning the page flies it up
        const launches = LAUNCHERS.includes(m.id) && places[0] === 'kerbin/surface';
        const look = (spec, at) => launches && at === 0 && spec === 'kerbin/surface' ? padFor(m.id, m.id === 'dawn-1')
            : viewFor(spec, m.vehicles, { pad: tests ? 'booster' : aegis && at === 0 ? 'empty' : undefined, descending: !!(at % 1) && spec === 'kerbin/surface' });
        const home = launches ? padFor(m.id, m.id === 'dawn-1') : look(places[places.length - 1] || 'kerbin/low', legs);
        const [when, dock] = DOCKS[m.id] || [];
        for (const el of steps) {
            const animated = !!momentFor(m.id, el), docks = !!DOCKS[m.id] && [...el.querySelectorAll('h3')].some(t => DOCKS[m.id][0].test(t.textContent));
            el.classList.toggle('has-moment', animated);                             // its photo gives the animation room
            if ((animated || docks) && !el.querySelector('.xp-illustration')) {        // a drawing of the record, and it says so
                const note = document.createElement('p'); note.className = 'xp-illustration';
                note.textContent = docks && NOT_RECORDED[m.id] || 'Illustration';
                el.append(note);
            }
        }
        journey?.watch(dialog, [{ el: $('.xp-hero', dialog), view: home },
            ...steps.map(el => ({ el, moment: momentFor(m.id, el), view: momentFor(m.id, el)?.kind === 'padLanding' ? VIEWS.boosterPad : el.dataset.place ? look(el.dataset.place, +el.dataset.at) : home,
                dock: when && [...el.querySelectorAll('h3')].some(t => when.test(t.textContent)) ? dock : null }))], dialog);
        dialog.onscroll = () => {
            if (!dot) return;
            // the dot slides between the two frames either side of the middle of the screen
            const mid = dialog.scrollTop + dialog.clientHeight / 2;
            const marks = [[dialog.clientHeight / 2, 0], ...steps.map(s => [s.offsetTop + s.offsetHeight / 2, +s.dataset.at])];
            let i = marks.findIndex(([y]) => y > mid);
            if (i < 0) i = marks.length;
            const [y0, a0] = marks[Math.max(0, i - 1)], [y1, a1] = marks[Math.min(marks.length - 1, i)];
            const t = y1 > y0 ? Math.min(1, Math.max(0, (mid - y0) / (y1 - y0))) : 1;
            const at = a0 + (a1 - a0) * t;
            dot.style.left = at / legs * 100 + '%';
            where.textContent = placeName(places[Math.round(at)]);
        };
        dialog.onscroll();
    }
    addEventListener('popstate', () => { if (dialog.open && !history.state?.wsaLog) dialog.close(); });
    dialog.addEventListener('close', () => { lookAtPage(); document.body.classList.remove('dialog-open'); if (history.state?.wsaLog) history.back(); });
    dialog.addEventListener('click', e => { if (e.target.closest('.xp-close')) dialog.close(); });
    $('.xp-list').addEventListener('click', e => { const b = e.target.closest('.xp-card'); if (b) open(b.dataset.id); });
    const wanted = new URLSearchParams(location.search).get('m');
    if (wanted) open(wanted);
    // the same reading stops as the live scroll stories, turning quickly; the camera takes its own time
    snapStops(window, () => [[...document.querySelectorAll('.xp-place')]], { ms: 450 });
    snapStops(dialog, () => [[...dialog.querySelectorAll('.xp-frame')]], { ms: 450 });

