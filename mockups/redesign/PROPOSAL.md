# WSA website redesign: proposal (14 Dec 2026)

Nothing on the real site has changed for this. Mock-ups: `mockups/redesign/index.html` (open through a local server).

## Why it feels like separate websites today

From screenshots of 16 pages:

- The homepage is a live 3D Kerbol system. The other pages are flat dark documents with a coloured crescent in the corner.
- The top menu has ten items.
- There is no WSA typeface: everything uses the system font.
- Every area invented its own look: cards on Goals, flat cartoon art on Games, green cockpit panels in the simulators, grid posters in the Hangar.
- Your best material, the flight screenshots, mostly sits in the Gallery.

## What good space sites do

Each one takes a single idea and uses it on every page.

| Site | Its one idea |
|---|---|
| [Turion](https://www.turionspace.com/) | One orbit diagram and one purple tell the whole story |
| [EnduroSat](https://www.endurosat.com/space-service/) | One 3D world stays on screen while the words change |
| [Vast](https://www.vastspace.com/) | Large photos, huge tight headlines, warm light pages |
| [Stoke](https://www.stokespace.com/) | A very wide display face that is instantly theirs |
| [SpaceX](https://www.spacex.com/) | One picture, one sentence, one button, repeated |
| [GRU](https://gru.space/) | A timeline you move along as the navigation |
| [NASA Eyes](https://eyes.nasa.gov/apps/solar-system/) | The solar system is the menu |

## Rules that apply whichever you pick

- **Five sections** instead of ten links: Craft (Hangar, KGOSS), Missions (archive, map, gallery), Engineering (AutoLand, tools), Play (games), Agency (about, news, goals, support, contact).
- **One** type pair, header, page opening, button style, form style and way of showing status.
- **Three kinds of motion only:** changing page, one big moment per page, and reacting to what you do. No fade-in on every card.
- **Phone first**, with no blur behind scrolling panels (blur is a likely cause of the lag you saw).
- Simulators keep their cockpit panels but get the same header, type and colours around them.

## Three directions

### A. Orbit
Every page is a place in your Kerbol system. The menu is a little row of worlds, and each section takes its world's colour. Tools draw their answer on the map.
- **Good:** finally ties every page to the homepage. Most "space".
- **Costs:** dark only. Each section needs its own backdrop. Those are still pictures rendered from your homepage engine, so inner pages stay fast.

### B. Flight Manual
The site is WSA's engineering manual: blueprints, title blocks, flight logs.
- **Good:** fastest, easiest to read on a phone, suits "we write down what broke". Uses your blueprints.
- **Costs:** calmest. Much less cinematic, and a big break from the current homepage.

### C. Expedition
Your flight photos carry everything, with huge wide type.
- **Good:** boldest and most emotional. Missions look like film.
- **Costs:** only as good as the photos. FAMMOK, Duna and KGOSS have few or none, so you would need to take new screenshots. Heavier downloads.

## Five more (15 Dec)

Each one has the same three pages, plus a Chinese homepage.

| Direction | The idea | Good | Costs | Worth borrowing |
|---|---|---|---|---|
| D. Mission Control | The site is a control room | Dense, very clear, great on phones | Can feel like an app more than a showcase | The system map of where everything is; the bottom tab bar on phones |
| E. Logbook | One history you scroll | Tells WSA's story in order | Finding one thing takes more scrolling | The six-stage spine as a homepage section |
| F. Travel Posters | Every destination is a poster | Most playful and most its own | Flat art sits oddly beside KSP screenshots | **Transfer windows as a departures board**; destination posters for the missions list |
| G. Magazine | Light editorial spreads | Very readable, photos shine | Least "space"; a light theme | Answering the calculator in one plain sentence; the news layout |
| H. Showroom | One craft at a time | Shows off the 3D models best | Needs a model for every craft it features | **Callouts on the 3D craft**; the craft picker for the Hangar |

A combination I'd try: **A's structure and colours**, H's callouts and picker for Craft, C's photo frames for missions, F's departures board for the planner, and D's bottom tab bar on phones. One type pair and one palette holds it together.

## In Chinese

The display fonts in all three (Jost, Barlow, Archivo) have no Chinese characters, so zh-Hant text would use a Chinese font such as Noto Sans TC. A's identity is colour, worlds and layout, which carries over. Much of B's and C's identity is the narrow or extra-wide English lettering, which does not. The real build would host its fonts on the site instead of loading them from Google.

## My recommendation

**A as the base, with C's full-screen photos for mission stories.** Your complaint is that the pages aren't connected to the Sol system homepage, and A fixes that directly. C's photo frames give missions the drama without changing the rules.

## How we'd build it, once you pick

1. The shared pieces (colours, type including Chinese, header, footer, buttons, forms) on two pilot pages, on a separate branch with its own preview address.
2. You try it and we tweak.
3. Roll out section by section: Missions, Craft, Engineering, Agency, Play.
4. Chinese text, phone checks, speed, delete the old styles.

The live site stays as it is until you say to switch.

## To decide

1. Which direction, or which mix?
2. Is the five-section menu right?
3. Keep the light theme? A and C are designed dark, B light.
4. Keep the Liquid Glass setting and the intro film?

Mock-up limits: three page types each, Chinese only on the D-H homepages (and only their main text), buttons and menus don't work, fonts load from Google Fonts, and headline wording in B and C is placeholder.
