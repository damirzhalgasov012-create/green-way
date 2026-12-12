const {PGlite}=require("@electric-sql/pglite");const fs=require("fs");
(async()=>{
const db=new PGlite();
await db.exec(`create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$;
create role anon; create role authenticated;`);
await db.exec(fs.readFileSync(require("path").join(__dirname,"..","supabase-version","supabase","schema.sql"),"utf8"));
await db.exec(fs.readFileSync(require("path").join(__dirname,"..","supabase-version","supabase","machine.sql"),"utf8"));
await db.exec("grant usage on schema public, auth to anon, authenticated");
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?"PASS ":"FAIL ")+m)};
async function as(uid,q,p){await db.exec(`reset role; select set_config('request.jwt.sub','${uid||""}',false); set role ${uid?"authenticated":"anon"}`);return db.query(q,p)}
async function err(uid,q,p){try{await as(uid,q,p);return null}catch(e){return e.message}}
async function mk(meta){await db.exec("reset role");return (await db.query("insert into auth.users(raw_user_meta_data) values($1) returning id",[JSON.stringify(meta)])).rows[0].id}
const A=await mk({name:"Machine Admin",cls:"11A"});await db.exec("reset role");await db.query("update profiles set role='admin' where id=$1",[A]);
const S=await mk({name:"Damir Z",cls:"10A"}),S2=await mk({name:"Other S",cls:"9B"});
ok((await err(S,"select create_machine_tx('plastic',15,'Plastic Bottle','GW-MACHINE-001')")||"").includes("forbidden"),"student cannot create machine tx");
ok((await err(null,"select create_machine_tx('plastic',15,'Plastic Bottle','GW-MACHINE-001')"))!==null,"anon cannot create machine tx");
ok((await err(A,"select create_machine_tx('glass',15,'Jar','GW-MACHINE-001')")||"").includes("bad_category"),"bad category rejected");
ok((await err(A,"select create_machine_tx('metal',0,'Can','GW-MACHINE-001')")||"").includes("bad_weight"),"zero weight rejected");
ok((await err(A,"select create_machine_tx('metal',12,'Can','hack')"))!==null,"bad machine id rejected");
const r=(await as(A,"select create_machine_tx('plastic',17.6,'Plastic Bottle','GW-MACHINE-001') r")).rows[0].r;
ok(/^[0-9A-F]{8}$/.test(r.code)&&r.grams===18&&r.points===1800,"machine tx: code "+r.code+", 17.6 g -> 18 g -> 1800 points (server)");
ok(Math.round((Date.parse(r.expires_at)-Date.parse(r.created_at))/60000)===10,"expires in 10 minutes");
const l=(await as(S,"select lookup_tx($1) r",[r.code])).rows[0].r;ok(l.state==="ok"&&l.item==="Plastic Bottle"&&l.machine==="GW-MACHINE-001"&&l.points===1800,"student lookup sees item, machine, points");
const c=(await as(S,"select confirm_tx($1) r",[r.code])).rows[0].r;ok(c.ok&&c.points===1800&&c.item==="Plastic Bottle","confirm credits 1800");
ok((await as(S2,"select confirm_tx($1) r",[r.code])).rows[0].r.error==="used","second student rejected (used)");
ok((await as(S,"select confirm_tx($1) r",[r.code])).rows[0].r.error==="used","same student again rejected");
const st=(await as(A,"select claimed_at is not null as done from transactions where code=$1",[r.code])).rows[0];ok(st.done,"machine (admin) sees the tx as claimed");
ok((await as(S,"select coalesce(sum(points),0)::int b from transactions where claimed_by=auth.uid()")).rows[0].b===1800,"student balance 1800");
const r2=(await as(A,"select create_machine_tx('metal',12.9,'Metal Can','GW-MACHINE-001') r")).rows[0].r;await db.exec("reset role");await db.query("update transactions set expires_at=now()-interval '1 second' where code=$1",[r2.code]);
ok((await as(S,"select confirm_tx($1) r",[r2.code])).rows[0].r.error==="expired","expired QR rejected by server");
ok((await err(S,"update transactions set claimed_by=$1 where code=$2",[S,r2.code]))!==null,"direct update by student forbidden");
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
