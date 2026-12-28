// Each call to the generated create() factory receives a fresh set of module
// singletons. The isolated-world storage adapter stays alive across swaps.
export { startPrimer, stopPrimer } from '../../../main.js';
import { GeminiAdapter } from '../../../adapters/gemini.js';
import { CounterModule } from '../../../modules/counter.js';
import { MessageQueueModule } from '../../../modules/message_queue.js';
import { BatchDeleteModule } from '../../../modules/batch_delete.js';
import { ExportModule } from '../../../modules/export.js';
import { DefaultModelModule } from '../../../modules/default_model.js';
import { PanelUI } from '../../../panel_ui.js';
import { canSwap, restorePanel } from './safety.js';

export function safeToReplace() {
    return canSwap(document, GeminiAdapter, CounterModule, MessageQueueModule,
        BatchDeleteModule, ExportModule, DefaultModelModule);
}

export function capturePanel() {
    return {
        expanded: CounterModule.state.isExpanded,
        tab: PanelUI._activeTab,
        view: CounterModule.state.viewMode,
        scroll: document.getElementById('g-details-pane')?.scrollTop || 0
    };
}

export function restore(saved) {
    restorePanel(document, PanelUI, CounterModule, saved);
}
