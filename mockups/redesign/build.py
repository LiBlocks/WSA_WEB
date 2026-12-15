#!/usr/bin/env python3
"""Writes the three redesign mock-ups (throwaway, never deployed: mockups/ is git-excluded).
Facts come from wsa-data.js, index.html and the live planner (Kerbin -> Duna from Year 1, Day 1)."""
from pathlib import Path

ROOT = Path(__file__).parent
SHOT = '../../../images/gallery/missions/'
NAV = [('Craft', 'kerbin'), ('Missions', 'duna'), ('Engineering', 'mun'), ('Play', 'minmus'), ('Agency', 'jool')]
STATS = [('5', 'active programs'), ('47+', 'successful recoveries'), ('12+', 'major milestones'), ('3', 'worlds landed on')]
NOW = [('KGOSS-1', 'Kerbin orbit, 200 × 204 km', '38 crew aboard', 'kerbin'),
       ('Astra-1', 'Kerbin orbit, 561 × 562 km', 'Space telescope', 'kerbin'),
       ('LunaLink-1', 'Mun orbit, 80 × 80 km', 'Relay satellite', 'mun'),
       ('FAMMOK-2', 'Duna orbit, 81 × 202 km', 'Stranded, 3 crew', 'duna'),
       ('FAMMOK-3', 'Solar orbit', 'Stranded, 2 crew', 'sun')]
# the Minmus Firework record: (place, title, text, photo)
FLIGHT = [('Kerbin orbit', 'Up on an Aegis Mk1.3', 'Three crew reach Kerbin orbit, with the planet behind them.', 'minmus-firework-kerbin-orbit.jpg'),
          ('Minmus orbit', '22 × 48 km round Minmus', 'The spacecraft settles into a low orbit before committing to the surface.', None),
          ('Minmus surface', 'A flag on Minmus', 'It lands, and the crew plant a flag named "WSA Minmus Firework".', 'minmus-firework-on-surface.jpg'),
          ('Reentry', 'Home through the air', 'The craft glows during reentry high above the coastline.', 'minmus-firework-reentry-closeup.jpg'),
          ('Landing burn', 'One last burn', 'The engine fires above the ocean.', 'minmus-firework-landing-burn.jpg'),
          ('Splashdown', 'Down and safe', 'The capsule floats in the ocean. Mission complete.', 'minmus-firework-splashdown.jpg')]
NEXT = [('Year 1, Day 237', '258 days', '1,691'), ('Year 3, Day 311', '268 days', '1,656'), ('Year 5, Day 368', '304 days', '1,627'),
        ('Year 7, Day 404', '341 days', '1,639'), ('Year 10, Day 21', '346 days', '1,661')]
CRAFT = [('Aegis', 'Reusable booster family', 'Demonstrated', 'AutoLand V2.3 put a booster on its target pad', 'aegis.png'),
         ('KGOSS-1', 'Orbital station', 'In service', 'Five modules docked, 38 crew', 'kgoss.png'),
         ('Astra-1', 'Space telescope', 'Flown', 'Near-circular orbit, 561 × 562 km', 'astra.png')]


def page(path, fonts, css, body, title):
    path.write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} (mock-up)</title><link href="https://fonts.googleapis.com/css2?{fonts}&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{css}"></head><body>{body}</body></html>''')


def links(cls=''):
    return f'<nav class="pick {cls}"><a href="home.html">Home</a><a href="mission.html">Mission page</a><a href="tools.html">Tool page</a></nav>'


# ---------------------------------------------------------------- A: Orbit
def a_head(active):
    stops = ''.join(f'<a href="#" class="stop {w}{" on" if n == active else ""}"><i></i>{n}</a>' for n, w in NAV)
    return f'<header><a class="logo" href="home.html">WSA</a><nav class="track">{stops}</nav></header>'


def direction_a():
    d = ROOT / 'a-orbit'
    fonts = 'family=Jost:wght@300;400;500;600'
    rows = ''.join(f'<li class="{w}"><i></i><b>{n}</b><span>{o}</span><em>{s}</em></li>' for n, o, s, w in NOW)
    craft = ''.join(f'<a href="#" class="craft"><img src="../assets/{img}" alt=""><h3>{n}</h3><p>{note}</p></a>' for n, _, _, note, img in CRAFT)
    stats = ''.join(f'<div><b>{v}</b><span>{l}</span></div>' for v, l in STATS)
    page(d / 'home.html', fonts, 'a.css', a_head('') + f'''
<section class="hero" style="background-image:url(../assets/u-hero.jpg)">
  <div class="panel"><h1>Woody Space<br>Agency</h1><p class="motto">Wonders Seek Above · Aiming for the Stars</p>
  <p>A small agency building reusable spacecraft, its own landing software and a station in orbit.</p>
  <p class="actions"><a class="go" href="#">Explore the system</a><a class="quiet" href="mission.html">Read a mission</a></p></div>
  <div class="stats">{stats}</div>
</section>
<section class="now" style="background-image:url(../assets/u-kgoss.jpg)">
  <div class="panel"><h2>Where everything is now</h2><ul class="bodies">{rows}</ul></div>
</section>
<section class="fleet"><h2>Flown by WSA</h2><div class="row">{craft}</div></section>{links()}''', 'WSA')

    stops = ''
    for i, (place, head, text, img) in enumerate(FLIGHT):
        fig = f'<img src="{SHOT}{img}" alt="">' if img else '<svg class="orbitfig" viewBox="0 0 320 200"><defs><radialGradient id="mm" cx="0.35" cy="0.35" r="0.8"><stop offset="0" stop-color="#d4f7e8"/><stop offset="1" stop-color="#2f6b57"/></radialGradient></defs><ellipse cx="160" cy="100" rx="126" ry="58"/><circle cx="160" cy="100" r="40" fill="url(#mm)"/><circle cx="286" cy="100" r="5" class="ship"/></svg>'
        stops += f'<li class="{"r" if i % 2 else "l"}"><div class="words"><p class="place">{place}</p><h3>{head}</h3><p>{text}</p></div>{fig}</li>'
    page(d / 'mission.html', fonts, 'a.css', a_head('Missions') + f'''
<section class="story-hero minmus" style="background-image:url({SHOT}minmus-firework-on-surface.jpg)">
  <div class="panel"><h1>Minmus Firework</h1><p>A crewed flight that landed on Minmus, planted a flag and came home to a splashdown.</p>
  <dl><div><dt>Result</dt><dd>Completed</dd></div><div><dt>Launcher</dt><dd>Aegis Mk1.3</dd></div><div><dt>Crew</dt><dd>3</dd></div></dl></div>
</section>
<section class="route minmus"><h2>The flight</h2><ol>{stops}</ol></section>{links()}''', 'Minmus Firework')

    opts = ''.join(f'<tr><td>{a}</td><td>{b}</td><td>{c} m/s</td></tr>' for a, b, c in NEXT)
    page(d / 'tools.html', fonts, 'a.css', a_head('Engineering') + f'''
<section class="tool duna">
  <aside class="panel"><h1>Transfer window</h1>
    <div class="pair"><label>From<span class="field">Kerbin</span></label><label>To<span class="field">Duna</span></label></div>
    <div class="pair"><label>Year<span class="field">1</span></label><label>Day<span class="field">1</span></label></div>
    <div class="pair"><label>Parking orbit<span class="field">100 km</span></label><label>Arrival orbit<span class="field">100 km</span></label></div>
    <button>Find windows</button>
    <table><tr><th>Leave</th><th>Flight</th><th>Total</th></tr>{opts}</table></aside>
  <div class="map"><svg viewBox="0 0 900 800" aria-label="Transfer from Kerbin to Duna">
    <circle class="orbit" cx="450" cy="400" r="190"/><circle class="orbit" cx="450" cy="400" r="330"/>
    <path class="transfer" d="M450 590 C 640 590, 780 470, 780 330 C 780 190, 640 80, 470 70"/>
    <circle cx="450" cy="400" r="34" fill="#ffd27a"/><circle cx="450" cy="590" r="17" fill="#4f9be8"/><circle cx="470" cy="70" r="20" fill="#e0603a"/>
    <text x="478" y="628">Leave Kerbin, Year 1, Day 237</text><text x="500" y="62">Arrive at Duna, Year 2, Day 70</text><text x="640" y="560">258 days</text></svg>
    <div class="result"><div><b>1,691</b><span>m/s total</span></div><div><b>1,047</b><span>ejection</span></div><div><b>644</b><span>capture</span></div><div><b>36°</b><span>phase angle</span></div></div>
  </div>
</section>{links()}''', 'Transfer window')


# ---------------------------------------------------------------- B: Flight Manual
def b_head(active):
    items = ''.join(f'<a href="#" class="{"on" if n == active else ""}">{n}</a>' for n, _ in NAV)
    return f'<header><a class="logo" href="home.html">Woody Space Agency</a><nav>{items}</nav></header>'


def block(rows):
    return '<table class="titleblock">' + ''.join(f'<tr><th>{k}</th><td>{v}</td></tr>' for k, v in rows) + '</table>'


def direction_b():
    d = ROOT / 'b-manual'
    fonts = 'family=Barlow:wght@400;500;600&family=Barlow+Condensed:wght@500;600;700'
    parts = ''.join(f'<tr><td><img src="../assets/{img}" alt=""></td><th>{n}<small>{r}</small></th><td><span class="stamp">{s}</span></td><td>{note}</td></tr>' for n, r, s, note, img in CRAFT)
    log = ''.join(f'<tr><th>{n}</th><td>{o}</td><td>{s}</td></tr>' for n, o, s, _ in NOW)
    stats = ''.join(f'<div><b>{v}</b><span>{l}</span></div>' for v, l in STATS)
    page(d / 'home.html', fonts, 'b.css', b_head('') + f'''
<section class="cover">
  <div class="words"><h1>We build it,<br>fly it, and write<br>down what broke.</h1><p>Woody Space Agency is a small agency building reusable spacecraft, its own landing software and a station in orbit.</p>
  <p class="actions"><a class="go" href="#">Open the hangar</a><a class="quiet" href="mission.html">Read a flight log</a></p></div>
  <figure class="sheet"><img src="../../../images/aegis-mk17/blueprint-full.webp" alt="Drawing of Aegis Mk1.7"><span class="dim">25.6 m</span>
    <span class="call c1">Side boosters<br><small>recovery planned for Mark II</small></span><span class="call c2">Landing core<br><small>AutoLand V2.3</small></span>
    <figcaption>Aegis Mk1.7, drawn from the craft file</figcaption></figure>
</section>
<section class="stats">{stats}</section>
<section><h2>What is flying</h2><table class="parts">{parts}</table></section>
<section class="split"><div><h2>Position report</h2><table class="log">{log}</table></div><figure class="plate"><img src="../assets/kgoss.png" alt=""><figcaption>KGOSS-1, built from WSA's save</figcaption></figure></section>{links()}''', 'WSA')

    path = ''.join(f'<li><i></i><b>{p}</b></li>' for p, *_ in FLIGHT)
    figs = ''
    for i, (place, head, text, img) in enumerate(FLIGHT):
        fig = f'<figure><img src="{SHOT}{img}" alt=""><figcaption>{place}</figcaption></figure>' if img else '<figure class="nophoto"><svg viewBox="0 0 320 200"><circle cx="160" cy="100" r="34"/><ellipse cx="160" cy="100" rx="112" ry="70"/><text x="160" y="190">22 × 48 km</text></svg><figcaption>Minmus orbit</figcaption></figure>'
        figs += f'<article>{fig}<div><h3>{head}</h3><p>{text}</p></div></article>'
    page(d / 'mission.html', fonts, 'b.css', b_head('Missions') + f'''
<section class="pagehead"><div><h1>Minmus Firework</h1><p>A crewed flight that landed on Minmus, planted a flag and came home to a splashdown on Kerbin.</p></div>
{block([('Result', '<span class="stamp">Completed</span>'), ('Launcher', 'Aegis Mk1.3'), ('Crew', '3'), ('Destination', 'Minmus'), ('Evidence', 'Saves, flag, gallery photos')])}</section>
<section class="routebar"><ol>{path}</ol></section>
<section class="logbook"><h2>Flight log</h2>{figs}</section>{links()}''', 'Minmus Firework')

    opts = ''.join(f'<tr><td>{a}</td><td>{b}</td><td>{c}</td></tr>' for a, b, c in NEXT)
    page(d / 'tools.html', fonts, 'b.css', b_head('Engineering') + f'''
<section class="pagehead"><div><h1>Transfer window</h1><p>When to leave, how long the trip takes and what to burn, from the real orbits of the Kerbol system.</p></div>
{block([('From', 'Kerbin'), ('To', 'Duna'), ('Search from', 'Year 1, Day 1'), ('Parking orbit', '100 km'), ('Arrival orbit', '100 km')])}</section>
<section class="work">
  <figure class="sheet"><svg viewBox="0 0 640 520"><circle cx="320" cy="260" r="120"/><circle cx="320" cy="260" r="215"/>
    <path d="M320 380 C 440 380, 535 300, 535 215 C 535 120, 440 48, 332 45"/><circle class="body" cx="320" cy="260" r="20"/><circle class="body" cx="320" cy="380" r="10"/><circle class="body" cx="332" cy="45" r="12"/>
    <text x="338" y="406">Kerbin, Year 1, Day 237</text><text x="350" y="30">Duna, Year 2, Day 70</text><text x="470" y="366">258 days</text></svg><figcaption>Seen from above the pole. Not to scale.</figcaption></figure>
  <table class="calc"><caption>The burn</caption><tr><th>Ejection</th><td>1,047 m/s</td></tr><tr><th>Capture</th><td>644 m/s</td></tr><tr class="sum"><th>Total</th><td>1,691 m/s</td></tr>
    <tr><th>Ejection angle</th><td>163.5° before prograde</td></tr><tr><th>Phase angle</th><td>36°, Duna ahead</td></tr><tr><th>Arrival speed</th><td>895 m/s</td></tr></table>
</section>
<section><h2>Next windows</h2><table class="log"><tr><th>Leave</th><th>Flight</th><th>Total m/s</th></tr>{opts}</table></section>{links()}''', 'Transfer window')


# ---------------------------------------------------------------- C: Expedition
def c_head(active):
    items = ''.join(f'<a href="#" class="{"on" if n == active else ""}">{n}</a>' for n, _ in NAV)
    return f'<header><a class="logo" href="home.html">WSA</a><nav>{items}</nav></header>'


def direction_c():
    d = ROOT / 'c-expedition'
    fonts = 'family=Archivo:wdth,wght@62..125,400..900'
    band = lambda img, title, text, button, cls='': f'<section class="band {cls}" style="background-image:url({SHOT}{img})"><div><h2>{title}</h2><p>{text}</p><a href="#">{button}</a></div></section>'
    stats = ''.join(f'<div><b>{v}</b><span>{l}</span></div>' for v, l in STATS)
    now = ''.join(f'<li><b>{n}</b><span>{o}</span><em>{s}</em></li>' for n, o, s, _ in NOW)
    page(d / 'home.html', fonts, 'c.css', c_head('') + f'''
<section class="hero" style="background-image:url({SHOT}minmus-firework-reentry-closeup.jpg)"><div><h1>Wonders<br>seek above</h1><p>Woody Space Agency builds reusable spacecraft, its own landing software and a station in orbit.</p><a href="mission.html">Ride a mission</a></div></section>
<section class="stats">{stats}</section>
{band('aegis-night-closeup.jpg', 'Aegis', "WSA's reusable booster family, and the launcher behind many of its missions.", 'Fly it in 3D')}
{band('minmus-firework-on-surface.jpg', 'Three worlds', 'WSA has landed on the Mun, on Minmus and on Duna.', 'See the missions', 'light')}
<section class="nowband"><h2>Out there right now</h2><ul>{now}</ul></section>
<section class="band station"><img src="../assets/kgoss.png" alt=""><div><h2>KGOSS-1</h2><p>Built above Kerbin one launch at a time. 38 people live aboard it today.</p><a href="#">Go aboard</a></div></section>{links()}''', 'WSA')

    frames = ''
    for place, head, text, img in FLIGHT:
        if img:
            cls = ' light' if 'surface' in img or 'splash' in img or 'landing' in img else ''
            frames += f'<section class="frame{cls}" style="background-image:url({SHOT}{img})"><div><p class="place">{place}</p><h2>{head}</h2><p>{text}</p></div></section>'
        else:
            frames += f'<section class="interval"><p class="big">22 × 48<small>km</small></p><div><h2>In Minmus orbit</h2><p>{text}</p></div></section>'
    page(d / 'mission.html', fonts, 'c.css', c_head('Missions') + f'''
<section class="hero short" style="background-image:url({SHOT}minmus-firework-kerbin-orbit.jpg)"><div><h1>Minmus<br>Firework</h1><p>Completed. Three crew, one Aegis Mk1.3, a flag on Minmus and a splashdown at home.</p></div></section>
{''.join(frames.split('</section>', 1)[1:])}{links()}''', 'Minmus Firework')

    opts = ''.join(f'<li class="{"on" if i == 0 else ""}"><b>{c}</b><span>{a}</span><em>{b}</em></li>' for i, (a, b, c) in enumerate(NEXT))
    page(d / 'tools.html', fonts, 'c.css', c_head('Engineering') + f'''
<section class="hero strip" style="background-image:url(../assets/u-odysseus.jpg)"><div><h1>To Duna</h1><p>When to leave, how long it takes, what to burn.</p></div></section>
<section class="form"><label>From<span>Kerbin</span></label><label>To<span>Duna</span></label><label>Year<span>1</span></label><label>Day<span>1</span></label><label>Parking orbit<span>100 km</span></label><button>Find windows</button></section>
<section class="answer"><div class="huge"><b>1,691</b><span>m/s, leaving Year 1, Day 237 and arriving Year 2, Day 70</span></div>
<div class="numbers"><div><b>258</b><span>days in flight</span></div><div><b>1,047</b><span>m/s ejection</span></div><div><b>644</b><span>m/s capture</span></div><div><b>36°</b><span>phase angle</span></div></div></section>
<section class="windows"><h2>Next windows, total m/s</h2><ul>{opts}</ul></section>{links()}''', 'Transfer window')


def index():
    cards = ''.join(f'<a href="{d}/home.html"><h2>{n}</h2><p>{t}</p></a>' for d, n, t in [('a-orbit', 'A. Orbit', 'Every page is a place in your Kerbol system.'),
        ('b-manual', 'B. Flight Manual', 'WSA&#8217;s engineering manual: drawings, tables, flight logs.'), ('c-expedition', 'C. Expedition', 'Your flight photos carry the site, with huge wide type.')])
    (ROOT / 'index.html').write_text(f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>WSA redesign mock-ups</title>'
        f'<style>body{{margin:0;background:#0b0d12;color:#eef2fb;font:18px/1.5 system-ui;padding:8vh 6vw}}a{{display:block;max-width:640px;margin:14px 0;padding:22px 26px;border:1px solid #2b3350;border-radius:14px;color:inherit;text-decoration:none}}a:hover{{border-color:#5aa9ff}}h2{{margin:0}}p{{margin:4px 0 0;color:#a7b2cc}}</style>'
        f'<h1>Redesign mock-ups</h1>{cards}')


direction_a(); direction_b(); direction_c(); index()
print('written')
