"""Builds the concept pages from the real site pages, so each idea sits where it would go. Run: python3 -I build.py"""
import pathlib, re

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CSS = (HERE / 'concepts.css').name

def page(source):
    return (ROOT / source).read_text(encoding='utf-8')

def swap(html, pattern, new):
    html, n = re.subn(pattern, lambda _: new, html, count=1, flags=re.S)
    assert n == 1, pattern
    return html

def finish(html, name, script, title, note):
    head = ('<head>\n    <base href="../../">\n    <meta name="robots" content="noindex">\n'
            "    <script>sessionStorage.setItem('wsa-intro-seen', '1'); sessionStorage.setItem('tour', '1');</script>")
    html = swap(html, r'<head>', head)
    if '"importmap"' not in html:
        html = swap(html, r'</head>', '    <script type="importmap">{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/addons/" } }</script>\n</head>')
    html = swap(html, r'</head>', f'    <link rel="stylesheet" href="mockups/concepts/{CSS}">\n</head>')
    tag = f'<p class="cx-note" onclick="if (!event.target.closest(\'a\')) this.remove()"><strong>{title}</strong> {note} <a href="mockups/concepts/index.html">Back to the report</a> (tap to hide)</p>'
    if 'wsa-data.js' not in html:
        script_tags = '<script src="wsa-data.js"></script>\n    '
    else:
        script_tags = ''
    html = swap(html, r'</body>', f'    {tag}\n    {script_tags}<script type="module" src="mockups/concepts/{script}"></script>\n</body>')
    (HERE / name).write_text(html, encoding='utf-8')

header = re.search(r'<header>.*?</header>', page('goals-achievements.html'), re.S).group(0)

# A. time machine / one sky: the real header over a full-screen scene
time_body = '''
    <main class="tm">
        <canvas id="tm-canvas" aria-label="A three dimensional map of WSA's history"></canvas>
        <nav class="tm-fly" aria-label="Fly to">
            <button type="button" data-fly="home">Whole sky</button><button type="button" data-fly="pad">Vehicles</button><button type="button" data-fly="kgoss">KGOSS</button><button type="button" data-fly="mun">Missions</button><button type="button" data-fly="duna">Duna</button>
        </nav>
        <section class="tm-panel" aria-live="polite">
            <p id="tm-meta"></p><h1 id="tm-title"></h1><p id="tm-text"></p><a id="tm-link" class="card-link"></a>
        </section>
        <div class="tm-time">
            <button type="button" id="tm-play">Play history</button>
            <button type="button" id="tm-prev" aria-label="Earlier">&#8249;</button>
            <input type="range" id="tm-range" min="0" value="0" step="1" aria-label="Move through WSA's history">
            <button type="button" id="tm-next" aria-label="Later">&#8250;</button>
        </div>
    </main>'''
html = page('goals-achievements.html')
html = swap(html, r'</header>.*</footer>', '</header>' + time_body)
html = swap(html, r'<body[^>]*>', '<body class="cx-full">')
finish(html, 'time-machine.html', 'time.js', 'Concept A: time machine.', 'Order of events is from the timeline; positions and sizes are illustrative.')

# B. glass specimens, on the home page where the program cards are
html = page('index.html')
finish(html, 'specimens.html', 'specimens.js', 'Concept B: glass specimens.', 'Replaces the Featured Programs cards.')

# C. flag planets, on Goals & Achievements under the title
planet_body = '''
    <section id="fp" aria-labelledby="fp-title">
        <div class="container">
            <h2 id="fp-title">Where WSA has landed</h2>
            <div class="fp-worlds"><button type="button" data-world="mun">Mun</button><button type="button" data-world="minmus">Minmus</button><button type="button" data-world="duna">Duna</button><button type="button" data-world="kerbin">Kerbin</button></div>
            <div class="fp-stage"><canvas aria-label="A small world with WSA's flags. Drag to turn it."></canvas>
                <div class="fp-card"><h3></h3><p></p><a class="card-link" href="#"></a></div></div>
            <div class="fp-pins"></div>
        </div>
    </section>
'''
html = page('goals-achievements.html')
html = swap(html, r'(?=<section>\s*<div class="container">\s*<h2>Strategic Objectives)', planet_body + '\n    ')
finish(html, 'flag-planets.html', 'planet.js', 'Concept C: flag planets.', 'Flag positions are illustrative, not landing coordinates.')

# D. headline behind the craft, at the top of Vehicles & Programs
depth_body = '''<section id="dp" aria-labelledby="dp-title">
        <h1 id="dp-title" class="dp-hidden">Vehicles &amp; Programs</h1>
        <div class="dp-word" aria-hidden="true"></div>
        <canvas aria-label="The selected craft, turning"></canvas>
        <div class="dp-glass"><div class="dp-pick"><button type="button" data-craft="Aegis">Aegis</button><button type="button" data-craft="KGOSS">KGOSS</button><button type="button" data-craft="Astra">Astra</button><button type="button" data-craft="DAWN">DAWN</button></div><p></p><a class="card-link" href="#">Open</a></div>
    </section>'''
html = page('vehicles-programs.html')
html = swap(html, r'<section class="page-head">.*?</section>', depth_body)
finish(html, 'behind-the-craft.html', 'depth.js', 'Concept D: behind the craft.', 'Replaces the plain page title.')
print('built', sorted(p.name for p in HERE.glob('*.html')))
