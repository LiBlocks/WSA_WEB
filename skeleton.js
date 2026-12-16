// Marks every image that is still downloading, so skeleton.css can shimmer in its place until it arrives.
// Covers images the pages add later too (the gallery, news and vehicle cards are built by script) and ones whose src changes (the lightbox).
(function () {
    function mark(img) {
        if (img.complete || !img.getAttribute('src')) return;
        img.classList.add('sk-img');
        const done = () => img.classList.remove('sk-img');
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
    }
    const scan = root => { if (root.tagName === 'IMG') mark(root); else if (root.querySelectorAll) root.querySelectorAll('img').forEach(mark); };
    scan(document);
    new MutationObserver(list => list.forEach(m => (m.type === 'attributes' ? scan(m.target) : m.addedNodes.forEach(scan))))
        .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
})();
