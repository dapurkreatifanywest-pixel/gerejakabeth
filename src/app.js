import { hydrateMedia, mediaUrl, showPreviewBanner, siteFetch } from './platform.js';
import { openAdmin } from './auth-ui.js';
import { setupSectorSlider } from './sector-slider.js';
import { applyEdits, escapeHtml, inspectMarkup, safeUrl, showAdmin } from './cms-ui.js';

const menu = [
  ['beranda', 'Beranda'],
  ['tentang-kami', 'Tentang Kami', ['sejarah']],
  ['galeri', 'Galeri', ['hari-besar', 'ibadah-sektor', 'video']],
  ['direktori', 'Direktori', ['jadwal-ibadah', 'tata-ibadah', 'pelayanan', 'pelayanan-khusus']],
  ['warta-jemaat', 'Warta Jemaat', ['arsip-warta', 'renungan', 'kegiatan-gereja']],
  ['kontak', 'Kontak'],
];

const pages = {
  beranda: ['Beranda'],
  'tentang-kami': ['Tentang Kami', 'Mengenal Jemaat Kategorial TNI-AD Kabeth Suli.'],
  sejarah: ['Sejarah Gereja', 'Perjalanan jemaat dari ibadah di rumah keluarga hingga berdirinya gedung gereja Kandang Betlehem.'],
  galeri: ['Galeri', 'Dokumentasi hari besar gereja dan ibadah sektor Jemaat Kabeth Suli.'],
  video: ['Video Gereja', 'Rekaman ibadah dan dokumentasi kegiatan Jemaat Kabeth Suli.'],
  'hari-besar': ['Hari Besar Gereja', 'Dokumentasi kegiatan dalam rangka HUT GPM ke-91.'],
  'ibadah-sektor': ['Ibadah Sektor', 'Geser koleksi foto setiap sektor atau putar tayangan otomatis.'],
  direktori: ['Direktori', 'Temukan jadwal, tata ibadah, dan informasi pelayanan.'],
  'jadwal-ibadah': ['Jadwal Ibadah', 'Arsip jadwal Oktober 2026 yang tersedia pada situs rujukan gereja.'],
  'tata-ibadah': ['Tata Ibadah', 'Dokumen liturgi ibadah Minggu, sakramen, dan ibadah wadah pelayanan.'],
  pelayanan: ['Pelayanan', 'Informasi ibadah dan pelayanan di lingkungan jemaat.'],
  'pelayanan-khusus': ['Pelayanan Khusus', 'Tata ibadah sakramen dan kontak sekretariat jemaat.'],
  'warta-jemaat': ['Warta Jemaat', 'Arsip warta bulanan, renungan, dan kabar kegiatan Gereja Kabeth Suli.'],
  'arsip-warta': ['Arsip Warta Jemaat', 'Warta Jemaat Kabeth Suli tahun 2026. Arsip tersedia melalui Google Drive.'],
  renungan: ['Renungan', 'Bahan renungan dari kanal yang ditautkan oleh Gereja Kabeth Suli.'],
  'kegiatan-gereja': ['Kegiatan Gereja', 'Kabar dari kehidupan dan pelayanan jemaat.'],
  'pemeriksaan-kesehatan': ['Pemeriksaan Kesehatan Jemaat Kabeth', 'Pelayanan jemaat dalam rangka HUT GPM ke-91.'],
  kontak: ['Kontak', 'Hubungi sekretariat jemaat atau lihat petunjuk menuju gereja.'],
  legal: ['Informasi Situs'],
  privasi: ['Privasi'],
};

const liturgy = [
  ['Tata Ibadah Minggu I', '1J0flcPLyp7NURHAT8Wl4xGEW3N7goZDF'],
  ['Tata Ibadah Minggu II', '1bR37dHGJHt6cQTCoB6s92aGm4ov0N9lh'],
  ['Tata Ibadah Minggu III', '1MYQB3rBVVBHv4f5Qo7Ju50pc2mU76RXy'],
  ['Tata Ibadah Minggu IV', '1R7qpEWyHi6iTJerX5T8NsNHRkoQxo7AK'],
  ['Tata Ibadah Minggu V', '19JVrbhv6MOIK4ZIt-YAZgMsdUVrRxhEl'],
  ['Tata Ibadah Perjamuan Kudus I', '1rsGBs8vKtL31FaNyBr1nkE4qIPM_JMew'],
  ['Tata Ibadah Baptisan Anak', '1b08oH3EBtRUn3y4mnBdnacLUmQ3m5ZUG'],
  ['Wadah Pelpri Model A', '19HalbzQKp6_cLkwm8l4AmLhsZsLeTo3s'],
  ['Wadah Pelpri Model B', '1TWD2ZV-aP-k57FCidQYMiQ7WaGGFQ1es'],
  ['Wadah Pelpri Model C', '1rXx3vskQ_CfRHJxsNeIHTBgUdHEjCqud'],
  ['Wadah Pelwata Model A', '1BnAzdbmGpaat49xAyH6Zocc-h6xWKYU5'],
  ['Wadah Pelwata Model B', '1PEGH61_UPEkL_FL6B058CBpjbfd618aV'],
  ['Wadah Pelwata Model C', '1Vhs7nr7Zthq45BtcT00Zw768GFrNs-eH'],
  ['Tata Ibadah Kemitraan Model A', '1GEO9CuKaVT_qdR6QUUq7wOZ3gksQbmlb'],
  ['Tata Ibadah Angkatan Muda', '1l4LfhcXkR1jSn4Sqasp6dLPt_1ZCbD3v'],
];

const months = [
  ['Januari', '16mtDYWVkR2Fcb8hGQSKFQlPHb85PRtJ8'], ['Februari', '1t8tAkVZCdzph8_XTb06SBPBYZB7y9Dml'],
  ['Maret', '1EgHq94zqKrPghZws2i8pcjR4gU8ZY2vg'], ['April', '1jGZHpm1k3Kdc7hPlyp5FSYhvAufX9UFc'],
  ['Mei', '1jGZHpm1k3Kdc7hPlyp5FSYhvAufX9UFc'], ['Juni', '1JdMwVzsNSm5FPg8tLkyLz_rlDQmb68gL'],
  ['Juli', '1U6KNfeP83pV5yQp_SplY9pJ94wsecr9k'], ['Agustus', '1y152OLUrDhlV_0bNWiSY_hj-kVc-1MHQ'],
  ['September', '1DzvXG--bzvkkpnDuP_yOi7DFqPeU5Z3F'], ['Oktober', '1ueOxLK4RdV7aClVUHLm7IVrbmcqhQGd3'],
  ['November', '1mpeQprXqQImJmvcbK8JTFknD7aWM4-XU'], ['Desember'],
];

const source = 'https://www.gerejakabethsuli.org';
const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=Gereja+Kategorial+TNI+AD+Kabeth+Suli+Maluku';
const devotionalUrl = 'https://www.instagram.com/s/aGlnaGxpZ2h0OjE3MTEwMDk3ODM1MjEwNTk=?story_media_id=3955295276919661521_44592519369';
const assets = '/assets/';
const defaultPages = structuredClone(pages);
let cmsSettings = {};
const route = key => '#/' + key;
const link = (key, text = pages[key][0], css = '') => `<a href="${route(key)}" class="${css}">${escapeHtml(text)}</a>`;
const external = (url, text, css = '') => `<a href="${escapeHtml(safeUrl(url))}" target="_blank" rel="noopener noreferrer" class="${css}">${escapeHtml(text)}</a>`;
const photo = (file, alt, extra = '') => {
  const url = file.startsWith('/') || file.startsWith('https:') ? file : assets + file;
  return `<img src="${escapeHtml(safeUrl(url))}" alt="${escapeHtml(alt)}" loading="lazy" ${extra}>`;
};
const gallery = (from, to, title) => Array.from({ length: to - from + 1 }, (_, i) => [`galeri-${String(from + i).padStart(2, '0')}.webp`, `${title} · Foto ${i + 1}`]);
const festival = gallery(1, 5, 'HUT GPM ke-91');
const sectors = {
  Talitakumi: gallery(6, 8, 'Talitakumi'),
  Imanuel: gallery(9, 12, 'Imanuel'),
  Siloam: gallery(13, 17, 'Siloam'),
  Getsemani: [],
};
const schedule = Array.from({ length: 4 }, (_, i) => [`jadwal-${i + 1}.webp`, `Jadwal Oktober 2026 · Halaman ${i + 1}`]);

const panel = content => `<div class="wrap section page-body">${content}</div>`;
const prose = content => panel(`<div class="prose">${content}</div>`);
const grid = content => `<div class="grid">${content.join('')}</div>`;
const action = (key, text) => link(key, text, 'btn primary');
const quick = (key, title, caption) => `<a href="${route(key)}"><strong>${title}</strong><small>${caption}</small></a>`;
const card = (key, file, alt, label, text) => `<a class="card" href="${route(key)}">${photo(file, alt)}<div class="card-body"><span class="label">${label}</span><h3>${escapeHtml(pages[key][0])}</h3><p>${text}</p></div></a>`;
const directory = keys => grid(keys.map(key => `<article class="entry"><h3>${escapeHtml(pages[key][0])}</h3><p>${escapeHtml(pages[key][1])}</p>${link(key, 'Buka halaman')}</article>`));
const docs = (entries, title) => `<div data-cms-ignore>${grid(entries.map(([name, url]) => `<article class="entry"><h3>${escapeHtml(name)}</h3>${url ? external(url, title) : '<span class="note">Belum tersedia.</span>'}</article>`))}</div>`;
const docUrl = id => `https://drive.google.com/file/d/${id}/view`;
const archiveUrl = id => id ? `https://drive.google.com/drive/folders/${id}` : '';
const imageRows = photos => photos.map(([file, label]) => [label, assets + file]);
const sectorKeys = Object.keys(sectors);
const cmsLists = {
  'hari-besar': [{ key: 'foto', label: 'Foto kegiatan', type: 'image', rows: imageRows(festival) }],
  'ibadah-sektor': sectorKeys.map(sector => ({
    key: sector.toLowerCase(), label: 'Foto sektor ' + sector, type: 'image', rows: imageRows(sectors[sector]),
  })),
  'jadwal-ibadah': [{ key: 'jadwal', label: 'Jadwal ibadah', type: 'file', rows: imageRows(schedule) }],
  'tata-ibadah': [{ key: 'liturgi', label: 'Dokumen liturgi', type: 'document', rows: liturgy.map(([title, id]) => [title, docUrl(id)]) }],
  'pelayanan-khusus': [{ key: 'sakramen', label: 'Dokumen sakramen', type: 'document', rows: liturgy.slice(5, 7).map(([title, id]) => [title, docUrl(id)]) }],
  'arsip-warta': [{ key: 'warta', label: 'Edisi Warta Jemaat', type: 'document', rows: months.map(([title, id]) => [title, archiveUrl(id)]) }],
};
const rowsFor = (page, key) => cmsSettings[page]?.lists?.[key]
  ?? cmsLists[page]?.find(list => list.key === key)?.rows ?? [];
const extraContent = key => {
  const blocks = rowsFor(key, 'extra');
  if (!blocks.length) return '';
  return `<section class="wrap cms-public-extra">${blocks.map(([title, body]) => `<article><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p></article>`).join('')}</section>`;
};
const quote = `<section class="quote"><div class="wrap"><blockquote>“Aku menanam, Apolos menyiram, tetapi Allah yang memberi pertumbuhan.”</blockquote><cite>1 Korintus 3:6</cite></div></section>`;

function home() {
  return `<section class="hero wrap">
    <div class="hero-copy">
      <p class="eyebrow">Jemaat Kategorial TNI-AD</p>
      <h1>Gereja Kabeth Suli</h1>
      <p>Selamat datang. Temukan jadwal ibadah, warta, dan kegiatan jemaat di Suli, Maluku.</p>
      <div class="actions">${link('jadwal-ibadah', 'Jadwal Ibadah', 'btn gold')}${link('video', 'Video Gereja', 'btn ghost')}</div>
    </div>
    <div class="hero-visual"><img class="hero-photo" src="/assets/jemaat.webp" alt="Gedung Gereja Kabeth Suli di antara pepohonan palem" width="1100" height="803" fetchpriority="high"></div>
    </section>
    <nav class="quick wrap" aria-label="Akses cepat">${quick('tata-ibadah', 'Tata Ibadah', 'Liturgi Minggu dan sakramen')}${quick('warta-jemaat', 'Warta Jemaat', 'Arsip warta dan kabar kegiatan')}${quick('kontak', 'Lokasi Gereja', 'Jl. Raya Suli Atas, Suli')}</nav>
    <section class="wrap section">
      <div class="media-home">
        <div class="media-copy"><h2>Video Gereja</h2><p class="sub">Tonton rekaman ibadah dan dokumentasi kegiatan Jemaat Kabeth Suli.</p>
        <div class="actions">${action('video', 'Buka Arsip Video')}</div></div>
        <div class="media-preview" data-home-video>
          <div class="media-cover">
            <button type="button" class="media-trigger" aria-label="Putar video terbaru" disabled>${photo('gereja.webp', '')}<span class="media-play" aria-hidden="true">▶</span></button>
            <video class="media-player" controls playsinline preload="none" hidden></video>
          </div>
          <p class="media-caption" data-video-title hidden></p>
          <p class="media-caption" data-video-status role="status">Memuat video terbaru…</p>
        </div>
      </div>
    </section>
    <section class="wrap section split home-history">${photo('pelayanan.webp', 'Gedung Gereja Kabeth Suli')}<div><p class="eyebrow">Tentang Kami</p><h2>Perjalanan jemaat sejak 1963</h2><p>Berawal dari paduan suara, Sekolah Minggu, dan ibadah keluarga, jemaat mendirikan gedung gereja pertamanya pada 1963. Nama Kabeth berasal dari Kandang Betlehem dan tetap digunakan hingga kini.</p>${action('sejarah', 'Baca Sejarah Gereja')}</div></section>
    ${quote}
    <section class="wrap section"><div class="section-head"><div><p class="eyebrow">Kehidupan Jemaat</p><h2>Kabar dan Galeri</h2></div>${link('warta-jemaat', 'Lihat Warta Jemaat', 'btn soft')}</div>${grid([
      card('pemeriksaan-kesehatan', 'galeri-01.webp', 'Pelayanan pemeriksaan kesehatan jemaat', 'Kegiatan Gereja', 'Pelayanan kesehatan bagi jemaat dalam rangka HUT GPM ke-91.'),
      card('galeri', 'galeri-06.webp', 'Dokumentasi ibadah sektor', 'Dokumentasi', 'Foto hari besar gereja dan ibadah di lingkungan sektor.'),
      card('arsip-warta', 'pelayanan.webp', 'Bangunan Gereja Kabeth Suli', 'Arsip 2026', 'Buka warta bulanan yang tersedia untuk tahun 2026.'),
    ])}</section>`;
}

const content = {
  'tentang-kami': () => panel(`<div class="split">${photo('gereja.webp', 'Jemaat Kabeth Suli berfoto bersama')}<div><h2>Dari Kandang Betlehem</h2><p>Gereja Kabeth Suli merupakan jemaat kategorial TNI-AD yang bertumbuh di lingkungan Rindam Pattimura. Nama Kabeth berasal dari Kandang Betlehem, nama gedung gereja pertama yang diresmikan pada 22 Desember 1963.</p>${action('sejarah', 'Detail Sejarah Gereja')}</div></div>`),
  sejarah: () => prose(`<h2>Sejarah Gereja Kabeth Suli</h2><p>Perjalanan jemaat bermula setelah Batalion Depot Infanteri XI berpindah ke Suli Atas pada 1959. Pembinaan rohani dimulai pada 1961. Warga membangun persekutuan melalui paduan suara, Sekolah Minggu, dan ibadah dari rumah ke rumah.</p>
  <div class="timeline"><div><h3>April 1962</h3><p>Ibadah Minggu mulai diselenggarakan di ruang kelas Piere Tandean.</p></div><div><h3>22 Desember 1963</h3><p>Gedung gereja pertama diresmikan di atas tanah milik Jemaat GPM Baitrafa Suli. Gedung ini diberi nama Kandang Betlehem atau Kabeth.</p></div><div><h3>22 Desember 1972</h3><p>Gedung permanen diresmikan setelah pembangunan kembali menyusul kerusakan akibat angin topan.</p></div><div><h3>9 Januari 2011</h3><p>Gedung gereja baru ditahbiskan dan diresmikan dengan tetap menggunakan nama Kabeth. Jemaat memperingati ulang tahun gereja setiap 22 Desember.</p></div></div>
  ${external(source + '/id/tentang-kami', 'Baca sejarah lengkap di situs rujukan', 'btn soft')}`),
  galeri: () => panel(grid([
    card('hari-besar', 'galeri-01.webp', 'Pemeriksaan kesehatan bagi jemaat', 'Galeri', 'Dokumentasi rangkaian HUT GPM ke-91.'),
    card('ibadah-sektor', 'galeri-06.webp', 'Dokumentasi kegiatan sektor', 'Galeri', 'Talitakumi, Imanuel, Siloam, dan Getsemani.'),
    card('video', 'gereja.webp', 'Jemaat berfoto bersama di dalam gedung gereja', 'Video', 'Rekaman ibadah dan dokumentasi kegiatan jemaat.'),
  ])),
  video: () => panel(`<div class="section-head video-heading"><h2>Arsip Video</h2></div>
    <p id="videos-status" class="empty video-empty" role="status">Memuat arsip video…</p><div class="grid video-grid" id="video-grid"></div>`),
  'hari-besar': () => panel(`<div class="section-head"><h2>HUT GPM ke-91</h2>${link('pemeriksaan-kesehatan', 'Baca Berita Kegiatan', 'btn soft')}</div><div id="photos"></div>`),
  'ibadah-sektor': () => panel('<div id="sector-sliders" class="sector-gallery" data-cms-ignore></div>'),
  direktori: () => panel(directory(menu[3][2])),
  'jadwal-ibadah': () => panel('<div id="photos"></div>'),
  'tata-ibadah': () => panel(docs(rowsFor('tata-ibadah', 'liturgi'), 'Buka dokumen')),
  pelayanan: () => panel(directory(['ibadah-sektor', 'tata-ibadah', 'kontak'])),
  'pelayanan-khusus': () => panel(`<div class="section-head"><h2>Dokumen Sakramen</h2>${link('kontak', 'Hubungi Sekretariat', 'btn soft')}</div>${docs(rowsFor('pelayanan-khusus', 'sakramen'), 'Buka dokumen')}`),
  'warta-jemaat': () => panel(directory(menu[4][2])),
  'arsip-warta': () => panel(docs(rowsFor('arsip-warta', 'warta'), 'Buka arsip')),
  renungan: () => prose(`<h2>Renungan Jemaat 2026</h2><p>Buka arsip renungan yang ditautkan dari beranda gereja.</p><div class="actions">${external(devotionalUrl, 'Lihat Renungan di Instagram', 'btn primary')}</div>`),
  'kegiatan-gereja': () => panel(grid([card('pemeriksaan-kesehatan', 'galeri-01.webp', 'Pemeriksaan kesehatan jemaat', 'HUT GPM ke-91', 'Warga gereja dan tenaga kesehatan jemaat mengambil bagian dalam kegiatan pelayanan ini.')])),
  'pemeriksaan-kesehatan': () => prose(`${photo('galeri-01.webp', 'Tim pelayanan memeriksa kesehatan jemaat', 'class="article-img"')}<p>Menjelang HUT ke-91 Gereja Protestan Maluku, Ruling Warga Gereja Senior mengadakan pemeriksaan kesehatan bagi Jemaat Kabeth Suli. Dokter dan perawat dari lingkungan jemaat turut melayani.</p><p>Selain mengikuti pemeriksaan gula darah, kolesterol, dan asam urat, warga dapat berkonsultasi langsung dengan dokter mengenai hasilnya.</p><div class="actions">${action('hari-besar', 'Lihat Foto Kegiatan')}</div>`),
  kontak: () => panel(`<div class="split">${photo('jemaat.webp', 'Gedung Gereja Kabeth Suli')}<div><h2>Sekretariat Jemaat</h2><p>Jl. Raya Suli Atas, Suli 97582, Maluku</p><p><a href="tel:+6285244004297">+62 852-4400-4297</a><br><a href="mailto:kabethsuli863@gmail.com">kabethsuli863@gmail.com</a></p><div class="actions">${external(mapsUrl, 'Buka Petunjuk Arah', 'btn primary')}<a class="btn soft" href="mailto:kabethsuli863@gmail.com">Kirim Email</a></div></div></div>`),
  legal: () => prose(`<p>Desain ini menyajikan informasi Gereja Kabeth Suli berdasarkan materi dan foto dari situs rujukan.</p><div class="actions">${external(source + '/id/legal-notice', 'Lihat Informasi Situs Rujukan', 'btn soft')}</div>`),
  privasi: () => prose(`<p>Situs ini menggunakan tautan ke layanan eksternal seperti Google Drive, Google Maps, dan Instagram. Layanan tersebut memiliki kebijakan privasi masing-masing.</p><div class="actions">${external(source + '/id/privacy', 'Lihat Kebijakan Situs Rujukan', 'btn soft')}</div>`),
};

const main = document.querySelector('main');
const nav = document.querySelector('#navigation');
const mobile = document.querySelector('.mobile');
const dialog = document.querySelector('.viewer');
const shell = [
  [document.querySelector('.tops'), 'lokasi|'],
  [document.querySelector('.head .brand'), 'merek|'],
  [document.querySelector('footer'), 'footer|'],
].map(([node, scope]) => ({ node, scope, original: node.innerHTML }));
const defaultMarkup = Object.fromEntries(Object.keys(defaultPages).map(key => [
  key, key === 'beranda' ? home() : content[key](),
]));

function adminDefinitions() {
  const definition = key => ({
    key, title: defaultPages[key][0], description: defaultPages[key][1] || '',
    fields: inspectMarkup(defaultMarkup[key]),
    lists: [
      ...(cmsLists[key] || []),
      { key: 'extra', label: 'Bagian tambahan', type: 'section', rows: [] },
    ],
  });
  return [
    ...menu.map(([key, label, children = []]) => ({
      label,
      pages: [key, ...children, ...(key === 'warta-jemaat' ? ['pemeriksaan-kesehatan'] : [])].map(definition),
    })),
    {
      label: 'Pengaturan website',
      pages: [{
        key: 'identitas', title: 'Identitas dan Footer', description: '',
        fields: shell.flatMap(({ scope, original }) => inspectMarkup(original, scope)),
        lists: [],
      }, definition('legal'), definition('privasi')],
    },
  ];
}

function applySiteSettings() {
  for (const [key, defaults] of Object.entries(defaultPages)) {
    const page = cmsSettings[key];
    pages[key] = [page?.title || defaults[0], page?.description ?? defaults[1]];
  }
  for (const { node, scope, original } of shell) {
    node.innerHTML = original;
    applyEdits(node, cmsSettings.identitas?.fields, scope);
  }
  setupNavigation();
  hydrateMedia(document);
}
let activePhotos = [];
let photoIndex = 0;

function closeMenus() {
  nav.querySelectorAll('.expander[aria-expanded=true]').forEach(button => {
    button.setAttribute('aria-expanded', 'false');
    document.getElementById(button.getAttribute('aria-controls')).hidden = true;
  });
}

function setMobile(open) {
  mobile.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
  if (!open) closeMenus();
}

function setupNavigation() {
  nav.innerHTML = `<ul class="navlist">${menu.map(([key, , children]) => `<li class="navitem" data-page="${key}">${link(key, pages[key][0], 'navlink')}${children ? `<button class="expander" aria-label="Submenu ${escapeHtml(pages[key][0])}" aria-expanded="false" aria-controls="drop-${key}"><span class="chevron" aria-hidden="true"></span></button><ul class="drop" id="drop-${key}" hidden>${children.map(child => `<li>${link(child)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`;
  document.querySelector('#footer-nav').innerHTML = menu.map(([key]) => link(key)).join('') + link('sejarah');
  for (const key of ['legal', 'privasi']) {
    document.querySelector(`.bottom a[href="#/${key}"]`).textContent = pages[key][0];
  }
}

function renderPhotos(rows, documentView = false) {
  activePhotos = [];
  const container = document.querySelector('#photos');
  const cards = rows.map(([title, url]) => {
    if (!url) return '';
    if (documentView && !/\.(?:jpe?g|png|webp)(?:[?#]|$)/i.test(url)) {
      return `<article class="entry"><h3>${escapeHtml(title)}</h3>${external(url, 'Buka dokumen')}</article>`;
    }
    const index = activePhotos.push([url, title]) - 1;
    return `<button type="button" class="card ${documentView ? 'document' : ''}" data-photo="${index}">${photo(url, '')}<span class="card-body">${escapeHtml(title)}</span></button>`;
  }).filter(Boolean);
  container.innerHTML = cards.length ? `<div class="grid photogrid">${cards.join('')}</div>` : '<p class="empty">Belum ada dokumentasi untuk ditampilkan.</p>';
  hydrateMedia(container);
}

let stopSectorSlides = () => {};

function renderSectorSlides() {
  const container = main.querySelector('#sector-sliders');
  const cleanup = [];

  for (const sector of sectorKeys) {
    const key = sector.toLowerCase();
    const photos = rowsFor('ibadah-sektor', key).filter(([, url]) => Boolean(mediaUrl(safeUrl(url))));
    const region = document.createElement('section');
    region.className = 'sector-slider';
    region.setAttribute('aria-labelledby', 'sector-title-' + key);
    region.innerHTML = `<h2 id="sector-title-${key}">${escapeHtml(sector)}</h2>`;

    if (!photos.length) {
      region.insertAdjacentHTML('beforeend', '<p class="empty">Belum ada dokumentasi untuk sektor ini.</p>');
    } else {
      const viewport = 'sector-photos-' + key;
      region.insertAdjacentHTML('beforeend', `
        <div class="sector-track" id="${viewport}" tabindex="0" aria-label="Foto sektor ${escapeHtml(sector)}">
          ${photos.map(([title, url], i) => `<figure class="sector-frame">
            <button type="button" data-slide-photo="${i}" aria-label="Perbesar ${escapeHtml(title)}">${photo(url, '')}</button>
            <figcaption>${escapeHtml(title)}</figcaption>
          </figure>`).join('')}
        </div>
        ${photos.length > 1 ? `<div class="sector-controls">
          <div class="actions">
            <button type="button" class="btn ghost" data-slide-prev aria-controls="${viewport}">Sebelumnya</button>
            <button type="button" class="btn ghost" data-slide-next aria-controls="${viewport}">Berikutnya</button>
            <button type="button" class="btn soft" data-slide-play aria-controls="${viewport}" aria-pressed="false">Putar otomatis</button>
          </div>
          <output data-slide-count aria-live="polite">1 / ${photos.length}</output>
        </div>` : ''}
      `);
      region.addEventListener('click', event => {
        const button = event.target.closest('[data-slide-photo]');
        if (!button) return;
        activePhotos = photos.map(([title, url]) => [url, title]);
        showPhoto(Number(button.dataset.slidePhoto));
        dialog.showModal();
      });
      if (photos.length > 1) cleanup.push(setupSectorSlider(region, photos.length));
    }

    container.append(region);
  }

  stopSectorSlides = () => cleanup.forEach(stop => stop());
}

function showPhoto(index) {
  photoIndex = (index + activePhotos.length) % activePhotos.length;
  const [file, title] = activePhotos[photoIndex];
  const image = dialog.querySelector('img');
  image.src = mediaUrl(safeUrl(file));
  image.alt = title;
  dialog.querySelector('#photo-title').textContent = title;
  dialog.querySelector('#photo-count').textContent = `${photoIndex + 1} / ${activePhotos.length}`;
}

function render(moveFocus = false) {
  main.querySelector('.media-player')?.pause();
  stopSectorSlides();
  stopSectorSlides = () => {};
  const segments = location.hash.startsWith('#/') ? location.hash.slice(2).split('/') : ['beranda'];
  const [requested, actionName] = segments;
  if (requested === 'admin' || (!location.hash && /^\/admin\/?$/.test(location.pathname))) {
    if (dialog.open) dialog.close();
    setMobile(false);
    if (moveFocus) window.scrollTo(0, 0);
    openAdmin(main, () => showAdmin(main, adminDefinitions(), actionName));
    return;
  }
  const key = Object.hasOwn(pages, requested) ? requested : 'beranda';
  const [title, description] = pages[key];
  const parent = menu.find(([, , children]) => children?.includes(key))?.[0]
    || (key === 'pemeriksaan-kesehatan' ? 'kegiatan-gereja' : '');
  document.title = key === 'beranda' ? 'Gereja Kabeth Suli' : `${title} | Gereja Kabeth Suli`;
  nav.querySelectorAll('a').forEach(anchor => {
    if (anchor.getAttribute('href') === route(key)) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  });
  nav.querySelectorAll('.navitem').forEach(item => item.classList.toggle('active', item.dataset.page === parent || (key === 'pemeriksaan-kesehatan' && item.dataset.page === 'warta-jemaat')));
  if (dialog.open) dialog.close();
  setMobile(false);
  main.innerHTML = key === 'beranda' ? home() : `<section class="page-head"><div class="wrap"><div class="crumb">${link('beranda')}${parent ? ` / ${link(parent)}` : ''}</div><h1>${escapeHtml(title)}</h1>${description ? `<p class="sub">${escapeHtml(description)}</p>` : ''}</div></section>${content[key]()}`;
  applyEdits(main, cmsSettings[key]?.fields);
  main.insertAdjacentHTML('beforeend', extraContent(key));
  if (key === 'video') loadVideoPage();
  if (key === 'hari-besar') renderPhotos(rowsFor('hari-besar', 'foto'));
  if (key === 'ibadah-sektor') renderSectorSlides();
  if (key === 'jadwal-ibadah') renderPhotos(rowsFor('jadwal-ibadah', 'jadwal'), true);
  hydrateMedia(main);
  if (key === 'beranda') loadHomeVideo();
  if (moveFocus) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

async function getVideoData(latest = false) {
  const endpoint = latest ? '/api/videos/latest' : '/api/videos';
  const response = await siteFetch(endpoint, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Gagal memuat arsip video.');
  return response.json();
}

async function loadHomeVideo() {
  const preview = main.querySelector('[data-home-video]');
  const button = preview.querySelector('.media-trigger');
  const player = preview.querySelector('video');
  const caption = preview.querySelector('[data-video-title]');
  const status = preview.querySelector('[data-video-status]');

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  try {
    const { videos: [featured] } = await getVideoData(true);
    if (!preview.isConnected) return;
    if (!featured) {
      showStatus('Belum ada video yang diterbitkan.');
      return;
    }
    if (!featured.url) {
      showStatus('Video belum bisa dimuat. Coba muat ulang halaman.');
      return;
    }

    player.poster = button.querySelector('img').src;
    player.src = featured.url;
    player.setAttribute('aria-label', featured.title);
    caption.textContent = featured.title;
    caption.hidden = false;
    button.setAttribute('aria-label', `Putar video: ${featured.title}`);
    showStatus('');
    button.disabled = false;

    button.addEventListener('click', async () => {
      player.hidden = false;
      button.hidden = true;
      player.focus({ preventScroll: true });
      try {
        await player.play();
      } catch (error) {
        if (!preview.isConnected) return;
        if (error.name === 'NotAllowedError') {
          showStatus('Tekan Play pada pemutar untuk melanjutkan.');
          return;
        }
        try {
          const { videos: [current] } = await getVideoData(true);
          if (!preview.isConnected) return;
          if (!current?.url || current.id !== featured.id || current.url === player.src) throw error;
          player.src = current.url;
          await player.play();
        } catch {
          showStatus('Video belum bisa diputar. Coba buka arsip video.');
        }
      }
    }, { once: true });

    player.addEventListener('playing', () => showStatus(''));
  } catch {
    if (preview.isConnected) showStatus('Video belum bisa dimuat. Coba buka arsip video.');
  }
}

function videoCard({ id, title, date, url }) {
  const card = document.createElement('article');
  card.className = 'card video-card';
  const player = document.createElement('video');
  player.controls = true;
  player.playsInline = true;
  player.preload = 'none';
  player.poster = mediaUrl(assets + 'gereja.webp');
  if (url) player.src = url;
  const playbackStatus = document.createElement('p');
  playbackStatus.hidden = Boolean(url);
  playbackStatus.textContent = 'Video belum bisa diputar. Muat ulang halaman untuk mencoba lagi.';
  player.addEventListener('error', async () => {
    try {
      const refreshed = (await getVideoData()).videos.find(video => video.id === id)?.url;
      if (refreshed && refreshed !== player.src) {
        player.src = refreshed;
        await player.play();
        return;
      }
    } catch { /* An expired or hidden link cannot be played. */ }
    playbackStatus.hidden = false;
  }, { once: true });
  player.setAttribute('aria-label', title);

  const details = document.createElement('div');
  details.className = 'card-body';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const time = document.createElement('time');
  time.dateTime = date;
  time.textContent = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long', timeZone: 'Asia/Jayapura',
  }).format(new Date(date));
  details.append(heading, time, playbackStatus);
  card.append(player, details);
  return card;
}

async function loadVideoPage() {
  const status = main.querySelector('#videos-status');
  const grid = main.querySelector('#video-grid');
  try {
    const { videos } = await getVideoData();
    grid.replaceChildren(...videos.map(videoCard));
    status.hidden = videos.length > 0;
    status.textContent = 'Belum ada video di arsip gereja.';
  } catch {
    status.textContent = 'Arsip video belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.';
  }
}

async function start() {
  showPreviewBanner();
  try {
    const response = await siteFetch('/api/content');
    if (response.ok) {
      const result = await response.json();
      cmsSettings = result.settings;
    }
  } catch { /* Keep built-in content available if storage is briefly unreachable. */ }
  applySiteSettings();
  render();
  main.addEventListener('cms-published', ({ detail }) => {
    cmsSettings[detail.key] = detail.page;
    applySiteSettings();
  });
}

start();
window.addEventListener('hashchange', () => {
  if (location.hash !== '#main') render(true);
});
mobile.addEventListener('click', () => setMobile(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  const expander = event.target.closest('.expander');
  if (expander) {
    const open = expander.getAttribute('aria-expanded') === 'false';
    closeMenus();
    expander.setAttribute('aria-expanded', String(open));
    document.getElementById(expander.getAttribute('aria-controls')).hidden = !open;
  } else if (!nav.contains(event.target) || event.target.closest('a')?.getAttribute('href') === location.hash) {
    closeMenus();
    if (nav.contains(event.target)) setMobile(false);
  }
  const image = event.target.closest('[data-photo]');
  if (image) {
    showPhoto(Number(image.dataset.photo));
    dialog.showModal();
  }
});

dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  if (event.target.closest('[data-prev]')) showPhoto(photoIndex - 1);
  if (event.target.closest('[data-next]')) showPhoto(photoIndex + 1);
});
document.addEventListener('keydown', event => {
  if (dialog.open) {
    if (event.key === 'ArrowLeft') showPhoto(photoIndex - 1);
    if (event.key === 'ArrowRight') showPhoto(photoIndex + 1);
    return;
  }
  if (event.key === 'Escape') {
    const open = nav.querySelector('.expander[aria-expanded=true]');
    if (open) {
      closeMenus();
      open.focus();
    } else if (nav.classList.contains('open')) {
      setMobile(false);
      mobile.focus();
    }
  }
});
