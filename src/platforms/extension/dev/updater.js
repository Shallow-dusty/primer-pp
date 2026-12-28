const checksum = /^[a-f0-9]{64}$/;

// The marker can only select a packaged file by its build hash. Never accept
// URLs, source code or reload requests from the host page.
export function validateRevision(value) {
    if (value?.format !== 'primer-local/1' || typeof value.revision !== 'string' ||
        typeof value.shell !== 'string' || !checksum.test(value.revision) || !checksum.test(value.shell)) {
        throw new Error('Invalid local build marker');
    }
    return value;
}

export function createUpdater({ shell, read, load, canStart, flush, waitForPanel, clean, report, warn }) {
    let active = null;
    let pending = null;
    let rejected = null;
    let stopped = false;

    function status(state) {
        report(state, active?.revision);
        return state;
    }

    async function start(create, revision, saved) {
        let app;
        try {
            app = create();
            await app.startPrimer();
            await waitForPanel();
            if (saved) app.restore(saved);
            return { app, revision, create };
        } catch (error) {
            try { await app?.stopPrimer('Failed development build'); }
            finally { clean(); }
            throw error;
        }
    }

    async function update() {
        const next = validateRevision(await read());
        if (next.shell !== shell) return status('reload');
        if (active?.revision === next.revision) {
            rejected = null;
            return status('ready');
        }
        if (rejected === next.revision) return status('failed');
        if (!active && !canStart()) return status('conflict');
        if (active && !active.app.safeToReplace()) return status('waiting');

        // Load first. Syntax or file errors leave the active build untouched.
        const { create } = await load(next.revision);
        if (typeof create !== 'function') throw new Error('Invalid local build');
        const previous = active;
        if (previous) await flush();
        const latest = validateRevision(await read());
        if (latest.shell !== shell || latest.revision !== next.revision || stopped) return status('waiting');
        if (previous ? !previous.app.safeToReplace() : !canStart()) return status('waiting');
        const saved = previous?.app.capturePanel();
        if (previous) {
            // Do not start a second application if teardown cannot finish.
            try { await previous.app.stopPrimer('Local code change'); }
            catch (error) {
                stopped = true;
                throw error;
            }
            active = null;
            clean();
        }

        try {
            active = await start(create, next.revision, saved);
            rejected = null;
            return status('ready');
        } catch (error) {
            rejected = next.revision;
            warn(error);
            if (previous && canStart()) active = await start(previous.create, previous.revision, saved);
            return status('failed');
        }
    }

    function check() {
        if (stopped) return Promise.resolve('stopped');
        if (!pending) {
            pending = update().catch(error => {
                warn(error);
                return status('failed');
            }).finally(() => { pending = null; });
        }
        return pending;
    }

    return { check, stop() { stopped = true; } };
}
