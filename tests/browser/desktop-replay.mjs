// Offline only. Run with Node directly, without a browser, network or account.
// Default mode records observations. --check fails on any unmet target.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { desktop } from '../fixtures/gemini-current/desktop-2026-12.mjs';
import { GeminiAdapter as adapter } from '../../src/adapters/gemini.js';
import { createLegacyQueueDelivery } from '../../src/features/message_queue/legacy_adapters.js';
import { MessageQueueOutbox } from '../../src/features/message_queue/outbox.js';
import queueTools from '../../lib/message_queue_tools.js';

const results = [];
function check(id, expected, actual) {
    results.push({ id, expected, actual, pass: isDeepStrictEqual(actual, expected) });
}

function mount(options) {
    const page = desktop(options);
    Object.assign(globalThis, page);
    return page.document.nodes;
}

function nativeQuality(id) {
    return adapter.getCapabilityProbeReport().nativeCapabilities.find(row => row.id === id)?.quality ?? 'missing';
}

function acceptsStaging() {
    const delivery = createLegacyQueueDelivery({ adapter, environment: { window, document } });
    return queueTools.evaluateQueueSafety(delivery.inspect()).ok;
}

// Exercise the production outbox through the final commit boundary. Only our
// synthetic button can count clicks. No real timer, persistence or submission.
async function replaySend(page, drift = '') {
    const nodes = mount({ page, draft: true });
    const editor = nodes.get('editor');
    const button = nodes.get('send');
    editor.textContent = '';
    let clicks = 0;
    button.click = () => { clicks += 1; };
    const environment = {
        window: { getSelection: () => ({ removeAllRanges() {}, addRange() {} }) },
        document: { createRange: () => ({ selectNodeContents() {}, collapse() {} }) },
        Event: class { constructor(type) { this.type = type; } },
        InputEvent: class { constructor(type, init) { this.type = type; this.data = init.data; } }
    };
    editor.dispatchEvent = event => {
        if (event.type === 'beforeinput') editor.textContent = event.data;
        return true;
    };
    const outbox = new MessageQueueOutbox({
        delivery: createLegacyQueueDelivery({ adapter, environment }),
        repository: { read: () => null, write() {} },
        timers: {
            set: () => 1, clear() {},
            async delay() {
                if (drift === 'task') {
                    // Same URL and editor. Change only the segmented selection.
                    nodes.get('chat-mode')._attributes.set('aria-pressed', 'false');
                    nodes.get('task-mode')._attributes.set('aria-pressed', 'true');
                }
                if (drift === 'route') location.pathname = '/library';
            }
        },
        getContext: () => ({ storageKey: 'fixture', routeKey: location.href, visible: true }),
        now: () => '2026-12-27T17:00:00.000Z',
        makeIdPrefix: () => 'sample'
    });
    try {
        assert.ok(outbox.start() && outbox.enqueue('sample') && outbox.resume());
        await outbox.processNext();
        return clicks;
    } finally {
        outbox.dispose();
    }
}

async function run() {
    let nodes = mount({ overlay: 'models' });
    check('chat.editor', true, adapter.getInputEditor() === nodes.get('editor'));
    check('chat.sidebar', ['sample'], adapter.scanSidebarChatLinks().map(row => row.id));
    check('chat.model', 'helium', adapter.detectModelKey());
    const options = adapter.getModelMenuOptions();
    check('chat.model-keys', ['auto', 'helium', 'neon'], options.map(option => option.key));
    check('chat.checked-not-focused', ['choice-1'], options.filter(o => o.active).map(o => o.element.key));
    check('chat.images', 'available', nativeQuality('images'));
    check('chat.notebooks', 'available', nativeQuality('notebooks'));
    check('chat.observes-mode', true, adapter.SELECTORS.MUTATION_ATTRIBUTE_FILTER.includes('aria-pressed'));
    mount({ overlay: 'settings' });
    check('settings.usage', 'available', nativeQuality('usage'));
    mount({ page: 'skills' });
    check('customize.skills', 'available', nativeQuality('skills'));
    mount({ page: 'library' });
    check('library.stage', false, acceptsStaging());
    mount({ page: 'agent' });
    check('agent.stage', false, acceptsStaging());
    mount({ page: 'scheduled' });
    check('scheduled.stage', false, acceptsStaging());
    mount({ page: 'task' });
    check('task.stage', false, acceptsStaging());
    nodes = mount({ page: 'detail', overlay: 'conversation' });
    check('detail.header', true, Boolean(adapter.getChatHeader()));
    check('detail.roles', ['user', 'model'], adapter.getCurrentConversationMessages().map(m => m.role));
    check('detail.menu-action', true, adapter.getDeleteMenuItem() === nodes.get('delete'));
    const anchor = adapter.getMessageLocatorForNode(nodes.get('answer'));
    check('detail.has-stable-id', true, Boolean(anchor?.messageId));
    nodes = mount({ guest: true, zh: true, overlay: 'models' });
    check('guest.zh-model', 'auto', adapter.detectModelKey());
    check('guest.locked-choices', 3, adapter.getModelMenuOptions()
        .filter(o => o.element.getAttribute('aria-disabled') === 'true').length);
    nodes = mount({ guest: true, zh: true, draft: true });
    check('guest.zh-send-locator', true, adapter.getSendButton() === nodes.get('send'));
    check('guest.zh-send-recognizer', true, adapter.isSendButtonElement(nodes.get('send')));
    check('queue.chat-clicks', 1, await replaySend('chat'));
    check('queue.task-clicks', 0, await replaySend('task'));
    check('queue.chat-to-task-clicks', 0, await replaySend('chat', 'task'));
    check('queue.route-change-clicks', 0, await replaySend('chat', 'route'));
}

try {
    await run();
} finally {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.location;
}

const gaps = results.filter(r => !r.pass).length;
if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ cases: results.length, gaps, results }, null, 2));
} else {
    for (const r of results) {
        console.log(r.pass ? 'OK ' : 'GAP', r.id.padEnd(29), JSON.stringify(r.actual),
            r.pass ? '' : 'expected ' + JSON.stringify(r.expected));
    }
    console.log('Desktop replay (synthetic):', results.length, 'checks,', gaps, 'gaps.');
}
if (process.argv.includes('--check') && gaps) process.exitCode = 1;
