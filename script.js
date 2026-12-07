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


// ADVANCED STATISTICS — reads the existing saveup-neutral-v3 data without changing its schema.
let statsRange = '7';
let statsMode = 'day';
const formatMoneyShort = value => {
  const n = Number(value)||0;
  if (n >= 1_000_000_000) return (n/1_000_000_000).toLocaleString('vi-VN',{maximumFractionDigits:1})+' tỷ';
  if (n >= 1_000_000) return (n/1_000_000).toLocaleString('vi-VN',{maximumFractionDigits:1})+' tr';
  if (n >= 1_000) return (n/1_000).toLocaleString('vi-VN',{maximumFractionDigits:1})+'k';
  return money(n);
};
const shiftDate = (date, days) => { const d=parseDate(date); d.setDate(d.getDate()+days); return localDate(d); };
const allDailyTotals = () => {
  const map = new Map();
  goals.forEach(g => (g.entries||[]).forEach(e => {
    const amount=Number(e.amount)||0;
    map.set(e.date,(map.get(e.date)||0)+amount);
  }));
  return map;
};
function currentSavingStreak(dailyMap) {
  const today=localDate();
  let cursor=dailyMap.has(today)?today:shiftDate(today,-1);
  if(!dailyMap.has(cursor)) return 0;
  let streak=0;
  while(dailyMap.has(cursor) && streak<10000){streak++;cursor=shiftDate(cursor,-1);}
  return streak;
}
function startOfWeek(dateStr) {
  const d=parseDate(dateStr); const day=(d.getDay()+6)%7; d.setDate(d.getDate()-day); return localDate(d);
}
function buildChartGroups(dailyMap, start, end, mode) {
  const groups=new Map();
  let cursor=start;
  while(cursor<=end){
    let key,label;
    if(mode==='month'){
      key=cursor.slice(0,7); const [y,m]=key.split('-'); label=`T${Number(m)}/${y.slice(2)}`;
      cursor=`${key}-01`; const d=parseDate(cursor); d.setMonth(d.getMonth()+1); cursor=localDate(d);
    } else if(mode==='week'){
      key=startOfWeek(cursor); label=`Tuần ${formatDate(key).slice(0,5)}`;
      const d=parseDate(key); d.setDate(d.getDate()+7); cursor=localDate(d);
    } else {
      key=cursor; label=parseDate(key).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'}); cursor=shiftDate(cursor,1);
    }
    if(!groups.has(key)) groups.set(key,{key,label,value:0});
  }
  for(const [date,amount] of dailyMap){
    if(date<start||date>end)continue;
    let key=mode==='month'?date.slice(0,7):mode==='week'?startOfWeek(date):date;
    if(groups.has(key)) groups.get(key).value+=amount;
  }
  return [...groups.values()];
}
function renderSavingsChart(dailyMap,start,end){
  const container=$('savingsChart');
  let chartStart=start;
  if(statsRange==='all' && statsMode==='day'){
    const first=[...dailyMap.keys()].sort()[0];
    if(first && dayNumber(first,end)>61) chartStart=shiftDate(end,-60);
  }
  const points=buildChartGroups(dailyMap,chartStart,end,statsMode);
  $('chartCaption').textContent=statsMode==='day'?'Tổng tiền ghi nhận theo ngày':statsMode==='week'?'Tổng tiền ghi nhận theo tuần':'Tổng tiền ghi nhận theo tháng';
  if(!points.some(p=>p.value>0)){container.innerHTML='<div class="chart-empty">Chưa có dữ liệu trong khoảng thời gian này.</div>';return;}
  const W=760,H=260,L=66,R=18,T=18,B=42,plotW=W-L-R,plotH=H-T-B;
  const max=Math.max(1,...points.map(p=>p.value));
  const nice=Math.pow(10,Math.floor(Math.log10(max))); const top=Math.ceil(max/nice)*nice;
  const x=i=>L+(points.length===1?plotW/2:i*plotW/(points.length-1));
  const y=v=>T+plotH-(v/top)*plotH;
  const coords=points.map((p,i)=>({x:x(i),y:y(p.value),...p}));
  const path=coords.map((p,i)=>`${i?'L':'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area=`${path} L ${coords[coords.length-1].x} ${T+plotH} L ${coords[0].x} ${T+plotH} Z`;
  const grid=[0,0.25,0.5,0.75,1].map(f=>{const yy=T+plotH-f*plotH;return `<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" class="chart-grid"/><text x="${L-10}" y="${yy+4}" text-anchor="end" class="chart-y-label">${escapeHTML(formatMoneyShort(top*f))}</text>`}).join('');
  const stride=Math.max(1,Math.ceil(points.length/7));
  const labels=coords.map((p,i)=>(i%stride===0||i===coords.length-1)?`<text x="${p.x}" y="${H-12}" text-anchor="middle" class="chart-x-label">${escapeHTML(p.label)}</text>`:'').join('');
  const dots=coords.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="4" class="chart-dot"><title>${escapeHTML(p.label)}: ${escapeHTML(money(p.value))}</title></circle>`).join('');
  container.innerHTML=`<svg class="savings-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ tiết kiệm"><defs><linearGradient id="statsAreaGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#7c9cff" stop-opacity=".32"/><stop offset="100%" stop-color="#7c9cff" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${area}" class="chart-area"/><path d="${path}" class="chart-line"/>${dots}${labels}</svg>`;
}
function renderGoalComparison(){
  const box=$('goalComparison');
  const ranked=[...goals].map(g=>({name:g.name,saved:total(g),target:Number(g.target)||0,status:g.status})).sort((a,b)=>b.saved-a.saved);
  if(!ranked.length){box.innerHTML='<div class="chart-empty compact">Tạo mục tiêu để xem so sánh.</div>';return;}
  const max=Math.max(1,...ranked.map(g=>g.saved));
  box.innerHTML=ranked.map(g=>`<div class="compare-row"><div class="compare-top"><span title="${escapeHTML(g.name)}">${escapeHTML(g.name)}</span><strong>${money(g.saved)}</strong></div><div class="compare-track"><i style="width:${Math.max(g.saved>0?1:0,g.saved/max*100)}%"></i></div><small>${g.target?`${(g.saved/g.target*100).toFixed(1)}% mục tiêu`: 'Chưa đặt số tiền mục tiêu'} · ${g.status==='success'?'Hoàn thành':g.status==='abandoned'?'Đã dừng':'Đang thực hiện'}</small></div>`).join('');
}
function renderSavingHabits(dailyMap,periodMap){
  const box=$('savingHabits');
  const logged=periodMap.size;
  const values=[...periodMap.values()];
  const weekdays=new Array(7).fill(0);
  for(const [date,amount] of dailyMap){const day=parseDate(date).getDay();weekdays[day]+=amount;}
  const labels=['CN','T2','T3','T4','T5','T6','T7'];
  const bestWeekday=weekdays.indexOf(Math.max(...weekdays));
  const bestDay= [...periodMap.entries()].sort((a,b)=>b[1]-a[1])[0];
  const count=values.length;
  const totalPeriod=values.reduce((s,n)=>s+n,0);
  box.innerHTML=`<div class="habit-item"><span>Ngày có ghi nhận</span><strong>${count} ngày</strong></div><div class="habit-item"><span>Tổng số lượt ghi</span><strong>${goals.reduce((s,g)=>s+(g.entries||[]).filter(e=>e.date>=periodStartForStats()&&e.date<=localDate()).length,0)} lượt</strong></div><div class="habit-item"><span>Ngày trong tuần nổi bật</span><strong>${labels[bestWeekday]}</strong></div><div class="habit-item"><span>Giá trị trung bình / lần ghi</span><strong>${money(count?totalPeriod/count:0)}</strong></div>${bestDay?`<div class="habit-highlight">Ngày nổi bật: <b>${formatDate(bestDay[0])}</b><strong>${money(bestDay[1])}</strong></div>`:''}`;
}
function periodStartForStats(){const today=localDate();if(statsRange==='all')return '0001-01-01';return shiftDate(today,-(Number(statsRange)-1));}
function renderAdvancedStats(){
  const daily=allDailyTotals(); const today=localDate();
  const start=statsRange==='all'?( [...daily.keys()].sort()[0]||today ):shiftDate(today,-(Number(statsRange)-1));
  const period=new Map([...daily.entries()].filter(([d])=>d>=start&&d<=today));
  const periodTotal=[...period.values()].reduce((s,n)=>s+n,0);
  const logged=period.size;
  const best=[...period.entries()].sort((a,b)=>b[1]-a[1])[0];
  $('statTotalAll').textContent=money(goals.reduce((s,g)=>s+total(g),0));
  $('statPeriodTotal').textContent=money(periodTotal);
  $('statPeriodLabel').textContent=statsRange==='all'?'Toàn bộ thời gian':`${statsRange} ngày gần nhất`;
  $('statAverage').textContent=money(logged?periodTotal/logged:0);
  $('statLoggedDays').textContent=`${logged} ngày có ghi nhận`;
  $('statBestAmount').textContent=best?money(best[1]):'—';
  $('statBestDate').textContent=best?formatDate(best[0]):'Chưa có dữ liệu';
  $('statStreak').textContent=`${currentSavingStreak(daily)} ngày`;
  renderSavingsChart(daily,start,today);
  renderGoalComparison();
  renderSavingHabits(daily,period);
}
function toggleStats(show){
  const section=$('advancedStats');
  section.hidden=!show;
  $('statsToggle').setAttribute('aria-expanded',String(show));
  $('statsToggle').classList.toggle('active',show);
  if(show){renderAdvancedStats();section.scrollIntoView({behavior:'smooth',block:'start'});}
}
$('statsToggle').addEventListener('click',()=>toggleStats($('advancedStats').hidden));
$('closeStats').addEventListener('click',()=>toggleStats(false));
document.querySelectorAll('[data-range]').forEach(btn=>btn.addEventListener('click',()=>{
  statsRange=btn.dataset.range;
  document.querySelectorAll('[data-range]').forEach(b=>b.classList.toggle('active',b===btn));
  renderAdvancedStats();
}));
document.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{
  statsMode=btn.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b===btn));
  renderAdvancedStats();
}));
const originalRender=render;
render=function(){originalRender();if(!$('advancedStats').hidden)renderAdvancedStats();};
