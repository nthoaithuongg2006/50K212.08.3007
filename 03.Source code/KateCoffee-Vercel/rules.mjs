const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
function value(v,max=80) {if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail(400,'Vui lòng nhập đầy đủ thông tin hợp lệ.');return v.trim()}
export function edit(data,user,body) {
  const {action,id}=body;
  const {tables,menu,orders}=data;
  const order=orders.find(x=>x.id===id), table=tables.find(x=>x.id===id), item=menu.find(x=>x.id===id);
  const activeOrder=(tableId,now,except)=>orders.some(o=>o.id!==except&&o.table===tableId&&o.status==='booked'&&o.start<=now&&o.end>now);
  const now=Date.now();
  if(action==='arrive'||action==='cancel') {
    if(order?.status!=='booked')fail(409,'Đơn không còn ở trạng thái chờ khách.');
    const localDay=time=>new Date(time+7*60*60000).toISOString().slice(0,10);
    if(localDay(order.start)!==localDay(now))fail(409,'Chỉ thao tác với đơn có lịch hẹn hôm nay.');
    if(action==='cancel') {
      if(now-order.start<=30*60000)fail(409,'Chỉ hủy khi khách chưa đến và đã quá 30 phút kể từ giờ hẹn.');
      order.status='cancelled'; return 'Đã hủy đơn đặt bàn.';
    }
    const target=tables.find(x=>x.id===order.table);
    if(!target||target.active||activeOrder(target.id,now,order.id))fail(409,'Bàn hiện không khả dụng.');
    order.status='arrived';
    target.active={source:'Đơn đặt trước',since:now,by:user.name,order:id};
    return 'Đã xác nhận khách đến.';
  }
  if(action==='walkin') {
    if(!table||table.active||activeOrder(id,now))fail(409,'Bàn không còn trống. Vui lòng chọn bàn khác.');
    if(typeof body.note!=='string'||body.note.trim().length>500)fail(400,'Ghi chú tối đa 500 ký tự.');
    table.active={source:'Khách vãng lai',note:body.note.trim()||'Khách vãng lai',since:now,by:user.name};
    return 'Tiếp nhận khách vãng lai thành công.';
  }
  if(action==='return') {
    if(!table?.active)fail(409,'Bàn chưa có khách sử dụng.');
    table.active=null;return 'Trả bàn thành công.';
  }
  if(user.role!=='owner')fail(403,'Chức năng dành cho chủ quán.');
  if(action==='saveTable') {
    const code=value(body.code,7).toUpperCase(), floor=Number(body.floor), seats=Number(body.seats);
    const layout=body.layout;
    if(layout!==undefined&&(!layout||!['x','y','w','h'].every(key=>Number.isInteger(layout[key]))||
      layout.x<0||layout.y<0||layout.y>80||layout.w<3||layout.x+layout.w>24||layout.h<5||layout.h>16))
      fail(400,'Vị trí hoặc kích thước bàn không hợp lệ.');
    if(!/^[A-Z][A-Z0-9]*$/.test(code)||![1,2,3].includes(floor)||!Number.isInteger(seats)||seats<1||seats>50||!['Bàn nhỏ','Bàn vừa','Bàn lớn'].includes(body.type))fail(400,'Thông tin bàn không hợp lệ.');
    const prefix='ABC'[floor-1];
    if(!code.startsWith(prefix))fail(400,'Thông tin không hợp lệ. Vui lòng nhập lại!');
    if(tables.some(t=>t.id===code&&t!==table))fail(409,'Mã bàn đã tồn tại.');
    if(id&&!table)fail(404,'Không tìm thấy bàn.');
    if(table) {
      const pending=orders.filter(o=>o.table===id&&o.status==='booked');
      if(pending.some(o=>o.guests>seats))fail(409,'Sức chứa mới nhỏ hơn số khách của đơn đang chờ.');
      for(const o of pending){o.table=code;o.floor=floor}

      Object.assign(table,{id:code,floor,seats,type:body.type});
      if(layout)table.layout={x:layout.x,y:layout.y,w:layout.w,h:layout.h};
    } else tables.push({id:code,floor,seats,type:body.type,active:null,...(layout?{layout:{x:layout.x,y:layout.y,w:layout.w,h:layout.h}}:{})});
    return table?'Đã lưu thay đổi sơ đồ bàn.':'Thêm bàn thành công.';
  }
  if(action==='deleteTable') {
    if(!table)fail(404,'Không tìm thấy bàn.');
    if(table.active||orders.some(o=>o.table===id&&o.status==='booked'))fail(409,'Không thể xóa bàn đang sử dụng hoặc còn đơn chờ.');
    tables.splice(tables.indexOf(table),1);return 'Xóa bàn thành công.';
  }
  if(action==='saveItem') {
    if([body.code,body.name,body.type,body.price].some(v=>v==null||typeof v==='string'&&!v.trim()))
      fail(400,'Thiếu thông tin. Vui lòng nhập đầy đủ thông tin!');
    const code=typeof body.code==='string'?body.code.trim().toUpperCase():'';
    const name=typeof body.name==='string'?body.name.trim():'';
    const price=Number(body.price);
    if(!/^[A-Z0-9-]{1,24}$/.test(code)||!name||name.length>80||!['Nước','Bánh'].includes(body.type)||
      !code.startsWith(body.type==='Nước'?'N':'B')||!['number','string'].includes(typeof body.price)||
      !Number.isSafeInteger(price)||price<1||price>1e9)fail(400,'Thông tin không hợp lệ. Vui lòng nhập lại!');
    if(menu.some(m=>m.id===code&&m!==item))fail(409,'Mã sản phẩm đã tồn tại.');
    if(id&&!item)fail(404,'Không tìm thấy sản phẩm.');
    const next={id:code,name,type:body.type,price};
    if(item)Object.assign(item,next);else menu.push(next);
    return item?'Đã cập nhật sản phẩm.':'Thêm sản phẩm thành công.';
  }
  if(action==='deleteItem') {
    if(!item)fail(404,'Không tìm thấy sản phẩm.');
    menu.splice(menu.indexOf(item),1);return 'Xóa sản phẩm thành công.';
  }
  fail(400,'Thao tác không hợp lệ.');
}

export {fail,value};
