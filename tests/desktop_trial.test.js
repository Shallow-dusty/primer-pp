// Regression cases reduced from the desktop Gemini UI. No network or account storage.
const { before, afterEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createFakeDom } = require('./helpers/fake_dom.js');
const { appendFixtureNode } = require('./helpers/gemini_fixture.js');
require('./helpers/browser_locale.js');

let desktop, adapter, watch, counter, stableId, delivery, facade, recipe;
before(async () => {
    ({ desktop } = await import('./fixtures/gemini-current/desktop-2026-12.mjs'));
    ({ GeminiAdapter: adapter } = await import('../src/adapters/gemini.js'));
    ({ watchDesktopSurface: watch } = await import('../src/app/desktop_surface.js'));
    ({ legacyCounterMetrics: counter } = await import('../src/features/insights/legacy_counter_metrics.js'));
    ({ stableMessageId: stableId } = await import('../src/adapters/gemini/transcript.js'));
    ({ createLegacyQueueDelivery: delivery } = await import('../src/features/message_queue/legacy_adapters.js'));
    ({ LegacyMessageQueueFacade: facade } = await import('../src/features/message_queue/legacy_facade.js'));
    ({ LegacyRecipeComposerController: recipe } = await import('../src/features/recipes/legacy_composer_controller.js'));
});
const saved = new Map();
function assign(values) {
    for (const [key, value] of Object.entries(values)) {
        if (!saved.has(key)) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
}
afterEach(() => {
    for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
    }
    saved.clear();
});
function mount(options) {
    const page = desktop(options);
    assign(page);
    return page.document.nodes;
}

describe('Gemini desktop integration', () => {
    it('keeps standalone labels available and the queue interval tied to the active language', async () => {
        const { createBatchDeleteModule } = await import('../src/modules/batch_delete.js');
        const { createQuoteReplyModule } = await import('../src/modules/quote_reply.js');
        const { FoldersCompatibilityModule } = await import('../src/modules/folders.js');
        const { MessageQueueModule } = await import('../src/modules/message_queue.js');
        const { NativeUI } = await import('../src/native_ui.js');
        const bulk = createBatchDeleteModule();
        assert.match(bulk.name, /Bulk Lifecycle/);
        assert.match(bulk.description, /archive/);
        assert.match(createQuoteReplyModule().description, /quote selected/);
        assert.ok(new FoldersCompatibilityModule().description);
        const initial = NativeUI.getLocale();
        try {
            NativeUI.setLocale('zh-CN');
            assert.equal(MessageQueueModule.labels.sendInterval, '发送间隔');
            NativeUI.setLocale('en');
            assert.equal(MessageQueueModule.labels.sendInterval, 'Send interval');
        } finally {
            NativeUI.setLocale(initial);
        }
    });

    it('localizes every search control and count without restarting the index', async () => {
        const { localizedSearchMessages } = await import('../src/features/search_navigator/messages_zh.js');
        const { DEFAULT_MESSAGES, textMessage } = await import('../src/features/search_navigator/view_contracts.js');
        let chinese = true;
        const labels = localizedSearchMessages((zh, en) => chinese ? zh : en);
        assert.deepEqual(Object.keys(labels), Object.keys(DEFAULT_MESSAGES));
        for (const key of Object.keys(labels)) {
            assert.ok(textMessage(labels, key, 2, 3));
        }
        assert.equal(labels.indexReady(2, 3), '已索引 2 个本地对话，共 3 条消息。');
        assert.equal(labels.quote(), '引用');
        chinese = false;
        assert.equal(labels.quote(), 'Quote');
        assert.equal(labels.results(1), '1 local result.');
    });

    it('restricts bulk actions to rendered, ordinary rows with an action menu', () => {
        const nodes = mount({});
        const list = nodes.get('list');
        const link = nodes.get('link');
        list.getClientRects = link.getClientRects = () => [{}];
        assert.equal(adapter.isBulkListReady(), true);
        const ids = () => adapter.scanSidebarChatLinks({forBulk:true}).map(row => row.id);
        appendFixtureNode(document, {key:'outside',tag:'a',attrs:{href:'/app/unrelated'}},'main');
        assert.deepEqual(ids(), ['sample']);
        link.getClientRects = () => [];
        assert.deepEqual(ids(), []);
        assert.equal(adapter.scanSidebarChatLinks().length, 1);
        link.getClientRects = () => [{}];
        appendFixtureNode(document, {key:'task-state',tag:'span'}, 'empty-badge');
        assert.deepEqual(ids(), []);
        list.getClientRects = () => [];
        assert.equal(adapter.isBulkListReady(), false);
        const plain = mount({});
        plain.get('link').getClientRects = () => [{}];
        plain.get('row').children = [plain.get('link')];
        assert.deepEqual(ids(), []);
        plain.get('row')._attributes.delete('data-test-id');
        assert.deepEqual(ids(), []);
        plain.get('list')._attributes.delete('data-test-id');
        assert.deepEqual(ids(), []);
        assert.equal(adapter.isBulkListReady(), false);
    });

    it('binds a delete action to one expanded trigger, then requires one explicit enabled delete button', () => {
        const nodes = mount({page:'detail',overlay:'conversation'});
        const trigger = nodes.get('row-menu');
        const action = nodes.get('delete');
        assert.equal(adapter.getDeleteMenuItem(trigger), null);
        trigger._attributes.set('aria-controls','owned');
        assert.equal(adapter.getDeleteMenuItem(trigger), null);
        trigger._attributes.set('aria-expanded','true');
        document.getElementById = () => null;
        assert.equal(adapter.getDeleteMenuItem(trigger), null);
        document.getElementById = id => id==='owned' && nodes.get('menu');
        assert.equal(adapter.getDeleteMenuItem(trigger), action);
        action.disabled = true;
        assert.equal(adapter.getDeleteMenuItem(trigger),null);
        action.disabled = false;
        action._attributes.set('aria-disabled','true');
        assert.equal(adapter.getDeleteMenuItem(trigger),null);
        action._attributes.delete('aria-disabled');
        appendFixtureNode(document,{key:'dup-delete',tag:'button',attrs:{role:'menuitem','data-test-id':'delete-button'}},'menu');
        assert.equal(adapter.getDeleteMenuItem(trigger),null);
        const dialog = appendFixtureNode(document,{key:'dialog',tag:'mat-dialog-container',attrs:{role:'dialog'}});
        const button = appendFixtureNode(document,{key:'ok',tag:'button',text:'Confirm'},'dialog');
        assert.equal(adapter.getDialogConfirmButton(dialog,true),null);
        button.textContent='Delete';
        assert.equal(adapter.getDialogConfirmButton(dialog,true),button);
        button.disabled=true;
        assert.equal(adapter.getDialogConfirmButton(dialog,true),null);
        button.disabled=false;
        button._attributes.set('aria-disabled','true');
        assert.equal(adapter.getDialogConfirmButton(dialog,true),null);
        button._attributes.delete('aria-disabled');
        appendFixtureNode(document,{key:'dup-confirm',tag:'button',text:'删除'},'dialog');
        assert.equal(adapter.getDialogConfirmButton(dialog,true),null);
    });

    it('notifies other tools once per change to the collection filter', async () => {
        const {CollectionsSidebarView} = await import('../src/features/collections/sidebar_view.js');
        const updates = [];
        const view = new CollectionsSidebarView({
            document:{defaultView:{Event,dispatchEvent:e=>updates.push(e.type)}}
        });
        view._reportFilter('option');
        view._reportFilter('option');
        view._reportFilter(null);
        assert.deepEqual(updates,['primer:visible-chats','primer:visible-chats']);
    });

    it('distinguishes a completed Chat from tasks, inactive rows and incomplete surfaces', () => {
        const nodes = mount({page:'detail'});
        assert.deepEqual([...adapter.getKnownChatIds()], ['sample']);
        assert.equal(adapter.composerSurface(), 'Unverified');
        const link = nodes.get('link');
        link._attributes.set('aria-current','page');
        link._attributes.set('aria-label','Sample title');
        assert.equal(adapter.getChatTitleText(), 'Sample title');
        assert.equal(adapter.composerSurface(), 'Unverified');
        const content = appendFixtureNode(document,{key:'content',tag:'chat-window-content'},'main');
        const history = nodes.get('history');
        history.parentElement.children = history.parentElement.children.filter(child => child !== history);
        history.parentElement = content;
        content.children.push(history);
        assert.equal(adapter.composerSurface(), 'Chat');
        appendFixtureNode(document,{key:'active-badge',tag:'span'},'empty-badge');
        assert.equal(adapter.composerSurface(), 'Unverified');
        link._attributes.delete('aria-label');
        assert.notEqual(adapter.getChatTitleText(), 'Sample title');
        link._attributes.set('aria-label','Wrong row');
        link._attributes.set('href','/app/somewhere-else');
        assert.notEqual(adapter.getChatTitleText(), 'Wrong row');
        assert.equal(adapter.composerSurface(), 'Unverified');
    });

    it('exports only the visible prompt lines and response body, excluding repeated accessibility and action text', () => {
        const nodes = mount({page:'detail'});
        const line = (key, text) => appendFixtureNode(document,{key,tag:'p',text,classes:['query-text-line']},'query-text');
        nodes.get('query-text')._text = 'You said duplicated prompt';
        line('l1','First');
        line('l2','Second');
        nodes.get('response')._text = 'Gemini said';
        appendFixtureNode(document,{key:'body-text',tag:'model-response-content',text:'Answer'},'response');
        appendFixtureNode(document,{key:'actions',tag:'message-actions',text:'First Second'},'response');
        assert.deepEqual(adapter.getCurrentConversationMessages().map(m=>m.text), ['First\nSecond','Answer']);
    });

    it('applies width only to native reading columns and removes the stylesheet on cleanup', async () => {
        const {createUiTweaksAdapter} = await import('../src/modules/ui_tweaks.js');
        const {createDomPreferencesSurface} = await import('../src/features/preferences/dom_surface.js');
        const nodes = mount({page:'chat'});
        nodes.get('area').getBoundingClientRect = () => ({width:660});
        const port = createUiTweaksAdapter(adapter);
        assert.equal(port.getInputArea(),nodes.get('area'));
        const chatTarget = port.getChatWidthTarget();
        const dom = createFakeDom();
        assign(dom);
        const ui = createDomPreferencesSurface();
        const remove = ui.applyWidths({chatTarget,chatWidth:900});
        assert.match(document.head.textContent,/900px/);
        assert.doesNotMatch(document.head.textContent,/textarea/);
        remove();
        assert.equal(document.head.textContent,'');
    });

    it('reads the checked radio, localized Auto, strength and disabled choices independently', () => {
        const metrics = { ...counter, MODEL_CONFIG: {}, _deps: {adapter} };
        const nodes = mount({overlay:'models'});
        assert.equal(metrics.getModelBadge().label, 'Helium · High');
        assert.equal(adapter.getModelMenuOptions().find(o => o.active).key, 'helium');
        assert.deepEqual(adapter.getModelMenuOptions().map(o => o.key), ['auto','helium','neon']);
        nodes.get('level').textContent = 'preview';
        assert.equal(metrics.getModelBadge().label, 'Helium');
        nodes.get('model').textContent = 'unavailable';
        nodes.get('choice-1')._attributes.set('aria-checked','false');
        assert.equal(metrics.getModelBadge().label, '—');
        assert.equal(counter.getModelBadge.call({ detectModel: () => 'future-model' }).label, '—');
        mount({guest:true,zh:true,overlay:'models',draft:true});
        assert.equal(metrics.getModelBadge().label, 'Auto');
        assert.equal(adapter.findModelMenuItem('carbon'), null);
        assert.equal(adapter.getSendButton().key, 'send');
        mount({page:'task'});
        assert.equal(adapter.readThinkingLevel(), '');
        assert.equal(metrics.getModelBadge().label, 'Helium');
        mount({page:'skills'});
        const native = adapter.getCapabilityProbeReport().nativeCapabilities;
        assert.equal(native.find(x=>x.id==='skills').quality, 'available');
    });

    it('uses the input container and requires unambiguous Chat selection', () => {
        for (const [page, expected] of [['agent','Agent'],['scheduled','Scheduled'],['task','Task']]) {
            mount({page});
            assert.equal(adapter.getActiveToolMode().label, expected);
        }
        const nodes = mount({guest:true, zh:true});
        const rect = { width:660, height:64 };
        nodes.get('area').getBoundingClientRect = () => rect;
        const controls = adapter.desktopControls();
        assert.ok(adapter.matchesInputAreaMutation({
            type:'childList', target:nodes.get('main'), addedNodes:[nodes.get('container')]
        }));
        assert.ok(adapter.matchesInputAreaMutation({
            type:'attributes', attributeName:'aria-pressed', target:nodes.get('task-mode')
        }));
        assert.equal(adapter.matchesInputAreaMutation({ type:'childList', target:nodes.get('main') }), false);
        assert.equal(controls.bar, nodes.get('container'));
        assert.equal(controls.bounds, rect);
        assert.equal(controls.mode, 'Chat');
        assert.equal(adapter.getActiveToolMode().active, false);
        nodes.get('chat-mode')._attributes.set('aria-pressed','false');
        assert.equal(adapter.composerSurface(), 'Unverified');
        nodes.get('task-mode')._attributes.set('aria-pressed','true');
        nodes.get('chat-mode').textContent = '';
        assert.equal(adapter.composerSurface(), 'Unverified');
        nodes.get('chat-mode').textContent = 'Chat';
        nodes.get('task-mode').textContent = 'Experimental';
        assert.equal(adapter.composerSurface(), 'Unverified');
        mount({page:'library'});
        assert.equal(adapter.desktopControls().bounds, undefined);
    });

    it('leaves other text fields, send controls and non-Chat drafts alone', async () => {
        const { createUiTweaksAdapter } = await import('../src/modules/ui_tweaks.js');
        const { insertComposerText } = await import('../src/features/search_navigator/composer_quote.js');
        const { createCurrentChatExportController } = await import('../src/features/portable_archive/current_chat_export_controller.js');
        const nodes = mount({draft:true});
        const port = createUiTweaksAdapter(adapter);
        const notes = appendFixtureNode(document, {key:'notes', tag:'textarea'}, 'main');
        const otherSend = appendFixtureNode(document, {key:'unrelated', tag:'button', attrs:{'aria-label':'Send'}}, 'main');
        const editor = nodes.get('editor');
        assert.equal(port.isInsideInputEditor(notes), false);
        assert.equal(port.isInsideInputEditor(editor), true);
        const line = appendFixtureNode(document, {key:'line',tag:'p'}, 'editor');
        editor.contains = node => node === line;
        assert.equal(port.isInsideInputEditor(line), true);
        assert.equal(adapter.getClosestSendButton(otherSend), null);
        assert.equal(adapter.getClosestSendButton(nodes.get('send')), nodes.get('send'));
        const task = mount({page:'task', draft:true});
        assert.equal(port.isInsideInputEditor(task.get('editor')), false);
        assert.equal(port.getInputArea(), null);
        assert.equal(insertComposerText({adapter}, 'packet'), false);
        const archive = createCurrentChatExportController({usage:{getGeminiAdapter: () => adapter}});
        assert.equal(archive.insertTextIntoEditor('archive'), false);
        assert.equal(task.get('editor').textContent, 'x');
    });

    it('pauses before staging over a draft or sending during generation', () => {
        const { evaluateQueueSafety } = require('../lib/message_queue_tools.js');
        const nodes = mount({draft:true});
        const queue = delivery({adapter, environment:{}});
        assert.match(evaluateQueueSafety(queue.inspect()).reason, /draft/);
        const editor = nodes.get('editor');
        assert.equal(queue.stage('unsafe').ok, false);
        assert.equal(editor.textContent, 'x');
        const commit = queue.prepareCommit();
        appendFixtureNode(document, {key:'stop', tag:'button',attrs:{'data-test-id':'stop-button'}}, 'area');
        assert.match(evaluateQueueSafety(queue.inspect()).reason, /responding/);
        assert.equal(queue.stage('unsafe').ok, false);
        assert.equal(queue.verifyStage({editor,text:'x'}).ok, false);
        assert.equal(commit(), false);
        mount({page:'library'});
        assert.equal(adapter.isResponsePending(), false);
    });

    it('does not clear drafts, expand recipes or click after Task is selected', () => {
        const nodes = mount({draft:true});
        const queue = delivery({ adapter, environment: {} });
        const send = nodes.get('send');
        let clicks = 0;
        send.click = () => { clicks++; };
        const captured = queue.prepareCommit();
        const editor = nodes.get('editor');
        nodes.get('chat-mode')._attributes.set('aria-pressed','false');
        nodes.get('task-mode')._attributes.set('aria-pressed','true');
        assert.equal(queue.verifyStage({editor,text:'x'}).ok, false);
        assert.equal(captured(), false);
        assert.equal(clicks, 0);
        assert.equal(facade.prototype.queueCurrentInput.call({adapter}), false);
        let handler;
        editor.addEventListener = (_type, fn) => { handler = fn; };
        const recipes = new recipe({adapter});
        assert.equal(recipes.insertText('sample'), false);
        recipes.bindSlashExpansion();
        handler({key:'Tab'});
        assert.equal(editor.textContent,'x');
        nodes.get('task-mode')._attributes.set('aria-pressed','false');
        nodes.get('chat-mode')._attributes.set('aria-pressed','true');
        send._attributes.set('aria-disabled','true');
        assert.equal(captured(), false);
    });

    it('derives distinct turn locators and refuses ambiguous, generated or incomplete pairs', () => {
        const nodes = mount({page:'detail'});
        const question = nodes.get('question');
        const answer = nodes.get('answer');
        assert.notEqual(stableId(question), stableId(answer));
        const address = adapter.getMessageLocatorForNode(answer);
        assert.ok(address.messageId);
        assert.equal(adapter.hasMessageLocator({...address,ordinal:500}, {requireStable:true}), true);
        assert.equal(stableId({parentElement:nodes.get('pair'),ownerDocument:document}),null);
        appendFixtureNode(document,{key:'twin',tag:'div',classes:['conversation-container'],attrs:{id:'sample-turn'}},'history');
        assert.equal(stableId(answer),null);
        for (const id of ['tmp','ng-123456','turn-123']) {
            nodes.get('pair').id = id;
            assert.equal(stableId(question),null);
        }
        const fresh = mount({page:'detail'});
        appendFixtureNode(document,{key:'second',tag:'model-response'},'pair');
        assert.equal(stableId(fresh.get('question')),null);
        appendFixtureNode(document,{key:'alternate',tag:'user-query'},'pair');
        assert.equal(stableId(fresh.get('answer')),null);
    });

    it('reacts to a new mode, keeps details reachable, respects drag and tears down observers', () => {
        const {document,window} = createFakeDom();
        let redraw,disposed,observerCount=0,task=false,bar={},box={width:660,height:64,right:1150,top:280,bottom:344};
        class Observer { observe(){observerCount++;} disconnect(){} }
        assign({
            document,window,innerWidth:1352,innerHeight:624,MutationObserver:Observer,ResizeObserver:Observer,
            requestAnimationFrame(fn){redraw=fn;return 1;},cancelAnimationFrame(){redraw=null;}
        });
        const make = (tag,id,parent) => {
            const el=document.createElement(tag);
            el.id=id; parent.appendChild(el);return el;
        };
        const panel=make('section','panel',document.body);
        panel.offsetWidth=200;
        panel.style.left='auto';
        const head=make('header','title',panel);
        head.offsetHeight=53;
        make('button','g-details-toggle',head);
        const details=make('section','g-details-pane',panel);
        details.setAttribute('aria-hidden','false');
        details.offsetTop=231;
        const button=make('button','gc-queue-native',document.body);
        const surface={
            desktopControls:()=>({bounds:box,mode:task?'Task':'Chat',bar}),
            detectModelKey:()=> 'helium',readThinkingLevel:()=> 'High'
        };
        const tick=()=>{window.dispatchEvent({type:'resize'});window.dispatchEvent({type:'resize'});redraw();};
        let notify;
        const wiring = {
            syncModel() {},
            subscribeSurface(callback) {
                notify = callback;
                return () => { notify = null; };
            }
        };
        watch({defer(fn){disposed=fn;}},surface,wiring,{update(){}},'panel');
        assert.equal(panel.style.right,'1px');
        assert.equal(panel.style.maxHeight,'548px');
        assert.equal(panel.scrollTop,0);
        globalThis.innerWidth=1280;task=true;tick();
        assert.equal(panel.style.maxHeight,'250px');
        assert.ok(panel.scrollTop>0);
        assert.equal(button.disabled,true);
        task=false;globalThis.innerWidth=390;box={width:358,height:80,right:374,top:752,bottom:832};tick();
        assert.equal(panel.style.right,'12px');assert.equal(button.disabled,false);
        // A pending resize can briefly leave a measured 200px box on a smaller viewport.
        globalThis.innerWidth=212;tick();
        assert.equal(panel.style.right,'12px');
        assert.equal(panel.style.top,'64px');
        globalThis.innerWidth=1920;tick();
        assert.equal(panel.style.right,'220px');
        globalThis.innerWidth=1024;
        box={width:900,right:955,height:80,top:80,bottom:160};tick();
        assert.equal(panel.style.top,'172px');
        box.bottom=500;tick();
        box.width=0;tick();
        box.width=900;box.height=0;tick();
        box=null;bar=null;tick();
        panel.scrollHeight=236;
        panel.style.left='33px';tick();
        assert.equal(panel.style.left,'33px');
        panel.style.left = '800px';
        panel.style.top = '124px';
        tick();
        assert.equal(panel.style.left, '800px');
        globalThis.innerWidth = 390;
        tick();
        assert.equal(panel.style.left, 'auto');
        assert.equal(panel.style.right, '12px');
        globalThis.innerWidth = 1024;
        globalThis.innerHeight = 320;
        tick();
        assert.equal(panel.style.left, 'auto');
        globalThis.innerHeight = 624;
        tick();
        assert.equal(panel.style.left, '800px');
        assert.equal(panel.style.top, '124px');
        assert.equal(panel.style.maxHeight, '500px');
        assert.equal(panel.style.right, 'auto');
        panel.remove();tick();
        const replacement = make('section','panel',document.body);
        replacement.offsetWidth = 200;
        const before = observerCount;
        notify();
        redraw();
        assert.ok(observerCount > before);
        assert.equal(replacement.style.right, '220px');
        bar = {};
        box = { width: 660, height: 64, right: 790, top: 260, bottom: 324 };
        task = true;
        notify();
        redraw();
        assert.equal(replacement.style.right, '17px');
        assert.equal(button.disabled, true);
        assert.ok(observerCount>0);
        disposed();
        assert.equal(notify, null);
        assert.equal(redraw,null);
        assert.equal(window.listenerCount('resize'),0);
    });
});
