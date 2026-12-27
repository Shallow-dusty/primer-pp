// Shared by the adapter contract tests and the offline desktop compatibility replay.
function splitTopLevel(value, separator) {
    const parts = [];
    let start = 0;
    let bracketDepth = 0;
    let quote = null;
    for (let index = 0; index < value.length; index += 1) {
        const char = value[index];
        if (quote) {
            if (char === quote && value[index - 1] !== '\\') quote = null;
            continue;
        }
        if (char === '"' || char === "'") {
            quote = char;
            continue;
        }
        if (char === '[') bracketDepth += 1;
        else if (char === ']') bracketDepth -= 1;
        else if (bracketDepth === 0 && separator(char)) {
            const part = value.slice(start, index).trim();
            if (part) parts.push(part);
            start = index + 1;
        }
    }
    const tail = value.slice(start).trim();
    if (tail) parts.push(tail);
    return parts;
}

function splitSelectorList(selector) {
    return splitTopLevel(selector, char => char === ',');
}

function splitDescendantSelector(selector) {
    return splitTopLevel(selector, char => /\s/.test(char));
}

function parseAttributeSelector(content) {
    const match = content.trim().match(
        /^([^\s~|^$*=\]]+)\s*(?:(\^=|\*=|=)\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))\s*(i)?)?$/i
    );
    if (!match) throw new Error(`Unsupported fixture selector attribute: [${content}]`);
    return {
        name: match[1],
        operator: match[2] || null,
        value: match[3] ?? match[4] ?? match[5] ?? null,
        insensitive: Boolean(match[6])
    };
}

function matchesCompound(element, selector) {
    let rest = selector.trim();
    const tag = rest.match(/^(\*|[a-zA-Z][\w-]*)/);
    if (tag) {
        if (tag[1] !== '*' && element.tagName !== tag[1].toUpperCase()) return false;
        rest = rest.slice(tag[0].length);
    }

    while (rest) {
        if (rest[0] === '.') {
            const token = rest.match(/^\.([\w-]+)/);
            if (!token || !element.classList.contains(token[1])) return false;
            rest = rest.slice(token[0].length);
            continue;
        }
        if (rest[0] === '#') {
            const token = rest.match(/^#([\w-]+)/);
            if (!token || element.id !== token[1]) return false;
            rest = rest.slice(token[0].length);
            continue;
        }
        if (rest[0] === '[') {
            const end = rest.indexOf(']');
            if (end === -1) return false;
            const attribute = parseAttributeSelector(rest.slice(1, end));
            const raw = element.getAttribute(attribute.name);
            if (raw == null) return false;
            if (attribute.operator) {
                let actual = raw;
                let expected = attribute.value;
                if (attribute.insensitive) {
                    actual = actual.toLowerCase();
                    expected = expected.toLowerCase();
                }
                if (attribute.operator === '=' && actual !== expected) return false;
                if (attribute.operator === '*=' && !actual.includes(expected)) return false;
                if (attribute.operator === '^=' && !actual.startsWith(expected)) return false;
            }
            rest = rest.slice(end + 1);
            continue;
        }
        throw new Error(`Unsupported fixture selector fragment: ${rest}`);
    }
    return true;
}

function matchesComplex(element, selector) {
    const parts = splitDescendantSelector(selector);
    if (parts.length === 0 || !matchesCompound(element, parts.at(-1))) return false;
    let ancestor = element.parentElement;
    for (let index = parts.length - 2; index >= 0; index -= 1) {
        while (ancestor && !matchesCompound(ancestor, parts[index])) ancestor = ancestor.parentElement;
        if (!ancestor) return false;
        ancestor = ancestor.parentElement;
    }
    return true;
}

function matchesSelector(element, selector) {
    return splitSelectorList(selector).some(candidate => matchesComplex(element, candidate));
}

class FixtureClassList {
    constructor(values = []) { this.values = new Set(values); }
    contains(value) { return this.values.has(value); }
    [Symbol.iterator]() { return this.values[Symbol.iterator](); }
}

class FixtureElement {
    constructor(definition, ownerDocument) {
        this.key = definition.key;
        this.tagName = definition.tag.toUpperCase();
        this.ownerDocument = ownerDocument;
        this.nodeType = 1;
        this.parentElement = null;
        this.children = [];
        this._text = definition.text || '';
        this._attributes = new Map(Object.entries(definition.attrs || {}).map(([key, value]) => [key, String(value)]));
        this.classList = new FixtureClassList(definition.classes || []);
        if (definition.classes?.length) this._attributes.set('class', definition.classes.join(' '));
        if (this._attributes.has('id')) this.id = this._attributes.get('id');
        else this.id = '';
        this.disabled = this._attributes.has('disabled');
    }

    get textContent() {
        return this._text + this.children.map(child => child.textContent).join('');
    }

    set textContent(value) {
        this._text = String(value);
        this.children = [];
    }

    getAttribute(name) { return this._attributes.has(name) ? this._attributes.get(name) : null; }
    matches(selector) { return matchesSelector(this, selector); }
    focus(options) { this.focusedWith = options || true; }
    scrollIntoView(options) { this.scrolledWith = options || true; }
    dispatchEvent(event) { this.dispatchedEvents = [...(this.dispatchedEvents || []), event]; return true; }

    closest(selector) {
        let candidate = this;
        while (candidate) {
            if (candidate.matches(selector)) return candidate;
            candidate = candidate.parentElement;
        }
        return null;
    }

    descendants() {
        return this.children.flatMap(child => [child, ...child.descendants()]);
    }

    querySelectorAll(selector) {
        const seen = new Set();
        return this.descendants().filter(element => {
            if (!element.matches(selector) || seen.has(element)) return false;
            seen.add(element);
            return true;
        });
    }

    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

class FixtureDocument {
    constructor(fixture) {
        this.fixture = fixture;
        this.defaultView = {
            InputEvent: class FixtureInputEvent {
                constructor(type, init) { this.type = type; Object.assign(this, init); }
            }
        };
        this.execCommand = () => false;
        this.nodes = new Map();
        for (const definition of fixture.nodes) {
            this.nodes.set(definition.key, new FixtureElement(definition, this));
        }
        for (const definition of fixture.nodes) {
            if (!definition.parent) continue;
            const node = this.nodes.get(definition.key);
            const parent = this.nodes.get(definition.parent);
            node.parentElement = parent;
            parent.children.push(node);
        }
        this.body = this.nodes.get('body');
    }

    allElements() { return [this.body, ...this.body.descendants()]; }
    querySelectorAll(selector) { return this.allElements().filter(element => element.matches(selector)); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function appendFixtureNode(document, definition, parentKey = 'body') {
    const node = new FixtureElement(definition, document);
    const parent = document.nodes.get(parentKey);
    node.parentElement = parent;
    parent.children.push(node);
    document.nodes.set(definition.key, node);
    return node;
}

module.exports = { FixtureClassList, FixtureDocument, FixtureElement, appendFixtureNode };
