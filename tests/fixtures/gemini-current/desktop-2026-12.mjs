// Reduced structures observed on desktop, 2026-12-28 (UTC+8). All IDs, chat
// content and titles are invented. This is not a saved page or a session dump.
// The trees omit unrelated layout nodes. Only one overlay is open at a time.
import fixture from '../../helpers/gemini_fixture.js';

const { FixtureDocument, appendFixtureNode } = fixture;
const testId = value => ({ 'data-test-id': value });
const label = value => ({ 'aria-label': value });
const editorAttrs = { role: 'textbox', contenteditable: 'true' };

export function desktop({ page = 'chat', guest = false, zh = false, overlay = '', draft = false } = {}) {
    const paths = { chat: '/app', task: '/app', detail: '/app/sample', agent: '/agent',
        scheduled: '/scheduled', skills: '/customize/skills', library: '/library' };
    if (!Object.hasOwn(paths, page)) throw new Error('Unknown desktop fixture');
    const location = new URL(paths[page], 'https://gemini.google.com');
    if (zh) location.searchParams.set('hl', 'zh-CN');
    const document = new FixtureDocument({
        nodes: [{ key: 'body', tag: 'body', classes: ['dark-theme'] }]
    });
    function add(key, tag, parent, attrs = {}, text = '', classes = []) {
        return appendFixtureNode(document, { key, tag, attrs, text, classes }, parent);
    }
    add('main', 'main', 'body', {}, '', ['theme-host', 'dark-theme']);
    add('nav', 'bard-sidenav', 'main', { role: 'region' });
    if (!guest) {
        add('search', 'button', 'nav', label('Search chats'));
        add('scroll', 'div', 'nav', testId('overflow-container'), '', ['overflow-container']);
        for (const [key, path, title, marker] of [
            ['agent', '/agent', 'Agent'], ['new', '/app', 'New chat'],
            ['library', '/library', 'Library', 'library-side-nav-entry-button'],
            ['image', '/image', 'Images', 'images-side-nav-entry-button'],
            ['scheduled', '/scheduled', 'Scheduled'], ['students', '/students', 'Students', 'learn-side-nav-entry-button'],
            ['notebook', '/notebooks/create', 'New notebook', 'new-notebook-button']
        ]) {
            add(key + '-row', 'gem-nav-list-item', 'scroll', marker ? testId(marker) : {});
            add(key, 'a', key + '-row', { href: path, ...label(title) }, title);
        }
        add('list', 'conversations-list', 'scroll', testId('all-conversations'));
        add('row', 'gem-nav-list-item', 'list', { ...testId('conversation'), 'data-conversation-id': 'sample' });
        add('link', 'a', 'row', { href: '/app/sample' }, 'Sample');
        add('empty-badge', 'remy-goal-status-badge', 'row');
        add('actions', 'gem-icon-button', 'row', testId('actions-menu-button'));
        add('row-menu', 'button', 'actions', { ...label('More options for Sample'), 'aria-haspopup': 'menu' });
        add('settings', 'button', 'nav', label('Settings'));
    }

    if (page === 'agent') {
        add('agent-body', 'div', 'main', testId('chat-container'));
        add('agent-response', 'div', 'agent-body', testId('model-response'));
        add('editor', 'div', 'agent-body', { ...testId('prompt-input'), ...editorAttrs, ...label('Ask Gemini') });
    } else if (page === 'skills') {
        add('skills', 'button', 'main', { role: 'tab', 'aria-selected': 'true' }, 'Skills');
    } else if (page !== 'library') {
        const task = page === 'task';
        add('container', 'input-container', 'main');
        add('area', 'input-area-v2', 'container');
        add('inner', 'div', 'area', testId('textarea-inner'));
        add('wrapper', 'div', 'inner', testId('textarea-wrapper'));
        add('rich', 'rich-textarea', 'wrapper');
        add('editor', 'div', 'rich', {
            ...editorAttrs, ...label(zh ? '为 Gemini 输入提示' : 'Enter a prompt for Gemini')
        }, draft ? 'x' : '', ['ql-editor']);
        if (page === 'scheduled') {
            add('plan', 'div', 'main', testId('pane-plan-textarea'));
        } else {
            add('upload', 'button', 'area', label(zh ? '上传和工具' : 'Upload & tools'));
            add('trailing', 'div', 'area', {}, '', ['trailing-actions-wrapper']);
            add('switch', 'bard-mode-switcher', 'trailing');
            add('picker', 'button', 'switch', { ...testId('bard-mode-menu-button'), 'aria-expanded': overlay === 'models' });
            add('model', 'span', 'picker', {}, guest ? (zh ? '自动' : 'Auto') : 'Helium', ['picker-primary-text']);
            if (!task && !guest) add('level', 'span', 'picker', {}, 'High', ['picker-secondary-text']);
            if (draft) {
                add('send-root', 'div', 'trailing', testId('send-button-container'));
                add('send-host', 'gem-icon-button', 'send-root', {}, '', ['send-button', 'submit']);
                add('send', 'button', 'send-host', label(zh ? '发送' : 'Send message'));
            }
            if (page !== 'detail') {
                add('segments', 'gem-segmented-button-row', 'container', { role: 'group' });
                add('chat-mode', 'button', 'segments', { 'aria-pressed': !task }, zh ? '对话' : 'Chat');
                add('task-mode', 'button', 'segments', { 'aria-pressed': task }, zh ? '任务' : 'Task');
                if (!guest) {
                    add('temporary', 'div', 'main', testId('temp-chat-button-container'));
                    add('temporary-trigger', 'button', 'temporary', label('Turn on temporary chat'));
                }
            }
        }
    }
    if (page === 'detail') {
        add('header', 'gem-icon-button', 'main');
        add('header-button', 'button', 'header', label('Open menu for conversation actions'));
        add('heading', 'h1', 'main', {}, 'Conversation with Gemini', ['cdk-visually-hidden']);
        add('history', 'infinite-scroller', 'main', testId('chat-history-container'));
        add('pair', 'div', 'history', { id: 'sample-turn' }, '', ['conversation-container']);
        add('question', 'user-query', 'pair');
        add('query-text', 'div', 'question', {}, 'Sample question', ['query-text']);
        add('answer', 'model-response', 'pair');
        add('response', 'response-container', 'answer', {}, 'Sample answer');
    }
    if (overlay) {
        add('portal', 'div', 'body', {}, '', ['cdk-overlay-pane']);
        add('menu', 'gem-menu', 'portal', { role: 'menu', ...(overlay === 'models' ? testId('gem-mode-menu') : {}) });
        if (overlay === 'models') {
            const titles = zh ? ['自动', '日常帮助', '更深入的分析', '代码和复杂工作']
                : ['Auto', 'Everyday help', 'Deeper analysis', 'Code & complex work'];
            const names = [zh ? '根据需求调整回答' : 'Adapts to your needs', 'Helium', 'Neon', 'Carbon'];
            const indices = guest ? [0, 1, 2, 3] : page === 'task' ? [1, 2] : [0, 1, 2];
            for (const i of indices) {
                const key = 'choice-' + i;
                const locked = guest && i > 0;
                add(key, 'gem-menu-item', 'menu', {
                    ...testId('bard-mode-option-fixture-' + i), role: 'menuitemradio',
                    'aria-disabled': locked, 'aria-checked': i === (guest ? 0 : 1),
                    'data-active': i === indices[0], ...(locked ? {} : { 'data-mode-id': 'fixture-' + i })
                });
                add(key + '-label', 'span', key, {}, titles[i], ['label']);
                add(key + '-sub', 'div', key, {}, names[i], ['sublabel']);
            }
            if (!guest && page === 'chat') {
                add('levels', 'gem-menu-item', 'menu', { role: 'menuitem', 'aria-haspopup': 'true' }, 'Thinking level');
            }
            if (guest) add('login', 'gem-menu-item', 'menu', testId('mode-picker-sign-in-button'), zh ? '登录' : 'Sign in');
        } else if (overlay === 'settings') {
            add('usage', 'gem-menu-item', 'menu', { ...testId('desktop-usage-metrics-button'), role: 'menuitem' }, 'Usage limits');
        } else if (overlay === 'conversation') {
            add('pdf', 'gem-menu-item', 'menu', { ...testId('download-pdf-button'), role: 'menuitem' }, 'Download PDF');
            add('delete', 'gem-menu-item', 'menu', { ...testId('delete-button'), role: 'menuitem' }, 'Delete');
        } else throw new Error('Unknown desktop overlay');
    }
    return { document, location, window: { document, location, innerWidth: guest ? 1280 : 1352, innerHeight: guest ? 720 : 624 } };
}
