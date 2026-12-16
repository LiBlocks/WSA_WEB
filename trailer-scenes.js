// The trailer's scenes, from the site's own records: used by the Trailer page and by the reel on the homepage proposal.
const W = window.WSA;
const mission = id => W.MISSIONS.find(m => m.id === id);
const milestone = id => W.MILESTONES.find(m => m.id === id);
export const SCENES = [
    { img: 'images/history/hero.jpg', word: 'WSA', kicker: 'Woody Space Agency', title: 'Wonders Seek Above', line: 'Aiming for the Stars', href: 'index.html', open: 'Home' },
    { img: 'images/history/kgoss.jpg', word: 'KGOSS-1', id: 'kgoss-1' },
    { img: 'images/gallery/missions/autoland-pad-landing.jpg', word: 'Aegis', id: 'aegis-tests', fx: [-1, 1] },
    { img: 'images/history/fammok.jpg', word: 'Duna', id: 'fammok-2' },
    { img: 'images/gallery/missions/minmus-firework-kerbin-orbit.jpg', word: 'Minmus', id: 'minmus-firework' },
    { img: 'images/gallery/missions/astra-telescope-launch.jpg', word: 'Astra-1', id: 'astra-telescope' },
    { img: 'images/gallery/missions/odysseus-test.jpg', word: 'Odysseus', id: 'odysseus' },
    { img: 'images/skyhook/full.webp', word: 'SkyHook', cut: true, kicker: 'Booster Catch', title: 'What comes next', line: 'A mechanical structure to catch and secure returning Aegis boosters.', ms: 'aegis-catch', href: 'vehicles-programs.html?vehicle=skyhook#hangar', open: 'See SkyHook' },
];

// fill each scene from the site's own records
for (const s of SCENES) {
    if (s.id) {
        const m = mission(s.id);
        s.kicker ??= m.program; s.title ??= m.name; s.line ??= m.outcome; s.href ??= 'missions-archive.html#' + s.id; s.open ??= 'Open the record';
    }
    if (s.ms) { s.kicker = milestone(s.ms).title; }
}
