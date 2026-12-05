// ===== Хранилище =====
const DB = {
  get(key, def) { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

let users = DB.get('sc_users', []);
let messages = DB.get('sc_messages', {});
let reports = DB.get('sc_reports', []);
let promocodes = DB.get('sc_promos', {});
let features = DB.get('sc_features', {
  stars: true, daily: true, promo: true, search: true, reports: true, sendStars: true
});
let currentUser = DB.get('sc_current', null);

const save = () => {
  DB.set('sc_users', users);
  DB.set('sc_messages', messages);
  DB.set('sc_reports', reports);
  DB.set('sc_promos', promocodes);
  DB.set('sc_features', features);
};

// ===== Утилиты =====
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtTime = t => { const d = new Date(t); return d.toLocaleTimeString('ru', {hour:'2-digit', minute:'2-digit'}); };
const me = () => users.find(u => u.id === currentUser);
const findUser = q => { const l = q.toLowerCase().replace('@',''); return users.find(u => u.username.toLowerCase() === l || u.name.toLowerCase() === l); };

function avatarHtml(user) {
  if (!user.avatar) return user.name[0]?.toUpperCase() || '?';
  if (user.avatar.startsWith('http')) return `<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover">`;
  return user.avatar;
}

function verifiedBadge(user) {
  if (!user.verified) return '';
  const icon = user.verifiedIcon || '✅';
  const title = user.verifiedReason || 'Подтверждён';
  if (icon.startsWith('http')) return `<span class="verified-badge" title="${title}"><img src="${icon}"></span>`;
  return `<span class="verified-badge" title="${title}">${icon}</span>`;
}

// ===== Экраны =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
}

function openModal(id) { $(id).classList.add('active'); }
function closeModal(id) { $(id).classList.remove('active'); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.remove('active'));
document.querySelectorAll('.modal').forEach(m => m.onclick = e => { if (e.target === m) m.classList.remove('active'); });

// ===== Авторизация =====
document.querySelectorAll('.tab').forEach(t => t.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
  document.querySelectorAll('.form').forEach(x => x.classList.remove('active'));
  t.classList.add('active');
  $(t.dataset.tab + 'Form').classList.add('active');
});

$('registerForm').onsubmit = e => {
  e.preventDefault();
  const name = $('regName').value.trim();
  const username = $('regUser').value.trim().replace('@','').toLowerCase();
  const password = $('regPass').value;
  if (!name || !username || !password) return;
  if (users.some(u => u.username === username)) return alert('Юзернейм занят!');
  const user = {
    id: uid(), name, username, password,
    avatar: '', stars: 50, // стартовый бонус
    verified: false, verifiedIcon: '', verifiedReason: '',
    frozen: false, isAdmin: users.length === 0, // первый — админ
    dailyLast: 0, dailyStreak: 0,
    chats: []
  };
  users.push(user);
  save();
  currentUser = user.id;
  DB.set('sc_current', currentUser);
  enterApp();
};

$('loginForm').onsubmit = e => {
  e.preventDefault();
  const username = $('loginUser').value.trim().replace('@','').toLowerCase();
  const password = $('loginPass').value;
  const user = users.find(u => u.username === username && u.password === password);
  if (!user) return alert('Неверный юзернейм или пароль');
  if (user.frozen) return alert('🧊 Ваш аккаунт заморожен. Обратитесь к администрации.');
  currentUser = user.id;
  DB.set('sc_current', currentUser);
  enterApp();
};

$('logoutBtn').onclick = () => {
  currentUser = null;
  DB.set('sc_current', null);
  showScreen('authScreen');
};

// ===== Вход в приложение =====
function enterApp() {
  showScreen('mainScreen');
  renderMe();
  renderChats();
}

function renderMe() {
  const u = me();
  if (!u) return;
  $('myAvatar').innerHTML = avatarHtml(u);
  $('myName').innerHTML = u.name + verifiedBadge(u);
  $('myStars').textContent = u.stars;
}

function chatId(a, b) { return [a, b].sort().join('_'); }

function renderChats() {
  const u = me();
  const list = $('chatsList');
  list.innerHTML = '';
  if (!u.chats || u.chats.length === 0) {
    list.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-dim)">Нет чатов. Найди кого-нибудь через 🔍</div>';
    return;
  }
  u.chats.forEach(otherId => {
    const other = users.find(x => x.id === otherId);
    if (!other) return;
    const cid = chatId(u.id, otherId);
    const msgs = messages[cid] || [];
    const last = msgs[msgs.length - 1];
    const item = document.createElement('div');
    item.className = 'chat-item';
    item.dataset.other = otherId;
    item.innerHTML = `
      <div class="avatar">${avatarHtml(other)}</div>
      <div class="user-info">
        <div class="name">${other.name}${verifiedBadge(other)}</div>
        <div class="last-msg">${last ? (last.text || '⭐ Подарок') : 'Начни общение!'}</div>
      </div>
      <div class="time">${last ? fmtTime(last.time) : ''}</div>
    `;
    item.onclick = () => openChat(otherId);
    list.appendChild(item);
  });
}

let currentChat = null;

function openChat(otherId) {
  const u = me();
  const other = users.find(x => x.id === otherId);
  if (!other) return;
  if (other.frozen) return alert('🧊 Этот аккаунт заморожен');

  if (!u.chats.includes(otherId)) {
    u.chats.push(otherId);
    save();
  }
  currentChat = otherId;
  $('noChat').style.display = 'none';
  $('chatView').classList.remove('hidden');
  $('chatAvatar').innerHTML = avatarHtml(other);
  $('chatName').innerHTML = other.name + verifiedBadge(other);
  $('chatStatus').textContent = '@' + other.username;

  document.querySelectorAll('.chat-item').forEach(el => el.classList.toggle('active', el.dataset.other === otherId));
  renderMessages();
}

function renderMessages() {
  const cid = chatId(currentUser, currentChat);
  const msgs = messages[cid] || [];
  const box = $('messages');
  box.innerHTML = '';
  msgs.forEach(m => {
    const div = document.createElement('div');
    if (m.type === 'stars') {
      div.className = 'message stars-gift';
      div.innerHTML = `⭐ <b>${m.amount}</b> звёзд<br><small>${m.message || ''}</small><div class="meta">${fmtTime(m.time)}</div>`;
    } else {
      div.className = 'message ' + (m.from === currentUser ? 'own' : 'other');
      div.innerHTML = `${escapeHtml(m.text)}<div class="meta">${fmtTime(m.time)}</div>`;
    }
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

$('messageForm').onsubmit = e => {
  e.preventDefault();
  if (!features.stars && !features.daily) {} // просто проверка
  const text = $('messageText').value.trim();
  if (!text || !currentChat) return;
  const cid = chatId(currentUser, currentChat);
  if (!messages[cid]) messages[cid] = [];
  messages[cid].push({ from: currentUser, text, time: Date.now() });
  $('messageText').value = '';
  save();
  renderMessages();
  renderChats();
};

// ===== Настройки =====
$('settingsBtn').onclick = () => {
  const u = me();
  $('setName').value = u.name;
  $('setAvatar').value = u.avatar || '';
  $('setPassword').value = '';
  openModal('settingsModal');
};
$('saveSettings').onclick = () => {
  const u = me();
  u.name = $('setName').value.trim() || u.name;
  u.avatar = $('setAvatar').value.trim();
  const pw = $('setPassword').value;
  if (pw.length >= 4) u.password = pw;
  save();
  renderMe();
  renderChats();
  closeModal('settingsModal');
};

// ===== Ежедневный подарок =====
$('dailyBtn').onclick = () => {
  if (!features.daily) return alert('Функция отключена администратором');
  const u = me();
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  if (now - u.dailyLast < day) {
    const left = day - (now - u.dailyLast);
    const h = Math.floor(left / 3600000);
    const m = Math.floor((left % 3600000) / 60000);
    return alert(`⏰ Следующий подарок через ${h}ч ${m}мин`);
  }
  const reward = 25 + Math.floor(Math.random() * 50); // 25-74
  u.stars += reward;
  u.dailyLast = now;
  u.dailyStreak = (u.dailyStreak || 0) + 1;
  save();
  renderMe();
  $('dailyTitle').textContent = '🎉 Ты получил подарок!';
  $('dailyText').innerHTML = `+<b>${reward}</b> ⭐<br>Серия: ${u.dailyStreak} дн.`;
  openModal('dailyModal');
};

// ===== Промокоды =====
$('promoBtn').onclick = () => {
  if (!features.promo) return alert('Промокоды отключены');
  $('promoCode').value = '';
  openModal('promoModal');
};
$('applyPromo').onclick = () => {
  const code = $('promoCode').value.trim().toUpperCase();
  if (!code) return;
  const p = promocodes[code];
  if (!p) return alert('❌ Промокод не найден');
  if (p.usedBy && p.usedBy.includes(currentUser)) return alert('Ты уже использовал этот код');
  if (p.usesLeft <= 0) return alert('Промокод исчерпан');
  const u = me();
  u.stars += p.stars;
  if (!p.usedBy) p.usedBy = [];
  p.usedBy.push(currentUser);
  p.usesLeft--;
  save();
  renderMe();
  closeModal('promoModal');
  alert(`✅ Получено ${p.stars} ⭐!`);
};

// ===== Поиск =====
$('searchBtn').onclick = () => {
  if (!features.search) return alert('Поиск отключён');
  $('searchInput').value = '';
  $('searchResults').innerHTML = '';
  openModal('searchModal');
};
$('searchInput').oninput = () => {
  const q = $('searchInput').value.trim().toLowerCase().replace('@','');
  const box = $('searchResults');
  box.innerHTML = '';
  if (!q) return;
  const found = users.filter(u => u.id !== currentUser && (u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)));
  if (found.length === 0) { box.innerHTML = '<div style="color:var(--text-dim);text-align:center;padding:20px">Никого не найдено</div>'; return; }
  found.forEach(u => {
    const div = document.createElement('div');
    div.className = 'search-result';
    div.innerHTML = `
      <div class="avatar">${avatarHtml(u)}</div>
      <div class="user-info">
        <div class="name">${u.name}${verifiedBadge(u)}</div>
        <div class="last-msg">@${u.username} · ⭐ ${u.stars}</div>
      </div>
    `;
    div.onclick = () => { closeModal('searchModal'); showProfile(u.id); };
    box.appendChild(div);
  });
};

// ===== Профиль =====
let profileUserId = null;
function showProfile(userId) {
  profileUserId = userId;
  const u = users.find(x => x.id === userId);
  if (!u) return;
  $('profileAvatar').innerHTML = avatarHtml(u);
  $('profileName').innerHTML = u.name + verifiedBadge(u);
  $('profileMeta').textContent = '@' + u.username + (u.verifiedReason ? ' · ' + u.verifiedReason : '');
  $('profileStars').textContent = u.stars;
  openModal('profileModal');
}
$('openProfileBtn').onclick = () => currentChat && showProfile(currentChat);
$('profileStartChat').onclick = () => { closeModal('profileModal'); openChat(profileUserId); };
$('profileSendStars').onclick = () => { closeModal('profileModal'); openStarsModal(profileUserId); };
$('profileReport').onclick = () => { closeModal('profileModal'); openReportModal(profileUserId); };

// ===== Отправка звёзд =====
let starsTarget = null;
function openStarsModal(userId) {
  if (!features.sendStars) return alert('Передача звёзд отключена');
  starsTarget = userId;
  $('starsAvailable').textContent = me().stars;
  $('starsAmount').value = '';
  $('starsMessage').value = '';
  openModal('starsModal');
}
$('sendStarsBtn').onclick = () => currentChat && openStarsModal(currentChat);
$('confirmSendStars').onclick = () => {
  const amount = parseInt($('starsAmount').value);
  const u = me();
  const target = users.find(x => x.id === starsTarget);
  if (!amount || amount <= 0) return alert('Неверное количество');
  if (amount > u.stars) return alert('Недостаточно звёзд');
  if (!target) return;
  u.stars -= amount;
  target.stars += amount;
  const cid = chatId(u.id, target.id);
  if (!messages[cid]) messages[cid] = [];
  messages[cid].push({
    type: 'stars', from: u.id, amount,
    message: $('starsMessage').value.trim(),
    time: Date.now()
  });
  if (!u.chats.includes(target.id)) u.chats.push(target.id);
  if (!target.chats.includes(u.id)) target.chats.push(u.id);
  save();
  renderMe();
  closeModal('starsModal');
  if (currentChat === target.id) { renderMessages(); renderChats(); }
  else renderChats();
  alert(`✅ Отправлено ${amount} ⭐`);
};

// ===== Жалобы =====
let reportTarget = null;
function openReportModal(userId) {
  if (!features.reports) return alert('Жалобы отключены');
  reportTarget = userId;
  const u = users.find(x => x.id === userId);
  $('reportTarget').textContent = u ? u.name : '';
  $('reportText').value = '';
  openModal('reportModal');
}
$('reportBtn').onclick = () => currentChat && openReportModal(currentChat);
$('sendReport').onclick = () => {
  const u = users.find(x => x.id === reportTarget);
  reports.push({
    id: uid(),
    from: currentUser,
    target: reportTarget,
    targetName: u ? u.name : '?',
    reason: $('reportReason').value,
    text: $('reportText').value.trim(),
    time: Date.now(),
    resolved: false
  });
  save();
  closeModal('reportModal');
  alert('✅ Жалоба отправлена. Администрация рассмотрит её.');
};

// ===== Инициализация =====
if (currentUser && users.some(u => u.id === currentUser)) {
  const u = me();
  if (u.frozen) {
    alert('🧊 Ваш аккаунт заморожен');
    currentUser = null;
    DB.set('sc_current', null);
  } else {
    enterApp();
  }
}

// Автообновление (для синхронизации между вкладками)
window.addEventListener('storage', e => {
  if (e.key === 'sc_messages' || e.key === 'sc_users') {
    users = DB.get('sc_users', []);
    messages = DB.get('sc_messages', {});
    features = DB.get('sc_features', features);
    if (currentUser) { renderMe(); renderChats(); if (currentChat) renderMessages(); }
  }
});