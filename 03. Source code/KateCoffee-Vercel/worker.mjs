const users={chuquan:{name:'Khánh Đoan',role:'owner'},nhanvien:{name:'Anh Thư',role:'staff'}};
const hour=3600000;
const encoder=new TextEncoder();
const toHex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
async function signature(secret,value){
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return toHex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)));
}
function equal(a,b){
  if(a.length!==b.length)return false;
  let difference=0;
  for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);
  return difference===0;
}
function today(){return new Date(Date.now()+7*hour).toISOString().slice(0,10)}
async function snapshot(db){
  let row=await db.query('SELECT data, revision FROM kate_state WHERE id=1').then(rows=>rows[0]);
  if(!row){
    await db.query('INSERT INTO kate_state (id,data) VALUES (1,$1) ON CONFLICT (id) DO NOTHING',[JSON.stringify({...catalog,orders:[]})]);
    row=await db.query('SELECT data, revision FROM kate_state WHERE id=1').then(rows=>rows[0]);
  }
  return {data:JSON.parse(row.data),revision:row.revision};
}
async function change(db,apply){
  for(let i=0;i<5;i++){
    const {data,revision}=await snapshot(db);
    const result=apply(data);
    const saved=await db.query('UPDATE kate_state SET data=$1, revision=revision+1 WHERE id=1 AND revision=$2 RETURNING id',[JSON.stringify(data),revision]);
    if(saved.length===1)return result;
  }
  fail(409,'Dữ liệu vừa thay đổi. Vui lòng thử lại.');
}
async function limit(req,env,scope,max,window){
  const ip=req.headers.get('x-vercel-forwarded-for')||'local';
  const key=scope+':'+await signature(env.KATE_SESSION_SECRET,ip),now=Date.now();
  const [row]=await env.sql.query('INSERT INTO kate_limits (key,hits,until) VALUES ($1,1,$2) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN kate_limits.until<=$3 THEN 1 ELSE kate_limits.hits+1 END, until=CASE WHEN kate_limits.until<=$3 THEN excluded.until ELSE kate_limits.until END RETURNING hits',[key,now+window,now]);
  if(row.hits>max)fail(429,'Vui lòng chờ một lúc rồi thử lại.');
}
function response(data,status=200,headers={}){
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
}
const cookie='; Path=/; Secure; HttpOnly; SameSite=Strict';
const csp="default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
async function handler(req,env){
  const url=new URL(req.url), path=url.pathname, post=req.method==='POST';
  if(req.method==='GET'&&path==='/quan-ly')return new Response(null,{status:302,headers:{Location:'/quan-ly/'}});
  if(req.method==='GET'&&Object.hasOwn(assets,path)){
    const [type,encoded]=assets[path];
    return new Response(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{headers:{'Content-Type':type,'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'}});
  }
  if(!env.sql||!env.KATE_SESSION_SECRET||!env.KATE_OWNER_PASSWORD||!env.KATE_STAFF_PASSWORD)fail(503,'Máy chủ chưa được cấu hình.');
  let body={};
  if(post){
    if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)fail(403,'Nguồn yêu cầu không hợp lệ.');
    if(req.headers.get('content-type')?.split(';')[0]!=='application/json')fail(415,'Yêu cầu phải dùng JSON.');
    const reader=req.body?.getReader();
    let length=0, raw='';
    const decoder=new TextDecoder();
    if(reader)for(;;){
      const {done,value}=await reader.read();if(done)break;
      length+=value.byteLength;if(length>16384){await reader.cancel();fail(413,'Dữ liệu quá lớn.')}
      raw+=decoder.decode(value,{stream:true});
    }
    try{body=JSON.parse(raw+decoder.decode());if(!body||Array.isArray(body)||typeof body!=='object')throw Error()}
    catch{fail(400,'Dữ liệu không hợp lệ.')}
  }
  if(path==='/api/login'&&post){
    await limit(req,env,'login',15,15*60000);
    const login=value(body.login,30).toLowerCase(),password=value(body.password,200);
    const expected=login==='chuquan'?env.KATE_OWNER_PASSWORD:login==='nhanvien'?env.KATE_STAFF_PASSWORD:'';
    if(!expected||!equal(await signature(env.KATE_SESSION_SECRET,password),await signature(env.KATE_SESSION_SECRET,expected)))fail(401,'Tên đăng nhập hoặc mật khẩu không đúng.');
    const payload=login+'.'+(Date.now()+8*hour);
    const token=payload+'.'+await signature(env.KATE_SESSION_SECRET,payload);
    return response(users[login],200,{'Set-Cookie':'kate_session='+token+cookie+'; Max-Age=28800'});
  }
  if(path==='/api/booking/catalog'&&req.method==='GET'){
    const date=url.searchParams.get('date')||today();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))fail(400,'Ngày không hợp lệ.');
    return response(publicCatalog((await snapshot(env.sql)).data,date));
  }
  if(path.startsWith('/api/booking/')&&post){
    const action=path.split('/').at(-1);
    if(!['lookup','create','cancel','reschedule'].includes(action))fail(404,'Không tìm thấy thao tác.');
    await limit(req,env,action,action==='create'?12:25,10*60000);
    const result=action==='lookup'?customerAction((await snapshot(env.sql)).data,action,body,fail):await change(env.sql,data=>customerAction(data,action,body,fail));
    return response(result,action==='create'?201:200);
  }
  const token=req.headers.get('cookie')?.match(/(?:^|;\s*)kate_session=(chuquan|nhanvien)\.(\d+)\.([a-f0-9]{64})(?:;|$)/);
  const user=token&&Number(token[2])>Date.now()&&equal(token[3],await signature(env.KATE_SESSION_SECRET,token[1]+'.'+token[2]))?users[token[1]]:null;
  if(!user)fail(401,'Vui lòng đăng nhập.');
  if(path==='/api/logout'&&post)return response({},200,{'Set-Cookie':'kate_session='+cookie+'; Max-Age=0'});
  if(path==='/api/state'&&req.method==='GET'){
    const {tables,menu,orders}=(await snapshot(env.sql)).data, day=today();
    return response({user,today:day,tables,menu:user.role==='owner'?menu:[],orders:user.role==='owner'?orders:orders.filter(o=>o.status==='booked'||new Date(o.start+7*hour).toISOString().slice(0,10)>=day)});
  }
  if(path==='/api/action'&&post)return response({message:await change(env.sql,data=>edit(data,user,body))});
  fail(404,'Không tìm thấy trang.');
}
export default {async fetch(req,env){
  try{return await handler(req,env)}
  catch(error){if(!error.status)console.error(error);return response({error:error.status?error.message:'Có lỗi xảy ra. Vui lòng thử lại.'},error.status||500)}
}};
