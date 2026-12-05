const fs0=require("fs"),path0=require("path");
const extractScript=f=>{const h=fs0.readFileSync(f,"utf8");return h.slice(h.lastIndexOf("<script>")+8,h.lastIndexOf("</script>"))};
const ART=path0.join(__dirname,"..","artifact-version","index.html"),SUP=path0.join(__dirname,"..","supabase-version","index.html"),SQL=path0.join(__dirname,"..","supabase-version","supabase","schema.sql");
const {JSDOM}=require("jsdom"),vm=require("vm"),fs=require("fs"),qrcode=require("qrcode-generator");
const html=fs.readFileSync(ART,"utf8").replace(/<script src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=extractScript(ART);
const store=new Map(),subs=[],leases=new Map();
const clone=o=>JSON.parse(JSON.stringify(o));
const kids=p=>[...store.keys()].filter(k=>k.startsWith(p+"/")&&!k.slice(p.length+1).includes("/"));
const notify=()=>subs.forEach(f=>f());
function mkDb(){
  const snap=p=>({docs:kids(p).map(k=>({id:k.split("/").pop(),exists:true,data:()=>clone(store.get(k))}))});
  const doc=path=>({id:path.split("/").pop(),path,
    async get(){return{id:path.split("/").pop(),exists:store.has(path),data:()=>store.has(path)?clone(store.get(path)):undefined}},
    async set(d){store.set(path,clone(d));notify()},
    async update(d){if(!store.has(path))throw new Error("no doc");store.set(path,{...store.get(path),...clone(d)});notify()},
    async acquire({holder,ttlMs}){const l=leases.get(path);if(l&&l.exp>Date.now()&&l.holder!==holder)return{acquired:false};leases.set(path,{holder,exp:Date.now()+ttlMs});return{acquired:true,holder}}});
  const coll=p=>({doc:id=>doc(p+"/"+id),async add(d){const id="a"+Math.random().toString(36).slice(2,8);store.set(p+"/"+id,clone(d));notify();return doc(p+"/"+id)},
    onSnapshot(next){let last="";const f=()=>{const s=JSON.stringify([...store].filter(([k])=>kids(p).includes(k)));if(s!==last){last=s;next(snap(p))}};subs.push(f);setTimeout(()=>{last="";f()},0);return()=>{}}});
  return{doc,collection:coll};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function device(uidv,edit,opt={}){
  const dom=new JSDOM(html,{url:"https://x.test/"+(opt.hash||""),pretendToBeVisual:true,runScripts:"outside-only"});
  const w=dom.window;w.qrcode=qrcode;Object.defineProperty(w,"crypto",{value:require("crypto").webcrypto,configurable:true});
  w.TextEncoder=TextEncoder;
  w.claude={use:async n=>n==="db"?mkDb():{id:async()=>uidv,canEdit:async()=>edit}};
  w.localStorage.setItem("gwl",opt.lang||"ru");
  const cam={tracks:[],calls:0};w.cam=cam;
  if(opt.cam){Object.defineProperty(w.navigator,"mediaDevices",{value:{getUserMedia:async()=>{cam.calls++;if(opt.cam==="deny"){const e=new Error("d");e.name="NotAllowedError";throw e}
    const tr={stopped:false,stop(){this.stopped=true}};cam.tracks.push(tr);return{getTracks:()=>[tr]}}},configurable:true});
    w.BarcodeDetector=class{async detect(){return w.__qr?[{rawValue:w.__qr}]:[]}};}
  const ctx=dom.getInternalVMContext();new vm.Script(app).runInContext(ctx);await sleep(120);
  const ev=c=>new vm.Script(c).runInContext(ctx);
  const $=s=>w.document.querySelector(s);
  const click=el=>el.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
  const type=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event("input",{bubbles:true}));el.dispatchEvent(new w.Event("change",{bubbles:true}))};
  return{w,$,ev,click,type,cam,text:()=>w.document.body.textContent.replace(/\s+/g," "),dom};
}
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?"PASS ":"FAIL ")+m)};
async function register(D,n,c,pin){const b=D.$("#rs")||D.$("#nw");if(b){D.click(b);await sleep(60)}D.type(D.$("#nm"),n);D.type(D.$("#cl"),c);if(pin)D.type(D.$("#pn"),pin);D.click(D.$("#go"));await sleep(200)}
async function mkcode(A,g){A.click(A.$('.side [data-t="cr"]'));await sleep(40);A.type(A.$("#wg"),String(g));A.click(A.$("#mk"));await sleep(150);return [...store.keys()].filter(k=>k.startsWith("tx/")).pop().split("/")[1]}
(async()=>{
  const A=await device("adminuid0001",true);
  ok(A.$("#ra")&&A.$("#rs"),"1 экран выбора роли");
  A.click(A.$("#ra"));await sleep(80);
  ok(A.$(".side")&&A.$$&&true||A.w.document.querySelectorAll(".side button").length===8,"2 админ: 8 пунктов боковой панели");
  const X=await device("rand1",false);X.click(X.$("#ra"));await sleep(50);ok(X.text().includes("права редактирования"),"2b без прав админ-режим закрыт");
  // студент 1 с камерой-заглушкой
  const P=await device("stu1uid",false,{cam:"ok"});
  P.click(P.$("#rs"));await sleep(80);ok(!!P.$("#nm"),"3 регистрация");
  await register(P,"Alice Student","10c","1234");
  ok(P.text().includes("Alice")&&P.text().includes("Баланс"),"3 кабинет после регистрации");
  const prof=store.get("profiles/stu1uid");const k=Object.keys(prof)[0];
  ok(k.startsWith("p_")&&prof[k].pin&&prof[k].pin.length===64&&!JSON.stringify(prof).includes("1234"),"3b PIN хранится как SHA-256, не открытым текстом");
  const sidA=k.slice(2);
  // админ видит
  A.click(A.w.document.querySelector('.side [data-t="stu"]'));await sleep(80);ok(A.text().includes("Alice Student")&&A.text().includes("10C"),"3c админ видит профиль");
  // QR
  const code=await mkcode(A,250);const tx=store.get("tx/"+code);
  ok(tx.g===250&&tx.pts===25000&&tx.exp-tx.at===600000&&tx.status==="pending","4 tx в базе");
  ok(!!A.w.document.querySelector(".qrcard svg")&&A.text().includes(code)&&A.text().includes("Ожидает"),"4b QR и статус на экране админа");
  // payload QR декодируется
  const jsQR=require("jsqr");const q=qrcode(0,"M");q.addData("https://claude.ai/artifact/C763NwK4JD3F3pDCTa9Hye#tx-"+code);q.make();
  const n=q.getModuleCount(),sc=8,W=(n+8)*sc,d=new Uint8ClampedArray(W*W*4).fill(255);
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))for(let y=0;y<sc;y++)for(let x=0;x<sc;x++){const i=(((r+4)*sc+y)*W+(c+4)*sc+x)*4;d[i]=d[i+1]=d[i+2]=0}
  const dec=jsQR(d,W,W);ok(dec&&dec.data.endsWith("#tx-"+code),"4c jsQR декодирует сгенерированный URL-QR");
  ok(P.ev('extractCode("https://claude.ai/artifact/C763NwK4JD3F3pDCTa9Hye#tx-'+code+'")')===code&&P.ev('extractCode("'+code.toLowerCase()+'")')===code&&P.ev('extractCode("???")')===null,"4d extractCode: URL/код/мусор");
  // камера: отказ (другое устройство)
  const D=await device("stu3uid",false,{cam:"deny"});D.click(D.$("#rs"));await sleep(60);await register(D,"Denied Dan","8B");
  D.click(D.w.document.querySelector('.tabs-s [data-t="scan"]'));await sleep(60);D.click(D.$("#oc"));await sleep(100);
  ok(D.$("#cmsg").textContent.includes("запрещён")&&!!D.$("#ph")&&!D.$("#oc").hidden,"5 отказ камеры: сообщение, загрузка и повтор доступны");
  // камера: успех, обнаружение
  P.click(P.w.document.querySelector('.tabs-s [data-t="scan"]'));await sleep(60);
  // PIN не нужен — уже внутри
  P.click(P.$("#oc"));await sleep(150);
  ok(P.cam.calls===1&&P.cam.tracks.length===1&&!P.cam.tracks[0].stopped&&!P.$("#camwrap").hidden,"6 камера открыта, поток активен");
  P.w.__qr="https://claude.ai/artifact/C763NwK4JD3F3pDCTa9Hye#tx-"+code;await sleep(500);
  ok(P.cam.tracks[0].stopped,"6b поток остановлен сразу после обнаружения");
  ok(!!P.$("#cf")&&P.text().includes("250")&&P.text().includes("Ожидает"),"6c модал подтверждения с данными из базы");
  // обновление базы не закрывает модал
  store.set("students/zz",{name:"Late",cls:"8B",at:1});notify();await sleep(120);ok(!!P.$("#cf"),"6d обновление базы не закрывает модал");
  P.click(P.$("#cf"));await sleep(250);
  ok(store.get("claims/"+code)&&store.get("claims/"+code).student===sidA,"7 claim записан на профиль ученика");
  ok(P.text().includes("Баллы начислены"),"7b сообщение об успехе");
  P.click(P.$("#bk"));await sleep(80);
  ok(P.text().replace(/\s/g,"").includes("25000"),"7c баланс 25 000 на главной");
  // повтор: использован
  P.w.__qr=null;P.click(P.w.document.querySelector('.tabs-s [data-t="scan"]'));await sleep(40);P.ev('handleScanned("'+code+'")');await sleep(150);
  ok(P.$("#toast").textContent.includes("уже использован"),"8 повторное использование отклонено");
  // просроченный
  store.set("tx/OLDCODE1",{cat:"paper",g:10,pts:1000,status:"pending",at:Date.now()-700000,exp:Date.now()-100000});notify();await sleep(50);
  P.ev('handleScanned("OLDCODE1")');await sleep(150);ok(P.$("#toast").textContent.includes("истёк"),"9 просроченный QR");
  P.ev('handleScanned("NOSUCH99")');await sleep(150);ok(P.$("#toast").textContent.includes("недействителен"),"9b несуществующий код");
  P.ev('handleScanned("hello world")');await sleep(80);ok(P.$("#toast").textContent.includes("недействителен"),"9c мусор в QR");
  // назначенный другому
  const c2=await mkcode(A,100);store.set("tx/"+c2,{...store.get("tx/"+c2),for:"someoneelse"});notify();await sleep(50);
  P.ev('handleScanned("'+c2+'")');await sleep(150);ok(P.$("#toast").textContent.includes("другому"),"10 QR для другого ученика");
  // навигация останавливает камеру
  P.click(P.$("#oc"));await sleep(150);const t2=P.cam.tracks[P.cam.tracks.length-1];ok(!t2.stopped,"11 камера снова открыта");
  P.click(P.w.document.querySelector('.tabs-s [data-t="store"]'));await sleep(60);ok(t2.stopped,"11b уход со вкладки останавливает камеру");
  P.click(P.w.document.querySelector('.tabs-s [data-t="scan"]'));await sleep(40);P.click(P.$("#oc"));await sleep(120);const t3=P.cam.tracks[P.cam.tracks.length-1];
  P.click(P.$("#sx"));await sleep(60);ok(t3.stopped&&P.text().includes("Баланс"),"12 кнопка закрытия: камера остановлена, возврат на главную");
  P.click(P.w.document.querySelector('.tabs-s [data-t="scan"]'));await sleep(40);P.click(P.$("#oc"));await sleep(120);const t4=P.cam.tracks[P.cam.tracks.length-1];
  P.click(P.$("#cc"));await sleep(40);ok(t4.stopped&&!P.$("#oc").hidden,"12b «остановить камеру» работает");
  // загрузка изображения
  P.w.createImageBitmap=async()=>({width:100,height:100});P.w.__qr="x#tx-"+code;
  const c3=await mkcode(A,40);P.w.__qr="https://a.b/#tx-"+c3;
  const fakeDecode=await P.ev('decodeImg({})');ok(fakeDecode&&fakeDecode.endsWith(c3),"13 decodeImg через BarcodeDetector (заглушка)");
  // профиль и выход
  P.click(P.w.document.querySelector('.tabs-s [data-t="prof"]'));await sleep(60);
  ok(P.text().includes("Alice Student")&&!!P.$("#lo")&&P.text().includes("Выйти")&&P.text().includes("PIN"),"14 профиль: имя, класс, Выйти");
  const balBefore=JSON.stringify([...store].filter(([k])=>/^(claims|profiles|purchases)/.test(k)));
  P.click(P.$("#lo"));await sleep(100);
  ok(!!P.$("#ra")&&!!P.$("#rs"),"15 выход → экран выбора роли");
  ok(JSON.stringify([...store].filter(([k])=>/^(claims|profiles|purchases)/.test(k)))===balBefore,"15b выход ничего не удаляет и не пишет в базу");
  ok(!P.w.localStorage.getItem("gwa"),"15c локальный профиль очищен");
  ok(A.$(".side")&&A.w.document.querySelectorAll(".side button").length===8,"16 админ на ноутбуке остался в системе");
  // второй ученик на том же устройстве; PIN
  P.click(P.$("#rs"));await sleep(80);
  ok(!P.text().includes("Баланс")&&P.w.document.querySelector(".profile-pick"),"17 после выхода — выбор профиля, чужих данных нет");
  P.click(P.$("#nw"));await sleep(60);await register(P,"Bob Second","9A");
  ok(P.text().includes("Bob")&&!P.text().includes("Alice")&&P.text().replace(/\s/g,"").includes("Баланс")&&P.$(".hc-n").textContent.replace(/\s/g,"").startsWith("0"),"18 второй аккаунт: свои данные, баланс 0, без данных первого");
  // alice нетронута
  ok(JSON.stringify(Object.keys(store.get("profiles/stu1uid")).length)==="2"&&store.get("claims/"+code).student===sidA,"18b профиль и баллы первого не изменились");
  P.click(P.w.document.querySelector('.tabs-s [data-t="prof"]'));await sleep(40);P.click(P.$("#sws"));await sleep(60);
  P.click(P.w.document.querySelectorAll(".profile-pick")[0]);await sleep(80);
  ok(!!P.$("#pin"),"19 вход в профиль с PIN запрашивает PIN");
  P.type(P.$("#pin"),"0000");P.click(P.$("#pok"));await sleep(120);ok(!P.text().includes("Alice")||P.$("#pin"),"19b неверный PIN не пускает");
  P.type(P.$("#pin"),"1234");P.click(P.$("#pok"));await sleep(150);
  ok(P.text().includes("Alice")&&P.$(".hc-n").textContent.replace(/\s/g,"").startsWith("25000"),"19c верный PIN → данные Alice");
  // перезагрузка устройства: PIN-профиль не входит автоматически
  // покупка
  P.click(P.w.document.querySelector('.tabs-s [data-t="store"]'));await sleep(60);P.click(P.w.document.querySelector("[data-r=pen]"));await sleep(80);
  ok(!!P.$("[data-y]"),"20 подтверждение покупки в модале");P.click(P.$("[data-y]"));await sleep(150);
  ok([...store.keys()].some(k=>k.startsWith("purchases/")),"20b покупка записана");
  // deep link
  const H=await device("stu4uid",false,{hash:"#tx-"+c3});H.click?0:0;
  ok(H.$(".nm")||!!H.$("#nm"),"21 ссылка #tx- ведёт на регистрацию ученика, затем сканирование");
  await register(H,"Deep Link","7A");await sleep(150);
  ok(!!H.$("#cf")&&H.text().includes("40"),"21b после входа открывается подтверждение по ссылке из QR");
  // языки
  for(const l of["kk","en"]){const T=await device("x"+l,false,{lang:l,cam:"deny"});T.click(T.$("#rs"));await sleep(60);await register(T,"Lang Test","6A");
    T.click(T.w.document.querySelector('.tabs-s [data-t="scan"]'));await sleep(40);T.click(T.$("#oc"));await sleep(80);
    const tx=T.text();ok(l==="kk"?tx.includes("Камераға")&&tx.includes("Галереядан"):tx.includes("Open Camera")&&tx.includes("Upload QR Image")&&tx.includes("denied"),"22 язык "+l+": сканер и ошибки переведены");
    T.click(T.w.document.querySelector('.tabs-s [data-t="prof"]'));await sleep(40);ok(T.text().includes(l==="kk"?"Шығу":"Log Out"),"22b "+l+": кнопка выхода")}
  // reduced motion
  const RM=await device("rm1",false);RM.w.matchMedia=()=>({matches:true});ok(RM.ev("reduced()")===true,"23 prefers-reduced-motion учитывается в JS");
  ok(/prefers-reduced-motion:reduce/.test(html),"23b CSS-блок reduced-motion присутствует");
  console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error("CRASH",e);process.exit(2)});
