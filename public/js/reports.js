Auth.requireLogin();
renderTopbar('reports');

async function loadReports() {
  const data = await apiRequest('reports');
  document.getElementById('total-reservations').textContent = data.total_reservations;
  document.getElementById('blocked-reservations').textContent = data.blocked_reservations;

  // Eğer hiç rezervasyon yoksa kullanıcılara kısa bir eylem satırı göster
  if (!data.total_reservations) {
    const card = document.querySelector('.page .card');
    if (card && !document.getElementById('reports-seed-hint')) {
      const hint = document.createElement('div');
      hint.id = 'reports-seed-hint';
      hint.className = 'info-box';
      hint.style.marginTop = '12px';
      hint.textContent = 'Raporlar boş görünüyor — test verisi eklemek için proje kökünde node -r dotenv/config db/seed-random-data.js çalıştırın. (Mevcut rezervasyonlar varsa --force ile yeniden ekleyebilirsiniz.)';
      card.insertBefore(hint, card.firstChild);
    }
  }

  const statusList = document.getElementById('status-list');
  statusList.innerHTML = data.statuses.map((item) => `<li>${item.status.toUpperCase()}: ${item.count}</li>`).join('') || '<li>Veri yok</li>';

  const topSpacesBody = document.getElementById('top-spaces-body');
  topSpacesBody.innerHTML = data.top_spaces.map((item) => `
    <tr>
      <td>${item.name}</td>
      <td>${item.unit_name}</td>
      <td>${item.type}</td>
      <td>${item.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4">Veri yok</td></tr>';

  const topUnitsBody = document.getElementById('top-units-body');
  topUnitsBody.innerHTML = data.top_units.map((item) => `
    <tr>
      <td>${item.name}</td>
      <td>${item.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="2">Veri yok</td></tr>';

  const busiestDaysBody = document.getElementById('busiest-days-body');
  busiestDaysBody.innerHTML = data.busiest_days.map((item) => `
    <tr>
      <td>${item.date}</td>
      <td>${item.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="2">Veri yok</td></tr>';
}

loadReports().catch((err) => {
  console.error(err);
});
