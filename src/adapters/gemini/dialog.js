import { SELECTORS } from './selectors.js';
import { isPrimerOwnedNode } from './dom.js';

function hasAffirmativeLabel(element) {
    const text = (element.textContent || '').trim().toLowerCase();
    return text.includes('delete') || text.includes('删除') || text.includes('削除') || text.includes('삭제')
        || text.includes('confirm') || text.includes('确认') || text.includes('確認') || text.includes('확인');
}

export const dialogMethods = Object.freeze({
    getMenuPanel() {
        return document.querySelector(SELECTORS.MENU_PANEL);
    },

    getDeleteMenuItem(trigger) {
        if (trigger) {
            const id = trigger.getAttribute('aria-controls');
            if (!id || trigger.getAttribute('aria-expanded') !== 'true') return null;
            const menu = document.getElementById(id);
            if (menu?.getAttribute('role') !== 'menu') return null;
            const choices = menu.querySelectorAll('[role="menuitem"][data-test-id="delete-button"]');
            return choices.length === 1 && !choices[0].disabled && choices[0].getAttribute('aria-disabled') !== 'true'
                ? choices[0] : null;
        }
        const panel = this.getMenuPanel() || document;
        const current = panel.querySelector(SELECTORS.DELETE_BUTTON);
        if (current) return current;
        return Array.from(panel.querySelectorAll(SELECTORS.MENU_ITEM)).find(hasAffirmativeLabel) || null;
    },

    getConfirmDialog() {
        const dialogs = Array.from(document.querySelectorAll(SELECTORS.DIALOG));
        return dialogs.reverse().find(dialog =>
            !isPrimerOwnedNode(dialog) &&
            dialog.hidden !== true &&
            dialog.getAttribute?.('aria-hidden') !== 'true'
        ) || null;
    },

    getDialogConfirmButton(dialog, deleteOnly = false) {
        const root = dialog || this.getConfirmDialog();
        if (deleteOnly && root) {
            const buttons = Array.from(root.querySelectorAll('button')).filter(button =>
                !button.disabled && button.getAttribute('aria-disabled') !== 'true' &&
                /^(delete( chat)?|删除(对话)?|刪除(對話)?|削除|삭제)$/iu.test(button.textContent.trim())
            );
            return buttons.length === 1 ? buttons[0] : null;
        }
        return root
            ? (Array.from(root.querySelectorAll(SELECTORS.DIALOG_CONFIRM_BTNS)).find(hasAffirmativeLabel) || null)
            : null;
    }
});
