// ─── SRAS Map JS (Leaflet + Supabase) ───

let map;
let taskRows = [];
let markers = [];
let activeFilter = 'all';
let activeDistance = 'all';
let activeType = 'all';
let userCoords = null;
let userMarker = null;
let nearCircle = null;

const FALLBACK_COORDS = {
  pune: [18.5204, 73.8567],
  mumbai: [19.0760, 72.8777],
  nagpur: [21.1458, 79.0882],
  nashik: [19.9975, 73.7898],
  default: [22.9734, 78.6569]
};

document.addEventListener('DOMContentLoaded', async () => {
  initLeafletMap();
  initMapFilters();
  initUserLocation();
  await loadTasksFromSupabase();
});

// ─── MAP INIT ───
function initLeafletMap() {
  const el = document.getElementById('mapContainer');
  if (!el || !window.L) return;

  map = L.map('mapContainer', {
    zoomControl: true,
    attributionControl: false
  }).setView(FALLBACK_COORDS.default, 5);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);

  // Smooth animation
  el.style.opacity = '0';
  el.style.transform = 'scale(0.98)';
  el.style.transition = 'all 0.4s ease';
  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'none';
  });
}

// ─── LOCATION → COORDS ───
function inferCoords(location) {
  const loc = (location || '').toLowerCase();
  for (const key in FALLBACK_COORDS) {
    if (loc.includes(key)) return FALLBACK_COORDS[key];
  }
  return FALLBACK_COORDS.default;
}

// ─── MARKER UI ───
function markerHtml(priority) {
  return `<div class="map-pin-glow ${priority || 'low'}"></div>`;
}

function getBadge(priority) {
  if (priority === 'urgent') return 'badge-red';
  if (priority === 'high') return 'badge-yellow';
  if (priority === 'medium') return 'badge-blue';
  return 'badge-green';
}

// ─── CLEAR MARKERS ───
function clearMarkers() {
  markers.forEach(m => map.removeLayer(m));
  markers = [];
}

// ─── DISTANCE CALC ───
function haversineKm(a, b) {
  const R = 6371;
  const dLat = (b[0] - a[0]) * Math.PI / 180;
  const dLon = (b[1] - a[1]) * Math.PI / 180;
  const lat1 = a[0] * Math.PI / 180;
  const lat2 = b[0] * Math.PI / 180;

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(h));
}

// ─── FILTER ───
function passesFilter(task) {
  const byPriority = activeFilter === 'all' || task.priority === activeFilter;

  let byDistance = true;
  if (activeDistance !== 'all' && userCoords) {
    const dist = haversineKm(userCoords, inferCoords(task.location));
    byDistance = dist <= parseFloat(activeDistance);
  }

  return byPriority && byDistance;
}

// ─── RENDER MARKERS ───
function renderTaskMarkers() {
  if (!map) return;

  clearMarkers();

  const visible = taskRows.filter(passesFilter);

  visible.forEach(t => {
    const [lat, lng] = inferCoords(t.location);

    const icon = L.divIcon({
      className: '',
      html: markerHtml(t.priority),
      iconSize: [20, 20]
    });

    const marker = L.marker([lat, lng], { icon }).addTo(map);

    marker.bindPopup(`
      <div>
        <strong>${t.title}</strong><br/>
        <small>${t.location}</small><br/>
        <span class="badge ${getBadge(t.priority)}">${t.priority}</span>
        <br/><br/>
        <button onclick="acceptMapTask('${t.id}')">Accept</button>
      </div>
    `);

    markers.push(marker);
  });
}

// ─── LOAD TASKS ───
async function loadTasksFromSupabase() {
  try {
    const client = await window.SRAS_SUPABASE_READY;

    const { data, error } = await client
      .from('tasks')
      .select('*');

    if (error) throw error;

    taskRows = data || [];
    renderTaskMarkers();

  } catch (e) {
    console.error(e);
    alert('Map load failed');
  }
}

// ─── ACCEPT TASK ───
window.acceptMapTask = async function (taskId) {
  try {
    const client = await window.SRAS_SUPABASE_READY;
    const user = (await client.auth.getUser()).data.user;

    await client.from('task_accepts').insert({
      task_id: taskId,
      user_id: user.id
    });

    await client.from('tasks')
      .update({ status: 'active' })
      .eq('id', taskId);

    alert('Task Accepted');

  } catch (e) {
    console.error(e);
    alert('Error accepting task');
  }
};

// ─── USER LOCATION ───
function initUserLocation() {
  if (!navigator.geolocation) return;

  navigator.geolocation.getCurrentPosition(pos => {
    userCoords = [pos.coords.latitude, pos.coords.longitude];

    userMarker = L.circleMarker(userCoords, {
      radius: 6,
      color: '#00b4ff'
    }).addTo(map);

    map.flyTo(userCoords, 8);

  });
}

// ─── FILTER EVENTS ───
function initMapFilters() {
  document.querySelectorAll('[data-map-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.mapFilter;
      renderTaskMarkers();
    });
  });
}