const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "saveup-neutral-v3";
let goals = loadGoals();
let currentFilter = "active";
let openedGoalId = null;
let editingGoalId = null;

function localDate(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth()+1).padStart(2,"0"), d = String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}
function parseDate(value) { const [y,m,d] = value.split("-").map(Number); return new Date(y,m-1,d); }
function dayNumber(start, end = localDate()) {
  return Math.max(1, Math.floor((parseDate(end)-parseDate(start))/86400000)+1);
}
function money(value) {
  return new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(Number(value)||0);
}
function formatDate(value) {
  return parseDate(value).toLocaleDateString("vi-VN",{day:"2-digit",month:"2-digit",year:"numeric"});
}
function loadGoals() {
  try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(data) ? data : []; }
  catch { return []; }
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(goals)); }
function total(goal) { return goal.entries.reduce((sum,e)=>sum+(Number(e.amount)||0),0); }
function statusLabel(status) { return status==="success"?"Hoàn thành":status==="abandoned"?"Đã dừng":"Đang thực hiện"; }
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function renderSummary() {
  $("totalSaved").textContent = money(goals.reduce((s,g)=>s+total(g),0));
  $("activeCount").textContent = goals.filter(g=>g.status==="active").length;
  const now = new Date();
  $("todayLabel").textContent = now.toLocaleDateString("vi-VN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  $("dateShort").textContent = now.toLocaleDateString("vi-VN",{day:"2-digit",month:"2-digit"});
}
function renderGoals() {
  const filtered = goals.filter(g=>g.status===currentFilter);
  if (!filtered.length) {
    const msg = currentFilter==="active"?"Chưa có mục tiêu nào":currentFilter==="success"?"Chưa có mục tiêu hoàn thành":"Chưa có mục tiêu đã dừng";
    $("goalList").innerHTML = `<div class="empty-state"><div class="empty-icon">＋</div><h3>${msg}</h3><p>${currentFilter==="active"?"Tạo mục tiêu đầu tiên để bắt đầu theo dõi.":"Các mục tiêu sẽ xuất hiện tại đây khi trạng thái thay đổi."}</p></div>`;
    return;
  }
  $("goalList").innerHTML = filtered.map(g=>{
    const saved=total(g), target=Number(g.target)||0, pct=target?Math.min(100,saved/target*100):0;
    const remaining=Math.max(0,target-saved), days=dayNumber(g.startDate);
    const avg=g.entries.length?saved/g.entries.length:0;
    const expected=Number(g.average)>0?Math.ceil(remaining/Number(g.average)):null;
    const statusClass=g.status==="success"?"success":g.status==="abandoned"?"abandoned":"";
    return `<article class="goal-card">
      <div class="goal-top"><div><h3 class="goal-name">${escapeHTML(g.name)}</h3><div class="goal-sub">Bắt đầu ${formatDate(g.startDate)} · Ngày thứ ${days}</div></div>
      <div class="goal-actions"><span class="status-pill ${statusClass}">${statusLabel(g.status)}</span><button class="small-btn" data-action="open" data-id="${g.id}">Chi tiết</button><button class="small-btn" data-action="edit" data-id="${g.id}">Sửa</button></div></div>
      <div class="progress-row"><span>${money(saved)} / ${money(target)}</span><strong>${pct.toFixed(1)}%</strong></div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="stats"><div class="stat"><span>Còn lại</span><strong>${money(remaining)}</strong></div><div class="stat"><span>Trung bình thực tế/ngày</span><strong>${money(avg)}</strong></div><div class="stat"><span>Dự kiến còn</span><strong>${expected===null?"Chưa có dữ liệu":`${expected} ngày`}</strong></div></div>
    </article>`;
  }).join("");
}
function render() { renderSummary(); renderGoals(); }

$("goalStart").value = localDate();
$("goalForm").addEventListener("submit", e=>{
  e.preventDefault();
  const name=$("goalName").value.trim(), target=Number($("goalTarget").value), average=Number($("goalAverage").value)||0, startDate=$("goalStart").value;
  if(!name||!Number.isFinite(target)||target<=0||!startDate) return;
  goals.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name,target,average,startDate,status:"active",entries:[]});
  save(); e.target.reset(); $("goalStart").value=localDate(); render();
});
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  currentFilter=btn.dataset.filter;
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));
  renderGoals();
}));
$("goalList").addEventListener("click",e=>{
  const btn=e.target.closest("[data-action]"); if(!btn)return;
  const g=goals.find(x=>x.id===btn.dataset.id); if(!g)return;
  if(btn.dataset.action==="open") openDetail(g.id);
  if(btn.dataset.action==="edit") openEditGoal(g.id);
});
function openDetail(id) {
  openedGoalId=id; renderDetail();
  $("detailDialog").showModal();
}
function renderDetail() {
  const g=goals.find(x=>x.id===openedGoalId); if(!g)return;
  const saved=total(g), target=Number(g.target)||0, remaining=Math.max(0,target-saved);
  $("detailTitle").textContent=g.name;
  const today=localDate(), todayEntry=g.entries.find(x=>x.date===today);
  const todayIndex=dayNumber(g.startDate);
  const entries=[...g.entries].sort((a,b)=>b.date.localeCompare(a.date));
  $("detailContent").innerHTML=`
    <div class="detail-summary"><div class="detail-box"><span>Đã tiết kiệm</span><strong>${money(saved)}</strong></div><div class="detail-box"><span>Còn thiếu</span><strong>${money(remaining)}</strong></div><div class="detail-box"><span>Tiến độ</span><strong>${target?(saved/target*100).toFixed(1):0}%</strong></div></div>
    <form id="dailyForm" class="entry-form">
      <label>Số tiền hôm nay<input id="dailyAmount" type="number" min="0" step="1" placeholder="Nhập số tiền" value="${todayEntry?Number(todayEntry.amount):""}" required></label>
      <label>Ngày ghi nhận<input type="text" value="${formatDate(today)} · Ngày thứ ${todayIndex}" disabled></label>
      <label class="wide">Ghi chú<textarea id="dailyNote" rows="2" placeholder="Ghi chú (không bắt buộc)">${todayEntry?escapeHTML(todayEntry.note||""):""}</textarea></label>
      <button class="primary-btn" type="submit">${todayEntry?"Cập nhật hôm nay":"Lưu tiền tiết kiệm hôm nay"}</button>
    </form>
    <div class="dialog-head"><div><p class="eyebrow">LỊCH SỬ</p><h2>Nhật ký tiết kiệm</h2></div></div>
    ${entries.length?entries.map(en=>`<div class="daily-entry"><div><strong>${formatDate(en.date)} · Ngày thứ ${dayNumber(g.startDate,en.date)}</strong><small>${escapeHTML(en.note||"Không có ghi chú")}</small></div><span class="entry-amount">${money(en.amount)}</span><button class="small-btn" data-edit-entry="${en.date}">Sửa</button></div>`).join(""):`<p class="dialog-note">Chưa có dữ liệu. Bạn có thể ghi nhận khoản tiết kiệm đầu tiên ở phía trên.</p>`}
    <div class="goal-actions" style="margin-top:18px">
      ${g.status==="active"?`<button class="small-btn" data-status="success">Đánh dấu hoàn thành</button><button class="small-btn" data-status="abandoned">Dừng mục tiêu</button>`:`<button class="small-btn" data-status="active">Tiếp tục mục tiêu</button>`}
      <button class="small-btn" data-delete="true">Xóa mục tiêu</button>
    </div>`;
  $("dailyForm").addEventListener("submit",e=>{
    e.preventDefault();
    const amount=Number($("dailyAmount").value), note=$("dailyNote").value.trim();
    if(!Number.isFinite(amount)||amount<0)return;
    const existing=g.entries.find(x=>x.date===today);
    if(existing){existing.amount=amount;existing.note=note;}
    else g.entries.push({date:today,amount,note});
    save(); render(); renderDetail();
  });
  $("detailContent").querySelectorAll("[data-edit-entry]").forEach(btn=>btn.addEventListener("click",()=>openEditEntry(g.id,btn.dataset.editEntry)));
  $("detailContent").querySelectorAll("[data-status]").forEach(btn=>btn.addEventListener("click",()=>{
    g.status=btn.dataset.status; save(); currentFilter=g.status; updateTabs(); render(); renderDetail();
  }));
  $("detailContent").querySelector("[data-delete]")?.addEventListener("click",()=>{
    if(confirm("Bạn có chắc muốn xóa mục tiêu này và toàn bộ nhật ký?")){goals=goals.filter(x=>x.id!==g.id);save();$("detailDialog").close();render();}
  });
}
function updateTabs(){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.filter===currentFilter));}
function openEditEntry(goalId,date) {
  const g=goals.find(x=>x.id===goalId), en=g?.entries.find(x=>x.date===date); if(!en)return;
  $("editEntryDate").value=date; $("editEntryAmount").value=en.amount; $("editEntryNote").value=en.note||"";
  $("editEntryDialog").showModal();
}
$("editEntryForm").addEventListener("submit",e=>{
  e.preventDefault();const g=goals.find(x=>x.id===openedGoalId), date=$("editEntryDate").value, en=g?.entries.find(x=>x.date===date);if(!en)return;
  en.amount=Number($("editEntryAmount").value);en.note=$("editEntryNote").value.trim();
  save();$("editEntryDialog").close();render();renderDetail();
});
function openEditGoal(id) {
  const g=goals.find(x=>x.id===id);if(!g)return;editingGoalId=id;
  $("editGoalName").value=g.name;$("editGoalTarget").value=g.target;$("editGoalAverage").value=g.average||"";$("editGoalStart").value=g.startDate;
  $("editGoalDialog").showModal();
}
$("editGoalForm").addEventListener("submit",e=>{
  e.preventDefault();const g=goals.find(x=>x.id===editingGoalId);if(!g)return;
  g.name=$("editGoalName").value.trim();g.target=Number($("editGoalTarget").value);g.average=Number($("editGoalAverage").value)||0;g.startDate=$("editGoalStart").value;
  save();$("editGoalDialog").close();render();
});
document.querySelectorAll("[data-close]").forEach(btn=>btn.addEventListener("click",()=>$(btn.dataset.close).close()));
render();
