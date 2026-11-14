import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
const read=name=>readFileSync(name,'utf8');
const assets={
  '/':['customer/index.html','text/html'], '/app.js':['customer/app.js','text/javascript'], '/styles.css':['customer/styles.css','text/css'],
  '/quan-ly/':['management/index.html','text/html'], '/quan-ly/app.js':['management/app.js','text/javascript'], '/quan-ly/style.css':['management/style.css','text/css'],
  '/quan-ly/logo.png':['management/logo.png','image/png'], '/quan-ly/logo-sidebar.png':['management/logo-sidebar.png','image/png'],
  '/floor-layout.mjs':['floor-layout.mjs','text/javascript']
};
for(const filename of readdirSync('customer/assets')){
  const kind=filename.endsWith('.png')?'image/png':'image/jpeg';
  assets['/assets/'+filename]=['customer/assets/'+filename,kind];
}
const encoded=Object.fromEntries(Object.entries(assets).map(([url,[file,mime]])=>[url,[mime,readFileSync(file).toString('base64')]]));
const code=['const assets='+JSON.stringify(encoded)+';', 'const catalog='+read('catalog.json').trim()+';',
  read('floor-layout.mjs'),read('booking.mjs').split(/\r?\n/).filter(line=>!line.startsWith('import ')).join('\n'),read('rules.mjs'),
  read('worker.mjs').replace('const hour=3600000;','')].join('\n');
mkdirSync('generated',{recursive:true});mkdirSync('public',{recursive:true});
for(const [url,[source]] of Object.entries(assets)){
  if(url.startsWith('/quan-ly'))continue;
  const path='public'+(url==='/'?'/index.html':url);
  mkdirSync(path.slice(0,path.lastIndexOf('/')),{recursive:true});
  writeFileSync(path,readFileSync(source));
}

writeFileSync('generated/handler.mjs',code);

