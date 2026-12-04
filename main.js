'use strict';
const obsidian = require('obsidian');
const { ItemView, Plugin, PluginSettingTab, Setting, Menu, Modal, Notice, FuzzySuggestModal, TFile, TFolder, setIcon } =
  obsidian;
const fs = require('fs');
const nodePath = require('path');

const VIEW_TYPE = 'sayu-repo-skill-tree';
const ICON_ID = 'sayu-skill-tree';
const ICON_SVG =
  '<circle cx="50" cy="50" r="11" fill="currentColor"/>' +
  '<g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round">' +
  '<path d="M50 39 L50 22"/><path d="M41 56 L25 68"/><path d="M59 56 L75 68"/></g>' +
  '<circle cx="50" cy="15" r="8" fill="none" stroke="currentColor" stroke-width="6"/>' +
  '<circle cx="19" cy="73" r="8" fill="none" stroke="currentColor" stroke-width="6"/>' +
  '<circle cx="81" cy="73" r="8" fill="none" stroke="currentColor" stroke-width="6"/>';

const DEFAULTS = {
  root: null,
  paneA: '',
  paneB: '',
  activePane: 'A',
  showHidden: false,
  confirmDelete: true,
  showRelations: true,
  sideRatio: 1 / 3,
  paneSplit: 0.5,
  collapsed: [],
  groupOverrides: {},
};


const I18N = {
  en: {
    title: 'Repo Skill Tree',
    open: 'Open repo skill tree',
    chooseRoot: 'Choose folder',
    chooseRootHint: 'Choose a folder. Each folder inside it becomes a node of the tree.',
    chooseFolder: 'Choose a folder…',
    vaultRoot: '(vault root)',
    refresh: 'Refresh',
    fit: 'Fit to view',
    relations: 'Show mentions between repositories',
    search: 'Search…',
    other: 'Other',
    repos: 'folders',
    openA: 'Show in pane A',
    openB: 'Show in pane B',
    openReadme: 'Open README',
    setGroup: 'Set group…',
    clearGroup: 'Use the automatic group',
    groupPrompt: 'Group name (empty = automatic)',
    reveal: 'Show in system explorer',
    copyPath: 'Copy path',
    up: 'Up',
    newFolder: 'New folder',
    newFolderName: 'New folder',
    openItem: 'Open',
    copy: 'Copy',
    cut: 'Cut',
    paste: 'Paste',
    rename: 'Rename',
    del: 'Delete',
    copyToOther: 'Copy to pane {p}',
    moveToOther: 'Move to pane {p}',
    confirmDelete: 'Move {n} item(s) to the trash?',
    deleteBtn: 'Move to trash',
    cancel: 'Cancel',
    ok: 'OK',
    empty: 'Empty folder',
    copied: 'Copied {n} item(s)',
    cutDone: 'Cut {n} item(s)',
    badName: 'This name cannot be used.',
    exists: 'An item with this name already exists.',
    intoSelf: 'A folder cannot be moved into itself.',
    failed: 'Failed: {e}',
    copySuffix: 'copy',
    hint: 'Drag: move / Wheel: zoom / Click: show in active pane / Shift+click: other pane / Right-click: menu',
    paneHint: 'Ctrl+C / X / V, Delete, F2, Enter, Backspace. Drag to the other pane: move (Ctrl: copy).',
    showHidden: 'Show hidden files',
    showHiddenDesc: 'Files and folders that start with a dot (such as .git).',
    confirmDeleteSet: 'Ask before deleting',
    clearOverrides: 'Clear group overrides',
    clearOverridesDesc: 'Groups you set by hand: {n}',
    clear: 'Clear',
    activePane: 'Active pane (click a tree node to show it here)',
  },
  ja: {
    title: 'リポジトリ スキルツリー',
    open: 'リポジトリ スキルツリーを開く',
    chooseRoot: 'フォルダを選ぶ',
    chooseRootHint: 'フォルダを選んでください。中にある各フォルダがツリーの項目になります。',
    chooseFolder: 'フォルダを選ぶ…',
    vaultRoot: '（Vault のいちばん上）',
    refresh: '読み込み直す',
    fit: '全体を表示',
    relations: 'リポジトリ同士のつながりを表示',
    search: '検索…',
    other: 'その他',
    repos: '個のフォルダ',
    openA: 'A に表示',
    openB: 'B に表示',
    openReadme: 'README を開く',
    setGroup: 'グループを指定…',
    clearGroup: 'グループを自動に戻す',
    groupPrompt: 'グループ名（空欄で自動）',
    reveal: 'エクスプローラーで表示',
    copyPath: 'パスをコピー',
    up: '上へ',
    newFolder: '新しいフォルダ',
    newFolderName: '新しいフォルダー',
    openItem: '開く',
    copy: 'コピー',
    cut: '切り取り',
    paste: '貼り付け',
    rename: '名前を変更',
    del: '削除',
    copyToOther: '{p} にコピー',
    moveToOther: '{p} に移動',
    confirmDelete: '{n} 個の項目をゴミ箱に移動しますか？',
    deleteBtn: 'ゴミ箱に移動',
    cancel: 'キャンセル',
    ok: 'OK',
    empty: '空のフォルダ',
    copied: '{n} 個をコピーしました',
    cutDone: '{n} 個を切り取りました',
    badName: 'この名前は使えません。',
    exists: '同じ名前の項目がすでにあります。',
    intoSelf: 'フォルダをそれ自身の中には移動できません。',
    failed: '失敗しました: {e}',
    copySuffix: 'コピー',
    hint: 'ドラッグ: 移動 / ホイール: 拡大縮小 / クリック: 選択中のペインに表示 / Shift+クリック: もう片方 / 右クリック: メニュー',
    paneHint: 'Ctrl+C / X / V、Delete、F2、Enter、Backspace。もう片方のペインへドラッグで移動（Ctrl でコピー）。',
    showHidden: '隠しファイルを表示',
    showHiddenDesc: 'ドットで始まるファイルとフォルダ（.git など）。',
    confirmDeleteSet: '削除の前に確認する',
    clearOverrides: '手動のグループ指定を消す',
    clearOverridesDesc: '手動で指定したグループ: {n} 件',
    clear: '消す',
    activePane: '選択中のペイン（ツリーの項目をクリックするとここに表示）',
  },
};

function lang() {
  const l = (obsidian.moment && obsidian.moment.locale && obsidian.moment.locale()) || 'en';
  return l.startsWith('ja') ? 'ja' : 'en';
}
function t(key, vars) {
  let s = (I18N[lang()] && I18N[lang()][key]) || I18N.en[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.replace('{' + k + '}', vars[k]);
  return s;
}


const joinRel = (dir, name) => (dir ? dir + '/' + name : name);
const parentRel = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const baseName = (p) => p.slice(p.lastIndexOf('/') + 1);
const BAD_NAME = /[\\/:*?"<>|]/;

function splitExt(name, isDir) {
  if (isDir) return [name, ''];
  const i = name.lastIndexOf('.');
  return i > 0 ? [name.slice(0, i), name.slice(i)] : [name, ''];
}


const README_NAMES = ['README.md', 'README.ja.md', 'README.en.md', 'readme.md', 'Readme.md'];
const MEANING_HEADER = /内容|説明|概要|用途|description|summary|purpose|about/i;

function stripMd(s) {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (kv) out[kv[1].toLowerCase()] = kv[2].replace(/^["']|["']$/g, '').trim();
  }
  return out;
}

function readmeSummary(text) {
  const fm = frontmatter(text);
  if (fm.description || fm.summary) return fm.description || fm.summary;
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
  let inCode = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !line) continue;
    if (/^(#|!\[|<|\||>|---|\[!\[|\[!|-\s*\[|=)/.test(line)) continue;
    const s = stripMd(line.replace(/^[-*+]\s+/, ''));
    if (s.length >= 4) return s.length > 140 ? s.slice(0, 138) + '…' : s;
  }
  return '';
}

function linkedRepo(text, names) {
  const targets = [];
  let m;
  const md = /\[[^\]]*\]\(([^)\s]+)[^)]*\)/g;
  while ((m = md.exec(text))) targets.push(m[1]);
  const wiki = /\[\[([^\]|#]+)/g;
  while ((m = wiki.exec(text))) targets.push(m[1]);
  for (let tg of targets) {
    try {
      tg = decodeURIComponent(tg);
    } catch (e) {
    }
    tg = tg.replace(/^\.\//, '').replace(/^<|>$/g, '');
    const first = tg.split('/')[0];
    if (names.has(first)) return first;
  }
  const plain = stripMd(text);
  if (names.has(plain)) return plain;
  return null;
}

function parseRootReadme(text, names) {
  const info = new Map();
  const groupOrder = [];
  let heading = '';
  let header = null;
  const lines = text.replace(/\\\|/g, '\u0001').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      if (h[1].length >= 2) heading = stripMd(h[2]);
      header = null;
      continue;
    }
    if (line.startsWith('|')) {
      const cells = line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.replace(/\u0001/g, '|').trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) continue;
      if (!header) {
        header = cells.map(stripMd);
        continue;
      }
      let linkCol = -1;
      let repo = null;
      for (let i = 0; i < cells.length && !repo; i++) {
        repo = linkedRepo(cells[i], names);
        if (repo) linkCol = i;
      }
      if (!repo || info.has(repo)) continue;
      let meanCol = header.findIndex((hd) => MEANING_HEADER.test(hd));
      if (meanCol < 0 || meanCol === linkCol) meanCol = cells.length - 1;
      const tags = [];
      cells.forEach((c, i) => {
        if (i === linkCol || i === meanCol) return;
        const v = stripMd(c);
        if (v && v.length <= 18 && !/^[-—–]$/.test(v)) tags.push({ label: v, title: header[i] || '' });
      });
      const group = heading || '';
      if (group && !groupOrder.includes(group)) groupOrder.push(group);
      info.set(repo, { group, meaning: stripMd(cells[meanCol] || ''), tags });
      continue;
    }
    header = null;
    const li = /^[-*+]\s+(.*)$/.exec(line);
    if (li) {
      const repo = linkedRepo(li[1], names);
      if (!repo || info.has(repo)) continue;
      const after = li[1].replace(/^.*?(\]\([^)]*\)|\]\])/, '');
      const meaning = stripMd(after.replace(/^[\s:：\-—–|]+/, ''));
      const group = heading || '';
      if (group && !groupOrder.includes(group)) groupOrder.push(group);
      info.set(repo, { group, meaning, tags: [] });
    }
  }
  return { info, groupOrder };
}

function commonPrefix(names) {
  const counts = new Map();
  for (const n of names) {
    const m = /^([^_]+_)/.exec(n);
    if (m) counts.set(m[1], (counts.get(m[1]) || 0) + 1);
  }
  let best = '';
  let bestN = 0;
  for (const [p, c] of counts) if (c > bestN) [best, bestN] = [p, c];
  return bestN >= 2 && bestN >= names.length / 2 ? best : '';
}

function firstWord(s) {
  const m = /^([A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+)/.exec(s);
  return m ? m[1] : '';
}


async function scanRoot(app, plugin, root) {
  const adapter = app.vault.adapter;
  const listing = await adapter.list(root || '/');
  const folders = listing.folders
    .map((p) => p.replace(/^\/+/, ''))
    .filter((p) => !baseName(p).startsWith('.'))
    .sort((a, b) => baseName(a).localeCompare(baseName(b), undefined, { numeric: true }));
  const names = new Set(folders.map(baseName));
  const repos = [];
  for (const path of folders) {
    const name = baseName(path);
    let readme = null;
    let text = '';
    for (const r of README_NAMES) {
      if (await adapter.exists(joinRel(path, r))) {
        readme = joinRel(path, r);
        break;
      }
    }
    if (readme) {
      try {
        text = (await adapter.read(readme)).slice(0, 40000);
      } catch (e) {
        text = '';
      }
    }
    const isGit = await adapter.exists(joinRel(path, '.git'));
    repos.push({ path, name, readme, text, isGit, meaning: readmeSummary(text), tags: [], group: '' });
  }

  let rootInfo = { info: new Map(), groupOrder: [] };
  for (const r of README_NAMES) {
    const p = joinRel(root, r);
    if (await adapter.exists(p)) {
      try {
        rootInfo = parseRootReadme(await adapter.read(p), names);
      } catch (e) {
      }
      break;
    }
  }

  const prefix = commonPrefix([...names]);
  const wordCount = new Map();
  for (const r of repos) {
    r.display = prefix && r.name.startsWith(prefix) && r.name.length > prefix.length ? r.name.slice(prefix.length) : r.name;
    r.word = firstWord(r.display);
    if (!rootInfo.info.has(r.name) && r.word) wordCount.set(r.word, (wordCount.get(r.word) || 0) + 1);
  }
  for (const r of repos) {
    const fromRoot = rootInfo.info.get(r.name);
    if (fromRoot) {
      r.group = fromRoot.group;
      if (fromRoot.meaning) r.meaning = fromRoot.meaning;
      r.tags = fromRoot.tags;
    }
    if (!r.group) r.group = r.word && wordCount.get(r.word) >= 2 ? r.word : t('other');
    const ov = plugin.settings.groupOverrides[r.path];
    if (ov) r.group = ov;
  }

  const relations = [];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const a of repos) {
    if (!a.text) continue;
    for (const b of repos) {
      if (a === b || b.name.length < 4) continue;
      const re = new RegExp('(?<![A-Za-z0-9_])' + esc(b.name) + '(?![A-Za-z0-9_])');
      if (re.test(a.text)) relations.push([a.path, b.path]);
    }
  }

  const order = rootInfo.groupOrder.slice();
  const groups = [];
  const byName = new Map();
  for (const r of repos) {
    if (!byName.has(r.group)) {
      byName.set(r.group, { name: r.group, repos: [] });
    }
    byName.get(r.group).repos.push(r);
    delete r.text;
  }
  const rank = (g) => {
    const i = order.indexOf(g.name);
    if (i >= 0) return i;
    if (g.name === t('other')) return 1e6;
    return 1e3;
  };
  for (const g of byName.values()) groups.push(g);
  groups.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { root, repos, groups, relations };
}


const CARD_W = 200;
const SPACING = 220;

function layout(data) {
  const G = Math.max(1, data.groups.length);
  const N = Math.max(1, data.repos.length);
  const rings = N <= 10 ? 1 : N <= 36 ? 2 : 3;
  const pad = G > 1 ? 0.12 : 0;
  const usable = Math.PI * 2 - pad * G;
  const step = usable / N;
  const mids = [];
  let acc = 0;
  for (const g of data.groups) {
    const span = Math.max(1, g.repos.length) * step;
    mids.push(acc + span / 2);
    acc += span + pad;
  }
  let minGap = Math.PI;
  for (let i = 0; i < mids.length && G > 1; i++) {
    const next = i + 1 < mids.length ? mids[i + 1] : mids[0] + Math.PI * 2;
    minGap = Math.min(minGap, next - mids[i]);
  }
  const r1 = Math.min(900, Math.max(190, 185 / (2 * Math.sin(Math.min(minGap, Math.PI) / 2))));
  const r2 = Math.max(r1 + 230, (N * (SPACING / rings)) / usable);
  const ringGap = 96;

  const hubs = [];
  const leaves = new Map();
  let a = -Math.PI / 2 - (data.groups[0] ? (data.groups[0].repos.length * step) / 2 : 0);
  data.groups.forEach((g, gi) => {
    const span = Math.max(1, g.repos.length) * step;
    const mid = a + span / 2;
    const hue = (205 + (gi * 360) / G) % 360;
    const color = `hsl(${hue.toFixed(0)}, 62%, 58%)`;
    hubs.push({ group: g, x: Math.cos(mid) * r1, y: Math.sin(mid) * r1, angle: mid, color });
    g.repos.forEach((r, i) => {
      const ang = a + step * (i + 0.5);
      const rad = r2 + (i % rings) * ringGap;
      leaves.set(r.path, { repo: r, x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, angle: ang, color, hub: hubs[gi] });
    });
    a += span + pad;
  });

  const list = [...leaves.values()];
  const bw = CARD_W + 14;
  const bh = 100;
  for (let iter = 0; iter < 300; iter++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const p = list[i];
        const q = list[j];
        if (Math.abs(p.x - q.x) < bw && Math.abs(p.y - q.y) < bh) {
          const o = Math.hypot(p.x, p.y) >= Math.hypot(q.x, q.y) ? p : q;
          o.x += Math.cos(o.angle) * 14;
          o.y += Math.sin(o.angle) * 14;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  let radius = r2;
  for (const l of list) radius = Math.max(radius, Math.hypot(l.x, l.y));
  return { hubs, leaves, radius };
}


class FolderPicker extends FuzzySuggestModal {
  constructor(app, onChoose) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder(t('chooseFolder'));
  }
  getItems() {
    return this.app.vault.getAllLoadedFiles().filter((f) => f instanceof TFolder);
  }
  getItemText(f) {
    return f.isRoot() ? t('vaultRoot') : f.path;
  }
  onChooseItem(f) {
    this.onChoose(f.isRoot() ? '' : f.path);
  }
}

class PromptModal extends Modal {
  constructor(app, title, value, onSubmit) {
    super(app);
    this.titleText = title;
    this.value = value;
    this.onSubmit = onSubmit;
  }
  onOpen() {
    this.titleEl.setText(this.titleText);
    const input = this.contentEl.createEl('input', { type: 'text', cls: 'srst-prompt-input' });
    input.value = this.value;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.close();
        this.onSubmit(input.value);
      }
    });
    const row = this.contentEl.createDiv({ cls: 'modal-button-container' });
    row.createEl('button', { text: t('ok'), cls: 'mod-cta' }).onclick = () => {
      this.close();
      this.onSubmit(input.value);
    };
    row.createEl('button', { text: t('cancel') }).onclick = () => this.close();
    setTimeout(() => input.select(), 0);
  }
  onClose() {
    this.contentEl.empty();
  }
}

class ConfirmModal extends Modal {
  constructor(app, message, items, okText, onOk) {
    super(app);
    Object.assign(this, { message, items, okText, onOk });
  }
  onOpen() {
    this.contentEl.createEl('p', { text: this.message });
    const ul = this.contentEl.createEl('ul', { cls: 'srst-confirm-list' });
    for (const it of this.items.slice(0, 12)) ul.createEl('li', { text: it });
    if (this.items.length > 12) ul.createEl('li', { text: '…' });
    const row = this.contentEl.createDiv({ cls: 'modal-button-container' });
    row.createEl('button', { text: this.okText, cls: 'mod-warning' }).onclick = () => {
      this.close();
      this.onOk();
    };
    row.createEl('button', { text: t('cancel') }).onclick = () => this.close();
  }
  onClose() {
    this.contentEl.empty();
  }
}


class FileOps {
  constructor(app) {
    this.app = app;
  }
  abs(rel) {
    return nodePath.join(this.app.vault.adapter.getBasePath(), rel);
  }
  exists(rel) {
    return fs.existsSync(this.abs(rel));
  }
  isDir(rel) {
    try {
      return fs.statSync(this.abs(rel)).isDirectory();
    } catch (e) {
      return false;
    }
  }
  uniqueName(dir, name, isDir, forCopy) {
    const [b, e] = splitExt(name, isDir);
    let cand = name;
    let n = 2;
    if (forCopy && this.exists(joinRel(dir, cand))) cand = `${b} ${t('copySuffix')}${e}`;
    while (this.exists(joinRel(dir, cand))) cand = `${b} (${n++})${e}`;
    return cand;
  }
  async list(dir, showHidden) {
    const ents = await fs.promises.readdir(this.abs(dir), { withFileTypes: true });
    const out = [];
    for (const d of ents) {
      if (!showHidden && d.name.startsWith('.')) continue;
      const rel = joinRel(dir, d.name);
      let size = 0;
      let isDir = d.isDirectory();
      if (d.isSymbolicLink()) isDir = this.isDir(rel);
      if (!isDir) {
        try {
          size = (await fs.promises.stat(this.abs(rel))).size;
        } catch (e) {
          size = 0;
        }
      }
      out.push({ name: d.name, path: rel, isDir, size });
    }
    out.sort((a, b) => (a.isDir !== b.isDir ? (a.isDir ? -1 : 1) : a.name.localeCompare(b.name, undefined, { numeric: true })));
    return out;
  }
  async copy(src, destDir) {
    const isDir = this.isDir(src);
    if (isDir && (destDir === src || destDir.startsWith(src + '/'))) throw new Error(t('intoSelf'));
    const name = this.uniqueName(destDir, baseName(src), isDir, true);
    const dest = joinRel(destDir, name);
    await fs.promises.cp(this.abs(src), this.abs(dest), { recursive: true, errorOnExist: true, force: false });
    return dest;
  }
  async move(src, destDir) {
    if (parentRel(src) === destDir) return src;
    const isDir = this.isDir(src);
    if (isDir && (destDir === src || destDir.startsWith(src + '/'))) throw new Error(t('intoSelf'));
    const name = this.uniqueName(destDir, baseName(src), isDir, false);
    const dest = joinRel(destDir, name);
    await this.renamePath(src, dest);
    return dest;
  }
  async rename(src, newName) {
    newName = newName.trim();
    if (!newName || newName === '.' || newName === '..' || BAD_NAME.test(newName)) throw new Error(t('badName'));
    if (newName === baseName(src)) return src;
    const dest = joinRel(parentRel(src), newName);
    const caseOnly = newName.toLowerCase() === baseName(src).toLowerCase();
    if (!caseOnly && this.exists(dest)) throw new Error(t('exists'));
    await this.renamePath(src, dest);
    return dest;
  }
  async renamePath(src, dest) {
    const af = this.app.vault.getAbstractFileByPath(src);
    if (af) await this.app.fileManager.renameFile(af, dest);
    else await fs.promises.rename(this.abs(src), this.abs(dest));
  }
  async trash(rel) {
    const af = this.app.vault.getAbstractFileByPath(rel);
    if (af) return this.app.vault.trash(af, true);
    const a = this.app.vault.adapter;
    if (!(await a.trashSystem(rel))) await a.trashLocal(rel);
  }
  async mkdir(dir) {
    const name = this.uniqueName(dir, t('newFolderName'), true, false);
    const rel = joinRel(dir, name);
    await fs.promises.mkdir(this.abs(rel));
    return rel;
  }
}

function fileIcon(e) {
  if (e.isDir) return e.name === '.git' ? 'git-branch' : 'folder';
  const ext = splitExt(e.name, false)[1].toLowerCase();
  if (ext === '.md') return 'file-text';
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.tga', '.psd'].includes(ext)) return 'image';
  if (['.js', '.ts', '.py', '.cs', '.json', '.css', '.html', '.shader', '.hlsl', '.ps1', '.sh'].includes(ext)) return 'file-code';
  if (['.zip', '.7z', '.rar', '.unitypackage', '.sbsar'].includes(ext)) return 'package';
  if (['.mp4', '.webm', '.mov', '.mp3', '.wav'].includes(ext)) return 'film';
  return 'file';
}

function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
  if (n < 1024 ** 3) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 ** 3).toFixed(2) + ' GB';
}


class FilePane {
  constructor(view, id, el) {
    this.view = view;
    this.app = view.app;
    this.id = id;
    this.el = el;
    this.path = view.plugin.settings['pane' + id] || '';
    this.entries = [];
    this.selected = new Set();
    this.anchor = null;
    this.build();
  }
  get other() {
    return this.view.panes[this.id === 'A' ? 'B' : 'A'];
  }
  build() {
    const el = this.el;
    el.addClass('srst-pane');
    const head = el.createDiv({ cls: 'srst-pane-head' });
    this.badge = head.createDiv({ cls: 'srst-pane-badge', text: this.id, attr: { 'aria-label': t('activePane') } });
    this.badge.onclick = () => this.view.setActive(this.id);
    this.crumbs = head.createDiv({ cls: 'srst-crumbs' });
    const btn = (icon, label, fn) => {
      const b = head.createDiv({ cls: 'clickable-icon srst-pane-btn', attr: { 'aria-label': label } });
      setIcon(b, icon);
      b.onclick = fn;
    };
    btn('arrow-up', t('up'), () => this.up());
    btn('folder-search', t('chooseFolder'), () => new FolderPicker(this.app, (p) => this.navigate(p)).open());
    btn('folder-plus', t('newFolder'), () => this.newFolder());
    btn('refresh-cw', t('refresh'), () => this.refresh());

    this.list = el.createDiv({ cls: 'srst-list', attr: { tabindex: '0', 'aria-label': t('paneHint') } });
    this.list.addEventListener('keydown', (e) => this.onKey(e));
    this.list.addEventListener('mousedown', () => this.view.setActive(this.id));
    this.list.addEventListener('click', (e) => {
      if (e.target === this.list) this.select(null);
    });
    this.list.addEventListener('contextmenu', (e) => {
      if (e.target === this.list) {
        e.preventDefault();
        this.select(null);
        this.menu(e, null);
      }
    });
    this.list.addEventListener('dragover', (e) => this.onDragOver(e, this.path));
    this.list.addEventListener('dragleave', () => this.list.removeClass('is-drop'));
    this.list.addEventListener('drop', (e) => this.onDrop(e, this.path));
  }
  setActive(on) {
    this.el.toggleClass('is-active', on);
  }
  async navigate(path) {
    if (path && !this.view.ops.isDir(path)) return;
    this.path = path;
    this.selected.clear();
    this.view.plugin.settings['pane' + this.id] = path;
    this.view.plugin.saveSoon();
    await this.refresh();
    this.view.updateMarks();
  }
  up() {
    if (this.path) this.navigate(parentRel(this.path));
  }
  renderCrumbs() {
    this.crumbs.empty();
    const root = this.crumbs.createSpan({ cls: 'srst-crumb', text: this.app.vault.getName() });
    root.onclick = () => this.navigate('');
    this.addCrumbDrop(root, '');
    if (!this.path) return;
    let acc = '';
    for (const part of this.path.split('/')) {
      acc = joinRel(acc, part);
      const target = acc;
      this.crumbs.createSpan({ cls: 'srst-crumb-sep', text: '/' });
      const c = this.crumbs.createSpan({ cls: 'srst-crumb', text: part });
      c.onclick = () => this.navigate(target);
      this.addCrumbDrop(c, target);
    }
    this.crumbs.scrollLeft = this.crumbs.scrollWidth;
  }
  addCrumbDrop(el, target) {
    el.addEventListener('dragover', (e) => this.onDragOver(e, target, el));
    el.addEventListener('dragleave', () => el.removeClass('is-drop'));
    el.addEventListener('drop', (e) => this.onDrop(e, target, el));
  }
  async refresh() {
    this.renderCrumbs();
    try {
      if (!this.view.ops.isDir(this.path)) this.path = '';
      this.entries = await this.view.ops.list(this.path, this.view.plugin.settings.showHidden);
    } catch (e) {
      this.entries = [];
    }
    for (const p of [...this.selected]) if (!this.entries.some((x) => x.path === p)) this.selected.delete(p);
    this.renderList();
  }
  renderList() {
    const scroll = this.list.scrollTop;
    this.list.empty();
    this.rows = new Map();
    if (!this.entries.length) this.list.createDiv({ cls: 'srst-list-empty', text: t('empty') });
    const clip = this.view.clipboard;
    for (const e of this.entries) {
      const row = this.list.createDiv({ cls: 'srst-row' });
      row.draggable = true;
      if (this.selected.has(e.path)) row.addClass('is-selected');
      if (clip && clip.mode === 'cut' && clip.paths.includes(e.path)) row.addClass('is-cut');
      if (e.name.startsWith('.')) row.addClass('is-hidden');
      setIcon(row.createSpan({ cls: 'srst-row-icon' }), fileIcon(e));
      row.createSpan({ cls: 'srst-row-name', text: e.name });
      row.createSpan({ cls: 'srst-row-size', text: e.isDir ? '' : fmtSize(e.size) });
      row.addEventListener('click', (ev) => this.clickRow(ev, e));
      row.addEventListener('dblclick', () => this.openEntry(e));
      row.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        if (!this.selected.has(e.path)) this.select(e.path);
        this.menu(ev, e);
      });
      row.addEventListener('dragstart', (ev) => {
        if (!this.selected.has(e.path)) this.select(e.path);
        ev.dataTransfer.setData('application/x-srst-files', JSON.stringify({ from: this.id, paths: [...this.selected] }));
        ev.dataTransfer.setData('text/plain', [...this.selected].join('\n'));
        ev.dataTransfer.effectAllowed = 'copyMove';
      });
      if (e.isDir) {
        row.addEventListener('dragover', (ev) => this.onDragOver(ev, e.path, row));
        row.addEventListener('dragleave', () => row.removeClass('is-drop'));
        row.addEventListener('drop', (ev) => this.onDrop(ev, e.path, row));
      }
      this.rows.set(e.path, row);
    }
    this.list.scrollTop = scroll;
  }
  select(path, mode) {
    if (!path) this.selected.clear();
    else if (mode === 'toggle') this.selected.has(path) ? this.selected.delete(path) : this.selected.add(path);
    else if (mode === 'range' && this.anchor) {
      const ps = this.entries.map((x) => x.path);
      const [i, j] = [ps.indexOf(this.anchor), ps.indexOf(path)].sort((a, b) => a - b);
      if (i >= 0) {
        this.selected.clear();
        for (let k = i; k <= j; k++) this.selected.add(ps[k]);
      }
    } else {
      this.selected.clear();
      this.selected.add(path);
    }
    if (path && mode !== 'range') this.anchor = path;
    if (this.rows) for (const [p, row] of this.rows) row.toggleClass('is-selected', this.selected.has(p));
  }
  clickRow(ev, e) {
    this.view.setActive(this.id);
    this.select(e.path, ev.ctrlKey || ev.metaKey ? 'toggle' : ev.shiftKey ? 'range' : null);
    this.list.focus();
  }
  async openEntry(e) {
    if (e.isDir) return this.navigate(e.path);
    const af = this.app.vault.getAbstractFileByPath(e.path);
    const ext = splitExt(e.name, false)[1].slice(1).toLowerCase();
    const reg = this.app.viewRegistry;
    const canOpen = reg && reg.isExtensionRegistered ? reg.isExtensionRegistered(ext) : ['md', 'canvas', 'pdf', 'png', 'jpg'].includes(ext);
    if (af instanceof TFile && canOpen) {
      await this.app.workspace.getLeaf('tab').openFile(af);
    } else if (this.app.openWithDefaultApp) {
      this.app.openWithDefaultApp(e.path);
    }
  }
  selectedPaths() {
    return [...this.selected];
  }
  menu(ev, entry) {
    const m = new Menu();
    const sel = this.selectedPaths();
    const otherId = this.other.id;
    if (entry) {
      m.addItem((i) => i.setTitle(t('openItem')).setIcon(entry.isDir ? 'folder-open' : 'file').onClick(() => this.openEntry(entry)));
      m.addSeparator();
      m.addItem((i) => i.setTitle(t('copy')).setIcon('copy').onClick(() => this.view.setClipboard('copy', sel)));
      m.addItem((i) => i.setTitle(t('cut')).setIcon('scissors').onClick(() => this.view.setClipboard('cut', sel)));
    }
    m.addItem((i) =>
      i
        .setTitle(t('paste'))
        .setIcon('clipboard-paste')
        .setDisabled(!this.view.clipboard)
        .onClick(() => this.paste(entry && entry.isDir && sel.length === 1 ? entry.path : this.path))
    );
    if (entry) {
      m.addItem((i) => i.setTitle(t('copyToOther', { p: otherId })).setIcon('copy-plus').onClick(() => this.view.transfer('copy', sel, this.other.path)));
      m.addItem((i) => i.setTitle(t('moveToOther', { p: otherId })).setIcon('move-right').onClick(() => this.view.transfer('move', sel, this.other.path)));
      m.addSeparator();
      m.addItem((i) => i.setTitle(t('rename')).setIcon('pencil').setDisabled(sel.length !== 1).onClick(() => this.startRename(entry.path)));
      m.addItem((i) => i.setTitle(t('del')).setIcon('trash-2').setWarning(true).onClick(() => this.view.remove(sel)));
      m.addSeparator();
      m.addItem((i) => i.setTitle(t('copyPath')).setIcon('link').onClick(() => navigator.clipboard.writeText(sel.join('\n'))));
    }
    m.addItem((i) => i.setTitle(t('newFolder')).setIcon('folder-plus').onClick(() => this.newFolder()));
    m.addItem((i) =>
      i
        .setTitle(t('reveal'))
        .setIcon('external-link')
        .onClick(() => this.app.showInFolder && this.app.showInFolder(entry ? entry.path : this.path || '/'))
    );
    m.showAtMouseEvent(ev);
  }
  async paste(dest) {
    const clip = this.view.clipboard;
    if (!clip) return;
    await this.view.transfer(clip.mode === 'cut' ? 'move' : 'copy', clip.paths, dest);
    if (clip.mode === 'cut') this.view.setClipboard(null);
  }
  async newFolder() {
    try {
      const rel = await this.view.ops.mkdir(this.path);
      await this.refresh();
      this.select(rel);
      this.startRename(rel);
    } catch (e) {
      new Notice(t('failed', { e: e.message }));
    }
  }
  startRename(path) {
    const row = this.rows && this.rows.get(path);
    if (!row) return;
    const nameEl = row.querySelector('.srst-row-name');
    const input = createEl('input', { type: 'text', cls: 'srst-rename' });
    input.value = baseName(path);
    nameEl.replaceWith(input);
    row.draggable = false;
    const isDir = this.view.ops.isDir(path);
    const stem = splitExt(input.value, isDir)[0].length;
    input.focus();
    input.setSelectionRange(0, stem);
    let done = false;
    const finish = async (commit) => {
      if (done) return;
      done = true;
      if (commit && input.value !== baseName(path)) {
        try {
          const np = await this.view.ops.rename(path, input.value);
          this.selected = new Set([np]);
        } catch (e) {
          new Notice(e.message);
        }
      }
      await this.view.refreshAll();
      this.list.focus();
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') finish(true);
      else if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('dblclick', (e) => e.stopPropagation());
  }
  moveCursor(delta, extend) {
    if (!this.entries.length) return;
    const ps = this.entries.map((x) => x.path);
    const cur = this.anchor && ps.includes(this.anchor) ? ps.indexOf(this.anchor) : delta > 0 ? -1 : ps.length;
    const next = Math.max(0, Math.min(ps.length - 1, cur + delta));
    if (extend) {
      const keep = this.anchor;
      this.select(ps[next], 'range');
      this.anchor = keep;
    } else this.select(ps[next]);
    if (!extend) this.anchor = ps[next];
    const row = this.rows.get(ps[next]);
    if (row) row.scrollIntoView({ block: 'nearest' });
  }
  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    const sel = this.selectedPaths();
    let handled = true;
    if (mod && e.key.toLowerCase() === 'c' && sel.length) this.view.setClipboard('copy', sel);
    else if (mod && e.key.toLowerCase() === 'x' && sel.length) this.view.setClipboard('cut', sel);
    else if (mod && e.key.toLowerCase() === 'v') this.paste(this.path);
    else if (mod && e.key.toLowerCase() === 'a') {
      this.selected = new Set(this.entries.map((x) => x.path));
      for (const row of this.rows.values()) row.addClass('is-selected');
    } else if (e.key === 'Delete' && sel.length) this.view.remove(sel);
    else if (e.key === 'F2' && sel.length === 1) this.startRename(sel[0]);
    else if (e.key === 'Enter' && sel.length === 1) {
      const en = this.entries.find((x) => x.path === sel[0]);
      if (en) this.openEntry(en);
    } else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowUp')) this.up();
    else if (e.key === 'ArrowDown') this.moveCursor(1, e.shiftKey);
    else if (e.key === 'ArrowUp') this.moveCursor(-1, e.shiftKey);
    else if (e.key === 'Tab' && !mod) {
      this.other.list.focus();
      this.view.setActive(this.other.id);
    } else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  onDragOver(e, target, el) {
    const types = e.dataTransfer.types;
    if (!types.includes('application/x-srst-files') && !types.includes('application/x-srst-nav')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = types.includes('application/x-srst-nav') ? 'link' : e.ctrlKey ? 'copy' : 'move';
    (el || this.list).addClass('is-drop');
  }
  async onDrop(e, target, el) {
    (el || this.list).removeClass('is-drop');
    const nav = e.dataTransfer.getData('application/x-srst-nav');
    const files = e.dataTransfer.getData('application/x-srst-files');
    if (!nav && !files) return;
    e.preventDefault();
    e.stopPropagation();
    if (nav) {
      this.view.setActive(this.id);
      return this.navigate(nav);
    }
    const { paths } = JSON.parse(files);
    if (paths.includes(target)) return;
    await this.view.transfer(e.ctrlKey ? 'copy' : 'move', paths, target);
  }
}


class SkillTreeView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.ops = new FileOps(this.app);
    this.clipboard = null;
    this.data = null;
    this.cam = { x: 0, y: 0, k: 1 };
    this.query = '';
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return t('title');
  }
  getIcon() {
    return ICON_ID;
  }
  get settings() {
    return this.plugin.settings;
  }

  async onOpen() {
    const root = this.containerEl.children[1];
    root.empty();
    root.addClass('srst-view');
    this.rootEl = root.createDiv({ cls: 'srst-root' });
    this.treeEl = this.rootEl.createDiv({ cls: 'srst-tree' });
    this.splitV = this.rootEl.createDiv({ cls: 'srst-split srst-split-v' });
    this.sideEl = this.rootEl.createDiv({ cls: 'srst-side' });
    const paneAEl = this.sideEl.createDiv();
    this.splitH = this.sideEl.createDiv({ cls: 'srst-split srst-split-h' });
    const paneBEl = this.sideEl.createDiv();
    this.panes = { A: new FilePane(this, 'A', paneAEl), B: new FilePane(this, 'B', paneBEl) };
    this.applyRatios();
    this.bindSplitters();
    this.buildTree();
    this.setActive(this.settings.activePane || 'A');

    this.registerEvent(this.app.vault.on('create', (f) => this.onVaultChange(f.path)));
    this.registerEvent(this.app.vault.on('delete', (f) => this.onVaultChange(f.path)));
    this.registerEvent(this.app.vault.on('rename', (f, old) => this.onVaultChange(f.path, old)));
    this.registerEvent(this.app.vault.on('modify', (f) => /readme/i.test(f.name) && this.onVaultChange(f.path)));

    await Promise.all([this.panes.A.refresh(), this.panes.B.refresh()]);
    await this.rescan(true);
  }
  async onClose() {
    if (this.resizeObs) this.resizeObs.disconnect();
  }


  applyRatios() {
    const s = Math.min(0.7, Math.max(0.15, this.settings.sideRatio));
    this.treeEl.style.flex = `${1 - s} 1 0`;
    this.sideEl.style.flex = `${s} 1 0`;
    const p = Math.min(0.85, Math.max(0.15, this.settings.paneSplit));
    this.panes.A.el.style.flex = `${p} 1 0`;
    this.panes.B.el.style.flex = `${1 - p} 1 0`;
  }
  bindSplitters() {
    const drag = (el, onMove) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.addClass('is-dragging');
        const move = (ev) => {
          onMove(ev);
          this.applyRatios();
        };
        const up = () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeClass('is-dragging');
          this.plugin.saveSoon();
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
      });
    };
    drag(this.splitV, (ev) => {
      const r = this.rootEl.getBoundingClientRect();
      this.settings.sideRatio = Math.min(0.7, Math.max(0.15, (r.right - ev.clientX) / r.width));
    });
    drag(this.splitH, (ev) => {
      const r = this.sideEl.getBoundingClientRect();
      this.settings.paneSplit = Math.min(0.85, Math.max(0.15, (ev.clientY - r.top) / r.height));
    });
  }
  setActive(id) {
    this.settings.activePane = id;
    this.panes.A.setActive(id === 'A');
    this.panes.B.setActive(id === 'B');
    this.plugin.saveSoon();
  }


  buildTree() {
    const bar = this.treeEl.createDiv({ cls: 'srst-toolbar' });
    this.rootBtn = bar.createEl('button', { cls: 'srst-root-btn' });
    this.rootBtn.onclick = () => this.chooseRoot();
    const search = bar.createEl('input', { type: 'search', cls: 'srst-search', attr: { placeholder: t('search') } });
    search.addEventListener('input', () => {
      this.query = search.value.trim().toLowerCase();
      this.applySearch();
    });
    const btn = (icon, label, fn) => {
      const b = bar.createDiv({ cls: 'clickable-icon', attr: { 'aria-label': label } });
      setIcon(b, icon);
      b.onclick = fn;
      return b;
    };
    this.relBtn = btn('waypoints', t('relations'), () => {
      this.settings.showRelations = !this.settings.showRelations;
      this.plugin.saveSoon();
      this.relBtn.toggleClass('is-active', this.settings.showRelations);
      this.render();
    });
    this.relBtn.toggleClass('is-active', this.settings.showRelations);
    btn('maximize', t('fit'), () => this.fit());
    btn('refresh-cw', t('refresh'), () => this.rescan(false));

    this.stage = this.treeEl.createDiv({ cls: 'srst-stage' });
    this.world = this.stage.createDiv({ cls: 'srst-world' });
    this.treeEl.createDiv({ cls: 'srst-hint', text: t('hint') });
    this.bindCamera();
    this.resizeObs = new ResizeObserver(() => {
      if (this.needFit && this.stage.clientWidth > 0) this.fit();
    });
    this.resizeObs.observe(this.stage);
  }
  chooseRoot() {
    new FolderPicker(this.app, async (p) => {
      this.settings.root = p;
      this.plugin.saveSoon();
      await this.rescan(true);
      if (!this.settings.paneA && !this.settings.paneB) {
        this.panes.A.navigate(p);
        this.panes.B.navigate(p);
      }
    }).open();
  }
  onVaultChange(path, old) {
    const root = this.settings.root;
    const inside = (p) => p != null && (root === '' || p === root || p.startsWith(root + '/'));
    if (root != null && (inside(path) || inside(old))) {
      clearTimeout(this.scanTimer);
      this.scanTimer = setTimeout(() => this.rescan(false), 1200);
    }
    clearTimeout(this.paneTimer);
    this.paneTimer = setTimeout(() => {
      this.panes.A.refresh();
      this.panes.B.refresh();
    }, 400);
  }
  async rescan(fit) {
    const root = this.settings.root;
    this.rootBtn.empty();
    setIcon(this.rootBtn.createSpan(), 'folder-tree');
    this.rootBtn.createSpan({ text: root == null ? t('chooseRoot') : root || t('vaultRoot') });
    if (root == null || (root && !this.ops.isDir(root))) {
      this.data = null;
      this.world.empty();
      const e = this.stage.querySelector('.srst-empty') || this.stage.createDiv({ cls: 'srst-empty' });
      e.empty();
      e.createDiv({ text: t('chooseRootHint') });
      e.createEl('button', { text: t('chooseRoot'), cls: 'mod-cta' }).onclick = () => this.chooseRoot();
      return;
    }
    const empty = this.stage.querySelector('.srst-empty');
    if (empty) empty.remove();
    try {
      this.data = await scanRoot(this.app, this.plugin, root);
    } catch (e) {
      new Notice(t('failed', { e: e.message }));
      return;
    }
    this.render();
    if (fit) {
      this.needFit = true;
      this.fit();
    }
  }
  render() {
    const w = this.world;
    w.empty();
    if (!this.data) return;
    const L = (this.lay = layout(this.data));
    const collapsed = new Set(this.settings.collapsed);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'srst-edges');
    svg.setAttribute('width', '1');
    svg.setAttribute('height', '1');
    w.appendChild(svg);
    const path = (d, cls, color) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', cls);
      if (color) p.style.stroke = color;
      svg.appendChild(p);
      return p;
    };
    this.nodeEls = new Map();
    this.edgeEls = [];

    for (const r of [L.hubs.length ? Math.hypot(L.hubs[0].x, L.hubs[0].y) : 0, L.radius + 70]) {
      if (r > 0) path(`M ${r} 0 A ${r} ${r} 0 1 0 ${-r} 0 A ${r} ${r} 0 1 0 ${r} 0`, 'srst-ring');
    }

    for (const h of L.hubs) {
      path(`M 0 0 L ${h.x} ${h.y}`, 'srst-edge srst-edge-root', h.color);
      if (collapsed.has(h.group.name)) continue;
      for (const r of h.group.repos) {
        const lf = L.leaves.get(r.path);
        const d = Math.hypot(lf.x - h.x, lf.y - h.y);
        const c1x = h.x + Math.cos(h.angle) * d * 0.5;
        const c1y = h.y + Math.sin(h.angle) * d * 0.5;
        const c2x = lf.x - Math.cos(lf.angle) * d * 0.35;
        const c2y = lf.y - Math.sin(lf.angle) * d * 0.35;
        const e = path(`M ${h.x} ${h.y} C ${c1x} ${c1y} ${c2x} ${c2y} ${lf.x} ${lf.y}`, 'srst-edge', h.color);
        this.edgeEls.push({ el: e, a: r.path, b: null });
      }
    }
    if (this.settings.showRelations) {
      for (const [a, b] of this.data.relations) {
        const la = L.leaves.get(a);
        const lb = L.leaves.get(b);
        if (!la || !lb || collapsed.has(la.repo.group) || collapsed.has(lb.repo.group)) continue;
        const mx = (la.x + lb.x) / 2;
        const my = (la.y + lb.y) / 2;
        const e = path(`M ${la.x} ${la.y} Q ${mx * 0.55} ${my * 0.55} ${lb.x} ${lb.y}`, 'srst-edge srst-rel', la.color);
        this.edgeEls.push({ el: e, a, b });
      }
    }

    const rootNode = w.createDiv({ cls: 'srst-node srst-core' });
    rootNode.style.left = '0px';
    rootNode.style.top = '0px';
    setIcon(rootNode.createDiv({ cls: 'srst-core-icon' }), 'folder-tree');
    rootNode.createDiv({ cls: 'srst-core-name', text: baseName(this.data.root) || this.app.vault.getName() });
    rootNode.createDiv({ cls: 'srst-core-sub', text: `${this.data.repos.length} ${t('repos')}` });
    rootNode.addEventListener('click', () => this.panes[this.settings.activePane].navigate(this.data.root));

    for (const h of L.hubs) {
      const n = w.createDiv({ cls: 'srst-node srst-hub' });
      n.style.left = h.x + 'px';
      n.style.top = h.y + 'px';
      n.style.setProperty('--srst-c', h.color);
      const isCol = collapsed.has(h.group.name);
      n.toggleClass('is-collapsed', isCol);
      n.createDiv({ cls: 'srst-hub-name', text: h.group.name });
      n.createDiv({ cls: 'srst-hub-count', text: String(h.group.repos.length) });
      n.addEventListener('click', () => {
        const set = new Set(this.settings.collapsed);
        set.has(h.group.name) ? set.delete(h.group.name) : set.add(h.group.name);
        this.settings.collapsed = [...set];
        this.plugin.saveSoon();
        this.render();
      });
    }

    for (const lf of L.leaves.values()) {
      const r = lf.repo;
      if (collapsed.has(r.group)) continue;
      const n = w.createDiv({ cls: 'srst-node srst-leaf' });
      n.style.left = lf.x + 'px';
      n.style.top = lf.y + 'px';
      n.style.width = CARD_W + 'px';
      n.style.setProperty('--srst-c', lf.color);
      n.draggable = true;
      n.setAttr('aria-label', `${r.name}\n${r.meaning || ''}`.trim());
      n.setAttr('data-tooltip-delay', '600');
      const head = n.createDiv({ cls: 'srst-leaf-head' });
      setIcon(head.createSpan({ cls: 'srst-leaf-icon' }), r.isGit ? 'git-branch' : 'folder');
      head.createSpan({ cls: 'srst-leaf-name', text: r.display });
      n.marks = head.createSpan({ cls: 'srst-marks' });
      if (r.meaning) n.createDiv({ cls: 'srst-leaf-desc', text: r.meaning });
      if (r.tags.length) {
        const tg = n.createDiv({ cls: 'srst-tags' });
        for (const x of r.tags.slice(0, 3)) tg.createSpan({ cls: 'srst-tag', text: x.label, attr: { title: x.title } });
      }
      n.addEventListener('click', (e) => {
        const id = e.shiftKey ? (this.settings.activePane === 'A' ? 'B' : 'A') : this.settings.activePane;
        this.panes[id].navigate(r.path);
      });
      n.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.leafMenu(e, r);
      });
      n.addEventListener('mouseenter', () => this.focusLeaf(r.path));
      n.addEventListener('mouseleave', () => this.focusLeaf(null));
      n.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/x-srst-nav', r.path);
        e.dataTransfer.effectAllowed = 'link';
      });
      this.nodeEls.set(r.path, n);
    }
    this.applyCam();
    this.applySearch();
    this.updateMarks();
  }
  leafMenu(e, r) {
    const m = new Menu();
    m.addItem((i) => i.setTitle(t('openA')).setIcon('panel-top').onClick(() => this.panes.A.navigate(r.path)));
    m.addItem((i) => i.setTitle(t('openB')).setIcon('panel-bottom').onClick(() => this.panes.B.navigate(r.path)));
    if (r.readme) {
      m.addItem((i) =>
        i
          .setTitle(t('openReadme'))
          .setIcon('book-open')
          .onClick(() => {
            const f = this.app.vault.getAbstractFileByPath(r.readme);
            if (f instanceof TFile) this.app.workspace.getLeaf('tab').openFile(f);
          })
      );
    }
    m.addSeparator();
    m.addItem((i) =>
      i
        .setTitle(t('setGroup'))
        .setIcon('tag')
        .onClick(() =>
          new PromptModal(this.app, t('groupPrompt'), this.settings.groupOverrides[r.path] || r.group, (v) => {
            v = v.trim();
            if (v) this.settings.groupOverrides[r.path] = v;
            else delete this.settings.groupOverrides[r.path];
            this.plugin.saveSoon();
            this.rescan(false);
          }).open()
        )
    );
    if (this.settings.groupOverrides[r.path]) {
      m.addItem((i) =>
        i
          .setTitle(t('clearGroup'))
          .setIcon('rotate-ccw')
          .onClick(() => {
            delete this.settings.groupOverrides[r.path];
            this.plugin.saveSoon();
            this.rescan(false);
          })
      );
    }
    m.addSeparator();
    m.addItem((i) => i.setTitle(t('copyPath')).setIcon('link').onClick(() => navigator.clipboard.writeText(r.path)));
    m.addItem((i) => i.setTitle(t('reveal')).setIcon('external-link').onClick(() => this.app.showInFolder && this.app.showInFolder(r.path)));
    m.showAtMouseEvent(e);
  }
  focusLeaf(path) {
    if (!this.nodeEls) return;
    this.stage.toggleClass('srst-focus', !!path);
    const related = new Set(path ? [path] : []);
    for (const e of this.edgeEls) {
      const on = !!path && (e.a === path || e.b === path);
      e.el.classList.toggle('is-related', on);
      if (on && e.b) {
        related.add(e.a);
        related.add(e.b);
      }
    }
    for (const [p, n] of this.nodeEls) {
      n.toggleClass('is-related', related.has(p) && p !== path);
      n.toggleClass('is-hover', p === path);
    }
  }
  applySearch() {
    if (!this.nodeEls || !this.data) return;
    const q = this.query;
    for (const r of this.data.repos) {
      const n = this.nodeEls.get(r.path);
      if (!n) continue;
      const hay = (r.name + ' ' + r.meaning + ' ' + r.group + ' ' + r.tags.map((x) => x.label).join(' ')).toLowerCase();
      const hit = !q || hay.includes(q);
      n.toggleClass('is-dim', !!q && !hit);
      n.toggleClass('is-match', !!q && hit);
    }
  }
  updateMarks() {
    if (!this.nodeEls || !this.data) return;
    for (const [p, n] of this.nodeEls) {
      n.marks.empty();
      for (const id of ['A', 'B']) {
        const pp = this.panes[id].path;
        if (pp === p || pp.startsWith(p + '/')) n.marks.createSpan({ cls: 'srst-mark srst-mark-' + id, text: id });
      }
    }
  }


  applyCam() {
    const c = this.cam;
    this.world.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.k})`;
    this.stage.style.setProperty('--srst-k', String(c.k));
  }
  fit() {
    if (!this.lay) return;
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    if (!w || !h) return;
    this.needFit = false;
    const R = this.lay.radius + CARD_W / 2 + 30;
    const k = Math.min(1.4, Math.max(0.15, Math.min(w, h) / (2 * R)));
    this.cam = { x: w / 2, y: h / 2, k };
    this.applyCam();
  }
  bindCamera() {
    const st = this.stage;
    st.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = st.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        const c = this.cam;
        const k = Math.min(3, Math.max(0.1, c.k * Math.exp(-e.deltaY * 0.0015)));
        c.x = mx - ((mx - c.x) * k) / c.k;
        c.y = my - ((my - c.y) * k) / c.k;
        c.k = k;
        this.applyCam();
      },
      { passive: false }
    );
    st.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 1) return;
      if (e.button === 0 && e.target.closest('.srst-node')) return;
      e.preventDefault();
      st.setPointerCapture(e.pointerId);
      st.addClass('is-panning');
      const sx = e.clientX - this.cam.x;
      const sy = e.clientY - this.cam.y;
      const move = (ev) => {
        this.cam.x = ev.clientX - sx;
        this.cam.y = ev.clientY - sy;
        this.applyCam();
      };
      const up = () => {
        st.removeEventListener('pointermove', move);
        st.removeEventListener('pointerup', up);
        st.removeClass('is-panning');
      };
      st.addEventListener('pointermove', move);
      st.addEventListener('pointerup', up);
    });
    st.addEventListener('dblclick', (e) => {
      if (!e.target.closest('.srst-node')) this.fit();
    });
  }


  setClipboard(mode, paths) {
    this.clipboard = mode ? { mode, paths: paths.slice() } : null;
    if (mode) new Notice(t(mode === 'cut' ? 'cutDone' : 'copied', { n: paths.length }));
    this.panes.A.renderList();
    this.panes.B.renderList();
  }
  async transfer(mode, paths, destDir) {
    const made = [];
    for (const p of paths) {
      try {
        if (!this.ops.exists(p)) continue;
        made.push(mode === 'copy' ? await this.ops.copy(p, destDir) : await this.ops.move(p, destDir));
      } catch (e) {
        new Notice(t('failed', { e: e.message }));
      }
    }
    await this.refreshAll();
    for (const pane of [this.panes.A, this.panes.B]) {
      if (pane.path === destDir) {
        pane.selected = new Set(made);
        pane.renderList();
      }
    }
  }
  remove(paths) {
    const run = async () => {
      for (const p of paths) {
        try {
          await this.ops.trash(p);
        } catch (e) {
          new Notice(t('failed', { e: e.message }));
        }
      }
      await this.refreshAll();
    };
    if (!this.settings.confirmDelete) return run();
    new ConfirmModal(this.app, t('confirmDelete', { n: paths.length }), paths.map(baseName), t('deleteBtn'), run).open();
  }
  async refreshAll() {
    for (const pane of [this.panes.A, this.panes.B]) {
      if (pane.path && !this.ops.isDir(pane.path)) {
        pane.path = parentRel(pane.path);
        while (pane.path && !this.ops.isDir(pane.path)) pane.path = parentRel(pane.path);
        this.settings['pane' + pane.id] = pane.path;
      }
    }
    await Promise.all([this.panes.A.refresh(), this.panes.B.refresh()]);
    clearTimeout(this.scanTimer);
    this.scanTimer = setTimeout(() => this.rescan(false), 300);
  }
}


class SkillTreeSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const el = this.containerEl;
    el.empty();
    const s = this.plugin.settings;
    new Setting(el)
      .setName(t('showHidden'))
      .setDesc(t('showHiddenDesc'))
      .addToggle((tg) =>
        tg.setValue(s.showHidden).onChange((v) => {
          s.showHidden = v;
          this.plugin.saveSoon();
          this.plugin.forEachView((v2) => v2.refreshAll());
        })
      );
    new Setting(el).setName(t('confirmDeleteSet')).addToggle((tg) =>
      tg.setValue(s.confirmDelete).onChange((v) => {
        s.confirmDelete = v;
        this.plugin.saveSoon();
      })
    );
    new Setting(el)
      .setName(t('clearOverrides'))
      .setDesc(t('clearOverridesDesc', { n: Object.keys(s.groupOverrides).length }))
      .addButton((b) =>
        b.setButtonText(t('clear')).onClick(() => {
          s.groupOverrides = {};
          this.plugin.saveSoon();
          this.plugin.forEachView((v) => v.rescan(false));
          this.display();
        })
      );
  }
}


class RepoSkillTreePlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.settings.groupOverrides = Object.assign({}, this.settings.groupOverrides);
    obsidian.addIcon(ICON_ID, ICON_SVG);
    this.registerView(VIEW_TYPE, (leaf) => new SkillTreeView(leaf, this));
    this.addRibbonIcon(ICON_ID, t('open'), () => this.activate());
    this.addCommand({ id: 'open', name: t('open'), callback: () => this.activate() });
    this.addSettingTab(new SkillTreeSettingTab(this.app, this));
  }
  onunload() {
    clearTimeout(this.saveTimer);
  }
  saveSoon() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveData(this.settings), 500);
  }
  forEachView(fn) {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof SkillTreeView) fn(leaf.view);
  }
  async activate() {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (existing) return this.app.workspace.revealLeaf(existing);
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
}

module.exports = RepoSkillTreePlugin;
module.exports.internals = { parseRootReadme, readmeSummary, commonPrefix, layout, SkillTreeView };
