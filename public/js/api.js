// Tüm frontend sayfalarının kullandığı ortak API yardımcıları.

const Auth = {
  getToken() { return localStorage.getItem('token'); },
  getUser() {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  },
  setSession(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  requireLogin() {
    if (!this.getToken()) {
      window.location.href = '/index.html';
    }
  },
  requireRole(roles) {
    const user = this.getUser();
    if (!user || !roles.includes(user.role)) {
      window.location.href = '/dashboard.html';
    }
  },
};

async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = Auth.getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`/api/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && path !== 'login') {
    Auth.clearSession();
    window.location.href = '/index.html';
    return null;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Bir hata oluştu');
    err.data = data;
    throw err;
  }
  return data;
}

// Ortak üst bar (topbar) HTML'ini oluşturur ve sayfaya yerleştirir.
function renderTopbar(activePage) {
  const user = Auth.getUser();
  if (!user) return;

  const roleLabels = { admin: 'Yönetici', yazar: 'Yazma Yetkili', okuyucu: 'Okuyucu' };
  const el = document.getElementById('topbar');
  if (!el) return;

  el.innerHTML = `
    <div class="brand-group">
      <h1>Eğitim Alanları Rezervasyon Sistemi</h1>
      <div class="brand-copy">Made by mcaglar</div>
    </div>
    <nav>
      <a href="/dashboard.html" class="${activePage === 'dashboard' ? 'active' : ''}">Rezervasyonlar</a>
      <a href="/availability.html" class="${activePage === 'availability' ? 'active' : ''}">Uygunluk</a>
      <a href="/schedule.html" class="${activePage === 'schedule' ? 'active' : ''}">Program</a>
      <a href="/history.html" class="${activePage === 'history' ? 'active' : ''}">Geçmiş</a>
      ${user.role === 'admin' ? `<a href="/reports.html" class="${activePage === 'reports' ? 'active' : ''}">Raporlar</a>` : ''}
      ${user.role === 'admin' ? `<a href="/admin.html" class="${activePage === 'admin' ? 'active' : ''}">Yönetim</a>` : ''}
    </nav>
    <div class="who">
      <span>${user.full_name}</span>
      <span class="role-badge">${roleLabels[user.role] || user.role}</span>
      <button id="logout-btn">Çıkış</button>
    </div>
    <div class="site-branding" aria-hidden="true">
      <img class="brand-logo" src="/js/logo.png" alt="MC logo" />
    </div>
  `;
  document.getElementById('logout-btn').addEventListener('click', () => {
    Auth.clearSession();
    window.location.href = '/index.html';
  });
}
