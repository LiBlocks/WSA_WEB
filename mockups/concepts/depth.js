// Concept D: "Behind the craft". A huge headline, the craft in front of the letters, and a pane of glass in front of both.
import { V, stage, model, reduced } from './kit.js';

const hero = document.getElementById('dp'), canvas = hero.querySelector('canvas'), view = stage(canvas, { fov: 30, alpha: true }), { scene, camera } = view;
const word = hero.querySelector('.dp-word');
const CRAFT = {
    Aegis: { url: 'models/aegis-mk17.glb.gz', text: 'A reusable booster that has landed on its target pad.', href: 'vehicles-programs.html#aegis' },
    KGOSS: { url: 'models/kgoss-1.glb.gz', text: 'The station in Kerbin orbit, built from separate launches.', href: 'kgoss.html' },
    Astra: { url: 'models/astra-1.glb.gz', text: 'WSA’s space telescope.', href: 'vehicles-programs.html#hangar', hide: ['Launcher', 'Fairing'] },
    DAWN: { url: 'mockups/lab/dawn.glb.gz', text: 'The rover on Duna.', href: 'missions-archive.html#dawn-1' },
};
const shown = {};
let name = '', turn = 0, scroll = 0;
function show(next) {
    name = next;
    word.textContent = next.toUpperCase();
    word.style.fontSize = `${Math.min(34, (innerWidth < 760 ? 155 : 130) / next.length)}vw`;
    hero.querySelector('.dp-glass p').textContent = CRAFT[next].text;
    hero.querySelector('.dp-glass a').href = CRAFT[next].href;
    for (const b of hero.querySelectorAll('[data-craft]')) b.setAttribute('aria-pressed', String(b.dataset.craft === next));
    if (!(next in shown)) {
        shown[next] = null;
        model(CRAFT[next].url, 10, { hide: CRAFT[next].hide }).then(m => { shown[next] = m.object; scene.add(m.object); });
    }
    turn = 0;
}
for (const b of hero.querySelectorAll('[data-craft]')) b.addEventListener('click', () => show(b.dataset.craft));
addEventListener('pointermove', e => { scroll = e.clientX / innerWidth - 0.5; });
show('Aegis');
view.run((dt, time) => {
    for (const [k, o] of Object.entries(shown)) if (o) { o.visible = k === name; o.rotation.y = (reduced.matches ? 0.6 : time * 0.22) + scroll * 0.9; }
    const narrow = camera.aspect < 0.9;
    camera.position.set(0, 1.5, narrow ? 52 : 24); camera.lookAt(V(0, 0, 0));       // smaller on a phone, so the word still reads
    word.style.transform = `translate(calc(-50% + ${-scroll * 26}px), -50%)`;
});
