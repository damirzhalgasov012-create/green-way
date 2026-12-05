const fs0=require("fs"),path0=require("path");
const extractScript=f=>{const h=fs0.readFileSync(f,"utf8");return h.slice(h.lastIndexOf("<script>")+8,h.lastIndexOf("</script>"))};
const ART=path0.join(__dirname,"..","artifact-version","index.html"),SUP=path0.join(__dirname,"..","supabase-version","index.html"),SQL=path0.join(__dirname,"..","supabase-version","supabase","schema.sql");
const {PGlite}=require("@electric-sql/pglite");const fs=require("fs");
(async()=>{
const db=new PGlite();
await db.exec(`create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$;
create role anon; create role authenticated;`);
let sql=fs.readFileSync(SQL,"utf8");
await db.exec(sql);
await db.exec("grant usage on schema public, auth to anon, authenticated");
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?"PASS ":"FAIL ")+m)};
async function as(uid,q,params){await db.exec(`reset role; select set_config('request.jwt.sub','${uid||""}',false); set role ${uid?"authenticated":"anon"}`);return db.query(q,params)}
async function adm(q,p){await db.exec('reset role');return db.query(q,p)}
async function err(uid,q,p){try{await as(uid,q,p);return null}catch(e){return e.message}}
async function mk(meta){await db.exec("reset role");const r=await db.query("insert into auth.users(raw_user_meta_data) values($1) returning id",[JSON.stringify(meta)]);return r.rows[0].id}
const A=await mk({name:"Admin Boss",cls:"11A",role:"admin"});
ok((await db.query("select role from profiles where id=$1",[A])).rows[0].role==="student","1 роль из метаданных игнорируется (student)");
await db.exec("reset role");await db.query("update profiles set role='admin' where id=$1",[A]);
const S1=await mk({name:"Alice One",cls:"10c"}),S2=await mk({name:"Bob Two",cls:"9A"});
ok((await db.query("select cls from profiles where id=$1",[S1])).rows[0].cls==="10C","2 профиль создан триггером, класс в верхнем регистре");
// школьный код
await db.exec("update settings set value='SCH42'");
let e=null;try{await mk({name:"No Code",cls:"8B"})}catch(x){e=x.message}ok(e&&e.includes("bad_school_code"),"3 регистрация без школьного кода отклонена");
const S3=await mk({name:"With Code",cls:"8B",code:"SCH42"});ok(!!S3,"3b с верным кодом принята");
await db.exec("update settings set value=''");
// права
ok((await err(S1,"select create_tx('plastic',100,null)")||"").includes("forbidden"),"4 ученик не может создавать операции");
const code=(await as(A,"select create_tx('plastic',250,null) c")).rows[0].c;ok(/^[0-9A-F]{8}$/.test(code),"5 админ создал операцию, код "+code);
ok((await as(A,"select points from transactions where code=$1",[code])).rows[0].points===25000,"5b 250 г = 25000 (серверная формула)");
ok((await as(S1,"select count(*)::int n from transactions")).rows[0].n===0,"6 ученик не видит чужие/нераскрытые операции");
ok((await err(S1,"insert into transactions(code,cat,grams,created_by) values('HACK0001','metal',999,$1)",[S1]))!==null,"7 прямая вставка операции учеником запрещена");
ok((await err(S1,"update transactions set claimed_by=$1 where code=$2",[S1,code]))!==null,"7b прямое обновление операции запрещено");
ok((await err(S1,"update profiles set role='admin' where id=$1",[S1]))!==null,"7c самоповышение до admin запрещено");
ok((await err(S1,"insert into purchases(student_id,reward_id,price) values($1,'pen',1)",[S1]))!==null,"7d прямая запись покупки запрещена");
ok((await err(S1,"update rewards set price=100 where id='tote'"))===null&&(await adm("select price from rewards where id='tote'")).rows[0].price===15000,"7e ученик не меняет цены (0 строк обновлено)");
ok((await as(S1,"select count(*)::int n from profiles")).rows[0].n===1,"8 ученик видит только свой профиль");
ok((await as(A,"select count(*)::int n from profiles")).rows[0].n>=4,"8b админ видит всех");
ok((await err(S1,"select * from settings")||"x")&&(await as(S1,"select count(*)::int n from settings")).rows[0].n===0,"8c школьный код ученику не виден");
// lookup/confirm
ok((await as(S1,"select lookup_tx($1) r",[code])).rows[0].r.state==="ok","9 lookup: ok");
ok((await as(S1,"select lookup_tx('ZZZZZZZZ') r")).rows[0].r.state==="missing","9b lookup: нет такой");
const c1=(await as(S1,"select confirm_tx($1) r",[code])).rows[0].r;ok(c1.ok&&c1.points===25000,"10 подтверждение начислило 25000");
const c2=(await as(S2,"select confirm_tx($1) r",[code])).rows[0].r;ok(!c2.ok&&c2.error==="used","10b повторное использование другим учеником отклонено");
const c3=(await as(S1,"select confirm_tx($1) r",[code])).rows[0].r;ok(!c3.ok&&c3.error==="used","10c повтор тем же учеником отклонён");
ok((await as(S1,"select count(*)::int n from transactions")).rows[0].n===1&&(await as(S2,"select count(*)::int n from transactions")).rows[0].n===0,"11 каждый видит только свои завершённые операции");
// просрочка и назначение
const c5=(await as(A,"select create_tx('paper',10,$1) c",[S2])).rows[0].c;
ok((await as(S1,"select confirm_tx($1) r",[c5])).rows[0].r.error==="other","12 QR для другого ученика отклонён");
await db.exec("reset role");const c6=(await as(A,"select create_tx('metal',10,null) c")).rows[0].c;await db.exec("reset role");await db.query("update transactions set expires_at=now()-interval '1 minute' where code=$1",[c6]);
ok((await as(S2,"select confirm_tx($1) r",[c6])).rows[0].r.error==="expired","13 просроченный QR отклонён сервером");
// покупки
ok((await as(S2,"select buy_reward('pen') r")).rows[0].r.error==="no","14 покупка без баллов отклонена");
const b=(await as(S1,"select buy_reward('tote') r")).rows[0].r;ok(b.ok&&b.balance===10000,"15 покупка за 15000 при 25000: остаток 10000");
const b2=(await as(S1,"select buy_reward('tote') r")).rows[0].r;ok(!b2.ok&&b2.error==="no","15b вторая покупка при 10000 отклонена");
ok((await as(S2,"select count(*)::int n from purchases")).rows[0].n===0&&(await as(S1,"select count(*)::int n from purchases")).rows[0].n===1,"16 покупки видны только владельцу");
ok((await as(A,"select count(*)::int n from purchases")).rows[0].n===1,"16b админ видит все покупки");
await as(A,"update rewards set price=20000 where id='pen'");ok((await adm("select price from rewards where id='pen'")).rows[0].price===20000,"17 админ меняет цену");
ok((await err(A,"insert into rewards(id,name,emoji,cat,price,custom) values('c1','Mug','☕','merch',4000,true)"))===null,"17b админ добавляет награду");
ok((await err(S1,"insert into rewards(id,name,cat,price,custom) values('c2','X','merch',100,true)"))!==null,"17c ученик награду добавить не может");
ok((await err(null,"select * from transactions"))!==null,"18 аноним не читает данные");
ok((await err(null,"select lookup_tx('AAAA')")||"").length>0,"18b аноним не вызывает функции");
await as(S1,"select set_lang('kk')");ok((await adm("select lang from profiles where id=$1",[S1])).rows[0].lang==="kk","19 set_lang");
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})().catch(e=>{console.error("CRASH",e.message);process.exit(2)});
