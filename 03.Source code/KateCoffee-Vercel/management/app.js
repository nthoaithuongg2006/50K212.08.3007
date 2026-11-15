import {deskLayout,planColumns,planStep} from '/floor-layout.mjs';
const app=document.querySelector('#app'), dialog=document.querySelector('#confirmation');
let model, screen, cycle='Ngày', date='', floor=0, selection='', orderQuery='', historyQuery='', filter='', page=1, detail='', itemEdit='', deskMode='', timer;
const hour=3600000, tz='Asia/Ho_Chi_Minh';
const escape=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const viDate=new Intl.DateTimeFormat('vi-VN',{timeZone:tz,dateStyle:'short'});
const viTime=new Intl.DateTimeFormat('vi-VN',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const money=new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'});
const dateKey=t=>new Date(t+7*hour).toISOString().slice(0,10);
const states={booked:'Đã đặt',arrived:'Đã đến',cancelled:'Đã hủy',busy:'Đang sử dụng',free:'Trống'};
const titles={stats:'Thống kê lượt đặt chỗ',history:'Lịch sử đặt chỗ',orders:'Quản lý đơn đặt bàn',tables:'Quản lý bàn',map:'Quản lý sơ đồ bàn',menu:'Quản lý menu'};
const tag=s=>'<span class="tag '+s+'">'+states[s]+'</span>';
const option=(v,label,current)=>'<option value="'+escape(v)+'"'+(String(v)===String(current)?' selected':'')+'>'+escape(label)+'</option>';
const button=(label,action,id='',style='small')=>'<button type="button" class="'+style+'" data-action="'+action+'" data-id="'+escape(id)+'">'+label+'</button>';
const table=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const empty=msg=>'<p class="empty">'+msg+'</p>';
const searchNorm=s=>s.trim().toLocaleLowerCase('vi');
const today=()=>dateKey(Date.now());
const byId=(list,id)=>list.find(x=>x.id===id);
async function api(path,body){
  const response=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}
function notice(message,error=false) {
  const el=document.querySelector('#notice');
  el.textContent=message;el.className=error?'error':'';el.hidden=false;
  clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,4200);
}
function confirmAction(title,text,error=false) {
  dialog.classList.toggle('order-dialog',['orders','tables','map','menu'].includes(screen));
  dialog.querySelector('[value=cancel]').hidden=error;
  dialog.querySelector('[value=yes]').textContent=error?'OK':'Xác nhận';
  document.querySelector('#dialog-title').textContent=title;
  document.querySelector('#dialog-text').textContent=text;
  dialog.returnValue='cancel';dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='yes'),{once:true}));
}
const loginErrors={
  missing:'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!',
  invalid:'Tên đăng nhập hoặc mật khẩu không chính xác!',
  connection:'Lỗi kết nối, vui lòng thử lại sau!'
};
function loginError(message='',fields=[]) {
  document.querySelector('#login-error').textContent=message;
  for(const input of app.querySelectorAll('#login-form input')){
    if(fields.includes(input.name))input.setAttribute('aria-invalid','true');
    else input.removeAttribute('aria-invalid');
  }
}
function login() {
  app.innerHTML=`<div class="login">
    <div class="login-brand"><img src="/quan-ly/logo.png" alt="Kate Coffee &amp; Tea"></div>
    <div class="login-side">
      <form id="login-form" novalidate>
        <h1>ĐĂNG NHẬP</h1>
        <label for="login-name">Tên đăng nhập <span aria-hidden="true">*</span></label>
        <input id="login-name" name="login" autocomplete="username" required maxlength="30" aria-describedby="login-error">
        <label for="login-password">Mật khẩu <span aria-hidden="true">*</span></label>
        <div class="password">
          <input id="login-password" name="password" type="password" autocomplete="current-password" required maxlength="200" aria-describedby="login-error">
          <button type="button" data-action="password" aria-label="Hiện mật khẩu" aria-controls="login-password">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.75"/>
              <path class="eye-slash" d="M3 3l18 18"/>
            </svg>
          </button>
        </div>
        <p id="login-error" role="alert"></p>
        <button class="light submit">Đăng nhập</button>
      </form>
    </div>
  </div>`;
}
let calendarOpen=false, calendarMonth="";
function go(next) {
  calendarOpen=false;calendarMonth="";
  screen=next;floor=0;selection='';editLayout=null;detail='';page=1;deskMode='';itemEdit='';render();window.scrollTo(0,0);
  const current=model;
  api('state').then(fresh=>{if(model===current&&screen===next&&!changing&&JSON.stringify(fresh)!==JSON.stringify(current)){model=fresh;render()}}).catch(error=>{if(error.status===401&&model===current)handle(error)});
}
const navIcons={
  stats:'<path d="M3 3v17h19M7 16v-5m4 5V7m4 9v-4m4 4V5"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-5v6l4 2"/>',
  orders:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M8 3v6h7V3M6 14h8m-8 3h5"/>',
  map:'<path d="M2 8v8m20-8v8M2 12h3m14 0h3M5 10h14m-12 0v7m10-7v7m-7-7v3m4-3v3"/>',
  menu:'<path fill="currentColor" stroke="none" d="M3 5h13v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M16 7h2a3 3 0 0 1 0 6h-2M2 20h18"/>'
};
function navIcon(key){
  return '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+navIcons[key]+'</svg>';
}
function nav(label,key,icon='',sub=false) {
  return '<button type="button" class="'+(sub?'sub':'')+'" data-action="nav" data-id="'+key+'"'+((screen===key||screen==='map'&&key==='map-'+(deskMode||'edit'))?' aria-current="page"':'')+'>'+(icon?navIcon(icon):'')+label+'</button>';
}
function group(label,icon,open,content) {
  return '<details'+(open?' open':'')+'><summary>'+navIcon(icon)+label+'</summary><div class="nav-branch">'+content+'</div></details>';
}
function render() {
  if(!model){login();return}
  const {user}=model, owner=user.role==='owner';
  if(!screen||(!owner&&!['orders','tables','history'].includes(screen)))screen=owner?'stats':'tables';
  const content={stats,history,orders:orderScreen,tables:tableScreen,map:mapScreen,menu:menuScreen};
  app.innerHTML='<div class="shell"><aside class="sidebar"><img class="brand" src="/quan-ly/logo-sidebar.png" alt="Kate Coffee & Tea"><nav class="nav" aria-label="Quản lý">'+
    (owner?nav('Thống kê','stats','stats')+nav('Lịch sử','history','history'):'')+
    group('Quản lý đơn và bàn','orders',['orders','tables'].includes(screen),nav('Quản lý đơn đặt bàn','orders','',true)+nav('Quản lý bàn','tables','',true))+
    (owner?group('Sơ đồ bàn','map',screen==='map',nav('Cập nhật thông tin bàn','map-edit','',true)+nav('Thêm bàn','map-add','',true)+nav('Xoá bàn','map-delete','',true))+nav('Menu','menu','menu'):'')+
    '</nav><div class="profile-wrap"><div class="profile"><div class="profile-identity"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="9" r="3.5"/><path d="M5.5 19.9a6.5 6.5 0 0 1 13 0"/></svg><div><strong>'+escape(user.name)+'</strong><small>'+(owner?'Chủ quán':'Nhân viên')+'</small></div></div>'+button('Đăng xuất','logout','','primary small')+'</div></div></aside><main'+(screen==='stats'?' class="stats-screen"':screen==='orders'?' class="orders-screen"':screen==='tables'?' class="tables-screen"':screen==='map'?' class="map-screen"':screen==='menu'?' class="menu-screen"':'')+'><h1>'+titles[screen]+'</h1>'+content[screen]()+'</main></div>';
}
function tabs(items,selected,action) {
  return '<div class="tabs">'+items.map(([id,label])=>'<button type="button" data-action="'+action+'" data-id="'+id+'" aria-pressed="'+(id===selected)+'">'+label+'</button>').join('')+'</div>';
}
function calendar(key) {
  const month=calendarMonth||key.slice(0,7), [year,m]=month.split('-').map(Number);
  const days=new Date(Date.UTC(year,m,0)).getUTCDate();
  const shift=n=>new Date(Date.UTC(year,m-1+n,1)).toISOString().slice(0,7);
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M7 3v4m10-4v4M6 12h12M6 16h12m-8-6v9m4-9v9"/></svg>';
  const controls=button('&lt;&lt;','calendar-month',shift(-1),'calendar-arrow').replace('type="button"','type="button" aria-label="Tháng trước"')+button('&gt;&gt;','calendar-month',shift(1),'calendar-arrow').replace('type="button"','type="button" aria-label="Tháng sau"');
  return '<div class="date-picker"><button type="button" class="stats-date" data-action="calendar" aria-label="Chọn ngày thống kê, '+key.split('-').reverse().join('/')+'" aria-expanded="'+calendarOpen+'" aria-controls="stat-calendar"><span>'+key.split('-').reverse().join('/')+'</span>'+icon+'</button>'+
    '<section id="stat-calendar" class="stat-calendar" aria-label="Lịch chọn ngày"'+(calendarOpen?'':' hidden')+'><div class="calendar-heading"><strong>T'+m+' '+year+'</strong><div>'+controls+'</div></div><div class="calendar-grid">'+Array.from({length:days},(_,i)=>{
      const day=month+'-'+String(i+1).padStart(2,'0');
      return '<button type="button" data-action="calendar-day" data-id="'+day+'" aria-pressed="'+(key===day)+'" aria-label="'+day.split('-').reverse().join('/')+'"><span>'+(i+1)+'</span></button>';
    }).join('')+'</div></section></div>';
}

function stats() {
  const key=date||model.today, start=Date.parse(key+'T00:00:00+07:00');
  const wd=(new Date(key+'T12:00:00Z').getUTCDay()+6)%7;
  const month=key.slice(0,7);
  const count=new Date(Date.UTC(+key.slice(0,4),+key.slice(5,7),0)).getUTCDate();
  const period=o=>cycle==='Ngày'?dateKey(o.start)===key:cycle==='Tuần'?o.start>=start-wd*24*hour&&o.start<start+(7-wd)*24*hour:dateKey(o.start).startsWith(month);
  const all=model.orders.filter(period), good=all.filter(o=>o.status!=='cancelled'), bad=all.length-good.length;
  const bucket=cycle==='Ngày'?Array.from({length:24},(_,i)=>[i,i+':00']):cycle==='Tuần'?Array.from({length:7},(_,i)=>[dateKey(start+(i-wd)*24*hour),['T2','T3','T4','T5','T6','T7','CN'][i]]):Array.from({length:count},(_,i)=>[month+'-'+String(i+1).padStart(2,'0'),i+1]);
  const values=bucket.map(([id,label])=>[label,good.filter(o=>(cycle==='Ngày'?new Date(o.start+7*hour).getUTCHours():dateKey(o.start))===id).length]);
  const shown=cycle==='Ngày'?values.filter(([,n],i)=>n||i>=8&&i<=20):values;
  const max=Math.max(1,...shown.map(([,n])=>n));
  const pct=n=>all.length?(100*n/all.length).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'0%';
  return '<div class="stats-panel toolbar">'+tabs(['Ngày','Tuần','Tháng'].map(x=>[x,x]),cycle,'cycle')+
    calendar(key)+'</div>'+ 
    (!all.length?'<p class="stats-alert" role="status">Không có dữ liệu đặt bàn!</p>':
    '<div class="stats">'+[['Tổng lượt',all.length],['Thành công',good.length],['Tỷ lệ thành công',pct(good.length)],['Tỷ lệ thất bại',pct(bad)]].map(([k,v])=>'<div class="stat">'+k+'<strong>'+v+'</strong></div>').join('')+'</div>'+
    '<div class="chart"><h2>Lượt đặt thành công '+(cycle==='Ngày'?'theo khung giờ':'theo từng ngày')+'</h2><div class="chart-scroll"><div class="bars'+(cycle==='Tháng'?' monthly':'')+'" style="--cols:'+shown.length+'">'+shown.map(([label,n])=>'<div class="bar-item" title="'+label+' · '+n+' lượt"><i aria-label="'+n+' lượt" style="height:'+Math.max(0.4,n/max*94)+'%"></i><span>'+label+'</span></div>').join('')+'</div></div></div>');
}
function orderDetail(order,historyStatus=false) {
  if(!order)return '';
  return '<section class="panel sand detail"><div class="detail-header"><h2>Đơn '+escape(order.id)+'</h2>'+button('Đóng','detail')+'</div><p><strong>'+escape(order.name)+'</strong> · '+escape(order.phone)+'</p><p>'+viDate.format(order.start)+' · '+viTime.format(order.start)+'–'+viTime.format(order.end)+' · Bàn '+escape(order.table)+' · '+order.guests+' khách</p><p>'+(historyStatus?historyTag(order.status):tag(order.status))+(order.items.length?' · '+order.items.map(i=>escape(i.name)+' × '+i.qty+(i.note?' ('+escape(i.note)+')':'')).join(', '):'')+'</p>'+(order.note?'<p>Ghi chú: '+escape(order.note)+'</p>':'')+'</section>';
}
function historyTag(status){
  const cancelled=status==='cancelled';
  return '<span class="history-status '+(cancelled?'cancelled':'booked')+'">'+(cancelled?'Đã huỷ':'Đã đặt')+'</span>';
}
function history() {
  const cutoff=dateKey(Date.parse(model.today+"T00:00:00+07:00")-29*24*hour), q=searchNorm(historyQuery);
  const matches=model.orders.filter(o=>dateKey(o.start)>=cutoff&&(!filter||(filter==='booked'?o.status!=='cancelled':o.status===filter))&&(!q||[o.id,o.previousId||"",o.name,o.phone].some(s=>searchNorm(s).includes(q)))).sort((a,b)=>b.start-a.start);
  const total=Math.max(1,Math.ceil(matches.length/8));page=Math.min(total,page);
  return '<form id="history-form" class="panel history-filters"><label>Tìm theo tên, mã đặt bàn, số điện thoại<input name="query" value="'+escape(historyQuery)+'"></label><label>Trạng thái<select name="filter">'+option('','Tất cả',filter)+option('booked','Đã đặt',filter)+option('cancelled','Đã huỷ',filter)+'</select></label><div class="actions"><button class="small primary">Tìm kiếm</button>'+button('Xóa bộ lọc','reset-history')+'</div></form>'+
    table(['Mã','Khách','Ngày giờ hẹn','Số khách','Trạng thái'],matches.slice((page-1)*8,page*8).map(o=>[button(escape(o.id),'detail',o.id,'link-button'),escape(o.name)+'<small>'+escape(o.phone)+'</small>',dateKey(o.start).split('-').reverse().join('/')+' '+viTime.format(o.start),o.guests,historyTag(o.status)]))+
    (matches.length?'':'<p class="history-alert" role="status">Không tìm thấy lịch sử đặt chỗ phù hợp</p>')+
    '<div class="pager"><button class="small" aria-label="Trang trước" data-action="page" data-id="'+(page-1)+'"'+(page===1?' disabled':'')+'>&lt;&lt;</button><span>'+page+'/'+total+'</span><button class="small" aria-label="Trang sau" data-action="page" data-id="'+(page+1)+'"'+(page===total?' disabled':'')+'>&gt;&gt;</button></div>'+orderDetail(byId(matches,detail),true);
}
let orderError='';
const orderStatuses={booked:'Đã đặt',arrived:'Đã đến',cancelled:'Đã huỷ'};
function orderResults(query){
  return model.orders.filter(o=>searchNorm(o.id)===query||searchNorm(o.previousId||'')===query||o.phone===query);
}
function orderScreen() {
  const query=searchNorm(orderQuery);
  const found=query&&!orderError?orderResults(query):[];
  const fallback=model.orders.filter(o=>dateKey(o.start)>=model.today||o.status==='booked');
  const visible=(found.length?found:fallback).reverse().sort((a,b)=>
    Number(dateKey(b.start)===model.today)-Number(dateKey(a.start)===model.today));
  const error=orderError||(query&&!found.length?'Không tìm thấy đơn đặt bàn. Vui lòng kiểm tra thông tin!':'');
  return '<form id="order-search" class="panel order-search"><div class="order-lookup"><label>Tìm theo mã bàn hoặc số điện thoại<input name="query" value="'+escape(orderQuery)+'" aria-describedby="order-search-error"></label><button class="small">Tra cứu</button></div><p id="order-search-error" role="status">'+error+'</p></form>'+
    (visible.length?table(['Mã','Khách','Lịch','Số lượng','Bàn','Trạng thái','<span class="visually-hidden">Thao tác</span>'],visible.map(o=>{
      const floor=o.floor||byId(model.tables,o.table)?.floor;
      return [button(escape(o.id),'detail',o.id,'link-button'),escape(o.name)+'<small>'+escape(o.phone)+'</small>',dateKey(o.start).split('-').reverse().join('/')+'<small>'+viTime.format(o.start)+'</small>',o.guests,escape(o.table)+(floor?'<small>Tầng '+escape(floor)+'</small>':''),'<span class="order-status '+o.status+'">'+orderStatuses[o.status]+'</span>',o.status==='booked'&&dateKey(o.start)===model.today?'<div class="order-actions">'+button('Xác nhận khách đến','arrive',o.id,'small primary')+button('Huỷ bàn','cancel',o.id)+'</div>':''];
    })):empty('Không có đơn đặt bàn.'))+orderDetail(byId(visible,detail));
}
let deskStatusesShown='';
function deskStatus(t, now=Date.now()) {
  if(t.active)return 'busy';
  return model.orders.some(o=>o.table===t.id&&o.status==='booked'&&o.start<=now&&o.end>now)?'booked':'free';
}
function currentDeskStatuses(){
  const now=Date.now();
  return model.tables.map(t=>deskStatus(t,now)).join(',');
}
let editLayout=null, planGesture=null, suppressPlanClick=false;
function placeDesk(layout) {
  return 'grid-column:'+(layout.x+1)+' / span '+layout.w+';grid-row:'+(layout.y+1)+' / span '+layout.h;
}
function floorPlan(f,map,draft=null) {
  const tables=model.tables.filter(t=>t.floor===f);
  if(draft)tables.push(draft);
  if(!tables.length)return empty('Tầng này chưa có bàn.');
  return '<div class="plan-scroll"><div class="floor-plan positioned-plan floor-plan-'+f+'">'+tables.map((t,index)=>{
    const status=deskStatus(t), editable=t===draft||map&&deskMode==='edit';
    const layout=t.id===selection&&editLayout?editLayout:deskLayout(t,f,index);
    return '<button type="button"'+(draft&&t!==draft?' disabled':'')+' class="desk '+status+(t===draft?' draft-desk':'')+(selection===t.id?' selected':'')+(editable?' movable-desk':'')+'" style="'+placeDesk(layout)+'" '+(editable?'data-layout="'+[layout.x,layout.y,layout.w,layout.h].join(',')+'" ':'')+'aria-pressed="'+(selection===t.id)+'" data-action="'+(map?'map-pick':'desk-pick')+'" data-id="'+escape(t.id)+'"><strong>'+escape(t.id)+'</strong><small>'+escape(t.type)+' - '+t.seats+' chỗ</small><span class="desk-state">'+states[status]+'</span>'+(t===draft?'<span class="desk-resize" aria-hidden="true"></span>':'')+'</button>';
  }).join('')+'</div></div>';
}
app.addEventListener('pointerdown',e=>{
  const desk=e.target.closest('.movable-desk');
  if(!desk||e.button!==0||changing)return;
  const [x,y,w,h]=desk.dataset.layout.split(',').map(Number);
  planGesture={desk,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,layout:{x,y,w,h},next:{x,y,w,h},
    column:desk.parentElement.getBoundingClientRect().width/planColumns,resize:!!e.target.closest('.desk-resize'),moved:false};
  desk.setPointerCapture(e.pointerId);
});
app.addEventListener('pointermove',e=>{
  const g=planGesture;
  if(!g||g.pointer!==e.pointerId)return;
  const dx=Math.round((e.clientX-g.startX)/g.column),dy=Math.round((e.clientY-g.startY)/planStep);
  if(!g.moved&&!dx&&!dy)return;
  g.moved=true;
  const {x,y,w,h}=g.layout, clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  g.next=g.resize?{x,y,w:clamp(w+dx,3,planColumns-x),h:clamp(h+dy,5,16)}:
    {x:clamp(x+dx,0,planColumns-w),y:clamp(y+dy,0,80),w,h};
  g.desk.style.cssText=placeDesk(g.next);
});
function endPlanGesture(e) {
  const g=planGesture;
  if(!g||g.pointer!==e.pointerId)return;
  planGesture=null;
  if(!g.moved)return;
  if(e.type==='pointercancel'){g.desk.style.cssText=placeDesk(g.layout);return}
  suppressPlanClick=true;
  setTimeout(()=>suppressPlanClick=false,0);
  if(g.desk.classList.contains('draft-desk')){
    if(mapDraft)mapDraft.layout=g.next;
    g.desk.dataset.layout=[g.next.x,g.next.y,g.next.w,g.next.h].join(',');
  }else{
    const id=g.desk.dataset.id;
    if(selection!==id){selection=id;editLayout=g.next;render()}
    else{
      editLayout=g.next;
      g.desk.dataset.layout=[g.next.x,g.next.y,g.next.w,g.next.h].join(',');
    }
  }
}
app.addEventListener('pointerup',endPlanGesture);
app.addEventListener('pointercancel',endPlanGesture);
function desks(map) {
  const current=floor||1;
  return '<div class="floor-tabs">'+tabs([[1,'Tầng 1'],[2,'Tầng 2'],[3,'Tầng 3']],current,'floor')+'</div>'+floorPlan(current,map);
}
function tableScreen() {
  deskStatusesShown=currentDeskStatuses();
  const t=byId(model.tables,selection),active=model.tables.filter(x=>x.active);
  return desks(false)+'<form id="walkin" class="panel walkin-panel"><div class="walkin-fields"><label>Bàn<input readonly value="'+escape(t?.id)+'"></label><label>Ghi chú<input name="note" value="'+(t?'Khách vãng lai':'')+'" placeholder="Khách vãng lai" maxlength="500"'+(t?'':' disabled')+'></label></div><button class="small"'+(!t||deskStatus(t)!=='free'?' disabled':'')+'>Xác nhận tiếp nhận</button></form>'+
    '<h2>Bàn đang được sử dụng</h2>'+(active.length?table(['Bàn','Nguồn','Từ lúc','Người thực hiện','<span class="visually-hidden">Thao tác</span>'],active.map(t=>{
      const order=byId(model.orders,t.active.order);
      const source=order?'Đơn '+order.id+' - '+order.name:t.active.source;
      return [escape(t.id)+', Tầng '+t.floor,escape(source)+(t.active.note&&t.active.note!==source?'<small>'+escape(t.active.note)+'</small>':''),viTime.format(t.active.since)+' '+dateKey(t.active.since).split('-').reverse().join('/'),escape(t.active.by),button('Trả bàn','return',t.id)];
    })):empty('Chưa có bàn đang sử dụng.'));
}
let mapDraft=null;
function mapScreen() {
  if(!deskMode)return [1,2,3].map(f=>'<section class="map-overview"><h2>Tầng '+f+'</h2>'+floorPlan(f,true)+'</section>').join('');
  if(deskMode==='delete')return desks(true)+(selection?'<div class="map-delete actions">'+button('Huỷ','map-pick')+button('Xác nhận','deleteTable',selection,'small primary')+'</div>':'');
  const adding=deskMode==='add', t=byId(model.tables,selection);
  if(!adding&&!t)return desks(true);
  const form='<form id="table-form" class="panel sand map-form" novalidate><div class="fields">'+
    '<label>Mã bàn<input name="code" maxlength="7" required value="'+escape(t?.id)+'"></label>'+
    '<label>Sức chứa<input name="seats" type="number" min="1" max="50" required value="'+(t?.seats??'')+'"></label>'+
    '<label>Tầng<select name="floor">'+option('','',t?.floor||'')+[1,2,3].map(f=>option(f,'Tầng '+f,t?.floor)).join('')+'</select></label>'+
    '<label>Loại bàn<select name="type">'+option('','',t?.type||'')+['Bàn nhỏ','Bàn vừa','Bàn lớn'].map(x=>option(x,x,t?.type)).join('')+'</select></label></div>'+
    (adding?'<button type="submit" class="visually-hidden" tabindex="-1">Xem trước</button>':'<p class="map-hint">Kéo bàn để di chuyển.</p><div class="actions"><button class="small primary">Lưu</button></div>')+'</form><p class="map-error" role="alert"></p>'+
    (adding?'<section id="map-preview" class="map-preview" hidden></section>':'');
  return adding?form:desks(true)+form;
}
function mapError(message) {
  const error=app.querySelector('.map-error');
  if(error)error.textContent=message;
}
function previewMap(fields,saved=false) {
  mapDraft=saved?null:fields;
  const f=Number(fields.floor);
  const preview=app.querySelector('#map-preview');
  preview.innerHTML='<span class="preview-floor">Tầng '+f+'</span>'+floorPlan(f,true,saved?null:{id:fields.code,type:fields.type,seats:Number(fields.seats),layout:fields.layout})+
    (saved?'':'<div class="actions">'+button('Lưu','map-save','','small primary')+'</div>');
  preview.hidden=false;
}
const menuPrice=new Intl.NumberFormat('vi-VN');
function menuScreen() {
  const i=byId(model.menu,itemEdit);
  return '<form id="menu-form" class="panel sand menu-form" novalidate><h2>'+(i?'Chỉnh sửa sản phẩm':'Thêm sản phẩm')+'</h2><div class="fields">'+
    '<label>Mã sản phẩm<input placeholder=" " name="code" required maxlength="24" value="'+escape(i?.id)+'"></label>'+
    '<label>Tên sản phẩm<input placeholder=" " name="name" required maxlength="80" value="'+escape(i?.name)+'"></label>'+
    '<label>Loại<select name="type" required>'+option('','',i?.type||'')+['Nước','Bánh'].map(x=>option(x,x,i?.type)).join('')+'</select></label>'+
    '<label>Giá bán (đ)<input placeholder=" " name="price" inputmode="numeric" required maxlength="13" value="'+(i?menuPrice.format(i.price):'')+'"></label></div>'+
    '<p id="menu-error" role="alert"></p><div class="actions">'+button('Huỷ','item-edit','','small menu-reset')+'<button class="small primary">Lưu</button></div></form>'+
    (model.menu.length?table(['Mã sản phẩm','Tên sản phẩm','Loại','Giá bán','<span class="visually-hidden">Thao tác</span>'],model.menu.map(i=>[escape(i.id),escape(i.name),escape(i.type),menuPrice.format(i.price)+'đ','<div class="menu-row-actions">'+button('Sửa','item-edit',i.id)+button('Xoá','deleteItem',i.id)+'</div>'])):empty('Menu chưa có sản phẩm.'));
}
function menuError(message=''){
  const box=app.querySelector('#menu-error');
  if(box)box.textContent=message;
}
let changing=false;
async function mutate(body,title,description) {
  if(changing)return;
  changing=true;
  try {
    if(title&&!await confirmAction(title,description))return;
    const result=await api('action',body);
    model=await api('state');
    if(body.action==='return'||body.action==='deleteTable')selection='';
    if(body.action==='saveTable'){
      floor=Number(body.floor);
      selection=body.id?body.code:'';
      editLayout=null;mapDraft=null;
    }
    if(['saveItem','deleteItem'].includes(body.action))itemEdit='';
    render();
    if(body.action==='saveTable'&&!body.id)previewMap(body,true);
    notice(body.action==='saveItem'?(body.id?'Cập nhật sản phẩm thành công!':'Thêm sản phẩm thành công!'):body.action==='deleteItem'?'Xoá sản phẩm thành công!':body.action==='saveTable'?(body.id?'Cập nhật thông tin thành công!':'Thêm bàn mới thành công!'):body.action==='deleteTable'?'Xoá bàn thành công!':body.action==='arrive'?'Cập nhật trạng thái bàn thành công!':body.action==='cancel'?'Huỷ đơn đặt bàn thành công!':body.action==='walkin'?'Tiếp nhận khách vãng lai thành công!':body.action==='return'?'Trả bàn thành công!':result.message);
  } catch(error){
    if(error.status===401)handle(error);
    else if(body.action==='cancel')await confirmAction('Lỗi',error.status===409&&error.message.includes('30 phút')?'Chưa quá 30 phút kể từ giờ đặt bàn, không thể huỷ đơn!':'Huỷ đơn đặt bàn thất bại. Vui lòng thử lại!',true);
    else if(body.action==='arrive')await confirmAction('Lỗi','Không thể cập nhật trạng thái đặt bàn vào lúc này. Vui lòng thử lại sau!',true);
    else if(body.action==='walkin')await confirmAction('Lỗi','Tiếp nhận khách vãng lai thất bại. Vui lòng thử lại!',true);
    else if(body.action==='return')await confirmAction('Lỗi','Trả bàn thất bại. Vui lòng thử lại!',true);
    else if(body.action==='saveTable'&&error.status===409)mapError(error.message.includes('đã tồn tại')?'Mã bàn đã tồn tại. Vui lòng thử lại!':error.message);
    else if(body.action==='saveTable'&&error.status===400)mapError('Thông tin không hợp lệ. Vui lòng nhập lại!');
    else if(body.action==='saveTable')await confirmAction('Lỗi','Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau!',true);
    else if(body.action==='saveItem'&&error.status===400)menuError(error.message);
    else if(body.action==='saveItem'&&error.status===409)menuError(error.message);
    else if(body.action==='saveItem'||body.action==='deleteItem')await confirmAction('Lỗi',error.status>=500||!error.status?'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau!':body.action==='deleteItem'?'Không thể xoá lúc này. Vui lòng thử lại sau!':'Không thể lưu lúc này. Vui lòng thử lại sau!',true);
    else if(body.action==='deleteTable')await confirmAction('Lỗi','Không thể xoá bàn lúc này. Vui lòng thử lại sau!',true);
    else handle(error);
  } finally{changing=false}
}
function handle(error) {
  if(error.status===401){model=null;screen=null;login()}
  notice(error.message||'Không kết nối được với máy chủ.',true);
}
app.addEventListener('click',async e=>{
  if(screen!=='map'&&e.target.closest('summary')?.parentElement.querySelector('[data-id="map-edit"]')){
    e.preventDefault();go('map');return;
  }
  const b=e.target.closest('button[data-action]');
  if(!b)return;
  const {action,id}=b.dataset;
  switch(action){
    case 'password': {
      const input=app.querySelector('[name=password]');
      input.type=input.type==='password'?'text':'password';
      b.setAttribute('aria-label',input.type==='password'?'Hiện mật khẩu':'Ẩn mật khẩu');
      break;
    }
    case 'logout':try{await api('logout',{});model=null;screen=null;orderError=orderQuery=historyQuery=filter=date='';cycle='Ngày';login()}catch(error){handle(error)}break;
    case 'nav':
      if(id.startsWith('map-')){
        screen='map';deskMode=id.slice(4);selection='';editLayout=null;mapDraft=null;render();window.scrollTo(0,0);
      }else go(id);
      break;
    case 'floor':floor=Number(id);selection='';editLayout=null;render();break;
    case 'cycle':cycle=id;calendarOpen=false;render();break;
    case 'calendar':calendarOpen=!calendarOpen;calendarMonth='';render();app.querySelector('.stats-date')?.focus();break;
    case 'calendar-month':calendarMonth=id;const direction=b.getAttribute('aria-label');render();app.querySelector('[aria-label="'+direction+'"]')?.focus();break;
    case 'calendar-day':date=id;calendarOpen=false;render();app.querySelector('.stats-date')?.focus();break;
    case 'page':page=Number(id);detail='';render();break;
    case 'detail':detail=id===detail?'':id;render();if(detail)app.querySelector('.detail')?.scrollIntoView({block:'nearest'});break;
    case 'reset-history':historyQuery=filter=detail='';page=1;render();break;
    case 'reset-orders':orderQuery=detail='';render();break;
    case 'desk-pick':selection=selection===id?'':id;render();app.querySelector('[data-action="desk-pick"][data-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});break;
    case 'map-pick':{
      if(suppressPlanClick||deskMode==='add')break;
      if(selection!==id)editLayout=null;
      selection=id;
      if(!deskMode){deskMode='edit';floor=byId(model.tables,id)?.floor||1}
      render();if(id)app.querySelector('#table-form')?.scrollIntoView({block:'nearest'});break;
    }
    case 'map-save':if(mapDraft)await mutate({action:'saveTable',id:'',...mapDraft},'Xác nhận lưu thay đổi','Bạn có xác nhận lưu thay đổi?');break;
    case 'item-edit':itemEdit=id;render();if(id)app.querySelector('#menu-form input')?.focus();break;
    case 'arrive':await mutate({action,id});break;
    case 'cancel':await mutate({action,id},'Xác nhận huỷ đơn','Bạn có chắc chắn muốn huỷ đơn đặt bàn '+id+' không?');break;
    case 'return':await mutate({action,id});break;
    case 'deleteTable':await mutate({action,id},'Xác nhận xoá bàn','Bạn có xác nhận xoá bàn?');break;
    case 'deleteItem':await mutate({action,id},'Xác nhận xoá sản phẩm','Bạn có xác nhận xoá sản phẩm?');break;
  }
});
app.addEventListener('change',e=>{
  if(e.target.name==='filter'){filter=e.target.value;historyQuery=e.target.form.elements.query.value;page=1;detail='';render()}
});
app.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.defaultPrevented||e.isComposing||e.keyCode===229||
     e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!(e.target instanceof HTMLInputElement))return;
  const form=e.target.form;
  if(!form||!['login-form','history-form','order-search','walkin','table-form','menu-form'].includes(form.id))return;
  const submit=form.querySelector('button:not([type]),button[type="submit"]');
  e.preventDefault();
  if(!e.repeat&&!changing&&submit&&!submit.disabled)form.requestSubmit(submit);
});
app.addEventListener('input',e=>{
  if(e.target.form?.id==='login-form')loginError();
  if(e.target.form?.id==='menu-form')menuError();
  if(e.target.form?.id==='table-form'){
    mapError('');mapDraft=null;
    const preview=app.querySelector('#map-preview');if(preview)preview.hidden=true;
  }
});
app.addEventListener('submit',async e=>{
  e.preventDefault();
  const fields=Object.fromEntries(new FormData(e.target));
  switch(e.target.id){
    case 'login-form': {
      const submit=e.target.querySelector('.submit');
      const missing=['login','password'].filter(name=>!fields[name].trim());
      if(missing.length){
        loginError(loginErrors.missing,missing);
        e.target.elements[missing[0]].focus();
        break;
      }
      submit.disabled=true;loginError();
      try{await api('login',fields);model=await api('state');go(model.user.role==='owner'?'stats':'tables')}
      catch(error){if(error.status===401)loginError(loginErrors.invalid,['login','password']);else loginError(loginErrors.connection)}
      finally{submit.disabled=false}
      break;
    }
    case 'history-form':historyQuery=fields.query;filter=fields.filter;page=1;detail='';render();break;
    case 'order-search':{
      orderQuery=fields.query.trim();detail='';orderError='';
      if(orderQuery&&!orderResults(searchNorm(orderQuery)).length){
        if(/^\d{10}$/.test(orderQuery)&&!/^20\d{2}/.test(orderQuery)&&!/^0[35789]\d{8}$/.test(orderQuery))orderError='Số điện thoại không hợp lệ. Vui lòng thử lại!';
        else if(!/^0[35789]\d{8}$|^[ABC]\d{11,}$|^K[A-F0-9]{12}$/i.test(orderQuery))orderError='Mã đặt bàn không hợp lệ. Vui lòng thử lại!';
      }
      render();app.querySelector('#order-search input')?.focus();break;
    }
    case 'walkin':await mutate({action:'walkin',id:selection,note:fields.note});break;
    case 'table-form':{
      fields.code=fields.code.trim().toUpperCase();
      if(!fields.code||!fields.seats||!fields.floor||!fields.type){mapError('Vui lòng nhập đầy đủ thông tin!');break}
      if(!/^[A-Z][A-Z0-9]{0,6}$/.test(fields.code)||!/^[0-9]+$/.test(fields.seats)||Number(fields.seats)<1||Number(fields.seats)>50){mapError('Thông tin không hợp lệ. Vui lòng nhập lại!');break}
      const prefix='ABC'[Number(fields.floor)-1];
      if(!fields.code.startsWith(prefix)){mapError('Thông tin không hợp lệ. Vui lòng nhập lại!');break}
      if(model.tables.some(t=>t.id===fields.code&&t.id!==selection)){mapError('Mã bàn đã tồn tại. Vui lòng thử lại!');break}
      mapError('');
      if(deskMode==='add')previewMap(fields);
      else await mutate({action:'saveTable',id:selection,...fields,...(editLayout?{layout:editLayout}:{})},'Xác nhận lưu thay đổi','Bạn có xác nhận lưu thay đổi?');
      break;
    }
    case 'menu-form':{
      const code=fields.code.trim().toUpperCase(),name=fields.name.trim(),raw=fields.price.trim();
      if(!code||!name||!raw||!fields.type){
        menuError('Thiếu thông tin. Vui lòng nhập đầy đủ thông tin!');break;
      }
      const price=Number(raw.replaceAll('.',''));
      if(!/^[A-Z0-9-]{1,24}$/.test(code)||!['Nước','Bánh'].includes(fields.type)||!code.startsWith(fields.type==='Nước'?'N':'B')||
        !/^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+)$/.test(raw)||!Number.isSafeInteger(price)||price<1||price>1e9){
        menuError('Thông tin không hợp lệ. Vui lòng nhập lại!');break;
      }
      if(model.menu.some(item=>item.id===code&&item.id!==itemEdit)){
        menuError('Mã sản phẩm đã tồn tại. Vui lòng thử lại!');break;
      }
      await mutate({action:'saveItem',id:itemEdit,code,name,type:fields.type,price},
        itemEdit?'Xác nhận lưu thay đổi':'Xác nhận thêm sản phẩm',
        itemEdit?'Bạn có xác nhận lưu thay đổi?':'Bạn có xác nhận thêm sản phẩm?');
      break;
    }
  }
});
api('state').then(data=>{model=data;render()}).catch(error=>{login();if(error.status!==401)loginError(loginErrors.connection)});

async function refreshOrders() {
  if(!model||changing||document.hidden||!['orders','tables','history'].includes(screen))return;
  if(screen==='tables'&&document.activeElement?.closest('#walkin')||screen==='orders'&&document.activeElement?.closest('#order-search')||screen==='history'&&document.activeElement?.closest('#history-form'))return;
  const current=model;
  try{
    const next=await api('state');
    if(model!==current||changing||screen==='tables'&&document.activeElement?.closest('#walkin')||screen==='orders'&&document.activeElement?.closest('#order-search')||screen==='history'&&document.activeElement?.closest('#history-form'))return;
    if(JSON.stringify(next)!==JSON.stringify(current)||screen==='tables'&&deskStatusesShown!==currentDeskStatuses()){model=next;render()}
  }catch(error){if(error.status===401)handle(error)}
}
setInterval(refreshOrders,3000);

function dismissCalendar(){
  calendarOpen=false;
  const trigger=app.querySelector('.stats-date');
  trigger?.setAttribute('aria-expanded','false');
  const panel=app.querySelector('#stat-calendar');
  if(panel)panel.hidden=true;
  return trigger;
}
document.addEventListener('click',e=>{if(calendarOpen&&e.target.isConnected&&!e.target.closest('.date-picker'))dismissCalendar()});
document.addEventListener('keydown',e=>{if(calendarOpen&&e.key==='Escape')dismissCalendar()?.focus()});
