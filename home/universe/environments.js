// Named places and moods: the vocabulary the homepage, its navigation and (later) other features share.
//
// A pose is a camera placement in a frame that travels with a world, so it keeps its composition while the
// world orbits. Frame axes, from the world `frame`: t along its orbit, u straight out from the star, y up.
//   origin   what the offsets are measured from (a world id)
//   at       camera offset [t, u, y]          look   target offset [t, u, y]
//   fov      vertical field of view            shift  lens shift: + puts the subject right of centre
//   orbits   how visible the orbit lines are here (1 normal)
//   subject  the world the view is about; halo how far its glow reaches (in its radii). Where the page tells
//            the camera which part of the screen its panels leave free (SCROLL_PATH avoid), the subject and
//            its glow are composed inside that part, and `shift` is only the fallback
//   narrow   the same place composed for portrait screens
// The homepage's sections travel through these in order (SCROLL_PATH); hovering a menu item gives its
// mood. A future star-system navigation can add destinations here without touching the engine.

export const POSES = {
    home: { origin: 'kerbin', frame: 'kerbin', at: [-5.4, 2.6, 0.9], look: [0.15, 0, 0], fov: 34, shift: 0.42, orbits: 0.35, subject: 'kerbin', halo: 1.3,
        narrow: { at: [-8.4, 3.4, 0.5], look: [0.2, 0, -2.6], fov: 50, shift: 0 } },
    // Kerbin's night side from beyond it, the star just behind its limb: a crescent and a ring of air glow
    news: { origin: 'kerbin', frame: 'kerbin', at: [-0.55, 6.2, 0.45], look: [0.1, 0, 0.05], fov: 30, shift: 0.62, orbits: 0.3, subject: 'kerbin', halo: 1.5,
        narrow: { at: [-0.7, 8.2, 0.4], look: [0, 0, 1.4], fov: 42, shift: 0 } },
    engineering: { origin: 'kerbol', frame: 'kerbin', at: [-12, 30, 11], look: [3, 9, -1.5], fov: 42, shift: -0.36, orbits: 1, subject: 'kerbol', halo: 2.4,
        narrow: { at: [-14, 34, 16], look: [2, 10, 1], fov: 54, shift: 0 } },
    // High above the star, looking out past Kerbin's orbit: the orbits sweep behind the cards, the star itself
    // stays below the frame so nothing bright sits behind their text
    vehicles: { origin: 'kerbol', frame: 'kerbin', at: [6, -12, 46], look: [-4, 34, 0], fov: 44, shift: 0, orbits: 1.2,
        narrow: { at: [6, -14, 60], look: [-4, 34, 4], fov: 56, shift: 0 } },
    missions: { origin: 'duna', frame: 'duna', at: [-3.7, 1.5, 0.7], look: [0.1, 0, 0], fov: 34, shift: 0.4, orbits: 0.5, subject: 'duna', halo: 1.35,
        narrow: { at: [-5, 1.8, 0.5], look: [0, 0, 1.2], fov: 46, shift: 0 } },
    about: { origin: 'kerbol', frame: 'kerbin', at: [-62, 64, 92], look: [6, 8, 0], fov: 48, shift: 0, orbits: 1.2,
        narrow: { at: [-70, 80, 120], look: [6, 8, 6], fov: 58, shift: 0 } },
    // "Where everything is now": close on each world where WSA has something, high enough to see its orbit as an
    // ellipse (universe/flights.js draws them). halo covers the orbit, so the whole of it stays beside the words.
    nowKgoss: { origin: 'kerbin', frame: 'kerbin', at: [-3.3, -2.0, 2.1], look: [0, 0, 0], fov: 34, shift: 0.4, orbits: 0.15, subject: 'kerbin', halo: 1.45,
        narrow: { at: [-5, -3, 3.2], look: [0, 0, -0.9], fov: 46, shift: 0 } },
    nowAstra: { origin: 'kerbin', frame: 'kerbin', at: [3.6, -3.4, 4.0], look: [0, 0, 0], fov: 34, shift: -0.4, orbits: 0.15, subject: 'kerbin', halo: 2.05,
        narrow: { at: [5, -5, 6], look: [0, 0, -1.2], fov: 48, shift: 0 } },
    nowLuna: { origin: 'mun', frame: 'kerbin', at: [-0.95, -0.55, 0.6], look: [0, 0, 0], fov: 34, shift: 0.4, orbits: 0.1, subject: 'mun', halo: 1.55,
        narrow: { at: [-1.5, -0.9, 1], look: [0, 0, -0.26], fov: 46, shift: 0 } },
    nowOdysseus: { origin: 'duna', frame: 'duna', at: [-2.0, -1.1, 1.0], look: [0, 0, 0], fov: 34, shift: -0.4, orbits: 0.15, subject: 'duna', halo: 1.5,
        narrow: { at: [-3.2, -1.7, 1.7], look: [0, 0, -0.6], fov: 46, shift: 0 } },
    nowFammok: { origin: 'duna', frame: 'duna', at: [2.3, -1.0, 1.9], look: [0, 0, 0], fov: 34, shift: 0.4, orbits: 0.15, subject: 'duna', halo: 1.8,
        narrow: { at: [3.6, -1.6, 3], look: [0, 0, -0.75], fov: 46, shift: 0 } },
};

// The homepage's sections, top to bottom, and where each one takes the camera (and its mood). `avoid` names the
// section's own panels: the camera composes the pose's subject in the space beside them (home/main.js measures
// it). Wide views without a single subject keep their authored composition.
export const SCROLL_PATH = [
    { section: '.hero', pose: 'home', mood: null, avoid: '.hero-logo, .hero h1, .hero-motto, .hero-subtitle, .hero-actions', floor: '.hero .featured-stats' },
    { section: '.latest-news', pose: 'news', mood: 'news', avoid: '.latest-news > .home-pane' },
    { section: '.overview', pose: 'engineering', mood: 'engineering', avoid: '.overview > .home-pane' },
    { section: '#now-kgoss', pose: 'nowKgoss', mood: null, avoid: '#now-kgoss > .now-card' },
    { section: '#now-astra', pose: 'nowAstra', mood: null, avoid: '#now-astra > .now-card' },
    { section: '#now-luna', pose: 'nowLuna', mood: null, avoid: '#now-luna > .now-card' },
    { section: '#now-odysseus', pose: 'nowOdysseus', mood: null, avoid: '#now-odysseus > .now-card' },
    { section: '#now-fammok', pose: 'nowFammok', mood: null, avoid: '#now-fammok > .now-card' },
    { section: '#now-worlds', pose: 'about', mood: 'missions', avoid: '#now-worlds > .now-card' },
    { section: '.featured-programs', pose: 'vehicles', mood: 'vehicles' },
    { section: '.quick-achievements', pose: 'missions', mood: 'missions', avoid: '.quick-achievements > .home-pane' },
    { section: '.cta-section', pose: 'about', mood: 'about' },
];

export const MOODS = ['news', 'about', 'achievements', 'vehicles', 'missions', 'gallery', 'engineering', 'games'];

// Menu items and the mood their hover gives the universe
export const NAV_MOODS = {
    'news.html': 'news',
    'about.html': 'about',
    'goals-achievements.html': 'achievements',
    'vehicles-programs.html': 'vehicles',
    'missions-archive.html': 'missions',
    'gallery.html': 'gallery',
    'autoland.html': 'engineering',
    'flight-dynamics.html': 'engineering',
    'games.html': 'games',
};

// Where WSA has flown, from Kerbin: drawn as transfer routes in the missions mood (mission archive
// destinations: the Mun, Minmus, Duna and, by accident, Jool)
export const ROUTES = ['mun', 'minmus', 'duna', 'jool'];

// Camera nudges a hover gives: a fraction of the distance to the target (+ pulls back)
export const MOOD_DOLLY = { about: 0.22, vehicles: -0.07, missions: 0.05 };
