const fs0=require("fs"),path0=require("path");
const extractScript=f=>{const h=fs0.readFileSync(f,"utf8");return h.slice(h.lastIndexOf("<script>")+8,h.lastIndexOf("</script>"))};
const ART=path0.join(__dirname,"..","artifact-version","index.html"),SUP=path0.join(__dirname,"..","supabase-version","index.html"),SQL=path0.join(__dirname,"..","supabase-version","supabase","schema.sql");
const {JSDOM}=require("jsdom"),vm=require("vm"),fs=require("fs"),qrcode=require("qrcode-generator"),{PGlite}=require("@electric-sql/pglite");
const html=fs.readFileSync(SUP,"utf8").replace(/<script src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
// the app now ships configured; the tests start from the unconfigured form and point it at the test database
const appRaw=extractScript(SUP).replace(/const SB_URL="[^"]*";/,'const SB_URL="https://YOUR-PROJECT.supabase.co";').replace(/const SB_KEY="[^"]*";/,'const SB_KEY="YOUR-ANON-KEY";');
const app=appRaw.replace("https://YOUR-PROJECT.supabase.co","https://real.test").replace("YOUR-ANON-KEY","key123");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let db,busy=Promise.resolve();const bus=[];
const lock=fn=>{const p=busy.then(fn);busy=p.catch(()=>{});return p};
async function q(uid,sql,params){return lock(async()=>{await db.exec(`reset role; select set_config('request.jwt.sub','${uid||""}',false); set role ${uid?"authenticated":"anon"}`);try{return await db.query(sql,params)}finally{await db.exec("reset role")}})}
const ident=s=>{if(!/^[a-z_]+$/.test(s))throw new Error("bad ident");return s};
function mkClient(){
  let sess=null,authCb=null;const chans=[];
  const fromQ=table=>{const st={table:ident(table),op:"select",cols:"*",f:[],data:null};
    const run=async(single)=>{try{
      const w=st.f.map((f,i)=>`${ident(f[0])}=$${i+1}`).join(" and ");const p=st.f.map(f=>f[1]);const uid=sess&&sess.user.id;let r;
      if(st.op==="select")r=await q(uid,`select ${st.cols==="*"?"*":st.cols.split(",").map(c=>ident(c.trim())).join(",")} from ${st.table}${w?" where "+w:""}`,p);
      else if(st.op==="update"){const ks=Object.keys(st.data);r=await q(uid,`update ${st.table} set ${ks.map((k,i)=>`${ident(k)}=$${i+1}`).join(",")} where ${st.f.map((f,i)=>`${ident(f[0])}=$${ks.length+i+1}`).join(" and ")}`,[...ks.map(k=>st.data[k]),...p]);bus.forEach(f=>f())}
      else {const ks=Object.keys(st.data);r=await q(uid,`insert into ${st.table}(${ks.map(ident).join(",")}) values(${ks.map((_,i)=>"$"+(i+1)).join(",")})`,ks.map(k=>st.data[k]));bus.forEach(f=>f())}
      const rows=r.rows||[];return{data:single?(rows[0]||null):rows,error:null}}catch(e){return{data:null,error:{message:e.message}}}};
    const b={select(c){st.cols=c||"*";return b},eq(c,v){st.f.push([c,v]);return b},update(d){st.op="update";st.data=d;return b},insert(d){st.op="insert";st.data=d;return b},maybeSingle:()=>run(true),then:(a,c)=>run(false).then(a,c)};return b};
  return{
    auth:{async getSession(){return{data:{session:sess}}},
      async signInWithPassword({email,password}){const r=await lock(()=>db.query("select id from auth.users where email=$1 and pw=$2",[email,password]));if(!r.rows[0])return{error:{message:"Invalid login credentials"}};sess={user:{id:r.rows[0].id,email}};return{data:{session:sess},error:null}},
      async signUp({email,password,options}){try{const r=await lock(()=>db.query("insert into auth.users(email,pw,raw_user_meta_data) values($1,$2,$3) returning id",[email,password,JSON.stringify(options.data)]));sess={user:{id:r.rows[0].id,email}};bus.forEach(f=>f());return{data:{session:sess},error:null}}catch(e){return{data:{session:null},error:{message:"Database error saving new user"}}}},
      async signOut(o){sess=null;authCb&&authCb("SIGNED_OUT")},onAuthStateChange(cb){authCb=cb}},
    from:fromQ,
    async rpc(fn,args){try{const uid=sess&&sess.user.id;const ks=Object.keys(args||{});const r=await q(uid,`select public.${ident(fn)}(${ks.map((k,i)=>`${k}:=$${i+1}`).join(",")}) as r`,ks.map(k=>args[k]));bus.forEach(f=>f());return{data:r.rows[0].r,error:null}}catch(e){return{data:null,error:{message:e.message}}}},
    channel(){const c={cbs:[],on(_e,_f,cb){c.cbs.push(cb);return c},subscribe(cb){bus.push(()=>c.cbs.forEach(f=>f()));cb&&cb("SUBSCRIBED");return c}};chans.push(c);return c},removeChannel(){}};
}
async function device(opt={}){
  const dom=new JSDOM(html,{url:"https://gw.test/"+(opt.hash||""),pretendToBeVisual:true,runScripts:"outside-only"});
  const w=dom.window;w.qrcode=qrcode;w.supabase={createClient:mkClient};
  w.localStorage.setItem("gwl",opt.lang||"ru");
  const cam={tracks:[],calls:0};w.cam=cam;
  if(opt.cam){Object.defineProperty(w.navigator,"mediaDevices",{value:{getUserMedia:async()=>{cam.calls++;if(opt.cam!=="ok"){const e=new Error("x");e.name=opt.cam;throw e}const tr={stopped:false,stop(){this.stopped=true}};cam.tracks.push(tr);return{getTracks:()=>[tr]}}},configurable:true});w.BarcodeDetector=class{async detect(){return w.__qr?[{rawValue:w.__qr}]:[]}}}
  if(opt.insecure)Object.defineProperty(w,"isSecureContext",{value:false});
  const ctx=dom.getInternalVMContext();new vm.Script(opt.raw?appRaw:app).runInContext(ctx);await sleep(250);
  const $=s=>w.document.querySelector(s),$$=s=>[...w.document.querySelectorAll(s)];
  const click=el=>el.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
  const type=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event("input",{bubbles:true}));el.dispatchEvent(new w.Event("change",{bubbles:true}))};
  return{w,$,$$,click,type,ev:c=>new vm.Script(c).runInContext(ctx),cam,text:()=>w.document.body.textContent.replace(/\s+/g," ")};
}
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?"PASS ":"FAIL ")+m)};
async function login(D,em,pw){D.type(D.$("#em"),em);D.type(D.$("#pw"),pw);D.click(D.$("#go"));await sleep(500)}
async function signup(D,n,c,em,pw,code){D.click(D.$("#tg"));await sleep(50);D.type(D.$("#nm"),n);D.type(D.$("#cl"),c);D.type(D.$("#em"),em);D.type(D.$("#pw"),pw);if(code)D.type(D.$("#sc"),code);D.click(D.$("#go"));await sleep(600)}
(async()=>{
  db=new PGlite();
  await db.exec(`create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, pw text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$;
  create role anon; create role authenticated;`);
  await db.exec(fs.readFileSync(SQL,"utf8"));
  await db.exec("grant usage on schema public, auth to anon, authenticated");
  const adm=(await db.query("insert into auth.users(email,pw,raw_user_meta_data) values('admin@school.kz','adminpass','{\"name\":\"Admin Boss\",\"cls\":\"11A\"}') returning id")).rows[0].id;
  await db.query("update profiles set role='admin' where id=$1",[adm]);
  // 0 setup
  const Z=await device({raw:true});ok(Z.text().includes("Нужна настройка")&&!Z.$("#rs"),"0 без ключей Supabase показан экран настройки, а не поддельное «работает»");
  // admin
  const A=await device();ok(!!A.$("#ra")&&!!A.$("#rs"),"1 выбор роли");
  A.click(A.$("#ra"));await sleep(50);await login(A,"admin@school.kz","adminpass");
  ok(A.$$(".side button").length===8,"2 админ вошёл, 8 пунктов меню");
  // ученик 1 (камера ok)
  const P=await device({cam:"ok"});P.click(P.$("#rs"));await sleep(50);
  await signup(P,"Alice Student","10c","alice@mail.kz","secret1");
  ok(P.text().includes("Alice")&&P.text().includes("Баланс"),"3 регистрация ученика → личный кабинет");
  const Q=await device({cam:"ok"});Q.click(Q.$("#rs"));await sleep(50);await signup(Q,"Bob Second","9A","bob@mail.kz","secret2");
  ok(Q.text().includes("Bob")&&!Q.text().includes("Alice"),"4 второй ученик на втором телефоне: свой кабинет");
  A.click(A.$$(".side button")[3]);await sleep(150);
  ok(A.text().includes("Alice Student")&&A.text().includes("Bob Second"),"5 админ видит обоих (realtime/refresh)");
  // QR
  A.click(A.$$(".side button")[1]);await sleep(60);A.type(A.$("#wg"),"250");A.click(A.$("#mk"));await sleep(500);
  const code=(await db.query("select code from transactions")).rows[0].code;
  ok(A.$(".qrcard svg")&&A.text().includes(code)&&A.text().includes("Ожидает"),"6 админ создал операцию, QR на экране");
  const jsQR=require("jsqr");const qq=qrcode(0,"M");const payload="https://gw.test/#tx-"+code;qq.addData(payload);qq.make();
  ok((await db.query("select points from transactions")).rows[0].points===25000,"6b баллы посчитаны сервером: 25000");
  // сканирование камерой
  P.click(P.$$(".tabs-s button")[2]);await sleep(60);P.click(P.$("#oc"));await sleep(200);
  ok(P.cam.calls===1&&!P.cam.tracks[0].stopped,"7 камера запущена");
  P.w.__qr=payload;await sleep(500);
  ok(P.cam.tracks[0].stopped&&!!P.$("#cf")&&P.text().includes("250"),"7b распознан QR, поток остановлен, показаны данные с сервера");
  ok((await db.query("select claimed_by from transactions")).rows[0].claimed_by===null,"7c до подтверждения баллы не начислены");
  P.click(P.$("#cf"));await sleep(600);
  ok(P.text().includes("Баллы начислены")&&(await db.query("select claimed_by from transactions")).rows[0].claimed_by!==null,"8 подтверждение → начислено на сервере");
  P.click(P.$("#bk"));await sleep(100);ok(P.$(".hc-n").textContent.replace(/\s/g,"").startsWith("25000"),"8b баланс 25 000 у Alice");
  await sleep(300);ok(Q.$(".hc-n")&&Q.$(".hc-n").textContent.replace(/\s/g,"").startsWith("0"),"8c у Bob баланс 0");
  // повторное использование
  Q.click(Q.$$(".tabs-s button")[2]);await sleep(60);Q.ev('handleScanned("'+payload+'")');await sleep(400);
  ok(Q.$("#toast").textContent.includes("уже использован"),"9 повторный QR у другого ученика заблокирован сервером");
  A.click(A.$$(".side button")[2]);await sleep(200);ok(A.text().includes("Alice Student")&&A.text().includes("Завершено"),"10 админ видит завершённую операцию");
  // магазин
  P.click(P.$$(".tabs-s button")[3]);await sleep(100);P.click(P.$("[data-r=tote]"));await sleep(100);P.click(P.$("[data-y]"));await sleep(600);
  ok((await db.query("select count(*)::int n from purchases")).rows[0].n===1,"11 покупка записана сервером");
  P.click(P.$$(".tabs-s button")[1]);await sleep(100);ok(P.text().replace(/\s/g,"").includes("10000"),"11b баланс 10 000 после покупки");
  // выход на телефоне, админ на месте
  P.click(P.$$(".tabs-s button")[4]);await sleep(80);ok(P.text().includes("Выйти")&&P.text().includes("alice@mail.kz"),"12 профиль: данные и «Выйти»");
  P.click(P.$("#lo"));await sleep(200);
  ok(!!P.$("#ra")&&!P.text().includes("Alice"),"13 выход → экран выбора роли, данные Alice не видны");
  ok(A.$$(".side button").length===8,"13b админ на ноутбуке остался в системе");
  ok((await db.query("select count(*)::int n from profiles")).rows[0].n===3,"13c выход ничего не удалил (профили на месте)");
  // второй аккаунт на том же телефоне
  P.click(P.$("#rs"));await sleep(50);await login(P,"bob@mail.kz","secret2");
  ok(P.text().includes("Bob")&&!P.text().includes("Alice")&&P.$(".hc-n").textContent.replace(/\s/g,"").startsWith("0"),"14 вход под Bob на том же телефоне: только его данные");
  P.click(P.$$(".tabs-s button")[4]);await sleep(50);P.click(P.$("#lo"));await sleep(200);
  P.click(P.$("#rs"));await sleep(50);await login(P,"alice@mail.kz","secret1");
  ok(P.$(".hc-n").textContent.replace(/\s/g,"").startsWith("10000"),"14b Alice вернулась, её баланс на месте");
  // неверный пароль и роль
  P.click(P.$$(".tabs-s button")[4]);await sleep(50);P.click(P.$("#lo"));await sleep(200);
  P.click(P.$("#rs"));await sleep(50);await login(P,"alice@mail.kz","wrong1");ok(P.$("#toast").textContent.includes("Неверный email"),"15 неверный пароль → понятная ошибка");
  const W=await device();W.click(W.$("#ra"));await sleep(50);await login(W,"alice@mail.kz","secret1");ok(W.$("#toast").textContent.includes("нет прав администратора")&&!!W.$("#ra"),"16 ученик не может войти как администратор");
  // доступ к чужим данным из клиента (RLS)
  const aliceId=(await db.query("select id from profiles where name='Alice Student'")).rows[0].id;
  const r=await q(null,"select 1").catch(()=>null);
  const bobId=(await db.query("select id from profiles where name='Bob Second'")).rows[0].id;
  ok((await q(bobId,"select count(*)::int n from purchases")).rows[0].n===0&&(await q(bobId,"select count(*)::int n from transactions")).rows[0].n===0,"17 Bob (RLS) не видит покупок и операций Alice");
  let e1=null;try{await q(bobId,"update profiles set role='admin' where id=$1",[bobId])}catch(x){e1=x}ok(!!e1,"17b попытка самоповышения до админа отклонена");
  // камера: ошибки
  for(const [nm,txt,id] of [["NotAllowedError","запрещён","denied"],["NotFoundError","не найдена","none"],["NotReadableError","занята","busy"]]){
    const C=await device({cam:nm});C.click(C.$("#rs"));await sleep(50);await login(C,"bob@mail.kz","secret2");if(!C.$$(".tabs-s button")[2])console.log("DBG",C.text().slice(0,300));C.click(C.$$(".tabs-s button")[2]);await sleep(60);C.click(C.$("#oc"));await sleep(150);
    ok(C.$("#cmsg").textContent.includes(txt)&&!C.$("#tr").hidden&&!!C.$("#ph"),"18 камера "+id+": понятное сообщение, «Попробовать снова» и загрузка файла доступны")}
  const H=await device({cam:"ok",insecure:true});H.click(H.$("#rs"));await sleep(50);await login(H,"bob@mail.kz","secret2");H.click(H.$$(".tabs-s button")[2]);await sleep(60);H.click(H.$("#oc"));await sleep(150);
  ok(H.$("#cmsg").textContent.includes("HTTPS")&&H.cam.calls===0,"19 без HTTPS: сообщение про HTTPS, камера не запрашивается");
  // deep link из обычной камеры телефона
  const c2=(await q(adm,"select create_tx('metal',40,null) c")).rows[0].c;
  const DL=await device({hash:"#tx-"+c2});ok(!!DL.$("#em"),"20 ссылка из QR без входа → экран входа ученика");
  await login(DL,"bob@mail.kz","secret2");await sleep(300);ok(!!DL.$("#cf")&&DL.text().includes("40"),"20b после входа сразу открывается подтверждение");
  // просроченный
  await db.query("update transactions set expires_at=now()-interval '1 minute' where code=$1",[c2]);
  DL.click(DL.$("#cf"));await sleep(500);ok(DL.$("#toast").textContent.includes("истёк"),"21 просроченный QR отклонён сервером");
  // языки
  for(const l of["kk","en"]){const T=await device({lang:l});T.click(T.$("#rs"));await sleep(50);const x=T.text();ok(l==="kk"?x.includes("Кіру"):x.includes("Log In"),"22 язык "+l+": форма входа переведена")}
  console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error("CRASH",e);process.exit(2)});
