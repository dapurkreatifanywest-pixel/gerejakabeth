import { getAccess, signIn, signOut } from './platform.js';

export async function openAdmin(root, openEditor) {
  root.innerHTML = '<div class="wrap section"><h1>Admin Konten</h1><p role="status">Memeriksa akses…</p></div>';
  const view = root.firstElementChild;
  try {
    const access = await getAccess();
    if (!view.isConnected) return;
    if (access.canManage) {
      await openEditor();
      if (!access.demo) {
        const actions = root.querySelector('.cms-head-actions');
        if (!actions) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn soft';
        button.textContent = 'Keluar';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try { await signOut(); } catch { button.textContent = 'Coba keluar lagi'; button.disabled = false; }
        });
        actions.append(button);
      }
      return;
    }
    view.className = 'wrap section auth-page';
    if (access.signedIn) {
      view.innerHTML = '<div class="upload-panel"><h1>Admin Konten</h1><p>Akun ini belum diberi akses admin.</p><button type="button" class="btn soft">Keluar</button></div>';
      view.querySelector('button').addEventListener('click', async event => {
        try { await signOut(); } catch { event.target.textContent = 'Coba keluar lagi'; }
      });
      return;
    }
    view.innerHTML = `<form class="upload-panel" autocomplete="on">
      <h1>Masuk Admin</h1>
      <label for="admin-email">Email</label><input id="admin-email" type="email" name="email" autocomplete="username" required>
      <label for="admin-pass">Kata sandi</label><input id="admin-pass" type="password" name="password" autocomplete="current-password" required>
      <div class="actions"><button class="btn primary" type="submit">Masuk</button><a class="btn ghost" href="#/beranda">Kembali</a></div>
      <p class="upload-status" aria-live="polite"></p>
    </form>`;
    const form = view.querySelector('form');
    const status = form.querySelector('[aria-live]');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      status.textContent = 'Sedang masuk…';
      try {
        await signIn(form.elements.email.value.trim(), form.elements.password.value);
        location.reload();
      } catch {
        status.textContent = 'Gagal masuk. Periksa email dan kata sandi, lalu coba lagi.';
        button.disabled = false;
      }
    });
  } catch {
    if (view.isConnected) view.querySelector('p').textContent = 'Akses admin belum dapat diperiksa. Muat ulang halaman atau cek konfigurasi Supabase.';
  }
}
