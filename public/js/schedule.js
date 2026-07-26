Auth.requireLogin();
renderTopbar('schedule');
const user = Auth.getUser();
let spaces = [];

async function init() {
  spaces = await apiRequest('spaces');
  populateSpaceSelects();
}

function populateSpaceSelects() {
  const options = spaces
    .map((s) => `<option value="${s.id}">${s.name} (${s.unit_name})</option>`)
    .join('');
  document.getElementById('schedule-space').innerHTML = '<option value="">Seçiniz</option>' + options;
}

function renderSchedule(data) {
  const results = document.getElementById('schedule-results');
  if (!data || !data.schedule) {
    results.innerHTML = '<p class="muted">Program görüntülenemedi.</p>';
    return;
  }

  const dayOrder = [1, 2, 3, 4, 5, 6, 0];
  const scheduleMap = new Map();
  const timeSlots = new Set();

  data.schedule.forEach((day) => {
    const slotMap = new Map();
    day.reservations.forEach((reservation) => {
      const slot = `${reservation.start_time}–${reservation.end_time}`;
      timeSlots.add(slot);
      const entries = slotMap.get(slot) || [];
      entries.push(reservation);
      slotMap.set(slot, entries);
    });
    scheduleMap.set(day.weekday, slotMap);
  });

  const sortedSlots = Array.from(timeSlots).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
  if (!sortedSlots.length) {
    results.innerHTML = '<p class="muted">Bu alana ait onaylı rezervasyon yok.</p>';
    return;
  }

  const headers = ['Saat', 'Pzt', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cmt', 'Paz'];
  const rows = sortedSlots.map((slot) => {
    const cells = dayOrder.map((weekday) => {
      const entries = scheduleMap.get(weekday)?.get(slot) || [];
      if (!entries.length) return '<td></td>';
      return `
        <td>
          ${entries.map((reservation) => `
            <div class="schedule-entry ${reservation.status === 'blok' ? 'schedule-entry-blok' : ''}">
              <strong>${reservation.description || 'Rezervasyon'}</strong>
              <div>${reservation.reserved_by}</div>
              <div class="schedule-entry-date">${reservation.date}</div>
              <div class="tag ${reservation.status === 'blok' ? 'tag-blok' : reservation.status === 'iptal' ? 'tag-iptal' : 'tag-onayli'}">${reservation.status === 'blok' ? 'Blok' : reservation.status === 'iptal' ? 'İptal' : 'Onaylı'}</div>
            </div>
          `).join('')}
        </td>
      `;
    }).join('');

    return `<tr><td class="schedule-time-cell">${slot}</td>${cells}</tr>`;
  }).join('');

  const detailsHtml = [];
  if (data.space.equipment) detailsHtml.push(`<div class="schedule-space-meta"><strong>Ekipman:</strong> ${data.space.equipment}</div>`);
  if (data.space.notes) detailsHtml.push(`<div class="schedule-space-meta"><strong>Notlar:</strong> ${data.space.notes}</div>`);

  results.innerHTML = `
    <div class="schedule-header">
      <strong>${data.space.name}</strong> (${data.space.unit_name})
      ${detailsHtml.join('')}
    </div>
    <div class="schedule-table-wrap">
      <table class="schedule-table">
        <thead>
          <tr>${headers.map((text) => `<th>${text}</th>`).join('')}</tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

async function loadSchedule() {
  const errorBox = document.getElementById('schedule-error');
  const infoBox = document.getElementById('schedule-info');
  const results = document.getElementById('schedule-results');
  errorBox.style.display = 'none';
  infoBox.style.display = 'none';
  results.innerHTML = '';

  const spaceId = document.getElementById('schedule-space').value;
  const dateStart = document.getElementById('schedule-date-start').value;
  const dateEnd = document.getElementById('schedule-date-end').value;

  if (!spaceId) {
    errorBox.textContent = 'Alan seçilmelidir.';
    errorBox.style.display = 'block';
    return;
  }
  if (!dateStart || !dateEnd) {
    errorBox.textContent = 'Başlangıç ve bitiş tarihi seçilmelidir.';
    errorBox.style.display = 'block';
    return;
  }

  try {
    const result = await apiRequest(`schedule?space_id=${spaceId}&date_start=${encodeURIComponent(dateStart)}&date_end=${encodeURIComponent(dateEnd)}`);
    infoBox.textContent = `Alan: ${result.space.name} (${result.space.unit_name})`;
    infoBox.style.display = 'block';
    renderSchedule(result);
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.style.display = 'block';
  }
}

document.getElementById('schedule-search-btn').addEventListener('click', loadSchedule);

init();
