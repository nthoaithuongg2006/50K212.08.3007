const floors={
  1:{title:'Không gian mở, gần quầy gọi món — phù hợp gặp gỡ và trò chuyện.',tags:'Gặp gỡ  •  Kết nối',tables:[['A1',2],['A2',2],['A3',2],['A4',4],['A5',4]]},
  2:{title:'Không gian riêng tư, góc ngồi yên tĩnh — dành cho học tập và làm việc, tổ chức workshop.',tags:'Riêng tư  •  Thư giãn',tables:[['B1',4],['B2',4],['B3',4],['B4',2],['B5',4],['B6',4],['B7',4]]},
  3:{title:'Không gian rộng lớn, thoáng đãng — phù hợp để học nhóm và làm việc nhóm.',tags:'Thoáng đãng  •  Rộng rãi',tables:[['C1',4],['C2',4],['C3',4],['C4',4],['C5',4],['C6',4],['C7',2],['C8',2],['C9',8],['C10',8],['C11',8]]}
};
let menuData={drinks:[],cakes:[]};
const $=s=>document.querySelector(s); const app=$('#app');
const state={page:'home',floor:1,date:minDate(),start:'09:00',end:'10:00',table:null,guest:{name:'',phone:'',count:'',note:''},cart:{},lookupPhone:'',reservations:[],slots:[],modal:null};
async function bookingApi(action,body){
  let response,result;
  try{
    response=await fetch('/api/booking/'+action,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    result=await response.json();
  }catch{
    throw Error('Lỗi kết nối, vui lòng thử lại sau!');
  }
  if(!response.ok)throw Object.assign(Error(result.error),{status:response.status});
  return result;
}
async function loadCatalog(date=state.date){
  const catalog=await bookingApi('catalog?date='+encodeURIComponent(date));
  for(const floor of [1,2,3])floors[floor].tables=catalog.tables.filter(t=>t.floor===floor).map(t=>[t.id,t.seats,t.type,t.layout]);
  menuData={drinks:[],cakes:[]};
  for(const item of catalog.menu)menuData[item.type==='Bánh'?'cakes':'drinks'].push([item.name,item.price,item.id]);
  state.slots=catalog.reservations;
}
const problem=error=>showModal('Lỗi',error.message||'Không kết nối được với máy chủ.');
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function header(active=''){return `<header class="site-header"><div class="brand" data-page="home"><div class="brand-mark">k</div><div><div class="brand-word">kate.</div><div class="brand-sub">COFFEE &amp; TEA</div></div></div><button class="menu-toggle" aria-label="Mở menu">☰</button><nav class="nav">${[['home','Trang chủ'],['space','Không gian'],['contact','Liên hệ'],['lookup','Tra cứu'],['booking','Đặt bàn']].map(([id,label])=>`<a href="#${id}" data-page="${id}" class="${active===id?'active':''}">${label}</a>`).join('')}</nav></header>`}
function shell(content,active=''){app.innerHTML=header(active)+content;if(active==='booking'||state.page==='reschedule')app.querySelector('main')?.classList.add('booking-flow');bindNav()}
async function navigate(page){if(['space','menu'].includes(page)){try{await loadCatalog()}catch(error){problem(error);return}}if(state.page==='reschedule'&&page!=='reschedule')state.editingId=null;state.page=page;state.modal=null;render()}
function bindNav(){document.querySelectorAll('[data-page]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();navigate(el.dataset.page)}));$('.menu-toggle')?.addEventListener('click',()=>$('.nav').classList.toggle('open'))}
function icon(name){
  const paths={
    shop:'<path fill="currentColor" stroke="none" d="M4 4h16l2 6H2z"/><path d="M5 10v10h14V10M9 20v-7h6v7"/>',
    handset:'<path d="m7 3 4 5-3 2a14 14 0 0 0 6 6l2-3 5 4-2 3c-2 2-7 0-11-4S2 7 4 5z"/>',
    phone:'<path d="m7 3 4 5-3 2a14 14 0 0 0 6 6l2-3 5 4-2 3c-2 2-7 0-11-4S2 7 4 5zM15 3a8 8 0 0 1 6 6m-7-2a4 4 0 0 1 3 3"/>',
    search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    calendar:'<path d="M12 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v5M7 2v4m9-4v4M3 9h17"/><circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.3 1"/>',
    pin:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 4 7 11 7 11s7-7 7-11a7 7 0 0 0-7-7Zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z"/><path d="M7 18c-3 1-3 3 5 3s8-2 5-3"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    tiktok:'<path fill="currentColor" stroke="none" d="M14 3h3c.4 2.5 1.7 3.8 4 4v3a7 7 0 0 1-4-1.3V16a5.5 5.5 0 1 1-5.5-5.5v3a2.5 2.5 0 1 0 2.5 2.5z"/>',
    instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
    facebook:'<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M13.5 21v-8h2.4l.4-2.8h-2.8V8.4c0-.8.3-1.3 1.4-1.3h1.5V4.6l-2.3-.2c-2.3 0-3.9 1.4-3.9 4v1.8H8V13h2.2v8z" fill="var(--brown)" stroke="none"/>'
  };
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}
function render(){switch(state.page){case'home':return home();case'space':return space();case'booking':return booking();case'guest':return guestForm();case'consent':return consent();case'menu':return menuPage();case'review':return review();case'success':return success();case'lookup':return lookup();case'reschedule':return reschedule();case'contact':return contact();default:return home()}}
function home(){app.innerHTML=`<header class="home-brandbar"><div class="brand home-logo" data-page="home"><img src="assets/kate-logo.png" alt="Kate Coffee & Tea"></div><div class="home-tagline"><em>[work. chill]</em> Coffee &amp; Workspace</div></header><main class="home-page"><section class="hero"><div class="hero-script">Một tách cà phê, một<br>góc bình yên.</div><div class="hours-card"><span>Giờ mở cửa</span><strong>7:30 - 21:00</strong><small>Thứ Hai - Chủ Nhật</small></div></section><section class="quick-links">${[['space','shop','Không gian quán','Sơ đồ tầng và bàn kèm sức chứa'],['contact','handset','Liên hệ','Địa chỉ, điện thoại, mạng xã hội'],['lookup','search','Tra cứu','Kiểm tra, đổi lịch hoặc huỷ lịch'],['booking','calendar','Đặt bàn','Đặt bàn trước khi đến quán']].map(([p,i,t,d])=>`<a class="quick-card" href="#${p}" data-page="${p}"><div class="quick-icon">${icon(i)}</div><h2>${t}</h2><p>${d}</p></a>`).join('')}</section></main>`;bindNav()}
function floorMap(mode='space'){const floor=floors[state.floor];const columns=Math.max([0,12,16,24][state.floor],...floor.tables.map(([, , ,layout])=>layout?layout.x+layout.w:24));const photo=mode!=='space'?'':`<div class="space-photo"><img class="space-photo-image" src="assets/floor-${state.floor}.jpg" alt="Không gian tầng ${state.floor} Kate Coffee"><div class="photo-caption">${floor.title}<small>${floor.tags}</small></div></div>`;return `<div class="space-layout ${mode==='booking'?'booking-layout':''} ${mode==='reschedule'?'reschedule-map':'space-view'}">${photo}<div class="table-map">${mode==='space'?'<h2>SƠ ĐỒ BÀN</h2>':''}<div class="customer-plan-scroll"><div class="tables synced-plan" style="--plan-columns:${columns}">${floor.tables.map(([id,seats,type,layout])=>{const reserved=mode!=='space'&&isReserved(id);const selected=mode!=='space'&&state.table?.id===id;const tag=mode==='space'?'div':'button';return `<${tag} class="table-card ${layout?`layout-card`:`table-${id}`} ${reserved?'booked':''} ${selected?'selected':''}" data-table="${id}" ${layout?`style="--desk-column:${layout.x+1} / span ${layout.w};--desk-row:${layout.y+1} / span ${layout.h}"`:``} ${mode==='space'?'':`aria-label="Bàn ${id}, ${reserved?'đã đặt':'trống'}" ${reserved?'disabled':''}`}><strong>${id}</strong><span>${type||'Bàn'} - ${seats} chỗ</span>${mode!=='space'?`<small class="table-status ${reserved?'occupied':'empty'}">${reserved?'Đã đặt':'Trống'}</small>`:''}</${tag}>`}).join('')}</div></div></div></div>`}
function space(){shell(`<main class="page wrap"><div class="space-head"><h1 class="page-title">Không gian quán</h1><div class="floor-tabs">${[1,2,3].map(n=>`<button class="floor-tab ${state.floor===n?'active':''}" data-floor="${n}">TẦNG ${n}</button>`).join('')}</div></div>${floorMap()}</main>`,'space');bindFloorTabs()}
function bindFloorTabs(){document.querySelectorAll('[data-floor]').forEach(b=>b.onclick=()=>{state.floor=+b.dataset.floor;space()})}
function isReserved(id,date=state.date,start=state.start,end=state.end){
  const own=state.reservations.find(r=>r.id===state.editingId);
  return state.slots.some(r=>r.table===id&&r.date===date&&(!own||own.table!==r.table||own.date!==r.date||own.start!==r.start||own.end!==r.end)&&start<r.end&&end>r.start);
}
function timeOptions(){let a=[];for(let m=7*60+30;m<=21*60;m+=30){const h=Math.floor(m/60),mm=m%60;a.push(`${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`)}return a}
function booking(){shell(`<main class="page wrap"><h1 class="page-title">Đặt bàn</h1><section class="panel booking-panel"><div class="booking-fields">${calendarField("booking-date",state.date)}<div class="field time-field"><label for="booking-start">Giờ bắt đầu</label><select id="booking-start">${timeOptions().slice(0,-1).map(t=>`<option ${state.start===t?'selected':''} value="${t}">${t.replace(':',' : ')}</option>`).join('')}</select></div><div class="field time-field"><label for="booking-end">Giờ kết thúc</label><select id="booking-end">${timeOptions().slice(1).map(t=>`<option ${state.end===t?'selected':''} value="${t}">${t.replace(':',' : ')}</option>`).join('')}</select></div></div><div id="booking-error" class="error-text"></div><div id="booking-map" class="booking-map" style="display:none"></div><div class="btn-row"><button class="btn" id="cancel-booking">Huỷ</button><button class="btn primary" id="continue-booking">Xác nhận</button></div></section></main>`,'booking');bindBookingCalendar();$('#booking-start').onchange=e=>{state.start=e.target.value;resetBookingMap()};$('#booking-end').onchange=e=>{state.end=e.target.value;resetBookingMap()};$('#cancel-booking').onclick=()=>navigate('home');$('#continue-booking').onclick=showAvailableTables}
function calendarField(id,date){return `<div class="field date-field"><label id="${id}-label" for="${id}-toggle">Ngày</label><div class="booking-calendar"><input id="${id}" type="hidden" value="${esc(date)}"><button id="${id}-toggle" class="input calendar-toggle" type="button" aria-expanded="false" aria-controls="${id}-panel" aria-labelledby="${id}-label ${id}-text"><span id="${id}-text">${formatDate(date)}</span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M7 3v4m10-4v4M6 12h12M6 16h12m-8-6v9m4-9v9"/></svg></button><section id="${id}-panel" aria-label="Lịch chọn ngày" hidden></section></div></div>`}
function bindBookingCalendar(id="booking-date",onChange=()=>{
  $("#booking-error").textContent="";resetBookingMap();
}){
  const trigger=$('#'+id+'-toggle'),panel=$('#'+id+'-panel'),input=$('#'+id);
  let month;
  const close=()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false')};
  const paint=()=>{
    const [year,m]=month.split('-').map(Number);
    const days=new Date(Date.UTC(year,m,0)).getUTCDate(), today=minDate();
    panel.innerHTML=`<div class="booking-calendar-heading"><strong>T${m} ${year}</strong><div><button type="button" data-month="-1" aria-label="Tháng trước" ${month<=today.slice(0,7)?'disabled':''}>&lt;&lt;</button><button type="button" data-month="1" aria-label="Tháng sau">&gt;&gt;</button></div></div><div class="booking-calendar-days">${Array.from({length:days},(_,i)=>{
      const value=month+'-'+String(i+1).padStart(2,'0');
      return `<button type="button" data-date="${value}" aria-label="${formatDate(value)}" aria-pressed="${value===input.value}" ${value<today?'disabled':''}><span>${i+1}</span></button>`;
    }).join('')}</div>`;
  };
  trigger.onclick=()=>{
    if(!panel.hidden){close();return}
    month=(input.value||minDate()).slice(0,7);paint();panel.hidden=false;trigger.setAttribute('aria-expanded','true');
  };
  panel.onclick=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    if(button.dataset.month){
      const [year,m]=month.split('-').map(Number),step=Number(button.dataset.month);
      month=new Date(Date.UTC(year,m-1+step,1)).toISOString().slice(0,7);
      paint();
      const next=panel.querySelector('[data-month="'+step+'"]');
      if(next.disabled)panel.querySelector('[data-month="1"]').focus();else next.focus();
      return;
    }
    if(button.dataset.date){
      state.date=input.value=button.dataset.date;
      $('#'+id+'-text').textContent=formatDate(input.value);
      onChange();close();trigger.focus();
    }
  };
  trigger.closest('.booking-calendar').onkeydown=e=>{
    if(e.key==='Escape'&&!panel.hidden){e.preventDefault();close();trigger.focus()}
  };
}
document.addEventListener('click',e=>{
  const panel=$('.booking-calendar section:not([hidden])');
  if(panel&&!panel.hidden&&e.target.isConnected&&!e.target.closest('.booking-calendar')){
    panel.hidden=true;panel.parentElement.querySelector('.calendar-toggle').setAttribute('aria-expanded','false');
  }
});
function minDate(){return new Date(Date.now()+7*3600000).toISOString().slice(0,10)}
async function showAvailableTables(preferredFloor){const date=$('#booking-date').value,start=$('#booking-start').value,end=$('#booking-end').value;const error=$('#booking-error');if(!date){error.textContent='Vui lòng chọn ngày đặt bàn.';return}if(Date.parse(date+'T'+start+':00+07:00')<Date.now()+3600000){error.textContent='Thời gian bạn chọn không phù hợp. Vui lòng chọn lại!';return}if(end<=start||start<'07:30'||end>'21:00'){error.textContent='Thời gian bạn chọn không phù hợp. Vui lòng chọn lại!';return}try{await loadCatalog(date)}catch(e){problem(e);return}state.date=date;state.start=start;state.end=end;state.floor=[1,2,3].includes(preferredFloor)?preferredFloor:1;state.table=null;const map=$('#booking-map');map.style.display='block';map.innerHTML=`<div class="floor-tabs">${[1,2,3].map(n=>`<button class="floor-tab ${state.floor===n?'active':''}" data-floor="${n}">Tầng ${n}</button>`).join('')}</div><div id="booking-floor-map">${floorMap('booking')}</div><div class="error-text" id="table-error"></div>`;bindBookingMap();error.textContent='';map.scrollIntoView({behavior:'smooth',block:'nearest'})}
function startTimeMinutes(t){const [h,m]=t.split(':').map(Number);return h*60+m}
function resetBookingMap(){state.table=null;$('#booking-map').style.display='none';$('#continue-booking').onclick=showAvailableTables}
function bindBookingMap(){document.querySelectorAll('#booking-map [data-floor]').forEach(b=>b.onclick=()=>{state.floor=+b.dataset.floor;state.table=null;$('#continue-booking').onclick=()=>{$('#table-error').textContent='Vui lòng chọn một bàn.'};$('#booking-map .floor-tab.active')?.classList.remove('active');b.classList.add('active');$('#booking-floor-map').innerHTML=floorMap('booking');bindTableSelection()});bindTableSelection();}
function bindTableSelection(){document.querySelectorAll('#booking-floor-map [data-table]').forEach(b=>b.onclick=()=>{state.table={id:b.dataset.table,floor:state.floor,seats:floors[state.floor].tables.find(t=>t[0]===b.dataset.table)[1]};document.querySelectorAll('#booking-floor-map .table-card').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('#table-error').textContent='';let c=$('#continue-booking');c.textContent='Xác nhận';c.onclick=()=>navigate('guest');c.focus({preventScroll:true})})}
function guestForm(){if(!state.table)return navigate('booking');shell(`<main class="page wrap"><h1 class="page-title">Đặt bàn</h1><section class="panel booking-panel"><p class="booking-summary">Tầng ${state.table.floor} - Bàn ${state.table.id}, ${state.start} - ${state.end}, ngày ${formatDate(state.date)}</p><form id="guest-form" class="guest-form"><div class="guest-grid"><div class="field wide"><label>Tên <b class="required">*</b></label><input class="input" name="name" value="${esc(state.guest.name)}" maxlength="50" required></div><div class="field"><label>Số điện thoại <b class="required">*</b></label><input class="input" name="phone" inputmode="numeric" maxlength="10" value="${esc(state.guest.phone)}" required></div><div class="field"><label>Số lượng khách</label><input class="input" name="count" type="number" min="1" max="${state.table.seats}" value="${esc(state.guest.count)}" required></div><div class="field wide"><label>Ghi chú (không bắt buộc)</label><textarea class="input" name="note">${esc(state.guest.note)}</textarea><div id="guest-error" class="error-text" role="alert"></div></div></div></form><div class="btn-row"><button class="btn" id="back-to-booking">Huỷ</button><button class="btn primary" id="guest-next">Xác nhận</button></div></section></main>`,'booking');$('#back-to-booking').onclick=()=>navigate('booking');$('#guest-next').onclick=()=>{const f=$('#guest-form'),fd=new FormData(f);const name=String(fd.get('name')||'').trim(),phone=String(fd.get('phone')||'').trim(),count=Number(fd.get('count'));const invalidName=!/^[\p{L}\p{M} ]{2,50}$/u.test(name);
const invalidPhone=!/^0[35789]\d{8}$/.test(phone);
const invalidCount=!Number.isInteger(count)||count<1||count>state.table.seats;
const invalidIdentity=[invalidName&&'Tên',invalidPhone&&'Số điện thoại'].filter(Boolean);
const error=invalidIdentity.length?invalidIdentity.join('/')+' không hợp lệ. Vui lòng kiểm tra và nhập lại!':
  count>state.table.seats?'Số lượng khách vượt quá sức chứa của bàn. Vui lòng chọn lại!':
  invalidCount?'Số lượng khách không hợp lệ. Vui lòng nhập lại!':'';
for(const [field,invalid] of [['name',invalidName],['phone',invalidPhone],['count',invalidCount]]){
  const input=f.elements[field];
  input.setAttribute('aria-describedby','guest-error');
  if(invalid)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
}
$('#guest-error').textContent=error;
if(error)return;state.guest={name,phone,count,note:String(fd.get('note')||'')};navigate('consent')}}
function consent(){shell(`<main class="page wrap"><h1 class="page-title">Đặt bàn</h1><section class="panel consent-panel"><h2>Bạn có muốn đặt kèm nước và bánh không?</h2><p>Đặt trước là tùy chọn, quán sẽ chuẩn bị sẵn khi bạn đến. Thanh toán tại quán.</p><button class="btn primary" id="with-menu">Có</button> <button class="btn" id="without-menu">Không</button> <button class="btn" id="consent-back">Quay lại</button></section></main>`,'booking');$('#with-menu').onclick=()=>navigate('menu');$('#without-menu').onclick=()=>{state.cart={};navigate('review')};$('#consent-back').onclick=()=>navigate('guest')}
function menuPage(){const category=(title,key)=>`<section class="menu-column"><h2>${title}</h2>${menuData[key].map(([name,price,id])=>{const k=id,v=state.cart[k]||{};return `<div class="menu-item"><div><strong>${esc(name)}</strong><span>${money(price)}</span></div><input aria-label="Số lượng ${esc(name)}" type="number" min="0" max="20" value="${v.qty||0}" data-qty="${k}"><input aria-label="Ghi chú ${esc(name)}" type="text" placeholder="Ghi chú" value="${esc(v.note||'')}" data-note="${k}"></div>`}).join('')}</section>`;shell(`<main class="page wrap"><h1 class="page-title">Đặt nước và bánh</h1><div class="menu-columns">${category('Nước uống','drinks')}${category('Bánh','cakes')}</div><div class="total">Tạm tính: <strong id="menu-total">${money(cartTotal())}</strong></div><div class="btn-row"><button class="btn" id="menu-cancel">Huỷ</button><button class="btn primary" id="menu-confirm">Xác nhận</button></div></main>`,'booking');document.querySelectorAll('[data-qty]').forEach(e=>e.oninput=()=>{const k=e.dataset.qty;state.cart[k]??={};state.cart[k].qty=Math.max(0,Math.min(20,Number.parseInt(e.value,10)||0));e.value=state.cart[k].qty;$('#menu-total').textContent=money(cartTotal())});document.querySelectorAll('[data-note]').forEach(e=>e.oninput=()=>{const k=e.dataset.note;state.cart[k]??={};state.cart[k].note=e.value});$('#menu-cancel').onclick=()=>navigate('consent');$('#menu-confirm').onclick=()=>navigate('review')}
function cartLines(){return Object.values(menuData).flat().flatMap(([name,price,id])=>{const item=state.cart[id];return Number.isInteger(item?.qty)&&item.qty>0?[{id,name,price,qty:Math.min(20,item.qty),note:item.note||''}]:[]})}
function cartTotal(){return cartLines().reduce((s,i)=>s+i.price*i.qty,0)}function money(n){return new Intl.NumberFormat('vi-VN').format(n)+'đ'}
function review(){shell(`<main class="page wrap"><h1 class="page-title">Xác nhận đặt bàn</h1><section class="panel review-card"><p class="review-line"><strong>${esc(state.guest.name)}</strong> · ${state.guest.count} người</p><p class="review-line">Tầng ${state.table.floor}, bàn ${state.table.id}</p><p class="review-line">${formatDate(state.date)} · ${state.start} - ${state.end}</p>${cartLines().length?`<h2 class="order-heading">Nước và bánh</h2>${cartLines().map(i=>`<div class="order-row"><span>${esc(i.name)} x${i.qty}${i.note?` · ${esc(i.note)}`:''}</span><strong>${money(i.price*i.qty)}</strong></div>`).join('')}<p class="total">Tạm tính: <strong>${money(cartTotal())}</strong></p>`:''}<div class="btn-row"><button class="btn" id="review-back">Quay lại</button>${cartLines().length?'<button class="btn" id="edit-menu">Sửa món</button>':''}<button class="btn primary" id="confirm-reservation">Xác nhận đặt bàn</button></div></section></main>`,'booking');$('#review-back').onclick=async()=>{const floor=state.table.floor;await navigate('booking');await showAvailableTables(floor)};$('#edit-menu')?.addEventListener('click',()=>navigate('menu'));$('#confirm-reservation').onclick=createReservation;$('#confirm-reservation').focus({preventScroll:true})}
async function createReservation(){
  const button=$('#confirm-reservation');button.disabled=true;
  try{
    const {date,start,end,table,guest}=state;
    state.currentReservation=await bookingApi('create',{...guest,date,start,end,table:table.id,items:cartLines().map(({id,qty,note})=>({id,qty,note}))});
    state.lookupPhone=state.currentReservation.phone;state.lookupCode=state.currentReservation.id;
    rememberBooking(state.lookupPhone,state.lookupCode);
    state.cart={};
    navigate('success');
  }catch(error){problem(error)}finally{button.disabled=false}
}
function reminderPreview(reservation) {
  const appointment=Date.parse(reservation.date+'T'+reservation.start+':00+07:00');
  const localReminder=new Date(appointment+7*3600000-30*60000).toISOString();
  const date=formatDate(localReminder.slice(0,10)), time=localReminder.slice(11,16);
  return '<section class="success-card booking-reminder" aria-labelledby="reminder-heading">'+
    '<h2 id="reminder-heading">Nhắc lịch qua Zalo</h2>'+
    '<p><strong>Giờ nhắc dự kiến</strong> '+time+' ngày '+date+'</p>'+
    '<p>Kate Coffee xin nhắc bạn có lịch đặt bàn vào lúc <strong>'+esc(reservation.start)+', ngày '+formatDate(reservation.date)+
    '</strong>, tại <strong>Tầng '+esc(reservation.floor)+' – Bàn '+esc(reservation.table)+'</strong>.<br>'+
    'Mã đặt bàn: <strong>'+esc(reservation.id)+'</strong>.<br>Rất mong được đón tiếp bạn! ❤️</p></section>';
}
function success(){const r=state.currentReservation;if(!r)return navigate('home');shell(`<main class="page wrap success-page"><h1 class="page-title">Đặt bàn thành công</h1><p class="booking-hold-note">Quán giữ bàn đến 30 phút sau giờ hẹn.</p><section class="success-card"><span class="muted">Mã đặt bàn:</span><div class="success-id">${r.id}</div><span class="success-badge">Đặt bàn thành công</span><p class="review-line"><strong>${esc(r.name)}</strong> · ${r.count} người</p><p class="review-line">Tầng ${r.floor}, bàn ${r.table}</p><p class="review-line">${formatDate(r.date)} · ${r.start} - ${r.end}</p>${r.items.length?`<p>${r.items.map(i=>`${esc(i.name)} ×${i.qty}`).join(', ')} · tạm tính ${money(r.total)}</p>`:''}</section>${reminderPreview(r)}<div class="success-toast">Đặt bàn thành công!</div></main>`,'booking')}
function rememberedBooking(phone){
  try{return sessionStorage.getItem('kate-booking:'+phone)||''}catch{return ''}
}
function rememberBooking(phone,id){
  try{sessionStorage.setItem('kate-booking:'+phone,id)}catch{}
}
function lookup(){
  shell(`<main class="page lookup-page"><h1 class="page-title">Tra cứu thông tin đặt bàn</h1><form class="lookup-form" novalidate><div class="field"><label for="lookup-phone"><strong>Số điện thoại <b class="required">*</b></strong></label><input id="lookup-phone" class="input" type="tel" autocomplete="tel" inputmode="numeric" required value="${esc(state.lookupPhone)}" aria-describedby="lookup-error"></div><button class="btn primary small" id="lookup-submit">Tra cứu</button><div id="lookup-error" class="error-text" role="alert"></div></form><div id="lookup-results" aria-live="polite"></div></main>`,'lookup');
  $('.lookup-form').onsubmit=e=>{e.preventDefault();state.lookupCode='';const phone=$('#lookup-phone').value.trim();doLookup(rememberedBooking(phone),true)};
  if(state.lookupPhone)doLookup(state.lookupCode||rememberedBooking(state.lookupPhone),true);
}
async function doLookup(id="",automatic=false){
  const input=$('#lookup-phone'),phone=input.value.trim();
  const err=$('#lookup-error'),results=$('#lookup-results'),button=$('#lookup-submit');
  err.textContent='';results.innerHTML='';state.reservations=[];
  state.lookupPhone=phone;
  if(!phone||!/^0[35789]\d{8}$/.test(phone)){
    err.textContent=phone?'Số điện thoại không hợp lệ, vui lòng nhập lại!':'Vui lòng nhập số điện thoại!';
    input.setAttribute('aria-invalid','true');return;
  }
  input.removeAttribute('aria-invalid');
  button.disabled=true;
  try{
    const orders=await bookingApi('lookup',id?{phone,id}:{phone});
    if(!results.isConnected||input.value.trim()!==phone)return;
    if(!id&&orders.length){renderLookupSummary(results,orders);return}
    state.reservations=orders;
    state.lookupCode=id;
    if(id&&orders.length)rememberBooking(phone,orders[0].id);
    if(!orders.length){
      results.innerHTML='<p class="lookup-empty">Không có thông tin đặt bàn!</p>';return;
    }
    renderLookupResults(results);
  }catch(e){
    if(automatic&&id&&e.status===404&&results.isConnected&&input.value.trim()===phone){
      try{sessionStorage.removeItem('kate-booking:'+phone)}catch{}
      await doLookup();
    }else err.textContent=e.message;
  }finally{button.disabled=false}
}
function renderLookupSummary(results,orders){
  results.innerHTML=orders.map(o=>{
    const editable=o.status==='Đã đặt'&&Date.parse(o.date+'T'+o.start+':00+07:00')>Date.now();
    return `<article class="reservation-card"><span class="muted">Mã đặt bàn:</span><div class="reservation-heading"><strong class="reservation-id">${esc(o.codeHint)}</strong><span class="status ${o.status==='Đã hủy'?'cancelled':''}">${esc(o.status)}</span></div><dl class="reservation-details"><div><dt>Số điện thoại</dt><dd>${esc(state.lookupPhone)}</dd></div><div><dt>Ngày, giờ</dt><dd>${formatDate(o.date)}, ${o.start} - ${o.end}</dd></div><div><dt>Vị trí</dt><dd>${o.floor?'Tầng '+o.floor+' - ':''}Bàn ${esc(o.table)}</dd></div><div><dt>Số lượng khách</dt><dd>${esc(o.count)}</dd></div></dl>${editable?'<div class="lookup-actions"><button class="btn primary small" data-verify="change">Đổi lịch</button><button class="btn small" data-verify="cancel">Huỷ lịch</button></div>':''}</article>`;
  }).join('');
  for(const button of results.querySelectorAll('[data-verify]')){
    const order=orders[Array.from(results.children).indexOf(button.closest('article'))];
    button.onclick=()=>verifyLookupOrder(button.dataset.verify,order);
  }
}
function verifyLookupOrder(action,summary){
  const phone=state.lookupPhone;
  showModal(action==='cancel'?'Huỷ lịch đặt bàn':action==='change'?'Đổi lịch':'Xem chi tiết đặt bàn','Nhập mã đặt bàn để xác nhận lịch bạn muốn thao tác.',undefined,true);
  const modal=$('.modal'), confirm=$('#modal-ok');
  modal.querySelector('.modal-actions').insertAdjacentHTML('beforebegin','<label class="lookup-code-label" for="verify-code">Mã đặt bàn</label><input class="input" id="verify-code" maxlength="32" autocomplete="off"><p id="verify-error" role="alert"></p>');
  const input=modal.querySelector('#verify-code'),error=modal.querySelector('#verify-error');
  input.focus();
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!e.repeat&&!confirm.disabled)confirm.click()}};
  confirm.onclick=async()=>{
    const id=input.value.trim();
    if(!id){error.textContent='Vui lòng nhập mã đặt bàn!';return}
    confirm.disabled=true;error.textContent='';
    try{
      const [order]=await bookingApi('lookup',{phone,id});
      if(!modal.isConnected)return;
      if(!order||['date','start','end','floor','table'].some(key=>order[key]!==summary[key])){
        error.textContent='Mã đặt bàn không khớp với lịch đã chọn.';return;
      }
      $('#modal-root').innerHTML='';
      state.reservations=[order];state.lookupCode=order.id;rememberBooking(phone,order.id);
      renderLookupResults($('#lookup-results'));
      if(action==='cancel')confirmCancel(order.id);else if(action==='change')beginReschedule(order.id);
    }catch(e){error.textContent=e.status===404?'Mã đặt bàn không khớp với lịch đã chọn.':e.message}
    finally{confirm.disabled=false}
  };
}
function renderLookupResults(results){
  results.innerHTML=state.reservations.map(reservationCard).join('');
  for(const button of results.querySelectorAll('[data-cancel]'))button.onclick=()=>confirmCancel(button.dataset.cancel);
  for(const button of results.querySelectorAll('[data-reschedule]'))button.onclick=()=>beginReschedule(button.dataset.reschedule);
}
function reservationCard(r){
  const items=r.items.length?r.items.map(i=>esc(i.name)+' ×'+i.qty).join(', ')+' · tạm tính '+money(r.total):'Không đặt món';
  const rows=[['Tên',esc(r.name)],['Số điện thoại',esc(r.phone)],['Ngày, giờ',formatDate(r.date)+', '+r.start+' - '+r.end],['Vị trí','Tầng '+r.floor+' - Bàn '+esc(r.table)],['Số lượng khách',r.count],['Nước, bánh',items]];
  const editable=r.status==='Đã đặt'&&Date.parse(r.date+'T'+r.start+':00+07:00')>Date.now();
  return `<article class="reservation-card"><span class="muted">Mã đặt bàn:</span><div class="reservation-heading"><div class="reservation-id">${esc(r.id)}</div><span class="status ${r.status==='Đã hủy'?'cancelled':''}">${r.status}</span></div><dl class="reservation-details">${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>${editable?`<div class="lookup-actions"><button class="btn primary small" data-reschedule="${esc(r.id)}">Đổi lịch</button><button class="btn small" data-cancel="${esc(r.id)}">Huỷ lịch</button></div>`:''}</article>`;
}
function updateLookupOrder(updated){
  state.reservations=state.reservations.map(r=>r.id===updated.id?updated:r);
  const results=$('#lookup-results');
  if(results)renderLookupResults(results);
}
let cancelling=false;
function confirmCancel(id){
  const order=state.reservations.find(r=>r.id===id);
  if(!order||cancelling)return;
  showModal('Huỷ lịch đặt bàn','Bạn chắc chắn muốn huỷ đặt bàn?',async()=>{
    cancelling=true;
    try{
      const updated=await bookingApi('cancel',{id,phone:order.phone});
      if(state.page==='lookup'&&state.lookupPhone===order.phone){
        updateLookupOrder(updated);toast('Huỷ bàn thành công!');
      }
    }catch(error){showModal('Lỗi',error.status===409?error.message:'Lỗi hệ thống, vui lòng thử lại!')}
    finally{cancelling=false}
  },true);
}
function beginReschedule(id){
  const r=state.reservations.find(x=>x.id===id);
  if(!r)return;
  state.editingId=id;state.date=r.date;state.start=r.start;state.end=r.end;
  state.floor=r.floor;state.table=null;state.rescheduleStep='time';
  state.page='reschedule';reschedule();
}
function reschedule(){
  const r=state.reservations.find(x=>x.id===state.editingId);
  if(!r){navigate('lookup');return}
  if(state.rescheduleStep==='summary'){
    shell(`<main class="page wrap reschedule-page"><h1 class="page-title">Xác nhận đổi lịch</h1><section class="panel review-card reschedule-review"><p class="muted">Mã đặt bàn:</p><h2 class="reservation-id">${esc(r.id)}</h2><p class="review-line"><strong>${esc(r.name)}</strong> · ${esc(r.phone)}</p><p class="review-line">Tầng ${state.table.floor}, bàn ${esc(state.table.id)}</p><p class="review-line">${formatDate(state.date)} · ${state.start} - ${state.end}</p><div class="btn-row"><button class="btn" id="summary-cancel">Huỷ</button><button class="btn primary" id="confirm-reschedule">Xác nhận</button></div></section></main>`,'lookup');
    $('#confirm-reschedule').focus({preventScroll:true});
    $('#summary-cancel').onclick=()=>navigate('lookup');
    $('#confirm-reschedule').onclick=async e=>{
      const button=e.currentTarget;button.disabled=true;
      try{
        const updated=await bookingApi('reschedule',{id:r.id,phone:r.phone,date:state.date,start:state.start,end:state.end,table:state.table.id});
        if(!button.isConnected)return;
        updateLookupOrder(updated);state.lookupPhone=r.phone;
        await navigate('lookup');toast('Đổi lịch thành công!');
      }catch(error){
        if(!button.isConnected)return;
        showModal('Lỗi',error.status===400||error.status===409?error.message:'Không thể đổi lịch do lỗi hệ thống. Vui lòng thử lại sau!');
      }finally{button.disabled=false}
    };
    return;
  }
  shell(`<main class="page wrap reschedule-page"><h1 class="page-title">Đổi lịch</h1><section class="panel booking-panel"><div class="booking-fields">${calendarField('new-date',state.date)}<div class="field time-field"><label for="new-start">Giờ bắt đầu</label><select id="new-start">${timeOptions().slice(0,-1).map(t=>`<option ${state.start===t?'selected':''}>${t}</option>`).join('')}</select></div><div class="field time-field"><label for="new-end">Giờ kết thúc</label><select id="new-end">${timeOptions().slice(1).map(t=>`<option ${state.end===t?'selected':''}>${t}</option>`).join('')}</select></div></div><div id="reschedule-error" class="error-text" role="alert"></div><div id="reschedule-map" class="booking-map" hidden><div class="floor-tabs">${[1,2,3].map(n=>`<button class="floor-tab ${state.floor===n?'active':''}" data-res-floor="${n}">Tầng ${n}</button>`).join('')}</div><div id="reschedule-floor-map"></div></div><div class="btn-row"><button class="btn" id="reschedule-cancel">Huỷ</button><button class="btn primary" id="reschedule-confirm">Xác nhận</button></div></section></main>`,'lookup');
  const map=$('#reschedule-map'),err=$('#reschedule-error'),confirm=$('#reschedule-confirm');
  let version=0;
  const reset=()=>{version++;state.table=null;map.hidden=true;err.textContent='';confirm.disabled=false};
  bindBookingCalendar('new-date',reset);
  $('#new-start').onchange=reset;$('#new-end').onchange=reset;
  $('#reschedule-cancel').onclick=()=>navigate('lookup');
  const paint=()=>{
    const target=$('#reschedule-floor-map');
    target.innerHTML=floorMap('reschedule');
    for(const button of target.querySelectorAll('[data-table]'))button.onclick=()=>{
      const id=button.dataset.table;
      state.table={id,floor:state.floor,seats:floors[state.floor].tables.find(t=>t[0]===id)[1]};
      for(const card of target.querySelectorAll('[data-table]'))card.classList.toggle('selected',card===button);
      err.textContent='';
      confirm.focus({preventScroll:true});
    };
  };
  for(const tab of map.querySelectorAll('[data-res-floor]'))tab.onclick=()=>{
    state.floor=Number(tab.dataset.resFloor);state.table=null;
    for(const other of map.querySelectorAll('[data-res-floor]'))other.classList.toggle('active',other===tab);
    paint();
  };
  confirm.onclick=async()=>{
    const date=$('#new-date').value,start=$('#new-start').value,end=$('#new-end').value;
    err.textContent='';
    if(!date||Date.parse(date+'T'+start+':00+07:00')<Date.now()+3600000||end<=start||start<'07:30'||end>'21:00'){
      err.textContent='Thời gian bạn chọn không phù hợp. Vui lòng chọn lại!';return;
    }
    if(!map.hidden){
      if(!state.table){err.textContent='Vui lòng chọn một bàn.';return}
      if(r.count>state.table.seats){err.textContent='Số lượng khách vượt quá sức chứa của bàn. Vui lòng chọn lại!';return}
      state.rescheduleStep='summary';reschedule();return;
    }
    const request=++version;confirm.disabled=true;
    try{
      await loadCatalog(date);
      if(request!==version||!map.isConnected)return;
      Object.assign(state,{date,start,end});map.hidden=false;paint();
    }catch(error){if(request===version&&map.isConnected)showModal('Lỗi','Không thể tải sơ đồ bàn. Vui lòng thử lại sau!')}
    finally{if(request===version)confirm.disabled=false}
  };
}
function contact(){shell(`<main class="page wrap"><h1 class="page-title">Liên hệ</h1><section class="contact-box"><div>${icon('pin')}<span>Địa chỉ: K92/1 Trần Văn Dư, Ngũ Hành Sơn, Đà Nẵng</span></div><div>${icon('phone')}<span>Điện thoại: 033 674 6622</span></div><div>${icon('clock')}<span>Giờ mở cửa: 07:30 – 21:00</span></div></section><section class="contact-box social-box"><strong>Theo dõi Kate Coffee:</strong><div><a class="btn primary" href="https://www.tiktok.com/@kate.coffee.tea?_r=1&_t=ZS-9BHwjEtCkiM" target="_blank" rel="noopener noreferrer">${icon('tiktok')}TikTok</a><a class="btn primary" href="https://www.instagram.com/katecoffeetea?xtok=MXMxY2dndGIxM2VvcA==" target="_blank" rel="noopener noreferrer">${icon('instagram')}Instagram</a><a class="btn primary" href="https://www.facebook.com/share/1MgcCQNeNL/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer">${icon('facebook')}Fanpage</a></div></section></main>`,'contact')}
function formatDate(s){if(!s)return '';const [y,m,d]=s.split('-');return `${d}/${m}/${y}`}
function showModal(title,message,onConfirm,confirmPair=false){$('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p>${esc(message)}</p><div class="modal-actions">${confirmPair?'<button class="btn small" id="modal-cancel">Huỷ</button>':''}<button class="btn primary small" id="modal-ok">${confirmPair?'Xác nhận':'OK'}</button></div></section></div>`;$('#modal-ok').onclick=()=>{const fn=onConfirm;$('#modal-root').innerHTML='';fn?.()};$('#modal-cancel')?.addEventListener('click',()=>$('#modal-root').innerHTML='');$('.modal-backdrop').onclick=e=>{if(e.target.classList.contains('modal-backdrop'))$('#modal-root').innerHTML=''};$(confirmPair?'#modal-cancel':'#modal-ok')?.focus({preventScroll:true})}
let toastTimer;function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.repeat&&e.target.closest('button')){e.preventDefault();return}
  if(e.key!=='Enter'||e.defaultPrevented||e.isComposing||e.keyCode===229||
     e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!(e.target instanceof HTMLInputElement)||
     e.target.type==='hidden'||e.target.closest('#modal-root'))return;
  const action={booking:'#continue-booking',guest:'#guest-next',menu:'#menu-confirm'}[state.page];
  const button=action&&$(action);
  if(!button)return;
  e.preventDefault();
  if(!e.repeat&&!button.disabled)button.click();
});
if(location.protocol==='file:'){
  app.innerHTML='<main class="page wrap"><h1 class="page-title">Kate Coffee</h1><section class="panel"><p>Hãy chạy START.cmd trong thư mục KateCoffee-LienThong, rồi mở trang đặt bàn qua máy chủ.</p><a class="btn primary" href="http://127.0.0.1:4175/">Mở trang đặt bàn</a></section></main>';
}else{
  render();
}

let refreshingSpace=false;
async function refreshSpace(){
  if(document.hidden||state.page!=='space'||refreshingSpace)return;
  refreshingSpace=true;
  const floor=state.floor, before=JSON.stringify(floors[floor].tables);
  try{
    await loadCatalog();
    if(state.page!=='space'||state.floor!==floor||before===JSON.stringify(floors[floor].tables))return;
    const current=$('.space-view .table-map'), next=document.createElement('div');
    next.innerHTML=floorMap();
    const replacement=next.querySelector('.table-map');
    if(current&&replacement)current.replaceWith(replacement);
  }catch{ /* The next refresh retries. */ }
  finally{refreshingSpace=false}
}
if(location.protocol!=='file:'){
  setInterval(refreshSpace,3000);
  document.addEventListener('visibilitychange',refreshSpace);
}
