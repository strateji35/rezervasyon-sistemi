Auth.requireLogin();
renderTopbar('dashboard');
const user = Auth.getUser();

let spaces = [];

async function init() {
  spaces = await apiRequest('spaces');
  populateSpaceSelects();

  if (user.role !== 'okuyucu') {
    document.getElementById('new-reservation-card').style.display = 'block';
  }

  await loadReservations();
}

function populateSpaceSelects() {
  const options = spaces
    .map((s) => `<option value="${s.id}">${s.name} (${s.unit_name})</option>`)
    .join('');
  document.getElementById('space-select').innerHTML = options;

  const filterSelect = document.getElementById('filter-space');
  filterSelect.innerHTML = '<option value="">Tüm alanlar</option>' + options;
}

function spaceUnitTag(space) {
  if (!space) return '';
  const cls = space.unit_type === 'dekanlik' ? 'tag-dekanlik' : 'tag-bolum';
  return `<span class="tag ${cls}">${space.unit_name}</span>`;
}

async function loadReservations() {
  const spaceId = document.getElementById('filter-space').value;
  const from = document.getElementById('filter-from').value;

  const query = [];
  if (spaceId) query.push(`space_id=${spaceId}`);
  if (from) query.push(`from=${from}`);
  const qs = query.length ? `?${query.join('&')}` : '';

  const reservations = await apiRequest(`reservations${qs}`);
  renderReservations(reservations);
}

function renderReservations(list) {
  const body = document.getElementById('reservations-body');
  const emptyMsg = document.getElementById('empty-msg');

  if (!list.length) {
    body.innerHTML = '';
    emptyMsg.style.display = 'block';
    return;
  }
  emptyMsg.style.display = 'none';

  body.innerHTML = list
    .map((r) => {
      const space = spaces.find((s) => s.id === r.space_id);
      const statusTag = r.status === 'iptal'
        ? '<span class="tag tag-iptal">İptal</span>'
        : r.status === 'blok'
          ? '<span class="tag tag-blok">Blok</span>'
          : '<span class="tag tag-onayli">Onaylı</span>';
      const canManage = user.role === 'admin' || user.role === 'yazar';
      const actionBtn = canManage && (r.status === 'onayli' || r.status === 'blok')
        ? `<button class="btn-danger" data-cancel-id="${r.id}">İptal Et</button>`
        : '';
      return `
        <tr>
          <td>${r.date}</td>
          <td>${r.start_time}–${r.end_time}</td>
          <td>${r.space_name}</td>
          <td>${spaceUnitTag(space)}</td>
          <td>${r.description || ''}</td>
          <td class="muted">${r.created_by}</td>
          <td>${statusTag}</td>
          <td>${actionBtn}</td>
        </tr>`;
    })
    .join('');

  body.querySelectorAll('[data-cancel-id]').forEach((btn) => {
    btn.addEventListener('click', () => cancelReservation(btn.dataset.cancelId));
  });
}

async function cancelReservation(id) {
  if (!confirm('Bu rezervasyonu iptal etmek istediğinize emin misiniz?')) return;
  try {
    await apiRequest(`reservations?id=${id}`, { method: 'DELETE' });
    await loadReservations();
  } catch (err) {
    alert(err.message);
  }
}

document.getElementById('filter-space').addEventListener('change', loadReservations);
document.getElementById('filter-from').addEventListener('change', loadReservations);

document.getElementById('recurring-toggle').addEventListener('change', (e) => {
  document.getElementById('single-fields').style.display = e.target.checked ? 'none' : 'block';
  document.getElementById('recurring-fields').style.display = e.target.checked ? 'block' : 'none';
});

document.getElementById('create-btn').addEventListener('click', async () => {
  const errorBox = document.getElementById('create-error');
  const infoBox = document.getElementById('create-info');
  errorBox.style.display = 'none';
  infoBox.style.display = 'none';

  const space_id = Number(document.getElementById('space-select').value);
  const start_time = document.getElementById('start-time-field').value;
  const end_time = document.getElementById('end-time-field').value;
  const description = document.getElementById('description-field').value;
  const recurring = document.getElementById('recurring-toggle').checked;

  if (!space_id || !start_time || !end_time) {
    errorBox.textContent = 'Alan, başlangıç ve bitiş saati zorunludur.';
    errorBox.style.display = 'block';
    return;
  }

  const status = document.getElementById('status-field').value;
  const body = { space_id, start_time, end_time, description, status };

  if (recurring) {
    body.recurring = true;
    body.weekday = document.getElementById('weekday-field').value;
    body.date_start = document.getElementById('date-start-field').value;
    body.date_end = document.getElementById('date-end-field').value;
    if (!body.date_start || !body.date_end) {
      errorBox.textContent = 'Tekrarlı rezervasyon için başlangıç ve bitiş tarihi girilmelidir.';
      errorBox.style.display = 'block';
      return;
    }
  } else {
    body.date = document.getElementById('date-field').value;
    if (!body.date) {
      errorBox.textContent = 'Tarih girilmelidir.';
      errorBox.style.display = 'block';
      return;
    }
  }

  try {
    const result = await apiRequest('reservations', { method: 'POST', body });
    if (recurring) {
      infoBox.textContent = `${result.created.length} hafta kaydedildi.` +
        (result.skipped.length ? ` ${result.skipped.length} hafta çakışma nedeniyle atlandı: ${result.skipped.join(', ')}` : '');
      infoBox.style.display = 'block';
    }
    await loadReservations();
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.style.display = 'block';
  }
});


init();
