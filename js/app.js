// ─── SRAS Global App JS (role + premium UX) ───

const Motion = {
  profile: localStorage.getItem('sras_motion_profile') || 'high',
  settings: {
    normal: { pageTransitionMs: 260, smoothScrollMs: 650, cardStrength: 8, btnStrength: 5, parallaxBoost: 1, rippleMs: 700 },
    high: { pageTransitionMs: 360, smoothScrollMs: 900, cardStrength: 13, btnStrength: 9, parallaxBoost: 1.45, rippleMs: 900 }
  }
};

function ensureSupabaseBootstrap() {
  if (window.SRAS_SUPABASE_READY) return window.SRAS_SUPABASE_READY;
  // If a page forgot to include js/supabaseClient.js, load it dynamically.
  const bootPromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'js/supabaseClient.js';
    s.async = true;
    s.onload = async () => {
      try {
        const client = await window.SRAS_SUPABASE_READY;
        resolve(client || null);
      } catch {
        resolve(null);
      }
    };
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  window.SRAS_SUPABASE_READY = bootPromise;
  return bootPromise;
}

async function hydrateUserFromSupabase() {
  const ready = ensureSupabaseBootstrap();
  if (!ready) return null;
  const client = await ready;
  if (!client) return null;

  try {
    const { data: sessionData } = await client.auth.getSession();
    const session = sessionData?.session;
    if (!session?.user) {
      localStorage.removeItem('sras_user');
      return null;
    }

    const authUser = session.user;
    const { data: profileRow } = await client
      .from('profiles')
      .select('id,name,email,role,created_at')
      .eq('id', authUser.id)
      .maybeSingle();

    const rawRole = profileRow?.role || authUser.user_metadata?.role || 'volunteer';
    const role = rawRole.toString().toLowerCase();
    const name = (profileRow?.name || authUser.user_metadata?.name || authUser.user_metadata?.full_name || 'User').toString();
    const email = (profileRow?.email || authUser.email || '').toString();

    const profile = { id: authUser.id, name, email, role };
    window.SRAS_STATE = window.SRAS_STATE || {};
    window.SRAS_STATE.profile = profile;

    // Align localStorage with what login expects
    localStorage.setItem('sras_user', JSON.stringify({ id: authUser.id, name: name, role: role }));

    // keep in sync
    client.auth.onAuthStateChange((_evt, nextSession) => {
      const u = nextSession?.user;
      if (!u) {
        localStorage.removeItem('sras_user');
        if (window.SRAS_STATE) window.SRAS_STATE.profile = null;
        return;
      }
      // Re-hydrate from profiles on auth change (async, fire and forget)
      hydrateUserFromSupabase();
    });

    return profile;
  } catch {
    return null;
  }
}

function getCurrentPage() {
  return window.location.pathname.split('/').pop() || 'index.html';
}

function getUser() {
  const stateUser = window.SRAS_STATE?.profile;
  if (stateUser) return stateUser;
  try { return JSON.parse(localStorage.getItem('sras_user') || 'null'); } catch { return null; }
}

function getRole() {
  const u = getUser();
  const roleStr = (u?.role || 'volunteer').toString().toLowerCase();
  console.log("User Role:", roleStr);
  return roleStr === 'ngo' ? 'ngo' : 'volunteer';
}

function getDashboardUrl(role) {
  return role === 'ngo' ? 'ngo-dashboard.html' : 'dashboard.html';
}

function redirectLegacyDashboards() {
  const page = getCurrentPage();
  const role = getRole();
  if (!role) return;
  
  if (page === 'dashboard.html' && role === 'ngo') {
    window.location.replace('ngo-dashboard.html');
  } else if (page === 'volunteer-dashboard.html' && role === 'volunteer') {
    window.location.replace('dashboard.html');
  }
}

function enforceAccessControl() {
  const required = document.querySelector('meta[name="sras-access"]')?.getAttribute('content');
  if (!required) return;

  const role = getRole();
  if (!role) {
    window.location.href = 'login.html';
    return;
  }

  const allowedRoles = required.split(',').map(r => r.trim().toLowerCase());
  if (!allowedRoles.includes('both') && !allowedRoles.includes(role)) {
    // Silently redirect without throwing access denied errors
    window.location.replace(getDashboardUrl(role));
  }
}

function wireDashboardLinks() {
  const role = getRole();
  const dashboardHref = role ? getDashboardUrl(role) : 'login.html';
  document.querySelectorAll('a[href="dashboard.html"]').forEach((a) => {
    a.setAttribute('href', dashboardHref);
  });
}

function renderRoleSidebarNav() {
  const role = getRole();
  const nav = document.querySelector('.sidebar-nav');
  if (!nav || !role) return;

  const dashboardHref = getDashboardUrl(role);

  if (role === 'volunteer') {
    nav.innerHTML = `
      <div class="sidebar-section-label">Main</div>
      <a href="${dashboardHref}"><span class="nav-icon"><i class="fa-solid fa-gauge-high"></i></span> Dashboard</a>
      <a href="tasks.html"><span class="nav-icon"><i class="fa-solid fa-list-check"></i></span> Tasks</a>
      <a href="matching.html"><span class="nav-icon"><i class="fa-solid fa-robot"></i></span> Smart Match</a>
      <a href="map.html"><span class="nav-icon"><i class="fa-solid fa-location-dot"></i></span> Map</a>
      <a href="chat.html"><span class="nav-icon"><i class="fa-solid fa-comments"></i></span> Chat</a>
      <div class="sidebar-section-label">More</div>
      <a href="profile.html"><span class="nav-icon"><i class="fa-solid fa-user"></i></span> View Profile</a>
      <a href="demo.html"><span class="nav-icon"><i class="fa-solid fa-circle-play"></i></span> Demo</a>
      <a href="contact.html"><span class="nav-icon"><i class="fa-solid fa-envelope"></i></span> Contact</a>
      <a href="index.html"><span class="nav-icon"><i class="fa-solid fa-house"></i></span> Home</a>
    `;
  } else {
    nav.innerHTML = `
      <div class="sidebar-section-label">Main</div>
      <a href="${dashboardHref}"><span class="nav-icon"><i class="fa-solid fa-gauge-high"></i></span> Dashboard</a>
      <a href="tasks.html"><span class="nav-icon"><i class="fa-solid fa-list-check"></i></span> Manage Tasks</a>
      <a href="matching.html"><span class="nav-icon"><i class="fa-solid fa-robot"></i></span> Smart Match</a>
      <a href="analytics.html"><span class="nav-icon"><i class="fa-solid fa-chart-pie"></i></span> Analytics</a>
      <a href="chat.html"><span class="nav-icon"><i class="fa-solid fa-comments"></i></span> Chat</a>
      <div class="sidebar-section-label">More</div>
      <a href="profile.html"><span class="nav-icon"><i class="fa-solid fa-user"></i></span> View Profile</a>
      <a href="demo.html"><span class="nav-icon"><i class="fa-solid fa-circle-play"></i></span> Demo</a>
      <a href="contact.html"><span class="nav-icon"><i class="fa-solid fa-envelope"></i></span> Contact</a>
      <a href="index.html"><span class="nav-icon"><i class="fa-solid fa-house"></i></span> Home</a>
    `;
  }
}

function initProfileLinks() {
  const go = () => { window.location.href = 'profile.html'; };
  document.querySelectorAll('[data-action="profile"]').forEach((el) => el.addEventListener('click', go));
  document.querySelectorAll('.sidebar-user, .user-avatar-text').forEach((el) => {
    el.style.cursor = 'pointer';
    el.addEventListener('click', go);
  });
}

// ── Scroll reveal observer
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale, .stagger-children');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => io.observe(el));
}

// ── Animated counter (eased)
function animateCounter(el, target, duration = 2000, prefix = '', suffix = '') {
  let startTime = null;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const frame = (ts) => {
    if (!startTime) startTime = ts;
    const progress = Math.min((ts - startTime) / duration, 1);
    const val = Math.floor(target * easeOutCubic(progress));
    el.textContent = prefix + val.toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function initCounters() {
  const counters = document.querySelectorAll('[data-counter]');
  if (!counters.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const el = e.target;
        const target = parseInt(el.dataset.counter);
        const prefix = el.dataset.prefix || '';
        const suffix = el.dataset.suffix || '';
        animateCounter(el, target, 2000, prefix, suffix);
        io.unobserve(el);
      }
    });
  }, { threshold: 0.5 });
  counters.forEach(el => io.observe(el));
}

function initNavbar() {
  const nav = document.querySelector('.navbar');
  if (!nav) return;
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 30);
  }, { passive: true });
}

function setActiveNav() {
  const current = getCurrentPage();
  document.querySelectorAll('.nav-links a, .sidebar-nav a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === current) a.classList.add('active');
  });
}

function initMobileMenu() {
  const btn = document.querySelector('.mobile-menu-btn');
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.sidebar-overlay');
  if (!btn || !sidebar) return;
  btn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay?.classList.toggle('show');
  });
  overlay?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
  });
}

function showToast(msg, type = 'success') {
  const colors = { success: 'var(--accent)', error: 'var(--red)', info: 'var(--accent2)', warning: 'var(--yellow)' };
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed; bottom:24px; right:24px; z-index:9999;
    background:var(--bg-card); border:1px solid ${colors[type]};
    padding:14px 20px; border-radius:12px;
    font-size:14px; color:var(--text-primary);
    box-shadow:0 10px 40px rgba(0,0,0,0.55);
    display:flex; align-items:center; gap:10px;
    animation: fadeUp 0.3s ease forwards;
    max-width:360px;
  `;
  const icons = {
    success: '<i class="fa-solid fa-circle-check"></i>',
    error: '<i class="fa-solid fa-circle-xmark"></i>',
    info: '<i class="fa-solid fa-circle-info"></i>',
    warning: '<i class="fa-solid fa-triangle-exclamation"></i>'
  };
  toast.innerHTML = `<span>${icons[type] || icons.info}</span><span>${msg}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'fadeIn 0.3s ease reverse forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function initPageLoad() {
  document.body.setAttribute('data-premium', 'on');
  document.body.style.opacity = '0';
  document.body.style.transform = 'translateY(10px) scale(0.995)';
  document.body.style.transition = 'all 0.45s ease';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.body.style.opacity = '1';
      document.body.style.transform = 'none';
    });
  });
}

function initPageTransitions() {
  const motionCfg = Motion.settings[Motion.profile] || Motion.settings.normal;
  document.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      document.body.classList.add('page-transition-out');
      setTimeout(() => { window.location.href = href; }, motionCfg.pageTransitionMs);
    });
  });
}

function initSmoothAnchors() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 70;
      smoothScrollTo(top, (Motion.settings[Motion.profile] || Motion.settings.normal).smoothScrollMs);
    });
  });
}

function smoothScrollTo(targetY, duration = 700) {
  const startY = window.scrollY;
  const diff = targetY - startY;
  let start = null;
  const ease = (t) => 1 - Math.pow(1 - t, 4);
  const tick = (ts) => {
    if (!start) start = ts;
    const p = Math.min((ts - start) / duration, 1);
    window.scrollTo(0, startY + diff * ease(p));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function initHoverMagnetism() {
  const motionCfg = Motion.settings[Motion.profile] || Motion.settings.normal;
  document.querySelectorAll('.btn, .card, .icon-btn').forEach((node) => {
    node.addEventListener('mousemove', (e) => {
      const rect = node.getBoundingClientRect();
      const x = (e.clientX - rect.left - rect.width / 2) / rect.width;
      const y = (e.clientY - rect.top - rect.height / 2) / rect.height;
      const strength = node.classList.contains('card') ? motionCfg.cardStrength : motionCfg.btnStrength;
      node.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`;
    });
    node.addEventListener('mouseleave', () => { node.style.transform = ''; });
  });
}

function initParallax() {
  const motionCfg = Motion.settings[Motion.profile] || Motion.settings.normal;
  let mx = 0, my = 0;
  document.addEventListener('mousemove', (e) => {
    mx = (e.clientX / window.innerWidth) - 0.5;
    my = (e.clientY / window.innerHeight) - 0.5;
  }, { passive: true });
  const loop = () => {
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      const factor = parseFloat(el.dataset.parallax || '12') * motionCfg.parallaxBoost;
      el.style.transform = `translate3d(${mx * factor}px, ${my * factor}px, 0)`;
    });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function initRippleEffects() {
  const motionCfg = Motion.settings[Motion.profile] || Motion.settings.normal;
  document.querySelectorAll('.btn, .icon-btn').forEach((btn) => {
    btn.classList.add('ripple-host');
    btn.addEventListener('click', (e) => {
      const dot = document.createElement('span');
      dot.className = 'ripple-dot';
      const r = btn.getBoundingClientRect();
      dot.style.left = `${e.clientX - r.left}px`;
      dot.style.top = `${e.clientY - r.top}px`;
      btn.appendChild(dot);
      setTimeout(() => dot.remove(), motionCfg.rippleMs);
    });
  });
}

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

async function apiCall(endpoint, method = 'GET', body = null) {
  const BASE_URL = 'http://localhost:3000/api';
  try {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${BASE_URL}${endpoint}`, opts);
    return await res.json();
  } catch {
    return getMockData(endpoint);
  }
}

function getMockData(endpoint) {
  if (endpoint.includes('/tasks')) return MOCK_DATA.tasks;
  if (endpoint.includes('/users')) return MOCK_DATA.users;
  if (endpoint.includes('/analytics')) return MOCK_DATA.analytics;
  return {};
}

const MOCK_DATA = {
  tasks: [
    { id: 1, title: 'Food Distribution Drive', org: 'Helping Hands NGO', location: 'Pune, MH', priority: 'high', status: 'active', skills: ['Logistics', 'Communication'], volunteers: 3, date: '2025-01-28' },
    { id: 2, title: 'Medical Camp Setup', org: 'Health First', location: 'Mumbai, MH', priority: 'urgent', status: 'open', skills: ['Medical', 'First Aid'], volunteers: 5, date: '2025-01-30' },
    { id: 3, title: 'Tree Plantation Event', org: 'Green Earth', location: 'Nashik, MH', priority: 'medium', status: 'active', skills: ['Physical Work', 'Teamwork'], volunteers: 8, date: '2025-02-02' },
    { id: 4, title: 'Education Workshop', org: 'EduCare', location: 'Aurangabad, MH', priority: 'low', status: 'completed', skills: ['Teaching', 'Communication'], volunteers: 2, date: '2025-01-20' },
    { id: 5, title: 'Flood Relief Support', org: 'Relief India', location: 'Kolhapur, MH', priority: 'urgent', status: 'open', skills: ['Rescue', 'First Aid', 'Logistics'], volunteers: 12, date: '2025-01-29' }
  ],
  volunteers: [
    { id: 1, name: 'Priya Sharma', skills: ['Medical', 'First Aid'], location: 'Pune', availability: true, rating: 4.8, tasks: 12 },
    { id: 2, name: 'Rahul Mehta', skills: ['Logistics', 'Communication'], location: 'Mumbai', availability: true, rating: 4.6, tasks: 8 },
    { id: 3, name: 'Ananya Patel', skills: ['Teaching', 'Communication'], location: 'Pune', availability: false, rating: 4.9, tasks: 15 },
    { id: 4, name: 'Kiran Joshi', skills: ['Physical Work', 'Rescue'], location: 'Nashik', availability: true, rating: 4.5, tasks: 6 },
    { id: 5, name: 'Meera Singh', skills: ['Medical', 'Logistics'], location: 'Aurangabad', availability: true, rating: 4.7, tasks: 10 }
  ],
  analytics: {
    tasksCompleted: 284,
    activeVolunteers: 1240,
    ngosOnboard: 87,
    responseTime: '4.2h',
    monthly: [42, 58, 71, 65, 88, 94, 76, 103, 118, 132, 145, 162],
    byCategory: { Medical: 35, Education: 28, Relief: 22, Environment: 15 }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  (async () => {
    initPageLoad();
    await hydrateUserFromSupabase();
    redirectLegacyDashboards();
    enforceAccessControl();
    initPageTransitions();
    initSmoothAnchors();
    initNavbar();
    initScrollReveal();
    initCounters();
    renderRoleSidebarNav();
    wireDashboardLinks();
    setActiveNav();
    initMobileMenu();
    initLogoutButtons();
    initProfileLinks();
    initHoverMagnetism();
    initParallax();
    initRippleEffects();
  })();
});

function initLogoutButtons() {
  document.querySelectorAll('[data-action="logout"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      (async () => {
        try {
          const client = await ensureSupabaseBootstrap();
          await client?.auth?.signOut?.();
        } catch {}
        localStorage.removeItem('sras_user');
        if (window.SRAS_STATE) window.SRAS_STATE.profile = null;
        showToast('Logged out successfully', 'info');
        setTimeout(() => { window.location.href = 'login.html'; }, 300);
      })();
    });
  });
}

window.SRAS = {
  MOCK_DATA,
  apiCall,
  showToast,
  formatDate,
  animateCounter,
  smoothScrollTo,
  getRole,
  getDashboardUrl,
  getUser,
  hydrateUserFromSupabase
};