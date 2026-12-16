// Interactive features: site search, Vehicle Hangar, Development Timeline, mission records, news, status legend
// and Flight Gallery albums.
// All content comes from wsa-data.js; this file only renders it.
(function () {
    // A page can be swapped into the homepage (home/variants.js, ?variant=orbit) and mounted later: each root is set up once
    const claim = id => { const r = document.getElementById(id); if (!r || r.dataset.mounted) return null; r.dataset.mounted = '1'; return r; };
    const data = window.WSA;
    if (!data) return;

    const HANGAR_PAGE = 'vehicles-programs.html';

    const ICONS = {
        search: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
        close: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
        prev: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
        next: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
        chevron: '<svg class="chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
        camera: '<svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
        images: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="14" height="14" rx="1.5"/><path d="M7 3h12.5A1.5 1.5 0 0 1 21 4.5V17"/></svg>'
    };

    // Line-art schematics shown when a vehicle has no image. They are drawings, not photos.
    const SCHEMATICS = {
        'launch-vehicles': '<svg class="schematic" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3c4 4 6 9 6 15v16H18V18c0-6 2-11 6-15z"/><path d="M18 18h12M18 27h12"/><path d="M18 26l-6 7v5h6M30 26l6 7v5h-6"/><path d="M21 34l-1 6M27 34l1 6M14 44l4-6M34 44l-4-6"/></svg>',
        'aircraft': '<svg class="schematic" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3c2 2 3 5 3 9v8l16 9v4l-16-4v9l5 4v3l-8-2-8 2v-3l5-4v-9L5 33v-4l16-9v-8c0-4 1-7 3-9z"/><path d="M24 12v26"/></svg>',
        'landers': '<svg class="schematic" viewBox="0 0 48 48" aria-hidden="true"><path d="M18 10h12l4 12H14z"/><path d="M21 10l1.5-5h3L27 10"/><path d="M16 22l-7 15M32 22l7 15M5 37h8M35 37h8"/><path d="M21 22l-1 6h8l-1-6"/><path d="M24 28v4"/></svg>',
        'station': '<svg class="schematic" viewBox="0 0 48 48" aria-hidden="true"><rect x="17" y="17" width="14" height="14" rx="2"/><path d="M17 24h-5M31 24h5M24 17v-6M24 31v6M21 11h6M21 37h6"/><rect x="2" y="16" width="10" height="16"/><rect x="36" y="16" width="10" height="16"/><path d="M2 24h10M36 24h10"/></svg>'
    };

    const esc = value => String(value).replace(/[&<>"']/g, c => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
    const normalize = text => String(text).toLowerCase().replace(/[–—]/g, '-').replace(/["“”]/g, '');
    const tokensOf = text => normalize(text).split(/\s+/).filter(Boolean);
    const statusOf = key => data.STATUSES[key] || data.STATUSES.undocumented;
    const badge = key => `<span class="status ${statusOf(key).tone}">${esc(statusOf(key).label)}</span>`;
    const vehiclesById = new Map(data.VEHICLES.map(v => [v.id, v]));
    const hangarHref = id => `${HANGAR_PAGE}?vehicle=${encodeURIComponent(id)}#hangar`;
    const specRow = ([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
    // "Category · Program", skipping the program when it just repeats the category
    const vehicleMeta = v => [data.VEHICLE_CATEGORIES[v.category], v.program]
        .filter((part, i, parts) => part && parts.findIndex(p => p && normalize(p) === normalize(part)) === i)
        .map(esc).join(' · ');
    const chip = (value, label, count, pressed = false) =>
        `<button type="button" class="chip" data-value="${esc(value)}" aria-pressed="${pressed}">${esc(label)}<span class="chip-count">${count}</span></button>`;

    function vehicleSearchText(v) {
        return normalize([v.name, v.designation, v.program, v.role, data.VEHICLE_CATEGORIES[v.category], ...(v.aliases || [])].join(' '));
    }

    function bindChips(group, onChange) {
        group.addEventListener('click', e => {
            const button = e.target.closest('.chip');
            if (!button) return;
            group.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === button)));
            onChange(button.dataset.value);
        });
    }

    function setChip(group, value) {
        group.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.value === value)));
    }

    // Shared modal dialog: Esc closes (native), clicking the backdrop or any link inside closes it
    function createDialog(className) {
        const dialog = document.createElement('dialog');
        dialog.className = `wsa-dialog ${className}`;
        let pressed = null;
        dialog.addEventListener('pointerdown', e => { pressed = e.target; });
        dialog.addEventListener('click', e => {
            if ((e.target === dialog && pressed === dialog) || e.target.closest('a[href]') || e.target.closest('.dialog-close')) dialog.close();
        });
        dialog.addEventListener('close', () => {
            if (!document.querySelector('dialog[open]')) document.body.classList.remove('dialog-open');
        });
        document.body.appendChild(dialog);
        return dialog;
    }

    function showDialog(dialog) {
        if (!dialog.open) dialog.showModal();
        document.body.classList.add('dialog-open');
    }

    /* ---------- Site search ---------- */

    function initSearch() {
        const trigger = document.querySelector('.search-button');
        if (!trigger) return;

        const entries = [
            ...data.SEARCH_PAGES.map(p => ({
                title: p.title, type: p.type, href: p.href,
                name: normalize(p.title), text: normalize(`${p.title} ${p.keywords || ''}`)
            })),
            ...data.VEHICLES.map(v => ({
                title: v.name, type: data.VEHICLE_CATEGORIES[v.category] || 'Vehicle', href: hangarHref(v.id),
                vehicleId: v.id, name: normalize(v.name), text: vehicleSearchText(v)
            })),
            ...(data.MISSIONS || []).map(m => ({
                title: m.name, type: 'Mission', href: `missions-archive.html#${encodeURIComponent(m.id)}`,
                name: normalize(m.name), text: normalize([m.name, ...(m.aliases || []), m.program, m.destination, m.outcome].filter(Boolean).join(' '))
            })),
            ...newsByDate().map(n => ({
                title: n.title, type: 'News', href: newsHref(n),
                name: normalize(n.title), text: normalize([n.title, n.topic, 'news'].filter(Boolean).join(' '))
            }))
        ];

        const dialog = createDialog('search-dialog');
        dialog.setAttribute('aria-label', 'Search WSA');
        dialog.innerHTML = `
            <div class="search-box">
                ${ICONS.search}
                <input type="text" class="search-input" placeholder="Search vehicles, missions, programs and pages" autocomplete="off" spellcheck="false"
                    role="combobox" aria-expanded="true" aria-controls="site-search-results" aria-autocomplete="list" aria-label="Search WSA" enterkeyhint="go">
                <button type="button" class="icon-button dialog-close" aria-label="Close search">${ICONS.close}</button>
            </div>
            <p class="search-hint" aria-live="polite"></p>
            <ul class="search-results" id="site-search-results" role="listbox" aria-label="Search results"></ul>`;

        const input = dialog.querySelector('.search-input');
        const list = dialog.querySelector('.search-results');
        const hint = dialog.querySelector('.search-hint');
        let results = [];
        let active = 0;

        // With the site in Chinese (i18n.js), the translated title and type can be searched as well
        const i18n = window.WSAi18n;
        function zhText(entry) {
            if (entry.zhName === undefined) {
                entry.zhName = normalize(i18n.tr(entry.title));
                entry.zhText = `${entry.text} ${entry.zhName} ${normalize(i18n.tr(entry.type))}`;
            }
            return entry;
        }

        function score(entry, tokens) {
            const zh = i18n && i18n.on;
            const text = zh ? zhText(entry).zhText : entry.text;
            if (!tokens.every(t => text.includes(t))) return -1;
            const query = tokens.join(' ');
            const names = zh ? [entry.name, entry.zhName] : [entry.name];
            if (names.some(n => n === query)) return 4;
            if (names.some(n => n.startsWith(query))) return 3;
            if (names.some(n => n.includes(query))) return 2;
            return 1;
        }

        function render() {
            const tokens = tokensOf(input.value);
            if (tokens.length === 0) {
                results = entries.filter(e => !e.vehicleId).slice(0, 8);
                hint.textContent = 'Jump to';
            } else {
                results = entries
                    .map(entry => ({ entry, s: score(entry, tokens) }))
                    .filter(r => r.s > 0)
                    .sort((a, b) => b.s - a.s || a.entry.name.length - b.entry.name.length)
                    .slice(0, 8)
                    .map(r => r.entry);
                hint.textContent = results.length
                    ? `${results.length} result${results.length === 1 ? '' : 's'}`
                    : `Nothing matches "${input.value.trim()}". Try a vehicle or program name.`;
            }
            hint.classList.toggle('is-empty', results.length === 0);
            active = 0;
            list.innerHTML = results.map((r, i) => `
                <li role="option" id="site-search-option-${i}" aria-selected="false">
                    <a href="${esc(r.href)}" tabindex="-1">
                        <span class="search-result-title">${esc(r.title)}</span>
                        <span class="search-result-type">${esc(r.type)}</span>
                    </a>
                </li>`).join('');
            updateActive();
        }

        function updateActive() {
            [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
            if (results.length) {
                input.setAttribute('aria-activedescendant', `site-search-option-${active}`);
                list.children[active].scrollIntoView({ block: 'nearest' });
            } else {
                input.removeAttribute('aria-activedescendant');
            }
        }

        function go(entry) {
            dialog.close();
            if (entry.vehicleId && window.WSAHangar) {
                window.WSAHangar.open(entry.vehicleId);
            } else {
                location.href = entry.href;
            }
        }

        list.addEventListener('click', e => {
            const option = e.target.closest('[role="option"]');
            if (!option || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            go(results[[...list.children].indexOf(option)]);
        });

        list.addEventListener('mousemove', e => {
            const option = e.target.closest('[role="option"]');
            const index = option ? [...list.children].indexOf(option) : -1;
            if (index >= 0 && index !== active) {
                active = index;
                updateActive();
            }
        });

        input.addEventListener('input', render);
        input.addEventListener('keydown', e => {
            if (!results.length) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
                updateActive();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                go(results[active]);
            }
        });

        function open() {
            input.value = '';
            render();
            showDialog(dialog);
            input.focus();
        }

        trigger.addEventListener('click', open);
        document.addEventListener('keydown', e => {
            const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
            const shortcut = (e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing);
            if (!shortcut || document.querySelector('dialog[open]')) return;
            e.preventDefault();
            open();
        });
    }

    /* ---------- Vehicle Hangar ---------- */

    function vehicleVisual(v) {
        if (v.image) {
            return `<div class="vehicle-visual has-image"><img src="${esc(v.image)}" alt="${esc(v.name)}" loading="lazy"></div>`;
        }
        return `<div class="vehicle-visual" aria-hidden="true">${SCHEMATICS[v.category] || ''}<span class="vehicle-designation">${esc(v.designation || v.name)}</span></div>`;
    }

    // A craft with a 3D story gets a large picture tile; everything else is one compact row
    function vehicleEntry(v) {
        const text = `<span class="hg-text"><span class="hg-name">${esc(v.name)}</span>${v.role ? `<span class="hg-role">${esc(v.role)}</span>` : ''}</span>`;
        return v.poster
            ? `<button type="button" class="hg-item hg-tile" data-id="${esc(v.id)}">
                <img src="${esc(v.poster)}" alt="" width="565" height="703" loading="lazy">
                ${text}${badge(v.status)}<span class="hg-view">View in 3D</span>
            </button>`
            : `<button type="button" class="hg-item hg-row" data-id="${esc(v.id)}">${text}${badge(v.status)}</button>`;
    }

    function hangarFamilies() {
        const listed = new Set(data.VEHICLE_FAMILIES.flatMap(f => f.ids));
        const unlisted = data.VEHICLES.map(v => v.id).filter(id => !listed.has(id));
        return data.VEHICLE_FAMILIES.map((f, i, all) => {
            const members = [...f.ids, ...(i === all.length - 1 ? unlisted : [])].map(id => vehiclesById.get(id)).filter(Boolean);
            return `
                <div class="hg-family">
                    <h3>${esc(f.name)}</h3>
                    <div class="hg-list">${members.map(vehicleEntry).join('')}</div>
                </div>`;
        }).join('');
    }

    function initHangar() {
        const root = claim('hangar-root');
        if (!root) return;

        const total = data.VEHICLES.length;
        const countIn = key => data.VEHICLES.filter(v => v.category === key).length;
        root.innerHTML = `
            <div class="registry-controls">
                <label class="search-field">
                    ${ICONS.search}
                    <span class="visually-hidden">Search vehicles</span>
                    <input type="search" class="hangar-search" placeholder="Search by name, e.g. Lyra, FAMMOK or Haven" autocomplete="off" spellcheck="false">
                </label>
                <div class="chip-group" role="group" aria-label="Filter by category">
                    ${chip('all', 'All', total, true)}
                    ${Object.entries(data.VEHICLE_CATEGORIES).map(([key, label]) => chip(key, label, countIn(key))).join('')}
                </div>
            </div>
            <p class="registry-count" aria-live="polite"></p>
            <div class="hg-grid">${hangarFamilies()}</div>
            <div class="empty-state" hidden>
                <p class="empty-title">No vehicles match your search.</p>
                <p>Try another name, or <button type="button" class="link-button hangar-reset">clear the search and filters</button>.</p>
            </div>`;

        const input = root.querySelector('.hangar-search');
        const chips = root.querySelector('.chip-group');
        const countEl = root.querySelector('.registry-count');
        const empty = root.querySelector('.empty-state');
        const cards = [...root.querySelectorAll('.hg-item')];
        const families = [...root.querySelectorAll('.hg-family')];
        const searchText = new Map(data.VEHICLES.map(v => [v.id, vehicleSearchText(v)]));
        let category = 'all';

        function apply() {
            const tokens = tokensOf(input.value);
            let shown = 0;
            cards.forEach(card => {
                const v = vehiclesById.get(card.dataset.id);
                const match = (category === 'all' || v.category === category) &&
                    tokens.every(t => searchText.get(v.id).includes(t));
                card.hidden = !match;
                if (match) shown++;
            });
            families.forEach(f => { f.hidden = !f.querySelector('.hg-item:not([hidden])'); });
            countEl.textContent = shown === total ? `${total} vehicles` : `Showing ${shown} of ${total} vehicles`;
            empty.hidden = shown > 0;
        }

        input.addEventListener('input', apply);
        bindChips(chips, value => { category = value; apply(); });
        root.querySelector('.hangar-reset').addEventListener('click', () => {
            input.value = '';
            category = 'all';
            setChip(chips, 'all');
            apply();
            input.focus();
        });
        root.querySelector('.hg-grid').addEventListener('click', e => {
            const item = e.target.closest('.hg-item');
            if (item) open(item.dataset.id);
        });
        document.addEventListener('click', e => {
            const trigger = e.target.closest('[data-open-vehicle]');
            if (trigger) open(trigger.dataset.openVehicle, trigger.dataset.openStory);
        });
        apply();

        const dialog = createDialog('vehicle-dialog');
        dialog.setAttribute('aria-labelledby', 'vehicle-dialog-title');
        dialog.addEventListener('click', e => {
            const related = e.target.closest('.related-chip'), film = e.target.closest('[data-film]');
            if (related) open(related.dataset.id);
            if (film) open(dialog.dataset.vehicle, film.dataset.film);             // flight <-> development
        });

        let takeDown = null;                       // the 3D story in the pop-up, if one is running
        const stopStory = () => { if (takeDown) takeDown(); takeDown = null; };
        dialog.addEventListener('close', stopStory);

        // Back (the button, or the phone's gesture) closes the pop-up instead of leaving the page: opening it adds
        // one history entry, and closing it any other way takes that entry off again
        if (history.state?.wsaVehicle) history.replaceState(null, '');     // reloaded with the pop-up open
        let leaving = false;
        dialog.addEventListener('click', e => {
            const link = e.target.closest('a[href]');
            if (!link || link.target || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // we stay here
            e.preventDefault();
            leaving = true;
            location.replace(link.href);          // the pop-up's entry becomes the destination
        });
        dialog.addEventListener('close', () => {
            if (!leaving && history.state?.wsaVehicle) history.back();
            leaving = false;
        });
        window.addEventListener('popstate', () => { if (dialog.open && !history.state?.wsaVehicle) dialog.close(); });

        function open(id, story) {
            const v = vehiclesById.get(id);
            if (!v) return;
            stopStory();
            const film = story || v.story;
            dialog.classList.toggle('has-story', !!film);
            dialog.dataset.vehicle = v.id;
            const status = statusOf(v.status);
            const related = (v.related || []).map(r => vehiclesById.get(r)).filter(Boolean);
            const links = [
                ...(v.links || []),
                ...data.MILESTONES.filter(m => m.vehicle === v.id)
                    .map(m => ({ label: `Timeline: ${m.title}`, href: `goals-achievements.html#m-${m.id}` }))
            ];
            dialog.innerHTML = film ? `
                <h2 id="vehicle-dialog-title" class="visually-hidden">${esc(v.name)}</h2>
                <div class="st-bar"><div>
                    ${v.development ? `<button type="button" class="st-page" data-film="${esc(film === v.development ? v.story : v.development)}">${film === v.development ? 'Watch a flight' : 'Development'}</button>` : ''}
                    ${v.page ? `<a class="st-page" href="${esc(v.page)}">Open project page</a>` : ''}
                    <button type="button" class="icon-button dialog-close" aria-label="Close">${ICONS.close}</button>
                </div></div>
                <div class="st" data-story="${esc(film)}"></div>` : `
                <div class="dialog-head">
                    <div>
                        <p class="dialog-kicker">${vehicleMeta(v)}</p>
                        <h2 id="vehicle-dialog-title">${esc(v.name)}</h2>
                        ${v.role ? `<p class="dialog-role">${esc(v.role)}</p>` : ''}
                    </div>
                    <button type="button" class="icon-button dialog-close" aria-label="Close">${ICONS.close}</button>
                </div>
                <div class="dialog-body">
                    ${vehicleVisual(v)}
                    <p class="dialog-status">${badge(v.status)}<span>${esc(status.description)}</span></p>
                    ${v.summary ? `<p class="dialog-summary">${esc(v.summary)}</p>` : ''}
                    <h3>Documented specifications</h3>
                    ${v.specs && v.specs.length
                        ? `<dl class="spec-list">${v.specs.map(specRow).join('')}</dl>`
                        : '<p class="muted">No specifications have been documented yet.</p>'}
                    ${v.note ? `<p class="dialog-note">${esc(v.note)}</p>` : ''}
                    ${related.length ? `
                        <h3>Related vehicles</h3>
                        <div class="related-list">${related.map(r =>
                            `<button type="button" class="related-chip" data-id="${esc(r.id)}">${esc(r.name)}</button>`).join('')}
                        </div>` : ''}
                    ${links.length ? `
                        <h3>Related missions &amp; pages</h3>
                        <ul class="link-list">${links.map(l => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul>` : ''}
                </div>
                ${v.page ? `<div class="dialog-actions"><a class="btn btn-primary" href="${esc(v.page)}">Open project page</a></div>` : ''}`;
            if (!dialog.open) history.pushState({ wsaVehicle: true }, '');
            showDialog(dialog);
            dialog.scrollTop = 0;
            dialog.querySelector('.dialog-close').focus();
            const host = dialog.querySelector('.st');
            if (host) import('./stories.js?v=3').then(m => { if (host.isConnected && dialog.open && !takeDown) takeDown = m.mount(host); });
        }

        window.WSAHangar = { open };

        // Deep link from search, the timeline or other pages: vehicles-programs.html?vehicle=<id>#hangar
        const requested = new URLSearchParams(location.search).get('vehicle');
        if (requested) {
            history.replaceState(null, '', location.pathname + location.hash);
            open(requested);
        }
    }

    /* ---------- Development Timeline ---------- */

    function milestoneItem(m) {
        const status = statusOf(m.status);
        const vehicle = m.vehicle && vehiclesById.get(m.vehicle);
        const id = `m-${esc(m.id)}`;
        return `
            <li class="tl-item tone-${status.tone}" id="${id}" data-program="${esc(m.program)}">
                <span class="tl-node" aria-hidden="true"></span>
                <button type="button" class="tl-toggle" aria-expanded="false" aria-controls="${id}-panel">
                    <span class="tl-heading">
                        <span class="tl-program">${esc(m.program)}</span>
                        <span class="tl-title">${esc(m.title)}</span>
                    </span>
                    ${badge(m.status)}
                    ${ICONS.chevron}
                </button>
                <div class="tl-panel" id="${id}-panel">
                    <div class="tl-panel-inner"><div class="tl-panel-content">
                        <p>${esc(m.description)}</p>
                        ${m.lesson ? `<p class="tl-lesson"><strong>Notes and lessons:</strong> ${esc(m.lesson)}</p>` : ''}
                        <dl class="tl-facts">
                            <div><dt>Program</dt><dd>${esc(m.program)}</dd></div>
                            <div><dt>Status</dt><dd>${esc(status.label)}: ${esc(status.description)}</dd></div>
                        </dl>
                        <div class="tl-links">
                            ${m.href ? `<a class="btn btn-secondary btn-small" href="${esc(m.href)}">${esc(m.linkLabel || 'Project page')}</a>` : ''}
                            ${vehicle ? `<a class="btn btn-secondary btn-small" href="${esc(hangarHref(vehicle.id))}">View ${esc(vehicle.name)} in the Hangar</a>` : ''}
                        </div>
                    </div></div>
                </div>
            </li>`;
    }

    function initTimeline() {
        const root = claim('timeline-root');
        if (!root) return;

        const programs = [...new Set(data.MILESTONES.map(m => m.program))];
        const toneOrder = ['operational', 'development', 'experimental', 'planned', 'failed', 'undocumented'];
        const toneLabels = new Map(toneOrder.map(tone => [tone, new Set()]));
        data.MILESTONES.forEach(m => {
            const s = statusOf(m.status);
            if (!toneLabels.has(s.tone)) toneLabels.set(s.tone, new Set());
            toneLabels.get(s.tone).add(s.label);
        });
        toneLabels.forEach((labels, tone) => { if (!labels.size) toneLabels.delete(tone); });

        let stageNumber = 0;
        root.innerHTML = `
            <div class="timeline-controls">
                <div class="chip-group" role="group" aria-label="Filter by program">
                    ${chip('all', 'All programs', data.MILESTONES.length, true)}
                    ${programs.map(p => chip(p, p, data.MILESTONES.filter(m => m.program === p).length)).join('')}
                </div>
                <button type="button" class="link-button tl-expand-all" aria-pressed="false">Expand all</button>
            </div>
            <ul class="tone-legend" aria-label="Status colours">
                ${[...toneLabels].map(([tone, labels]) =>
                    `<li><span class="tone-dot tone-${tone}" aria-hidden="true"></span>${esc([...labels].join(' / '))}</li>`).join('')}
            </ul>
            <ol class="dev-timeline">
                ${data.STAGES.map(stage => {
                    const items = data.MILESTONES.filter(m => m.stage === stage.id);
                    if (!items.length) return '';
                    stageNumber++;
                    return `
                        <li class="tl-stage">
                            <div class="tl-stage-head">
                                <span class="tl-stage-index">Stage ${stageNumber}</span>
                                <h3>${esc(stage.title)}</h3>
                            </div>
                            <ol class="tl-items">${items.map(milestoneItem).join('')}</ol>
                        </li>`;
                }).join('')}
            </ol>`;

        const items = [...root.querySelectorAll('.tl-item')];
        const expandAll = root.querySelector('.tl-expand-all');

        function setOpen(item, open) {
            item.classList.toggle('open', open);
            item.querySelector('.tl-toggle').setAttribute('aria-expanded', String(open));
        }

        root.querySelector('.dev-timeline').addEventListener('click', e => {
            const toggle = e.target.closest('.tl-toggle');
            if (toggle) {
                const item = toggle.closest('.tl-item');
                setOpen(item, !item.classList.contains('open'));
            }
        });

        expandAll.addEventListener('click', () => {
            const expand = expandAll.getAttribute('aria-pressed') !== 'true';
            items.filter(item => !item.hidden).forEach(item => setOpen(item, expand));
            expandAll.setAttribute('aria-pressed', String(expand));
            expandAll.textContent = expand ? 'Collapse all' : 'Expand all';
        });

        bindChips(root.querySelector('.chip-group'), program => {
            items.forEach(item => { item.hidden = program !== 'all' && item.dataset.program !== program; });
            root.querySelectorAll('.tl-stage').forEach(stage => {
                stage.hidden = !stage.querySelector('.tl-item:not([hidden])');
            });
        });

        // Deep link: goals-achievements.html#m-<milestone id>
        function openFromHash() {
            const item = location.hash.startsWith('#m-') && document.getElementById(location.hash.slice(1));
            if (item && item.classList.contains('tl-item')) {
                setOpen(item, true);
                item.scrollIntoView({ block: 'center' });
                item.querySelector('.tl-toggle').focus({ preventScroll: true });
            }
        }
        window.addEventListener('hashchange', openFromHash);
        openFromHash();
    }

    /* ---------- Mission records (missions-archive.html), from WSA.MISSIONS ---------- */

    const BASIS = { site: 'Earlier WSA records', operator: 'Operator\'s history', save: 'KSP save records' };
    const slug = text => normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const missionPrograms = () => {
        const programs = [...new Set((data.MISSIONS || []).map(m => m.program || 'Not recorded'))];
        return programs.sort((a, b) => (a === 'Not recorded') - (b === 'Not recorded'));
    };
    const programTitle = p => (p === 'Not recorded' ? 'Other missions' : p);

    function missionItem(m) {
        const status = statusOf(m.status);
        const vehicles = (m.vehicles || []).map(id => vehiclesById.get(id)).filter(Boolean);
        const craft = [...vehicles.map(v => v.name), ...(m.craft || [])];
        const facts = [
            ['Objective', m.objective], ['Destination', m.destination], ['Launch vehicle', m.launchVehicle],
            ['Spacecraft', craft.join(', ')], ['Crew', m.crew != null ? String(m.crew) : null], ['Outcome', m.outcome],
            ['Status', `${status.label}: ${status.description}`]
        ].filter(([, v]) => v);
        const sources = data.MISSION_SOURCES || {};
        const events = (m.events || []).map(e => {
            const src = e.basis === 'site' && sources[e.source] ? ` · ${esc(sources[e.source].label)}` : '';
            return `<li class="${e.kind ? `is-${esc(e.kind)}` : ''}">
                <span class="mission-event-title">${e.kind === 'planned' ? 'Planned: ' : ''}${esc(e.title.replace(/^Planned: /, ''))}</span>
                <span class="mission-event-text">${esc(e.text)}</span>
                <span class="mission-basis basis-${esc(e.basis)}">${esc(BASIS[e.basis] || e.basis)}${src}</span>
            </li>`;
        }).join('');
        const related = (m.relatedMissions || []).map(id => (data.MISSIONS || []).find(x => x.id === id)).filter(Boolean);
        const id = esc(m.id);
        return `
            <li class="tl-item mission-item tone-${status.tone}" id="${id}" data-program="${esc(m.program || 'Not recorded')}">
                <button type="button" class="tl-toggle" aria-expanded="false" aria-controls="${id}-panel">
                    <span class="tl-heading">
                        <span class="tl-program">${esc(m.destination || programTitle(m.program || 'Not recorded'))}</span>
                        <span class="tl-title">${esc(m.name)}</span>
                        ${m.outcome ? `<span class="mission-outcome">${esc(m.outcome)}</span>` : ''}
                    </span>
                    ${badge(m.status)}
                    ${ICONS.chevron}
                </button>
                <div class="tl-panel" id="${id}-panel">
                    <div class="tl-panel-inner"><div class="tl-panel-content">
                        <p>${esc(m.summary)}</p>
                        <dl class="tl-facts mission-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
                        ${events ? `<h4 class="mission-subhead">What happened</h4><ol class="mission-events">${events}</ol>` : ''}
                        ${(m.notes || []).length ? `<h4 class="mission-subhead">Notes</h4><ul class="mission-notes">${m.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
                        ${(m.conflicts || []).length ? `<h4 class="mission-subhead">Open questions in the record</h4><ul class="mission-notes mission-conflicts">${m.conflicts.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
                        ${related.length ? `<p class="mission-related">Related: ${related.map(r => `<a href="#${esc(r.id)}">${esc(r.name)}</a>`).join(', ')}</p>` : ''}
                        <div class="tl-links">
                            ${m.locations && m.locations.length ? `<a class="btn btn-secondary btn-small" href="mission-map.html?mission=${encodeURIComponent(m.id)}">Replay on the Mission Map</a>` : ''}
                            ${vehicles.map(v => `<a class="btn btn-secondary btn-small" href="${esc(hangarHref(v.id))}">${esc(v.name)} in the Hangar</a>`).join('')}
                            ${(m.links || []).filter(l => !/vehicle=/.test(l.href)).map(l => `<a class="btn btn-secondary btn-small" href="${esc(l.href)}">${esc(l.label)}</a>`).join('')}
                        </div>
                    </div></div>
                </div>
            </li>`;
    }

    function initMissionArchive() {
        const root = claim('missions-root');
        if (!root || !data.MISSIONS) return;
        const programs = missionPrograms();
        root.innerHTML = `
            <div class="timeline-controls">
                <div class="chip-group" role="group" aria-label="Filter by program">
                    ${chip('all', 'All missions', data.MISSIONS.length, true)}
                    ${programs.map(p => chip(p, programTitle(p), data.MISSIONS.filter(m => (m.program || 'Not recorded') === p).length)).join('')}
                </div>
                <button type="button" class="link-button tl-expand-all" aria-pressed="false">Expand all</button>
            </div>
            ${programs.map(p => `
                <section class="mission-group" id="program-${esc(slug(programTitle(p)))}" data-program="${esc(p)}" aria-labelledby="program-${esc(slug(programTitle(p)))}-title">
                    <h3 id="program-${esc(slug(programTitle(p)))}-title">${esc(programTitle(p))}</h3>
                    <ol class="mission-list">${data.MISSIONS.filter(m => (m.program || 'Not recorded') === p).map(missionItem).join('')}</ol>
                </section>`).join('')}`;

        const items = [...root.querySelectorAll('.mission-item')];
        const expandAll = root.querySelector('.tl-expand-all');
        const setOpen = (item, open) => {
            item.classList.toggle('open', open);
            item.querySelector('.tl-toggle').setAttribute('aria-expanded', String(open));
        };
        root.addEventListener('click', e => {
            const toggle = e.target.closest('.mission-item .tl-toggle');
            if (toggle) { const item = toggle.closest('.mission-item'); setOpen(item, !item.classList.contains('open')); }
        });
        expandAll.addEventListener('click', () => {
            const expand = expandAll.getAttribute('aria-pressed') !== 'true';
            items.filter(item => !item.closest('[hidden]')).forEach(item => setOpen(item, expand));
            expandAll.setAttribute('aria-pressed', String(expand));
            expandAll.textContent = expand ? 'Collapse all' : 'Expand all';
        });
        const chips = root.querySelector('.chip-group');
        const showProgram = program => {
            root.querySelectorAll('.mission-group').forEach(g => { g.hidden = program !== 'all' && g.dataset.program !== program; });
        };
        bindChips(chips, showProgram);

        // Deep links: #<mission id> opens that mission; #<program> (e.g. #fammok) shows the program's group
        function openFromHash() {
            const key = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
            const target = key && (document.getElementById(key) || document.getElementById(`program-${key}`));
            if (!target || !root.contains(target)) return;
            if (target.closest('.mission-group[hidden]')) { setChip(chips, 'all'); showProgram('all'); }      // filtered out
            if (target.classList.contains('mission-item')) {
                setOpen(target, true);
                target.scrollIntoView({ block: 'start' });
                target.querySelector('.tl-toggle').focus({ preventScroll: true });
            } else if (target.classList.contains('mission-group')) {
                target.scrollIntoView({ block: 'start' });
            }
        }
        window.addEventListener('hashchange', openFromHash);
        openFromHash();
    }

    /* ---------- News ---------- */

    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const newsDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
    const newsHref = n => `news.html#${encodeURIComponent(n.id)}`;
    // Newest first; stories on the same day keep their order in wsa-data.js
    function newsByDate() {
        return (data.NEWS || []).map((n, i) => [n, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || a[1] - b[1]).map(([n]) => n);
    }
    const newsMeta = n => `<p class="news-meta"><time datetime="${esc(n.date)}">${esc(newsDate(n.date))}</time>${n.topic ? ` · ${esc(n.topic)}` : ''}</p>`;

    // Home page: the newest one or two stories, with a link to the rest on news.html
    function initLatestNews() {
        const root = claim('latest-news-root');
        if (!root) return;
        const items = newsByDate().slice(0, 2);
        if (!items.length) { root.closest('section').hidden = true; return; }
        root.classList.toggle('single', items.length === 1);
        root.innerHTML = items.map(n => {
            const more = (n.links || [])[0];
            return `
            <article class="overview-card news-card${n.featured ? ' is-featured' : ''}">
                ${n.image ? `<a class="news-card-image" href="${newsHref(n)}" tabindex="-1" aria-hidden="true"><img src="${esc(n.image.thumb || n.image.src)}" alt="" width="640" height="400" loading="lazy"></a>` : ''}
                <div class="news-card-body">
                    ${newsMeta(n)}
                    <h3><a href="${newsHref(n)}">${esc(n.title)}</a></h3>
                    <p class="news-summary">${esc(n.summary)}</p>
                    ${more ? `<a class="card-link" href="${esc(more.href)}">${esc(more.label)} →</a>` : ''}
                </div>
            </article>`;
        }).join('');
    }

    const newsFigure = (n, loading) => `<figure class="news-article-image"><a href="${esc(((n.links || [])[0] || { href: n.image.src }).href)}"><img src="${esc(n.image.src)}" alt="${esc(n.image.alt || '')}" width="1600" height="1000" loading="${loading}"></a></figure>`;

    // A story's film: played on request (never on its own), poster first, nothing downloaded until it is pressed
    const newsVideo = n => n.video ? `<figure class="news-article-video"><video controls playsinline preload="none" poster="${esc(n.video.poster)}" aria-label="${esc(n.video.label)}" width="1280" height="720"><source src="${esc(n.video.src)}" type="video/mp4"></video><figcaption>${esc(n.video.caption)}</figcaption></figure>` : '';

    // news.html: every story, newest first (a featured one, a release, opens with its picture)
    function initNews() {
        const root = claim('news-root');
        if (!root) return;
        const items = newsByDate();
        root.innerHTML = items.length ? items.map(n => `
            <article class="module-card news-article${n.featured ? ' is-featured' : ''}" id="${esc(n.id)}" aria-labelledby="${esc(n.id)}-title">
                ${n.featured && n.image ? newsFigure(n, 'eager') : ''}
                ${newsMeta(n)}
                <h2 id="${esc(n.id)}-title">${esc(n.title)}</h2>
                <p class="news-lede">${esc(n.summary)}</p>
                ${!n.featured && n.image ? newsFigure(n, 'lazy') : ''}
                ${(n.body || []).length ? `<div class="news-article-body">${n.body.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
                ${newsVideo(n)}
                ${(n.links || []).length ? `<p class="news-links">${n.links.map(l => `<a class="card-link" href="${esc(l.href)}">${esc(l.label)} →</a>`).join('')}</p>` : ''}
            </article>`).join('') : '<p class="muted">No news yet.</p>';
        const key = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
        const target = key && document.getElementById(key);
        if (target && root.contains(target)) target.scrollIntoView({ block: 'start' });
    }

    function initStatusLegend() {
        const root = claim('status-legend-root');
        if (!root) return;
        root.innerHTML = Object.values(data.STATUSES).map(s => `
            <div class="status-card">
                <span class="status ${s.tone}">${esc(s.label)}</span>
                <p>${esc(s.description)}</p>
            </div>`).join('');
    }

    /* ---------- Flight Gallery ---------- */

    function initGallery() {
        const root = claim('gallery-root');
        if (!root) return;

        const albums = data.GALLERY;
        const categories = data.GALLERY_CATEGORIES;
        const countIn = key => albums.filter(album => (album.categories || []).includes(key)).length;
        const usedCategories = Object.entries(categories).filter(([key]) => countIn(key) > 0);
        const photoCount = n => `${n} ${n === 1 ? 'photo' : 'photos'}`;
        const thumbOf = image => image.thumb || image.src;

        function albumCover(album) {
            if (album.fit === 'contain') {
                return `<span class="album-cover is-row">${album.images.slice(0, 3).map(image =>
                    `<img src="${esc(thumbOf(image))}" alt="" loading="lazy">`).join('')}</span>`;
            }
            return `<span class="album-cover"><img src="${esc(thumbOf(album.images[0]))}" alt="" loading="lazy"></span>`;
        }

        root.innerHTML = `
            ${usedCategories.length > 1 ? `
            <div class="chip-group" role="group" aria-label="Filter by category">
                ${chip('all', 'All', albums.length, true)}
                ${usedCategories.map(([key, label]) => chip(key, label, countIn(key))).join('')}
            </div>` : ''}
            <div class="album-grid">
                ${albums.map((album, i) => `
                    <article class="album-card" data-index="${i}">
                        <div class="album-visual">
                            ${albumCover(album)}
                            <span class="album-count" aria-hidden="true">${ICONS.images}${album.images.length}</span>
                            ${album.patch ? `<img class="album-patch" src="${esc(album.patch)}" alt="" loading="lazy">` : ''}
                        </div>
                        <div class="album-info">
                            <h3 class="album-title"><button type="button" class="album-open">${esc(album.title)}</button></h3>
                            ${album.summary ? `<p class="album-summary">${esc(album.summary)}</p>` : ''}
                            <p class="album-meta">${photoCount(album.images.length)}</p>
                        </div>
                    </article>`).join('')}
            </div>
            <div class="empty-state gallery-empty" hidden>
                <span class="empty-icon">${ICONS.camera}</span>
                <p class="empty-title"></p>
                <p class="empty-text"></p>
            </div>`;

        const cards = [...root.querySelectorAll('.album-card')];
        const empty = root.querySelector('.gallery-empty');

        // A wrong path shows the path on the card instead of a broken image
        cards.forEach(card => {
            card.querySelectorAll('.album-cover img').forEach(img => {
                img.addEventListener('error', () => {
                    if (card.classList.contains('is-missing')) return;
                    card.classList.add('is-missing');
                    card.querySelector('.album-cover').insertAdjacentHTML('afterend',
                        `<span class="gallery-missing">Image not found<code>${esc(img.getAttribute('src'))}</code></span>`);
                }, { once: true });
            });
        });

        function filter(category) {
            let shown = 0;
            cards.forEach((card, i) => {
                const match = category === 'all' || (albums[i].categories || []).includes(category);
                card.hidden = !match;
                if (match) shown++;
            });
            empty.hidden = shown > 0;
            if (!shown) {
                const label = category === 'all' ? '' : categories[category].toLowerCase();
                empty.querySelector('.empty-title').textContent = albums.length
                    ? `No ${label} albums yet`
                    : 'No flight images yet';
                empty.querySelector('.empty-text').textContent = albums.length
                    ? 'Try another category, or check back as more flights are documented.'
                    : 'Screenshots from WSA flights will appear here as they are documented.';
            }
        }

        const chips = root.querySelector('.chip-group');
        if (chips) bindChips(chips, filter);
        filter('all');

        /* Mission detail view: one album, with arrows and a thumbnail strip to step through its photos */
        const dialog = createDialog('lightbox album-dialog');
        dialog.setAttribute('aria-labelledby', 'album-dialog-title');
        dialog.innerHTML = `
            <div class="album-head">
                <img class="album-head-patch" alt="" hidden>
                <div class="album-head-text">
                    <h2 class="album-head-title" id="album-dialog-title"></h2>
                    <p class="album-head-summary"></p>
                </div>
                <button type="button" class="icon-button dialog-close" aria-label="Close">${ICONS.close}</button>
            </div>
            <div class="lightbox-stage">
                <img class="lightbox-image" alt="" draggable="false">
                <button type="button" class="icon-button lightbox-nav lightbox-prev" aria-label="Previous photo">${ICONS.prev}</button>
                <button type="button" class="icon-button lightbox-nav lightbox-next" aria-label="Next photo">${ICONS.next}</button>
            </div>
            <div class="lightbox-info">
                <div>
                    <p class="lightbox-caption" aria-live="polite"></p>
                    <p class="lightbox-meta"></p>
                </div>
                <a class="btn btn-secondary btn-small lightbox-link" hidden></a>
            </div>
            <div class="album-strip" role="group" aria-label="Photos in this album"></div>`;

        const image = dialog.querySelector('.lightbox-image');
        const headPatch = dialog.querySelector('.album-head-patch');
        const headSummary = dialog.querySelector('.album-head-summary');
        const caption = dialog.querySelector('.lightbox-caption');
        const meta = dialog.querySelector('.lightbox-meta');
        const link = dialog.querySelector('.lightbox-link');
        const strip = dialog.querySelector('.album-strip');
        const navButtons = dialog.querySelectorAll('.lightbox-nav');
        let album = null;
        let position = 0;

        image.addEventListener('load', () => image.classList.remove('is-changing'));
        image.addEventListener('error', () => image.classList.remove('is-changing'));

        function show(newPosition) {
            const photos = album.images;
            position = (newPosition + photos.length) % photos.length;
            const photo = photos[position];
            if (image.getAttribute('src') !== photo.src) {
                image.classList.add('is-changing');
                image.src = photo.src;
            }
            image.alt = photo.alt;
            image.classList.toggle('is-contain', album.fit === 'contain');
            caption.textContent = photo.caption || photo.alt;
            meta.textContent = `${position + 1} of ${photos.length}`;
            const related = photo.related || album.related;
            link.hidden = !related;
            if (related) {
                link.href = related.href;
                link.textContent = related.label;
            }
            strip.querySelectorAll('.album-thumb').forEach((thumb, i) => {
                if (i === position) {
                    thumb.setAttribute('aria-current', 'true');
                    // Keep the current thumbnail centred in the strip (scrolls only the strip, never the page)
                    strip.scrollTo({ left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2, behavior: 'smooth' });
                } else {
                    thumb.removeAttribute('aria-current');
                }
            });
            // Load the neighbours so the arrows feel instant
            [position + 1, position - 1].forEach(i => { new Image().src = photos[(i + photos.length) % photos.length].src; });
        }

        function open(index, photoIndex = 0) {
            album = albums[index];
            if (!album) return;
            const several = album.images.length > 1;
            dialog.querySelector('.album-head-title').textContent = album.title;
            headSummary.textContent = album.summary ? `${album.summary} · ${photoCount(album.images.length)}` : photoCount(album.images.length);
            headPatch.hidden = !album.patch;
            if (album.patch) headPatch.src = album.patch;
            navButtons.forEach(b => { b.hidden = !several; });
            strip.hidden = !several;
            strip.classList.toggle('is-contain', album.fit === 'contain');
            strip.innerHTML = several ? album.images.map((photo, i) => `
                <button type="button" class="album-thumb" data-index="${i}" aria-label="Photo ${i + 1}: ${esc(photo.caption || photo.alt)}">
                    <img src="${esc(thumbOf(photo))}" alt="" loading="lazy" draggable="false">
                </button>`).join('') : '';
            image.removeAttribute('src');
            showDialog(dialog);
            show(photoIndex);
        }

        root.querySelector('.album-grid').addEventListener('click', e => {
            const card = e.target.closest('.album-card');
            if (card) open(Number(card.dataset.index));
        });
        strip.addEventListener('click', e => {
            const thumb = e.target.closest('.album-thumb');
            if (thumb) show(Number(thumb.dataset.index));
        });
        dialog.querySelector('.lightbox-prev').addEventListener('click', () => show(position - 1));
        dialog.querySelector('.lightbox-next').addEventListener('click', () => show(position + 1));
        dialog.addEventListener('keydown', e => {
            if (!album || album.images.length < 2) return;
            if (e.key === 'ArrowLeft') show(position - 1);
            if (e.key === 'ArrowRight') show(position + 1);
        });

        // Swipe left/right on touch screens
        let startX = null;
        const stage = dialog.querySelector('.lightbox-stage');
        stage.addEventListener('pointerdown', e => { startX = e.clientX; });
        stage.addEventListener('pointercancel', () => { startX = null; });
        stage.addEventListener('pointerup', e => {
            if (startX === null || !album || album.images.length < 2) return;
            const dx = e.clientX - startX;
            startX = null;
            if (Math.abs(dx) > 50) show(position + (dx < 0 ? 1 : -1));
        });

        // Deep link from other pages: gallery.html?album=<id>
        const requested = new URLSearchParams(location.search).get('album');
        if (requested) {
            history.replaceState(null, '', location.pathname + location.hash);
            const index = albums.findIndex(a => a.id === requested);
            if (index >= 0) open(index);
        }
    }

    window.WSAFeatures = { mount() { initHangar(); initTimeline(); initMissionArchive(); initLatestNews(); initNews(); initStatusLegend(); initGallery(); } };
    initHangar();
    initSearch();
    initTimeline();
    initMissionArchive();
    initLatestNews();
    initNews();
    initStatusLegend();
    initGallery();
})();
