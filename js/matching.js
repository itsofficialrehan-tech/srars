(function () {

  window.addEventListener('DOMContentLoaded', () => {
    console.log('[SmartMatch] loaded');
    
    // Only auto-run if we aren't on the dedicated matching page (where user clicks manually)
    if (!document.getElementById('matchResults')) {
      renderSmartMatching();
    }

    // Bind to the Run Match button anywhere on the page
    const runMatchBtn = document.getElementById('runMatchBtn');
    if (runMatchBtn) {
      runMatchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('[SmartMatch] Run Match button clicked');
        renderSmartMatching();
      });
    }

    // Bind to the Reset button on the dedicated matching page
    const resetMatchBtn = document.getElementById('resetMatchBtn');
    if (resetMatchBtn) {
      resetMatchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const container = ensureSmartMatchContainer();
        if (container) container.innerHTML = '';
        const matchStatus = document.getElementById('matchStatus');
        if (matchStatus) matchStatus.innerText = "Ready to match...";
        document.querySelectorAll('.match-line').forEach(l => l.classList.remove('active'));
        document.querySelectorAll('.match-score').forEach(s => s.style.display = 'none');
      });
    }
  });

  function ensureSmartMatchContainer() {
    let container = document.getElementById('smartMatchContainer') || document.getElementById('matchResults');
    if (!container) {
      console.warn('[SmartMatch] container not found in DOM.');
    } else {
      container.style.display = 'block';
    }
    return container;
  }

  function getTaskSkills(task) {
    if (Array.isArray(task?.skills)) return task.skills;
    if (typeof task?.skills === 'string') {
      return task.skills.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }

  function normalizeSkillList(skills) {
    return (skills || []).map((s) => String(s || '').trim().toLowerCase()).filter(Boolean);
  }

  function localSkillMatching(userSkills, tasks) {
    const normalizedUserSkills = normalizeSkillList(userSkills);
    const scored = (tasks || []).map((task) => {
      const taskSkillsRaw = getTaskSkills(task);
      const taskSkills = normalizeSkillList(taskSkillsRaw);
      const overlap = taskSkills.filter((skill) => normalizedUserSkills.includes(skill)).length;
      const priorityBoost = task.priority === 'urgent' ? 3 : task.priority === 'high' ? 2 : task.priority === 'medium' ? 1 : 0;
      return {
        ...task,
        __score: overlap * 10 + priorityBoost
      };
    });

    return scored.sort((a, b) => b.__score - a.__score).slice(0, 5);
  }

  async function askGemini(promptText) {
    try {
      const apiKey = window.SRAS_GEMINI_API_KEY || localStorage.getItem('SRAS_GEMINI_API_KEY');
      if (!apiKey) throw new Error('No API key');

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { temperature: 0.2 }
        })
      });
      
      if (!res.ok) throw new Error('API failed');

      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (err) {
      console.warn('[SmartMatch] Gemini error:', err.message);
      return null;
    }
  }

  function parseGeminiTaskNames(text) {
    return (text || '').split('\n').map((line) => line.replace(/^[\s*\-.\d)]+/, '').trim()).filter(Boolean);
  }

  function mapGeminiOutputToTasks(text, tasks) {
    const names = parseGeminiTaskNames(text).map((n) => n.toLowerCase());
    return (tasks || []).filter((task) => names.some((name) => task.title?.toLowerCase().includes(name))).slice(0, 5);
  }

  function renderMatchCards(container, matches, source) {
    const headerHtml = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h4 style="margin:0; font-size:14px; color:var(--accent);"><i class="fa-solid fa-wand-magic-sparkles"></i> Smart Matching (AI + Skills)</h4>
      </div>`;

    if (!matches.length) {
      container.innerHTML = `
        ${headerHtml}
        <p style="color:var(--text-muted); font-size:13px;">No suitable matches found at this time.</p>
        <button id="refreshSmartMatchBtn" class="btn btn-ghost btn-sm" style="margin-top:8px;"><i class="fa-solid fa-rotate"></i> Refresh</button>
      `;
    } else {
      const cards = matches.map((task) => {
        const badgeColor = task.priority === 'urgent' ? 'red' : task.priority === 'high' ? 'yellow' : 'blue';
        return `
          <div class="match-node task matched" style="margin-top: 10px; cursor: default; display: flex; align-items: center; justify-content: space-between; padding: 12px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px;">
            <div>
              <div style="font-size:13px; font-weight:600; color:var(--text-main);">${task.title || 'Untitled Task'}</div>
              <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">
                <i class="fa-solid fa-location-dot"></i> ${task.location || 'Remote'} &nbsp;|&nbsp; 
                <i class="fa-solid fa-bolt"></i> Score: ${task.__score ? task.__score : 'AI Matched'}
              </div>
            </div>
            <span class="badge badge-${badgeColor}" style="font-size:10px;">${task.priority || 'Normal'}</span>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        ${headerHtml}
        <div style="font-size:12px; color:var(--text-muted); display:flex; justify-content:space-between; align-items:center;">
          <span>Powered by <strong>${source}</strong></span>
          <button id="refreshSmartMatchBtn" class="btn btn-ghost btn-sm" style="padding: 4px 8px; font-size: 11px;"><i class="fa-solid fa-rotate"></i> Refresh</button>
        </div>
        <div style="margin-top:12px;">${cards}</div>
      `;
    }

    const refreshBtn = document.getElementById('refreshSmartMatchBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        refreshBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        renderSmartMatching();
      });
    }
  }

  async function renderSmartMatching() {
    console.log('[SmartMatch] render start');
    const container = ensureSmartMatchContainer();
    if (!container) return;
    
    const matchStatus = document.getElementById('matchStatus');
    if (matchStatus) matchStatus.innerText = "Analyzing tasks locally...";

    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h4 style="margin:0; font-size:14px; color:var(--accent);"><i class="fa-solid fa-wand-magic-sparkles"></i> Smart Matching (AI + Skills)</h4>
      </div>
      <div style="font-size:13px; color:var(--text-muted); padding: 12px 0;"><i class="fa-solid fa-circle-notch fa-spin"></i> Analyzing tasks...</div>
    `;

    try {
      let tasks = [];
      let profile = {};
      try {
        tasks = await (window.SRAS_API?.fetchTasks?.() || Promise.resolve([]));
        profile = await (window.SRAS_API?.fetchMyProfile?.() || Promise.resolve({}));
      } catch (e) {
        console.warn("[SmartMatch] API fetch failed, using fallback data", e);
      }

      if (!tasks || tasks.length === 0) {
        tasks = [
          { title: 'Medical Camp Setup', location: 'Pune', priority: 'urgent', status: 'open', skills: ['Medical', 'First Aid'] },
          { title: 'Food Distribution', location: 'Mumbai', priority: 'high', status: 'open', skills: ['Logistics'] },
          { title: 'Flood Relief', location: 'Kolhapur', priority: 'urgent', status: 'open', skills: ['Rescue'] }
        ];
      }

      const userSkills = profile?.skills?.length ? profile.skills : ['Medical', 'Logistics'];
      const openTasks = tasks.filter((t) => t.status !== 'completed');

      if (!openTasks.length) {
        renderMatchCards(container, [], 'System');
        return;
      }

      let matches;
      let source = 'Local Engine (No AI)';

      // Forced local matching (AI explicitly disabled as requested)
      console.log("[SmartMatch] AI disabled, running local engine");
      matches = localSkillMatching(userSkills, openTasks);

      renderMatchCards(container, matches, source);

      if (matchStatus) matchStatus.innerText = "Match Complete!";
      document.querySelectorAll('.match-line').forEach(l => l.classList.add('active'));
      document.querySelectorAll('.match-score').forEach(s => s.style.display = 'block');

    } catch (err) {
      console.error('[SmartMatch] critical error:', err);
      container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h4 style="margin:0; font-size:14px; color:var(--accent);"><i class="fa-solid fa-wand-magic-sparkles"></i> Smart Matching (AI + Skills)</h4>
        </div>
        <p style="color:var(--danger); font-size:13px;"><i class="fa-solid fa-circle-exclamation"></i> Error loading matches</p>
        <button id="refreshSmartMatchBtn" class="btn btn-ghost btn-sm"><i class="fa-solid fa-rotate"></i> Retry</button>
      `;
      document.getElementById('refreshSmartMatchBtn')?.addEventListener('click', renderSmartMatching);
    }
  }

  window.SRAS_SMART_MATCH = {
    render: renderSmartMatching
  };
})();