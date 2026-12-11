// Real production settings panel (mountObsidianSyncSettings) on a controllable
// stub host, so the pendingUnpublished publication-review branch can be driven
// in a real Chromium DOM. Served by scripts/sync_unpublished_review_dom_check.py.
// No UI code is copied: the panel is the real src/sync/obsidian-sync-settings.mjs.
import {mountObsidianSyncSettings} from '/src/sync/obsidian-sync-settings.mjs';

const errors = [];
window.__qaErrors = errors;
window.addEventListener('error', event => errors.push('error: ' + String((event.error && event.error.message) || event.message)));
window.addEventListener('unhandledrejection', event => errors.push('unhandledrejection: ' + String((event.reason && event.reason.message) || event.reason)));

for (const [name, fn] of Object.entries({
  createEl(tag, opts = {}) {
    const el = document.createElement(tag);
    if (opts.text) el.textContent = opts.text;
    if (opts.cls) el.className = opts.cls;
    for (const [key, value] of Object.entries(opts.attr ?? {})) el.setAttribute(key, value);
    this.append(el);
    return el;
  },
  createDiv() { return this.createEl('div'); },
  empty() { this.replaceChildren(); },
})) Object.defineProperty(HTMLElement.prototype, name, {value: fn, configurable: true});

class Modal {
  constructor() {
    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal';
    this.contentEl = document.createElement('div');
    this.contentEl.className = 'modal-content';
    this.modalEl.append(this.contentEl);
  }
  open() {
    document.body.append(this.modalEl);
    this.key = event => { if (event.key === 'Escape') this.close(); };
    document.addEventListener('keydown', this.key);
    this.onOpen();
  }
  close() {
    if (!this.modalEl.isConnected) return;
    this.onClose();
    document.removeEventListener('keydown', this.key);
    this.modalEl.remove();
  }
}

const container = document.getElementById('settings');
const calls = {preview: [], confirm: [], discard: []};
let panel = null;
let scenario = 'A';

function baseState() {
  return {
    status: 'ready',
    selected: {vault: 'QA Vault', transport: 'v1'},
    session: {initialized: true, pending: {mode: 'publication', record: {kind: 'scope', intent: 'structure'}}, localState: {layoutDraft: null}, attemptConflict: false, faulted: false, closed: false},
    attention: null, externalPending: false, rotationPending: null, selectionPending: false,
    publication: {}, error: null, saveError: null,
  };
}

function makeReview() {
  const review = {kind: 'publication-review', token: 'token-' + scenario, competition: false, shared: null, accepted: null, pending: null, draft: null};
  if (scenario === 'A') review.pendingUnpublished = true;
  else if (scenario === 'B') review.pendingUnpublished = false;
  // scenario 'B2' leaves pendingUnpublished absent
  return review;
}

const host = {
  state: () => baseState(),
  scopeState: () => ({pending: scenario === 'A' ? {record: {kind: 'scope', intent: 'structure'}} : null, accepted: null}),
  subscribe: () => () => {},
  receive: async () => ({kind: 'nothing'}),
  discover: async () => ({kind: 'catalog', candidates: []}),
  previewPublication: async () => { calls.preview.push(scenario); return makeReview(); },
  confirmPublication: async token => { calls.confirm.push({scenario, token}); return {kind: 'published'}; },
  discardReview: async token => { calls.discard.push({scenario, token}); return {kind: 'discarded'}; },
};

function rect(el) {
  const r = el.getBoundingClientRect();
  return {x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom};
}

function mount() {
  try { panel?.close(); } catch (error) { errors.push('panel.close: ' + error.message); }
  panel = null;
  for (const node of document.querySelectorAll('.modal')) node.remove();
  container.replaceChildren();
  panel = mountObsidianSyncSettings({
    container,
    app: {vault: {}},
    host,
    Modal,
    t: (...args) => window.kgT(...args),
    onCheck: () => host.receive(),
  });
  return {status: container.querySelector('[data-sync-status]')?.dataset.syncStatus ?? null};
}

function buttonInfo(selector) {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    text: el.textContent,
    disabled: !!el.disabled,
    rect: rect(el),
    visible: r.width > 0 && r.height > 0 && (typeof el.checkVisibility === 'function' ? el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}) : true),
  };
}

window.qa = {
  ready: true,
  reset(nextScenario, lang) {
    scenario = nextScenario;
    calls.preview.length = 0; calls.confirm.length = 0; calls.discard.length = 0;
    errors.length = 0;
    window.kgI18nSetPreference(lang);
    return mount();
  },
  async openRestore() {
    const button = container.querySelector('[data-sync-action="restore"]');
    if (!button) throw Error('restore-button-missing');
    button.click();
    await new Promise(resolve => setTimeout(resolve, 150));
    return {found: true, disabled: !!button.disabled};
  },
  async closeModal() {
    try { panel?.close(); } catch (error) { errors.push('closeModal: ' + error.message); }
    for (const node of document.querySelectorAll('.modal')) node.remove();
    await new Promise(resolve => setTimeout(resolve, 80));
    return document.querySelectorAll('.modal').length;
  },
  panelState() { return panel ? panel.state() : null; },
  calls() { return {preview: calls.preview.slice(), confirm: calls.confirm.slice(), discard: calls.discard.slice()}; },
  async focus(selector) {
    const el = document.querySelector(selector);
    if (!el) return null;
    el.focus();
    return {focused: document.activeElement === el, tag: document.activeElement?.tagName ?? null, text: document.activeElement?.textContent ?? null, disabled: !!el.disabled, tabIndex: el.tabIndex};
  },
  snapshot() {
    const doc = document.documentElement;
    const body = document.body;
    const modal = document.querySelector('.modal');
    const content = modal ? modal.querySelector('.modal-content') : null;
    const expected = window.kgT('sync.structurePendingNote');
    const paragraphs = modal ? [...modal.querySelectorAll('p')] : [];
    const note = paragraphs.find(p => p.textContent === expected) ?? null;
    const noteRect = note ? rect(note) : null;
    return {
      lang: typeof kgI18nLocale === 'function' ? kgI18nLocale() : null,
      expectedNote: expected,
      innerWidth, innerHeight,
      docScrollWidth: doc.scrollWidth, bodyScrollWidth: body.scrollWidth, docScrollHeight: doc.scrollHeight,
      modalCount: document.querySelectorAll('.modal').length,
      modal: modal ? rect(modal) : null,
      content: content ? {rect: rect(content), scrollWidth: content.scrollWidth, clientWidth: content.clientWidth, scrollHeight: content.scrollHeight, clientHeight: content.clientHeight} : null,
      note: {found: !!note, text: note ? note.textContent : null, rect: noteRect, scrollWidth: note ? note.scrollWidth : null, clientWidth: note ? note.clientWidth : null},
      paragraphs: paragraphs.map(p => p.textContent),
      confirm: buttonInfo('[data-sync-confirm]'),
      cancel: buttonInfo('[data-sync-cancel]'),
      buttons: modal ? [...modal.querySelectorAll('button')].map(b => ({text: b.textContent, confirm: b.dataset.syncConfirm === 'true', cancel: b.dataset.syncCancel === 'true', disabled: !!b.disabled, rect: rect(b)})) : [],
      banner: {status: container.querySelector('[data-sync-status]')?.dataset.syncStatus ?? null, text: container.querySelector('[data-sync-status]')?.textContent ?? null},
      panelState: panel ? panel.state() : null,
      errors: errors.slice(),
    };
  },
};

mount();
window.qaReady = true;