// ─── FINAL SRAS DASHBOARD ───

document.addEventListener('DOMContentLoaded', () => {
  loadUserInfo();
  loadDashboardStats();
  loadRecentTasks();
});

// 🔹 USER
function loadUserInfo() {
  let user = null;
  try { user = JSON.parse(localStorage.getItem('sras_user')); } catch {}

  const name = user?.name || 'User';
  const role = user?.role === 'ngo' ? 'ngo' : 'volunteer';

  document.querySelectorAll('.user-name').forEach(el => el.textContent = name);
  document.querySelectorAll('.user-role').forEach(el => {
    el.innerHTML = role === 'ngo'
      ? '<i class="fa-solid fa-building"></i> NGO'
      : '<i class="fa-solid fa-hands-helping"></i> Volunteer';
  });
}

// 🔹 STATS
function loadDashboardStats() {
  const stats = [
    { id: 'stat-total', value: 50 },
    { id: 'stat-active', value: 10 },
    { id: 'stat-completed', value: 40 },
    { id: 'stat-rate', value: 95 },
  ];

  stats.forEach(s => {
    const el = document.getElementById(s.id);
    if (el) el.textContent = s.value;
  });
}

// 🔥 MAIN FIX
async function loadRecentTasks() {
  const tbody = document.getElementById('recentTasksBody');
  if (!tbody) return;

  try {
    const client = await window.SRAS_SUPABASE_READY;
    const user = (await client.auth.getUser()).data.user;

    const { data, error } = await client
      .from('task_accepts')
      .select('tasks(*)')
      .eq('user_id', user.id);

    if (error) throw error;

    const tasks = (data || []).map(t => t.tasks);

    if (!tasks.length) {
      tbody.innerHTML = `<tr><td colspan="6">No tasks yet</td></tr>`;
      return;
    }

    tbody.innerHTML = tasks.map(t => `
      <tr>
        <td>${t.title}</td>
        <td>${t.location}</td>
        <td>${t.priority}</td>
        <td>${t.status}</td>
        <td><a href="tasks.html">View</a></td>
      </tr>
    `).join('');

  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="6">Error loading</td></tr>`;
  }
}