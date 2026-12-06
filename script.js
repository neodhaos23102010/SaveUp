const STORAGE_KEY = 'saveup-tracker-v2';
const OLD_KEY = 'saveup-tracker-v1';
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat('vi-VN').format(Math.round(Number(n)||0)) + ' ₫';
const todayISO = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const parseDate = s => { if(!s) return null; const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
const isoDate = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays = (s,n) => { const d=parseDate(s); d.setDate(d.getDate()+n); return isoDate(d); };
const dayDiff = (a,b) => Math.round((parseDate(b)-parseDate(a))/86400000);
const formatDate = s => parseDate(s)?.toLocaleDateString('vi-VN') || '—';
const uid = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
let state = {goals:[]}, activeFilter='active', selectedId=null, editingEntryKey=null, toastTimer;

function migrateOldData(){
  try {
    const old=JSON.parse(localStorage.getItem(OLD_KEY));
    if(old && !localStorage.getItem(STORAGE_KEY)){
      const start=old.startDate || todayISO();
      const entries=(Array.isArray(old.entries)?old.entries:[]).map(e=>({
        date:e.date || addDays(start,Math.max(0,(Number(e.day)||1)-1)),
        amount:Number(e.amount)||0, note:String(e.note||'')
      }));
      state.goals.push({id:uid(),name:old.goalName||'Mục tiêu trước đây',target:Number(old.target)||0,average:0,startDate:start,status:'active',entries,createdAt:Date.now()});
      persist();
      showToast('Đã chuyển dữ liệu tiết kiệm cũ sang bản mới!');
    }
  } catch(e){ console.warn('Không thể chuyển dữ liệu cũ',e); }
}
function load(){
  try { const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)); if(saved && Array.isArray(saved.goals)) state=saved; }
  catch(e){ console.warn('Không thể đọc dữ liệu',e); }
  migrateOldData();
  state.goals=Array.isArray(state.goals)?state.goals:[];
  state.goals.forEach(g=>{g.entries=Array.isArray(g.entries)?g.entries:[];g.status=['active','success','abandoned'].includes(g.status)?g.status:'active';g.entries.sort((a,b)=>a.date.localeCompare(b.date));});
}
function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function showToast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
function selected(){return state.goals.find(g=>g.id===selectedId)||null;}
function total(g){return g.entries.reduce((s,e)=>s+(Number(e.amount)||0),0);}
function todayEntry(g){return g.entries.find(e=>e.date===todayISO());}
function currentDay(g){return Math.max(1,dayDiff(g.startDate,todayISO())+1);}
function average(g){const n=g.entries.length;return n?total(g)/n:(Number(g.average)||0);}
function expected(g){
  const t=Number(g.target)||0, saved=total(g), avg=average(g);
  if(!t || saved>=t || avg<=0)return null;
  const remainingDays=Math.ceil((t-saved)/avg);
  return addDays(todayISO(),remainingDays);
}
function escapeHTML(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function statusLabel(s){return s==='success'?'Đã thành công':s==='abandoned'?'Đã bỏ cuộc':'Đang thực hiện';}

function renderClock(){ $('clock').textContent=new Date().toLocaleTimeString('vi-VN'); }
function renderTabs(){
  const counts={active:0,success:0,abandoned:0};state.goals.forEach(g=>counts[g.status]++);
  $('countActive').textContent=counts.active;$('countSuccess').textContent=counts.success;$('countAbandoned').textContent=counts.abandoned;
  $('goalTotal').textContent=`${state.goals.length} mục tiêu`;
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.filter===activeFilter));
}
function renderGoals(){
  renderTabs();
  const list=state.goals.filter(g=>g.status===activeFilter);
  $('goalList').innerHTML=list.length?list.map(g=>{
    const saved=total(g),target=Number(g.target)||0,pct=target?Math.min(100,saved/target*100):0;
    return `<article class="goal-card ${g.id===selectedId?'selected':''}" data-id="${escapeHTML(g.id)}" tabindex="0" role="button" aria-label="Mở ${escapeHTML(g.name)}">
      <div class="goal-card-top"><div><h3>${escapeHTML(g.name)}</h3><div class="goal-meta">Bắt đầu ${formatDate(g.startDate)} · ${g.entries.length} ngày đã ghi</div></div><span class="status ${g.status}">${statusLabel(g.status)}</span></div>
      <div class="goal-money"><span>Đã tiết kiệm</span><strong>${money(saved)} / ${money(target)}</strong></div>
      <div class="mini-track"><div class="mini-fill" style="width:${pct}%"></div></div>
      <div class="goal-bottom"><span>${pct.toFixed(1).replace('.0','')}% hoàn thành</span><span>${money(Math.max(0,target-saved))} còn thiếu</span></div>
    </article>`;
  }).join(''):`<div class="empty-state"><b>${activeFilter==='active'?'Chưa có mục tiêu đang thực hiện':activeFilter==='success'?'Chưa có mục tiêu thành công':'Chưa có mục tiêu nào bị bỏ'}</b><p>${activeFilter==='active'?'Tạo mục tiêu đầu tiên ở phía trên nhé.':'Các mục tiêu sẽ xuất hiện ở đây khi đổi trạng thái.'}</p></div>`;
  document.querySelectorAll('.goal-card').forEach(card=>{
    const open=()=>selectGoal(card.dataset.id);
    card.addEventListener('click',open);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
  });
}
function renderDetail(){
  const g=selected();$('detail').classList.toggle('hidden',!g);if(!g)return;
  const saved=total(g),target=Number(g.target)||0,remaining=Math.max(0,target-saved),pct=target?Math.min(100,saved/target*100):0;
  const today=todayISO(),day=currentDay(g),entry=todayEntry(g),avg=average(g),estimate=expected(g);
  $('detailName').textContent=g.name;$('totalSaved').textContent=money(saved);$('targetInline').textContent=money(target);$('remaining').textContent=money(remaining);
  $('percent').textContent=pct.toFixed(1).replace('.0','')+'%';$('dayNumber').textContent=`Ngày ${day}`;$('dayFoot').textContent=`Tính theo lịch · ${g.entries.length} ngày đã ghi`;
  $('progressLabel').textContent=`${money(saved)} / ${money(target)}`;$('progressBar').style.width=pct+'%';$('startLabel').textContent=`Bắt đầu ${formatDate(g.startDate)}`;
  $('finishEstimate').textContent=saved>=target&&target>0?'Đã đạt mục tiêu!':estimate?`Dự kiến ${formatDate(estimate)}`:'Chưa đủ dữ liệu';
  if(saved>=target&&target>0){$('estimateTitle').textContent='Bạn đã hoàn thành mục tiêu!';$('estimateText').textContent='Chúc mừng! Bạn đã đạt số tiền mục tiêu.';}
  else if(estimate){$('estimateTitle').textContent='Ngày hoàn thành dự kiến';$('estimateText').textContent=`${formatDate(estimate)} · Trung bình ${money(avg)}/ngày`;}
  else {$('estimateTitle').textContent='Ngày hoàn thành dự kiến';$('estimateText').textContent=target?'Nhập mức tiết kiệm trung bình hoặc ghi ngày đầu tiên để ước tính.':'Hãy thiết lập số tiền mục tiêu.';}
  $('todayDay').textContent=`NGÀY ${day}`;$('todayDate').textContent=formatDate(today);
  $('dailyAmount').value=entry?entry.amount:'';$('dailyNote').value=entry?entry.note||'':'';
  $('saveDay').textContent=entry?'Cập nhật ngày hôm nay':'Lưu ngày hôm nay ↗';
  $('entryHint').textContent=entry?'Hôm nay đã được ghi. Bạn có thể cập nhật số tiền hoặc ghi chú.':'Mỗi mục tiêu chỉ ghi một lần trong ngày. Qua 0:00 sẽ mở ngày mới.';
  $('dailyAmount').disabled=g.status!=='active';$('dailyNote').disabled=g.status!=='active';$('saveDay').disabled=g.status!=='active';
  $('markSuccess').classList.toggle('hidden',g.status!=='active');$('markAbandoned').classList.toggle('hidden',g.status!=='active');$('restoreGoal').classList.toggle('hidden',g.status==='active');
  $('history').innerHTML=g.entries.length?[...g.entries].sort((a,b)=>b.date.localeCompare(a.date)).map(e=>{
    const dayNo=dayDiff(g.startDate,e.date)+1;
    return `<article class="history-item"><div class="day-badge">NGÀY<br>${dayNo}</div><div class="history-info"><b>${formatDate(e.date)}</b><small>${escapeHTML(e.note||'Không có ghi chú')}</small></div><div class="history-amount">+${money(e.amount)}</div><button class="edit-entry" data-date="${e.date}" type="button">Sửa</button></article>`;
  }).join(''):`<div class="empty-state"><b>Chưa có ngày nào được ghi lại</b><p>Nhật ký tiết kiệm của mục tiêu này sẽ xuất hiện ở đây.</p></div>`;
  document.querySelectorAll('.edit-entry').forEach(b=>b.addEventListener('click',()=>openEntryEditor(b.dataset.date)));
}
function render(){renderGoals();renderDetail();}
function selectGoal(id){selectedId=id;render();$('detail').scrollIntoView({behavior:'smooth',block:'start'});}
function createGoal(e){
  e.preventDefault();const name=$('newName').value.trim(),target=Number($('newTarget').value),start=$('newStart').value,avg=Number($('newAverage').value)||0;
  if(!name||!Number.isFinite(target)||target<=0||!start){showToast('Kiểm tra lại thông tin mục tiêu nhé');return;}
  if(start>todayISO()){showToast('Ngày bắt đầu không thể ở tương lai');return;}
  const g={id:uid(),name,target,average:avg,startDate:start,status:'active',entries:[],createdAt:Date.now()};
  state.goals.push(g);persist();$('goalForm').reset();$('newStart').value=todayISO();activeFilter='active';selectedId=g.id;render();showToast('Đã tạo mục tiêu mới!');
}
function saveToday(){
  const g=selected();if(!g||g.status!=='active')return;
  const raw=$('dailyAmount').value;if(raw.trim()===''||!Number.isFinite(Number(raw))||Number(raw)<0){showToast('Nhập số tiền hợp lệ nhé');$('dailyAmount').focus();return;}
  const date=todayISO();if(date<g.startDate){showToast('Chưa tới ngày bắt đầu mục tiêu');return;}
  let entry=g.entries.find(e=>e.date===date);
  if(entry){entry.amount=Number(raw);entry.note=$('dailyNote').value.trim();}
  else g.entries.push({date,amount:Number(raw),note:$('dailyNote').value.trim()});
  g.entries.sort((a,b)=>a.date.localeCompare(b.date));
  if(total(g)>=Number(g.target)&&Number(g.target)>0){g.status='success';activeFilter='success';}
  persist();render();showToast(entry?'Đã cập nhật ngày hôm nay!':'Đã lưu ngày hôm nay!');
}
function openEntryEditor(date){
  const g=selected(),entry=g?.entries.find(e=>e.date===date);if(!g||!entry)return;
  editingEntryKey=date;$('editEntryTitle').textContent=`Sửa Ngày ${dayDiff(g.startDate,date)+1}`;$('editEntryDate').textContent=formatDate(date);
  $('editEntryAmount').value=entry.amount;$('editEntryNote').value=entry.note||'';$('entryDialog').showModal();
}
function saveEntryEdit(e){
  e.preventDefault();const g=selected(),entry=g?.entries.find(x=>x.date===editingEntryKey);if(!entry)return;
  const amount=Number($('editEntryAmount').value);if(!Number.isFinite(amount)||amount<0){showToast('Số tiền không hợp lệ');return;}
  entry.amount=amount;entry.note=$('editEntryNote').value.trim();
  if(g.status==='active'&&total(g)>=Number(g.target)&&Number(g.target)>0){g.status='success';activeFilter='success';}
  persist();$('entryDialog').close();render();showToast('Đã cập nhật ngày cũ!');
}
function openGoalEditor(){
  const g=selected();if(!g)return;
  $('editName').value=g.name;$('editTarget').value=g.target;$('editAverage').value=g.average||0;$('editStart').value=g.startDate;$('editDialog').showModal();
}
function saveGoalEdit(e){
  e.preventDefault();const g=selected();if(!g)return;
  const start=$('editStart').value;if(!start||start>todayISO()){showToast('Ngày bắt đầu không hợp lệ');return;}
  const newTarget=Number($('editTarget').value);if(!Number.isFinite(newTarget)||newTarget<=0){showToast('Số tiền mục tiêu không hợp lệ');return;}
  const oldStart=g.startDate;g.name=$('editName').value.trim()||g.name;g.target=newTarget;g.average=Number($('editAverage').value)||0;
  if(start!==oldStart){
    const delta=dayDiff(oldStart,start);
    g.entries=g.entries.map(x=>({...x,date:addDays(x.date,delta)})).filter(x=>x.date>=start&&x.date<=todayISO());
    g.startDate=start;
  }
  if(g.status==='active'&&total(g)>=g.target){g.status='success';activeFilter='success';}
  persist();$('editDialog').close();render();showToast('Đã cập nhật mục tiêu!');
}
function changeStatus(status){
  const g=selected();if(!g)return;
  if(status==='abandoned'&&!confirm('Chuyển mục tiêu này sang danh sách “Đã bỏ cuộc”? Dữ liệu vẫn được giữ lại.'))return;
  g.status=status;if(status==='success')activeFilter='success';if(status==='abandoned')activeFilter='abandoned';if(status==='active')activeFilter='active';
  persist();render();showToast(status==='success'?'Đã đánh dấu thành công!':status==='abandoned'?'Đã chuyển sang mục tiêu đã bỏ cuộc.':'Đã tiếp tục mục tiêu!');
}
function init(){
  load();$('newStart').value=todayISO();renderClock();setInterval(renderClock,1000);
  $('goalForm').addEventListener('submit',createGoal);$('saveDay').addEventListener('click',saveToday);
  $('dailyAmount').addEventListener('keydown',e=>{if(e.key==='Enter')saveToday();});
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{activeFilter=b.dataset.filter;renderGoals();}));
  $('closeDetail').addEventListener('click',()=>{selectedId=null;render();});
  $('editGoal').addEventListener('click',openGoalEditor);$('markSuccess').addEventListener('click',()=>changeStatus('success'));
  $('markAbandoned').addEventListener('click',()=>changeStatus('abandoned'));$('restoreGoal').addEventListener('click',()=>changeStatus('active'));
  $('editForm').addEventListener('submit',saveGoalEdit);$('entryForm').addEventListener('submit',saveEntryEdit);
  // Re-render at midnight so the next calendar day becomes available automatically.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){renderClock();render();}});
  render();
}
init();
