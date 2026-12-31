'use strict';

// Optional integration test. Provide Playwright and a sibling Symcon_ModuleHelper checkout.
const assert = require('node:assert/strict');
const path = require('node:path');
const helper = process.env.SYMCON_MODULE_HELPER || path.resolve(__dirname, '../../Symcon_ModuleHelper');
const run = require(path.join(helper, 'tests/map-browser.js'));

// Use --toolkit for palette-only coverage or --design for a linked light/dark tile design.
const design = process.argv.includes('--design');
const toolkit = design || process.argv.includes('--toolkit');

async function checkColors(frame, mode) {
    const read = selector => frame.locator(selector).first().evaluate(node => getComputedStyle(node).backgroundColor);
    const device = '.object[data-kind="icloud"][data-stale="false"]:not(.has-marker-color) .symbol';
    const custom = '.object.has-marker-color .symbol';
    assert.equal(await read(custom), 'rgb(34, 86, 166)');
    const dark = await frame.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
    if (mode === 'ipsview' && dark && !design) {
        // The dark fixture selects a protected IPSView preset.
        assert.equal(await read('.object[data-kind="demo"] .symbol'), 'rgb(131, 66, 229)');
        return;
    }
    if (design) {
        const appearance = await frame.locator('.object').first().evaluate(row => [
            getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color,
            getComputedStyle(row).borderTopLeftRadius
        ]);
        const card = dark ? 'rgb(25, 55, 84)' : 'rgb(234, 242, 249)';
        const view = dark ? 'rgb(18, 36, 54)' : 'rgb(221, 232, 243)';
        assert.deepEqual(appearance, [
            mode === 'tile' ? card : view, dark ? 'rgb(234, 242, 249)' : 'rgb(25, 55, 84)',
            mode === 'tile' ? '6px' : '9px'
        ]);
    }
    const filter = mode === 'ipsview' ? '#position-buttons button[aria-pressed="true"]' : '#position-status';
    assert.equal(await frame.locator(filter).evaluate(node => getComputedStyle(node).borderTopColor), 'rgb(135, 86, 170)');
    assert.equal(await read(device), 'rgb(20, 106, 227)');
    assert.equal(await read('.object[data-kind="demo"] .symbol'), 'rgb(250, 151, 1)');
    assert.equal(await read('.object[data-stale="true"] .symbol'), 'rgb(137, 137, 137)');
    if (mode === 'tile') {
        if (design) {
            await frame.evaluate(() => window.handleMessage({
                type: 'visu-toolkit-status', theme: {'--symc-background': '#123456', '--symc-radius-small': '0px'}
            }));
            assert.equal(await read('body'), 'rgb(18, 52, 86)');
            assert.equal(await frame.locator('.object').first().evaluate(row => getComputedStyle(row).borderTopLeftRadius), '0px');
        }
        await frame.evaluate(() => window.handleMessage({type: 'visu-toolkit-status', colors: {'--visu-toolkit-blue': '#ABCDEF'}}));
        if (design) assert.notEqual(await read('body'), 'rgb(18, 52, 86)');
        assert.equal(await read(device), 'rgb(171, 205, 239)');
        assert.equal(await read('.object[data-kind="demo"] .symbol'), 'rgb(174, 78, 37)');
        assert.equal(await read(custom), 'rgb(34, 86, 166)');
    }
}

function prepare(state) {
    const devices = state.sources[0].objects;
    for (const [index, device] of devices.entries()) {
        device.name = 'Test ' + String(index).padStart(2, '0');
        device.location.latitude = 52.51;
        device.location.longitude = index < 4 ? 13.41 : 13.418;
        device.current = index !== 1;
    }
    const zone = {...state.zones[0], latitude: 52.51, longitude: 13.41, name: 'North'};
    state.zones = [zone, {...zone, latitude: 52.5098, name: 'South', id: 'zone1', color: '#268865'}];
    for (const source of state.sources.slice(1)) {
        source.objects[0].location = {...devices.at(-1).location};
    }
    return state;
}

const adapter = {
    root: path.resolve(__dirname, '..'),
    php: ['tests/run.php', '--visualization-fixtures', '--tracker-fixture', '--zone-fixture', '--marker-appearance', ...(toolkit ? ['--toolkit-fixture'] : []),
        ...(design ? ['--design-fixture'] : [])],
    tokenHeader: 'x-openwoist-token', stateSuffix: '/state', orderAction: 'ChangeObjectOrder',
    row: '.object', sort: '#order-mode',
    prepare,
    items: state => state.sources.flatMap(source => source.objects),
    order(state, operation, move) {
        const ids = state.objectOrder.length ? state.objectOrder
            : this.items(state).sort((a, b) => a.name.localeCompare(b.name)).map(item => item.id);
        state.objectOrder = operation.reset ? [] : move(ids, operation.object, operation.before);
        return state.objectOrder;
    },
    async filter(frame, mode, state) {
        if (toolkit) await checkColors(frame, mode);
        const status = value => mode === 'ipsview'
            ? frame.locator('#position-buttons button[value="' + value + '"]').click()
            : frame.locator('#position-status').selectOption({value});
        const source = frame.locator('#source-filter');
        await source.selectOption({value: state.sources[0].id});
        await status('offline');
        assert.equal(await frame.locator('.object').count(), 1);
        assert.equal(await frame.locator('.object').getAttribute('data-stale'), 'true');
        await status('online');
        assert.equal(await frame.locator('.object').count(), 24);
        await status('');
        await source.selectOption({value: ''});
    }
};

module.exports = visit => run(adapter, visit);
if (require.main === module) module.exports().catch(error => { console.error(error); process.exitCode = 1; });
