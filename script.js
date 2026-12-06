const STORAGE_KEY = 'saveup-tracker-v1';
const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n || 0)) + ' ₫';
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};
const parseLocalDate = (value) => {
  if (!value) return null;
  const [y,m,d] = value.split('-').map(Number);
  return new Date(y, m-1, d);
};
const formatDate = (value) => {
  const d = parseLocalDate(value);
  return d ? d.toLocaleDateString('vi-VN') : '—';
};
let data = { goalName:'', target:0, startDate:todayISO(), entries:[] };
let toastTimer;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === 'object') data = {...data, ...saved};
  } catch (e) { console.warn('Không thể đọc dữ liệu đã lưu.', e); }
  data.entries = Array.isArray(data.entries) ? data.entries : [];
  data.entries.sort((a,b) => a.day - b.day);
}
function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
function showToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
function totalSaved() {
  return data.entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
}
function daysElapsed() {
  const start = parseLocalDate(data.startDate);
  if (!start) return 0;
  const today = parseLocalDate(todayISO());
  return Math.max(1, Math.floor((today - start) / 86400000) + 1);
}
function expectedDate(total, target) {
  if (!target || total >= target || !data.entries.length) return null;
  const avg = total / data.entries.length;
  if (avg <= 0) return null;
  const remainingDays = Math.ceil((target - total) / avg);
  const lastDate = parseLocalDate(data.startDate);
  if (!lastDate) return null;
  lastDate.setDate(lastDate.getDate() + data.entries.length - 1 + remainingDays);
  return lastDate;
}
function render() {
  const target = Math.max(0, Number(data.target) || 0);
  const total = totalSaved();
  const remaining = Math.max(0, target - total);
  const percent = target > 0 ? Math.min(100, total / target * 100) : 0;
  const currentDay = Math.max(daysElapsed(), data.entries.length);
  const avg = data.entries.length ? total / data.entries.length : 0;

  $('goalName').value = data.goalName || '';
  $('target').value = data.target || '';
  $('startDate').value = data.startDate || todayISO();
  $('totalSaved').textContent = money(total);
  $('targetInline').textContent = money(target);
  $('remaining').textContent = money(remaining);
  $('percent').textContent = `${percent.toFixed(1).replace('.0','')}%`;
  $('dayNumber').textContent = `Ngày ${currentDay}`;
  $('dayFoot').textContent = data.entries.length ? `${data.entries.length} ngày đã ghi tiền` : 'Chưa có ngày tiết kiệm';
  $('progressLabel').textContent = `${money(total)} / ${money(target)}`;
  $('progressBar').style.width = `${percent}%`;
  $('finishEstimate').textContent = target ? (total >= target ? 'Đã đạt mục tiêu!' : 'Đang tiến tới mục tiêu') : 'Chưa có mục tiêu';

  const estimate = expectedDate(total, target);
  if (total >= target && target > 0) {
    $('estimateTitle').textContent = 'Bạn đã hoàn thành mục tiêu!';
    $('estimateText').textContent = 'Quá đỉnh! Mục tiêu tiết kiệm đã đạt được.';
  } else if (estimate) {
    $('estimateTitle').textContent = 'Ngày hoàn thành dự kiến';
    $('estimateText').textContent = `${estimate.toLocaleDateString('vi-VN')} · Trung bình ${money(avg)}/ngày`;
  } else {
    $('estimateTitle').textContent = 'Ngày hoàn thành dự kiến';
    $('estimateText').textContent = target ? 'Ghi lại khoản tiết kiệm đầu tiên để hệ thống ước tính nhé.' : 'Nhập mục tiêu và ghi tiền tiết kiệm để xem dự kiến.';
  }

  const next = data.entries.length + 1;
  $('nextDay').textContent = `NGÀY ${next}`;
  const entryDate = parseLocalDate(data.startDate);
  if (entryDate) {
    entryDate.setDate(entryDate.getDate() + data.entries.length);
    $('entryDateLabel').textContent = formatDate(`${entryDate.getFullYear()}-${String(entryDate.getMonth()+1).padStart(2,'0')}-${String(entryDate.getDate()).padStart(2,'0')}`);
  } else $('entryDateLabel').textContent = 'Ngày bắt đầu';
  $('dayCount').textContent = `${data.entries.length} ngày`;
  renderHistory();
}
function renderHistory() {
  const history = $('history');
  if (!data.entries.length) {
    history.innerHTML = '<div class="empty-state"><span>✦</span><b>Chưa có ngày nào được ghi lại</b><p>Ngày tiết kiệm đầu tiên của bạn sẽ xuất hiện ở đây.</p></div>';
    return;
  }
  history.innerHTML = [...data.entries].reverse().map(entry => `
    <article class="history-item">
      <div class="day-badge">NGÀY<br>${entry.day}</div>
      <div class="history-info"><b>${formatDate(entry.date)}</b><small>${escapeHTML(entry.note || 'Không có ghi chú')}</small></div>
      <div class="history-amount">+${money(entry.amount)}</div>
    </article>`).join('');
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function bindSettings() {
  $('goalName').addEventListener('input', e => { data.goalName = e.target.value; persist(); });
  $('target').addEventListener('input', e => { data.target = Math.max(0, Number(e.target.value) || 0); persist(); render(); });
  $('startDate').addEventListener('change', e => {
    if (!e.target.value) return;
    data.startDate = e.target.value;
    data.entries = data.entries.map((entry, i) => {
      const d = parseLocalDate(data.startDate);
      d.setDate(d.getDate() + i);
      return {...entry, day:i+1, date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
    });
    persist(); render(); showToast('Đã cập nhật ngày bắt đầu');
  });
}
function saveDay() {
  const raw = $('dailyAmount').value;
  if (raw.trim() === '' || !Number.isFinite(Number(raw)) || Number(raw) < 0) {
    showToast('Nhập số tiền hợp lệ nhé');
    $('dailyAmount').focus();
    return;
  }
  if (!data.startDate) data.startDate = todayISO();
  const day = data.entries.length + 1;
  const d = parseLocalDate(data.startDate);
  d.setDate(d.getDate() + day - 1);
  const date = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  data.entries.push({day, date, amount:Number(raw), note:$('dailyNote').value.trim()});
  persist();
  $('dailyAmount').value = '';
  $('dailyNote').value = '';
  render();
  showToast(`Đã lưu Ngày ${day}!`);
}
load();
bindSettings();
$('saveDay').addEventListener('click', saveDay);
$('dailyAmount').addEventListener('keydown', e => { if (e.key === 'Enter') saveDay(); });
render();
