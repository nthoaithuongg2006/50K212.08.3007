import {deskLayout} from './floor-layout.mjs';

const hour=3600000;
const parse=(d,t)=>Date.parse(d+'T'+t+':00+07:00');
const day=t=>new Date(t+7*hour).toISOString().slice(0,10);
const clock=t=>new Date(t+7*hour).toISOString().slice(11,16);
const validPhone=p=>typeof p==='string'&&/^0[35789]\d{8}$/.test(p);
const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const statuses={booked:'Đã đặt',arrived:'Đã đến',cancelled:'Đã hủy'};
function bookingCode(orders,floor,start) {
  const prefix=['A','B','C'][floor-1]+day(start).replaceAll('-','');
  let serial=1;
  for(const {id} of orders)if(id.startsWith(prefix)&&/^\d{3,}$/.test(id.slice(prefix.length)))serial=Math.max(serial,Number(id.slice(prefix.length))+1);
  return prefix+String(serial).padStart(3,'0');
}
export function normalizeBookingCodes(data) {
  for(const order of data.orders) {
    if(!/^K[A-F0-9]{12}$/.test(order.id))continue;
    const floor=order.floor||data.tables.find(t=>t.id===order.table)?.floor||'ABC'.indexOf(order.table[0])+1;
    if(![1,2,3].includes(floor))continue;
    order.previousId=order.id;
    order.id=bookingCode(data.orders,floor,order.start);
    for(const table of data.tables)if(table.active?.order===order.previousId)table.active.order=order.id;
  }
}
function out(o,data) {
  return {id:o.id,name:o.name,phone:o.phone,count:o.guests,note:o.note||'',date:day(o.start),start:clock(o.start),end:clock(o.end),
    floor:o.floor||data.tables.find(t=>t.id===o.table)?.floor,table:o.table,items:o.items,total:o.items.reduce((sum,i)=>sum+(i.price||0)*i.qty,0),status:statuses[o.status]};
}
function schedule(data,input,guests,fail,except) {
  const {date,start,end,table}=input;
  const t=data.tables.find(t=>t.id===table);
  if(!t||!Number.isInteger(guests)||guests<1||guests>t.seats)fail(400,'Số khách hoặc bàn không hợp lệ.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:(00|30)$/.test(start)||!/^\d{2}:(00|30)$/.test(end))fail(400,'Ngày giờ không hợp lệ.');
  const from=parse(date,start),to=parse(date,end);
  if(!Number.isFinite(from)||!Number.isFinite(to)||day(from)!==date||start<'07:30'||end>'21:00'||from>=to||from<Date.now()+hour)
    fail(400,'Thời gian bạn chọn không phù hợp. Vui lòng chọn lại!');
  if(data.orders.some(o=>o.id!==except&&o.table===table&&o.status==='booked'&&from<o.end&&to>o.start))
    fail(409,'Bàn vừa được khách khác đặt. Vui lòng chọn lại bàn.');
  if(t.active&&(t.active.order?data.orders.find(o=>o.id===t.active.order)?.end||Date.now()+hour:Math.max(Date.now()+hour,t.active.since+2*hour))>from)
    fail(409,'Bàn đang sử dụng trong khung giờ này.');
  return {start:from,end:to,table,floor:t.floor};
}
export function publicCatalog(data,date) {
  const now=Date.now();
  const reservations=data.orders.filter(o=>o.status==='booked'&&day(o.start)===date).map(o=>({table:o.table,date,start:clock(o.start),end:clock(o.end)}));
  for(const t of data.tables.filter(t=>t.active&&date===day(now))){
    const until=t.active.order?data.orders.find(o=>o.id===t.active.order)?.end||now+hour:Math.max(now+hour,t.active.since+2*hour);
    if(until>now)reservations.push({table:t.id,date,start:clock(now),end:day(until)===date?clock(until):'24:00'});
  }
  return {tables:[1,2,3].flatMap(floor=>data.tables.filter(t=>t.floor===floor).map((t,index)=>({id:t.id,floor,seats:t.seats,type:t.type,layout:deskLayout(t,floor,index)}))),menu:data.menu,reservations};
}
export function customerAction(data,action,body,fail) {
  const phone=body.phone;
  if(!validPhone(phone))fail(400,'Số điện thoại không hợp lệ.');
  if(action==='create'){
    const name=text(body.name,50);
    if(!/^[\p{L}\p{M} ]{2,50}$/u.test(name))fail(400,'Tên phải có từ 2 đến 50 ký tự.');
    const fields=schedule(data,body,body.count,fail);
    if(!Array.isArray(body.items)||body.items.length>100)fail(400,'Danh sách món không hợp lệ.');
    const seen=new Set();
    const items=body.items.map(item=>{
      const product=data.menu.find(m=>m.id===item?.id);
      if(!product||seen.has(product.id)||!Number.isInteger(item.qty)||item.qty<1||item.qty>20)
        fail(400,'Menu đã thay đổi hoặc số lượng món không hợp lệ. Vui lòng chọn lại.');
      seen.add(product.id);
      return {name:product.name,price:product.price,qty:item.qty,note:text(item.note,180)};
    });
    const id=bookingCode(data.orders,fields.floor,fields.start);
    const order={id,name,phone,guests:body.count,note:text(body.note,500),...fields,items,status:'booked'};
    data.orders.push(order);
    return out(order,data);
  }
  const id=text(body.id,32).toUpperCase();
  const lookupDay=day(Date.now());
  if(action==='lookup'&&body.list===true&&Array.isArray(body.codes)){
    const codes=new Set(body.codes.map(code=>text(code,32).toUpperCase()).filter(Boolean));
    const matches=data.orders.filter(o=>o.phone===phone&&o.status==='booked');
    const exact=id&&data.orders.find(o=>o.phone===phone&&o.status==='booked'&&(o.id===id||o.previousId===id));
    if(body.includeSummaries===true)return matches.sort((a,b)=>b.start-a.start).map(o=>{
      const details=out(o,data);
      if(codes.has(o.id)||codes.has(o.previousId))return details;
      const {date,start,end,floor,table,count,status}=details;
      return {date,start,end,floor,table,count,status};
    });
    const verified=matches.filter(o=>codes.has(o.id)||codes.has(o.previousId));
    const remaining=matches.length-verified.length;
    if(exact&&!verified.includes(exact))verified.push(exact);
    const orders=verified.sort((a,b)=>b.start-a.start).map(o=>out(o,data));
    return body.includeCount===true?{orders,remaining}:orders;
  }
  if(action==='lookup'&&(!id||body.list===true))return data.orders.filter(o=>o.phone===phone&&o.status==='booked'&&day(o.start)===lookupDay)
    .sort((a,b)=>b.start-a.start).map(o=>(id&&(o.id===id||o.previousId===id))?out(o,data):({
      date:day(o.start),start:clock(o.start),end:clock(o.end),
      floor:o.floor||data.tables.find(t=>t.id===o.table)?.floor,table:o.table,
      count:o.guests,status:statuses[o.status]
    }));
  if(!id)fail(400,'Vui lòng nhập mã đặt bàn.');
  const order=data.orders.find(o=>(o.id===id||o.previousId===id)&&o.phone===phone);
  if(!order)fail(404,'Không tìm thấy đơn phù hợp với mã đặt bàn và số điện thoại.');
  if(action==='lookup')return [out(order,data)];
  if(order.status!=='booked'||order.start<=Date.now())fail(409,'Đơn đã qua giờ hẹn hoặc không còn chờ khách.');
  if(action==='cancel')order.status='cancelled';
  else if(action==='reschedule')Object.assign(order,schedule(data,body,order.guests,fail,id));
  else fail(404,'Không tìm thấy thao tác.');
  return out(order,data);
}
