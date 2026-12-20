(() => {
    'use strict';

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
    const markers = new Map();
    const markerGroups = new Map();
    const lang = document.documentElement.lang || 'en';
    const numberFormat = new Intl.NumberFormat(lang);
    const relativeTime = new Intl.RelativeTimeFormat(lang, {numeric: 'auto'});
    const absoluteTime = new Intl.DateTimeFormat(lang, {dateStyle: 'medium', timeStyle: 'short'});
    const viewStore = window.SymconOpenFreeMap.createViewState(options.viewStateKey, window);
    const saved = viewStore.read();
    let snapshot = bootstrap.state;
    let filter = saved?.filter || '';
    let positionFilter = '';
    let editingOrder = false;
    let dragged = null;
    let orderRequest = null;
    let orderRevision = 0;
    let selected = saved?.selected || null;
    let hasView = Boolean(saved);
    let filterChoices = null;
    let shown = [];
    let zoneGeometry = '';
    let vectorController = null;
    let zooming = false;

    const map = L.map('map', {zoomControl: false, minZoom: 1, maxZoom: 19})
        .setView(saved?.center || [32, 10], saved?.zoom || 2);
    L.control.zoom({position: 'topright'}).addTo(map);
    map.attributionControl.setPrefix(false);
    const attribution = map.attributionControl.getContainer();
    const zoneLabelPane = 'openwoist-zone-labels';
    map.createPane(zoneLabelPane);
    const zoneLayer = L.featureGroup().addTo(map);
    const markerLinks = L.layerGroup().addTo(map);
    const markerLayer = L.layerGroup().addTo(map);
    const addressCredits = {
        nominatim: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
        geoapify: '<a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
    };
    let activeAddressCredit = '';
    const markerPaths = {
        car: 'M4 16v3m16-3v3M4 10l2-5h12l2 5M3 16v-4l1-2h16l1 2v4zm4-3h1m8 0h1',
        person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 10v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
        phone: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 15h2',
        paw: 'M12 20c-2 0-3 1-5 0-2-1-2-3 0-5l3-3a3 3 0 0 1 4 0l3 3c2 2 2 4 0 5-2 1-3 0-5 0zM3 11l1 1m3-7 1 2m4-4v3m5-1-1 2m5 4-1 1'
    };
    let markerSize = 0;
    let markerIcon;

    root.style.setProperty('--symc-tile-header-inset', (options.tileHeaderInset || 0) + 'px');
    root.style.setProperty('--symc-tile-action-inset', (options.tileActionInset || 0) + 'px');
    byId('map').setAttribute('aria-label', text('Location map'));
    byId('filter-label').textContent = text('Source');
    byId('objects-label').textContent = text('Objects');
    positionStatus.setAttribute('aria-label', text('Position status'));
    positionStatus.title = text('Online shows current positions. Offline includes old or missing positions.');
    for (const [value, label] of [['', 'All statuses'], ['online', 'Online'], ['offline', 'Offline']]) {
        if (options.statePath) {
            const button = element('button', '', text(value === '' ? 'All' : label));
            button.type = 'button';
            button.value = value;
            button.setAttribute('aria-pressed', String(value === positionFilter));
            button.addEventListener('click', () => {
                if (positionFilter === value) return;
                positionStatus.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
                button.setAttribute('aria-pressed', 'true');
                positionFilter = value;
                render();
            });
            positionStatus.append(button);
        } else {
            positionStatus.add(new Option(text(label), value));
        }
    }
    orderMode.textContent = text('Sort objects');
    resetOrder.textContent = text('Alphabetical order');
    const fitLabel = text('Show all positions');
    fitButton.setAttribute('aria-label', fitLabel);
    byId('fit-label').textContent = fitLabel;
    byId('fit-label-compact').textContent = text('Show all');

    function saveView() {
        if (!hasView) return;
        const center = map.wrapLatLng(map.getCenter());
        viewStore.write({center: [center.lat, center.lng], zoom: map.getZoom(), selected, popup: false, filter, scroll: panel.scrollTop});
    }

    function setupColumnDivider() {
        const workspace = divider.parentElement;
        const storageKey = 'openwoist:list-width:' + options.viewStateKey;
        const minimum = 25;
        const maximum = 60;
        const defaultWidth = 31;
        const percentage = new Intl.NumberFormat(lang, {style: 'percent'});
        let listWidth = defaultWidth;
        let dragStart = null;

        function setWidth(value) {
            listWidth = Math.max(minimum, Math.min(maximum, Math.round(value)));
            workspace.style.setProperty('--object-list-width', listWidth + '%');
            divider.setAttribute('aria-valuenow', String(listWidth));
            divider.setAttribute('aria-valuetext', percentage.format(listWidth / 100));
        }

        function rememberWidth() {
            try {
                window.localStorage.setItem(storageKey, String(listWidth));
            } catch (_) { /* Storage restrictions only affect persistence. */ }
        }

        divider.setAttribute('aria-label', text('Object list width'));
        divider.setAttribute('aria-valuemin', String(minimum));
        divider.setAttribute('aria-valuemax', String(maximum));
        divider.title = text('Drag to resize. Double-click to reset.');
        try {
            const savedWidth = Number(window.localStorage.getItem(storageKey));
            if (savedWidth >= minimum && savedWidth <= maximum) listWidth = savedWidth;
        } catch (_) { /* Use the default width when storage is unavailable. */ }
        setWidth(listWidth);

        divider.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0 || dragStart) return;
            dragStart = {pointerID: event.pointerId, x: event.clientX, listWidth, workspaceWidth: workspace.clientWidth};
            divider.focus({preventScroll: true});
            divider.setPointerCapture(event.pointerId);
            event.preventDefault();
        });
        document.addEventListener('pointermove', event => {
            if (event.pointerId !== dragStart?.pointerID) return;
            setWidth(dragStart.listWidth + 100 * (dragStart.x - event.clientX) / dragStart.workspaceWidth);
        }, true);
        function finishDrag(event) {
            if (event.pointerId !== dragStart?.pointerID) return;
            dragStart = null;
            rememberWidth();
        }
        document.addEventListener('pointerup', finishDrag, true);
        document.addEventListener('pointercancel', finishDrag, true);
        divider.addEventListener('lostpointercapture', finishDrag);
        divider.addEventListener('keydown', event => {
            const keyWidths = {ArrowLeft: listWidth + 5, ArrowRight: listWidth - 5, Home: minimum, End: maximum};
            if (!Object.hasOwn(keyWidths, event.key)) return;
            event.preventDefault();
            setWidth(keyWidths[event.key]);
            rememberWidth();
        });
        divider.addEventListener('dblclick', () => {
            setWidth(defaultWidth);
            rememberWidth();
        });
    }

    function fit() {
        const points = shown.filter(row => row.object.location).map(row => coordinates(row.object.location));
        const bounds = points.length ? L.latLngBounds(points) : zoneLayer.getBounds();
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

    function status(id, message) {
        const element = byId(id);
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

    function syncZones() {
        const zones = snapshot.zones ?? [];
        const geometry = JSON.stringify(zones);
        if (zoneGeometry === geometry) return;
        zoneGeometry = geometry;
        zoneLayer.clearLayers();
        for (const zone of zones) {
            L.circle(coordinates(zone), {radius: zone.radius, fillOpacity: .12, weight: 2, interactive: false, className: 'location-zone'})
                .bindTooltip(element('span', '', zone.name), {
                    permanent: true, direction: 'center', pane: zoneLabelPane, className: 'location-zone-label'
                })
                .addTo(zoneLayer);
        }
    }

    function syncZoneLabels(viewport, obstacles) {
        const view = L.bounds([0, 0], viewport);
        zoneLayer.eachLayer(zone => {
            const label = zone.getTooltip();
            const node = label.getElement();
            const anchor = map.latLngToContainerPoint(zone.getLatLng());
            const size = L.point(node.offsetWidth / 2 + 4, node.offsetHeight / 2 + 4);
            const labelBounds = center => L.bounds(center.subtract(size), center.add(size));
            const original = labelBounds(anchor);
            const candidates = [anchor];
            if (view.contains(anchor)) {
                for (const obstacle of obstacles) {
                    if (!original.overlaps(obstacle)) continue;
                    candidates.push(L.point(anchor.x, obstacle.min.y - size.y), L.point(anchor.x, obstacle.max.y + size.y),
                        L.point(obstacle.min.x - size.x, anchor.y), L.point(obstacle.max.x + size.x, anchor.y));
                }
            }
            const position = candidates.sort((a, b) => a.distanceTo(anchor) - b.distanceTo(anchor)).find(candidate => {
                const bounds = labelBounds(candidate);
                return view.contains(bounds) && !obstacles.some(obstacle => bounds.overlaps(obstacle));
            });
            node.style.visibility = position ? '' : 'hidden';
            if (position) {
                const offset = position.subtract(anchor);
                if (!offset.equals(label.options.offset)) {
                    label.options.offset = offset;
                    label.update();
                }
                obstacles.push(labelBounds(position));
            }
        });
    }

    function applyMarkerColor(node, color) {
        const custom = Number.isInteger(color) && color >= 0 && color <= 0xffffff;
        node.classList.toggle('has-marker-color', custom);
        if (custom) {
            node.style.setProperty('--object-marker-color', '#' + color.toString(16).padStart(6, '0'));
        } else {
            node.style.removeProperty('--object-marker-color');
        }
    }

    function decorateMarker(node, object) {
        const symbol = node.querySelector('.symbol');
        const initials = object.markerInitials || '';
        const iconName = Object.hasOwn(markerPaths, object.markerSymbol) ? object.markerSymbol : '';
        if (symbol.dataset.initials !== initials || symbol.dataset.icon !== iconName) {
            symbol.dataset.initials = initials;
            symbol.dataset.icon = iconName;
            symbol.replaceChildren();
            if (initials) {
                const label = element('span', 'marker-initials', initials);
                label.dataset.length = String(Array.from(initials.replace(/\p{M}/gu, '')).length);
                symbol.append(label);
            } else if (iconName) {
                const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                const path = document.createElementNS(svg.namespaceURI, 'path');
                svg.setAttribute('viewBox', '0 0 24 24');
                path.setAttribute('d', markerPaths[iconName]);
                svg.append(path);
                symbol.append(svg);
            }
        }
        if (initials || iconName) {
            const channels = getComputedStyle(symbol).backgroundColor.match(/[\d.]+/g).slice(0, 3)
                .map(value => value / 255)
                .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
            const luminance = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
            symbol.style.color = luminance > .179 ? '#000' : '#fff';
        }
    }

    function syncMarkers() {
        const active = new Set();
        for (const {source, object, stale} of shown) {
            if (!object.location) continue;
            const id = object.id;
            const point = coordinates(object.location);
            active.add(id);
            let marker = markers.get(id);
            if (!marker) {
                marker = L.marker(point, {icon: markerIcon, autoPanOnFocus: false}).addTo(markerLayer);
                marker.on('click', () => selectObject(id, false));
                markers.set(id, marker);
            }
            if (marker.options.icon !== markerIcon) marker.setIcon(markerIcon);
            const node = marker.getElement();
            node.dataset.kind = source.kind;
            node.dataset.stale = String(stale);
            node.dataset.selected = String(id === selected);
            applyMarkerColor(node, object.markerColor);
            decorateMarker(node, object);
            node.setAttribute('aria-label', object.name);
            node.title = [object.name, zoneText(object), addressText(object)].filter(Boolean).join('\n');
            marker.setZIndexOffset(id === selected ? 1000 : 0);
        }
        for (const [id, marker] of markers) {
            if (active.has(id)) continue;
            markerLayer.removeLayer(marker);
            markers.delete(id);
        }
        syncMarkerPositions();
    }

    function markerPointsOverlap(first, second, spacing) {
        return Math.abs(first.x - second.x) < spacing && Math.abs(first.y - second.y) < spacing;
    }

    function overlappingGroups(points, spacing) {
        const remaining = new Set(points);
        const groups = [];
        for (const first of remaining) {
            const members = [first];
            remaining.delete(first);
            for (const member of members) {
                for (const other of remaining) {
                    if (markerPointsOverlap(member.point, other.point, spacing)) {
                        members.push(other);
                        remaining.delete(other);
                    }
                }
            }
            const center = members.reduce((sum, member) => sum.add(member.point), L.point(0, 0)).divideBy(members.length);
            const anchor = members.reduce((closest, member) =>
                member.point.distanceTo(center) < closest.point.distanceTo(center) ? member : closest);
            groups.push({members, anchor, center});
        }
        return groups;
    }

    function attributionBounds(viewport) {
        const credit = attribution.getBoundingClientRect();
        if (!credit.width || !credit.height) return null;
        const container = map.getContainer();
        const rect = container.getBoundingClientRect();
        const scaleX = rect.width / container.offsetWidth;
        const scaleY = rect.height / container.offsetHeight;
        if (!scaleX || !scaleY) return null;
        const left = Math.max(0, (credit.left - rect.left) / scaleX - container.clientLeft);
        const top = Math.max(0, (credit.top - rect.top) / scaleY - container.clientTop);
        const right = Math.min(viewport.x, (credit.right - rect.left) / scaleX - container.clientLeft);
        const bottom = Math.min(viewport.y, (credit.bottom - rect.top) / scaleY - container.clientTop);
        return left < right && top < bottom ? L.bounds([left, top], [right, bottom]) : null;
    }

    function markerPlacementAreas(viewport, credit) {
        const areas = [L.bounds([0, 0], viewport)];
        if (credit) {
            areas.push(
                L.bounds([0, 0], [viewport.x, credit.min.y]),
                L.bounds([0, 0], [credit.min.x, viewport.y]),
                L.bounds([credit.max.x, 0], viewport),
                L.bounds([0, credit.max.y], viewport)
            );
        }
        return areas;
    }

    function fitMarkerLayout(layout, center, areas, inset, credit, blocked) {
        const offsets = layout.map(offset => offset.round());
        const bounds = L.bounds(offsets);
        const midpoint = bounds.getCenter();
        const margin = L.point(inset, inset);
        for (const area of areas) {
            const minX = Math.ceil(area.min.x + inset - bounds.min.x);
            const maxX = Math.floor(area.max.x - inset - bounds.max.x);
            const minY = Math.ceil(area.min.y + inset - bounds.min.y);
            const maxY = Math.floor(area.max.y - inset - bounds.max.y);
            if (minX > maxX || minY > maxY) continue;
            const origin = L.point(
                Math.max(minX, Math.min(Math.round(center.x - midpoint.x), maxX)),
                Math.max(minY, Math.min(Math.round(center.y - midpoint.y), maxY))
            );
            const positions = offsets.map(offset => origin.add(offset));
            if (positions.every(point => (!credit || !credit.overlaps(L.bounds(point.subtract(margin), point.add(margin)))) && !blocked(point))) {
                return positions;
            }
        }
        return null;
    }

    function fanPositions(group, viewport, areas, credit, spacing, occupied) {
        const count = group.members.length;
        const inset = markerSize / 2 + 5;
        const columnsThatFit = Math.floor((viewport.x - 2 * inset) / spacing) + 1;
        const rowsThatFit = Math.floor((viewport.y - 2 * inset) / spacing) + 1;
        if (columnsThatFit < 1 || rowsThatFit < 1 || count > columnsThatFit * rowsThatFit) return null;
        const radius = count === 2 ? spacing / 2 : spacing * Math.SQRT2 / (2 * Math.sin(Math.PI / count));
        const circle = group.members.map((_, index) => {
            const angle = 2 * Math.PI * index / count - (count === 2 ? Math.PI : Math.PI / 2);
            return L.point(radius * Math.cos(angle), radius * Math.sin(angle));
        });
        const layouts = [circle];
        const fewestColumns = Math.ceil(count / rowsThatFit);
        const mostColumns = Math.min(count, columnsThatFit);
        const balancedColumns = Math.min(mostColumns, Math.max(fewestColumns, Math.ceil(Math.sqrt(count))));
        for (const columns of new Set([balancedColumns, mostColumns, fewestColumns])) {
            layouts.push(group.members.map((_, index) => L.point(index % columns * spacing, Math.floor(index / columns) * spacing)));
        }
        const obstacles = [...occupied];
        const blocked = point => obstacles.some(other => markerPointsOverlap(point, other, spacing));
        for (const layout of layouts) {
            const positions = fitMarkerLayout(layout, group.center, areas, inset, credit, blocked);
            if (positions) return positions;
        }
        return null;
    }

    function shortenMarkerLinks(members, positions) {
        // Swap destinations when their combined links become shorter. Keep equal-length assignments stable.
        const lengths = members.map(({point}, index) => point.distanceTo(positions[index]));
        for (let pass = 0; pass < members.length; pass++) {
            let changed = false;
            for (let i = 0; i < members.length; i++) {
                for (let j = i + 1; j < members.length; j++) {
                    const first = members[i].point.distanceTo(positions[j]);
                    const second = members[j].point.distanceTo(positions[i]);
                    if (first + second >= lengths[i] + lengths[j] - .1) continue;
                    [positions[i], positions[j]] = [positions[j], positions[i]];
                    [lengths[i], lengths[j]] = [first, second];
                    changed = true;
                }
            }
            if (!changed) break;
        }
    }

    function showMarkerGroup(group, viewport, areas, credit) {
        const centers = fitMarkerLayout([L.point(0, 0)], group.anchor.point, areas, 19, credit, () => false);
        if (!centers) return null;
        const key = JSON.stringify(group.members.map(member => member.id));
        let entry = markerGroups.get(key);
        const [center] = centers;
        const location = map.containerPointToLatLng(center);
        if (!entry) {
            const label = numberFormat.format(group.members.length);
            const icon = L.divIcon({className: 'location-marker-group', html: element('span', '', label),
                iconSize: [30, 30], iconAnchor: [15, 15]});
            const marker = L.marker(location, {icon, autoPanOnFocus: false, zIndexOffset: 500}).addTo(markerLayer);
            const description = text('%d overlapping positions').replace('%d', label);
            marker.getElement().setAttribute('aria-label', description);
            marker.getElement().setAttribute('aria-expanded', 'false');
            marker.getElement().title = description;
            marker.bindPopup(element('div', 'marker-group-list'), {className: 'marker-group-popup', maxWidth: 220});
            marker.on('popupopen popupclose', event => {
                const open = event.type === 'popupopen';
                marker.getElement()?.setAttribute('aria-expanded', String(open));
                if (open) event.popup.getElement()?.querySelector('.marker-group-list button')?.focus({preventScroll: true});
            });
            entry = {marker, labels: ''};
            markerGroups.set(key, entry);
        }
        const {marker} = entry;
        if (!marker.getLatLng().equals(location, 0)) marker.setLatLng(location);
        const popup = marker.getPopup();
        const maxHeight = Math.max(24, Math.min(180, viewport.y - 54));
        const labels = JSON.stringify(group.members.map(member => member.name));
        const changedHeight = popup.options.maxHeight !== maxHeight;
        popup.options.maxHeight = maxHeight;
        if (entry.labels !== labels) {
            entry.labels = labels;
            const content = element('div', 'marker-group-list');
            for (const member of group.members) {
                const button = element('button', '', member.name);
                button.type = 'button';
                button.addEventListener('click', () => {
                    marker.closePopup();
                    selectObject(member.id, false);
                    marker.getElement()?.focus({preventScroll: true});
                });
                content.append(button);
            }
            marker.setPopupContent(content);
        } else if (changedHeight && marker.isPopupOpen()) {
            popup.update();
        }
        marker.getElement().dataset.selected = String(group.members.some(member => member.id === selected));
        return {key, center};
    }

    function syncMarkerPositions() {
        const viewport = map.getSize();
        const credit = zooming ? null : attributionBounds(viewport);
        const areas = markerPlacementAreas(viewport, credit);
        const spacing = Math.max(30, markerSize + 8);
        const markerMargin = L.point(markerSize / 2 + 5, markerSize / 2 + 5);
        const obstacles = credit ? [credit] : [];
        const points = shown.filter(({object}) => markers.has(object.id)).map(({object}) => {
            const location = coordinates(object.location);
            return {id: object.id, name: object.name, location, point: map.latLngToContainerPoint(location)};
        }).sort((a, b) => a.id.localeCompare(b.id));
        const visible = zooming ? [] : points.filter(({point}) => point.x >= -spacing && point.x <= viewport.x + spacing
            && point.y >= -spacing && point.y <= viewport.y + spacing);
        const groups = overlappingGroups(visible, spacing);
        const occupied = new Set(groups.map(group => group.anchor.point));
        const displaced = new Map();
        const grouped = new Set();
        const activeGroups = new Set();
        for (const group of groups) {
            if (group.members.length === 1) {
                obstacles.push(L.bounds(group.center.subtract(markerMargin), group.center.add(markerMargin)));
                continue;
            }
            occupied.delete(group.anchor.point);
            const positions = fanPositions(group, viewport, areas, credit, spacing, occupied);
            if (positions) {
                shortenMarkerLinks(group.members, positions);
                group.members.forEach((member, index) => displaced.set(member.id, positions[index]));
                positions.forEach(point => occupied.add(point));
                const fan = L.bounds([...positions, ...group.members.map(member => member.point)]);
                obstacles.push(L.bounds(fan.min.subtract(markerMargin), fan.max.add(markerMargin)));
            } else {
                const summary = showMarkerGroup(group, viewport, areas, credit);
                if (summary) {
                    activeGroups.add(summary.key);
                    group.members.forEach(member => grouped.add(member.id));
                    occupied.add(summary.center);
                    const badgeMargin = L.point(19, 19);
                    obstacles.push(L.bounds(summary.center.subtract(badgeMargin), summary.center.add(badgeMargin)));
                } else {
                    occupied.add(group.anchor.point);
                    const bounds = L.bounds(group.members.map(member => member.point));
                    obstacles.push(L.bounds(bounds.min.subtract(markerMargin), bounds.max.add(markerMargin)));
                }
            }
        }
        for (const [key, {marker}] of markerGroups) {
            if (activeGroups.has(key)) continue;
            markerLayer.removeLayer(marker);
            markerGroups.delete(key);
        }
        markerLinks.clearLayers();
        for (const {id, location, point} of points) {
            const marker = markers.get(id);
            const destination = displaced.get(id);
            const spread = destination && !destination.equals(point);
            const displayLocation = spread ? map.containerPointToLatLng(destination) : location;
            if (!marker.getLatLng().equals(displayLocation, 0)) marker.setLatLng(displayLocation);
            marker.getElement().hidden = grouped.has(id);
            if (spread) {
                L.polyline([location, displayLocation], {className: 'location-marker-link', weight: 1.5, interactive: false}).addTo(markerLinks);
            }
        }
        if (!zooming) syncZoneLabels(viewport, obstacles);
    }

    function syncFilter(sources) {
        const choices = JSON.stringify(sources.map(source => [source.id, source.name]));
        if (choices !== filterChoices) {
            filterChoices = choices;
            sourceFilter.replaceChildren(new Option(text('All sources'), ''));
            for (const source of sources) sourceFilter.add(new Option(source.name, source.id));
        }
        if (!sources.some(source => source.id === filter)) filter = '';
        sourceFilter.value = filter;
        byId('filter-control').hidden = sources.length < 2;
    }

    function finishOrderRequest() {
        window.clearTimeout(orderRequest);
        orderRequest = null;
    }

    function orderFailed() {
        finishOrderRequest();
        status('order-error', text('Order could not be saved. Please try again.'));
    }

    async function sendOrder(operation) {
        if (orderRequest !== null) return;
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
            applyState({...snapshot, objectOrder}, true);
        } catch (_) {
            orderFailed();
        } finally {
            window.clearTimeout(timeout);
            orderRevision++;
        }
    }

    function objectOrderControls(item, index) {
        const id = shown[index].object.id;
        const tools = element('div', 'order-tools');
        const move = direction => {
            const target = shown[index + direction];
            if (target) void sendOrder({object: id, before: shown[index + (direction < 0 ? -1 : 2)]?.object.id || ''});
        };
        for (const [control, icon, label] of [['handle', '↕', 'Drag to reorder'], ['up', '↑', 'Move up'], ['down', '↓', 'Move down']]) {
            const button = element('button', control === 'handle' ? 'order-handle' : '', icon);
            button.type = 'button';
            button.dataset.id = id;
            button.dataset.orderControl = control;
            button.setAttribute('aria-label', text(label));
            button.title = text(label);
            if (control === 'handle') {
                button.draggable = true;
                button.addEventListener('keydown', event => {
                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                    event.preventDefault();
                    move(event.key === 'ArrowUp' ? -1 : 1);
                });
                button.addEventListener('dragstart', event => {
                    dragged = id;
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', 'OpenWoIst');
                });
                button.addEventListener('dragend', () => { dragged = null; render(); });
            } else {
                const direction = control === 'up' ? -1 : 1;
                button.disabled = !shown[index + direction];
                button.addEventListener('click', () => move(direction));
            }
            tools.append(button);
        }
        item.addEventListener('dragover', event => {
            if (!dragged || dragged === id) return;
            event.preventDefault();
            item.dataset.dropBefore = '';
        });
        item.addEventListener('dragleave', () => delete item.dataset.dropBefore);
        item.addEventListener('drop', event => {
            if (!dragged || dragged === id) return;
            event.preventDefault();
            const bounds = item.getBoundingClientRect();
            const before = event.clientY < bounds.top + bounds.height / 2 ? id : shown[index + 1]?.object.id || '';
            if (dragged !== before) void sendOrder({object: dragged, before});
            dragged = null;
            render();
        });
        item.append(tools);
    }

    function render() {
        if (dragged) return;
        const now = Math.floor(Date.now() / 1000);
        const sources = snapshot.sources;
        const scroll = panel.scrollTop;
        const focused = list.contains(document.activeElement) ? document.activeElement.dataset : null;
        syncFilter(sources);
        const visible = sources.filter(source => !filter || source.id === filter);
        const ranks = new Map((snapshot.objectOrder ?? []).map((id, rank) => [id, rank]));
        const orderAvailable = Boolean(ipsViewToken || typeof window.requestAction === 'function');
        const rowsForSource = visible.flatMap(source => source.objects.map(object => ({
            source, object, stale: !object.location || !source.available || !object.current || now - object.location.timestamp >= snapshot.staleAfter
        })));
        const offline = positionFilter === 'offline';
        shown = rowsForSource.filter(row => !positionFilter || row.stale === offline)
            .sort((a, b) => (ranks.get(a.object.id) ?? ranks.size) - (ranks.get(b.object.id) ?? ranks.size)
                || a.object.name.localeCompare(b.object.name, lang, {numeric: true}) || a.object.id.localeCompare(b.object.id));
        positionStatus.hidden = rowsForSource.length === 0;
        orderMode.setAttribute('aria-pressed', String(editingOrder));
        orderMode.hidden = !orderAvailable || (!editingOrder && shown.length < 2);
        resetOrder.hidden = !editingOrder || ranks.size === 0;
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
        syncZones();
        fitButton.disabled = !shown.some(row => row.object.location) && !zoneLayer.getBounds().isValid();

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
            applyMarkerColor(button, object.markerColor);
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
            if (editingOrder && orderAvailable && shown.length > 1) objectOrderControls(item, index);
            rows.append(item);
            if (object.id === focused?.id) {
                restoreFocus = [...item.querySelectorAll('[data-order-control]')]
                    .find(control => control.dataset.orderControl === focused.orderControl && !control.disabled) ?? button;
            }
        }
        list.replaceChildren(rows);
        restoreFocus?.focus({preventScroll: true});
        panel.scrollTop = scroll;
        syncMarkers();
        if (!hasView) fit();
    }

    function applyPresentation() {
        const presentation = snapshot.presentation;
        const style = byId('map-presentation');
        const css = presentation?.css || '';
        if (style.textContent !== css) style.textContent = css;
        const size = presentation?.markerSize ?? 22;
        if (markerSize !== size) {
            markerSize = size;
            root.style.setProperty('--openwoist-marker-size', size + 'px');
            markerIcon = L.divIcon({
                className: 'location-marker',
                html: '<span class="symbol" aria-hidden="true"></span>',
                iconSize: [size, size],
                iconAnchor: [size / 2, size / 2]
            });
        }
        root.dataset.staleMarkerBorder = presentation?.staleMarkerBorderMode ?? (presentation?.staleMarkerOutline ? 'all' : 'custom');
        if (vectorController && presentation?.basemap) void vectorController.update(presentation.basemap);
    }

    function applyState(data, orderResponse = !options.statePath) {
        if (!Array.isArray(data?.sources) || !Number.isFinite(data.staleAfter)) return false;
        if (orderResponse && Array.isArray(data.objectOrder)) finishOrderRequest();
        snapshot = data;
        applyPresentation();
        render();
        return true;
    }

    let ipsViewToken = '';
    function connectIPSView() {
        const token = /^#token=([a-f0-9]{64})$/.exec(window.location.hash)?.[1];
        if (!token) {
            status('connection-status', text('IPSView map access is unavailable.'));
            return;
        }
        try {
            window.history.replaceState(null, '', window.location.pathname);
        } catch (_) {
            status('connection-status', text('IPSView map access is unavailable.'));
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
                    editingOrder = false;
                    finishOrderRequest();
                    applyState(bootstrap.state);
                    vectorController?.destroy();
                    vectorController = null;
                    status('map-status', '');
                    status('connection-status', text('IPSView map access is unavailable.'));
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
                status('connection-status', text('IPSView connection interrupted. Retrying.'));
            } finally {
                window.clearTimeout(timeout);
                busy = false;
            }
        }
        status('connection-status', text('Connecting to the IPSView map.'));
        timer = window.setInterval(poll, 5000);
        document.addEventListener('visibilitychange', poll);
        void poll();
    }

    sourceFilter.addEventListener('change', () => {
        filter = sourceFilter.value;
        render();
        saveView();
    });
    if (!options.statePath) {
        positionStatus.addEventListener('change', () => {
            positionFilter = positionStatus.value;
            render();
        });
    }
    orderMode.addEventListener('click', () => {
        editingOrder = !editingOrder;
        render();
    });
    resetOrder.addEventListener('click', () => void sendOrder({reset: true}));
    fitButton.addEventListener('click', fit);
    map.on('zoomstart', () => {
        zooming = true;
        map.getPane(zoneLabelPane).style.visibility = 'hidden';
        syncMarkerPositions();
    });
    map.on('zoomend', () => {
        zooming = false;
        map.getPane(zoneLabelPane).style.visibility = '';
    });
    map.on('moveend', () => {
        syncMarkerPositions();
        saveView();
    });
    panel.addEventListener('scroll', saveView);
    new ResizeObserver(() => {
        map.invalidateSize({pan: Boolean(options.statePath) || divider.offsetWidth > 0, debounceMoveend: true});
        syncMarkerPositions();
    }).observe(byId('map'));
    new ResizeObserver(syncMarkerPositions).observe(attribution);
    setupColumnDivider();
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
