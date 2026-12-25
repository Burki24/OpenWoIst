'use strict';

// Optional integration test. Provide Playwright and a sibling Symcon_ModuleHelper checkout.
const assert = require('node:assert/strict');
const path = require('node:path');
const helper = process.env.SYMCON_MODULE_HELPER || path.resolve(__dirname, '../../Symcon_ModuleHelper');
const run = require(path.join(helper, 'tests/map-browser.js'));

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
    php: ['tests/run.php', '--visualization-fixtures', '--tracker-fixture', '--zone-fixture', '--marker-appearance'],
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
