// ─── FINAL SRAS TASKS (FULL FIXED) ───

let currentTasks = [];

document.addEventListener('DOMContentLoaded', async () => {
  await loadTasks();
  initCreateTask(); // 🔥 added
});

// 🔹 CLIENT
async function getClient() {
  return await window.SRAS_SUPABASE_READY;
}

// 🔹 LOAD TASKS
async function loadTasks() {
  const client = await getClient();

  const { data, error } = await client
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    return;
  }

  currentTasks = data || [];
  renderTasks();
}

// 🔹 RENDER
function renderTasks() {
  const container = document.getElementById('tasksList');
  if (!container) return;

  if (!currentTasks.length) {
    container.innerHTML = `<p style="text-align:center">No tasks</p>`;
    return;
  }

  container.innerHTML = currentTasks.map(t => `
    <div class="task-card">
      <h3>${t.title}</h3>
      <p>📍 ${t.location}</p>
      <p>⚡ ${t.priority}</p>
      <p>🛠 ${t.skills}</p>

      <div style="display:flex;gap:10px;margin-top:10px">
        <button onclick="acceptTask('${t.id}')" class="btn btn-success">Accept</button>
        <button onclick="rejectTask('${t.id}')" class="btn btn-danger">Decline</button>
        <button onclick="deleteTask('${t.id}')" class="btn btn-danger">Delete</button>
      </div>
    </div>
  `).join('');
}

// 🔹 ACCEPT
async function acceptTask(id) {
  const client = await getClient();
  const user = (await client.auth.getUser()).data.user;

  const { error } = await client.from('task_accepts').insert([
    { user_id: user.id, task_id: id }
  ]);

  if (error) {
    console.error(error);
    alert("Accept failed");
    return;
  }

  currentTasks = currentTasks.filter(t => t.id !== id);
  renderTasks();
}

// 🔹 REJECT
function rejectTask(id) {
  currentTasks = currentTasks.filter(t => t.id !== id);
  renderTasks();
}

// 🔹 DELETE (NGO)
async function deleteTask(id) {
  const client = await getClient();

  const { error } = await client
    .from('tasks')
    .delete()
    .eq('id', id);

  if (error) {
    console.error(error);
    alert("Delete failed");
    return;
  }

  currentTasks = currentTasks.filter(t => t.id !== id);
  renderTasks();
}

// 🔥 🔥 CREATE TASK FIX (IMPORTANT)
function initCreateTask() {
  const btn = document.querySelector(".btn-primary");
  if (!btn) return;

  btn.addEventListener("click", async () => {
    const title = document.querySelector("input[placeholder='Task Title']")?.value;
    const location = document.querySelector("input[placeholder='Location']")?.value;
    const skills = document.querySelector("input[placeholder*='Skills']")?.value;
    const priority = document.querySelector("select")?.value || "medium";

    if (!title || !location) {
      alert("Fill all fields");
      return;
    }

    const client = await getClient();

    const { error } = await client.from("tasks").insert([{
      title,
      location,
      skills,
      priority,
      status: "open"
    }]);

    if (error) {
      console.error(error);
      alert("Task create failed");
      return;
    }

    alert("Task created 🔥");
    loadTasks(); // refresh
  });
}

window.acceptTask = acceptTask;
window.rejectTask = rejectTask;
window.deleteTask = deleteTask;