import { createClient } from '@supabase/supabase-js';
import { Upload } from 'tus-js-client';

const config = globalThis.KABETH_CONFIG || {};
const demo = globalThis.KABETH_OFFLINE === true || !config.supabaseUrl || !config.supabasePublishableKey;
const supabase = demo ? null : createClient(config.supabaseUrl, config.supabasePublishableKey);
const mediaUrls = new Map();
const demoAssets = new Map();
const demoVideos = new Map();
let demoState = { version: 0, settings: {} };

if (demo) {
  try {
    const stored = JSON.parse(localStorage.getItem('kabeth-cms-demo-v1'));
    if (stored?.settings && Number.isInteger(stored.version)) demoState = stored;
  } catch { /* A file:// browser may disable local persistence. */ }
}

const assetPattern = /^\/api\/assets\/([0-9a-f-]{36}\.(?:jpg|png|webp|pdf))$/i;
const types = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf',
  'video/mp4': 'mp4', 'video/webm': 'webm',
};

export function mediaUrl(raw) {
  if (/^(?:\.\/|\/)?assets\/[a-z0-9.-]+$/i.test(raw)) {
    const path = 'assets/' + raw.split('/').at(-1);
    return globalThis.KABETH_ASSETS?.[path] || new URL(path, document.baseURI).href;
  }
  const asset = assetPattern.exec(raw);
  if (asset) return mediaUrls.get(asset[1]) || demoAssets.get(asset[1]) || '';
  return raw;
}

export function hydrateMedia(root) {
  for (const element of root.querySelectorAll('img[src],a[href]')) {
    const attribute = element.matches('img') ? 'src' : 'href';
    const value = element.getAttribute(attribute);
    const url = mediaUrl(value);
    if (url !== value) {
      if (url) element.setAttribute(attribute, url);
      else element.removeAttribute(attribute);
    }
  }
}

const okay = data => Response.json(data);
const failed = (message, status = 400) => Response.json({ error: message }, { status });

export async function getAccess() {
  if (demo) return { demo, signedIn: true, canManage: true };
  const { data } = await supabase.auth.getSession();
  const signedIn = Boolean(data.session);
  if (!signedIn) return { demo, signedIn: false, canManage: false };
  const { data: allowed, error } = await supabase.rpc('is_cms_admin');
  if (error) throw error;
  return { demo, signedIn, canManage: allowed === true };
}

export async function signIn(email, password) {
  if (demo) return;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut() {
  if (demo) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  location.replace('#/admin');
  location.reload();
}

const fileType = (options, file) => new Headers(options.headers).get('Content-Type') || file.type;

async function signedPaths(bucket, paths, ttl) {
  const result = new Map();
  for (let start = 0; start < paths.length; start += 75) {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths.slice(start, start + 75), ttl);
    if (error) throw error;
    for (const record of data || []) if (record.signedUrl) result.set(record.path, record.signedUrl);
  }
  return result;
}

async function resolveAssets(content) {
  const names = new Set();
  function collect(value) {
    if (typeof value === 'string') {
      const match = assetPattern.exec(value);
      if (match) names.add(match[1]);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(collect);
    }
  }
  collect(content);
  if (!names.size) return;
  // A signed URL keeps opening images and documents while this page is in use.
  const signed = await signedPaths('cms-media', [...names], 60 * 60);
  for (const [path, url] of signed) mediaUrls.set(path, url);
}

const errorStatus = error => ({ '42501': 403, '40001': 409, '22023': 400, '23514': 400 })[error.code] || 500;
function must({ data, error }) {
  if (error) throw error;
  return data;
}

function storageEndpoint() {
  if (config.supabaseStorageUrl) return new URL('/storage/v1/upload/resumable', config.supabaseStorageUrl).href;
  const url = new URL(config.supabaseUrl);
  if (/^[a-z0-9]+\.supabase\.co$/.test(url.hostname)) url.hostname = url.hostname.replace('.supabase.co', '.storage.supabase.co');
  return new URL('/storage/v1/upload/resumable', url).href;
}

async function storeFile(bucket, path, file, type) {
  if (file.size <= 6 * 1024 * 1024) {
    must(await supabase.storage.from(bucket).upload(path, file, { contentType: type, upsert: false }));
    return;
  }

  const accessToken = must(await supabase.auth.getSession()).session?.access_token;
  if (!accessToken) throw new Error('Sesi admin berakhir. Silakan masuk kembali.');
  await new Promise((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: storageEndpoint(),
      retryDelays: [0, 1500, 3000, 5000, 10000],
      headers: { authorization: 'Bearer ' + accessToken, apikey: config.supabasePublishableKey },
      metadata: { bucketName: bucket, objectName: path, contentType: type, cacheControl: '3600' },
      chunkSize: 6 * 1024 * 1024,
      uploadDataDuringCreation: true,
      storeFingerprintForResuming: false,
      removeFingerprintOnSuccess: true,
      onError: reject,
      onSuccess: resolve,
    });
    upload.start();
  });
}

function checkFile(file, options, video) {
  const type = fileType(options, file);
  const max = video ? 25 : 8;
  if (!types[type] || video !== type.startsWith('video/')) {
    throw new Error(video ? 'Pilih video MP4 atau WebM.' : 'Pilih file JPG, PNG, WebP, atau PDF.');
  }
  if (!file.size || file.size > max * 1024 * 1024) throw new Error(`Ukuran file harus antara 1 byte dan ${max} MB.`);
  return type;
}

const publicVideo = (video, url) => ({ id: video.id, title: video.title, date: video.created_at, url });

async function signedVideoPaths(videos) {
  try {
    return await signedPaths('cms-videos', videos.map(video => video.path), 600);
  } catch {
    return new Map();
  }
}

async function listVideos(admin = false, limit = 600) {
  let query = supabase.from('cms_videos').select('id,path,title,hidden,created_at').order('created_at', { ascending: false });
  if (!admin) query = query.eq('hidden', false);
  const videos = must(await query.limit(limit)) || [];
  if (admin) return { videos: videos.map(video => ({ ...publicVideo(video), hidden: video.hidden })) };
  const urls = await signedVideoPaths(videos);
  return { videos: videos.map(video => publicVideo(video, urls.get(video.path))) };
}

function updateDemo(key, page, version) {
  if (version !== demoState.version) return failed('Konten berubah. Muat ulang dan coba lagi.', 409);
  const { videos, ...content } = page;
  if (key === 'video') for (const [id, edit] of Object.entries(videos || {})) {
    const item = demoVideos.get(id);
    if (item) Object.assign(item, edit);
  }
  demoState = { version: demoState.version + 1, settings: { ...demoState.settings, [key]: content } };
  try { localStorage.setItem('kabeth-cms-demo-v1', JSON.stringify(demoState)); } catch { /* Memory fallback. */ }
  return okay({ version: demoState.version });
}

async function demoFetch(path, options) {
  const method = options.method || 'GET';
  if (path === '/api/content') return okay({ settings: demoState.settings, canManage: true });
  if (path === '/api/admin/content' && method === 'GET') return okay({ content: demoState.settings, version: demoState.version });
  if (path === '/api/admin/content' && method === 'PUT') {
    const { key, page, version } = JSON.parse(options.body);
    return updateDemo(key, page, version);
  }
  if (method === 'GET' && ['/api/videos', '/api/videos/latest', '/api/admin/videos'].includes(path)) {
    const videos = [...demoVideos.values()].reverse();
    if (path === '/api/admin/videos') return okay({ videos });
    const visible = videos.filter(video => !video.hidden);
    return okay({ videos: path === '/api/videos/latest' ? visible.slice(0, 1) : visible });
  }
  if (path === '/api/admin/videos' && method === 'POST') {
    const type = checkFile(options.body, options, true);
    const id = crypto.randomUUID();
    const title = decodeURIComponent(new Headers(options.headers).get('X-Video-Title') || '').trim();
    if (title.length < 2 || title.length > 120) return failed('Judul video harus terdiri dari 2 sampai 120 karakter.');
    const video = { id, title, date: new Date().toISOString(), url: URL.createObjectURL(new Blob([options.body], { type })), hidden: false };
    demoVideos.set(id, video);
    return okay({ video });
  }
  if (path === '/api/admin/assets' && method === 'POST') {
    const type = checkFile(options.body, options, false);
    const filename = crypto.randomUUID() + '.' + types[type];
    demoAssets.set(filename, URL.createObjectURL(new Blob([options.body], { type })));
    return okay({ url: '/api/assets/' + filename });
  }
  return failed('Halaman tidak tersedia.', 404);
}

export async function siteFetch(path, options = {}) {
  try {
    if (demo) return await demoFetch(path, options);
    const method = options.method || 'GET';
    const { canManage } = await getAccess();
    if (path === '/api/content') {
      const settings = must(await supabase.rpc('cms_public_content')) || {};
      // A temporary signed-link error must not suppress all page text.
      await resolveAssets(settings).catch(() => {});
      return okay({ settings, canManage });
    }
    if (method === 'GET') {
      if (path === '/api/videos') return okay(await listVideos());
      if (path === '/api/videos/latest') return okay(await listVideos(false, 1));
    }
    if (!canManage) return failed('Masuk dengan akun admin untuk mengelola konten.', 403);
    if (path === '/api/admin/content' && method === 'GET') {
      const { version, settings } = must(await supabase.from('cms_state').select('version,settings').single());
      const { videos } = await listVideos(true);
      if (settings.video) {
        settings.video.videos = Object.fromEntries(videos.map(video => [video.id, { title: video.title, hidden: video.hidden }]));
      }
      return okay({ content: settings, version });
    }
    if (path === '/api/admin/content' && method === 'PUT') {
      const { key, page, version } = JSON.parse(options.body);
      const next = must(await supabase.rpc('cms_publish', { p_key: key, p_page: page, p_version: version }));
      await resolveAssets(page).catch(() => {});
      return okay({ version: next });
    }
    if (path === '/api/admin/videos' && method === 'GET') return okay(await listVideos(true));
    if (path === '/api/admin/assets' && method === 'POST') {
      const type = checkFile(options.body, options, false);
      const filename = crypto.randomUUID() + '.' + types[type];
      await storeFile('cms-media', filename, options.body, type);
      return okay({ url: '/api/assets/' + filename });
    }
    if (path === '/api/admin/videos' && method === 'POST') {
      const type = checkFile(options.body, options, true);
      const title = decodeURIComponent(new Headers(options.headers).get('X-Video-Title') || '').trim();
      if (title.length < 2 || title.length > 120) return failed('Judul video harus terdiri dari 2 sampai 120 karakter.');
      const filename = crypto.randomUUID() + '.' + types[type];
      await storeFile('cms-videos', filename, options.body, type);
      let video;
      try {
        const registered = must(await supabase.rpc('cms_register_video', { p_path: filename, p_title: title }));
        video = Array.isArray(registered) ? registered[0] : registered;
        if (!video?.id) throw new Error('Video belum bisa dimasukkan ke arsip.');
      } catch (error) {
        await supabase.storage.from('cms-videos').remove([filename]).catch(() => {});
        throw error;
      }
      const urls = await signedVideoPaths([video]);
      return okay({ video: publicVideo(video, urls.get(filename)) });
    }
    return failed('Halaman tidak tersedia.', 404);
  } catch (error) {
    return failed(error.message || 'Koneksi tidak tersedia. Coba lagi.', errorStatus(error));
  }
}

export function showPreviewBanner() {
  if (!demo) return;
  document.body.insertAdjacentHTML('afterbegin',
    '<div class="preview-banner">Mode demo · Perubahan tersimpan di browser ini. File unggahan hanya tersedia selama tab terbuka.</div>');
}
