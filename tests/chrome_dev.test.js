const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { createFakeDom, FakeEvent } = require('./helpers/fake_dom.js');

let createUpdater, validateRevision, canSwap, restorePanel, watchLocal, renderStatus;
before(async () => {
    ({ createUpdater, validateRevision } = await import('../src/platforms/extension/dev/updater.js'));
    ({ canSwap, restorePanel } = await import('../src/platforms/extension/dev/safety.js'));
    ({ watchLocal, renderStatus } = await import('../src/platforms/extension/dev/entry.js'));
});

const shell = '0'.repeat(64);
const build = tag => ({ format: 'primer-local/1', shell, revision: tag.repeat(64) });

function fixture() {
    const events = [];
    const state = { marker: build('a'), blocked: false, panel: false, events };
    const create = id => () => ({
        async startPrimer() {
            events.push('start-' + id);
            if (state.broken === id) throw new Error('startup');
            assert.equal(state.panel, false);
            state.panel = true;
        },
        async stopPrimer() {
            events.push('stop-' + id);
            if (state.stopFailure) throw new Error('teardown');
            state.panel = false;
        },
        safeToReplace() { return !state.blocked; },
        capturePanel() { return { tab: 'stats', scroll: 31 }; },
        restore(saved) {
            assert.deepEqual(saved, { tab: 'stats', scroll: 31 });
            events.push('restore-' + id);
        }
    });
    state.options = {
        shell,
        read: async () => state.marker,
        load: async revision => {
            const id = revision[0];
            events.push('load-' + id);
            return { create: create(id) };
        },
        canStart: () => !state.panel,
        flush: async () => { events.push('flush'); },
        waitForPanel: async () => assert.ok(state.panel),
        clean: () => events.push('styles-removed'),
        report: (status, revision) => { state.status = status; state.active = revision; },
        warn: error => events.push('error-' + error.message)
    };
    return state;
}

describe('local development application swaps', () => {
    it('accepts only local revision markers with plain hashes', () => {
        assert.deepEqual(validateRevision(build('a')), build('a'));
        for (const bad of [undefined, { ...build('a'), shell: '' }, build('/'), build('F'),
            { ...build('a'), revision: [build('a').revision] }, { ...build('a'), shell: [shell] },
            { ...build('a'), revision: '../x.js' }]) {
            assert.throws(() => validateRevision(bad), /marker/);
        }
    });

    it('serializes updates, keeps the session intact while busy, and restores the tool', async () => {
        const f = fixture();
        const watcher = createUpdater(f.options);
        const first = watcher.check();
        assert.equal(watcher.check(), first);
        assert.equal(await first, 'ready');
        assert.equal(await watcher.check(), 'ready');
        f.blocked = true;
        f.marker = build('b');
        assert.equal(await watcher.check(), 'waiting');
        assert.deepEqual(f.events, ['load-a', 'start-a']);
        f.blocked = false;
        assert.equal(await watcher.check(), 'ready');
        assert.deepEqual(f.events, ['load-a', 'start-a', 'load-b', 'flush', 'stop-a', 'styles-removed', 'start-b', 'restore-b']);
        assert.equal(f.active, build('b').revision);
        f.marker = { ...build('c'), shell: '1'.repeat(64) };
        assert.equal(await watcher.check(), 'reload');
        assert.equal(f.active, build('b').revision);
        watcher.stop();
        assert.equal(await watcher.check(), 'stopped');
    });

    it('refuses stale builds and rechecks for drafts that arrive during import or storage flush', async () => {
        for (const mutation of ['busy', 'revision', 'shell', 'stop']) {
            const f = fixture();
            let updater;
            f.options.flush = async () => {
                if (mutation === 'busy') f.blocked = true;
                if (mutation === 'revision') f.marker = build('c');
                if (mutation === 'shell') f.marker.shell = '3'.repeat(64);
                if (mutation === 'stop') updater.stop();
            };
            updater = createUpdater(f.options);
            await updater.check();
            f.marker = build('b');
            assert.equal(await updater.check(), 'waiting');
            assert.equal(f.active, build('a').revision);
            assert.equal(f.events.includes('stop-a'), false);
        }
    });

    it('defers to other Primer++ instances and tolerates a panel appearing mid-load', async () => {
        const f = fixture();
        f.panel = true;
        const guard = createUpdater(f.options);
        assert.equal(await guard.check(), 'conflict');
        f.panel = false;
        const updater = createUpdater({
            ...f.options, load: revision => { f.panel = true; return f.options.load(revision); }
        });
        assert.equal(await updater.check(), 'waiting');
        assert.deepEqual(f.events, ['load-a']);
    });

    it('rolls back a failed activation once and accepts a later fix', async () => {
        const f = fixture();
        const updater = createUpdater(f.options);
        await updater.check();
        f.broken = 'b';
        f.marker = build('b');
        assert.equal(await updater.check(), 'failed');
        assert.deepEqual(f.events.slice(-5), ['stop-b', 'styles-removed', 'error-startup', 'start-a', 'restore-a']);
        assert.equal(f.active, build('a').revision);
        const prior = f.events.length;
        assert.equal(await updater.check(), 'failed');
        assert.equal(f.events.length, prior);
        f.marker = build('c');
        assert.equal(await updater.check(), 'ready');
        assert.equal(f.active, build('c').revision);
    });

    it('does not lose an old build to an unreadable package or storage failure', async () => {
        const f = fixture();
        const updater = createUpdater({ ...f.options,
            load: async id => id === build('b').revision ? {} : f.options.load(id),
            flush: async () => { throw new Error('storage'); }
        });
        await updater.check();
        for (const tag of ['b', 'c']) {
            f.marker = build(tag);
            assert.equal(await updater.check(), 'failed');
            assert.equal(f.active, build('a').revision);
            assert.ok(f.panel);
        }
        assert.ok(!f.events.includes('stop-a'));
    });

    it('isolates startup failures and suspends after a failed teardown', async () => {
        const f = fixture();
        f.broken = 'a';
        const updater = createUpdater(f.options);
        assert.equal(await updater.check(), 'failed');
        assert.equal(f.active, undefined);
        f.marker = build('b');
        assert.equal(await updater.check(), 'ready');
        f.stopFailure = true;
        f.marker = build('c');
        assert.equal(await updater.check(), 'failed');
        assert.equal(await updater.check(), 'stopped');
        assert.equal(f.events.includes('start-c'), false);
        const badFactory = createUpdater({ ...f.options, canStart: () => true,
            load: () => ({ create() { throw new Error('broken'); } }) });
        assert.equal(await badFactory.check(), 'failed');
    });
});

describe('safe local development boundaries', () => {
    it('preserves drafts, live sends, pending chat IDs, selections, archive work and dialogs', () => {
        const doc = { querySelector: () => null, querySelectorAll: () => [], activeElement: null };
        const adapter = { getInputEditor: () => null, isResponsePending: () => false };
        const inputs = [doc, adapter, {}, { _timer: null }, { _selected: new Set() }, { _bulkSelected: new Set() }, {}];
        const check = () => canSwap(...inputs);
        assert.equal(check(), true);
        for (const [index, values] of [
            [1, { getInputEditor: () => ({ value: 'draft' }) }],
            [1, { getInputEditor: () => ({ textContent: 'rich text' }) }],
            [1, { isResponsePending: () => true }], [2, { _cidPoller: 7 }], [6, { _switching: true }],
            [3, { _activeRun: {} }], [3, { _timer: 0 }], [0, { hidden: true }],
            [3, { _session: {}, data: { items: [{ status: 'queued' }] } }],
            [4, { _deleting: true }], [4, { _selected: new Set(['id']) }],
            [5, { _bulkExporting: true }], [5, { _bulkSelected: new Set(['id']) }],
            [5, { _archiveFeature: { restoreRunning: true } }],
            [0, { querySelector: () => ({}) }], [0, { activeElement: { closest: () => true } }],
            [0, { querySelectorAll: () => [{ value: 'note', type: 'text' }] }]
        ]) {
            const before = inputs[index];
            inputs[index] = { ...before, ...values };
            assert.equal(check(), false, Object.keys(values)[0]);
            inputs[index] = before;
        }
        doc.querySelectorAll = () => [{ type: 'number', value: '25' }, { type: 'text', value: '' }];
        inputs[3] = { _timer: null, _session: {}, data: { items: [{ status: 'sent' }] } };
        assert.equal(check(), true);
    });

    it('restores view mode and scroll without stealing editor focus', () => {
        const events = [];
        const counter = { state: {} };
        const pane = {};
        const panel = {
            update() { events.push('update'); }, toggleDetails() { events.push('toggle'); },
            renderDetailsPane() { events.push('render'); }
        };
        const doc = { getElementById: () => pane };
        const saved = { expanded: false, tab: 'folders', view: 'chat', scroll: 90 };
        restorePanel(doc, panel, counter, saved);
        saved.expanded = true;
        restorePanel(doc, panel, counter, saved);
        assert.equal(panel._activeTab, 'folders');
        assert.equal(counter.state.viewMode, 'chat');
        assert.equal(pane.scrollTop, 90);
        counter.state.isExpanded = true;
        restorePanel({ getElementById: () => null }, panel, counter, saved);
        assert.deepEqual(events, ['update', 'update', 'toggle', 'update', 'render']);
    });
});

function developmentPage() {
    const { document: doc } = createFakeDom();
    doc.documentElement.lang = 'zh-CN';
    const state = { doc, marker: build('a'), loads: [], warnings: [], styles: [], reads: 0 };
    state.mount = () => {
        const panel = doc.createElement('section');
        panel.id = 'gemini-monitor-panel-v7';
        const row = doc.createElement('div');
        row.id = 'g-model-row';
        panel.appendChild(row);
        doc.body.appendChild(panel);
        state.row = row;
        state.panel = panel;
        return panel;
    };
    state.host = {
        document: doc,
        navigator: { language: 'en-US' },
        GM_getValue: (key, fallback) => key === 'gemini_locale' ? 'zh-CN' : fallback,
        chrome: { runtime: { id: 'dev', getURL: path => 'chrome-extension://dev/' + path } },
        fetch: async (url, options) => {
            assert.equal(url, 'chrome-extension://dev/revision.json');
            assert.equal(options.cache, 'no-store');
            state.reads++;
            return { ok: !state.missing, json: () => state.marker };
        },
        setInterval(callback, delay) { assert.ok(delay >= 1000); state.poll = callback; return 14; },
        clearInterval(id) { assert.equal(id, 14); state.poll = null; },
        setTimeout(callback) { if (state.delayed) { state.delayed = false; state.mount(); } callback(); },
        __flushGMPolyfill() { state.flushed = true; },
        GM_addStyle() {
            const node = doc.createElement('style');
            doc.head.appendChild(node);
            state.styles.push(node);
            return node;
        },
        console: { warn: (...values) => state.warnings.push(values) }
    };
    state.load = async url => {
        state.loads.push(url);
        return { create: () => ({
            startPrimer() {
                state.host.GM_addStyle('test');
                if (!state.delayed && !state.timeout) state.mount();
            },
            stopPrimer() { state.panel?.remove(); },
            safeToReplace: () => true,
            capturePanel: () => ({}),
            restore() {}
        }) };
    };
    return state;
}

describe('local extension bootstrap', () => {
    it('keeps a single badge and labels a replacement row in the selected locale', () => {
        const f = developmentPage();
        const id = f.marker.revision;
        renderStatus(f.doc, 'ready', id);
        f.mount();
        renderStatus(f.doc, 'conflict', id);
        assert.equal(f.row.children.length, 0);
        renderStatus(f.doc, 'ready', id);
        renderStatus(f.doc, 'ready', id);
        assert.equal(f.row.children.length, 1);
        assert.equal(f.row.textContent, 'DEV');
        assert.match(f.row.firstChild.title, /本地调试/);
        f.row.firstChild.remove();
        renderStatus(f.doc, 'ready', id);
        assert.equal(f.row.children.length, 1);
        f.doc.documentElement.lang = 'en';
        renderStatus(f.doc, 'waiting', id);
        assert.match(f.row.firstChild.title, /Waiting/);
        renderStatus(f.doc, 'reload', id);
        assert.match(f.row.firstChild.title, /Reload/);
        assert.equal(f.panel.dataset.primerBuild, id);
    });

    it('loads only packaged code, skips hidden tabs and disposes old styles and listeners', async () => {
        const f = developmentPage();
        f.delayed = true;
        assert.equal(await watchLocal(f.host, shell, f.load), 'ready');
        assert.equal(await watchLocal(f.host, shell, f.load), undefined);
        assert.equal(f.doc.listenerCount('visibilitychange'), 1);
        assert.equal(f.doc.head.children.length, 1);
        assert.match(f.row.firstChild.title, /本地调试/);
        assert.equal(f.loads[0], 'chrome-extension://dev/app-' + f.marker.revision + '.js');
        f.doc.hidden = true;
        const reads = f.reads;
        f.doc.dispatchEvent(new FakeEvent('visibilitychange'));
        assert.equal(f.reads, reads);
        f.doc.hidden = false;
        f.missing = true;
        assert.equal(await f.poll(), 'failed');
        assert.equal(f.warnings.length, 1);
        f.missing = false;
        f.marker = build('c');
        assert.equal(await f.poll(), 'ready');
        assert.equal(f.loads.length, 2);
        assert.ok(f.flushed);
        assert.equal(f.panel.dataset.primerBuild, f.marker.revision);
        assert.equal(f.doc.head.children.length, 1);
        assert.equal(f.styles[0].isConnected, false);
        f.host.chrome.runtime.id = null;
        await f.poll();
        assert.equal(f.doc.listenerCount('visibilitychange'), 0);
        assert.equal(f.poll, null);
    });

    it('does not create duplicate panels and cleans up an incomplete startup', async () => {
        const f = developmentPage();
        f.mount();
        assert.equal(await watchLocal(f.host, shell, f.load), 'conflict');
        assert.equal(f.loads.length, 0);
        f.panel.remove();
        f.timeout = true;
        assert.equal(await f.poll(), 'failed');
        assert.equal(f.doc.head.children.length, 0);
        assert.match(f.warnings.at(-1)[1], /failed to mount/);
    });
});
