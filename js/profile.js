// SRAS Profile (FULL FRONTEND VERSION - NO BACKEND)

(function () {
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const setHTML = (id, val) => { const el = document.getElementById(id); if (el) el.innerHTML = val; };
  const setInput = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

  let profile = JSON.parse(localStorage.getItem("sras_profile") || "null");

  function computeCompletion(p) {
    const checks = [
      !!p?.name,
      !!p?.skills?.length,
      !!(p?.experience || '').trim(),
      !!(p?.photo_url || '').trim()
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  function renderCompletion() {
    const pct = computeCompletion(profile || {});
    const fill = document.getElementById('profileCompletionFill');
    if (fill) fill.style.width = `${pct}%`;
    setText('profileCompletionLabel', `${pct}%`);
  }

  function renderProfile() {
    const user = JSON.parse(localStorage.getItem("sras_user") || "{}");

    const name = profile?.name || user?.name || 'User';
    const email = user?.email || 'demo@email.com';
    const role = (profile?.role || user?.role) === 'ngo' ? 'ngo' : 'volunteer';

    const skills = profile?.skills || [];
    const experience = profile?.experience || '';
    const photo = profile?.photo_url || '';
    const initial = (name[0] || 'U').toUpperCase();

    const roleLabel = role === 'ngo' ? 'NGO' : 'Volunteer';
    const roleIcon = role === 'ngo'
      ? '<i class="fa-solid fa-building"></i>'
      : '<i class="fa-solid fa-hands-helping"></i>';

    setText('topbarAvatar', initial);
    setText('sidebarAvatar', initial);
    setText('sidebarName', name);
    setHTML('sidebarRole', `${roleIcon} ${roleLabel}`);

    const avatar = document.getElementById('profileAvatar');
    if (avatar) {
      if (photo) {
        avatar.innerHTML = `<img src="${photo}" style="width:100%;height:100%;object-fit:cover;border-radius:18px"/>`;
      } else {
        avatar.textContent = initial;
      }
    }

    setText('profileName', name);
    setText('kvName', name);
    setText('kvEmail', email);
    setText('kvRole', roleLabel);
    setText('kvSkills', skills.length ? skills.join(', ') : '—');
    setText('kvExperience', experience || '—');

    setHTML('profileRoleBadge', `${roleIcon} ${roleLabel}`);
    setHTML('profileEmailBadge', `<i class="fa-solid fa-envelope"></i> ${email}`);

    setInput('pfName', name);
    setInput('pfPhoto', photo);
    setInput('pfSkills', skills.join(', '));
    setInput('pfExperience', experience);

    renderCompletion();
  }

  function loadProfile() {
    profile = JSON.parse(localStorage.getItem("sras_profile") || "null");
    renderProfile();
  }

  const editBtn = document.getElementById('editBtn');
  const form = document.getElementById('profileForm');
  const cancelBtn = document.getElementById('cancelEditBtn');

  editBtn?.addEventListener('click', () => {
    const open = form.style.display === 'block';
    form.style.display = open ? 'none' : 'block';
    editBtn.innerHTML = open ? 'Edit Profile' : 'Close';
  });

  cancelBtn?.addEventListener('click', () => {
    form.style.display = 'none';
    renderProfile();
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();

    profile = {
      ...profile,
      name: document.getElementById('pfName')?.value,
      photo_url: document.getElementById('pfPhoto')?.value,
      skills: document.getElementById('pfSkills')?.value.split(',').map(s => s.trim()),
      experience: document.getElementById('pfExperience')?.value
    };

    localStorage.setItem("sras_profile", JSON.stringify(profile));

    alert("Profile saved locally ✅");

    form.style.display = 'none';
    renderProfile();
  });

  loadProfile();

})();