import { getToolModeState } from '../../../lib/tool_mode_tools.js';
import { closestAny, firstMatch } from './dom.js';
import { SELECTORS } from './selectors.js';

function readToolModeState(element) {
    return getToolModeState({
        text: element.textContent || '',
        ariaLabel: element.getAttribute('aria-label') || '',
        ariaPressed: element.getAttribute('aria-pressed') || '',
        ariaCurrent: element.getAttribute('aria-current') || '',
        dataActive: element.getAttribute('data-active') || '',
        classList: Array.from(element.classList || [])
    });
}

function dispatchInput(element, text) {
    if (typeof element.dispatchEvent !== 'function') return;
    const view = element.ownerDocument?.defaultView || globalThis;
    const EventClass = view.InputEvent || view.Event;
    if (typeof EventClass !== 'function') return;
    element.dispatchEvent(new EventClass('input', {
        bubbles: true,
        inputType: 'insertText',
        data: text
    }));
}

export const composerMethods = Object.freeze({
    desktopControls() {
        const area = this.getInputEditor()?.closest('input-area-v2');
        return {area, bounds:area?.getBoundingClientRect(), mode:this.composerSurface(), bar:area?.closest('input-container')};
    },

    composerSurface() {
        if (globalThis.location?.pathname === '/agent') return 'Agent';
        if (globalThis.location?.pathname === '/scheduled') return 'Scheduled';
        const scope = this.getInputEditor()?.closest('input-container');
        const cells = Array.from(scope?.querySelectorAll('gem-segmented-button-row button[aria-pressed]') || []);
        if (!cells.length && this.getChatId()) {
            const current = this.scanSidebarChatLinks().find(row => row.id === this.getChatId()
                && row.element.getAttribute('aria-current') === 'page');
            const row = current?.element.closest(SELECTORS.CHAT_ROW_WRAPPER);
            // Existing conversations no longer include the Chat / Task switch.
            // Require a selected ordinary thread, its composer and a completed turn.
            if (row && !row.querySelector('remy-goal-status-badge *')
                && scope?.querySelector('input-area-v2 [data-test-id="bard-mode-menu-button"]')
                && document.querySelector('chat-window-content .conversation-container model-response')
                && !document.querySelector('chat-window [data-test-id="prompt-input"]')) return 'Chat';
        }
        const pressed = cells.filter(e => e.getAttribute('aria-pressed') === 'true');
        const kind = button => (button?.textContent || '').trim().toLowerCase();
        const chat = button => /^(chat|对话|對話|聊天)$/.test(kind(button));
        const task = button => /^(task|任务|任務)$/.test(kind(button));
        if (!this.isNewChatUrl() || cells.length !== 2 || pressed.length !== 1 || !cells.some(chat) || !cells.some(task)) return 'Unverified';
        return chat(pressed[0]) ? 'Chat' : 'Task';
    },

    getInputArea() {
        return firstMatch(document, SELECTORS.INPUT_AREA);
    },

    getInputEditor() {
        return firstMatch(document, SELECTORS.INPUT_EDITOR_CURRENT)
            || document.querySelector(SELECTORS.INPUT_EDITOR_BY_ARIA)
            || document.querySelector(SELECTORS.INPUT_EDITOR);
    },

    getInputTrailingActions() {
        return document.querySelector(SELECTORS.INPUT_TRAILING_ACTIONS);
    },

    getActiveToolMode() {
        const label = this.composerSurface();
        if (this.getInputEditor() && label !== 'Chat') return {active:true, label};
        const area = document.querySelector('input-area-v2') || this.getInputArea();
        if (!area) return { active: false, label: '' };
        for (const element of area.querySelectorAll(SELECTORS.TOOL_MODE_CANDIDATE)) {
            const state = readToolModeState(element);
            if (state.active) return state;
        }
        return { active: false, label: '' };
    },

    getVisibleToolModeEntries() {
        const entries = [];
        document.querySelectorAll(SELECTORS.TOOL_MODE_CANDIDATE).forEach((element, index) => {
            const state = readToolModeState(element);
            if (state.label) entries.push({ index, label: state.label, active: state.active });
        });
        return entries.slice(0, 20);
    },

    getSendButton() {
        const root = document.querySelector('input-area-v2') || document;
        const button = root.querySelector('[data-test-id="send-button-container"] gem-icon-button.send-button button') || firstMatch(root, SELECTORS.SEND_BUTTON);
        return this.isSendButtonElement(button) ? button : null;
    },

    isInsideInputEditor(target) {
        const editor = this.getInputEditor();
        return Boolean(editor && target && (editor === target || editor.contains?.(target)));
    },

    isResponsePending() {
        return Boolean(document.querySelector('input-area-v2')?.querySelector(SELECTORS.STOP_RESPONSE));
    },

    isSendButtonElement(button) {
        if (!button || button.disabled || button.getAttribute?.('aria-disabled') === 'true' || button.isConnected === false) return false;
        if (button.classList?.contains('send-button')) return true;
        const label = (button.getAttribute?.('aria-label') || '').trim();
        if (label === 'Send message' || label === 'Send' || /^send\s+(message|prompt)$/i.test(label)) return true;
        return label.includes('发送') || label.includes('送信') || label.includes('전송') || label.includes('보내기');
    },

    getClosestSendButton(target) {
        const button = closestAny(target, 'button');
        if (document.querySelector('input-area-v2') && button !== this.getSendButton()) return null;
        return this.isSendButtonElement(button) ? button : null;
    },

    insertComposerText(text, options = {}) {
        if (typeof text !== 'string' || text.length === 0) return false;
        const editor = this.getInputEditor();
        if (!editor) return false;
        editor.focus?.();

        if ('value' in editor) {
            const value = String(editor.value || '');
            const start = Number.isInteger(editor.selectionStart) ? editor.selectionStart : value.length;
            const end = Number.isInteger(editor.selectionEnd) ? editor.selectionEnd : start;
            editor.value = options.replace ? text : `${value.slice(0, start)}${text}${value.slice(end)}`;
        } else if (editor.isContentEditable || editor.getAttribute?.('contenteditable') === 'true') {
            const inserted = !options.replace && editor.ownerDocument?.execCommand?.('insertText', false, text);
            if (!inserted) editor.textContent = options.replace ? text : `${editor.textContent || ''}${text}`;
        } else {
            return false;
        }

        dispatchInput(editor, text);
        return true;
    }
});
