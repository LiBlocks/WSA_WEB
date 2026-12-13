// "Where everything is now": each big figure counts up the first time it is read.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const seen = new IntersectionObserver(entries => {
        for (const e of entries) {
            if (!e.isIntersecting) continue;
            seen.unobserve(e.target);
            const end = +e.target.dataset.count, t0 = performance.now();
            const step = now => {
                const p = Math.min(1, (now - t0) / 1100);
                e.target.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
                if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }
    }, { threshold: 1 });
    for (const n of document.querySelectorAll('.now-num')) seen.observe(n);
}
