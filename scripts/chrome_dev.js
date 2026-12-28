'use strict';

// Development is an independent unpacked extension. Never write the tracked
// userscript, the regular Chrome folder or the cross-browser package here.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { buildSync } = require('esbuild');
const {
    readSourceContract, validateExtension, createStagedArtifact, cleanupArtifacts, commitArtifacts
} = require('./build_core');

const ROOT = path.join(__dirname, '..');
const DEV = 'src/platforms/extension/dev';
const FORMAT = 'primer-local/1';

function digest(...parts) {
    const hash = createHash('sha256');
    for (const part of parts) hash.update(part).update('\0');
    return hash.digest('hex');
}

function bundle(rootDir, entry, extra = {}) {
    return buildSync({
        absWorkingDir: rootDir,
        entryPoints: [entry],
        format: 'iife',
        charset: 'utf8',
        target: 'es2022',
        bundle: true,
        write: false,
        logLevel: 'silent',
        legalComments: 'none',
        ...extra
    }).outputFiles[0].text;
}

function buildDev(rootDir = ROOT) {
    const { manifest, version } = readSourceContract(rootDir);
    const source = path.join(rootDir, 'src/platforms/extension');
    const outputDir = path.join(rootDir, 'dist', 'chrome-dev');
    const marker = path.join(outputDir, 'revision.json');
    if (fs.existsSync(outputDir) && (!fs.existsSync(marker) || JSON.parse(fs.readFileSync(marker)).format !== FORMAT)) {
        throw new Error('Refusing to replace an unrecognized dist/chrome-dev directory');
    }
    manifest.name += ' (Local Dev)';
    delete manifest.browser_specific_settings;
    delete manifest.background.scripts;
    manifest.web_accessible_resources = [{
        resources: ['revision.json', 'app-*.js'],
        matches: ['https://gemini.google.com/*']
    }];

    // Importing an updated file must not start it before teardown succeeds.
    // This exported factory also lets the last working build start again.
    const app = bundle(rootDir, DEV + '/app.js', {
        globalName: 'primerApplicationCode',
        banner: { js: 'export function create() {' },
        footer: { js: 'return primerApplicationCode;\n}' }
    });
    const revision = digest(app);
    const loader = bundle(rootDir, DEV + '/entry.js', { globalName: 'primerDevLoader' });
    const background = bundle(rootDir, 'src/platforms/extension/background.js');
    const manifestText = JSON.stringify(manifest, null, 2) + '\n';
    const icons = Object.values(manifest.icons).map(file => [file, fs.readFileSync(path.join(source, file))]);
    const shell = digest(loader, background, manifestText, ...icons.map(([, bytes]) => bytes));
    const stamp = { format: FORMAT, revision, shell };
    const stage = createStagedArtifact(outputDir, 'directory', fs);
    try {
        const write = (filename, data) => fs.writeFileSync(path.join(stage.stagedPath, filename), data);
        fs.mkdirSync(path.join(stage.stagedPath, 'icons'));
        for (const [file, bytes] of icons) write(file, bytes);
        write('manifest.json', manifestText);
        write('background.js', background);
        write('content.js', [
            '(async () => {',
            'if (globalThis.__primerLocalSession) return;',
            loader,
            'await globalThis.__initGMPolyfill();',
            '// --- Main Application ---',
            'await primerDevLoader.watchLocal(globalThis, "' + shell + '", url => import(url));',
            '})();'
        ].join('\n'));
        write('app-' + revision + '.js', app);
        write('revision.json', JSON.stringify(stamp) + '\n');
        validateExtension(stage.stagedPath, version, fs, true);
        commitArtifacts([stage]);
    } finally {
        cleanupArtifacts([stage], fs);
    }
    return { ...stamp, outputDir };
}

function sourceStamp(dirs) {
    const data = [];
    for (const dir of dirs) {
        for (const name of fs.readdirSync(dir, { recursive: true }).sort()) {
            const stat = fs.statSync(path.join(dir, name), { bigint: true });
            data.push(name, String(stat.mtimeNs), String(stat.size));
        }
    }
    return digest(...data);
}

function watchDev({ rootDir = ROOT, build = buildDev, watch = fs.watch, timers = globalThis, log = console } = {}) {
    const watchers = [];
    const dirs = ['src', 'lib'].map(dir => path.join(rootDir, dir));
    let timer;
    let polling;
    let closed = false;
    let previous;
    function rebuild() {
        try {
            const next = build(rootDir);
            if (previous?.shell !== next.shell || previous.revision !== next.revision) {
                log.log('[Primer++ Dev] ' + next.revision.slice(0, 8) + '  ' + next.outputDir);
                if (previous && previous.shell !== next.shell) {
                    log.log('Loader or manifest changed. Reload the unpacked extension and refresh Gemini.');
                }
            }
            previous = next;
        } catch (error) {
            log.error('[Primer++ Dev] Build failed. Keeping the previous build.\n' + error.message);
        }
    }
    function changed() {
        if (closed) return;
        timers.clearTimeout(timer);
        timer = timers.setTimeout(rebuild, 180);
    }
    function stop() {
        closed = true;
        timers.clearTimeout(timer);
        if (polling) timers.clearInterval(polling);
        for (const handle of watchers.splice(0)) handle.close();
    }
    function fallback(error) {
        if (polling || closed) return;
        for (const handle of watchers.splice(0)) handle.close();
        log.warn('[Primer++ Dev] ' + error.message + ' — using a local file scan every second.');
        let stamp;
        function scan() {
            // Editors may briefly remove a file while replacing it.
            try {
                const next = sourceStamp(dirs);
                if (next !== stamp) changed();
                stamp = next;
            } catch {
                stamp = null;
            }
        }
        polling = timers.setInterval(scan, 1000);
        scan();
    }
    try {
        for (const dir of dirs) {
            const watcher = watch(dir, { recursive: true }, changed);
            watcher.on('error', fallback);
            watchers.push(watcher);
        }
    } catch (error) {
        fallback(error);
    }
    rebuild();
    return stop;
}

if (require.main === module) {
    const rootDir = process.env.PRIMER_PP_BUILD_ROOT;
    if (process.argv.includes('--once')) {
        const { revision, outputDir } = buildDev(rootDir);
        console.log('[Primer++ Dev] ' + revision.slice(0, 8) + '  ' + outputDir);
    } else {
        const stop = watchDev({ rootDir });
        process.once('SIGINT', stop);
        process.once('SIGTERM', stop);
    }
}

module.exports = { buildDev, watchDev };
