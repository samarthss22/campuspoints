const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const api=async(m,u,b)=>{const r=await fetch("/api"+u,{method:m,headers:{"Content-Type":"application/json","x-cp":"1"},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||"Something went wrong.");return j};
const toast=m=>{const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,2800)};
const BADGE=s=>`<span class="bg ${s.split(" ")[0]}">${esc(s)}</span>`,stat=(v,l)=>`<div class="card stat"><b>${v}</b><span>${l}</span></div>`;
const STAT=["Submitted","Under Review","Changes Requested","Approved","Rejected","Withdrawn"],PEND=["Submitted","Under Review"];
let me=null,tab="",q="",fs="",ACTS=[],REV=[];
const filters=()=>`<div class="row"><input class="grow" id="q" placeholder="Search" aria-label="Search" value="${esc(q)}"><select id="fs" aria-label="Status"><option value="">All statuses</option>${STAT.map(s=>`<option ${fs===s?"selected":""}>${s}</option>`).join("")}</select></div>`;
const NAV={student:[["dash","Dashboard"],["port","Portfolio"]],faculty:[["rev","Review queue"],["stu","My Students"],["prof","My Profile"]]},tabs=()=>me.role==="admin"?Admin.tabs:NAV[me.role];
// ---------- public pages ----------
const shell=b=>`<div class="hero"><div class="pill">${LOGO}<a class="btn s l" href="#/">Home</a></div>${SCENE}<div class="hc" style="margin:auto;padding:24px 16px">${b}</div></div>`;
const land=()=>`<div class="hero"><div class="pill">${LOGO}<a class="btn s p" href="#/login">Sign in</a></div>${SCENE}<div class="hc"><h1>Activity points, verified.</h1><p>Submit your activities, get them reviewed by your counsellor, and track progress to your target.</p><a class="btn p" href="#/login">Student sign in</a> <a class="btn l" href="#/staff">Teacher sign in</a> <a class="btn l" href="#/register">Create account</a></div></div><div class="sec"><h2>One place for every role</h2><div class="three"><div class="card"><h2 style="font-size:24px">Students</h2><p class="mu">Upload certificates, follow each submission, and see which points are approved.</p></div><div class="card"><h2 style="font-size:24px">Counsellors</h2><p class="mu">Review the students assigned to you and view their evidence.</p></div><div class="card"><h2 style="font-size:24px">Administrators</h2><p class="mu">See every record, set the rules, and read the audit log.</p></div></div></div><footer>CampusPoints is a proposed system and not an official college service.</footer>`;
const login=st=>shell(`<form id="lf" data-k="${st?"staff":"student"}" class="card" style="width:min(390px,92vw);text-align:left;padding:26px" novalidate><h1 style="margin:0 0 4px">${st?"Teacher sign in":"Student sign in"}</h1><p class="sub" style="margin-bottom:6px">${st?"Use your teacher ID to continue.":"Use your USN to continue."}</p><label for="u">${st?"Teacher ID":"USN"}</label><input id="u" autocomplete="username"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password"><div class="err" id="le" role="alert"></div><button class="btn p" style="width:100%">Sign in</button><p class="mu" style="margin:14px 0 0"><a href="#/forgot">Forgot password?</a>${st?"":' · <a href="#/register">Create account</a>'}</p><p class="mu" style="margin:8px 0 0">${st?'Are you a student? <a href="#/login">Student sign in</a>':'Are you a teacher? <a href="#/staff">Teacher sign in</a>'}</p></form>`);
const forgot=()=>shell(`<form id="ff" class="card" style="width:min(390px,92vw);text-align:left;padding:26px" novalidate><h1 style="margin:0 0 4px">Reset password</h1><p class="sub">Enter your USN or teacher ID and we will send reset instructions.</p><label for="fu" style="display:block;font-size:13px;font-weight:600;margin:12px 0 4px">USN or teacher ID</label><input id="fu"><div class="mu" id="fm" role="status" style="min-height:18px;margin:10px 0"></div><button class="btn p" style="width:100%">Send reset instructions</button><p class="mu" style="margin:14px 0 0"><a href="#/login">Back to sign in</a></p></form>`);
const register=async()=>{const cs=await api("GET","/counsellors");return shell(`<form id="rf" class="card" style="width:min(560px,94vw);text-align:left;padding:26px" novalidate><h1 style="margin:0 0 4px">Create account</h1><p class="sub" style="margin-bottom:4px">Branch, admission year and graduation year are filled in from your USN and admission type.</p><label for="ru">USN</label><input id="ru" placeholder="1RV25CD049" autocomplete="username"><label for="rn">Full name</label><input id="rn" autocomplete="name"><div class="two"><div><label for="rb">Branch</label><input id="rb"></div><div><label for="ra">Admission type</label><select id="ra"><option value="regular">Regular</option><option value="lateral">Diploma lateral entry</option></select></div><div><label for="ry">Admission year (from USN)</label><input id="ry" readonly></div><div><label for="rg">Graduation year (automatic)</label><input id="rg" readonly></div></div><label for="rc">Counsellor</label><select id="rc"><option value="">Choose your counsellor</option>${cs.map(c=>`<option value="${c.id}">${esc(c.name)} (${esc(c.login_id)})</option>`).join("")}</select><div class="two"><div><label for="rp">Password</label><input id="rp" type="password" autocomplete="new-password"></div><div><label for="rq">Confirm password</label><input id="rq" type="password" autocomplete="new-password"></div></div><div class="err" id="re" role="alert"></div><button class="btn p" style="width:100%">Create account</button><p class="mu" style="margin:12px 0 0">Already registered? <a href="#/login">Sign in</a></p></form>`)};
const PAGES={"":land,login:()=>login(0),staff:()=>login(1),forgot,register};
// ---------- routing ----------
async function route(){const h=location.hash.replace(/^#\/?/,"");
 try{me=(await api("GET","/me")).user}catch(e){me=null}
 if(h==="app"){if(!me){location.hash="#/login";return}document.body.classList.add("in");
  if(me.role==="admin"&&!window.Admin)await new Promise((ok,no)=>{const s=document.createElement("script");s.src="/assets/admin.js";s.onload=ok;s.onerror=no;document.head.append(s)});
  if(!tabs().some(t=>t[0]===tab))tab=tabs()[0][0];await view()}
 else{document.body.classList.remove("in");$("#pub").innerHTML=await(PAGES[h]||land)();scrollTo(0,0)}}
async function view(){$("#nav").innerHTML=tabs().map(([k,l])=>`<button class="nav ${tab===k?"on":""}" data-tab="${k}">${l}</button>`).join("");
 try{let h;if(me.role==="student")h=await student();else if(me.role==="faculty"){if(tab==="stu")h=await facStudentsPage();else if(tab==="prof")h=await facProfilePage();else h=await reviewPage()}else h=await Admin.render(tab);
  $("#m").innerHTML=h;if(me.role==="faculty"&&tab==="rev")await loadReview();if(me.role==="admin"&&(tab==="act"))await loadReview();if(me.role==="admin"&&tab==="stu")await Admin.fillStu()}
 catch(e){$("#m").innerHTML=`<div class="card empty">${esc(e.message)}</div>`}}
// ---------- student ----------
const actTable=l=>l.length?`<div class="tw"><table><thead><tr><th>Activity</th><th>Date</th><th>Claimed</th><th>Approved</th><th>Status</th><th>Feedback</th></tr></thead><tbody>${l.map(a=>`<tr><td><b>${esc(a.title)}</b><div class="mu">${esc(a.cat)}</div></td><td>${esc(a.date)}</td><td>${a.claimed}</td><td>${a.status==="Approved"?a.approved:"–"}</td><td>${BADGE(a.status)}</td><td><span class="mu">${esc(a.feedback)||"–"}</span>${["Submitted","Changes Requested"].includes(a.status)?` <button class="btn s d" data-wd="${a.id}">Withdraw</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">No activities match. Clear the filters or submit a new activity.</div>';
const fAct=()=>ACTS.filter(a=>(!fs||a.status===fs)&&(!q||(a.title+a.cat).toLowerCase().includes(q.toLowerCase())));
async function student(){const d=await api("GET","/my"),u=d.user;ACTS=d.acts;
 if(tab==="port"){const ap=ACTS.filter(a=>a.status==="Approved");return`<h1>Portfolio</h1><p class="sub">The official portfolio lists approved activities only.</p><div class="card noprint" style="margin-bottom:14px"><h2>My details</h2><form id="pf" class="two"><div><label for="pn">Full name</label><input id="pn" maxlength="80" value="${esc(u.name)}"></div><div><label for="pp">Phone</label><input id="pp" maxlength="15" inputmode="tel" value="${esc(u.phone||"")}"></div><div><label for="pb">Branch (from USN)</label><input id="pb" readonly value="${esc(u.branch)}"></div><div><label for="pg">Graduation year (automatic)</label><input id="pg" readonly value="${u.grad_year}"></div><div><button class="btn p">Save details</button></div></form></div><div class="row noprint"><button class="btn p" data-print>Print or save as PDF</button></div><div class="card"><h2>${esc(u.name)} · ${esc(u.login_id)}</h2><p class="mu">${esc(u.branch)} · Counsellor ${esc(u.counsellor||"not assigned")} · Approved ${d.approved} of ${d.required} points</p>${ap.length?ap.map(a=>`<div class="pf"><b>${esc(a.title)}</b> <span class="bg Approved">${a.approved} pts</span><div class="mu">${esc(a.cat)} · ${esc(a.date)}</div></div>`).join(""):'<div class="empty">No approved activities yet.</div>'}</div>`}
 const pc=Math.round(d.approved/d.required*100);
 return`<h1>Hello, ${esc(u.name.split(" ")[0])}</h1><p class="sub">${esc(u.login_id)} · ${esc(u.branch)} · ${u.adm==="regular"?"Regular admission":"Diploma lateral entry"}</p><div class="cards">${stat(d.required,"Required points")}${stat(d.approved,"Approved points")}${stat(d.pending,"Pending (not official)")}${stat(Math.max(0,d.required-d.approved),"Remaining")}</div><div class="card" style="margin-bottom:16px"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>Progress toward target</b><b>${pc}%</b></div><div class="bar" role="progressbar" aria-valuenow="${Math.min(100,pc)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100,pc)}%"></i></div><p class="mu" style="margin:8px 0 0">Only approved points count.</p></div><div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">My activities</h2><button class="btn g" data-new>Submit activity</button></div>${filters()}<div id="tbl">${actTable(fAct())}</div></div>`}
async function newDlg(){const cs=await api("GET","/cats"),d=$("#dlg");d.innerHTML=`<form id="af"><h2>Submit activity</h2><label for="t">Title</label><input id="t" maxlength="100"><label for="c">Category</label><select id="c">${cs.map(c=>`<option value="${esc(c.name)}">${esc(c.name)} (max ${c.max})</option>`).join("")}</select><div class="two"><div><label for="d">Date</label><input id="d" type="date"></div><div><label for="p">Claimed points</label><input id="p" type="number" min="1"></div></div><label for="f">Evidence (PDF, JPG, PNG, max 5 MB)</label><input id="f" type="file" accept=".pdf,.jpg,.jpeg,.png"><div class="err" id="e" role="alert"></div><div class="row" style="justify-content:flex-end;margin:12px 0 0"><button type="button" class="btn" data-x>Cancel</button><button class="btn g">Submit for review</button></div></form>`;d.showModal()}
// ---------- review queue (counsellor: own students, admin: everyone) ----------
const reviewPage=async()=>`<h1>${me.role==="admin"?"All activities":"Review queue"}</h1><p class="sub">${me.role==="admin"?"Every submission in the system. You can review any of them.":esc(me.name)+" · students assigned to you"}</p><div class="card">${filters()}<div id="tbl"></div></div>`;
async function loadReview(){REV=await api("GET",`/review?status=${encodeURIComponent(fs)}&q=${encodeURIComponent(q)}`);$("#tbl").innerHTML=REV.length?`<div class="tw"><table><thead><tr><th>Student</th><th>Activity</th><th>Date</th><th>Claimed</th><th>Approved</th><th>Status</th><th>Action</th></tr></thead><tbody>${REV.map(a=>`<tr><td>${esc(a.sname)}<div class="mu">${esc(a.usn)}${me.role==="admin"?" · "+esc(a.counsellor||"unassigned"):""}</div></td><td><b>${esc(a.title)}</b><div class="mu">${esc(a.cat)}</div></td><td>${esc(a.date)}</td><td>${a.claimed}</td><td>${a.status==="Approved"?a.approved:"–"}</td><td>${BADGE(a.status)}</td><td>${PEND.includes(a.status)?`<button class="btn s p" data-rev="${a.id}">Review</button>`:`<button class="btn s" data-rev="${a.id}">View</button>`}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">No submissions match.</div>'}
function revDlg(id){const a=REV.find(x=>x.id==id),d=$("#dlg"),pend=PEND.includes(a.status),ev=!a.ev_type?'<p class="mu">No evidence attached.</p>':`<div style="margin:10px 0"><b style="font-size:13px">Evidence: ${esc(a.ev_name)}</b>${a.ev_type.startsWith("image/")?`<img alt="Evidence uploaded by the student" src="/api/evidence/${a.id}" style="display:block;max-width:100%;max-height:260px;margin-top:6px;border:1px solid var(--bd);border-radius:8px">`:""}<div class="row" style="margin:8px 0 0"><a class="btn s" target="_blank" rel="noopener" href="/api/evidence/${a.id}">Open in new tab</a></div></div>`;
 d.innerHTML=`<h2>${esc(a.title)}</h2><p class="mu">${esc(a.sname)} · ${esc(a.cat)} · claimed ${a.claimed}</p>${ev}${pend?`<label for="ap">Points to award</label><input id="ap" type="number" min="0" value="${a.claimed}"><label for="cm">Comment (required to reject or request changes)</label><textarea id="cm" rows="3"></textarea><div class="err" id="e" role="alert"></div><div class="row" style="justify-content:flex-end;margin:12px 0 0"><button class="btn" data-x>Cancel</button><button class="btn" data-dec="Changes Requested">Request changes</button><button class="btn d" data-dec="Rejected">Reject</button><button class="btn g" data-dec="Approved">Approve</button></div>`:`<p>${BADGE(a.status)} <span class="mu">${esc(a.feedback)}</span></p><div class="row" style="justify-content:flex-end"><button class="btn" data-x>Close</button></div>`}`;d.dataset.id=id;d.showModal()}
// ---------- faculty: my students ----------
async function facStudentsPage(){
  const students=await api("GET","/my-students");
  const rows=students.length?`<div class="tw"><table><thead><tr><th>Name</th><th>USN</th><th>Branch</th><th>Admission</th><th>Required</th><th>Approved</th><th>Pending</th><th>Progress</th></tr></thead><tbody>${students.map(s=>{
    const pct=Math.min(100,Math.round(s.approved/s.required*100));
    const met=s.approved>=s.required;
    return`<tr><td><button class="btn-link" data-sid="${s.id}"><b>${esc(s.name)}</b></button>${s.phone?`<div class="mu">${esc(s.phone)}</div>`:""}</td><td class="mu">${esc(s.login_id)}</td><td class="mu">${esc(s.branch||"—")}</td><td class="mu">${s.adm==="regular"?"Regular":"Lateral"}</td><td>${s.required}</td><td><b style="color:var(--ok)">${s.approved}</b></td><td><span style="color:var(--in)">${s.pending}</span></td><td><div style="display:flex;align-items:center;gap:8px;min-width:120px"><div class="bar" style="flex:1"><i style="width:${pct}%"></i></div><span class="mu" style="white-space:nowrap">${pct}%${met?" ✓":""}</span></div></td></tr>`}).join("")}</tbody></table></div>`:'<div class="empty">No students are assigned to you yet.</div>';
  const total=students.length,met=students.filter(s=>s.approved>=s.required).length,totalApproved=students.reduce((a,s)=>a+s.approved,0);
  return`<h1>My Students</h1><p class="sub">${esc(me.name)} · ${total} student${total!==1?"s":""} assigned to you</p>
<div class="cards" style="margin-bottom:16px">${stat(total,"Total students")}${stat(met,"Met target")}${stat(total-met,"Yet to meet")}${stat(totalApproved,"Total approved pts")}</div>
<div class="card">${rows}</div>`}
// ---------- faculty: profile ----------
async function facProfilePage(){
  const u=me;
  return`<h1>My Profile</h1><p class="sub">Manage your account details.</p>
<div class="card" style="max-width:520px">
  <h2>Account information</h2>
  <div class="pf-info" style="margin-bottom:20px">
    <div class="two" style="margin-bottom:12px">
      <div><span class="mu" style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em">Teacher ID</span><div style="font-size:18px;font-weight:700;margin-top:2px">${esc(u.login_id)}</div></div>
      <div><span class="mu" style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em">Role</span><div style="margin-top:2px"><span class="bg Submitted">Faculty</span></div></div>
    </div>
  </div>
  <h2>Edit details</h2>
  <form id="fpf" class="two">
    <div><label for="fpn">Full name</label><input id="fpn" maxlength="80" value="${esc(u.name)}"></div>
    <div><label for="fpp">Phone</label><input id="fpp" maxlength="15" inputmode="tel" value="${esc(u.phone||"")}"></div>
    <div><button class="btn p">Save details</button></div>
  </form>
</div>`}
// ---------- faculty: student detail modal ----------
async function stuDlg(sid){
  const d=$(``#dlg``);
  d.innerHTML=`<p class="mu" style="margin:0">Loading…</p>`;d.showModal();
  let data;
  try{data=await api("GET","/student/"+sid)}catch(x){d.innerHTML=`<p style="color:var(--er)">${esc(x.message)}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-x>Close</button></div>`;return}
  const {student:s,acts}=data;
  const pct=Math.min(100,Math.round(s.approved/s.required*100));
  const met=s.approved>=s.required;
  // status breakdown counts
  const byStatus={};STAT.forEach(st=>{byStatus[st]=acts.filter(a=>a.status===st).length});
  const statusChips=STAT.filter(st=>byStatus[st]>0).map(st=>`${BADGE(st)} <span class="mu" style="font-size:12px">${byStatus[st]}</span>`).join(" ");
  // activities table rows
  const actRows=acts.length?`<div class="tw" style="margin-top:14px"><table><thead><tr><th>Activity</th><th>Category</th><th>Date</th><th>Claimed</th><th>Approved</th><th>Status</th><th>Feedback</th>${me.role==="faculty"?`<th>Evidence</th>`:"" }</tr></thead><tbody>${acts.map(a=>`<tr><td><b>${esc(a.title)}</b></td><td class="mu">${esc(a.cat)}</td><td>${esc(a.date)}</td><td>${a.claimed}</td><td>${a.status==="Approved"?`<b style="color:var(--ok)">${a.approved}</b>`:"–"}</td><td>${BADGE(a.status)}</td><td><span class="mu">${esc(a.feedback)||"–"}</span></td>${me.role==="faculty"&&a.ev_type?`<td><a class="btn s" href="/api/evidence/${a.id}" target="_blank" rel="noopener">View</a></td>`:`<td class="mu">—</td>`}</tr>`).join("")}</tbody></table></div>`:`<div class="empty">No activities submitted yet.</div>`;
  d.innerHTML=`
<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:4px">
  <div>
    <h2 style="margin:0">${esc(s.name)}</h2>
    <p class="mu" style="margin:4px 0 0">${esc(s.login_id)} · ${esc(s.branch||"—")} · ${s.adm==="regular"?"Regular":"Lateral entry"}</p>
  </div>
  <button class="btn s" data-x aria-label="Close">✕</button>
</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0">
  <div class="card stat" style="padding:12px"><b>${s.required}</b><span>Required</span></div>
  <div class="card stat" style="padding:12px"><b style="color:var(--ok)">${s.approved}</b><span>Approved</span></div>
  <div class="card stat" style="padding:12px"><b style="color:var(--in)">${s.pending}</b><span>Pending</span></div>
  <div class="card stat" style="padding:12px"><b>${Math.max(0,s.required-s.approved)}</b><span>Remaining</span></div>
</div>
<div style="margin-bottom:12px">
  <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="font-size:13px;font-weight:600">Progress toward target</span><span style="font-size:13px;font-weight:600">${pct}%${met?" ✓":""}</span></div>
  <div class="bar"><i style="width:${pct}%"></i></div>
</div>
<div style="margin-bottom:14px;display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span style="font-size:12px;font-weight:600;color:var(--mu)">Submissions:</span>${statusChips||`<span class="mu" style="font-size:12px">None</span>`}</div>
<h2 style="margin:0 0 4px">All submitted activities</h2>
${actRows}
<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-x>Close</button></div>`;
  d.dataset.id="";
}
// ---------- events ----------
document.addEventListener("click",async e=>{const t=e.target,g=a=>t.closest(`[${a}]`);try{
 if(g("data-tab")){tab=g("data-tab").dataset.tab;q=fs="";await view()}
 else if(g("data-new"))await newDlg();else if(g("data-x"))$("#dlg").close();else if(g("data-print"))print();
 else if(g("data-rev"))revDlg(g("data-rev").dataset.rev);
 else if(g("data-wd")){await api("POST",`/activities/${g("data-wd").dataset.wd}/withdraw`);toast("Activity withdrawn");await view()}
 else if(g("data-dec")){const dl=$("#dlg");try{await api("POST","/review/"+dl.dataset.id,{decision:g("data-dec").dataset.dec,points:+$("#ap").value,comment:$("#cm").value});dl.close();toast("Decision saved");await view()}catch(x){$("#e").textContent=x.message}}
 else if(g("data-out")){await api("POST","/logout");me=null;window.Admin=null;location.hash="#/"}
}catch(x){toast(x.message)}});
let T;document.addEventListener("input",e=>{const t=e.target;
 if(t.id==="ru"){api("GET","/usn/"+encodeURIComponent(t.value.trim().toUpperCase())).then(d=>{$("#ry").value=d.year||"";$("#rg").value=d.year?d.year+($("#ra").value==="regular"?4:3):"";$("#rb").readOnly=!!d.branch;if(d.branch)$("#rb").value=d.branch}).catch(()=>{});return}
 if(t.id!=="q")return;q=t.value;clearTimeout(T);T=setTimeout(async()=>{const p=t.selectionStart;if(me.role==="student")$("#tbl").innerHTML=actTable(fAct());else if(me.role==="admin"&&tab==="stu")await Admin.fillStu();else await loadReview()},250)});
document.addEventListener("change",async e=>{if(e.target.id==="ra"&&$("#ru"))$("#ru").dispatchEvent(new Event("input",{bubbles:true}));
 if(e.target.id==="fs"){fs=e.target.value;if(me.role==="student")$("#tbl").innerHTML=actTable(fAct());else if(me.role==="admin"&&tab==="stu"){}else await loadReview()}});
document.addEventListener("submit",async e=>{const f=e.target.id,v=i=>$("#"+i).value.trim();if(!["lf","rf","ff","af","pf"].includes(f))return;e.preventDefault();
 const fail=(id,x)=>{$(id).textContent=x.message};
 if(f==="ff"){$("#fm").textContent="If that account exists, reset instructions will be sent to the email on file. This prototype does not send email.";return}
 if(f==="lf")try{await api("POST","/login",{id:v("u"),password:$("#pw").value,kind:e.target.dataset.k});tab="";location.hash="#/app";if(location.hash==="#/app")route()}catch(x){fail("#le",x)}
 if(f==="rf"){if($("#rp").value!==$("#rq").value)return fail("#re",{message:"Passwords do not match."});
  try{await api("POST","/register",{id:v("ru"),name:v("rn"),branch:v("rb"),adm:$("#ra").value,counsellor:$("#rc").value,password:$("#rp").value});location.hash="#/login";toast("Account created. Sign in with your USN.")}catch(x){fail("#re",x)}}
 if(f==="pf")try{await api("PATCH","/profile",{name:v("pn"),phone:v("pp")});toast("Details saved");await view()}catch(x){toast(x.message)}
 if(f==="fpf")try{await api("PATCH","/faculty/profile",{name:v("fpn"),phone:v("fpp")});toast("Profile updated");me=(await api("GET","/me")).user;await view()}catch(x){toast(x.message)}
 if(f==="af"){const file=$("#f").files[0];if(!file)return fail("#e",{message:"Attach evidence before submitting."});if(file.size>5242880)return fail("#e",{message:"Evidence must be 5 MB or smaller."});
  const rd=new FileReader();rd.onload=async()=>{try{await api("POST","/activities",{title:v("t"),cat:$("#c").value,date:$("#d").value,claimed:+v("p"),file:{name:file.name,data:rd.result.split(",")[1]}});$("#dlg").close();toast("Submitted for review");await view()}catch(x){fail("#e",x)}};rd.readAsDataURL(file)}});
addEventListener("hashchange",route);route();
