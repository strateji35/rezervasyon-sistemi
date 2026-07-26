// Zaten girişliyse doğrudan takvime yönlendir.
if (Auth.getToken()) {
  window.location.href = '/dashboard.html';
}

const errorBox = document.getElementById('error');

async function doLogin() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  errorBox.style.display = 'none';

  if (!username || !password) {
    errorBox.textContent = 'Kullanıcı adı ve şifre girilmelidir.';
    errorBox.style.display = 'block';
    return;
  }

  try {
    const data = await apiRequest('login', { method: 'POST', body: { username, password } });
    Auth.setSession(data.token, data.user);
    window.location.href = '/dashboard.html';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.style.display = 'block';
  }
}

document.getElementById('login-btn').addEventListener('click', doLogin);
document.getElementById('password').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doLogin();
});
