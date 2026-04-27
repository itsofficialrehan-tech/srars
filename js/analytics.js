// ─── SRAS Analytics JS ───

document.addEventListener('DOMContentLoaded', () => {
  initAnalyticsStats();
  renderTasksChart();
  renderCategoryChart();
  renderVolunteerChart();
  renderResponseChart();
});

function initAnalyticsStats() {
  const stats = [
    { id: 'an-tasks', value: 284 },
    { id: 'an-volunteers', value: 1240 },
    { id: 'an-ngos', value: 87 },
    { id: 'an-cities', value: 24 },
  ];
  stats.forEach(s => {
    const el = document.getElementById(s.id);
    if (el) window.SRAS?.animateCounter(el, s.value, 2000);
  });
}

function renderTasksChart() {
  const canvas = document.getElementById('tasksChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const data = [42, 58, 71, 65, 88, 94, 76, 103, 118, 132, 145, 162];
  const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  drawBarChart(ctx, canvas.width, canvas.height, data, labels, '#00d278');
}

function renderVolunteerChart() {
  const canvas = document.getElementById('volunteerChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const data = [120, 185, 210, 198, 260, 280, 245, 320, 350, 380, 410, 450];
  const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  drawLineChart(ctx, canvas.width, canvas.height, data, labels, '#00b4ff');
}

function renderCategoryChart() {
  const canvas = document.getElementById('categoryChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const data = [35, 28, 22, 15];
  const labels = ['Medical', 'Education', 'Relief', 'Environment'];
  const colors = ['#00d278', '#00b4ff', '#ffc947', '#ff4d6d'];
  drawDonutChart(ctx, canvas.width, canvas.height, data, labels, colors);
}

function renderResponseChart() {
  const canvas = document.getElementById('responseChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const data = [6.2, 5.1, 4.8, 5.4, 4.2, 3.9, 4.1, 3.6, 4.0, 3.8, 3.5, 3.2];
  const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  drawLineChart(ctx, canvas.width, canvas.height, data, labels, '#ffc947');
}

function drawBarChart(ctx, W, H, data, labels, color) {
  const padding = { top: 20, right: 20, bottom: 36, left: 40 };
  const chartW = W - padding.left - padding.right;
  const chartH = H - padding.top - padding.bottom;
  const maxVal = Math.max(...data) * 1.1;
  const barW = (chartW / data.length) * 0.6;
  const gap = chartW / data.length;

  ctx.clearRect(0, 0, W, H);

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + chartH * (i / 4);
    ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(W - padding.right, y); ctx.stroke();
  }

  // Bars
  data.forEach((v, i) => {
    const barH = (v / maxVal) * chartH;
    const x = padding.left + gap * i + (gap - barW) / 2;
    const y = padding.top + chartH - barH;
    const grad = ctx.createLinearGradient(0, y, 0, y + barH);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color + '44');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0]);
    ctx.fill();
  });

  // Labels
  ctx.fillStyle = 'rgba(122,143,166,0.8)';
  ctx.font = '11px DM Sans';
  ctx.textAlign = 'center';
  labels.forEach((l, i) => {
    ctx.fillText(l, padding.left + gap * i + gap / 2, H - 8);
  });
}

function drawLineChart(ctx, W, H, data, labels, color) {
  const padding = 40;
  const maxVal = Math.max(...data);
  const minVal = Math.min(...data) * 0.9;
  ctx.clearRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding + (H - padding * 2) * (i / 4);
    ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(W - padding, y); ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, padding, 0, H - padding);
  grad.addColorStop(0, color + '40');
  grad.addColorStop(1, color + '00');

  const pts = data.map((v, i) => ({
    x: padding + (i / (data.length - 1)) * (W - padding * 2),
    y: padding + (1 - (v - minVal) / (maxVal - minVal)) * (H - padding * 2)
  }));

  ctx.beginPath();
  ctx.moveTo(pts[0].x, H - padding);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, H - padding);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  pts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(122,143,166,0.8)';
  ctx.font = '11px DM Sans';
  ctx.textAlign = 'center';
  labels.forEach((l, i) => {
    ctx.fillText(l, padding + (i / (labels.length - 1)) * (W - padding * 2), H - 8);
  });
}

function drawDonutChart(ctx, W, H, data, labels, colors) {
  const cx = W / 2, cy = H / 2 - 20;
  const r = Math.min(W, H) * 0.32;
  const total = data.reduce((a, b) => a + b, 0);
  let angle = -Math.PI / 2;

  ctx.clearRect(0, 0, W, H);

  data.forEach((v, i) => {
    const slice = (v / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = colors[i];
    ctx.fill();
    ctx.strokeStyle = '#080c10';
    ctx.lineWidth = 3;
    ctx.stroke();
    angle += slice;
  });

  // Hole
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1219';
  ctx.fill();

  // Center text
  ctx.fillStyle = '#eef2f7';
  ctx.font = `bold 22px Syne`;
  ctx.textAlign = 'center';
  ctx.fillText(total, cx, cy + 6);
  ctx.font = '11px DM Sans';
  ctx.fillStyle = 'rgba(122,143,166,0.8)';
  ctx.fillText('Total Tasks', cx, cy + 22);

  // Legend
  const legendY = cy + r + 24;
  labels.forEach((l, i) => {
    const x = (W / labels.length) * i + 16;
    ctx.fillStyle = colors[i];
    ctx.fillRect(x, legendY, 12, 12);
    ctx.fillStyle = 'rgba(122,143,166,0.9)';
    ctx.font = '11px DM Sans';
    ctx.textAlign = 'left';
    ctx.fillText(l, x + 16, legendY + 10);
  });
}