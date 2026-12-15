// Experiment: the space centre at true scale, in metres, for the bottom of the dive. The booster and SkyHook are
// their real sizes; the ground, coast and buildings around them are stand-ins.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(size, paint, repeat = 1) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    paint(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
    return t;
}
// speckled ground: a base colour with random blotches, so it reads as ground from 20 m and from 20 km
const speckle = (base, dots, repeat) => canvasTex(512, (g, n) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 5200; i++) {
        g.fillStyle = dots[i % dots.length];
        const r = 1 + Math.random() * (i % 40 ? 4 : 22);
        g.beginPath(); g.arc(Math.random() * n, Math.random() * n, r, 0, 7); g.fill();
    }
}, repeat);

export function createPadScene(sunDir) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 1, 200000);

    // the sky darkens to space as the camera climbs
    const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { up: { value: 0 }, sun: { value: sunDir.clone().normalize() } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float up; uniform vec3 sun; varying vec3 vP;
            void main(){
                float h = max(vP.y, 0.0);
                vec3 day = mix(vec3(0.74, 0.84, 0.95), vec3(0.20, 0.45, 0.82), pow(h, 0.55));
                vec3 space = vec3(0.012, 0.02, 0.047) + vec3(0.16, 0.34, 0.62) * pow(1.0 - h, 6.0);
                float s = max(dot(vP, sun), 0.0);
                gl_FragColor = vec4(mix(day, space, up) + vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) + 0.18 * pow(s, 12.0)), 1.0);
            }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(100000, 32, 16), skyMat);
    scene.add(sky);
    scene.fog = new THREE.Fog(0xbdd6f0, 1500, 26000);

    const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    sun.position.copy(sunDir).normalize().multiplyScalar(400);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const box = sun.shadow.camera;
    box.left = box.bottom = -120; box.right = box.top = 120; box.near = 50; box.far = 900;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
    scene.add(sun, new THREE.HemisphereLight(0xcfe2ff, 0x55684a, 1.3));

    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0, ...extra });
    const flat = (mesh, y = 0) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = true; scene.add(mesh); return mesh; };
    const boxAt = (w, h, d, x, z, mat, y = h / 2) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
    };

    // land, with the sea to the east
    flat(new THREE.Mesh(new THREE.CircleGeometry(60000, 96), std(0xffffff, { map: speckle('#587a3e', ['#4f7036', '#628746', '#6d8a4a', '#48662f', '#7c8f55'], 260) })), -0.3);
    const shore = new THREE.Shape();
    shore.moveTo(520, -60000);
    for (let y = -60000; y <= 60000; y += 400) shore.lineTo(520 + Math.sin(y / 900) * 110 + Math.sin(y / 260) * 35, y);
    shore.lineTo(60000, 60000); shore.lineTo(60000, -60000);
    flat(new THREE.Mesh(new THREE.ShapeGeometry(shore), new THREE.MeshStandardMaterial({ color: 0x1d5484, roughness: 0.28, metalness: 0.1 })), -0.2);

    // the pad, its apron, the road in and a service tower
    const concrete = std(0xffffff, { map: speckle('#9a9da3', ['#90939a', '#a5a8ae', '#888b92'], 6) });
    flat(new THREE.Mesh(new THREE.CircleGeometry(46, 72), std(0x777b80)), 0);
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(22, 23, 1.2, 64), concrete);
    slab.position.y = -0.55; slab.receiveShadow = true; scene.add(slab);
    flat(new THREE.Mesh(new THREE.RingGeometry(14.5, 15.4, 64), new THREE.MeshStandardMaterial({ color: 0xf2b23c, roughness: 0.8 })), 0.08);
    flat(new THREE.Mesh(new THREE.PlaneGeometry(14, 620), std(0x55595f)), 0.02).position.set(0, 0.02, 330);
    const steel = std(0x9aa0a8, { roughness: 0.6, metalness: 0.4 });
    for (const [x, z] of [[-22, -3], [-22, 3], [-28, -3], [-28, 3]]) boxAt(0.5, 34, 0.5, x, z, steel);
    for (let y = 4; y <= 34; y += 5) { boxAt(6.5, 0.35, 6.5, -25, 0, steel, y); }
    for (let i = 0; i < 4; i++) {                                                   // floodlight masts
        const a = 0.95 + Math.PI / 2 * i + (i === 0 ? 0.7 : 0);       // none of them between the camera and the booster
        boxAt(0.4, 26, 0.4, Math.cos(a) * 40, Math.sin(a) * 40, steel);
        boxAt(2.4, 1, 0.8, Math.cos(a) * 40, Math.sin(a) * 40, std(0xf4f7ff, { emissive: 0x333844 }), 26.4);
    }
    // the space centre behind: assembly building, hangars and tanks, for a sense of size
    const white = std(0xd9dde2), dark = std(0x555c66);
    boxAt(90, 105, 74, -520, -230, white); boxAt(20, 70, 1, -520, -192.5, dark);
    boxAt(120, 26, 60, -80, -520, white); boxAt(70, 18, 44, 190, -430, dark);
    for (let i = 0; i < 4; i++) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 22, 32), white);
        tank.position.set(250 + i * 28, 11, -180 - i * 6); tank.castShadow = true; scene.add(tank);
    }
    // trees, one instance each
    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 9, 7), std(0x2f5230), 900);
    const m = new THREE.Matrix4();
    for (let i = 0; i < trees.count; i++) {
        let x, z;
        do { const a = Math.random() * Math.PI * 2, r = 170 + Math.random() * 1300; x = Math.cos(a) * r; z = Math.sin(a) * r; }
        while (x > 360 || (Math.abs(x) < 24 && z > 0) || (x < 340 && x > -380 && z < -140 && z > -590));
        const s = 0.7 + Math.random() * 0.9;
        trees.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, 4.5 * s, z));
    }
    scene.add(trees);

    const craft = {};
    const target = V(0, 14, 0);
    return {
        scene, camera,
        /** Stands a loaded model (metres, y up) on the ground at its place. */
        add(id, model, x, z, turn = 0) {
            const box3 = new THREE.Box3().setFromObject(model), mid = box3.getCenter(V(0, 0, 0));
            model.position.set(model.position.x - mid.x, model.position.y - box3.min.y, model.position.z - mid.z);
            model.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
            const holder = new THREE.Group(); holder.add(model); holder.position.set(x, 0, z); holder.rotation.y = turn;
            scene.add(holder); craft[id] = holder;
        },
        /** Returns true when that changed what stands there. */
        show(ids) {
            let changed = false;
            for (const [id, holder] of Object.entries(craft)) { const on = ids.includes(id); if (holder.visible !== on) { holder.visible = on; changed = true; } }
            return changed;
        },
        /** down: 0 = 40 km up looking straight at the pad, 1 = standing beside it. */
        pose(down, w, h, wide, drift, lift, tall = 25.6, climb = 0) {
            const e = down * down * (3 - 2 * down);
            const size = Math.max(25.6, tall) ** 0.82 / 25.6 ** 0.82;           // a taller stack is seen from further back
            const dist = Math.exp(Math.log(40000) * (1 - e) + Math.log((wide ? 104 : 150) * size) * e);
            target.y = Math.max(25.6, tall) * 0.52 + climb;
            const el = THREE.MathUtils.degToRad(86 * Math.pow(1 - e, 1.6) + 6.5), az = 0.62 + (1 - e) * 0.5 + drift;
            camera.position.set(Math.sin(az) * Math.cos(el) * dist, target.y - climb * 0.75 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
            camera.lookAt(target);
            camera.near = Math.max(1, dist * 0.01); camera.aspect = w / h;
            // the words are on the left, or along the bottom of a phone
            camera.setViewOffset(w, h, wide ? -w * 0.18 : 0, lift, w, h);
            camera.updateProjectionMatrix();
            const up = THREE.MathUtils.smoothstep(camera.position.y, 5000, 36000);
            skyMat.uniforms.up.value = up;
            sky.position.copy(camera.position);
            scene.fog.near = 1500 + dist * 2; scene.fog.far = 26000 + dist * 4;
        },
    };
}
