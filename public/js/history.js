Auth.requireLogin();
renderTopbar('history');

let spaces = [];

async function initHistory() {
  spaces = await apiRequest('spaces');
  const options = spaces.map((s) => `<option value="${s.id}">${s.name} (${s.unit_name})</option>`).join('');
  document.getElementById('filter-space').innerHTML += options;
  await loadHistory();
}

function spaceUnitTag(space) {
  if (!space) return '';
  const cls = space.unit_type === 'dekanlik' ? 'tag-dekanlik' : 'tag-bolum';
  return `<span class="tag ${cls}">${space.unit_name}</span>`;
}

async function loadHistory() {
  const spaceId = document.getElementById('filter-space').value;
  const status = document.getElementById('filter-status').value;
  const from = document.getElementById('filter-from').value;
  const to = document.getElementById('filter-to').value;

  const query = [];
  if (spaceId) query.push(`space_id=${spaceId}`);
  if (status) query.push(`status=${status}`);
  if (from) query.push(`from=${from}`);
  if (to) query.push(`to=${to}`);
  const qs = query.length ? `?${query.join('&')}` : '';

  const reservations = await apiRequest(`reservations${qs}`);
  renderHistory(reservations);
}

function renderHistory(list) {
  const body = document.getElementById('history-body');
  const empty = document.getElementById('history-empty');
  if (!list.length) {
    body.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  body.innerHTML = list.map((r) => {
    const space = spaces.find((s) => s.id === r.space_id);
    const statusTag = r.status === 'iptal'
      ? '<span class="tag tag-iptal">İptal</span>'
      : r.status === 'blok'
        ? '<span class="tag tag-blok">Blok</span>'
        : '<span class="tag tag-onayli">Onaylı</span>';
    return `
      <tr>
        <td>${r.date}</td>
        <td>${r.start_time}–${r.end_time}</td>
        <td>${r.space_name}</td>
        <td>${spaceUnitTag(space)}</td>
        <td>${r.description || ''}</td>
        <td class="muted">${r.created_by}</td>
        <td>${statusTag}</td>
      </tr>`;
  }).join('');
}

document.getElementById('filter-space').addEventListener('change', loadHistory);
document.getElementById('filter-status').addEventListener('change', loadHistory);
document.getElementById('filter-from').addEventListener('change', loadHistory);
document.getElementById('filter-to').addEventListener('change', loadHistory);

initHistory().catch((err) => console.error(err));
