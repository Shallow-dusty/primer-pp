// Called immediately before teardown, including after the asynchronous import.
export function canSwap(doc, adapter, counter, queue, bulk, archive, model) {
    if (doc.hidden) return false;
    const editor = adapter.getInputEditor();
    if (editor && String(editor.value ?? editor.textContent).trim()) return false;
    if (adapter.isResponsePending() || counter._cidPoller || model._switching) return false;
    if (queue._activeRun || queue._timer !== null) return false;
    if (queue._session && queue.data.items.some(item => item.status === 'queued')) return false;
    if (bulk._deleting || bulk._selected.size || archive._bulkExporting ||
        archive._bulkSelected.size || archive._archiveFeature?.restoreRunning) return false;
    if (doc.querySelector('#primer-dialog-portal [role="dialog"], .gc-tour-tooltip, #gc-export-menu, [aria-modal="true"]')) return false;
    if (doc.activeElement?.closest('#gemini-monitor-panel-v7 input, #gemini-monitor-panel-v7 textarea, #gemini-monitor-panel-v7 select')) return false;
    // A blurred annotation, filter or collection rename can still contain input.
    for (const field of doc.querySelectorAll('#g-details-pane :is(input,textarea)')) {
        if (field.value && !['checkbox', 'radio', 'number', 'color', 'range'].includes(field.type)) return false;
    }
    return true;
}

export function restorePanel(doc, panel, counter, saved) {
    counter.state.viewMode = saved.view;
    panel.update();
    if (!saved.expanded) return;
    panel._activeTab = saved.tab;
    if (!counter.state.isExpanded) panel.toggleDetails();
    else panel.renderDetailsPane();
    const pane = doc.getElementById('g-details-pane');
    if (pane) pane.scrollTop = saved.scroll;
}
