const express=require("express"),Db=require("better-sqlite3"),bcrypt=require("bcryptjs"),crypto=require("crypto"),fs=require("fs"),path=require("path");
const D=__dirname,UP=path.join(D,"uploads");fs.mkdirSync(UP,{recursive:true});fs.mkdirSync(path.join(D,"data"),{recursive:true});
const db=new Db(path.join(D,"data","campus.db"));db.pragma("journal_mode=WAL");db.pragma("foreign_keys=ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,role TEXT NOT NULL CHECK(role IN('student','faculty','admin')),login_id TEXT NOT NULL UNIQUE,name TEXT NOT NULL,pw TEXT NOT NULL,branch TEXT,adm TEXT CHECK(adm IN('regular','lateral')),adm_year INT,grad_year INT,phone TEXT,counsellor_id INT REFERENCES users(id),created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS activities(id INTEGER PRIMARY KEY,student_id INT NOT NULL REFERENCES users(id),title TEXT NOT NULL,cat TEXT NOT NULL,date TEXT NOT NULL,claimed INT NOT NULL CHECK(claimed>0),approved INT NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'Submitted' CHECK(status IN('Submitted','Under Review','Changes Requested','Approved','Rejected','Withdrawn')),feedback TEXT DEFAULT '',ev_name TEXT,ev_file TEXT,ev_type TEXT,reviewer_id INT,reviewed_at TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS cats(name TEXT PRIMARY KEY,max INT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,ts TEXT DEFAULT CURRENT_TIMESTAMP,actor TEXT,action TEXT,detail TEXT);
CREATE INDEX IF NOT EXISTS ix_act_student ON activities(student_id);CREATE INDEX IF NOT EXISTS ix_user_cn ON users(counsellor_id);`);
const q=(s,...p)=>db.prepare(s).all(...p),one=(s,...p)=>db.prepare(s).get(...p),run=(s,...p)=>db.prepare(s).run(...p);
const log=(u,a,d)=>run("INSERT INTO audit(actor,action,detail) VALUES(?,?,?)",u?u.login_id:"system",a,d);
let SECRET=(one("SELECT v FROM settings WHERE k='secret'")||{}).v;if(!SECRET){SECRET=crypto.randomBytes(32).toString("hex");run("INSERT INTO settings VALUES('secret',?)",SECRET)}
const BR={CS:"Computer Science and Engineering",CD:"Computer Science (Data Science)",IS:"Information Science",EC:"Electronics and Communication",EE:"Electrical and Electronics",ME:"Mechanical Engineering",CV:"Civil Engineering",AI:"Artificial Intelligence and ML",BT:"Biotechnology"};
const parseUsn=u=>{const m=/^\d[A-Z]{2}(\d{2})([A-Z]{2,3})\d{3}$/.exec(u);return m?{year:2000+ +m[1],branch:BR[m[2]]||""}:null};
// ---- first-run seed (demo data unless SEED_DEMO=0) ----
if(!one("SELECT 1 x FROM users")){
 const h=p=>bcrypt.hashSync(p,10),ap=process.env.ADMIN_PASSWORD||"campus123";
 run("INSERT OR IGNORE INTO settings VALUES('req_regular','100')");run("INSERT OR IGNORE INTO settings VALUES('req_lateral','75')");
 Object.entries({"Social service":25,"Sports":20,"Technical events":30,"Cultural":20,"Environmental":20,"Internship":40}).forEach(([n,m])=>run("INSERT INTO cats VALUES(?,?)",n,m));
 run("INSERT INTO users(role,login_id,name,pw) VALUES('admin','ADMIN01','Administrator',?)",h(ap));
 if(process.env.SEED_DEMO!=="0"){
  const f=(id,n)=>run("INSERT INTO users(role,login_id,name,pw) VALUES('faculty',?,?,?)",id,n,h("campus123")).lastInsertRowid,c1=f("FAC001","Dr. Kavitha Rao"),c2=f("FAC002","Prof. Suresh Menon");
  const s=(id,n,adm,c)=>{const p=parseUsn(id);return run("INSERT INTO users(role,login_id,name,pw,branch,adm,adm_year,grad_year,counsellor_id) VALUES('student',?,?,?,?,?,?,?,?)",id,n,h("campus123"),p.branch,adm,p.year,p.year+(adm==="regular"?4:3),c).lastInsertRowid};
  const a=s("1RV25CD049","Aarav Nair","regular",c1),b=s("1RV24EC112","Meera Iyer","lateral",c1),c=s("1RV25ME031","Rohan Das","regular",c2);
  const ac=(st,t,cat,d,cl,ap2,s2,fb)=>run("INSERT INTO activities(student_id,title,cat,date,claimed,approved,status,feedback) VALUES(?,?,?,?,?,?,?,?)",st,t,cat,d,cl,ap2,s2,fb);
  ac(a,"NSS blood donation camp","Social service","2026-08-14",10,10,"Approved","Certificate verified.");ac(a,"Inter-college hackathon","Technical events","2026-09-02",15,12,"Approved","Approved at 12.");
  ac(a,"Campus tree plantation","Environmental","2026-09-20",8,0,"Submitted","");ac(b,"Robotics workshop volunteer","Technical events","2026-10-01",12,0,"Submitted","");ac(c,"Summer internship, 4 weeks","Internship","2026-07-10",20,0,"Under Review","");
 }
 console.log("First run: created admin ADMIN01 (password from ADMIN_PASSWORD, default campus123).");
}
const target=u=>+one("SELECT v FROM settings WHERE k=?","req_"+u.adm).v;
const stats=id=>one("SELECT COALESCE(SUM(CASE WHEN status='Approved' THEN approved END),0) a,COALESCE(SUM(CASE WHEN status IN('Submitted','Under Review','Changes Requested') THEN claimed END),0) p FROM activities WHERE student_id=?",id);
const RV="SELECT a.id,a.title,a.cat,a.date,a.claimed,a.approved,a.status,a.feedback,a.ev_type,a.ev_name,a.created,u.name sname,u.login_id usn,u.branch,c.name counsellor FROM activities a JOIN users u ON u.id=a.student_id LEFT JOIN users c ON c.id=u.counsellor_id";
// ---- helpers ----
const bad=(m,c=400)=>{throw{code:c,msg:m}},h=f=>(req,res)=>{try{f(req,res)}catch(e){e.code&&e.msg?res.status(e.code).json({error:e.msg}):(console.error(e),res.status(500).json({error:"Server error."}))}};
const mac=s=>crypto.createHmac("sha256",SECRET).update(s).digest("base64url");
function sess(req,_,next){req.user=null;const m=/(?:^|; )sid=([^;]+)/.exec(req.headers.cookie||"");if(m){const[s,sig]=decodeURIComponent(m[1]).split("."),e=s?mac(s):"";if(sig&&sig.length===e.length&&crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(e))){const[id,exp]=s.split(":");if(+exp>Date.now())req.user=one("SELECT id,role,login_id,name,branch,adm,adm_year,grad_year,phone,counsellor_id FROM users WHERE id=?",+id)||null}}next()}
const need=(...r)=>(req,res,next)=>!req.user?res.status(401).json({error:"Sign in required."}):r.length&&!r.includes(req.user.role)?res.status(403).json({error:"You do not have access to this."}):next();
const app=express();app.disable("x-powered-by");
app.use((req,res,next)=>{res.set({"X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'"});next()});
app.use(express.json({limit:"8mb"}));app.use(sess);
app.use("/api",(req,res,next)=>req.method!=="GET"&&req.headers["x-cp"]!=="1"?res.status(403).json({error:"Request blocked."}):next());
// ---- auth ----
const tries=new Map();
app.post("/api/login",h((req,res)=>{const b=req.body||{},id=String(b.id||"").trim().toUpperCase(),pw=String(b.password||""),k=req.ip+id,t=tries.get(k)||{n:0,at:Date.now()};
 if(Date.now()-t.at>9e5){t.n=0;t.at=Date.now()}if(t.n>=8)bad("Too many attempts. Try again in 15 minutes.",429);
 const u=one("SELECT * FROM users WHERE login_id=?",id),ok=u&&(b.kind==="student"?u.role==="student":u.role!=="student")&&bcrypt.compareSync(pw,u.pw);
 if(!ok){t.n++;tries.set(k,t);bad("ID or password is incorrect.",401)}tries.delete(k);
 const s=u.id+":"+(Date.now()+288e5);res.cookie("sid",s+"."+mac(s),{httpOnly:true,sameSite:"lax",maxAge:288e5,secure:process.env.NODE_ENV==="production"});log(u,"Signed in","");res.json({ok:1})}));
app.post("/api/logout",(req,res)=>{res.clearCookie("sid");res.json({ok:1})});
app.get("/api/me",(req,res)=>res.json({user:req.user}));
app.get("/api/counsellors",(req,res)=>res.json(q("SELECT id,name,login_id FROM users WHERE role='faculty' ORDER BY name")));
app.get("/api/usn/:u",(req,res)=>res.json(parseUsn(String(req.params.u).toUpperCase())||{}));
app.get("/api/cats",need(),(req,res)=>res.json(q("SELECT name,max FROM cats ORDER BY name")));
app.post("/api/register",h((req,res)=>{const b=req.body||{},usn=String(b.id||"").trim().toUpperCase(),name=String(b.name||"").trim(),p=parseUsn(usn),pw=String(b.password||"");
 if(!p)bad("Your USN must look like 1RV25CD049.");if(name.length<2||name.length>80)bad("Enter your full name.");
 if(!["regular","lateral"].includes(b.adm))bad("Choose an admission type.");
 const branch=p.branch||String(b.branch||"").trim().slice(0,80);if(!branch)bad("Enter your branch.");
 if(!one("SELECT 1 x FROM users WHERE id=? AND role='faculty'",+b.counsellor))bad("Choose your counsellor.");
 if(pw.length<8||!/[A-Za-z]/.test(pw)||!/\d/.test(pw))bad("Password needs 8 or more characters, with letters and numbers.");
 try{run("INSERT INTO users(role,login_id,name,pw,branch,adm,adm_year,grad_year,counsellor_id) VALUES('student',?,?,?,?,?,?,?,?)",usn,name,bcrypt.hashSync(pw,10),branch,b.adm,p.year,p.year+(b.adm==="regular"?4:3),+b.counsellor)}catch(e){bad("This USN cannot be registered. Try signing in or contact your counsellor.")}
 log({login_id:usn},"Registered account",name);res.json({ok:1})}));
// ---- student ----
app.get("/api/my",need("student"),h((req,res)=>{const u=req.user,s=stats(u.id);res.json({user:{...u,counsellor:(one("SELECT name FROM users WHERE id=?",u.counsellor_id)||{}).name},required:target(u),approved:s.a,pending:s.p,acts:q("SELECT id,title,cat,date,claimed,approved,status,feedback FROM activities WHERE student_id=? ORDER BY id DESC",u.id)})}));
app.patch("/api/profile",need("student"),h((req,res)=>{const b=req.body||{},n=String(b.name||"").trim(),p=String(b.phone||"").trim();
 if(n.length<2||n.length>80)bad("Enter your full name.");if(p&&!/^[0-9+ ]{6,15}$/.test(p))bad("Enter a valid phone number.");
 run("UPDATE users SET name=?,phone=? WHERE id=?",n,p,req.user.id);log(req.user,"Updated profile","");res.json({ok:1})}));
const EXT={".pdf":["application/pdf",[0x25,0x50,0x44,0x46]],".png":["image/png",[0x89,0x50,0x4e,0x47]],".jpg":["image/jpeg",[0xff,0xd8,0xff]],".jpeg":["image/jpeg",[0xff,0xd8,0xff]]};
app.post("/api/activities",need("student"),h((req,res)=>{const b=req.body||{},u=req.user,title=String(b.title||"").trim(),cat=one("SELECT * FROM cats WHERE name=?",String(b.cat)),claimed=Number(b.claimed),f=b.file||{};
 if(!title||title.length>100)bad("Enter a title (100 characters or fewer).");if(!cat)bad("Choose a category.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(b.date||"")||b.date>new Date().toISOString().slice(0,10))bad("Enter a valid date that is not in the future.");
 if(!Number.isInteger(claimed)||claimed<1||claimed>cat.max)bad(`Claimed points must be a whole number from 1 to ${cat.max}.`);
 const ext=path.extname(String(f.name||"")).toLowerCase(),E=EXT[ext];if(!E||typeof f.data!=="string")bad("Attach a PDF, JPG or PNG as evidence.");
 const buf=Buffer.from(f.data,"base64");if(!buf.length||buf.length>5242880)bad("Evidence must be 5 MB or smaller.");
 if(!E[1].every((x,i)=>buf[i]===x))bad("The file content does not match its type.");
 if(one("SELECT 1 x FROM activities WHERE student_id=? AND lower(title)=lower(?) AND date=? AND status!='Withdrawn'",u.id,title,b.date))bad("You already submitted this activity on that date.");
 const fn=crypto.randomUUID()+ext;fs.writeFileSync(path.join(UP,fn),buf);
 run("INSERT INTO activities(student_id,title,cat,date,claimed,ev_name,ev_file,ev_type) VALUES(?,?,?,?,?,?,?,?)",u.id,title,cat.name,b.date,claimed,path.basename(String(f.name)).slice(0,100),fn,E[0]);
 log(u,"Submitted activity",title);res.json({ok:1})}));
app.post("/api/activities/:id/withdraw",need("student"),h((req,res)=>{const r=run("UPDATE activities SET status='Withdrawn' WHERE id=? AND student_id=? AND status IN('Submitted','Changes Requested')",+req.params.id,req.user.id);
 if(r.changes!==1)bad("This activity can no longer be withdrawn.",409);log(req.user,"Withdrew activity","#"+req.params.id);res.json({ok:1})}));
// ---- evidence: owner, their counsellor, or admin only ----
app.get("/api/evidence/:id",need(),h((req,res)=>{const u=req.user,a=one("SELECT a.ev_file,a.ev_type,a.student_id,s.counsellor_id cid FROM activities a JOIN users s ON s.id=a.student_id WHERE a.id=?",+req.params.id);
 if(!a||!a.ev_file||!(u.role==="admin"||(u.role==="student"&&a.student_id===u.id)||(u.role==="faculty"&&a.cid===u.id)))bad("Evidence not found.",404);
 res.set({"Content-Type":a.ev_type,"Content-Disposition":"inline","Content-Security-Policy":"sandbox","Cache-Control":"private, no-store"});res.sendFile(path.join(UP,a.ev_file))}));
// ---- faculty: profile update ----
app.patch("/api/faculty/profile",need("faculty"),h((req,res)=>{const b=req.body||{},n=String(b.name||"").trim(),p=String(b.phone||"").trim();
 if(n.length<2||n.length>80)bad("Enter your full name.");if(p&&!/^[0-9+ ]{6,15}$/.test(p))bad("Enter a valid phone number.");
 run("UPDATE users SET name=?,phone=? WHERE id=?",n,p,req.user.id);log(req.user,"Updated profile","");res.json({ok:1})}));
// ---- faculty: single student detail (faculty sees only own students) ----
app.get("/api/student/:id",need("faculty","admin"),h((req,res)=>{const u=req.user,sid=+req.params.id;
 const s=one("SELECT id,login_id,name,branch,adm,adm_year,grad_year,phone,counsellor_id FROM users WHERE id=? AND role='student'",sid);
 if(!s)bad("Student not found.",404);
 if(u.role==="faculty"&&s.counsellor_id!==u.id)bad("You can only view your own students.",403);
 const st=stats(sid),req_pts=+one("SELECT v FROM settings WHERE k=?","req_"+s.adm).v;
 const acts=q("SELECT id,title,cat,date,claimed,approved,status,feedback,ev_type,ev_name FROM activities WHERE student_id=? ORDER BY id DESC",sid);
 res.json({student:{...s,approved:st.a,pending:st.p,required:req_pts},acts})}));
// ---- faculty: list their own students with point summaries ----
app.get("/api/my-students",need("faculty"),h((req,res)=>{const u=req.user;
 const students=q("SELECT id,login_id,name,branch,adm,adm_year,grad_year,phone FROM users WHERE counsellor_id=? AND role='student' ORDER BY name",u.id);
 const result=students.map(s=>{const st=stats(s.id);const req_pts=+one("SELECT v FROM settings WHERE k=?","req_"+s.adm).v;return{...s,approved:st.a,pending:st.p,required:req_pts}});
 res.json(result)}));
// ---- review: faculty see only their students, admin sees all ----
app.get("/api/review",need("faculty","admin"),h((req,res)=>{const u=req.user,w=[],p=[];
 if(u.role==="faculty"){w.push("u.counsellor_id=?");p.push(u.id)}
 if(req.query.status){w.push("a.status=?");p.push(String(req.query.status))}
 if(req.query.q){const s="%"+req.query.q+"%";w.push("(a.title LIKE ? OR u.name LIKE ? OR u.login_id LIKE ?)");p.push(s,s,s)}
 res.json(q(RV+(w.length?" WHERE "+w.join(" AND "):"")+" ORDER BY (a.status IN('Submitted','Under Review')) DESC,a.id DESC LIMIT 500",...p))}));
app.post("/api/review/:id",need("faculty","admin"),h((req,res)=>{const u=req.user,b=req.body||{},id=+req.params.id,dec=b.decision,cm=String(b.comment||"").trim().slice(0,500);
 if(!["Approved","Rejected","Changes Requested"].includes(dec))bad("Choose a decision.");
 db.transaction(()=>{const a=one("SELECT a.*,s.counsellor_id cid,s.name sname FROM activities a JOIN users s ON s.id=a.student_id WHERE a.id=?",id);
  if(!a||(u.role==="faculty"&&a.cid!==u.id))bad("Submission not found.",404);
  if(!["Submitted","Under Review"].includes(a.status))bad("This submission has already been decided.",409);
  if(dec!=="Approved"&&!cm)bad("Add a comment so the student knows what to fix.");
  const cap=Math.min(one("SELECT max FROM cats WHERE name=?",a.cat).max,a.claimed),pts=dec==="Approved"?Number(b.points):0;
  if(dec==="Approved"&&(!Number.isInteger(pts)||pts<0||pts>cap))bad(`Points must be a whole number from 0 to ${cap}.`);
  const r=run("UPDATE activities SET status=?,approved=?,feedback=?,reviewer_id=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status IN('Submitted','Under Review')",dec,pts,cm||"Approved.",u.id,id);
  if(r.changes!==1)bad("This submission has already been decided.",409);
  log(u,dec+" activity",`${a.title} (${a.sname})${dec==="Approved"?", "+pts+" pts":""}`)})();res.json({ok:1})}));
// ---- admin only ----
const A=express.Router();A.use(need("admin"));
A.get("/overview",h((req,res)=>{const st=q("SELECT id,adm FROM users WHERE role='student'"),met=st.filter(s=>stats(s.id).a>=target(s)).length;
 res.json({students:st.length,faculty:one("SELECT COUNT(*) n FROM users WHERE role='faculty'").n,total:one("SELECT COUNT(*) n FROM activities").n,met,byStatus:q("SELECT status,COUNT(*) n FROM activities GROUP BY status"),byCat:q("SELECT cat,COUNT(*) n,SUM(approved) pts FROM activities WHERE status='Approved' GROUP BY cat")})}));
A.get("/users",h((req,res)=>{const role=req.query.role==="faculty"?"faculty":"student",s="%"+(req.query.q||"")+"%";
 res.json(q("SELECT u.id,u.login_id,u.name,u.branch,u.adm,u.adm_year,u.grad_year,u.phone,u.counsellor_id,c.name counsellor,u.created,(SELECT COALESCE(SUM(approved),0) FROM activities WHERE student_id=u.id AND status='Approved') approved,(SELECT COUNT(*) FROM users WHERE counsellor_id=u.id) students FROM users u LEFT JOIN users c ON c.id=u.counsellor_id WHERE u.role=? AND (u.name LIKE ? OR u.login_id LIKE ?) ORDER BY u.name LIMIT 500",role,s,s).map(r=>({...r,required:role==="student"?+one("SELECT v FROM settings WHERE k=?","req_"+r.adm).v:null})))}));
A.put("/users/:id/counsellor",h((req,res)=>{const c=+req.body.counsellor_id;if(!one("SELECT 1 x FROM users WHERE id=? AND role='faculty'",c))bad("Choose a valid counsellor.");
 const r=run("UPDATE users SET counsellor_id=? WHERE id=? AND role='student'",c,+req.params.id);if(!r.changes)bad("Student not found.",404);log(req.user,"Reassigned counsellor",`student #${req.params.id} to #${c}`);res.json({ok:1})}));
A.post("/faculty",h((req,res)=>{const b=req.body||{},id=String(b.id||"").trim().toUpperCase(),n=String(b.name||"").trim(),pw=String(b.password||"");
 if(!/^[A-Z0-9]{4,15}$/.test(id)||n.length<2||pw.length<8)bad("Enter a teacher ID (4 to 15 letters or digits), a name, and a password of 8 or more characters.");
 try{run("INSERT INTO users(role,login_id,name,pw) VALUES('faculty',?,?,?)",id,n,bcrypt.hashSync(pw,10))}catch(e){bad("That teacher ID already exists.",409)}log(req.user,"Created teacher",id);res.json({ok:1})}));
A.get("/rules",h((req,res)=>res.json({regular:+one("SELECT v FROM settings WHERE k='req_regular'").v,lateral:+one("SELECT v FROM settings WHERE k='req_lateral'").v,cats:q("SELECT name,max FROM cats ORDER BY name")})));
A.put("/rules",h((req,res)=>{const b=req.body||{},ok=n=>Number.isInteger(n)&&n>0&&n<=1000;if(!ok(b.regular)||!ok(b.lateral))bad("Targets must be whole numbers above 0.");
 db.transaction(()=>{run("UPDATE settings SET v=? WHERE k='req_regular'",String(b.regular));run("UPDATE settings SET v=? WHERE k='req_lateral'",String(b.lateral));
  for(const c of b.cats||[]){if(!Number.isInteger(c.max)||c.max<0||c.max>1000)bad("Invalid category maximum.");run("UPDATE cats SET max=? WHERE name=?",c.max,String(c.name))}
  log(req.user,"Changed point rules",`regular ${b.regular}, lateral ${b.lateral}`)})();res.json({ok:1})}));
A.get("/audit",h((req,res)=>res.json(q("SELECT ts,actor,action,detail FROM audit ORDER BY id DESC LIMIT 300"))));
A.get("/export.csv",h((req,res)=>{const c=v=>{v=String(v??"");if(/^[=+\-@\t\r]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'},cols=["usn","sname","branch","counsellor","title","cat","date","claimed","approved","status","feedback"];
 const rows=q(RV+" ORDER BY a.id");log(req.user,"Exported CSV",rows.length+" rows");
 res.set({"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=campuspoints_activities.csv"}).send([cols.join(",")].concat(rows.map(r=>cols.map(k=>c(r[k])).join(","))).join("\n"))}));
app.use("/api/admin",A);
app.get("/assets/admin.js",need("admin"),(req,res)=>res.sendFile(path.join(D,"private","admin.js")));
app.use(express.static(path.join(D,"public")));
app.use("/api",(req,res)=>res.status(404).json({error:"Not found."}));
app.listen(process.env.PORT||3000,()=>console.log("CampusPoints running at http://localhost:"+(process.env.PORT||3000)));
