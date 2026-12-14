// Loaded in <head> before first paint: applies the saved theme (dark if none) and sets up page-to-page transitions.
(function () {
    var root = document.documentElement;

    var theme = null;
    try { theme = localStorage.getItem('theme'); } catch (e) {}
    if (theme !== 'light' && theme !== 'dark') {
        theme = 'dark';
    }
    root.setAttribute('data-theme', theme);
    root.classList.add('js');

    // Slide direction follows the tab order, like swiping between tabs
    var PAGE_ORDER = ['index.html', 'news.html', 'about.html', 'goals-achievements.html', 'vehicles-programs.html',
        'missions-archive.html', 'mission-map.html', 'gallery.html', 'autoland.html', 'flight-dynamics.html', 'games.html', 'game.html', 'docking-simulator.html', 'ssto-landing.html', 'orbital-rendezvous.html', 'engineering-sandbox.html', 'aegis-landing.html', 'kgoss.html', 'support.html', 'contact.html'];

    // Cloudflare serves /news for news.html: compare addresses without the ending
    function bare(path) { return path.replace(/\.html$/, '').replace(/\/index$/, '/'); }
    function pageIndex(url) {
        var file = bare(new URL(url, location.href).pathname).split('/').pop() || 'index';
        return PAGE_ORDER.indexOf(file + '.html');
    }

    // Browsers without cross-document view transitions (Firefox, so Zen too) get the same effect by hand: a same-page view
    // transition plays the old page rushing out when a link is clicked, the next page starts blank and plays the way in.
    // Without even that (no startViewTransition, or reduced motion) they get a plain fade-in.
    if (!('onpagereveal' in window)) {
        var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (typeof document.startViewTransition !== 'function' || calm) { root.classList.add('page-enter'); return; }

        var backTo = function (url) { var a = pageIndex(url), b = pageIndex(location.href); return a >= 0 && b >= 0 && a < b; };
        var run = function (update, back, cls) {
            if (cls) root.classList.add(cls);
            var t = document.startViewTransition(update);
            if (back && t.types) t.types.add('backward');
            var clear = function () { if (cls) root.classList.remove(cls); };
            t.finished.then(clear, clear);
            return t;
        };
        // The way out. `go` navigates once the old page has gone.
        var leave = function (url, go) {
            var done = false, once = function () { if (!done) { done = true; go(); } };
            try {
                sessionStorage.setItem('wsa-vt-leave', backTo(url) ? 'back' : 'forward');
                run(function () { root.classList.add('vt-blank'); }, backTo(url), 'vt-leaving').finished.then(once, once);
                setTimeout(once, 1200);
            } catch (err) { once(); }
        };
        window.WSAPageFx = { leave: leave };      // for the browser tests

        // The way in: only right after our own leave, so reloads and typed addresses just load
        var arrived = null;
        try { arrived = sessionStorage.getItem('wsa-vt-leave'); sessionStorage.removeItem('wsa-vt-leave'); } catch (err) {}
        if (arrived) {
            root.classList.add('vt-blank');
            var reveal = function () {
                try { run(function () { root.classList.remove('vt-blank'); }, arrived === 'back'); }
                catch (err) { root.classList.remove('vt-blank'); }
            };
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal); else reveal();
            setTimeout(function () { root.classList.remove('vt-blank'); }, 2500);      // never leave a page blank
        }
        // Coming back through the back button restores the page as it was left: blank
        window.addEventListener('pageshow', function (e) { if (e.persisted) root.classList.remove('vt-blank', 'vt-leaving'); });

        document.addEventListener('click', function (e) {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
            var u = new URL(a.href, location.href);
            if (u.origin !== location.origin || (bare(u.pathname) === bare(location.pathname) && u.search === location.search)) return;
            e.preventDefault();
            leave(u.href, function () { location.href = u.href; });
        });
        return;
    }

    window.addEventListener('pageswap', function () {
        try { sessionStorage.setItem('wsa-from-page', String(pageIndex(location.href))); } catch (e) {}
    });

    window.addEventListener('pagereveal', function (e) {
        var from = -1;
        try {
            var stored = sessionStorage.getItem('wsa-from-page');
            if (stored !== null) from = Number(stored);
            sessionStorage.removeItem('wsa-from-page');
        } catch (err) {}
        var to = pageIndex(location.href);
        if (!e.viewTransition || !e.viewTransition.types || from < 0 || to < 0 || from === to) return;
        e.viewTransition.types.add(to > from ? 'forward' : 'backward');
    });
})();
