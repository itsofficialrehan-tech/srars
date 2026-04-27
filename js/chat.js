// SRAS Chat page (Realtime + group/private)
(function () {
  let chats = [];
  let activeChatId = null;
  let activeChannel = null;
  let unread = 0;
  let typingTimer = null;
  const typingMap = new Map();

  const $ = (id) => document.getElementById(id);

  function escapeHtml(s) {
    return (s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function setUnread(n) {
    unread = Math.max(0, n);
    const el = $('unreadBadge');
    if (el) el.textContent = `${unread} unread`;
  }

  function renderChatList() {
    const wrap = $('chatList');
    if (!wrap) return;
    if (!chats.length) {
      wrap.innerHTML = '<p style="font-size:13px;color:var(--text-muted)">No chats yet.</p>';
      return;
    }
    wrap.innerHTML = chats.map((c) => `
      <div class="chat-item ${c.id === activeChatId ? 'active' : ''}" data-chat-id="${c.id}">
        <div style="display:flex;justify-content:space-between;gap:10px">
          <strong style="font-size:14px">${escapeHtml(c.name || (c.type === 'group' ? 'Group chat' : 'Private chat'))}</strong>
          <span class="badge badge-gray" style="font-size:10px">${c.type}</span>
        </div>
        <div style="margin-top:6px;font-size:12px;color:var(--text-muted)">${escapeHtml(c.last_message || 'No messages yet')}</div>
      </div>
    `).join('');

    wrap.querySelectorAll('[data-chat-id]').forEach((el) => {
      el.addEventListener('click', () => openChat(el.getAttribute('data-chat-id')));
    });
  }

  function renderMessages(list) {
    const wrap = $('chatMessages');
    if (!wrap) return;
    const me = window.SRAS?.getUser?.();
    wrap.innerHTML = list.map((m) => {
      const mine = m.sender_id === me?.id;
      const ts = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `
        <div class="msg ${mine ? 'me' : 'other'}">
          <div>${escapeHtml(m.message)}</div>
          <div class="msg-meta">${escapeHtml(m.profiles?.name || 'User')} · ${ts}</div>
        </div>
      `;
    }).join('');
    wrap.scrollTop = wrap.scrollHeight;
  }

  function renderTyping() {
    const el = $('typingIndicator');
    if (!el) return;
    const names = [...typingMap.values()].filter(Boolean);
    el.textContent = names.length ? `${names.join(', ')} is typing...` : '';
  }

  async function openChat(chatId) {
    activeChatId = chatId;
    renderChatList();
    const chat = chats.find(c => c.id === chatId);
    $('chatTitle').textContent = chat?.name || (chat?.type === 'group' ? 'Group chat' : 'Private chat');
    $('chatSubtitle').textContent = chat?.type === 'group' ? 'Group conversation' : '1-to-1 conversation';

    try {
      const rows = await window.SRAS_API.fetchMessages(chatId, 200);
      renderMessages(rows);
    } catch (e) {
      window.SRAS?.showToast?.(e?.message || 'Failed to load messages', 'error');
    }

    if (activeChannel?.unsubscribe) activeChannel.unsubscribe();
    activeChannel = await window.SRAS_API.subscribeMessages(chatId, async (row) => {
      const me = window.SRAS?.getUser?.();
      if (row.sender_id !== me?.id && chatId !== activeChatId) setUnread(unread + 1);
      if (chatId === activeChatId) {
        const list = await window.SRAS_API.fetchMessages(chatId, 200);
        renderMessages(list);
      }
      window.SRAS?.showToast?.('New message received', 'info');
    });
  }

  async function sendCurrentMessage() {
    const input = $('chatInput');
    if (!input || !activeChatId) return;
    const txt = (input.value || '').trim();
    if (!txt) return;
    input.value = '';
    try {
      await window.SRAS_API.sendMessage(activeChatId, txt);
    } catch (e) {
      window.SRAS?.showToast?.(e?.message || 'Failed to send message', 'error');
    }
  }

  async function initChatPage() {
    try {
      await window.SRAS?.hydrateUserFromSupabase?.();
      await window.SRAS_API.setOnlineStatus(true);
      chats = await window.SRAS_API.fetchChats();
      renderChatList();
      if (chats[0]) openChat(chats[0].id);
    } catch (e) {
      window.SRAS?.showToast?.(e?.message || 'Chat failed to load', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initChatPage();
    $('sendBtn')?.addEventListener('click', sendCurrentMessage);
    $('chatInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendCurrentMessage();
      } else {
        clearTimeout(typingTimer);
        typingMap.set('me', 'You');
        renderTyping();
        typingTimer = setTimeout(() => {
          typingMap.delete('me');
          renderTyping();
        }, 900);
      }
    });

    $('createGroupBtn')?.addEventListener('click', async () => {
      const name = prompt('Group name');
      if (!name) return;
      try {
        const me = window.SRAS?.getUser?.();
        const c = await window.SRAS_API.createGroupChat(name, me?.id ? [me.id] : []);
        chats.unshift(c);
        renderChatList();
        openChat(c.id);
      } catch (e) {
        window.SRAS?.showToast?.(e?.message || 'Failed to create group', 'error');
      }
    });

    $('callBtn')?.addEventListener('click', () => {
      const room = activeChatId || 'sras-main-room';
      window.open(`https://meet.jit.si/${encodeURIComponent('sras-' + room)}`, '_blank', 'noopener');
    });

    window.addEventListener('beforeunload', () => {
      window.SRAS_API.setOnlineStatus(false).catch(() => {});
    });
  });
})();

