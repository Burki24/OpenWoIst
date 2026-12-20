import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {mkdtempSync, readFileSync, realpathSync, rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const chrome = process.env.OPENWOIST_CHROME;
assert.ok(chrome, 'Set OPENWOIST_CHROME to a Chromium executable.');
const fixture = JSON.parse(execFileSync('php', ['tests/run.php', '--visualization-fixtures', '--tracker-fixture', '--zone-fixture', '--marker-appearance'], {maxBuffer: 4 * 1024 * 1024}));
const usePaj = process.argv.includes('--paj');
const useMapShare = process.argv.includes('--mapshare');
const provider = usePaj ? 'PAJ GPS' : (useMapShare ? 'Garmin MapShare' : 'Garmin LiveTrack');
const motionOption = usePaj ? '--paj-motion-fixtures' : (useMapShare ? '--mapshare-motion-fixtures' : '--garmin-motion-fixtures');
const motion = JSON.parse(execFileSync('php', ['tests/run.php', motionOption]));
const motionSelector = '.location-marker[title^="' + motion.initial.name + '"]';
function withTestSources(state) {
    state.sources.find(source => source.kind === 'icloud').objects[0].current = false;
    const tracker = state.sources.find(source => source.kind === 'tracker').objects[0];
    tracker.address = '<i>Test City</i>';
    tracker.addressApproximate = true;
    state.addressProvider = 'geoapify';
    state.sources.push(motion.initial);
    return state;
}
fixture.tile = fixture.tile.replace(/window\.SymconVisualization = (.+);<\/script>/, (_match, json) => {
    const bootstrap = JSON.parse(json);
    withTestSources(bootstrap.state);
    return 'window.SymconVisualization = ' + JSON.stringify(bootstrap).replaceAll('<', '\\u003c') + ';</script>';
});
const initialIPSViewState = JSON.stringify(withTestSources(JSON.parse(fixture.state)));
const renderer = readFileSync('libs/helper/maps/vendor/maplibre-gl.js');
const moveObjects = (operation, items) => {
    if (operation.reset) return [];
    const order = items.filter(id => id !== operation.object);
    order.splice(operation.before ? order.indexOf(operation.before) : order.length, 0, operation.object);
    return order;
};
const observeWheels = html => html.replace('<head>', `<head><script>
    window.testWheels = {map: 0, objects: 0};
    window.addEventListener('wheel', event => {
        const panel = event.target.closest?.('#map, #objects');
        if (panel && event.isTrusted) window.testWheels[panel.id]++;
    }, {capture: true, passive: true});
</script>`).replace(/(const map = L\.map\('map',)/,
    'L.Map.addInitHook(function () { window.testMarkerMap = this; });\n    $1');
const routes = new Map([
    ['/tile', ['text/html', observeWheels(fixture.tile).replace('<head>', `<head><script>
        window.requestAction = (action, body) => {
            if (action !== 'ChangeObjectOrder') return;
            const ids = [...document.querySelectorAll('.object')].map(button => button.dataset.id);
            const objectOrder = (${moveObjects})(JSON.parse(body), ids);
            window.handleMessage({...window.SymconVisualization.state, objectOrder});
        };
    </script>`)]],
    ['/ipsview', ['text/html', fixture.frame]],
    [fixture.options.page, ['text/html', observeWheels(fixture.page)]],
    [fixture.options.page.replace('/page', '/assets/maplibre-gl.js'), ['application/javascript', renderer]]
]);
const server = createServer((request, response) => {
    if (request.url === '/host/tile' || request.url === '/host/ipsview') {
        response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(
            '<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style>' +
            `<iframe id="output" src="/${request.url.split('/').at(-1)}"></iframe>`
        );
        return;
    }
    if (request.url === fixture.options.page.replace('/page', '/state')) {
        if (request.headers['x-openwoist-token'] !== fixture.options.token) {
            response.writeHead(403).end();
            return;
        }
        response.writeHead(200, {'Content-Type': 'application/json'}).end(fixture.state);
        return;
    }
    if (request.url === fixture.options.page.replace('/page', '/order') && request.method === 'POST') {
        if (request.headers['x-openwoist-token'] !== fixture.options.token) {
            response.writeHead(403).end();
            return;
        }
        let body = '';
        request.on('data', data => { body += data; });
        request.on('end', () => {
            const state = JSON.parse(fixture.state);
            const ids = state.objectOrder.length ? state.objectOrder
                : state.sources.flatMap(source => source.objects).sort((a, b) => a.name.localeCompare(b.name)).map(object => object.id);
            state.objectOrder = moveObjects(JSON.parse(body), ids);
            fixture.state = JSON.stringify(state);
            response.writeHead(200, {'Content-Type': 'application/json'}).end(JSON.stringify(state.objectOrder));
        });
        return;
    }
    const route = routes.get(request.url);
    if (route) response.writeHead(200, {'Content-Type': route[0] + '; charset=utf-8'}).end(route[1]);
    else response.writeHead(404).end();
});

async function until(condition, message) {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
        const result = await condition();
        if (result) return result;
        await delay(80);
    }
    throw new Error(message);
}

const temp = realpathSync(tmpdir());
const profile = mkdtempSync(join(temp, 'openwoist-compact-'));
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = spawn(chrome, ['--headless', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--disable-background-networking', '--disable-component-update', '--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', 'about:blank'], {stdio: 'ignore', windowsHide: true});
const stopped = new Promise(resolve => {
    browser.once('exit', resolve);
    browser.once('error', resolve);
});
let socket;
try {
    const port = await until(() => {
        try { return readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { return null; }
    }, 'Chromium did not expose a DevTools port.');
    const tabs = await fetch(`http://127.0.0.1:${port}/json/list`).then(response => response.json());
    socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, {once: true});
        socket.addEventListener('error', reject, {once: true});
    });
    let sequence = 0;
    const pending = new Map();
    const interceptionErrors = [];
    function call(method, params = {}) {
        return new Promise((resolve, reject) => {
            const id = ++sequence;
            pending.set(id, {resolve, reject});
            socket.send(JSON.stringify({id, method, params}));
        });
    }
    socket.addEventListener('message', ({data}) => {
        const message = JSON.parse(data);
        if (message.id) {
            const response = pending.get(message.id);
            pending.delete(message.id);
            if (message.error) response.reject(new Error(message.error.message));
            else response.resolve(message.result);
        } else if (message.method === 'Fetch.requestPaused') {
            const style = {version: 8, sources: {}, layers: [{id: 'background', type: 'background', paint: {'background-color': '#e0ebe7'}}]};
            void call('Fetch.fulfillRequest', {requestId: message.params.requestId, responseCode: 200,
                responseHeaders: [{name: 'Content-Type', value: 'application/json'}, {name: 'Access-Control-Allow-Origin', value: '*'}],
                body: Buffer.from(JSON.stringify(style)).toString('base64')}).catch(error => {
                // Chromium can cancel the style request while the view navigates or reloads.
                if (error.message !== 'Invalid InterceptionId.') interceptionErrors.push(error);
            });
        }
    });
    await call('Fetch.enable', {patterns: [{urlPattern: 'https://tiles.openfreemap.org/styles/*'}]});
    const resize = (width, height) => call('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});
    const wheel = (point, deltaY) => call('Input.dispatchMouseEvent', {type: 'mouseWheel', x: point[0], y: point[1], deltaX: 0, deltaY});
    let tileLayoutKey;

    for (const mode of ['tile', 'ipsview']) {
        const html = mode === 'tile' ? fixture.tile : fixture.page;
        const {translations, state: tileState, options} = JSON.parse(/window\.SymconVisualization = (.+);<\/script>/.exec(html)[1]);
        if (mode === 'tile') tileLayoutKey = options.viewStateKey;
        fixture.state = initialIPSViewState;
        const expectedAddress = (translations?.['Approximate address'] ?? 'Approximate address') + ' · <i>Test City</i>';
        async function inspect(code) {
            const frame = mode === 'tile' ? 'outer' : 'outer?.document.querySelector("#ipsview-map")?.contentWindow';
            const result = await call('Runtime.evaluate', {returnByValue: true, awaitPromise: true, expression: `(() => {
                const outer = document.querySelector('#output')?.contentWindow;
                const w = ${frame};
                if (!w?.document.getElementById('openwoist')) return null;
                const d = w.document;
                ${code}
            })()`});
            assert.ok(!result.exceptionDetails, result.result.description);
            return result.result.value;
        }
        const geometry = () => inspect(`const map = d.querySelector('#map').getBoundingClientRect();
            const list = d.querySelector('#objects').getBoundingClientRect();
            const toolbar = d.querySelector('.toolbar').getBoundingClientRect();
            return {mapHeight:map.height, mapRight:map.right, mapBottom:map.bottom, listLeft:list.left, listTop:list.top,
                listBottom:list.bottom, toolbarHeight:toolbar.height};`);
        const point = selector => inspect(`const r = d.querySelector('${selector}').getBoundingClientRect();
            return [Math.round(r.left + r.width * .36), Math.round(r.top + r.height * .45)];`);
        const divider = () => inspect(`const handle = d.querySelector('#column-divider');
            return {visible: handle.getClientRects().length > 0, width: d.querySelector('#objects').getBoundingClientRect().width,
                value: Number(handle.getAttribute('aria-valuenow'))};`);
        const state = () => inspect(`return {zoomed: d.querySelector('.location-marker[data-kind="demo"]').style.transform,
            scroll: d.querySelector('#objects').scrollTop, events: w.testWheels};`);

        await resize(288, 189);
        await call('Page.navigate', {url: `http://127.0.0.1:${server.address().port}/host/${mode}`});
        await until(() => inspect('return d.querySelectorAll(".location-marker").length === 28;'), `${mode} marker fixture did not load.`);
        if (mode === 'tile') {
            for (const [systemScheme, card, textColor] of [['dark', '255, 255, 255', '0, 0, 0'], ['light', '38, 42, 48', '245, 246, 248']]) {
                await call('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: systemScheme}]});
                const menus = await inspect(`const theme = d.documentElement.style;
                    theme.setProperty('--card-color', 'rgb(${card})');
                    theme.setProperty('--content-color', 'rgb(${textColor})');
                    return ['#source-filter', '#position-status'].map(selector => [...d.querySelector(selector).options].map(option => {
                        const style = w.getComputedStyle(option);
                        return [style.backgroundColor, style.color];
                    }));`);
                for (const colors of menus) {
                    assert.ok(colors.length > 1, 'The fixture must expose both native tile menus.');
                    for (const pair of colors) assert.deepEqual(pair, [`rgb(${card})`, `rgb(${textColor})`]);
                }
            }
            await inspect(`d.documentElement.style.removeProperty('--card-color');
                d.documentElement.style.removeProperty('--content-color');`);
            await call('Emulation.setEmulatedMedia', {features: []});
        }
        const tracker = await inspect(`const marker = d.querySelector('.location-marker[title^="OwnTracks test device"]');
            const row = [...d.querySelectorAll('.object[data-kind="tracker"]')].find(node => node.querySelector('.object-name')?.textContent === 'OwnTracks test device');
            return {title: marker?.title, name: row?.querySelector('.object-name')?.textContent,
                zone: row?.querySelector('.location-zone-detail')?.textContent,
                address: row?.querySelector('.location-address')?.textContent,
                escaped: !row?.querySelector('.location-address i'),
                attribution: Boolean(d.querySelector('.leaflet-control-attribution a[href="https://www.geoapify.com/"]')),
                circles: d.querySelectorAll('path.location-zone').length,
                zoneLabelsBelowMarkers: Number(w.getComputedStyle(d.querySelector('.location-zone-label').parentElement).zIndex)
                    < Number(w.getComputedStyle(marker.parentElement).zIndex),
                color: marker && w.getComputedStyle(marker.querySelector('.symbol')).backgroundColor};`);
        assert.deepEqual(tracker, {title: 'OwnTracks test device\nTracker test zone\n' + expectedAddress, name: 'OwnTracks test device',
            zone: 'Tracker test zone', address: expectedAddress, escaped: true,
            attribution: true, circles: 1, zoneLabelsBelowMarkers: true, color: 'rgb(34, 86, 166)'});
        for (const scheme of ['light', 'dark']) {
            await call('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: scheme}]});
            const markers = await inspect(`const tracker = d.querySelector('.location-marker[title^="OwnTracks test device"]');
                const demo = d.querySelector('.location-marker[data-kind="demo"]');
                const stale = d.querySelector('.location-marker[data-kind="icloud"][data-stale="true"]');
                const initials = tracker.querySelector('.marker-initials');
                return {initials: initials.textContent, initialsInk: w.getComputedStyle(initials).color,
                    icon: demo.querySelector('svg')?.parentElement.dataset.icon,
                    size: Number.parseFloat(demo.style.width), anchor: Number.parseFloat(demo.style.marginLeft),
                    staleBorder: w.getComputedStyle(stale.querySelector('.symbol')).borderTopStyle};`);
            const size = mode === 'tile' ? 34 : 26;
            assert.deepEqual(markers, {initials: 'ÄB3', initialsInk: 'rgb(255, 255, 255)', icon: 'car', size,
                anchor: -size / 2, staleBorder: mode === 'tile' ? 'solid' : 'dashed'});
        }
        await call('Emulation.setEmulatedMedia', {features: []});
        const compact = await geometry();
        assert.ok(compact.mapHeight >= 72 && compact.listLeft >= compact.mapRight, `${mode} must give the compact map room beside the list: ${JSON.stringify(compact)}`);
        assert.ok(compact.listBottom <= 189 && compact.toolbarHeight <= 32, `${mode} toolbar and list must fit inside the viewport.`);
        const compactColumns = await divider();
        assert.ok(!compactColumns.visible, `${mode} must keep the original compact column layout.`);
        const mapPoint = await point('#map');
        const listPoint = await point('#objects');
        const before = await state();
        await wheel(mapPoint, -180);
        await until(async () => (await state()).zoomed !== before.zoomed, `${mode} map wheel must zoom in.`);
        await delay(450);
        const zoomed = await state();
        await wheel(mapPoint, 180);
        await until(async () => (await state()).zoomed !== zoomed.zoomed, `${mode} map wheel must zoom out.`);
        await delay(450);
        const unzoomed = await state();
        assert.equal(unzoomed.scroll, before.scroll);
        assert.ok(unzoomed.events.map >= 2);
        await wheel(listPoint, 120);
        await until(async () => (await state()).scroll > before.scroll, `${mode} list wheel must scroll down.`);
        const scrolled = await state();
        await wheel(listPoint, -120);
        await until(async () => (await state()).scroll < scrolled.scroll, `${mode} list wheel must scroll up.`);
        const restored = await state();
        assert.ok(restored.events.objects >= 2);
        assert.equal(scrolled.zoomed, unzoomed.zoomed);
        assert.equal(restored.zoomed, unzoomed.zoomed);

        const statusRows = value => inspect(`const value = ${JSON.stringify(value)};
            if (${JSON.stringify(mode)} === 'ipsview') {
                const buttons = [...d.querySelectorAll('#position-buttons button')];
                const button = buttons.find(item => item.value === value);
                if (!button || d.querySelector('#position-buttons').hidden) return null;
                button.click();
                const pressed = buttons.filter(item => item.getAttribute('aria-pressed') === 'true');
                const panel = d.querySelector('#objects').getBoundingClientRect();
                if (pressed.length !== 1 || pressed[0] !== button || buttons.some(item => item.getBoundingClientRect().right > panel.right)) return null;
            } else {
                const select = d.querySelector('#position-status');
                if (!select || select.hidden) return null;
                select.value = value; select.dispatchEvent(new w.Event('change'));
            }
            return {rows: [...d.querySelectorAll('.object')].map(button => button.dataset.stale),
                markers: [...d.querySelectorAll('.location-marker')].map(marker => marker.dataset.stale)};`);
        const offline = await statusRows('offline');
        const online = await statusRows('online');
        assert.ok(offline && online, `${mode} must provide an operable position status control.`);
        assert.ok(offline.rows.length > 0 && offline.rows.every(stale => stale === 'true'));
        assert.ok(online.rows.length > 0 && online.rows.every(stale => stale === 'false'));
        assert.ok(offline.markers.length > 0 && offline.markers.every(stale => stale === 'true'));
        assert.ok(online.markers.length > 0 && online.markers.every(stale => stale === 'false'));
        const all = await statusRows('');
        assert.equal(all.rows.length, offline.rows.length + online.rows.length);
        assert.equal(all.markers.length, offline.markers.length + online.markers.length);

        const objectIDs = () => inspect(`return [...d.querySelectorAll('.object')].map(button => button.dataset.id);`);
        const originalOrder = await objectIDs();
        await inspect(`d.querySelector('#order-mode').click(); d.querySelector('[data-order-control="down"]').click();`);
        await until(async () => (await objectIDs())[0] === originalOrder[1], `${mode} must allow moving objects.`);
        await inspect(`const handle = d.querySelectorAll('[data-order-control="handle"]')[2];
            const first = d.querySelector('#object-list li');
            const dataTransfer = new w.DataTransfer();
            handle.dispatchEvent(new w.DragEvent('dragstart', {dataTransfer}));
            first.dispatchEvent(new w.DragEvent('drop', {dataTransfer, clientY: first.getBoundingClientRect().top + 1}));`);
        await until(async () => (await objectIDs())[0] === originalOrder[2], `${mode} must allow drag reordering.`);
        await inspect(`d.querySelector('#reset-order').click();`);
        await until(async () => (await objectIDs())[0] === originalOrder[0], `${mode} must restore the alphabetical order.`);
        await inspect(`d.querySelector('#order-mode').click();`);

        if (mode === 'tile') {
            await inspect(`d.documentElement.style.setProperty('--margin-top', '0px');`);
            assert.ok((await geometry()).mapHeight >= compact.mapHeight + 50, 'A hidden title must release the reserved height.');
            await inspect(`d.documentElement.style.removeProperty('--margin-top');`);
        }

        const motionMarker = () => inspect(`const marker = d.querySelector(${JSON.stringify(motionSelector)});
            return {position: marker.style.transform, color: w.getComputedStyle(marker.querySelector('.symbol')).backgroundColor,
                count: d.querySelectorAll('.location-marker').length};`);
        const beforeMotion = await motionMarker();
        const nextState = mode === 'tile' ? tileState : JSON.parse(initialIPSViewState);
        nextState.sources = nextState.sources.map(source => source.id === motion.updated.id ? motion.updated : source);
        const updatedTracker = nextState.sources.find(source => source.kind === 'tracker').objects[0];
        updatedTracker.markerColor = 0xffea95;
        updatedTracker.markerInitials = 'CD';
        const enlargedSize = mode === 'tile' ? 72 : 96;
        nextState.presentation.markerSize = enlargedSize;
        if (mode === 'tile') {
            await inspect(`w.handleMessage(${JSON.stringify(nextState)});`);
        } else {
            fixture.state = JSON.stringify(nextState);
        }
        await until(async () => (await motionMarker()).position !== beforeMotion.position, `${mode} ${provider} marker must move after the simulated update.`);
        assert.deepEqual({...(await motionMarker()), position: beforeMotion.position}, beforeMotion);
        assert.equal(beforeMotion.color, usePaj ? 'rgb(18, 52, 86)' : 'rgb(85, 138, 204)');
        const updatedMarker = await inspect(`const marker = d.querySelector('.location-marker[title^="OwnTracks test device"]');
            const label = marker.querySelector('.marker-initials');
            return {text: label.textContent, ink: w.getComputedStyle(label).color, size: Number.parseFloat(marker.style.width)};`);
        assert.deepEqual(updatedMarker, {text: 'CD', ink: 'rgb(0, 0, 0)', size: enlargedSize});

        await inspect('d.querySelector("#fit").click();');
        const zoomWithLargeMarkers = await inspect(`return [...d.querySelectorAll('.location-marker')].every(marker =>
            marker.style.transform && !marker.style.transform.includes('NaN'));`);
        assert.ok(zoomWithLargeMarkers, `${mode} fitting large markers must keep valid map coordinates.`);

        await inspect('d.documentElement.style.setProperty("--openwoist-font-size", "28px");');
        assert.ok((await geometry()).mapHeight >= 72, `${mode} must keep a compact map at the largest tile font.`);
        await inspect('d.documentElement.style.removeProperty("--openwoist-font-size");');
        await resize(390, 600);
        await until(async () => {
            const g = await geometry();
            return g.listTop >= g.mapBottom && g.mapHeight >= 150;
        }, `${mode} must keep the stacked layout at portrait height.`);
        assert.ok(!(await divider()).visible, `${mode} must hide the divider when the panels are stacked.`);

        await resize(1024, 600);
        const wide = await until(async () => {
            const columns = await divider();
            return columns?.visible && columns;
        }, `${mode} must show the divider in the wide layout.`);
        assert.equal(wide.value, 31, `${mode} must start with its own default width.`);
        await inspect('return new Promise(resolve => w.requestAnimationFrame(() => w.requestAnimationFrame(resolve)));');
        const [x, y] = await point('#column-divider');
        await call('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1});
        await call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: x - 140, y, buttons: 1});
        await call('Input.dispatchMouseEvent', {type: 'mouseReleased', x: x - 140, y, button: 'left', clickCount: 1});
        const moved = await divider();
        assert.ok(moved.width > wide.width + 100 && moved.value > wide.value,
            `${mode} dragging must widen the list: ${JSON.stringify({wide, moved})}`);
        await inspect(`d.querySelector('#column-divider').focus();`);
        const keyPress = async key => {
            await call('Input.dispatchKeyEvent', {type: 'keyDown', key, code: key});
            await call('Input.dispatchKeyEvent', {type: 'keyUp', key, code: key});
        };
        await keyPress('ArrowRight');
        assert.equal((await divider()).value, moved.value - 5);
        await inspect(`d.querySelector('#column-divider').dispatchEvent(new w.MouseEvent('dblclick'));`);
        assert.deepEqual(await divider(), wide);
        await keyPress(mode === 'tile' ? 'Home' : 'End');
        const savedWidth = mode === 'tile' ? 25 : 60;
        assert.equal((await divider()).value, savedWidth);

        await resize(288, 189);
        await until(async () => {
            const columns = await divider();
            return !columns.visible && Math.abs(columns.width - compactColumns.width) < 1;
        }, `${mode} compact layout must ignore the saved wide column width.`);
        await resize(1024, 600);
        await inspect(`d.documentElement.dataset.beforeReload = 'true';`);
        await call('Page.reload');
        await until(() => inspect(`return !d.documentElement.dataset.beforeReload &&
            Number(d.querySelector('#column-divider').getAttribute('aria-valuenow')) === ${savedWidth};`),
            `${mode} must restore its last column width after reopening.`);
        if (mode === 'ipsview') {
            const storedTileWidth = await inspect(`return Number(w.localStorage.getItem(${JSON.stringify('openwoist:list-width:' + tileLayoutKey)}));`);
            assert.equal(storedTileWidth, 25, 'Changing the IPSView width must preserve the separate tile preference.');
        }
        console.log(`${mode}: wide layout divider, keyboard adjustment and independent stored width passed.`);
        console.log(`${mode}: ${Math.floor(compact.mapHeight)}px map at 288×189, ${provider} update, zoom, scroll, status filter and ordering passed.`);

        const layout = () => inspect(`return {
            markers: [...d.querySelectorAll('.location-marker:not([hidden])')].map(marker => {
                const {left, top, width, height} = marker.getBoundingClientRect();
                return {left, top, width, height};
            }),
            lines: d.querySelectorAll('path.location-marker-link').length,
            groups: [...d.querySelectorAll('.location-marker-group')].map(group => group.textContent)
        };`);
        const layoutState = structuredClone(mode === 'tile' ? tileState : JSON.parse(initialIPSViewState));
        layoutState.presentation.markerSize = 34;
        const timestamp = Math.floor(Date.now() / 1000);
        const sourceAt = (index, longitude) => ({
            id: 'fan-source-' + index, kind: 'tracker', name: 'Test source ' + index, available: true,
            objects: [{id: 'fan-' + index, name: 'Test marker ' + index, current: true,
                location: {latitude: 52.51, longitude, timestamp}}]
        });
        const updateLayout = async sources => {
            layoutState.sources = sources;
            if (mode === 'tile') {
                await inspect(`w.handleMessage(${JSON.stringify(layoutState)});`);
            } else {
                fixture.state = JSON.stringify(layoutState);
            }
            await until(() => inspect(`return d.querySelectorAll('.object').length === ${sources.length};`), `${mode} did not receive the overlap fixture.`);
        };
        const nearby = [sourceAt(0, 13.41), sourceAt(1, 13.4103), sourceAt(2, 13.4106)];
        await updateLayout(nearby);
        await inspect('d.querySelector("#fit").click();');
        const fanned = await until(async () => {
            const result = await layout();
            return result.markers.length === 3 && result.lines === 3 && result.groups.length === 0 && result;
        }, `${mode} must automatically fan out nearly coincident markers.`);
        assert.ok(fanned.markers.every((marker, index) => marker.width === 34 && !fanned.markers.slice(index + 1).some(other =>
            Math.abs(marker.left - other.left) < marker.width && Math.abs(marker.top - other.top) < marker.height)));

        await inspect('d.querySelector(\'.location-marker[aria-label="Test marker 1"]\').click();');
        assert.equal(await inspect('return d.querySelector(\'.object[data-id="fan-1"]\').getAttribute("aria-pressed");'), 'true');
        const filterFixture = value => inspect(`const control = d.querySelector('#source-filter');
            control.value = ${JSON.stringify(value)}; control.dispatchEvent(new Event('change'));`);
        await filterFixture('fan-source-0');
        assert.deepEqual(await layout().then(result => [result.markers.length, result.lines, result.groups.length]), [1, 0, 0]);
        await filterFixture('');
        assert.equal((await layout()).lines, 3);

        await updateLayout([nearby[0], nearby[1], sourceAt(2, 13.413)]);
        await until(async () => (await layout()).lines === 2, `${mode} must return a moved object to its reported position.`);
        assert.equal(await inspect('return d.querySelector(\'.object[data-id="fan-1"]\').getAttribute("aria-pressed");'), 'true');
        for (let step = 0; step < 4; step++) {
            await inspect('d.querySelector(".leaflet-control-zoom-in").click();');
            await delay(320);
        }
        await until(async () => (await layout()).lines === 0, `${mode} must unfold nearby positions into their real positions at a higher zoom.`);

        const coincident = Array.from({length: 7}, (_, index) => sourceAt(index, 13.41));
        await updateLayout(coincident);
        await inspect('d.querySelector("#fit").click();');
        assert.deepEqual(await layout().then(result => [result.markers.length, result.groups.length]), [7, 0],
            `${mode} must also show a bigger group when the view has room.`);

        await resize(288, 189);
        layoutState.presentation.markerSize = 80;
        await updateLayout(coincident);
        const compactMap = await inspect(`return {
            map: d.querySelector('#map').getBoundingClientRect().toJSON(),
            credit: d.querySelector('.leaflet-control-attribution').getBoundingClientRect().toJSON()
        };`);
        await until(async () => (await layout()).groups[0] === '7', `${mode} must offer a group list when large markers cannot fit in a compact map. ${JSON.stringify(compactMap)}`);
        assert.deepEqual(await layout(), {markers: [], lines: 0, groups: ['7']});
        assert.ok(await inspect(`const badge = d.querySelector('.location-marker-group').getBoundingClientRect();
            const credit = d.querySelector('.leaflet-control-attribution').getBoundingClientRect();
            return badge.right <= credit.left || badge.left >= credit.right || badge.bottom <= credit.top || badge.top >= credit.bottom;`),
        `${mode} must keep the group badge clear of the attribution.`);
        await inspect('d.querySelector(".location-marker-group").click();');
        const names = await inspect(`return [...d.querySelectorAll('.marker-group-list button')].map(button => button.textContent);`);
        assert.deepEqual(names, coincident.map(source => source.objects[0].name));
        assert.equal(await inspect('return d.activeElement.textContent;'), coincident[0].objects[0].name);
        await inspect('d.querySelectorAll(".marker-group-list button")[6].click();');
        assert.equal(await inspect('return d.querySelector(\'.object[data-id="fan-6"]\').getAttribute("aria-pressed");'), 'true');

        await updateLayout(coincident.slice(0, 3));
        await inspect('d.querySelector("#fit").click();');
        await until(async () => (await layout()).groups[0] === '3', `${mode} must update the group count after removing positions.`);
        assert.equal((await layout()).markers.length, 0);
        console.log(`${mode}: automatic fan-out, zoom, filtering, position updates and compact group selection passed.`);

        await resize(384, 288);
        layoutState.presentation.markerSize = 36;
        const fourOverlapping = coincident.slice(0, 4);
        fourOverlapping[0].objects[0].current = false;
        fourOverlapping[0].objects[0].markerColor = 0x2256A6;
        fourOverlapping[1].objects[0].current = false;
        await updateLayout(fourOverlapping);
        await inspect(`d.querySelector('#fit').click();
            const map = w.testMarkerMap;
            const size = map.getSize();
            const anchor = map.latLngToContainerPoint([52.51, 13.41]);
            map.panBy([anchor.x - size.x * .78, anchor.y - size.y + 21], {animate: false});`);
        const attributionClear = () => inspect(`const control = d.querySelector('.leaflet-control-attribution');
            const credit = control.getBoundingClientRect();
            const markers = [...d.querySelectorAll('.location-marker:not([hidden])')].map(marker => marker.getBoundingClientRect());
            return Boolean(control.querySelector('a') && credit.width && credit.height && markers.length === 4
                && markers.every(rect => rect.width === 36 && (rect.right <= credit.left || rect.left >= credit.right
                    || rect.bottom <= credit.top || rect.top >= credit.bottom)));`);
        for (const scheme of ['light', 'dark']) {
            await call('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: scheme}]});
            await until(attributionClear, `${mode} 4 × 3 with 36 px markers must keep the attribution clear in ${scheme} mode.`);
        }
        await inspect(`w.testMarkerMap.attributionControl.addAttribution('<br><a href="#credit">Synthetic extra attribution line</a>');`);
        await until(attributionClear, `${mode} must reposition the fan when the attribution wraps onto a new line.`);
        await call('Emulation.setEmulatedMedia', {features: []});

        for (const [modeValue, expected] of [['off', ['solid', 'solid']], ['custom', ['dashed', 'solid']], ['all', ['dashed', 'dashed']]]) {
            layoutState.presentation.staleMarkerBorderMode = modeValue;
            await updateLayout(fourOverlapping);
            await until(() => inspect(`return d.querySelector('#openwoist').dataset.staleMarkerBorder === ${JSON.stringify(modeValue)};`),
                `${mode} must receive the explicit stale border mode ${modeValue}.`);
            const styles = await inspect(`return ['Test marker 0', 'Test marker 1'].map(name =>
                w.getComputedStyle(d.querySelector('.location-marker[aria-label="' + name + '"] .symbol')).borderTopStyle);`);
            assert.deepEqual(styles, expected);
        }
        console.log(`${mode}: 4 × 3 at 36 px with attribution in both skins, wrapping and all three border modes passed.`);

        await resize(780, 560);
        layoutState.zones = [{name: 'Synthetische Testzone', latitude: 52.51, longitude: 13.41, radius: 90}];
        const zoneCluster = [3, 0, -3, 2, -2, 1, -1].map((step, index) => sourceAt(index, 13.41 + step * .00011));
        await updateLayout(zoneCluster);
        await until(() => inspect(`return d.querySelector('.location-zone-label')?.textContent === 'Synthetische Testzone';`),
            `${mode} must show the test zone.`);
        await inspect(`w.testMarkerMap.setView([52.51, 13.41], 15, {animate: false});`);
        const zoneOutsideFan = () => inspect(`const label = d.querySelector('.location-zone-label');
            if (w.getComputedStyle(label).visibility === 'hidden') return false;
            const rect = label.getBoundingClientRect();
            const objects = [...d.querySelectorAll('.location-marker:not([hidden]), .location-marker-group, path.location-marker-link')];
            if (objects.length < 7) return false;
            const parts = objects.map(node => node.getBoundingClientRect());
            return rect.right <= Math.min(...parts.map(part => part.left)) || rect.left >= Math.max(...parts.map(part => part.right))
                || rect.bottom <= Math.min(...parts.map(part => part.top)) || rect.top >= Math.max(...parts.map(part => part.bottom));`);
        assert.ok(await zoneOutsideFan(), `${mode} must place the zone name outside the marker fan and its connection lines.`);
        const mapWidth = await inspect(`return w.testMarkerMap.getSize().x;`);
        await resize(910, 610);
        await until(() => inspect(`return w.testMarkerMap.getSize().x > ${mapWidth};`), `${mode} must resize its map.`);
        assert.ok(await zoneOutsideFan(), `${mode} must keep the zone label clear after enlarging the map frame.`);
        const center = await inspect(`const rect = d.querySelector('#map').getBoundingClientRect();
            return [rect.left + rect.width / 2, rect.top + rect.height / 2];`);
        for (const [direction, comparison] of [[-120, '>'], [120, '<']]) {
            const zoom = await inspect(`const map = w.testMarkerMap;
                w.linesDuringZoom = null;
                w.zoomSettled = false;
                map.once('zoomanim', () => { w.linesDuringZoom = d.querySelectorAll('path.location-marker-link').length; });
                map.once('moveend', () => { w.zoomSettled = true; });
                return map.getZoom();`);
            await wheel(center, direction);
            await until(() => inspect(`return w.zoomSettled && w.testMarkerMap.getZoom() ${comparison} ${zoom};`), `${mode} must complete a wheel zoom.`);
            assert.equal(await inspect('return w.linesDuringZoom;'), 0, `${mode} must not stretch fan lines during an animated zoom.`);
            assert.equal((await layout()).markers.length, 7);
            assert.ok(await zoneOutsideFan(), `${mode} must relayout the zone label after zooming.`);
        }
        const partlySeparated = [-6, -1.5, 0, -.5, .4, 1, 6].map((step, index) => sourceAt(index, 13.41 + step * .00011));
        partlySeparated[0].objects[0].name = 'Separated marker';
        await updateLayout(partlySeparated);
        await until(() => inspect(`return Boolean(d.querySelector('.location-marker[aria-label="Separated marker"]'));`),
            `${mode} must receive the separated positions.`);
        await inspect(`w.testMarkerMap.setView([52.51, 13.41], 19, {animate: false});`);
        await until(async () => {
            const result = await layout();
            return result.markers.length === 7 && result.lines >= 2 && result.lines < 7;
        }, `${mode} must separate the outer devices from the fan at maximum zoom.`);
        assert.ok(await inspect(`const map = w.testMarkerMap;
            const reported = ${JSON.stringify(partlySeparated.map(source => source.objects[0].location))};
            const origins = reported.map(location => map.latLngToContainerPoint([location.latitude, location.longitude]));
            const actual = [];
            const links = [];
            map.eachLayer(layer => {
                if (layer.options?.className === 'location-marker-link') links.push(layer.getLatLngs().map(point => map.latLngToContainerPoint(point)));
                if (layer.getElement?.()?.matches('.location-marker:not([hidden])')) actual.push(map.latLngToContainerPoint(layer.getLatLng()));
            });
            const near = (a, b) => a.distanceTo(b) <= 1;
            return [0, 6].every(index => actual.some(point => near(point, origins[index])) && links.every(([start]) => !near(start, origins[index])))
                && links.every(([start, end]) => origins.some(point => near(start, point)) && actual.some(point => near(end, point)));`),
        `${mode} must link each displaced marker to a real position and leave separated markers at their reported coordinates.`);
        console.log(`${mode}: zone label stays clear of the expanded markers and wheel zoom rebuilds the fan.`);
    }
    assert.deepEqual(interceptionErrors, [], 'Unexpected errors while serving the test map style.');
} finally {
    socket?.close();
    browser.kill();
    await stopped;
    server.close();
    if (dirname(realpathSync(profile)) === temp) rmSync(profile, {recursive: true, force: true, maxRetries: 3, retryDelay: 100});
}
