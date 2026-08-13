// =====================================================
//  Genesis AI — script.js
//  Theme toggle, floating particles, chat (OpenRouter),
//  and conversation history.
// =====================================================

/* =============================================
   Theme toggle (dark / light)
   ============================================= */
var THEME_KEY = 'genesis-theme';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  });
}

var savedTheme = 'dark';
try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) {}
applyTheme(savedTheme);

document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });
});

/* =============================================
   Floating particles (moving in the air)
   ============================================= */
(function initParticles() {
  var canvas = document.createElement('canvas');
  canvas.id = 'particle-canvas';
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.zIndex = '-1';
  canvas.style.pointerEvents = 'none';
  canvas.style.display = 'block';
  document.body.appendChild(canvas);

  var ctx = canvas.getContext('2d');

  var COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#a78bfa'];
  var COUNT = Math.min(70, Math.floor(window.innerWidth / 16));

  var sprites = {};
  COLORS.forEach(function (c) {
    var s = document.createElement('canvas');
    s.width = s.height = 32;
    var sc = s.getContext('2d');
    var g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, c);
    g.addColorStop(0.35, c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = g;
    sc.fillRect(0, 0, 32, 32);
    sprites[c] = s;
  });

  var W = 0, H = 0, particles = [], t = 0;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function spawn(p, fromBottom) {
    p.baseX = Math.random() * W;
    p.y = fromBottom ? H + 30 : Math.random() * H;
    p.size = 6 + Math.random() * 16;
    p.color = COLORS[(Math.random() * COLORS.length) | 0];
    p.vy = -(0.25 + Math.random() * 0.7);
    p.vx = (Math.random() - 0.5) * 0.35;
    p.o = 0.35 + Math.random() * 0.45;
    p.phase = Math.random() * Math.PI * 2;
    p.sway = 8 + Math.random() * 28;
  }

  function build() {
    resize();
    particles = [];
    for (var i = 0; i < COUNT; i++) {
      var p = {};
      spawn(p, false);
      particles.push(p);
    }
  }

  function animate() {
    t += 0.016;
    ctx.clearRect(0, 0, W, H);

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.y += p.vy;
      p.baseX += p.vx;

      if (p.y < -30) { spawn(p, true); continue; }
      if (p.baseX < -40) p.baseX = W + 40;
      if (p.baseX > W + 40) p.baseX = -40;

      var x = p.baseX + Math.sin(t * 0.6 + p.phase) * p.sway;

      ctx.globalAlpha = p.o;
      ctx.drawImage(sprites[p.color], x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(animate);
  }

  build();
  window.addEventListener('resize', build);
  animate();
})();

/* =============================================
   Textarea auto-grow
   ============================================= */
var promptInput = document.querySelector('.prompt-input');
if (promptInput) {
  promptInput.addEventListener('input', function () {
    promptInput.style.height = 'auto';
    promptInput.style.height = Math.min(promptInput.scrollHeight, 160) + 'px';
  });
}

/* =============================================
   Chat / Ask functionality (OpenRouter)
   ============================================= */
var OPENROUTER_KEY = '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';
var OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
var MODEL = 'openai/gpt-4o-mini';

var CONV_KEY = 'genesis-conversations';

var sendButton = document.querySelector('.send-btn');
var newChatBtn = document.querySelector('.new-chat-btn');
var messagesContainer = document.getElementById('messages');
var isChatPage = !!messagesContainer;

var emptyStateEl = messagesContainer ? messagesContainer.querySelector('.empty-state') : null;
var currentMessages = [];

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadConversations() {
  try {
    var raw = localStorage.getItem(CONV_KEY);
    var list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}

function saveConversations(list) {
  try { localStorage.setItem(CONV_KEY, JSON.stringify(list)); } catch (e) {}
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n).trim() + '…' : s;
}

function currentTitle() {
  for (var i = 0; i < currentMessages.length; i++) {
    if (currentMessages[i].role === 'user') { return truncate(currentMessages[i].text, 28); }
  }
  return 'New conversation';
}

function hideEmptyState() { if (emptyStateEl) emptyStateEl.style.display = 'none'; }
function showEmptyState() { if (emptyStateEl) emptyStateEl.style.display = ''; }

function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function addMessage(role, text, extraClass) {
  var div = document.createElement('div');
  div.className = 'message ' + role;

  if (role === 'ai') {
    var av = document.createElement('div');
    av.className = 'avatar';
    av.textContent = '✦';
    div.appendChild(av);
  }

  var bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (extraClass) { bubble.className += ' ' + extraClass; }
  bubble.textContent = text;
  div.appendChild(bubble);

  messagesContainer.appendChild(div);
  scrollToBottom();
  return bubble;
}

function clearMessages() {
  var items = messagesContainer.querySelectorAll('.message');
  items.forEach(function (el) { el.remove(); });
}

function saveCurrentIfAny() {
  if (currentMessages.length === 0) { return; }
  var list = loadConversations();
  list.unshift({
    id: genId(),
    title: currentTitle(),
    time: Date.now(),
    messages: currentMessages.slice()
  });
  saveConversations(list);
  currentMessages = [];
}

function renderSidebar() {
  var todayUl = document.getElementById('today-chats');
  var pastUl = document.getElementById('past-chats');
  if (!todayUl || !pastUl) { return; }

  // Today — current conversation
  todayUl.innerHTML = '';
  var li = document.createElement('li');
  li.className = 'chat-item active';
  var em1 = document.createElement('span');
  em1.className = 'chat-emoji';
  em1.textContent = '💬';
  var nm1 = document.createElement('span');
  nm1.className = 'chat-name';
  nm1.textContent = currentTitle();
  li.appendChild(em1);
  li.appendChild(nm1);
  todayUl.appendChild(li);

  // Previous 7 days — saved conversations
  pastUl.innerHTML = '';
  var list = loadConversations();
  if (list.length === 0) {
    var emptyLi = document.createElement('li');
    emptyLi.className = 'chat-item empty-note';
    emptyLi.textContent = 'No past conversations yet';
    pastUl.appendChild(emptyLi);
    return;
  }

  list.forEach(function (conv) {
    var item = document.createElement('li');
    item.className = 'chat-item';
    item.setAttribute('data-id', conv.id);
    var em2 = document.createElement('span');
    em2.className = 'chat-emoji';
    em2.textContent = '💬';
    var nm2 = document.createElement('span');
    nm2.className = 'chat-name';
    nm2.textContent = conv.title;
    item.appendChild(em2);
    item.appendChild(nm2);
    item.addEventListener('click', function () { openConversation(conv.id); });
    pastUl.appendChild(item);
  });
}

function newChat() {
  saveCurrentIfAny();
  clearMessages();
  showEmptyState();
  if (promptInput) {
    promptInput.value = '';
    promptInput.style.height = 'auto';
  }
  renderSidebar();
}

function openConversation(id) {
  var list = loadConversations();
  var conv = null;
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) { conv = list[i]; break; }
  }
  if (!conv) { return; }

  saveCurrentIfAny();
  currentMessages = conv.messages.slice();
  clearMessages();
  hideEmptyState();
  for (var j = 0; j < currentMessages.length; j++) {
    addMessage(currentMessages[j].role, currentMessages[j].text);
  }
  renderSidebar();
  scrollToBottom();
}

function askOpenRouter(question) {
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, 60000);

  return fetch(OPENROUTER_URL, {
    method: 'POST',
    signal: controller.signal,
    headers: {
      'Authorization': 'Bearer ' + OPENROUTER_KEY,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://genesis.ai',
      'X-Title': 'Genesis AI'
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      messages: [
        { role: 'system', content: 'You are Genesis AI, a friendly and helpful assistant.' },
        { role: 'user', content: question }
      ]
    })
  }).then(function (resp) {
    clearTimeout(timer);
    if (!resp.ok) { throw new Error('HTTP ' + resp.status); }
    return resp.json();
  }).then(function (data) {
    var content = data.choices && data.choices[0] &&
      data.choices[0].message && data.choices[0].message.content;
    if (!content) { throw new Error('Empty response'); }
    return content;
  }).catch(function (err) {
    clearTimeout(timer);
    throw err;
  });
}

function sendMessage() {
  var text = promptInput.value.trim();
  if (!text) { return; }

  promptInput.value = '';
  promptInput.style.height = 'auto';

  hideEmptyState();
  addMessage('user', text);
  currentMessages.push({ role: 'user', text: text });
  renderSidebar();

  var thinkingBubble = addMessage('ai', 'Thinking…', 'thinking');

  askOpenRouter(text).then(function (reply) {
    thinkingBubble.classList.remove('thinking');
    thinkingBubble.textContent = reply;
    thinkingBubble.style.whiteSpace = 'pre-wrap';
    thinkingBubble.style.wordBreak = 'break-word';
    currentMessages.push({ role: 'ai', text: reply });
    renderSidebar();
    scrollToBottom();
  }).catch(function () {
    thinkingBubble.classList.remove('thinking');
    thinkingBubble.textContent = 'Something went wrong, try again later.';
    currentMessages.push({ role: 'ai', text: 'Something went wrong, try again later.' });
    renderSidebar();
    scrollToBottom();
  });
}

if (isChatPage) {
  if (sendButton) { sendButton.addEventListener('click', sendMessage); }
  if (newChatBtn) { newChatBtn.addEventListener('click', newChat); }

  if (promptInput) {
    promptInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  renderSidebar();

  // A question passed from the home page gets asked immediately
  var pending = null;
  try {
    pending = sessionStorage.getItem('genesis-question');
    sessionStorage.removeItem('genesis-question');
  } catch (e) {}
  if (pending && promptInput) {
    promptInput.value = pending;
    sendMessage();
  }
} else if (sendButton && promptInput) {
  // Home page — sending redirects to the chat page with the question
  function goToChat() {
    var text = promptInput.value.trim();
    if (text) {
      try { sessionStorage.setItem('genesis-question', text); } catch (e) {}
    }
    window.location.href = 'chat.html';
  }
  sendButton.addEventListener('click', goToChat);
  promptInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      goToChat();
    }
  });
}
