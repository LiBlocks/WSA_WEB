#!/usr/bin/env python3
"""Five more mock-up directions (D-H), same three pages each, plus a Chinese homepage for every one.
Throwaway, never deployed. Shares facts and helpers with build.py."""
from pathlib import Path
import build as B

ROOT = Path(__file__).parent
SHOT, NAV, STATS, FLIGHT, NEXT = B.SHOT, B.NAV, B.STATS, B.FLIGHT, B.NEXT
NOW = B.NOW[:5] + [('DAWN-1', 'On the surface of Duna', 'Uncrewed rover', 'duna')]
# development stages and a milestone or two from each, from wsa-data.js
STAGES = [('Booster Recovery Foundations', ['Early Aegis reusable-booster experiments', 'AutoLand V1.6: lands a booster on water'], 'aegis-dawn-launchpad.jpg'),
          ('Experimental Landing Control', ['AutoLand B1 fails in testing', 'A4 becomes AutoLand V2.0'], 'aegis-night-closeup.jpg'),
          ('Orbital Infrastructure', ['KGOSS-1 assembled module by module', 'Astra-1 telescope at 561 km', 'LunaLink-1 relay at the Mun'], 'astra-telescope-launch.jpg'),
          ('Planetary Exploration', ['First Mun, Minmus and Duna landings', 'DAWN-1 rover on Duna', 'Project Kepler grabs an asteroid'], 'minmus-firework-on-surface.jpg'),
          ('Guidance & Spaceplane Experiments', ['AutoLand V2.3 hits its target pad', 'Mk2 SSTO reaches orbit'], 'autoland-pad-landing.jpg'),
          ('Next-Generation Development', ['Lyra booster family in development', 'A booster catch in development'], 'aegis-in-space.jpg')]
ZH = {'story': '至今的故事', 'h1': 'Woody 太空總署', 'sub': '打造可重複使用的太空船、自家的著陸軟體，以及軌道上的太空站。', 'now': '一切現在在哪裡', 'go': '探索星系', 'read': '閱讀任務',
      'nav': ['載具', '任務', '工程', '遊戲', '總署'], 'stats': ['進行中的計畫', '成功回收', '重大里程碑', '已著陸的星球'],
      'where': [('Kerbin 軌道，200 × 204 km', '38 名乘組員'), ('Kerbin 軌道，561 × 562 km', '太空望遠鏡'), ('Mun 軌道，80 × 80 km', '中繼衛星'),
                ('Duna 軌道，81 × 202 km', '受困，3 名乘組員'), ('太陽軌道', '受困，2 名乘組員'), ('Duna 地表', '無人漫遊車')]}
EN = {'story': 'The story so far', 'h1': 'Woody Space Agency', 'sub': 'Reusable spacecraft, our own landing software and a station in orbit.', 'now': 'Where everything is now', 'go': 'Explore the system', 'read': 'Read a mission',
      'nav': [n for n, _ in NAV], 'stats': [l for _, l in STATS], 'where': [(o, s) for _, o, s, _ in NOW]}


def page(folder, name, css, fonts, body, title, lang='en'):
    fonts += '&family=Noto+Sans+TC:wght@300;400;500;700;900'
    (ROOT / folder / f'{name}.html').write_text(f'''<!doctype html><html lang="{'zh-Hant' if lang == 'zh' else 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} (mock-up)</title><link href="https://fonts.googleapis.com/css2?{fonts}&display=swap" rel="stylesheet"><link rel="stylesheet" href="{css}"></head><body>{body}{B.links()}</body></html>''')


def both(folder, css, fonts, home, title):
    """The homepage in English and in Chinese."""
    (ROOT / folder).mkdir(exist_ok=True)
    page(folder, 'home', css, fonts, home(EN), title)
    page(folder, 'home-zh', css, fonts, home(ZH), title, 'zh')


def navlinks(t, active=None, cls=''):
    return ''.join(f'<a href="#" class="{"on" if NAV[i][0] == active else ""} {cls}">{n}</a>' for i, n in enumerate(t['nav']))


def where_rows(t, tag='li'):
    return ''.join(f'<{tag} class="{w}"><b>{n}</b><span>{t["where"][i][0]}</span><em>{t["where"][i][1]}</em></{tag}>' for i, (n, _, _, w) in enumerate(NOW))


def stats(t):
    return ''.join(f'<div><b>{v}</b><span>{t["stats"][i]}</span></div>' for i, (v, _) in enumerate(STATS))


def system_map():
    """Schematic of where WSA's craft are: not to scale."""
    ring = lambda cx, cy, r: f'<circle class="o" cx="{cx}" cy="{cy}" r="{r}"/>'
    dot = lambda x, y, r, c: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
    tag = lambda x, y, s, a='start': f'<text x="{x}" y="{y}" text-anchor="{a}">{s}</text>'
    craft = lambda x, y: f'<path class="c" d="M{x} {y-7}L{x+6} {y+5}L{x-6} {y+5}Z"/>'
    return ('<svg class="sys" viewBox="0 0 760 520" role="img" aria-label="Where WSA craft are">' + ring(380, 260, 120) + ring(380, 260, 225)
            + dot(380, 260, 20, '#ffd27a') + dot(380, 380, 24, '#4f9be8') + ring(380, 380, 44) + ring(380, 380, 62) + dot(318, 380, 8, '#aeb4c2')
            + dot(600, 215, 20, '#e0603a') + ring(600, 215, 36)
            + craft(424, 380) + tag(438, 385, 'KGOSS-1') + craft(380, 442) + tag(380, 466, 'Astra-1', 'middle') + craft(318, 362) + tag(306, 352, 'LunaLink-1', 'end')
            + craft(600, 179) + tag(600, 162, 'FAMMOK-2', 'middle') + craft(622, 232) + tag(640, 248, 'DAWN-1') + craft(160, 215) + tag(160, 198, 'FAMMOK-3', 'middle')
            + tag(380, 236, 'Kerbol', 'middle') + tag(380, 420, 'Kerbin', 'middle') + tag(600, 273, 'Duna', 'middle') + '</svg>')


def planner_fields():
    return ''.join(f'<label>{k}<span>{v}</span></label>' for k, v in [('From', 'Kerbin'), ('To', 'Duna'), ('Year', '1'), ('Day', '1'), ('Parking orbit', '100 km')])


def orbit_svg(cls='orbit'):
    return (f'<svg class="{cls}" viewBox="0 0 640 520" role="img" aria-label="Transfer from Kerbin to Duna"><circle class="o" cx="320" cy="260" r="120"/><circle class="o" cx="320" cy="260" r="215"/>'
            '<path class="t" d="M320 380 C 440 380, 535 300, 535 215 C 535 120, 440 48, 332 45"/><circle cx="320" cy="260" r="20" fill="#ffd27a"/><circle cx="320" cy="380" r="11" fill="#4f9be8"/><circle cx="332" cy="45" r="13" fill="#e0603a"/>'
            '<text x="338" y="408">Kerbin, Year 1, Day 237</text><text x="350" y="30">Duna, Year 2, Day 70</text><text x="476" y="368">258 days</text></svg>')


# ---------------------------------------------------------------- D: Mission Control
def direction_d():
    f, fonts = 'd-control', 'family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@500;600;700'
    rail = lambda t, a=None: f'<aside class="rail"><a class="logo" href="home.html">WSA</a><nav>{navlinks(t, a)}</nav></aside>'
    both(f, 'd.css', fonts, lambda t: rail(t) + f'''<main><header class="bar"><h1>{t['h1']}</h1><p>{t['sub']}</p><a class="go" href="#">{t['go']}</a></header>
<div class="grid"><section class="panel map"><h2>{t['now']}</h2>{system_map()}</section>
<section class="panel list"><ul>{where_rows(t)}</ul></section>
<section class="panel figures">{stats(t)}</section>
<a class="panel shot" href="mission.html" style="background-image:url({SHOT}minmus-firework-reentry-closeup.jpg)"><h2>Minmus Firework</h2><p>{t['read']}</p></a>
<a class="panel craft" href="#"><img src="../assets/kgoss.png" alt=""><h2>KGOSS-1</h2></a>
<a class="panel craft" href="#"><img src="../assets/aegis.png" alt=""><h2>Aegis</h2></a></div></main>''', 'WSA Mission Control')
    steps = ''.join(f'<li class="{"on" if i == 2 else ""}"><i></i><div><b>{h}</b><span>{p}</span></div></li>' for i, (p, h, _, _) in enumerate(FLIGHT))
    strip = ''.join(f'<figure class="{"on" if "surface" in img else ""}"><img src="{SHOT}{img}" alt=""><figcaption>{p}</figcaption></figure>' for p, _, _, img in FLIGHT if img)
    page(f, 'mission', 'd.css', fonts, rail(EN, 'Missions') + f'''<main><header class="bar"><h1>Minmus Firework</h1><p>Aegis Mk1.3, three crew</p><span class="status">Completed</span></header>
<div class="mission"><section class="panel"><h2>Flight events</h2><ol class="steps">{steps}</ol></section>
<section class="panel view"><img src="{SHOT}minmus-firework-on-surface.jpg" alt=""><h3>A flag on Minmus</h3><p>It lands, and the crew plant a flag named "WSA Minmus Firework".</p><div class="strip">{strip}</div></section></div></main>''', 'Minmus Firework')
    opts = ''.join(f'<tr class="{"on" if i == 0 else ""}"><td>{a}</td><td>{b}</td><td>{c}</td></tr>' for i, (a, b, c) in enumerate(NEXT))
    page(f, 'tools', 'd.css', fonts, rail(EN, 'Engineering') + f'''<main><header class="bar"><h1>Transfer window</h1><p>Kerbin to Duna</p><a class="go" href="#">Find windows</a></header>
<div class="tool"><section class="panel inputs"><h2>Flight plan</h2>{planner_fields()}</section><section class="panel"><h2>The transfer</h2>{orbit_svg()}</section>
<section class="panel"><h2>The burn</h2><dl><div><dt>Total</dt><dd class="big">1,691 m/s</dd></div><div><dt>Ejection</dt><dd>1,047 m/s</dd></div><div><dt>Capture</dt><dd>644 m/s</dd></div><div><dt>Ejection angle</dt><dd>163.5°</dd></div><div><dt>Phase angle</dt><dd>36°</dd></div></dl></section>
<section class="panel wide"><h2>Next windows</h2><table><tr><th>Leave</th><th>Flight</th><th>Total m/s</th></tr>{opts}</table></section></div></main>''', 'Transfer window')


# ---------------------------------------------------------------- E: Logbook
def direction_e():
    f, fonts = 'e-logbook', 'family=Literata:opsz,wght@7..72,400;7..72,600;7..72,700&family=Source+Sans+3:wght@400;600'
    head = lambda t, a=None: f'<header><a class="logo" href="home.html">{t["h1"]}</a><nav>{navlinks(t, a)}</nav></header>'

    def home(t):
        eras = ''.join(f'<li><div class="mark"></div><figure><img src="{SHOT}{img}" alt=""></figure><div class="entry"><h3>{name}</h3><ul>' + ''.join(f'<li>{m}</li>' for m in ms) + '</ul></div></li>' for name, ms, img in STAGES)
        return head(t) + f'''<section class="cover"><h1>{t['h1']}</h1><p>{t['sub']}</p><div class="figures">{stats(t)}</div></section>
<section class="spine"><h2>{t['story']}</h2><ol>{eras}</ol></section>
<section class="today"><h2>{t['now']}</h2><ul>{where_rows(t)}</ul></section>'''
    both(f, 'e.css', fonts, home, 'WSA Logbook')
    entries = ''.join(f'<article><aside><b>{p}</b></aside><div><h3>{h}</h3><p>{x}</p>' + (f'<img src="{SHOT}{img}" alt="">' if img else '') + '</div></article>' for p, h, x, img in FLIGHT)
    page(f, 'mission', 'e.css', fonts, head(EN, 'Missions') + f'''<section class="cover short"><h1>Minmus Firework</h1><p>A crewed flight that landed on Minmus, planted a flag and came home to a splashdown on Kerbin.</p>
<dl><div><dt>Result</dt><dd>Completed</dd></div><div><dt>Launcher</dt><dd>Aegis Mk1.3</dd></div><div><dt>Crew</dt><dd>3</dd></div></dl></section><section class="pages">{entries}</section>''', 'Minmus Firework')
    opts = ''.join(f'<tr><td>{a}</td><td>{b}</td><td>{c} m/s</td></tr>' for a, b, c in NEXT)
    page(f, 'tools', 'e.css', fonts, head(EN, 'Engineering') + f'''<section class="cover short"><h1>Transfer window</h1><p>When to leave for Duna, and what it costs.</p></section>
<section class="pages"><article><aside><b>Given</b></aside><div class="fields">{planner_fields()}<button>Find windows</button></div></article>
<article><aside><b>The transfer</b></aside><div>{orbit_svg()}</div></article>
<article><aside><b>The answer</b></aside><div><h3>Leave Year 1, Day 237. Arrive Year 2, Day 70.</h3><p class="sum">1,047 m/s to leave + 644 m/s to capture = <strong>1,691 m/s</strong></p></div></article>
<article><aside><b>Later chances</b></aside><div><table><tr><th>Leave</th><th>Flight</th><th>Total</th></tr>{opts}</table></div></article></section>''', 'Transfer window')


# ---------------------------------------------------------------- F: Travel Posters
def direction_f():
    f, fonts = 'f-posters', 'family=League+Spartan:wght@500;700;800;900&family=Figtree:wght@400;600'
    head = lambda t, a=None: f'<header><a class="logo" href="home.html">WSA</a><nav>{navlinks(t, a)}</nav></header>'
    poster = lambda cls, big, small, art='': f'<a class="poster {cls}" href="#"><i class="sun"></i><i class="world"></i><i class="ground"></i>{art}<h3>{big}</h3><p>{small}</p></a>'

    def home(t):
        rows = [('duna', 'Duna', 'FAMMOK-2 landed here first. DAWN-1 is still on the surface.', '<img src="../assets/astra.png" alt="" class="hide">'),
                ('minmus', 'Minmus', 'First landing: FAMMOK-2. Flags planted: two.', ''), ('mun', 'Mun', 'First landing: FAMMOK-1. LunaLink-1 circles it now.', ''),
                ('kerbin', 'Kerbin orbit', 'KGOSS-1, home to 38 crew.', '<img src="../assets/kgoss.png" alt="">')]
        cards = ''.join(poster(*r) for r in rows)
        return head(t) + f'''<section class="hero"><div><h1>{t['h1']}</h1><p>{t['sub']}</p><a class="go" href="mission.html">{t['read']}</a></div><img src="../assets/aegis.png" alt="Aegis"></section>
<section class="wall">{cards}</section><section class="figures">{stats(t)}</section>
<section class="board"><h2>{t['now']}</h2><ul>{where_rows(t)}</ul></section>'''
    both(f, 'f.css', fonts, home, 'WSA Posters')
    stamps = ''.join(f'<li><div class="stamp">' + (f'<img src="{SHOT}{img}" alt="">' if img else '<span>22 × 48<br>km</span>') + f'</div><b>{h}</b><p>{x}</p></li>' for p, h, x, img in FLIGHT)
    page(f, 'mission', 'f.css', fonts, head(EN, 'Missions') + f'''<section class="bigposter minmus"><i class="sun"></i><i class="world"></i><i class="ground"></i><h1>Minmus<br>Firework</h1><p>Three crew, one flag, one splashdown</p></section>
<section class="stamps"><h2>The trip</h2><ol>{stamps}</ol></section>''', 'Minmus Firework')
    rows = ''.join(f'<tr class="{"on" if i == 0 else ""}"><td>Duna</td><td>{a}</td><td>{b}</td><td>{c} m/s</td><td>{"Next departure" if i == 0 else "Scheduled"}</td></tr>' for i, (a, b, c) in enumerate(NEXT))
    page(f, 'tools', 'f.css', fonts, head(EN, 'Engineering') + f'''<section class="bigposter duna short"><i class="sun"></i><i class="world"></i><i class="ground"></i><h1>Departures</h1><p>The next windows from Kerbin</p></section>
<section class="ticket"><div class="fields">{planner_fields()}<button>Find windows</button></div></section>
<section class="board departures"><table><tr><th>To</th><th>Leaves</th><th>Flight time</th><th>Fuel needed</th><th>Status</th></tr>{rows}</table></section>
<section class="figures"><div><b>1,047</b><span>m/s ejection</span></div><div><b>644</b><span>m/s capture</span></div><div><b>163.5°</b><span>ejection angle</span></div><div><b>36°</b><span>phase angle</span></div></section>''', 'Departures')


# ---------------------------------------------------------------- G: Magazine
def direction_g():
    f, fonts = 'g-magazine', 'family=Inter+Tight:wght@400;500;700;800'
    head = lambda t, a=None: f'<header><a class="logo" href="home.html">{t["h1"]}</a><nav>{navlinks(t, a)}</nav></header>'

    def home(t):
        return head(t) + f'''<section class="lead"><h1>{t['h1']}</h1><p>{t['sub']}</p></section>
<figure class="spread"><img src="{SHOT}minmus-firework-reentry-closeup.jpg" alt=""><figcaption><b>Minmus Firework</b> <a href="mission.html">{t['read']}</a></figcaption></figure>
<section class="cols"><article><img src="{SHOT}autoland-pad-landing.jpg" alt=""><h2>AutoLand V2.3 hits the pad</h2><p>WSA's own landing software brought an Aegis booster down on its target.</p></article>
<article><div class="cut"><img src="../assets/kgoss.png" alt=""></div><h2>Life on KGOSS-1</h2><p>Thirty-eight people, about 200 km above Kerbin.</p></article>
<article><img src="{SHOT}manta-ray-sunrise-2.jpg" alt=""><h2>Manta Ray at sunrise</h2><p>The spaceplane above the planet as the sun comes up.</p></article></section>
<section class="figures">{stats(t)}</section>
<section class="index"><h2>{t['now']}</h2><ul>{where_rows(t)}</ul></section>'''
    both(f, 'g.css', fonts, home, 'WSA Magazine')
    body = ''.join((f'<figure><img src="{SHOT}{img}" alt=""><figcaption>{p}</figcaption></figure>' if img else '') + f'<h2>{h}</h2><p>{x}</p>' for p, h, x, img in FLIGHT)
    page(f, 'mission', 'g.css', fonts, head(EN, 'Missions') + f'''<section class="lead"><h1>Three crew, one flag and a splash</h1><p>Minmus Firework landed on Minmus, planted a flag and came home to the sea.</p></section>
<div class="article"><aside><dl><dt>Result</dt><dd>Completed</dd><dt>Launcher</dt><dd>Aegis Mk1.3</dd><dt>Crew</dt><dd>3</dd><dt>Destination</dt><dd>Minmus</dd></dl></aside><div>{body}</div></div>''', 'Minmus Firework')
    rows = ''.join(f'<tr class="{"on" if i == 0 else ""}"><td>{a}</td><td>{b}</td><td>{c}</td></tr>' for i, (a, b, c) in enumerate(NEXT))
    page(f, 'tools', 'g.css', fonts, head(EN, 'Engineering') + f'''<section class="lead"><h1>When do we leave for Duna?</h1></section>
<section class="work"><div class="fields">{planner_fields()}<button>Find windows</button></div>
<div><p class="answer">Leave on <b>Year 1, Day 237</b> and arrive <b>258 days</b> later. It costs <b>1,691 m/s</b>: 1,047 to leave Kerbin and 644 to capture at Duna.</p>{orbit_svg()}<table><tr><th>Leave</th><th>Flight</th><th>Total m/s</th></tr>{rows}</table></div></section>''', 'Transfer window')


# ---------------------------------------------------------------- H: Showroom
def direction_h():
    f, fonts = 'h-showroom', 'family=Schibsted+Grotesk:wght@400;500;700;900'
    head = lambda t, a=None: f'<header><a class="logo" href="home.html">WSA</a><nav>{navlinks(t, a)}</nav></header>'
    call = lambda x, y, big, small: f'<div class="call" style="left:min({x}%, calc(100% - 7.6em));top:{y}%"><b>{big}</b><span>{small}</span></div>'
    picker = lambda a: '<div class="picker">' + ''.join(f'<a href="#" class="{"on" if n == a else ""}"><img src="../assets/{img}" alt="">{n}</a>' for n, img in [('Aegis', 'aegis.png'), ('KGOSS-1', 'kgoss.png'), ('Astra-1', 'astra.png'), ('SSTO', 'ssto.png')]) + '</div>'

    def home(t):
        return head(t) + f'''<section class="stage"><div class="title"><h1>Aegis</h1><p>{t['sub']}</p><a class="go" href="#">{t['go']}</a></div>
<div class="model"><img src="../assets/aegis.png" alt="Aegis">{call(72, 14, '8 flaps', 'flip to fly it home')}{call(4, 46, '2 side boosters', 'recovery planned')}{call(76, 70, 'AutoLand V2.3', 'hit its target pad')}</div>{picker('Aegis')}</section>
<section class="stage station"><div class="title"><h2>KGOSS-1</h2><p>Kerbin Gateway Orbital Space Station.</p></div><div class="model wide"><img src="../assets/kgoss.png" alt="KGOSS-1">{call(6, 52, '38', 'crew aboard')}{call(78, 18, '200 km', 'above Kerbin')}{call(70, 80, '43 t', 'centrifuge')}</div></section>
<section class="figures">{stats(t)}</section><section class="list"><h2>{t['now']}</h2><ul>{where_rows(t)}</ul></section>'''
    both(f, 'h.css', fonts, home, 'WSA Showroom')
    steps = ''.join(f'<li class="{"on" if i == 2 else ""}">{p}</li>' for i, (p, _, _, _) in enumerate(FLIGHT))
    page(f, 'mission', 'h.css', fonts, head(EN, 'Missions') + f'''<section class="scene" style="background-image:url({SHOT}minmus-firework-on-surface.jpg)"><div><h1>Minmus Firework</h1><p>A flag on Minmus</p></div><ol class="stepper">{steps}</ol></section>
<section class="stage"><div class="title"><h2>The craft that flew it</h2><p>Three crew on an Aegis Mk1.3.</p></div><div class="model"><img src="../assets/stack.png" alt="">{call(68, 30, 'Payload', 'the Minmus spacecraft rides here')}{call(8, 68, 'Aegis Mk1.3', 'booster')}</div></section>''', 'Minmus Firework')
    opts = ''.join(f'<li class="{"on" if i == 0 else ""}"><b>{a}</b><span>{b}, {c} m/s</span></li>' for i, (a, b, c) in enumerate(NEXT))
    page(f, 'tools', 'h.css', fonts, head(EN, 'Engineering') + f'''<section class="scene duna" style="background-image:url(../assets/u-fammok.jpg)"><div><h1>1,691 m/s</h1><p>Kerbin to Duna, leaving Year 1, Day 237</p></div></section>
<section class="config"><div class="fields">{planner_fields()}<button>Find windows</button></div>{orbit_svg()}<ul>{opts}</ul></section>''', 'Transfer window')


def index():
    items = [('a-orbit', 'A. Orbit', 'Every page is a place in your Kerbol system.'), ('b-manual', 'B. Flight Manual', 'Drawings, tables, flight logs.'),
             ('c-expedition', 'C. Expedition', 'Your flight photos, huge wide type.'), ('d-control', 'D. Mission Control', 'The site as a control room.'),
             ('e-logbook', 'E. Logbook', 'One history spine you scroll.'), ('f-posters', 'F. Travel Posters', 'Each destination is a poster; transfers are departures.'),
             ('g-magazine', 'G. Magazine', 'Light editorial spreads.'), ('h-showroom', 'H. Showroom', 'One craft at a time, with callouts.')]
    cards = ''.join(f'<a href="{d}/home.html"><h2>{n}</h2><p>{t}</p></a>' for d, n, t in items)
    (ROOT / 'index.html').write_text('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>WSA redesign mock-ups</title>'
        '<style>body{margin:0;background:#0b0d12;color:#eef2fb;font:18px/1.5 system-ui;padding:6vh 6vw}a{display:block;max-width:640px;margin:12px 0;padding:18px 24px;border:1px solid #2b3350;border-radius:14px;color:inherit;text-decoration:none}a:hover{border-color:#5aa9ff}h2{margin:0;font-size:22px}p{margin:4px 0 0;color:#a7b2cc}</style>'
        f'<h1>Redesign mock-ups</h1>{cards}')


direction_d(); direction_e(); direction_f(); direction_g(); direction_h(); index()
print('D-H written')
