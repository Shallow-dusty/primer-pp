import '../content.js';
import { createUpdater } from './updater.js';
import { GLOBAL_KEYS, PANEL_ID } from '../../../constants.js';

const labels = {
    ready: ['DEV', '本地调试 · 代码保存后自动更新', 'Local development · updates on save'],
    waiting: ['DEV …', '操作中，空闲后更新', 'Waiting until idle'],
    failed: ['DEV !', '更新未成功，检查本地构建', 'Update failed. Check the local build'],
    reload: ['DEV ↻', '加载器或清单已改动，请重载扩展并刷新页面', 'Reload the extension and refresh the tab']
};

export function renderStatus(doc, state, revision, locale = doc.documentElement.lang) {
    if (state === 'conflict') return;
    const panel = doc.getElementById(PANEL_ID);
    const row = panel?.querySelector('#g-model-row');
    if (!row) return;
    const [caption, zh, en] = labels[state];
    const title = (String(locale).startsWith('zh') ? zh : en) + ' · ' + revision.slice(0, 8);
    let label = row.querySelector('[data-primer-dev-label]');
    if (panel.dataset.primerBuild === revision && panel.dataset.primerDev === state && label?.title === title) return;
    panel.dataset.primerBuild = revision;
    panel.dataset.primerDev = state;
    if (!label) {
        label = doc.createElement('span');
        label.setAttribute('data-primer-dev-label', '');
        label.style.cssText = 'font:600 10px/16px system-ui;color:var(--text-sub);white-space:nowrap;letter-spacing:.3px';
        row.appendChild(label);
    }
    label.textContent = caption;
    label.title = title;
    label.setAttribute('aria-label', title);
}

export async function watchLocal(host, shell, importModule) {
    const doc = host.document;
    const runtime = host.chrome.runtime;
    if (host.__primerLocalSession) return;
    host.__primerLocalSession = true;
    const styles = new Set();
    const addStyle = host.GM_addStyle;
    host.GM_addStyle = css => {
        const style = addStyle(css);
        styles.add(style);
        return style;
    };
    const updater = createUpdater({
        shell,
        async read() {
            const response = await host.fetch(runtime.getURL('revision.json'), { cache: 'no-store' });
            if (!response.ok) throw new Error('Local build marker is unavailable');
            return response.json();
        },
        load: revision => importModule(runtime.getURL('app-' + revision + '.js')),
        canStart: () => !doc.getElementById(PANEL_ID),
        flush: () => host.__flushGMPolyfill(),
        async waitForPanel() {
            for (let i = 0; i < 120; i++) {
                if (doc.getElementById(PANEL_ID)) return;
                await new Promise(resolve => host.setTimeout(resolve, 100));
            }
            throw new Error('Panel failed to mount');
        },
        clean() {
            for (const style of styles) style.remove();
            styles.clear();
        },
        report(state, revision) {
            if (revision) renderStatus(doc, state, revision, host.GM_getValue(GLOBAL_KEYS.LOCALE, host.navigator.language));
        },
        warn: error => host.console.warn('[Primer++ Dev]', error.message)
    });
    function tick() {
        if (!runtime.id) {
            host.clearInterval(timer);
            doc.removeEventListener('visibilitychange', tick);
            updater.stop();
            return;
        }
        if (!doc.hidden) return updater.check();
    }
    const timer = host.setInterval(tick, 1800);
    doc.addEventListener('visibilitychange', tick);
    return tick();
}
