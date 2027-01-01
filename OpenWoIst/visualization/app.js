(() => {
    'use strict';

    const controls = window.SymconMapControls;
    const bootstrap = window.SymconVisualization;
    const {options, translations} = bootstrap;
    const text = key => translations[key] || key;
    const byId = id => document.getElementById(id);
    const root = byId('openwoist');
    const sourceFilter = byId('source-filter');
    const list = byId('object-list');
    const panel = byId('objects');
    const divider = byId('column-divider');
    const fitButton = byId('fit');
    const positionStatus = byId(options.statePath ? 'position-buttons' : 'position-status');
    const orderMode = byId('order-mode');
    const resetOrder = byId('reset-order');
    const lang = document.documentElement.lang || 'en';
    const relativeTime = new Intl.RelativeTimeFormat(lang, {numeric: 'auto'});
    const absoluteTime = new Intl.DateTimeFormat(lang, {dateStyle: 'medium', timeStyle: 'short'});
    const viewStore = window.SymconOpenFreeMap.createViewState(options.viewStateKey, window);
    const saved = viewStore.read();
    let snapshot = bootstrap.state;
    let filter = saved?.filter || '';
    let positionFilter = '';
    let orderRequest = null;
    let savedNotice = null;
    let orderRevision = 0;
    let selected = saved?.selected || null;
    let hasView = Boolean(saved);
    let shown = [];
    let vectorController = null;

    const map = L.map('map', {trackResize: false, zoomControl: false, minZoom: 1, maxZoom: 19})
        .setView(saved?.center || [32, 10], saved?.zoom || 2);
    L.control.zoom({position: 'topright'}).addTo(map);
    map.attributionControl.setPrefix(false);
    const overlay = window.SymconMapMarkers.createOverlay(map, {
        language: lang, groupLabel: text('%d overlapping positions'), onSelect: id => selectObject(id, false)
    });
    const addressCredits = {
        nominatim: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
        geoapify: '<a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
    };
    let activeAddressCredit = '';
    let markerSize = 22;

    root.style.setProperty('--symc-tile-header-inset', (options.tileHeaderInset || 0) + 'px');
    root.style.setProperty('--symc-tile-action-inset', (options.tileActionInset || 0) + 'px');
    byId('map').setAttribute('aria-label', text('Location map'));
    byId('filter-label').textContent = text('Source');
    byId('objects-label').textContent = text('Objects');
    positionStatus.title = text('Online shows current positions. Offline includes old or missing positions.');
    positionStatus.dataset.filter = '';
    controls.bindFilter(positionStatus, {
        label: text('Position status'), buttons: Boolean(options.statePath),
        choices: [['', text(options.statePath ? 'All' : 'All statuses')], ['online', text('Online')], ['offline', text('Offline')]],
        change(value) { positionFilter = value; positionStatus.dataset.filter = value; render(); }
    });
    const ordering = controls.createOrder({
        list, panel, toggle: orderMode, reset: resetOrder, render,
        labels: {
            sort: text('Sort objects'), reset: text('Alphabetical order'),
            handle: text('Drag to reorder'), up: text('Move up'), down: text('Move down')
        },
        busy: () => orderRequest !== null,
        move: (object, before) => sendOrder({object, before}),
        restore: () => sendOrder({reset: true})
    });
    const fitLabel = text('Show all positions');
    fitButton.setAttribute('aria-label', fitLabel);
    byId('fit-label').textContent = fitLabel;
    byId('fit-label-compact').textContent = text('Show all');

    function saveView() {
        if (!hasView) return;
        const center = map.wrapLatLng(map.getCenter());
        viewStore.write({center: [center.lat, center.lng], zoom: map.getZoom(), selected, popup: false, filter, scroll: panel.scrollTop});
    }

    function fit() {
        const points = shown.filter(row => row.object.location).map(row => coordinates(row.object.location));
        const bounds = points.length ? L.latLngBounds(points) : overlay.zones.getBounds();
        if (!bounds.isValid()) return;
        hasView = true;
        const margin = points.length ? Math.max(30, Math.ceil(markerSize / 2) + 4) : 30;
        const viewport = map.getSize();
        const padding = [Math.min(margin, Math.floor(viewport.x * .4)), Math.min(margin, Math.floor(viewport.y * .4))];
        map.fitBounds(bounds, {padding, maxZoom: 15, animate: false});
        saveView();
    }

    function coordinates(location) {
        return [location.latitude, location.longitude];
    }

    function selectObject(id, focusMap) {
        selected = id;
        const row = shown.find(item => item.object.id === id);
        if (focusMap && row?.object.location) {
            hasView = true;
            map.setView(coordinates(row.object.location), Math.max(14, map.getZoom()), {animate: false});
        }
        render();
        saveView();
    }

    function status(id, message, role = 'warning') {
        const element = byId(id);
        element.dataset.status = role;
        if (element.textContent !== message) element.textContent = message;
        element.hidden = !message;
    }

    function element(tag, className, value = '') {
        const node = document.createElement(tag);
        node.className = className;
        node.textContent = value;
        return node;
    }

    function ageText(timestamp, now) {
        const seconds = Math.max(0, now - timestamp);
        if (seconds < 60) return relativeTime.format(-seconds, 'second');
        if (seconds < 3600) return relativeTime.format(-Math.floor(seconds / 60), 'minute');
        if (seconds < 86400) return relativeTime.format(-Math.floor(seconds / 3600), 'hour');
        return relativeTime.format(-Math.floor(seconds / 86400), 'day');
    }

    function detail(row, now) {
        const {source, object, stale} = row;
        const item = element('span', 'object-detail');
        if (!object.location) {
            item.textContent = text('No position');
            return item;
        }
        const {timestamp, accuracy} = object.location;
        const receipt = source.timeBasis === 'receipt';
        const time = element('time', '', (receipt ? text('Received') + ' ' : '') + ageText(timestamp, now));
        time.dateTime = new Date(timestamp * 1000).toISOString();
        time.title = (receipt ? text('Received at') + ' ' : '') + absoluteTime.format(timestamp * 1000);
        if (stale) item.append(text('Last known position') + ' · ');
        item.append(time);
        if (accuracy > 0) item.append(' · ±' + Math.ceil(accuracy) + ' m');
        if (source.kind === 'icloud') item.append(' · ' + source.name);
        return item;
    }

    function addressText(object) {
        return object.address && (object.addressApproximate ? text('Approximate address') + ' · ' + object.address : object.address);
    }

    function zoneText(object) {
        if (object.zonePending) return text('Zone change pending');
        if (object.zone === null) return text('Zone undetermined');
        if (object.zone === '') return text('Outside all zones');
        return object.zone;
    }

    function syncFilter(sources) {
        if (!sources.some(source => source.id === filter)) filter = '';
        controls.syncChoices(sourceFilter, [['', text('All sources')], ...sources.map(source => [source.id, source.name])], filter);
        byId('filter-control').hidden = sources.length < 2;
    }

    function finishOrderRequest() {
        window.clearTimeout(orderRequest);
        orderRequest = null;
    }

    function orderSaved() {
        if (!getComputedStyle(root).getPropertyValue('--visu-toolkit-ok')) return;
        status('order-error', text('Order saved.'), 'ok');
        window.clearTimeout(savedNotice);
        savedNotice = window.setTimeout(() => status('order-error', ''), 2400);
    }

    function orderFailed() {
        window.clearTimeout(savedNotice);
        finishOrderRequest();
        status('order-error', text('Order could not be saved. Please try again.'), 'error');
    }

    async function sendOrder(operation) {
        if (orderRequest !== null) return;
        window.clearTimeout(savedNotice);
        status('order-error', '');
        const body = JSON.stringify(operation);
        orderRequest = window.setTimeout(orderFailed, 10000);
        if (!options.statePath) {
            try {
                await window.requestAction('ChangeObjectOrder', body);
            } catch (_) {
                orderFailed();
            }
            return;
        }
        orderRevision++;
        const abort = new AbortController();
        const timeout = window.setTimeout(() => abort.abort(), 8000);
        try {
            const response = await fetch(options.orderPath, {
                method: 'POST', headers: {'Content-Type': 'application/json', 'X-OpenWoIst-Token': ipsViewToken},
                body, cache: 'no-store', credentials: 'omit', redirect: 'error', signal: abort.signal
            });
            if (!response.ok) throw new Error('Order unavailable.');
            const objectOrder = await response.json();
            if (!ipsViewToken || !Array.isArray(objectOrder)) throw new Error('Order unavailable.');
            applyState({...snapshot, objectOrder, orderSaved: true}, true);
        } catch (_) {
            orderFailed();
        } finally {
            window.clearTimeout(timeout);
            orderRevision++;
        }
    }

    function render() {
        if (ordering.dragging) return;
        const now = Math.floor(Date.now() / 1000);
        const sources = snapshot.sources;
        const scroll = panel.scrollTop;
        const focused = list.contains(document.activeElement) ? document.activeElement.dataset : null;
        syncFilter(sources);
        const visible = sources.filter(source => controls.matchesFilters([filter, source.id]));
        const ranks = new Map((snapshot.objectOrder ?? []).map((id, rank) => [id, rank]));
        const orderAvailable = Boolean(ipsViewToken || typeof window.requestAction === 'function');
        const rowsForSource = visible.flatMap(source => source.objects.map(object => ({
            source, object, stale: !object.location || !source.available || !object.current || now - object.location.timestamp >= snapshot.staleAfter
        })));
        shown = rowsForSource.filter(row => controls.matchesFilters([positionFilter, row.stale ? 'offline' : 'online']))
            .sort((a, b) => (ranks.get(a.object.id) ?? ranks.size) - (ranks.get(b.object.id) ?? ranks.size)
                || a.object.name.localeCompare(b.object.name, lang, {numeric: true}) || a.object.id.localeCompare(b.object.id));
        positionStatus.hidden = rowsForSource.length === 0;
        orderMode.hidden = !orderAvailable || (!ordering.active && shown.length < 2);
        resetOrder.hidden = !ordering.active || ranks.size === 0;
        const credit = shown.some(({object}) => object.address) ? addressCredits[snapshot.addressProvider] : '';
        if (credit !== activeAddressCredit) {
            if (activeAddressCredit) map.attributionControl.removeAttribution(activeAddressCredit);
            if (credit) map.attributionControl.addAttribution(credit);
            activeAddressCredit = credit;
        }
        if (!sources.some(source => source.objects.some(object => object.id === selected))) selected = null;
        const unavailable = visible.filter(source => !source.available).map(source => source.name);
        status('source-status', unavailable.length ? text('Source unavailable') + ' – ' + unavailable.join(', ') : '');
        status('empty', sources.length === 0 && !snapshot.presentation && options.statePath ? ''
            : sources.length === 0 ? text('No location sources configured.') : shown.length === 0 ? text('No objects in this view.') : '');
        updatePins();
        fitButton.disabled = !shown.some(row => row.object.location) && !overlay.zones.getBounds().isValid();

        const orderKeys = ordering.active && orderAvailable && shown.length > 1 ? shown.map(row => row.object.id) : null;
        const rows = document.createDocumentFragment();
        let restoreFocus = null;
        for (const [index, row] of shown.entries()) {
            const {source, object, stale} = row;
            const item = document.createElement('li');
            const button = element('button', 'object');
            button.type = 'button';
            button.dataset.id = object.id;
            button.dataset.kind = source.kind;
            button.dataset.stale = String(stale);
            window.SymconMapMarkers.applyMarkerColor(button, object.markerColor);
            button.setAttribute('aria-pressed', String(object.id === selected));
            button.addEventListener('click', () => selectObject(object.id, true));
            const symbol = element('span', 'symbol');
            symbol.setAttribute('aria-hidden', 'true');
            const content = element('span', 'object-content');
            content.append(element('span', 'object-name', object.name), detail(row, now));
            const address = addressText(object);
            const zone = zoneText(object);
            if (zone) content.append(element('span', 'object-detail location-zone-detail', zone));
            if (address) content.append(element('span', 'object-detail location-address', address));
            button.append(symbol, content);
            item.append(button);
            if (orderKeys) ordering.append(item, orderKeys, index);
            rows.append(item);
            if (object.id === focused?.id) {
                restoreFocus = [...item.querySelectorAll('[data-order-control]')]
                    .find(control => control.dataset.orderControl === focused.orderControl && !control.disabled) ?? button;
            }
        }
        list.replaceChildren(rows);
        restoreFocus?.focus({preventScroll: true});
        panel.scrollTop = scroll;
        if (!hasView) fit();
    }

    // Recompute icon contrast after the live stylesheet changes without replacing list rows.
    function updatePins() {
        const pins = shown.filter(row => row.object.location).map(({source, object, stale}) => ({
            id: object.id, name: object.name, location: coordinates(object.location), stale, kind: source.kind,
            initials: object.markerInitials, symbol: object.markerSymbol, color: object.markerColor,
            title: [object.name, zoneText(object), addressText(object)].filter(Boolean).join('\n')
        }));
        overlay.update(pins, snapshot.zones, {diameter: markerSize, selected, border: root.dataset.staleMarkerBorder});
    }
    window.addEventListener('visu-toolkit-colors', updatePins);

    // Blend only CSS colors on a synthetic pixel. Tile selections are translucent over the list.
    function selectionContrast() {
        root.style.removeProperty('--selected-text');
        root.style.removeProperty('--selected-detail');
        root.style.removeProperty('--selected-order');
        if (!snapshot.presentation?.autoSelectionContrast || !snapshot.presentation.designAccent) return;

        try {
            correctSelectionText();
        } catch (_) {
            // Some embedded browsers block pixel reads. Keep the configured text colors.
        }
    }

    function correctSelectionText() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const pixel = canvas.getContext('2d', {willReadFrequently: true});
        if (!pixel) return;
        const styles = getComputedStyle(root);
        const paint = color => {
            pixel.fillStyle = color;
            pixel.fillRect(0, 0, 1, 1);
        };
        const luminance = () => {
            const channels = Array.from(pixel.getImageData(0, 0, 1, 1).data.slice(0, 3), byte => {
                const c = byte / 255;
                return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
            });
            return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
        };
        paint(getComputedStyle(document.body).backgroundColor);
        paint(getComputedStyle(panel).backgroundColor);
        paint(styles.getPropertyValue('--selected'));
        const background = luminance();
        const replacement = (background + .05) / .05 >= 1.05 / (background + .05) ? '#000' : '#fff';
        const surface = pixel.getImageData(0, 0, 1, 1);
        for (const [source, target] of [['--selected-text', '--selected-text'], ['--muted', '--selected-detail'], ['--ink', '--selected-order']]) {
            pixel.putImageData(surface, 0, 0);
            paint(styles.getPropertyValue(source));
            const foreground = luminance();
            const ratio = (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
            if (ratio < 4.5) root.style.setProperty(target, replacement);
        }
    }

    function applySelection() {
        const accent = snapshot.presentation?.designAccent;
        if (accent) document.documentElement.style.setProperty('--openwoist-design-accent', accent);
        else document.documentElement.style.removeProperty('--openwoist-design-accent');
        selectionContrast();
    }

    // Design changes also reach an open tile without a new location snapshot.
    window.addEventListener('visu-toolkit-design', event => {
        if (options.statePath || !snapshot.presentation) return;
        const color = event.detail?.accentColor;
        snapshot.presentation.designAccent = /^#[0-9a-f]{6}$/i.test(color) ? color : null;
        applySelection();
    });
    document.addEventListener('DOMContentLoaded', applySelection, {once: true});
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', selectionContrast);

    function applyPresentation(previous) {
        const presentation = snapshot.presentation;
        const style = byId('map-presentation');
        const css = presentation?.css || '';
        const changed = style.textContent !== css;
        if (changed) style.textContent = css;
        if (changed || previous?.designAccent !== presentation?.designAccent
            || previous?.autoSelectionContrast !== presentation?.autoSelectionContrast) applySelection();
        markerSize = presentation?.markerSize ?? 22;
        root.dataset.staleMarkerBorder = presentation?.staleMarkerBorderMode ?? (presentation?.staleMarkerOutline ? 'all' : 'custom');
        if (vectorController && presentation?.basemap) void vectorController.update(presentation.basemap);
    }

    function applyState(data, orderResponse = !options.statePath) {
        if (!Array.isArray(data?.sources) || !Number.isFinite(data.staleAfter)) return false;
        if (orderResponse && Array.isArray(data.objectOrder)) {
            if (orderRequest !== null && data.orderSaved) orderSaved();
            finishOrderRequest();
        }
        const previous = snapshot.presentation;
        snapshot = data;
        applyPresentation(previous);
        render();
        return true;
    }

    let ipsViewToken = '';
    function connectIPSView() {
        const token = /^#token=([a-f0-9]{64})$/.exec(window.location.hash)?.[1];
        if (!token) {
            status('connection-status', text('IPSView map access is unavailable.'), 'error');
            return;
        }
        try {
            window.history.replaceState(null, '', window.location.pathname);
        } catch (_) {
            status('connection-status', text('IPSView map access is unavailable.'), 'error');
            return;
        }
        ipsViewToken = token;
        let etag = '';
        let busy = false;
        let timer = null;
        async function poll() {
            if (busy || timer === null || document.hidden) return;
            busy = true;
            const revision = orderRevision;
            const abort = new AbortController();
            const timeout = window.setTimeout(() => abort.abort(), 8000);
            try {
                const headers = {'X-OpenWoIst-Token': token};
                if (etag) headers['If-None-Match'] = etag;
                const response = await fetch(options.statePath, {
                    headers, signal: abort.signal, cache: 'no-store', credentials: 'omit', redirect: 'error'
                });
                if (response.status === 403 || response.status === 404) {
                    ipsViewToken = '';
                    ordering.setActive(false);
                    finishOrderRequest();
                    applyState(bootstrap.state);
                    vectorController?.destroy();
                    vectorController = null;
                    status('map-status', '');
                    status('connection-status', text('IPSView map access is unavailable.'), 'error');
                    window.clearInterval(timer);
                    document.removeEventListener('visibilitychange', poll);
                    timer = null;
                    return;
                }
                if (response.status !== 304) {
                    if (!response.ok) throw new Error('Map state unavailable.');
                    const data = await response.json();
                    if (revision === orderRevision) {
                        if (!applyState(data)) throw new Error('Map state unavailable.');
                        etag = response.headers.get('ETag') || '';
                    }
                }
                status('connection-status', '');
            } catch (_) {
                status('connection-status', text('IPSView connection interrupted. Retrying.'), 'error');
            } finally {
                window.clearTimeout(timeout);
                busy = false;
            }
        }
        status('connection-status', text('Connecting to the IPSView map.'), 'info');
        timer = window.setInterval(poll, 5000);
        document.addEventListener('visibilitychange', poll);
        void poll();
    }

    sourceFilter.addEventListener('change', () => {
        filter = sourceFilter.value;
        render();
        saveView();
    });
    fitButton.addEventListener('click', fit);
    map.on('moveend', saveView);
    panel.addEventListener('scroll', saveView);
    controls.observeMap(byId('map'), () => controls.resizeMap(map));
    controls.bindDivider(divider, panel, {
        storageKey: 'openwoist:list-width:' + options.viewStateKey, variable: '--object-list-width',
        minimum: 25, maximum: 60, initial: 31, unit: '%', step: 5,
        label: text('Object list width'), title: text('Drag to resize. Double-click to reset.')
    });
    applyPresentation();
    render();
    panel.scrollTop = saved?.scroll || 0;
    window.setInterval(render, 30000);

    window.SymconVectorAssetsReady
        .then(() => {
            vectorController = window.SymconOpenFreeMap.createController(map, window, code => {
                status('map-status', code ? text('Basemap unavailable. Positions are still shown.') : '');
            });
            applyPresentation();
        })
        .catch(() => status('map-status', text('Basemap unavailable. Positions are still shown.')));

    if (options.statePath) {
        connectIPSView();
    } else {
        window.handleMessage = value => {
            try {
                applyState(typeof value === 'string' ? JSON.parse(value) : value);
            } catch (_) {
                // Keep the current map if the host delivers an invalid message.
            }
        };
        if (typeof window.requestAction === 'function') {
            try {
                Promise.resolve(window.requestAction('GetState', '')).catch(() => {});
            } catch (_) {
                // The embedded snapshot remains usable.
            }
        }
    }
})();
