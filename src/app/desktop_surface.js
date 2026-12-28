// Prefer the free space next to Gemini's composer, then the area above it.
// A manually dragged panel keeps its saved coordinates.
function fitPanel(panel, bounds) {
    const width = panel.offsetWidth;
    let right = 220;
    let top = 20;
    let bottom = innerHeight - 12;
    if (innerWidth < width + 232) {
        right = 12;
        top = 64;
    }
    if (bounds && bounds.width > 0 && bounds.height > 0) {
        const spare = innerWidth - bounds.right - width;
        if (spare >= 2) {
            right = Math.min(220, Math.floor(spare / 2));
            if (right < 156) top = 64;
        } else if (bounds.top >= 148) {
            bottom = Math.min(bottom, Math.floor(bounds.top) - 10);
            if (innerWidth - width - right < 12) right = 12;
        } else if (innerHeight - bounds.bottom >= 160) {
            top = Math.max(top, Math.ceil(bounds.bottom) + 12);
        }
    }
    const maxHeight = Math.max(92, bottom - top);
    for (const [key, value] of Object.entries({ right, top, maxHeight })) {
        if (panel.style[key] !== value + 'px') panel.style[key] = value + 'px';
    }
    return { right, top, maxHeight };
}

export function watchDesktopSurface(scope, adapter, wiring, ui, panelId) {
    let pending = 0;
    let context = '';
    let watchedPanel = null;
    let watchedBar = null;
    let fitSignature = '';
    let manual = null;

    function schedule() {
        if (!pending) pending = requestAnimationFrame(sync);
    }

    const observer = new MutationObserver(schedule);
    const resize = new ResizeObserver(schedule);

    // The shared DOM watcher also notifies us when Gemini mounts a completely
    // new input container or the panel guard reconstructs the shell.
    function observe(panel, bar) {
        observer.disconnect();
        resize.disconnect();
        if (watchedPanel !== panel) manual = null;
        watchedBar = bar;
        watchedPanel = panel;
        fitSignature = '';
        if (bar) {
            observer.observe(bar, {
                childList: true, subtree: true, attributes: true,
                attributeFilter: ['aria-pressed', 'aria-expanded', 'aria-checked', 'aria-label']
            });
            resize.observe(bar);
        }
        resize.observe(panel);
        const toggle = panel.querySelector('#g-details-toggle');
        if (toggle) observer.observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
    }

    function sync() {
        pending = 0;
        const panel = document.getElementById(panelId);
        if (!panel) return;
        const { bounds, mode, bar } = adapter.desktopControls();
        if (bar !== watchedBar || panel !== watchedPanel) observe(panel, bar);
        const signature = [mode, adapter.detectModelKey(), adapter.readThinkingLevel()].join('/');
        if (signature !== context) {
            context = signature;
            wiring.syncModel();
            ui.update();
        }
        const disabled = mode !== 'Chat';
        for (const id of ['gc-queue-native', 'gc-vault-native']) {
            const button = document.getElementById(id);
            if (button && button.disabled !== disabled) button.disabled = disabled;
        }
        // Keep the user's drag coordinates in memory while a narrower window
        // temporarily needs automatic placement. Never persist that fallback.
        const { style } = panel;
        if (style.left && style.left !== 'auto') manual = { left: style.left, top: style.top };
        if (manual) {
            const x = parseFloat(manual.left);
            const y = parseFloat(manual.top);
            const available = innerHeight - y;
            if (x >= 0 && x + panel.offsetWidth <= innerWidth && y >= 0 && available >= Math.min(panel.scrollHeight, 236)) {
                Object.assign(style, manual, { right: 'auto', maxHeight: available + 'px' });
                return;
            }
            style.left = 'auto';
        }
        const { top, right, maxHeight } = fitPanel(panel, bounds);
        const details = panel.querySelector('#g-details-pane');
        const open = details?.getAttribute('aria-hidden') === 'false';
        const fit = [open, maxHeight, top, right].join('/');
        if (fit === fitSignature) return;
        fitSignature = fit;
        panel.scrollTop = open && maxHeight < 390
            ? Math.max(0, details.offsetTop - panel.querySelector('header').offsetHeight - 4)
            : 0;
    }

    const unsubscribe = wiring.subscribeSurface(schedule);
    window.addEventListener('resize', schedule);
    scope.defer(() => {
        unsubscribe();
        cancelAnimationFrame(pending);
        observer.disconnect();
        resize.disconnect();
        window.removeEventListener('resize', schedule);
    }, 'Desktop panel positioning');
    sync();
}
