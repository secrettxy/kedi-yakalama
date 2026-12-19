const memoryStore = {};
let storageMode = 'memory';

function probeStorage(st) {
    try {
        if (!st) return false;
        const testKey = '__kedi_probe__';
        st.setItem(testKey, '1');
        st.removeItem(testKey);
        return true;
    } catch (_) {
        return false;
    }
}

(function detectStorageMode() {
    try {
        if (typeof window.localStorage !== 'undefined' && probeStorage(window.localStorage)) {
            storageMode = 'local';
            return;
        }
    } catch (_) {}
    try {
        if (typeof window.sessionStorage !== 'undefined' && probeStorage(window.sessionStorage)) {
            storageMode = 'session';
            return;
        }
    } catch (_) {}
    storageMode = 'memory';
})();

export const safeStorage = {
    getItem(key) {
        try {
            if (storageMode === 'local') return window.localStorage.getItem(key);
            if (storageMode === 'session') return window.sessionStorage.getItem(key);
        } catch (_) {}
        return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
    },
    setItem(key, val) {
        memoryStore[key] = String(val);
        try {
            if (storageMode === 'local') {
                window.localStorage.setItem(key, String(val));
                return true;
            }
            if (storageMode === 'session') {
                window.sessionStorage.setItem(key, String(val));
                return true;
            }
        } catch (_) {
            storageMode = 'memory';
        }
        return false;
    },
    removeItem(key) {
        delete memoryStore[key];
        try {
            if (storageMode === 'local') window.localStorage.removeItem(key);
            else if (storageMode === 'session') window.sessionStorage.removeItem(key);
        } catch (_) {}
    },
    isLocalActive() {
        return storageMode === 'local';
    }
};

export function encodeSaveCode(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'KEDI1:' + btoa(bin);
}

export function decodeSaveCode(raw) {
    const txt = (raw || '').trim();
    if (!txt) throw new Error('Boş kayıt kodu!');
    let jsonStr = '';
    if (txt.indexOf('KEDI1:') === 0) {
        const b64 = txt.slice(6).replace(/\s+/g, '');
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonStr = new TextDecoder().decode(bytes);
    } else {
        jsonStr = txt;
    }
    const data = JSON.parse(jsonStr);
    if (!data || typeof data !== 'object') throw new Error('Geçersiz kayıt formatı!');
    return data;
}

export function copyTextSafe(text) {
    let ok = false;
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            const p = navigator.clipboard.writeText(text);
            if (p && typeof p.catch === 'function') p.catch(() => {});
            ok = true;
        }
    } catch (_) {}
    try {
        const ta = document.getElementById('exportCodeBox');
        if (ta) {
            ta.value = text;
            ta.focus();
            ta.select();
            if (document.execCommand && document.execCommand('copy')) ok = true;
            ta.blur();
        }
    } catch (_) {}
    return ok;
}