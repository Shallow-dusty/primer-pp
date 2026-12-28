import { GLOBAL_KEYS, PANEL_ID } from './constants.js';
import { Core } from './core.js';
import { NativeUI } from './native_ui.js';
import { createTourController } from './ui/shell/tour_controller.js';

const STEPS = Object.freeze([
    { sel: `#${PANEL_ID}`, zh: '拖动顶部栏可以移动常驻统计面板。', en: 'Drag the header to move this panel.' },
    { sel: '#g-user-capsule', zh: '这里显示正在查看的账号。展开详情可切换本机记录。', en: 'This is the account in view. Open details to switch local profiles.' },
    { sel: '#g-big-display', zh: '默认显示今天在本机发送的消息数。展开详情还可以查看当前对话和累计统计。', en: 'The count starts with messages sent here today. Open details for chat and lifetime totals.' },
    { sel: '#g-model-badge', zh: '这里显示 Gemini 当前选择的模型和可见的思考强度。', en: 'See the selected Gemini model and its thinking level when available.' },
    { sel: '#g-quota-wrap', zh: '进度条按本机每日目标计算。点击「用量」查看 Gemini 官方用量。', en: 'The bar tracks your local daily goal. Select Usage to see usage reported by Gemini.' },
    { sel: '#g-action-btn', zh: '重置前请核对统计范围。重置只会清除对应的本机统计。', en: 'Check which count is selected before resetting it. Reset only affects local statistics.' },
    { sel: '#g-details-toggle', zh: '在这里展开详情。在「统计」底部打开设置，按需启用其他工具。', en: 'Open details here. Find Settings at the bottom of Statistics to enable more tools.' }
]);

let storagePort = null;

function configurePorts(ports = {}) {
    if (!ports || typeof ports !== 'object' || Array.isArray(ports)) {
        throw new TypeError('Guided tour ports must be an object');
    }
    if (Object.hasOwn(ports, 'storage')) {
        const { storage } = ports;
        if (storage != null && (
            typeof storage !== 'object'
            || typeof storage.get !== 'function'
            || typeof storage.set !== 'function'
        )) throw new TypeError('Guided tour storage port requires get() and set()');
        storagePort = storage;
    }
    return Object.freeze({ storage: storagePort });
}

const controller = createTourController({
    steps: STEPS,
    ui: NativeUI,
    applyTheme: node => Core.applyTheme(node, Core.resolveTheme(Core.getTheme())),
    getDocument: () => document,
    getWindow: () => window,
    getComputedStyle: element => (
        typeof globalThis.getComputedStyle === 'function' ? globalThis.getComputedStyle(element) : null
    ),
    getRequestAnimationFrame: () => globalThis.requestAnimationFrame,
    getCancelAnimationFrame: () => globalThis.cancelAnimationFrame,
    schedule: (callback, delay) => globalThis.setTimeout(callback, delay),
    readSeen: () => storagePort?.get(GLOBAL_KEYS.TOUR_SEEN, false) ?? false,
    writeSeen: value => storagePort?.set(GLOBAL_KEYS.TOUR_SEEN, value)
});

controller.configurePorts = configurePorts;
export const GuidedTour = controller;
