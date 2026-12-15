// Concept B: "Glass specimens". The home page's program cards become blocks of real glass with each program's craft inside.
import { THREE, V, stage, model, reduced } from './kit.js';

const grid = document.querySelector('.featured-programs .program-cards');
const cards = [...grid.querySelectorAll('.program-card')].map(c => ({
    name: c.querySelector('h3').textContent.trim(), status: c.querySelector('.status'), href: c.querySelector('a').getAttribute('href'), link: c.querySelector('a').textContent,
}));
const INSIDE = {                                        // what each block holds; Lyra has no model yet, and says so
    Aegis: { url: 'models/aegis-mk17.glb.gz' }, Lyra: null, AutoLand: 'pad', 'KGOSS Station': { url: 'models/kgoss-1.glb.gz' },
    FAMMOK: { url: 'mockups/lab/launch/fammok-2.glb.gz' }, 'Aircraft Program': { url: 'models/ssto.glb.gz', turn: [0.3, 0, 0.25] },
};

const box = document.createElement('div'); box.className = 'sp-stage';
const canvas = document.createElement('canvas'); box.append(canvas);
const labels = cards.map(card => {
    const a = document.createElement('a'); a.className = 'sp-label'; a.href = card.href;
    const h = document.createElement('strong'); h.textContent = card.name;
    const s = card.status.cloneNode(true);
    a.append(h, s); box.append(a); return a;
});
grid.replaceWith(box);

const view = stage(canvas, { fov: 30 }), { scene, camera } = view;
scene.background = new THREE.Color(0x070b18);
// something behind the glass to bend: soft lights and a few stars
const glow = (x, y, z, r, color) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false }));
    m.material.map.colorSpace = THREE.SRGBColorSpace; m.material.blending = THREE.AdditiveBlending; m.position.set(x, y, z); scene.add(m);
};
glow(-7, 4, -8, 16, 'rgba(79,120,255,.55)'); glow(8, -3, -9, 18, 'rgba(255,138,60,.4)'); glow(1, -8, -7, 12, 'rgba(120,220,200,.3)');
{
    const at = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) at.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 30, -6 - Math.random() * 10], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfd0ff, size: 1.5, sizeAttenuation: false })));
}

function slab(w, h, d, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 6, curveSegments: 12 });
    g.translate(0, 0, -d / 2); return g;
}
const geometry = slab(2.9, 3.7, 1.5, 0.45);
const glass = new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.04, thickness: 0.9, ior: 1.22, color: 0xf2f6ff, attenuationColor: 0x9fc0ff, attenuationDistance: 9, clearcoat: 0.35, clearcoatRoughness: 0.2, envMap: scene.environment, envMapIntensity: 0.22 });      // calmer reflections, so what is inside reads
const blocks = cards.map(card => {
    const group = new THREE.Group(), inner = new THREE.Group();
    group.add(new THREE.Mesh(geometry, glass), inner); scene.add(group);
    const what = INSIDE[card.name];
    if (what === 'pad') {                              // AutoLand is software: a landing target
        const mat = new THREE.MeshStandardMaterial({ color: 0xffb35c, emissive: 0xff8a1f, emissiveIntensity: 0.7 });
        for (const r of [0.95, 0.6, 0.25]) inner.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 60), mat));
        for (const a of [0, Math.PI / 2]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.045, 0.045), mat); bar.rotation.z = a; inner.add(bar); }
        inner.userData.flat = true;
    } else if (!what) {
        inner.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.4, 0.4, 2.2, 10)), new THREE.LineBasicMaterial({ color: 0x8fb0ff })));      // solid: see-through things do not show inside glass
        const nose = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(0.4, 0.55, 10)), inner.children[0].material); nose.position.y = 1.38; inner.add(nose);
        const note = document.createElement('em'); note.textContent = '(no model yet)'; labels[cards.indexOf(card)].querySelector('strong').append(' ', note);
    } else {
        model(what.url, 2.5).then(m => { if (what.turn) m.object.rotation.set(...what.turn); inner.add(m.object); }).catch(() => {});
    }
    return { group, inner, hover: 0 };
});
labels.forEach((a, i) => { a.addEventListener('pointerenter', () => { blocks[i].over = true; }); a.addEventListener('pointerleave', () => { blocks[i].over = false; }); });

let columns = 0;
function arrange() {
    const narrow = canvas.clientWidth < 700, n = narrow ? 2 : 3;
    if (n === columns) return;
    columns = n;
    const rows = Math.ceil(blocks.length / n), dx = 3.9, dy = 5.55;
    box.style.height = narrow ? `${rows * 290}px` : `${rows * 340}px`;
    blocks.forEach((b, i) => b.group.position.set(((i % n) - (n - 1) / 2) * dx, ((rows - 1) / 2 - Math.floor(i / n)) * dy, 0));
}
const p = V(0, 0, 0);
view.run((dt, time) => {
    arrange();
    const rows = Math.ceil(blocks.length / columns), half = Math.tan(camera.fov * Math.PI / 360);
    camera.position.set(0, -0.45, Math.max((rows * 5.55 / 2 + 0.65) / half, columns * 3.9 / 2 / half / camera.aspect) + 0.8); camera.lookAt(0, -0.45, 0);      // room for the names under the bottom row
    camera.updateMatrixWorld();
    blocks.forEach((b, i) => {
        b.hover += ((b.over ? 1 : 0) - b.hover) * Math.min(1, dt * 7);
        const t = reduced.matches ? 0 : time;
        b.group.rotation.y = Math.sin(t * 0.35 + i) * 0.14 + b.hover * 0.45;
        b.group.rotation.x = Math.sin(t * 0.27 + i * 2) * 0.04;
        b.group.position.z = b.hover * 0.8;
        b.inner.rotation.y = b.inner.userData.flat ? Math.sin(t * 0.5) * 0.3 : t * 0.35 + i;
        p.copy(b.group.position); p.y -= 2.25; p.project(camera);
        labels[i].style.transform = `translate(-50%, 0) translate(${(p.x + 1) / 2 * canvas.clientWidth}px, ${(1 - p.y) / 2 * canvas.clientHeight}px)`;
    });
});
