// Flat line drawings of the Hangar's craft: orthographic renders, edges found from depth, normals and part ids.
const { chromium } = require('/home/woodylai/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.js');
const fs = require('fs'), assert = require('assert');
const OUT = __dirname;                              // needs the repo served at 127.0.0.1:5500
const VIEWS = { front: [[1, 0, 0], [0, 1, 0]], side: [[0, 0, 1], [0, 1, 0]], top: [[0, 1, 0], [-1, 0, 0]] };
const CRAFT = {
    'aegis': { url: 'models/aegis-mk17.glb.gz', views: VIEWS, parts: ['SideBoosterA'] },
    'kgoss-1': { url: 'models/kgoss-1.glb.gz', views: { front: [[0, 0, 1], [0, 1, 0]], side: [[1, 0, 0], [0, 1, 0]], top: [[0, 1, 0], [0, 0, -1]] }, parts: ['Module3'] },
    'astra-1': { url: 'models/astra-1.glb.gz', views: VIEWS, hide: ['Launcher', 'Fairing'], open: 'PayloadDeploy', parts: [] },
    'skyhook': { url: 'models/skyhook-dev.glb.gz', only: 'skyhook1', views: { front: [[0, 0, 1], [0, 1, 0]], side: [[1, 0, 0], [0, 1, 0]], top: [[0, 1, 0], [-1, 0, 0]] }, parts: [] },
    'mk2-ssto': { url: 'models/ssto.glb.gz', views: { top: [[0, 1, 0], [0, 0, -1]], front: [[0, 0, -1], [0, 1, 0]], side: [[1, 0, 0], [0, 1, 0]] }, parts: [] },
};
const MAP = JSON.stringify({ imports: { three: './vendor/three/three.module.js', 'three/addons/': './vendor/three/addons/' } });

(async () => {
    const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
    const page = await browser.newPage();
    page.on('pageerror', e => console.log('page error', e.message));
    page.on('console', m => m.type() === 'error' && console.log(m.text()));
    await page.route('**/bp-render.html', r => r.fulfill({ contentType: 'text/html', body: `<script type="importmap">${MAP}</script>` }));
    await page.goto('http://127.0.0.1:5500/bp-render.html');
    const all = {};
    for (const [id, craft] of Object.entries(CRAFT)) {
        const r = await page.evaluate(async craft => {
            const THREE = await import('three');
            const { loadGlb } = await import('./load-glb.js');
            const gltf = await loadGlb(craft.url), model = gltf.scene;
            for (const n of craft.hide || []) model.getObjectByName(n).removeFromParent();
            if (craft.only) model.children.filter(o => o.userData.version && o.userData.version !== craft.only).forEach(o => o.removeFromParent());
            const mixer = new THREE.AnimationMixer(model);
            if (craft.open) { const c = THREE.AnimationClip.findByName(gltf.animations, craft.open), a = mixer.clipAction(c); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play(); a.time = c.duration; a.paused = true; }
            mixer.update(0); model.updateMatrixWorld(true);
            const meshes = []; model.traverse(o => { if (o.isMesh) meshes.push(o); });
            const box = new THREE.Box3(); meshes.forEach(m => box.expandByObject(m, true));
            const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), far = size.length();
            const geo = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
                vertexShader: 'varying vec3 n; varying float d; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.0); d = -p.z; gl_Position = projectionMatrix * p; }',
                fragmentShader: 'varying vec3 n; varying float d; void main(){ gl_FragColor = vec4(normalize(n) * (gl_FrontFacing ? 1.0 : -1.0), d); }' });
            const groups = new Map(); meshes.forEach(m => { if (!groups.has(m.parent)) groups.set(m.parent, groups.size + 1); });
            const ids = meshes.map(m => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: new THREE.Color().setRGB(groups.get(m.parent), 0, 0), toneMapped: false }));
            const renderer = new THREE.WebGLRenderer({ alpha: true }), scene = new THREE.Scene(); scene.add(model);
            const ppm = 1100 / Math.max(size.x, size.y, size.z), SS = 2, PAD = 6;
            const partBoxes = Object.fromEntries(craft.parts.map(n => [n, new THREE.Box3().setFromObject(model.getObjectByName(n), true)]));
            const views = {};
            for (const [name, [dir, up]] of Object.entries(craft.views)) {
                const back = new THREE.Vector3(...dir), upv = new THREE.Vector3(...up), right = upv.clone().cross(back);
                const span = v => Math.abs(v.x) * size.x + Math.abs(v.y) * size.y + Math.abs(v.z) * size.z;
                const wm = span(right), hm = span(upv), W = Math.ceil(wm * ppm) + PAD * 2, H = Math.ceil(hm * ppm) + PAD * 2;
                const w = W * SS, h = H * SS, hw = W / ppm / 2, hh = H / ppm / 2;
                const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, far * 3);
                cam.position.copy(mid).addScaledVector(back, far * 1.5); cam.up.copy(upv); cam.lookAt(mid);
                const pass = materials => {
                    meshes.forEach((m, i) => { m.material = materials(i); });
                    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType });
                    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
                    const px = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
                    return px;
                };
                const g = pass(() => geo), p = pass(i => ids[i]);
                const edge = new Uint8Array(w * h);
                const differ = (a, b) => {
                    const da = g[a * 4 + 3], db = g[b * 4 + 3];
                    if (!da !== !db) return true;                                   // silhouette
                    if (!da) return false;
                    if (Math.abs(da - db) > 0.22) return true;                      // a step in depth, metres
                    if (g[a * 4] * g[b * 4] + g[a * 4 + 1] * g[b * 4 + 1] + g[a * 4 + 2] * g[b * 4 + 2] < 0.82) return true;   // a crease
                    return Math.round(p[a * 4]) !== Math.round(p[b * 4]) && Math.abs(da - db) > 0.004;      // one part over another
                };
                for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
                    const i = y * w + x;
                    if (differ(i, i + 1)) edge[i] = edge[i + 1] = 1;
                    if (differ(i, i + w)) edge[i] = edge[i + w] = 1;
                }
                const c = document.createElement('canvas'); c.width = W; c.height = H;
                const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
                const found = [W, H, -1, -1];
                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                    let n = 0; const gy = (H - 1 - y) * SS;                             // GL rows run bottom up
                    for (let j = 0; j < SS; j++) for (let k = 0; k < SS; k++) n += edge[(gy + j) * w + x * SS + k];
                    if (!n) continue;
                    img.data.set([205, 232, 255, Math.min(255, n * 140)], (y * W + x) * 4);
                    found[0] = Math.min(found[0], x); found[1] = Math.min(found[1], y); found[2] = Math.max(found[2], x); found[3] = Math.max(found[3], y);
                }
                ctx.putImageData(img, 0, 0);
                const rel = b => {      // a part's box in this view, in metres from the drawing's top left
                    const c0 = b.min.clone().sub(box.min), c1 = b.max.clone().sub(box.min);
                    const axis = (v, lo, hi) => { const k = Math.abs(v.x) ? 'x' : Math.abs(v.y) ? 'y' : 'z'; return v[k] > 0 ? [lo[k], hi[k]] : [size[k] - hi[k], size[k] - lo[k]]; };
                    const [x0, x1] = axis(right, c0, c1), [u0, u1] = axis(upv, c0, c1);
                    return [x0, hm - u1, x1, hm - u0];
                };
                views[name] = { w: wm, h: hm, W, H, pad: PAD, found, png: c.toDataURL('image/png').split(',')[1],
                    parts: Object.fromEntries(Object.entries(partBoxes).map(([n, b]) => [n, rel(b)])) };
            }
            renderer.dispose();
            return { ppm, size: size.toArray(), views };
        }, craft);
        for (const [name, v] of Object.entries(r.views)) {
            fs.writeFileSync(`${OUT}/${id}-${name}.png`, Buffer.from(v.png, 'base64')); delete v.png;
            // the drawn lines must reach the measured edges, or the dimension lines would point at nothing
            const [x0, y0, x1, y1] = v.found, off = Math.max(Math.abs(x0 - v.pad), Math.abs(y0 - v.pad), Math.abs(x1 - v.pad - v.w * r.ppm), Math.abs(y1 - v.pad - v.h * r.ppm));
            console.log(id, name, v.w.toFixed(2), 'x', v.h.toFixed(2), 'm', 'edge error', off.toFixed(1), 'px');
            assert(off < 4, `${id} ${name}: lines do not match the size`);
            delete v.found;
        }
        all[id] = r;
    }
    fs.writeFileSync(`${OUT}/bp.json`, JSON.stringify(all));
    await browser.close();
})();
