const $=s=>document.querySelector(s),t=document.body.dataset.tool,
T={de:{b:'Verarbeite…',d:'Herunterladen',e:'Dieses Format wird von Ihrem Browser nicht unterstützt.'},
en:{b:'Working…',d:'Download',e:'Your browser does not support this format.'}}[document.documentElement.lang];
const fmt=n=>n>1e6?(n/1e6).toFixed(2)+' MB':Math.round(n/1e3)+' KB';let F=[];
async function run(){const out=$('#out');out.innerHTML='';
for(const f of F){const li=document.createElement('li');li.textContent=f.name+' – '+T.b;out.append(li);
try{const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});
let w=bmp.width,h=bmp.height;const mw=+($('#w')&&$('#w').value)||0;if(mw&&mw<w){h=Math.round(h*mw/w);w=mw}
const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
const type=$('#fmt')?$('#fmt').value:(f.type=='image/png'||f.type=='image/webp'?f.type:'image/jpeg');
if(type=='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,w,h)}x.drawImage(bmp,0,0,w,h);
const q=$('#q')?$('#q').value/100:.95,b=await new Promise(r=>c.toBlob(r,type,q));
if(!b||b.type!=type)throw 0;
const a=document.createElement('a');a.href=URL.createObjectURL(b);
a.download=f.name.replace(/\.[^.]+$/,'')+'-'+t+'.'+{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type];a.textContent=T.d;
const p=Math.round(100-b.size/f.size*100);
li.textContent=f.name+' · '+fmt(f.size)+' → '+fmt(b.size)+' ('+(p>0?'−'+p:'+'+(-p))+' %) ';li.append(a)}
catch(e){li.textContent=f.name+' – '+T.e}}}
$('#files').onchange=e=>{F=[...e.target.files];run()};
document.querySelectorAll('.opts input,.opts select').forEach(i=>i.oninput=()=>F.length&&run());