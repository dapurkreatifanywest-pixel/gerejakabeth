import { siteFetch } from './platform.js';

const EDITABLE = 'h1,h2,h3,p,strong,small,cite,blockquote,a,.label,img';
const IGNORE = '[data-cms-ignore],#videos-status,.media-play,[data-video-title],[data-video-status]';
const BUNDLED_NAME = /^(?:\.\/)?\/?assets\/[a-z0-9.-]+$/i;
const UPLOADED_NAME = /^\/api\/assets\/[0-9a-f-]{36}\.(?:jpg|png|webp|pdf)$/;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
const TYPES = {
  image: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
  file: 'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf',
  document: 'application/pdf,.pdf',
};

export function safeUrl(value) {
  if (BUNDLED_NAME.test(value) || UPLOADED_NAME.test(value)) return value;
  try {
    const url = new URL(value);
    if ((url.protocol === 'https:' && !url.username && !url.password)
        || ['mailto:', 'tel:'].includes(url.protocol)) return url.href;
  } catch { /* Empty or invalid links are ignored. */ }
  return '';
}

export function escapeHtml(text = '') {
  return String(text).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function textLabel(element) {
  if (/^H[1-3]$/.test(element.tagName)) return 'Judul bagian';
  if (element.matches('.eyebrow,.label')) return 'Label bagian';
  if (element.matches('A')) return 'Teks tautan atau tombol';
  if (element.matches('BLOCKQUOTE,CITE')) return 'Kutipan atau referensi';
  return 'Teks';
}

function entries(root, scope = '') {
  const editable = [];
  for (const element of root.querySelectorAll(EDITABLE)) {
    if (element.closest(IGNORE)) continue;
    for (const node of element.childNodes) {
      const value = node.nodeType === Node.TEXT_NODE ? node.nodeValue.trim() : '';
      if (!value || !/[\p{L}\p{N}]/u.test(value)) continue;
      editable.push({
        id: `${scope}text:${value}`, label: textLabel(element), value,
        type: value.length > 90 ? 'multiline' : 'text',
        apply: next => { node.nodeValue = node.nodeValue.replace(value, () => next); },
      });
    }
    const attribute = element.matches('IMG') ? 'src' : 'href';
    const value = element.getAttribute(attribute);
    if (!value || !safeUrl(value)) continue;
    const type = attribute === 'src' ? 'image' : 'url';
    const caption = (element.getAttribute('alt') || element.textContent).trim();
    editable.push({
      id: `${scope}${attribute}:${value}${type === 'image' ? '|' + caption : ''}`, label: caption ? `${type === 'image' ? 'Gambar' : 'Tautan'} · ${caption}` : 'Gambar',
      value, type,
      apply: next => {
        const checked = safeUrl(next);
        if (checked) element.setAttribute(attribute, checked);
      },
    });
    if (type === 'image' && caption) {
      editable.push({
        id: `${scope}alt:${caption}`, label: 'Deskripsi gambar', value: caption, type: 'text',
        apply: next => element.setAttribute('alt', next),
      });
    }
  }
  return editable;
}

export function inspectMarkup(markup, scope) {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return Array.from(new Map(entries(template.content, scope).map(field => [field.id, field])).values());
}

export function applyEdits(root, fields, scope) {
  if (!fields) return;
  for (const { id, apply } of entries(root, scope)) {
    if (Object.hasOwn(fields, id)) apply(fields[id]);
  }
}

async function requestJson(path, options) {
  const response = await siteFetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Permintaan gagal. Coba lagi.');
  return data;
}

function uploadPicker(input, type) {
  const group = document.createElement('div');
  group.className = 'cms-file';
  group.append(input);

  const button = document.createElement('button');
  button.className = 'btn soft';
  button.type = 'button';
  button.textContent = 'Pilih file';
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = TYPES[type];
  picker.hidden = true;
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  button.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      status.textContent = 'Ukuran file maksimal 8 MB.';
      picker.value = '';
      return;
    }

    button.disabled = true;
    input.disabled = true;
    status.textContent = 'Mengunggah…';
    try {
      const mime = file.type || MIME[file.name.split('.').at(-1).toLowerCase()];
      const { url } = await requestJson('/api/admin/assets', {
        method: 'POST', body: file,
        headers: { 'Content-Type': mime || 'application/octet-stream' },
      });
      input.value = url;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      status.textContent = 'File siap. Klik Simpan dan Terbitkan untuk menampilkannya.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      picker.value = '';
      button.disabled = false;
      input.disabled = false;
    }
  });
  group.append(button, picker, status);
  return group;
}

function control(parent, label, value, onChange, options = {}) {
  const field = document.createElement('div');
  field.className = 'cms-field';
  const caption = document.createElement('label');
  const input = document.createElement(options.type === 'multiline' ? 'textarea' : 'input');
  input.id = 'field-' + crypto.randomUUID();
  input.value = value;
  input.maxLength = options.max || 8000;
  input.placeholder = options.placeholder || '';
  if (input.tagName === 'TEXTAREA') input.rows = 3;
  caption.htmlFor = input.id;
  caption.textContent = label;
  input.addEventListener('input', () => onChange(input.value));
  const usePicker = Object.hasOwn(TYPES, options.type);
  field.append(caption, usePicker ? uploadPicker(input, options.type) : input);
  parent.append(field);
  return input;
}

function listEditor(container, definition, rows, onChange) {
  const section = document.createElement('section');
  section.className = 'cms-block';
  const heading = document.createElement('h3');
  heading.textContent = definition.label;
  const list = document.createElement('div');
  const add = document.createElement('button');
  add.className = 'btn soft';
  add.type = 'button';
  add.textContent = 'Tambah item';
  section.append(heading, list, add);
  container.append(section);

  function update() {
    add.disabled = rows.length >= 80;
    list.replaceChildren();
    rows.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = 'cms-row';
      const first = control(row, 'Judul atau keterangan', item[0], text => {
        rows[index][0] = text;
        onChange();
      }, { max: 240 });
      control(row, definition.type === 'section' ? 'Isi bagian' : 'Tautan atau lokasi file', item[1], url => {
        rows[index][1] = url.trim();
        onChange();
      }, { type: definition.type === 'section' ? 'multiline' : definition.type, max: definition.type === 'section' ? 8000 : 2048, placeholder: definition.type === 'section' ? '' : 'https://…' });
      const buttons = document.createElement('div');
      buttons.className = 'cms-row-actions';
      for (const [caption, offset] of [['Naik', -1], ['Turun', 1], ['Keluarkan', 0]]) {
        const button = document.createElement('button');
        button.className = 'btn soft';
        button.type = 'button';
        button.textContent = caption;
        button.setAttribute('aria-label', `${caption} · item ${index + 1}`);
        button.disabled = offset !== 0 && !rows[index + offset];
        button.addEventListener('click', () => {
          if (offset) [rows[index], rows[index + offset]] = [rows[index + offset], rows[index]];
          else rows.splice(index, 1);
          onChange();
          update();
        });
        buttons.append(button);
      }
      row.append(buttons);
      list.append(row);
      if (index === rows.length - 1 && !item[0] && !item[1]) first.focus();
    });
  }
  add.addEventListener('click', () => {
    rows.push(['', '']);
    onChange();
    update();
  });
  update();
}

function editorSection(title) {
  const section = document.createElement('section');
  section.className = 'cms-block';
  const heading = document.createElement('h3');
  heading.textContent = title;
  section.append(heading);
  return section;
}

function openVideoUpload(layout, onSaved) {
  const dialog = document.createElement('dialog');
  dialog.className = 'cms-upload-dialog';
  dialog.setAttribute('aria-labelledby', 'cms-upload-heading');
  dialog.innerHTML = `<form class="upload-panel">
    <h3 id="cms-upload-heading">Unggah Video</h3>
    <label for="cms-video-title">Judul video</label>
    <input id="cms-video-title" name="title" minlength="2" maxlength="120" required autofocus>
    <label for="cms-video-file">File video</label>
    <input id="cms-video-file" name="video" type="file" accept="video/mp4,video/webm,.mp4,.webm" aria-describedby="cms-video-limit" required>
    <small id="cms-video-limit">MP4 atau WebM, maksimal 25 MB.</small>
    <div class="actions"><button type="submit" class="btn primary">Simpan Video</button><button type="button" class="btn soft">Batal</button></div>
    <p class="upload-status" role="status"></p>
  </form>`;

  const form = dialog.querySelector('form');
  const status = form.querySelector('.upload-status');
  let uploading = false;
  dialog.addEventListener('cancel', event => {
    if (uploading) event.preventDefault();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  form.querySelector('[type=button]').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (uploading) return;
    const file = form.elements.video.files[0];
    if (!file) return;
    const title = form.elements.title.value.trim();
    if (title.length < 2) {
      status.textContent = 'Judul video minimal dua karakter.';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      status.textContent = 'Ukuran video melebihi 25 MB.';
      return;
    }
    const type = file.type || (/\.webm$/i.test(file.name) ? 'video/webm' : 'video/mp4');

    uploading = true;
    const controls = [...form.elements];
    controls.forEach(control => { control.disabled = true; });
    status.textContent = 'Sedang mengunggah video…';
    try {
      await requestJson('/api/admin/videos', {
        method: 'POST',
        body: file,
        headers: { 'Content-Type': type, 'X-Video-Title': encodeURIComponent(title) },
      });
      dialog.close();
      onSaved();
    } catch (error) {
      status.textContent = error.message || 'Gagal mengunggah video. Coba lagi.';
    } finally {
      uploading = false;
      controls.forEach(control => { control.disabled = false; });
    }
  });
  layout.append(dialog);
  dialog.showModal();
}

export async function showAdmin(root, definitions, initialKey) {
  root.innerHTML = '<div class="wrap section"><h1>Admin Konten</h1><p role="status">Memuat pengelola konten…</p></div>';
  document.title = 'Admin Konten | Gereja Kabeth Suli';
  const loadingRoot = root.firstElementChild;
  let content;
  let version;
  try {
    ({ content, version } = await requestJson('/api/admin/content'));
  } catch (error) {
    if (loadingRoot.isConnected) loadingRoot.querySelector('p').textContent = error.message;
    return;
  }
  if (!loadingRoot.isConnected) return;

  root.innerHTML = `<div class="wrap cms">
    <header class="cms-head"><div><h1>Admin Konten</h1><p>Kelola halaman website dan arsip jemaat.</p></div><div class="actions cms-head-actions"><a class="btn ghost" href="#/beranda">Buka Website</a></div></header>
    <div class="cms-layout"><aside class="cms-sidebar"><label for="cms-page">Menu dan submenu</label><select id="cms-page"></select><nav aria-label="Halaman yang bisa diedit"></nav></aside>
    <form class="cms-editor"><div class="cms-editor-top"><h2></h2><a class="btn ghost" data-view-page target="_blank" rel="noopener">Lihat Halaman</a></div>
    <div data-cms-form></div><div class="cms-save"><button class="btn primary" type="submit" disabled>Simpan dan Terbitkan</button><p aria-live="polite"></p></div></form></div></div>`;

  const layout = root.querySelector('.cms');
  const sidebar = layout.querySelector('nav');
  const picker = layout.querySelector('select');
  const form = layout.querySelector('form');
  const editor = form.querySelector('[data-cms-form]');
  const save = form.querySelector('[type=submit]');
  const status = form.querySelector('.cms-save p');
  const drafts = new Map();
  const dirty = new Set();
  const allPages = Object.fromEntries(definitions.flatMap(group => group.pages.map(page => [page.key, page])));
  let key = Object.hasOwn(allPages, initialKey) ? initialKey : 'beranda';
  let saving = false;

  function draftFor(page) {
    if (!drafts.has(page.key)) {
      const stored = content[page.key] || {};
      drafts.set(page.key, {
        title: stored.title || page.title,
        description: stored.description ?? page.description,
        fields: { ...stored.fields },
        lists: Object.fromEntries(page.lists.map(list => [list.key, structuredClone(stored.lists?.[list.key] ?? list.rows)])),
        videos: { ...stored.videos },
      });
    }
    return drafts.get(page.key);
  }

  const markChanged = () => {
    dirty.add(key);
    save.disabled = saving;
    status.textContent = 'Ada perubahan yang belum diterbitkan.';
  };

  function addVideoControls(container, draft) {
    const section = editorSection('Kelola video yang tersimpan');
    const upload = document.createElement('button');
    upload.className = 'btn primary';
    upload.type = 'button';
    upload.textContent = 'Unggah Video';
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    const rows = document.createElement('div');
    section.append(upload, message, rows);
    container.append(section);

    let revision = 0;
    async function refresh(announcement) {
      const request = ++revision;
      message.textContent = announcement || 'Memuat arsip…';
      try {
        const { videos } = await requestJson('/api/admin/videos');
        if (!section.isConnected || request !== revision) return;
        message.textContent = announcement || (videos.length ? '' : 'Belum ada video yang diunggah.');
        rows.replaceChildren();
        for (const video of videos) {
          const row = document.createElement('div');
          row.className = 'cms-video-row';
          const current = draft.videos[video.id] || { title: video.title, hidden: video.hidden };
          control(row, 'Judul video', current.title, title => {
            current.title = title;
            draft.videos[video.id] = current;
            markChanged();
          }, { max: 120 });
          const label = document.createElement('label');
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.checked = current.hidden;
          check.addEventListener('change', () => {
            current.hidden = check.checked;
            draft.videos[video.id] = current;
            markChanged();
          });
          label.append(check, ' Sembunyikan dari arsip');
          row.append(label);
          rows.append(row);
        }
      } catch (error) {
        if (section.isConnected && request === revision) message.textContent = announcement
          ? announcement + ' Muat ulang admin untuk memperbarui daftar.'
          : error.message;
      }
    }

    upload.addEventListener('click', () => openVideoUpload(layout, () => {
      refresh('Video berhasil disimpan dan sudah tampil di arsip.');
    }));
    refresh();
  }

  function showPage(next) {
    if (saving || editor.querySelector('input:disabled')) return;
    key = next;
    const page = allPages[key];
    const draft = draftFor(page);
    picker.value = key;
    sidebar.querySelectorAll('button').forEach(button => {
      if (button.dataset.page === key) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    form.querySelector('h2').textContent = draft.title || page.title;
    const view = form.querySelector('[data-view-page]');
    view.href = key === 'identitas' ? '#/beranda' : '#/' + key;
    editor.replaceChildren();
    save.disabled = !dirty.has(key);
    status.textContent = dirty.has(key) ? 'Ada perubahan yang belum diterbitkan.' : '';

    const general = editorSection('Informasi halaman');
    if (key !== 'identitas') {
      control(general, 'Judul halaman dan label menu', draft.title, nextTitle => {
        draft.title = nextTitle;
        markChanged();
      }, { max: 130 }).required = true;
      if (key !== 'beranda') control(general, 'Deskripsi halaman', draft.description, nextDescription => {
        draft.description = nextDescription;
        markChanged();
      }, { max: 1200, type: 'multiline' });
      editor.append(general);
    }
    if (page.fields.length) {
      const fields = editorSection(key === 'identitas' ? 'Header dan footer' : 'Teks dan media halaman');
      for (const field of page.fields) {
        control(fields, field.label, draft.fields[field.id] ?? field.value, nextValue => {
          if (nextValue === field.value) delete draft.fields[field.id];
          else draft.fields[field.id] = nextValue;
          markChanged();
        }, { type: field.type, max: field.type === 'image' || field.type === 'url' ? 2048 : 8000 });
      }
      editor.append(fields);
    }
    for (const list of page.lists) listEditor(editor, list, draft.lists[list.key], markChanged);
    if (key === 'video') addVideoControls(editor, draft);
  }

  for (const group of definitions) {
    const block = document.createElement('div');
    block.className = 'cms-menu-group';
    const options = document.createElement('optgroup');
    options.label = group.label;
    for (const [index, page] of group.pages.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.page = page.key;
      button.className = index > 0 ? 'cms-child' : '';
      button.textContent = content[page.key]?.title || page.title;
      button.addEventListener('click', () => showPage(page.key));
      block.append(button);
      options.append(new Option(button.textContent, page.key));
    }
    sidebar.append(block);
    picker.append(options);
  }
  picker.addEventListener('change', () => {
    showPage(picker.value);
    picker.value = key;
  });
  showPage(key);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || !dirty.has(key) || editor.querySelector('input:disabled')) return;
    const draft = drafts.get(key);
    const page = {
      ...draft,
      title: draft.title.trim(),
      lists: Object.fromEntries(Object.entries(draft.lists).map(([name, rows]) => [
        name, rows.filter(([title, url]) => title.trim() || url.trim()).map(([title, url]) => [title.trim(), url.trim()]),
      ])),
    };
    if (!page.title || Object.entries(page.lists).some(([key, rows]) => rows.some(([title, value]) => !title || (key !== 'extra' && value && !safeUrl(value))))) {
      status.textContent = 'Lengkapi judul setiap item dan periksa tautannya.';
      return;
    }
    const invalid = Object.entries(page.fields).some(([field, value]) => /^(?:[^:]+\|)?(?:href|src):/.test(field) && !safeUrl(value));
    if (invalid) {
      status.textContent = 'Gunakan tautan HTTPS atau file yang diunggah.';
      return;
    }

    saving = true;
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    status.textContent = 'Menerbitkan…';
    try {
      ({ version } = await requestJson('/api/admin/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, page, version }),
      }));
      content[key] = page;
      form.querySelector('h2').textContent = page.title;
      sidebar.querySelector('[aria-current="page"]').textContent = page.title;
      picker.selectedOptions[0].textContent = page.title;
      dirty.delete(key);
      status.textContent = 'Perubahan sudah terbit.';
      root.dispatchEvent(new CustomEvent('cms-published', { detail: { key, page } }));
    } catch (error) {
      status.textContent = error.message;
    } finally {
      saving = false;
      controls.forEach(control => { control.disabled = false; });
      save.disabled = !dirty.has(key);
    }
  });
}
