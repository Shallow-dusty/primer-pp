export function watchDesktopSurface(scope, GeminiAdapter, watcherWiring, PanelUI, PANEL_ID) {
    let pending = 0, context = '', watched = null, fitSignature = '';
    const schedule = () => { if (!pending) pending = requestAnimationFrame(sync); };
    const observer = new MutationObserver(schedule);
    const resize = new ResizeObserver(schedule);
    function sync() {
        pending = 0;
        const p = document.getElementById(PANEL_ID);
        if (!p) return;
        const {bounds:b,mode,bar} = GeminiAdapter.desktopControls();
        if (bar !== watched) {
            observer.disconnect(); resize.disconnect();
            watched = bar;
            if (bar) {
                observer.observe(bar, {childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','aria-expanded','aria-checked','aria-label']});
                resize.observe(bar);
            }
            resize.observe(p);
            observer.observe(p.querySelector('#g-details-toggle'),{attributes:true,attributeFilter:['aria-expanded']});
        }
        const signature = [mode,GeminiAdapter.detectModelKey(),GeminiAdapter.readThinkingLevel()].join('/');
        if (signature !== context) {
            context = signature;
            watcherWiring.syncModel();
            PanelUI.update();
        }
        for (const id of ['gc-queue-native','gc-vault-native']) {
            const button = document.getElementById(id);
            if (button && button.disabled !== (mode !== 'Chat')) button.disabled = mode !== 'Chat';
        }
        if (p.style.left && p.style.left !== 'auto') return;
        const width = p.offsetWidth;
        let right = 220, top = 20, bottom = innerHeight - 12;
        if (innerWidth < width + 232) { right = 12; top = 64; }
        if (b && b.width > 0 && b.height > 0) {
            if (innerWidth - b.right >= width + 2) {
                right = Math.min(220, Math.max(1,Math.floor((innerWidth - b.right - width)/2)));
                if (right < 156) top = 64;
            } else if (b.top >= 148) {
                bottom = Math.min(bottom, Math.floor(b.top) - 10);
                if (innerWidth - width - right < 12) right=12;
            } else if (innerHeight - b.bottom >= 160) {
                top = Math.max(top, Math.ceil(b.bottom)+12);
            }
        }
        const cap = Math.max(92,bottom - top);
        const styles={right:right+'px', top:top+'px',maxHeight:cap+'px'};
        for(const [key,value] of Object.entries(styles)) if(p.style[key]!==value)p.style[key]=value;
        const d=p.querySelector('#g-details-pane');
        const open=d?.getAttribute('aria-hidden')==='false';
        const fit=[open,cap,top,right].join('/');
        if(fit!==fitSignature){
            fitSignature=fit;
            p.scrollTop=open && cap < 390 ? Math.max(0,d.offsetTop-p.querySelector('header').offsetHeight-4):0;
        }
    }
    window.addEventListener('resize',schedule);
    scope.defer(()=>{cancelAnimationFrame(pending);observer.disconnect();resize.disconnect();window.removeEventListener('resize',schedule)}, 'Desktop review');
    sync();
}
