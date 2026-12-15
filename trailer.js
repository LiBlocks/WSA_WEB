// Trailer: a short film made of the site's own missions. It plays by itself (muted, no sound), pauses when the tab is hidden or when you hover or
// focus the panel, and everything can be done by hand: previous, next, pause, the segments, the arrow keys, a swipe.
const W = window.WSA, reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mission = id => W.MISSIONS.find(m => m.id === id);
const milestone = id => W.MILESTONES.find(m => m.id === id);
const SECONDS = 7;
const SCENES = [
    { img: 'images/history/hero.jpg', word: 'WSA', kicker: 'Woody Space Agency', title: 'Wonders Seek Above', line: 'Aiming for the Stars', href: 'index.html', open: 'Home' },
    { img: 'images/history/kgoss.jpg', word: 'KGOSS-1', id: 'kgoss-1' },
    { img: 'images/gallery/missions/autoland-pad-landing.jpg', word: 'Aegis', id: 'aegis-tests', fx: [-1, 1] },
    { img: 'images/history/fammok.jpg', word: 'Duna', id: 'fammok-2' },
    { img: 'images/gallery/missions/minmus-firework-kerbin-orbit.jpg', word: 'Minmus', id: 'minmus-firework' },
    { img: 'images/gallery/missions/astra-telescope-launch.jpg', word: 'Astra-1', id: 'astra-telescope' },
    { img: 'images/gallery/missions/odysseus-test.jpg', word: 'Odysseus', id: 'odysseus' },
    { img: 'images/skyhook/full.webp', word: 'SkyHook', cut: true, kicker: 'Booster Catch', title: 'What comes next', line: 'A mechanical structure to catch and secure returning Aegis boosters.', ms: 'aegis-catch', href: 'vehicles-programs.html?vehicle=skyhook#hangar', open: 'See SkyHook' },
];
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };

const root = document.querySelector('.tr'), stage = root.querySelector('.tr-stage'), word = root.querySelector('.tr-word'), info = root.querySelector('.tr-info');
const kicker = info.querySelector('.tr-kicker'), title = info.querySelector('.tr-title'), line = info.querySelector('.tr-line'), open = info.querySelector('.tr-open');
const segs = root.querySelector('.tr-segs'), count = root.querySelector('.tr-count'), play = root.querySelector('.tr-play');

// fill each scene from the site's own records
for (const s of SCENES) {
    if (s.id) {
        const m = mission(s.id);
        s.kicker ??= m.program; s.title ??= m.name; s.line ??= m.outcome; s.href ??= 'missions-archive.html#' + s.id; s.open ??= 'Open the record';
    }
    if (s.ms) { s.kicker = milestone(s.ms).title; }
}
const scenes = SCENES.map((s, i) => {
    const wrap = el('div', 'tr-scene' + (s.cut ? ' cut' : ''), stage), img = el('img', '', wrap);
    img.src = s.img; img.alt = ''; img.decoding = 'async';
    wrap.style.setProperty('--ox', 30 + (i * 23) % 50 + '%'); wrap.style.setProperty('--oy', 35 + (i * 17) % 40 + '%');
    wrap.style.setProperty('--dx', (i % 2 ? 1.6 : -1.6) + '%'); wrap.style.setProperty('--dy', (i % 3 ? -1 : 1) + '%');
    const b = el('button', 'tr-seg', segs); b.type = 'button'; b.setAttribute('aria-label', s.title); el('i', '', b);
    b.style.setProperty('--dur', SECONDS + 's'); b.addEventListener('click', () => go(i));
    return { s, wrap, seg: b };
});

function fit() {
    const w = word.getBoundingClientRect(), box = innerWidth * 0.9;
    word.style.fontSize = '100px';
    const natural = Math.max(...[...word.children].map(c => c.getBoundingClientRect().right)) - word.getBoundingClientRect().left || 1;
    word.style.fontSize = Math.min(100 * box / natural, innerHeight * (innerWidth < 760 ? 0.16 : 0.3)) + 'px';
}
let at = -1, timer = 0, paused = reduced.matches, left = SECONDS * 1000, since = 0;
function go(i) {
    i = (i + scenes.length) % scenes.length;
    if (i === at) return;
    at = i;
    const { s } = scenes[i];
    scenes.forEach((x, k) => {
        x.wrap.classList.toggle('on', k === i);
        x.seg.classList.remove('now'); x.seg.classList.toggle('done', k < i);
        if (k === i) { void x.seg.offsetWidth; x.seg.classList.add('now'); if (x.seg.firstChild) x.seg.firstChild.style.animation = 'none'; void x.seg.offsetWidth; x.seg.firstChild.style.animation = ''; }
        if (k !== i) { const im = x.wrap.firstChild; im.style.animation = 'none'; void im.offsetWidth; im.style.animation = ''; }
    });
    word.replaceChildren();
    [...s.word].forEach((ch, k) => { const l = el('span', 'pr-letter', word, ch); l.style.setProperty('--d', k * 45 + 'ms'); });
    fit();
    kicker.textContent = s.kicker; title.textContent = s.title; line.textContent = s.line;
    open.href = s.href; open.textContent = s.open;
    info.classList.remove('swap'); void info.offsetWidth; info.classList.add('swap');
    count.textContent = (i + 1) + ' / ' + scenes.length;
    left = SECONDS * 1000; schedule();
}
function schedule() {
    clearTimeout(timer);
    if (paused) return;
    since = performance.now();
    timer = setTimeout(() => go(at + 1), left);
}
function pause(on) {
    if (on === paused) return;
    if (on) left -= performance.now() - since; paused = on;
    root.classList.toggle('paused', on);
    play.setAttribute('aria-label', on ? 'Play' : 'Pause');
    if (!on) schedule(); else clearTimeout(timer);
}
play.addEventListener('click', () => { userPaused = !paused; pause(!paused); });
let userPaused = reduced.matches;
root.querySelector('.tr-prev').addEventListener('click', () => go(at - 1));
root.querySelector('.tr-next').addEventListener('click', () => go(at + 1));
addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1);
    else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); play.click(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); else if (!userPaused) pause(false); });
info.addEventListener('pointerenter', () => { if (!userPaused) pause(true); });
info.addEventListener('pointerleave', () => { if (!userPaused) pause(false); });
info.addEventListener('focusin', () => { if (!userPaused) pause(true); });
info.addEventListener('focusout', () => { if (!userPaused) pause(false); });
let touch = null;
root.addEventListener('touchstart', e => { touch = e.touches[0].clientX; }, { passive: true });
root.addEventListener('touchend', e => { if (touch === null) return; const dx = e.changedTouches[0].clientX - touch; touch = null; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1)); }, { passive: true });
// the picture drifts a little with the pointer
if (!reduced.matches) addEventListener('pointermove', e => { stage.style.transform = `translate3d(${((e.clientX / innerWidth) - 0.5) * -14}px, ${((e.clientY / innerHeight) - 0.5) * -10}px, 0)`; }, { passive: true });
addEventListener('resize', fit);
root.classList.toggle('paused', paused); play.setAttribute('aria-label', paused ? 'Play' : 'Pause');
go(0);
