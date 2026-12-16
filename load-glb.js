// The site's 3D models are gzipped, meshopt-compressed GLB files (Cloudflare does not compress .glb itself). If a
// server already decoded the gzip, the bytes start with "glTF" instead of 1f 8b and are parsed as they are.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export async function loadGlb(url, onProgress, signal) {
    const res = await fetch(url, { signal });
    if (!res.ok || !res.body) throw new Error('model ' + res.status);
    const total = +res.headers.get('content-length') || 0, reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        if (total && onProgress) onProgress(Math.min(1, got / total));
    }
    let buf = await new Blob(parts).arrayBuffer();
    const head = new Uint8Array(buf, 0, 2);
    if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    return new Promise((ok, no) => loader.parse(buf, '', ok, no));
}

// A shimmering stand-in for a model that is still downloading: a soft shape in the middle, a sheen over the stage and a
// progress line along the bottom (skeleton.css). `host` must be positioned. Call progress(0..1) while loading, then remove().
export function modelSkeleton(host) {
    const sk = document.createElement('div');
    sk.className = 'sk-model'; sk.setAttribute('aria-hidden', 'true');
    sk.innerHTML = '<i class="sk-sheen"></i><i class="sk-blob"></i><i class="sk-bar"></i>';
    host.appendChild(sk);
    return { progress: f => sk.style.setProperty('--sk-p', f), remove: () => sk.remove() };
}
