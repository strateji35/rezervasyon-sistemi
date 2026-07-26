Auth.requireLogin();
renderTopbar('availability');
const user = Auth.getUser();

function toggleAvailabilityMode() {
  const mode = document.getElementById('availability-mode').value;
  document.getElementById('availability-date-block').style.display = mode === 'date' ? 'block' : 'none';
  document.getElementById('availability-weekly-block').style.display = mode === 'weekly' || mode === 'range' || mode === 'weekday' ? 'block' : 'none';
  document.getElementById('availability-weekday-block').style.display = mode === 'weekly' || mode === 'weekday' ? 'block' : 'none';
  document.getElementById('availability-range-block').style.display = mode !== 'date';
  document.getElementById('availability-range-end-block').style.display = mode !== 'date';
}

function renderAvailability(list) {
  const body = document.getElementById('availability-body');
  const emptyMsg = document.getElementById('availability-empty-msg');

  if (!list.length) {
    body.innerHTML = '';
    emptyMsg.style.display = 'block';
    return;
  }

  emptyMsg.style.display = 'none';
  body.innerHTML = list
    .map((space) => {
      const freeDatesHtml = space.free_dates && space.free_dates.length
        ? space.free_dates.join(', ')
        : '';
      const equipment = space.equipment ? space.equipment : '';
      return `
        <tr>
          <td>${space.name}</td>
          <td>${space.type}</td>
          <td>${space.capacity || ''}</td>
          <td>${equipment}</td>
          <td>${space.unit_name}</td>
          <td class="availability-free-dates">${freeDatesHtml}</td>
        </tr>
      `;
    })
    .join('');
}

async function loadAvailability() {
  const errorBox = document.getElementById('availability-error');
  const infoBox = document.getElementById('availability-info');
  errorBox.style.display = 'none';
  infoBox.style.display = 'none';

  const type = document.getElementById('availability-type').value;
  const capacityMin = document.getElementById('availability-capacity-min').value;
  const capacityMax = document.getElementById('availability-capacity-max').value;
  const mode = document.getElementById('availability-mode').value;
  const startTime = document.getElementById('availability-start-time').value;
  const endTime = document.getElementById('availability-end-time').value;

  if (!startTime || !endTime) {
    errorBox.textContent = 'Başlangıç ve bitiş saati gerekli.';
    errorBox.style.display = 'block';
    return;
  }

  const params = new URLSearchParams();
  params.set('mode', mode);
  params.set('start_time', startTime);
  params.set('end_time', endTime);

  if (type) params.set('type', type);
  if (capacityMin) params.set('capacity_min', capacityMin);
  if (capacityMax) params.set('capacity_max', capacityMax);

  if (mode === 'date') {
    const date = document.getElementById('availability-date').value;
    if (!date) {
      errorBox.textContent = 'Tarih seçilmelidir.';
      errorBox.style.display = 'block';
      return;
    }
    params.set('date', date);
  } else if (mode === 'weekly') {
    const weekday = document.getElementById('availability-weekday').value;
    const dateStart = document.getElementById('availability-date-start').value;
    const dateEnd = document.getElementById('availability-date-end').value;
    if (!weekday || !dateStart || !dateEnd) {
      errorBox.textContent = 'Haftanın günü, başlangıç ve bitiş tarihleri seçilmelidir.';
      errorBox.style.display = 'block';
      return;
    }
    params.set('weekday', weekday);
    params.set('date_start', dateStart);
    params.set('date_end', dateEnd);
  } else if (mode === 'weekday') {
    const weekday = document.getElementById('availability-weekday').value;
    const dateStart = document.getElementById('availability-date-start').value;
    const dateEnd = document.getElementById('availability-date-end').value;
    if (!weekday) {
      errorBox.textContent = 'Haftanın günü seçilmelidir.';
      errorBox.style.display = 'block';
      return;
    }
    params.set('weekday', weekday);
    if (dateStart) params.set('date_start', dateStart);
    if (dateEnd) params.set('date_end', dateEnd);
  } else {
    const dateStart = document.getElementById('availability-date-start').value;
    const dateEnd = document.getElementById('availability-date-end').value;
    if (!dateStart || !dateEnd) {
      errorBox.textContent = 'Başlangıç ve bitiş tarihleri seçilmelidir.';
      errorBox.style.display = 'block';
      return;
    }
    params.set('date_start', dateStart);
    params.set('date_end', dateEnd);
  }

  try {
    const result = await apiRequest(`availability?${params.toString()}`);
    renderAvailability(result);
    infoBox.textContent = `${result.length} alan bulundu.`;
    infoBox.style.display = 'block';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.style.display = 'block';
  }
}

document.getElementById('availability-search-btn').addEventListener('click', loadAvailability);
document.getElementById('availability-mode').addEventListener('change', toggleAvailabilityMode);

toggleAvailabilityMode();
