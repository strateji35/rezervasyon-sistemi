Auth.requireLogin();
Auth.requireRole(['admin']);
renderTopbar('admin');

let units = [];
let spaces = [];
let users = [];
let editingUnitId = null;
let editingSpaceId = null;
let editingUserId = null;

async function init() {
  await Promise.all([loadUnits(), loadSpaces(), loadUsers()]);
}

// ── Yardımcılar ──
function showError(elementId, message) {
  const box = document.getElementById(elementId);
  box.textContent = message;
  box.style.display = 'block';
}

function clearError(elementId) {
  const box = document.getElementById(elementId);
  box.textContent = '';
  box.style.display = 'none';
}

function resetUnitForm() {
  editingUnitId = null;
  document.getElementById('unit-name').value = '';
  document.getElementById('unit-type').value = 'bolum';
  document.getElementById('add-unit-btn').textContent = 'Birim Ekle';
  document.getElementById('cancel-unit-edit-btn').style.display = 'none';
}

function resetSpaceForm() {
  editingSpaceId = null;
  document.getElementById('space-name').value = '';
  document.getElementById('space-type').value = 'sinif';
  document.getElementById('space-unit').value = units[0]?.id || '';
  document.getElementById('space-capacity').value = '';
  document.getElementById('space-equipment').value = '';
  document.getElementById('space-notes').value = '';
  document.getElementById('add-space-btn').textContent = 'Alan Ekle';
  document.getElementById('cancel-space-edit-btn').style.display = 'none';
}

function resetUserForm() {
  editingUserId = null;
  document.getElementById('user-fullname').value = '';
  document.getElementById('user-username').value = '';
  document.getElementById('user-password').value = '';
  document.getElementById('user-role').value = 'okuyucu';
  document.getElementById('user-unit-field').style.display = 'none';
  document.getElementById('user-unit').value = units[0]?.id || '';
  document.getElementById('add-user-btn').textContent = 'Kullanıcı Ekle';
  document.getElementById('cancel-user-edit-btn').style.display = 'none';
}

// ── Birimler ──
async function loadUnits() {
  units = await apiRequest('units');
  document.getElementById('units-body').innerHTML = units
    .map((u) => `
      <tr>
        <td>${u.name}</td>
        <td><span class="tag ${u.type === 'dekanlik' ? 'tag-dekanlik' : 'tag-bolum'}">${u.type === 'dekanlik' ? 'Dekanlık' : 'Bölüm'}</span></td>
        <td class="actions">
          <button class="btn btn-ghost" data-edit-unit="${u.id}">Düzenle</button>
          <button class="btn-danger" data-delete-unit="${u.id}">Sil</button>
        </td>
      </tr>`)
    .join('');

  document.getElementById('units-body').querySelectorAll('[data-edit-unit]').forEach((btn) => {
    btn.addEventListener('click', () => editUnit(btn.dataset.editUnit));
  });
  document.getElementById('units-body').querySelectorAll('[data-delete-unit]').forEach((btn) => {
    btn.addEventListener('click', () => deleteUnit(btn.dataset.deleteUnit));
  });

  const options = units.map((u) => `<option value="${u.id}">${u.name}</option>`).join('');
  document.getElementById('space-unit').innerHTML = options;
  document.getElementById('user-unit').innerHTML = options;
  if (!editingSpaceId) document.getElementById('space-unit').value = units[0]?.id || '';
  if (!editingUserId) document.getElementById('user-unit').value = units[0]?.id || '';
}

document.getElementById('add-unit-btn').addEventListener('click', async () => {
  clearError('unit-error');
  const name = document.getElementById('unit-name').value.trim();
  const type = document.getElementById('unit-type').value;
  if (!name) { showError('unit-error', 'Birim adı girilmelidir.'); return; }

  try {
    if (editingUnitId) {
      await apiRequest(`units?id=${editingUnitId}`, { method: 'PATCH', body: { name, type } });
    } else {
      await apiRequest('units', { method: 'POST', body: { name, type } });
    }
    resetUnitForm();
    await loadUnits();
  } catch (err) {
    showError('unit-error', err.message);
  }
});

document.getElementById('cancel-unit-edit-btn').addEventListener('click', () => {
  resetUnitForm();
});

async function editUnit(id) {
  const unit = units.find((u) => String(u.id) === String(id));
  if (!unit) return;
  editingUnitId = id;
  document.getElementById('unit-name').value = unit.name;
  document.getElementById('unit-type').value = unit.type;
  document.getElementById('add-unit-btn').textContent = 'Güncelle';
  document.getElementById('cancel-unit-edit-btn').style.display = 'inline-block';
}

async function deleteUnit(id) {
  if (!confirm('Bu birimi silmek istediğinize emin misiniz?')) return;
  try {
    await apiRequest(`units?id=${id}`, { method: 'DELETE' });
    await loadUnits();
  } catch (err) {
    alert(err.message);
  }
}

// ── Alanlar ──
async function loadSpaces() {
  spaces = await apiRequest('spaces');
  document.getElementById('spaces-body').innerHTML = spaces
    .map((s) => `
      <tr>
        <td>${s.name}</td>
        <td>${s.type}</td>
        <td><span class="tag ${s.unit_type === 'dekanlik' ? 'tag-dekanlik' : 'tag-bolum'}">${s.unit_name}</span></td>
        <td>${s.capacity || ''}</td>
        <td>${s.equipment || ''}</td>
        <td>${s.notes || ''}</td>
        <td class="actions">
          <button class="btn btn-ghost" data-edit-space="${s.id}">Düzenle</button>
          <button class="btn-danger" data-delete-space="${s.id}">Sil</button>
        </td>
      </tr>`)
    .join('');

  document.getElementById('spaces-body').querySelectorAll('[data-edit-space]').forEach((btn) => {
    btn.addEventListener('click', () => editSpace(btn.dataset.editSpace));
  });
  document.getElementById('spaces-body').querySelectorAll('[data-delete-space]').forEach((btn) => {
    btn.addEventListener('click', () => deleteSpace(btn.dataset.deleteSpace));
  });
}

document.getElementById('add-space-btn').addEventListener('click', async () => {
  clearError('space-error');
  const name = document.getElementById('space-name').value.trim();
  const type = document.getElementById('space-type').value;
  const unit_id = Number(document.getElementById('space-unit').value);
  const capacityRaw = document.getElementById('space-capacity').value;
  const capacity = capacityRaw ? Number(capacityRaw) : null;
  const equipment = document.getElementById('space-equipment').value.trim() || null;
  const notes = document.getElementById('space-notes').value.trim() || null;

  if (!name || !unit_id) { showError('space-error', 'Alan adı ve birim girilmelidir.'); return; }

  try {
    if (editingSpaceId) {
      await apiRequest(`spaces?id=${editingSpaceId}`, { method: 'PATCH', body: { name, type, unit_id, capacity, equipment, notes } });
    } else {
      await apiRequest('spaces', { method: 'POST', body: { name, type, unit_id, capacity, equipment, notes } });
    }
    resetSpaceForm();
    await loadSpaces();
  } catch (err) {
    showError('space-error', err.message);
  }
});

document.getElementById('cancel-space-edit-btn').addEventListener('click', () => {
  resetSpaceForm();
});

function editSpace(id) {
  const space = spaces.find((s) => String(s.id) === String(id));
  if (!space) return;
  editingSpaceId = id;
  document.getElementById('space-name').value = space.name;
  document.getElementById('space-type').value = space.type;
  document.getElementById('space-unit').value = space.unit_id;
  document.getElementById('space-capacity').value = space.capacity || '';
  document.getElementById('space-equipment').value = space.equipment || '';
  document.getElementById('space-notes').value = space.notes || '';
  document.getElementById('add-space-btn').textContent = 'Güncelle';
  document.getElementById('cancel-space-edit-btn').style.display = 'inline-block';
}

async function deleteSpace(id) {
  if (!confirm('Bu alanı silmek istediğinize emin misiniz?')) return;
  try {
    await apiRequest(`spaces?id=${id}`, { method: 'DELETE' });
    await loadSpaces();
  } catch (err) {
    alert(err.message);
  }
}

// ── Kullanıcılar ──
async function loadUsers() {
  users = await apiRequest('users');
  const roleLabels = { admin: 'Yönetici', yazar: 'Yazma Yetkili', okuyucu: 'Okuyucu' };
  document.getElementById('users-body').innerHTML = users
    .map((u) => `
      <tr>
        <td>${u.full_name}</td>
        <td>${u.username}</td>
        <td>${roleLabels[u.role] || u.role}</td>
        <td>${u.unit_name || '<span class="muted">—</span>'}</td>
        <td class="actions">
          <button class="btn btn-ghost" data-edit-user="${u.id}">Düzenle</button>
          <button class="btn-danger" data-delete-user="${u.id}">Sil</button>
        </td>
      </tr>`)
    .join('');

  document.getElementById('users-body').querySelectorAll('[data-edit-user]').forEach((btn) => {
    btn.addEventListener('click', () => editUser(btn.dataset.editUser));
  });
  document.getElementById('users-body').querySelectorAll('[data-delete-user]').forEach((btn) => {
    btn.addEventListener('click', () => deleteUser(btn.dataset.deleteUser));
  });
}

async function deleteUser(id) {
  if (!confirm('Bu kullanıcıyı silmek istediğinize emin misiniz?')) return;
  try {
    await apiRequest(`users?id=${id}`, { method: 'DELETE' });
    await loadUsers();
  } catch (err) {
    alert(err.message);
  }
}

document.getElementById('user-role').addEventListener('change', (e) => {
  document.getElementById('user-unit-field').style.display = e.target.value === 'yazar' ? 'block' : 'none';
});
document.getElementById('user-unit-field').style.display = 'none';

document.getElementById('add-user-btn').addEventListener('click', async () => {
  clearError('user-error');
  const full_name = document.getElementById('user-fullname').value.trim();
  const username = document.getElementById('user-username').value.trim();
  const password = document.getElementById('user-password').value;
  const role = document.getElementById('user-role').value;
  const unit_id = role === 'yazar' ? Number(document.getElementById('user-unit').value) : undefined;

  if (!full_name || !username || (!editingUserId && !password)) {
    showError('user-error', 'Ad soyad, kullanıcı adı ve şifre girilmelidir.');
    return;
  }
  if (role === 'yazar' && !unit_id) {
    showError('user-error', 'Yazma yetkili için bir birim seçilmelidir.');
    return;
  }

  try {
    if (editingUserId) {
      await apiRequest(`users?id=${editingUserId}`, { method: 'PATCH', body: { full_name, username, password, role, unit_id } });
    } else {
      await apiRequest('users', { method: 'POST', body: { full_name, username, password, role, unit_id } });
    }
    resetUserForm();
    await loadUsers();
  } catch (err) {
    showError('user-error', err.message);
  }
});

document.getElementById('cancel-user-edit-btn').addEventListener('click', () => {
  resetUserForm();
});

function editUser(id) {
  const user = users.find((u) => String(u.id) === String(id));
  if (!user) return;
  editingUserId = id;
  document.getElementById('user-fullname').value = user.full_name;
  document.getElementById('user-username').value = user.username;
  document.getElementById('user-password').value = '';
  document.getElementById('user-role').value = user.role;
  document.getElementById('user-unit-field').style.display = user.role === 'yazar' ? 'block' : 'none';
  document.getElementById('user-unit').value = user.unit_id || units[0]?.id || '';
  document.getElementById('add-user-btn').textContent = 'Güncelle';
  document.getElementById('cancel-user-edit-btn').style.display = 'inline-block';
}

init();
