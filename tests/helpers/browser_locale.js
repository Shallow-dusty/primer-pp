// NativeUI reads the host language at import time. Node 20 has no Navigator.
// Only supply the missing browser API in test workers that import that UI.
if (typeof globalThis.navigator === 'undefined') {
    Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { language: 'en-US' }
    });
}
