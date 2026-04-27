// SRAS Supabase API (profiles + tasks + assignments)
// Keeps UI unchanged: returns objects shaped like your current frontend expects.

async function getClient() {
  if (window.SRAS_SUPABASE?.client) {
    return window.SRAS_SUPABASE.client;
  }

  const ready = window.SRAS_SUPABASE_READY;
  const client = await (ready || Promise.resolve(null));

  if (client) {
    return client;
  }

  if (window.supabase?.createClient && window.SRAS_SUPABASE?.client) {
    return window.SRAS_SUPABASE.client;
  }

  throw new Error('Supabase not configured');
}

async function requireProfile() {
  await window.SRAS?.hydrateUserFromSupabase?.();
  const u = window.SRAS?.getUser?.();
  if (!u?.id) throw new Error('Not logged in');
  return u;
}

async function fetchMyProfile() {
  const u = await requireProfile();
  const client = await getClient();
  const { data, error } = await client
    .from('profiles')
    .select('id,name,role,skills,experience,photo_url,is_online,last_seen_at,created_at')
    .eq('id', u.id)
    .maybeSingle();
  if (error) throw error;
  return data || u;
}

function mapTaskRow(row) {
  const creatorName = row?.profiles?.name || row?.creator_name || 'NGO';
  const createdAt = row?.created_at || new Date().toISOString();
  return {
    id: row.id,
    title: row.title,
    location: row.location,
    priority: row.priority || 'medium',
    status: row.status || 'open',
    org: creatorName,
    volunteers: row.volunteers_needed ?? 3,
    skills: Array.isArray(row.skills) ? row.skills : [],
    date: createdAt.split('T')[0]
  };
}

async function fetchTasks() {
  const client = await getClient();
  // Public for authenticated users (RLS enforces)
  const { data, error } = await client
    .from('tasks')
    .select('id,title,location,priority,status,created_by,created_at,skills,volunteers_needed,profiles:created_by(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapTaskRow);
}

async function createTask(payload) {
  const me = await requireProfile();
  if (me.role !== 'ngo') throw new Error('Only NGOs can create tasks');

  const client = await getClient();
  const insertRow = {
    title: payload.title,
    location: payload.location,
    priority: payload.priority || 'medium',
    status: payload.status || 'open',
    created_by: me.id,
    skills: payload.skills || [],
    volunteers_needed: payload.volunteers ?? 3
  };

  const { data, error } = await client
    .from('tasks')
    .insert(insertRow)
    .select('id,title,location,priority,status,created_by,created_at,skills,volunteers_needed,profiles:created_by(name)')
    .single();
  if (error) throw error;
  return mapTaskRow(data);
}

async function updateTask(taskId, patch) {
  const me = await requireProfile();
  if (me.role !== 'ngo') throw new Error('Only NGOs can edit tasks');

  const client = await getClient();
  const upd = {
    title: patch.title,
    location: patch.location,
    priority: patch.priority,
    status: patch.status,
    skills: patch.skills,
    volunteers_needed: patch.volunteers
  };

  const { data, error } = await client
    .from('tasks')
    .update(upd)
    .eq('id', taskId)
    .select('id,title,location,priority,status,created_by,created_at,skills,volunteers_needed,profiles:created_by(name)')
    .single();
  if (error) throw error;
  return mapTaskRow(data);
}

async function deleteTask(taskId) {
  const me = await requireProfile();
  if (me.role !== 'ngo') throw new Error('Only NGOs can delete tasks');
  const client = await getClient();
  const { error } = await client.from('tasks').delete().eq('id', taskId);
  if (error) throw error;
  return true;
}

async function acceptTask(taskId) {
  try {
    const me = await requireProfile();
    if (me.role !== 'volunteer') throw new Error('Only volunteers can accept tasks');

    const client = await getClient();

    const { data: existing, error: existingError } = await client
      .from('task_assignments')
      .select('id,task_id,user_id,status')
      .eq('task_id', taskId)
      .eq('user_id', me.id)
      .maybeSingle();

    if (existingError) {
      if (existingError.message?.includes('Could not find the table')) {
        // Fallback to localStorage
        const localTasks = JSON.parse(localStorage.getItem('sras_accepted_tasks') || '[]');
        if (!localTasks.includes(taskId)) {
          localTasks.push(taskId);
          localStorage.setItem('sras_accepted_tasks', JSON.stringify(localTasks));
        }
        return { id: 'local_' + taskId, task_id: taskId, user_id: me.id, status: 'accepted' };
      }
      throw existingError;
    }

    if (existing?.id) {
      if (existing.status !== 'accepted') {
        const { data: updated, error: updateError } = await client
          .from('task_assignments')
          .update({ status: 'accepted' })
          .eq('id', existing.id)
          .select('id,task_id,user_id,status')
          .single();
        if (updateError) throw updateError;
        return updated;
      }
      return existing;
    }

    const { data, error } = await client
      .from('task_assignments')
      .insert({
        task_id: taskId,
        user_id: me.id,
        status: 'accepted'
      })
      .select('id,task_id,user_id,status')
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error(error);
    // Extra catch for top level table missing
    if (error.message?.includes('Could not find the table')) {
        const localTasks = JSON.parse(localStorage.getItem('sras_accepted_tasks') || '[]');
        if (!localTasks.includes(taskId)) {
          localTasks.push(taskId);
          localStorage.setItem('sras_accepted_tasks', JSON.stringify(localTasks));
        }
        return { id: 'local_' + taskId, task_id: taskId, user_id: 'local', status: 'accepted' };
    }
    throw error;
  }
}

async function fetchMyAcceptedTaskIds() {
  try {
    const me = await requireProfile();
    const client = await getClient();

    const { data, error } = await client
      .from('task_assignments')
      .select('task_id')
      .eq('user_id', me.id)
      .eq('status', 'accepted');

    if (error) {
      if (error.message?.includes('Could not find the table')) {
        return JSON.parse(localStorage.getItem('sras_accepted_tasks') || '[]');
      }
      throw error;
    }

    return (data || []).map(row => row.task_id);
  } catch (error) {
    console.error(error);
    if (error.message?.includes('Could not find the table')) {
      return JSON.parse(localStorage.getItem('sras_accepted_tasks') || '[]');
    }
    throw error;
  }
}

async function fetchMyTasks() {
  try {
    const me = await requireProfile();
    const client = await getClient();

    const { data, error } = await client
      .from('task_assignments')
      .select(`
        id,
        task_id,
        user_id,
        status,
        created_at,
        tasks:task_id(
          id,
          title,
          location,
          priority,
          status,
          created_by,
          created_at,
          skills,
          volunteers_needed,
          profiles:created_by(name)
        )
      `)
      .eq('user_id', me.id)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false });

    if (error) {
      if (error.message?.includes('Could not find the table')) {
        const localIds = JSON.parse(localStorage.getItem('sras_accepted_tasks') || '[]');
        if (!localIds.length) return [];
        
        const { data: fallbackTasks, error: taskError } = await client
          .from('tasks')
          .select('id,title,location,priority,status,created_by,created_at,skills,volunteers_needed,profiles:created_by(name)')
          .in('id', localIds)
          .order('created_at', { ascending: false });
          
        if (taskError) throw taskError;
        
        return (fallbackTasks || []).map(t => {
          const mappedTask = mapTaskRow(t);
          return {
            ...mappedTask,
            assignmentId: 'local_' + t.id,
            assignmentStatus: 'accepted',
            status: 'accepted'
          };
        });
      }
      throw error;
    }

    return (data || [])
      .map(row => {
        if (!row.tasks) return null;
        const mappedTask = mapTaskRow(row.tasks);
        return {
          ...mappedTask,
          assignmentId: row.id,
          assignmentStatus: row.status,
          status: 'accepted'
        };
      })
      .filter(Boolean);
  } catch (error) {
    console.error(error);
    if (error.message?.includes('Could not find the table')) {
      return [];
    }
    throw error;
  }
}

async function updateMyProfile(patch) {
  const me = await requireProfile();
  const client = await getClient();
  const payload = {
    name: patch.name,
    skills: patch.skills || [],
    experience: patch.experience || '',
    photo_url: patch.photo_url || null,
    role: me.role
  };
  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', me.id)
    .select('id,name,role,skills,experience,photo_url,is_online,last_seen_at,created_at')
    .single();
  if (error) throw error;
  await window.SRAS?.hydrateUserFromSupabase?.();
  return data;
}

async function setOnlineStatus(isOnline) {
  const me = await requireProfile();
  const client = await getClient();
  const { error } = await client
    .from('profiles')
    .update({ is_online: !!isOnline, last_seen_at: new Date().toISOString() })
    .eq('id', me.id);
  if (error) throw error;
}

// -------- Chat APIs --------
async function fetchChats() {
  const me = await requireProfile();
  const client = await getClient();

  const { data: memberRows, error: mErr } = await client
    .from('chat_members')
    .select('chat_id')
    .eq('user_id', me.id);
  if (mErr) throw mErr;

  const ids = [...new Set((memberRows || []).map(r => r.chat_id))];
  if (!ids.length) return [];

  const { data: chats, error } = await client
    .from('chats')
    .select('id,type,name,created_by,created_at')
    .in('id', ids)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const enriched = await Promise.all((chats || []).map(async (c) => {
    const { data: latest } = await client
      .from('messages')
      .select('message,created_at')
      .eq('chat_id', c.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return { ...c, last_message: latest?.message || '', last_message_at: latest?.created_at || c.created_at };
  }));
  return enriched;
}

async function fetchChatMembers(chatId) {
  const client = await getClient();
  const { data, error } = await client
    .from('chat_members')
    .select('user_id,profiles:user_id(id,name,role,is_online,photo_url)')
    .eq('chat_id', chatId);
  if (error) throw error;
  return data || [];
}

async function fetchMessages(chatId, limit = 100) {
  const client = await getClient();
  const { data, error } = await client
    .from('messages')
    .select('id,chat_id,sender_id,message,created_at,profiles:sender_id(name,photo_url)')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

async function sendMessage(chatId, message) {
  const me = await requireProfile();
  const client = await getClient();
  const { data, error } = await client
    .from('messages')
    .insert({ chat_id: chatId, sender_id: me.id, message })
    .select('id,chat_id,sender_id,message,created_at,profiles:sender_id(name,photo_url)')
    .single();
  if (error) throw error;
  return data;
}

async function createGroupChat(name, memberIds = []) {
  const me = await requireProfile();
  if (me.role !== 'ngo') throw new Error('Only NGOs can create group chats');
  const client = await getClient();
  const { data: chat, error: cErr } = await client
    .from('chats')
    .insert({ type: 'group', name, created_by: me.id })
    .select('id,type,name,created_by,created_at')
    .single();
  if (cErr) throw cErr;

  const ids = [...new Set([me.id, ...memberIds])];
  if (ids.length) {
    const rows = ids.map((uid) => ({ chat_id: chat.id, user_id: uid }));
    const { error: mErr } = await client.from('chat_members').insert(rows);
    if (mErr) throw mErr;
  }
  return chat;
}

async function createOrGetPrivateChat(otherUserId) {
  const me = await requireProfile();
  const client = await getClient();
  const { data: myRows } = await client.from('chat_members').select('chat_id').eq('user_id', me.id);
  const ids = (myRows || []).map(r => r.chat_id);
  if (ids.length) {
    const { data: theirRows } = await client
      .from('chat_members')
      .select('chat_id')
      .eq('user_id', otherUserId)
      .in('chat_id', ids);
    const same = (theirRows || [])[0]?.chat_id;
    if (same) {
      const { data: existing } = await client.from('chats').select('id,type,name,created_by,created_at').eq('id', same).maybeSingle();
      if (existing) return existing;
    }
  }
  const { data: chat, error: cErr } = await client
    .from('chats')
    .insert({ type: 'private', name: null, created_by: me.id })
    .select('id,type,name,created_by,created_at')
    .single();
  if (cErr) throw cErr;
  const { error: mErr } = await client
    .from('chat_members')
    .insert([{ chat_id: chat.id, user_id: me.id }, { chat_id: chat.id, user_id: otherUserId }]);
  if (mErr) throw mErr;
  return chat;
}

function subscribeMessages(chatId, onMessage) {
  return getClient().then((client) => client
    .channel(`chat:${chatId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` }, (payload) => {
      onMessage(payload.new);
    })
    .subscribe());
}

window.SRAS_API = {
  fetchMyProfile,
  fetchTasks,
  createTask,
  updateTask,
  deleteTask,
  acceptTask,
  fetchMyAcceptedTaskIds,
  fetchMyTasks,
  updateMyProfile,
  setOnlineStatus,
  fetchChats,
  fetchChatMembers,
  fetchMessages,
  sendMessage,
  createGroupChat,
  createOrGetPrivateChat,
  subscribeMessages
};
window.SRAS_API = {
  async fetchChats() {
    const client = (await window.SRAS_SUPABASE_READY);
    const { data, error } = await client.from('chats').select('*');
    if (error) throw error;
    return data || [];
  },

  async fetchMessages(chatId) {
    const client = (await window.SRAS_SUPABASE_READY);
    const { data, error } = await client
      .from('messages')
      .select('*, profiles(name)')
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  async sendMessage(chatId, text) {
    const client = (await window.SRAS_SUPABASE_READY);
    const user = (await client.auth.getUser()).data.user;

    const { error } = await client.from('messages').insert({
      chat_id: chatId,
      sender_id: user.id,
      message: text
    });

    if (error) throw error;
  },

  async subscribeMessages(chatId, callback) {
    const client = (await window.SRAS_SUPABASE_READY);

    return client
      .channel('chat-' + chatId)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `chat_id=eq.${chatId}`
        },
        callback
      )
      .subscribe();
  },

  async createGroupChat(name, users) {
    const client = (await window.SRAS_SUPABASE_READY);

    const { data, error } = await client
      .from('chats')
      .insert({ name, type: 'group' })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async setOnlineStatus() {
    return true;
  }
};
// ===== TASK API (MAP + TASKS FIX) =====

window.SRAS_API.fetchTasks = async function () {
  const client = await window.SRAS_SUPABASE_READY;

  const { data, error } = await client
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
};

window.SRAS_API.acceptTask = async function (taskId) {
  const client = await window.SRAS_SUPABASE_READY;
  const user = (await client.auth.getUser()).data.user;

  // insert into task_accepts
  const { error: insertError } = await client
    .from("task_accepts")
    .insert({
      task_id: taskId,
      user_id: user.id
    });

  if (insertError) throw insertError;

  // update task status
  const { error: updateError } = await client
    .from("tasks")
    .update({ status: "active" })
    .eq("id", taskId);

  if (updateError) throw updateError;
};