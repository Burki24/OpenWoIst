'use strict';

// Optional integration test. Provide Playwright and a sibling Symcon_ModuleHelper checkout.
const assert = require('node:assert/strict');
const path = require('node:path');
const helper = process.env.SYMCON_MODULE_HELPER || path.resolve(__dirname, '../../Symcon_ModuleHelper');
const run = require(path.join(helper, 'tests/map-browser.js'));

// Use --toolkit for the palette, --design for the full design, or --contrast to also correct text.
const contrast = process.argv.includes('--contrast');
const design = contrast || process.argv.includes('--design');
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
    const row = frame.locator('.object').first();
    await row.click();
    const selected = frame.locator('.object[aria-pressed="true"]');
    const border = () => selected.evaluate(node => getComputedStyle(node).borderTopColor);
    const nameColor = () => selected.locator('.object-name').evaluate(node => getComputedStyle(node).color);
    const violet = 'rgb(105, 62, 236)';
    const accent = dark ? 'rgb(0, 91, 112)' : 'rgb(0, 205, 171)';
    assert.equal(await border(), design ? accent : violet);
    await selected.press('Tab');
    await frame.page().keyboard.press('Shift+Tab');
    const focus = await selected.evaluate(node => {
        const style = getComputedStyle(node);
        return [node.matches(':focus-visible'), style.outlineStyle, style.outlineColor, style.boxShadow];
    });
    assert.equal(focus[0], true);
    if (mode === 'tile') {
        const ring = await frame.evaluate(color => {
            const probe = document.createElement('span');
            probe.style.boxShadow = `0 0 0 2px color-mix(in srgb, ${color} 42%, transparent)`;
            document.body.append(probe);
            const value = getComputedStyle(probe).boxShadow;
            probe.remove();
            return value;
        }, design ? accent : violet);
        assert.equal(focus[3], ring);
    } else {
        assert.equal(focus[1], 'solid');
        assert.equal(focus[2], design ? accent : violet);
    }
    if (design && mode === 'ipsview') {
        const expected = dark ? 'rgb(234, 242, 249)' : contrast ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)';
        assert.equal(await nameColor(), expected);
        assert.equal(await frame.locator(filter).evaluate(node => getComputedStyle(node).color), expected);
        assert.equal(await read('.object[aria-pressed="true"]'), accent);
    }
    if (mode === 'tile') {
        if (design) {
            assert.equal(await nameColor(), dark ? 'rgb(234, 242, 249)' : 'rgb(25, 55, 84)');
            await frame.evaluate(() => window.handleMessage({
                type: 'visu-toolkit-status', colors: {'--visu-toolkit-violet': '#693EEC'},
                theme: {'--symc-background': '#111111', '--symc-text': '#222222', '--symc-accent': '#124578'},
                design: {accentColor: '#124578'}
            }));
            assert.equal(await border(), 'rgb(18, 69, 120)');
            assert.equal(await nameColor(), contrast ? 'rgb(255, 255, 255)' : 'rgb(34, 34, 34)');
            await frame.evaluate(() => window.handleMessage({
                type: 'visu-toolkit-status', colors: {'--visu-toolkit-violet': '#693EEC'},
                theme: {'--symc-background': '#123456', '--symc-radius-small': '0px'}, design: {borderRadius: 0}
            }));
            assert.equal(await border(), violet);
            assert.equal(await frame.locator('#openwoist').evaluate(node => node.style.getPropertyValue('--selected-text')), '');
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
        ...(design ? ['--design-fixture'] : []), ...(contrast ? ['--contrast-fixture'] : [])],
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
