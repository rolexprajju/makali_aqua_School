const $ = (id) => document.getElementById(id);
const STORAGE = { users: "aquaschool_users_v1", complaints: "aquaschool_complaints_v1", tanks: "aquaschool_tanks_v1", activity: "aquaschool_activity_v1" };
let currentUser = null;
let toastTimer;

function read(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
  catch { return fallback; }
}
function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function seedData() {
  if (!localStorage.getItem(STORAGE.users)) write(STORAGE.users, []);
  if (!localStorage.getItem(STORAGE.tanks)) write(STORAGE.tanks, [
    {id:"t1",name:"Main Building Tank",level:78,capacity:"5,000 L"},
    {id:"t2",name:"Science Block Tank",level:52,capacity:"3,000 L"},
    {id:"t3",name:"Garden Tank",level:91,capacity:"2,000 L"}
  ]);
  if (!localStorage.getItem(STORAGE.complaints)) write(STORAGE.complaints, []);
  if (!localStorage.getItem(STORAGE.activity)) write(STORAGE.activity, []);
}
function toast(message) {
  $("toast").textContent = message; $("toast").classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}
function nowDate() { return new Date().toISOString().slice(0,10); }
function safe(text) { return String(text ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function roleName(role) { return role === "hm" ? "Headmaster" : role === "admin" ? "Admin" : "Student"; }
function addActivity(text) {
  const list = read(STORAGE.activity, []);
  list.unshift({id:Date.now()+Math.random(),text,at:new Date().toLocaleString()});
  write(STORAGE.activity, list.slice(0,30));
}
function setAuthTab(tab) {
  document.querySelectorAll("[data-auth-tab]").forEach(b => b.classList.toggle("active", b.dataset.authTab === tab));
  $("loginForm").classList.toggle("hidden", tab !== "login");
  $("registerForm").classList.toggle("hidden", tab !== "register");
}
document.querySelectorAll("[data-auth-tab]").forEach(b => b.addEventListener("click", () => setAuthTab(b.dataset.authTab)));

$("loginForm").addEventListener("submit", e => {
  e.preventDefault();
  const role = $("loginRole").value, username = $("loginUser").value.trim(), password = $("loginPass").value;
  if (role === "admin" && username === "admin" && password === "admin123") return login({username:"admin",name:"School Administrator",role:"admin"});
  if (role === "hm" && username === "hm" && password === "hm123") return login({username:"hm",name:"Headmaster",role:"hm"});
  if (role === "student") {
    const user = read(STORAGE.users, []).find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password);
    if (user) return login({...user, role:"student"});
  }
  $("loginMessage").textContent = "Incorrect username, password or portal. Please try again.";
});
$("registerForm").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("regName").value.trim(), username = $("regUser").value.trim(), password = $("regPass").value;
  const users = read(STORAGE.users, []);
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) { $("registerMessage").textContent = "That username is already taken."; return; }
  const user = {id:"stu_"+Date.now(),name,username,password,role:"student"};
  users.push(user); write(STORAGE.users, users); addActivity(`${name} created a student account.`);
  $("registerMessage").textContent = "Account created! You can now log in.";
  $("registerForm").reset(); setAuthTab("login"); $("loginUser").value = username; $("loginRole").value = "student";
});
function login(user) {
  currentUser = user; $("authView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("logoutBtn").classList.remove("hidden");
  $("welcomeTitle").textContent = `Welcome, ${user.name.split(" ")[0]}!`;
  $("roleLabel").textContent = `${roleName(user.role).toUpperCase()} PORTAL`;
  $("rolePill").textContent = roleName(user.role).toUpperCase();
  $("welcomeSubtitle").textContent = user.role === "student" ? "Report water problems and track your complaints." : user.role === "admin" ? "Review complaints and update repair progress." : "Read-only view of school water reports and progress.";
  $("newComplaintBtn").classList.toggle("hidden", user.role !== "student");
  $("complaintHint").textContent = user.role === "student" ? "Your reports and their repair progress." : user.role === "admin" ? "Review student reports and update their progress." : "Read-only overview of all student reports.";
  document.querySelectorAll(".staff-only").forEach(el => el.classList.toggle("hidden", user.role !== "admin"));
  $("complaintFormWrap").classList.add("hidden");
  showPage("dashboard"); renderAll();
}
$("logoutBtn").addEventListener("click", () => {
  currentUser = null; $("appView").classList.add("hidden"); $("authView").classList.remove("hidden"); $("logoutBtn").classList.add("hidden");
  $("loginForm").reset(); $("loginMessage").textContent = ""; setAuthTab("login");
});
function showPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
  $(`page-${page}`).classList.remove("hidden");
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  if (page === "complaints") renderComplaints();
  if (page === "tanks") renderTanks();
  if (page === "insights") renderInsights();
}
document.querySelectorAll(".nav-btn").forEach(b => b.addEventListener("click", () => showPage(b.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => showPage(b.dataset.goto)));
$("newComplaintBtn").addEventListener("click", () => { $("complaintFormWrap").classList.remove("hidden"); $("cDate").value = nowDate(); $("cTime").value = new Date().toTimeString().slice(0,5); $("complaintFormWrap").scrollIntoView({behavior:"smooth"}); });
$("cancelComplaint").addEventListener("click", () => $("complaintFormWrap").classList.add("hidden"));
$("complaintForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (currentUser?.role !== "student") return;
  const file = $("cPhoto").files[0];
  let photo = "";
  if (file) {
    if (!file.type.startsWith("image/")) return toast("Please choose an image file.");
    if (file.size > 450000) return toast("Please choose an image smaller than 450 KB for this browser demo.");
    photo = await fileToDataURL(file);
  }
  const complaints = read(STORAGE.complaints, []);
  const item = {id:"C"+Date.now().toString().slice(-8),studentId:currentUser.id,studentName:currentUser.name,title:$("cTitle").value.trim(),location:$("cLocation").value.trim(),date:$("cDate").value,time:$("cTime").value,description:$("cDescription").value.trim(),priority:$("cPriority").value,status:"Pending",photo,beforePhoto:"",afterPhoto:"",feedback:"",remarks:"",createdAt:new Date().toLocaleString(),updatedAt:new Date().toLocaleString()};
  complaints.unshift(item); write(STORAGE.complaints, complaints); addActivity(`${currentUser.name} reported: ${item.title}.`);
  $("complaintForm").reset(); $("complaintFormWrap").classList.add("hidden"); renderAll(); renderComplaints(); toast("Complaint submitted successfully.");
});
function fileToDataURL(file) { return new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); }); }
function getVisibleComplaints() {
  const all = read(STORAGE.complaints, []);
  return currentUser.role === "student" ? all.filter(c => c.studentId === currentUser.id) : all;
}
$("complaintSearch").addEventListener("input", renderComplaints);
$("statusFilter").addEventListener("change", renderComplaints);
function renderComplaints() {
  if (!currentUser) return;
  const query = $("complaintSearch").value.toLowerCase(), filter = $("statusFilter").value;
  const items = getVisibleComplaints().filter(c => (filter === "all" || c.status === filter) && `${c.title} ${c.location} ${c.studentName} ${c.description}`.toLowerCase().includes(query));
  if (!items.length) { $("complaintList").innerHTML = `<div class="empty">No complaints found. ${currentUser.role === "student" ? "Use “New complaint” to report a water problem." : ""}</div>`; return; }
  $("complaintList").innerHTML = items.map(c => complaintHTML(c)).join("");
  document.querySelectorAll("[data-update]").forEach(btn => btn.addEventListener("click", () => updateComplaint(btn.dataset.update)));
  document.querySelectorAll("[data-feedback]").forEach(btn => btn.addEventListener("click", () => giveFeedback(btn.dataset.feedback)));
  document.querySelectorAll("[data-before],[data-after]").forEach(input => input.addEventListener("change", async () => {
    const id = input.dataset.before || input.dataset.after, type = input.dataset.before ? "beforePhoto" : "afterPhoto", file = input.files[0];
    if (!file) return; if (!file.type.startsWith("image/") || file.size > 450000) return toast("Choose an image under 450 KB.");
    const data = await fileToDataURL(file); mutateComplaint(id, c => { c[type] = data; c.updatedAt = new Date().toLocaleString(); }); toast("Repair photo saved."); renderComplaints();
  }));
}
function complaintHTML(c) {
  const statusClass = c.status.toLowerCase().replace(" ","-"), priorityClass = c.priority.toLowerCase();
  let html = `<article class="complaint-card"><div class="complaint-top"><div><h3>${safe(c.title)}</h3><div class="complaint-meta">ID: ${safe(c.id)} · ${safe(c.location)}<br>Reported by ${safe(c.studentName)} · ${safe(c.date)} at ${safe(c.time)}</div></div><div class="badges"><span class="badge status-${statusClass}">${safe(c.status)}</span><span class="badge priority-${priorityClass}">${safe(c.priority)}</span></div></div><p class="description">${safe(c.description)}</p>`;
  if (c.photo) html += `<div><small class="muted">Reported photo</small><br><img class="complaint-photo" src="${c.photo}" alt="Leak report photo"></div>`;
  if (c.beforePhoto || c.afterPhoto) html += `<div class="photo-pair">${c.beforePhoto ? `<div><small class="muted">Before repair</small><br><img class="complaint-photo" src="${c.beforePhoto}" alt="Before repair"></div>` : ""}${c.afterPhoto ? `<div><small class="muted">After repair</small><br><img class="complaint-photo" src="${c.afterPhoto}" alt="After repair"></div>` : ""}</div>`;
  if (c.remarks) html += `<p class="description"><b>Admin remarks:</b> ${safe(c.remarks)}</p>`;
  if (c.feedback) html += `<p class="description"><b>Student feedback:</b> ${safe(c.feedback)}</p>`;
  if (currentUser.role === "admin") html += `<div class="staff-tools"><div><label>Status</label><select id="status-${c.id}"><option ${c.status==="Pending"?"selected":""}>Pending</option><option ${c.status==="In Progress"?"selected":""}>In Progress</option><option ${c.status==="Completed"?"selected":""}>Completed</option></select></div><div><label>Priority</label><select id="priority-${c.id}"><option ${c.priority==="Low"?"selected":""}>Low</option><option ${c.priority==="Medium"?"selected":""}>Medium</option><option ${c.priority==="High"?"selected":""}>High</option><option ${c.priority==="Emergency"?"selected":""}>Emergency</option></select></div><div><label>Resolution remarks</label><input id="remarks-${c.id}" value="${safe(c.remarks)}" placeholder="Add update"></div><div><label>Before-repair photo</label><input type="file" accept="image/*" data-before="${c.id}"></div><div><label>After-repair photo</label><input type="file" accept="image/*" data-after="${c.id}"></div><div class="form-actions"><button class="btn btn-primary" data-update="${c.id}">Save update</button></div></div>`;
  if (currentUser.role === "student" && c.status === "Completed" && !c.feedback) html += `<div class="card-actions"><button class="btn btn-outline" data-feedback="${c.id}">Give feedback</button></div>`;
  html += `<div class="complaint-meta">Last updated: ${safe(c.updatedAt)}</div></article>`;
  return html;
}
function mutateComplaint(id, fn) { const all=read(STORAGE.complaints,[]); const c=all.find(x=>x.id===id); if(c){fn(c);write(STORAGE.complaints,all);} }
function updateComplaint(id) {
  if (currentUser.role !== "admin") return;
  const status=$(`status-${id}`).value, priority=$(`priority-${id}`).value, remarks=$(`remarks-${id}`).value.trim();
  mutateComplaint(id,c=>{c.status=status;c.priority=priority;c.remarks=remarks;c.updatedAt=new Date().toLocaleString();});
  const c=read(STORAGE.complaints,[]).find(x=>x.id===id); addActivity(`Admin updated ${c.id} (${c.title}) to ${status}.`);
  renderAll(); renderComplaints(); toast("Complaint update saved.");
}
function giveFeedback(id) { const feedback=prompt("Share brief feedback about the repair:"); if(feedback?.trim()){mutateComplaint(id,c=>{c.feedback=feedback.trim();c.updatedAt=new Date().toLocaleString();});addActivity(`${currentUser.name} submitted feedback for ${id}.`);renderComplaints();toast("Thank you for your feedback.");} }
$("addTankBtn").addEventListener("click", () => {
  if(currentUser?.role!=="admin") return;
  const name=prompt("Enter tank name:"); if(!name?.trim()) return;
  const level=Number(prompt("Enter tank level (0 to 100):","50")); if(!Number.isFinite(level)||level<0||level>100) return toast("Enter a level between 0 and 100.");
  const tanks=read(STORAGE.tanks,[]); tanks.push({id:"t"+Date.now(),name:name.trim(),level,capacity:"Not specified"}); write(STORAGE.tanks,tanks); addActivity(`Admin added tank ${name}.`);renderAll();renderTanks();
});
function renderTanks() {
  const tanks=read(STORAGE.tanks,[]);
  $("tankGrid").innerHTML=tanks.map(t=>`<article class="tank-card"><h3>${safe(t.name)}</h3><div class="tank-visual"><div class="tank-water" style="height:${t.level}%"></div></div><div class="tank-level">${t.level}%</div><p>${safe(t.capacity)} · Sample reading</p>${currentUser.role==="admin"?`<button class="btn btn-outline" data-tank="${t.id}">Update level</button>`:""}</article>`).join("");
  document.querySelectorAll("[data-tank]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.tank;const value=Number(prompt("New tank level (0 to 100):"));if(!Number.isFinite(value)||value<0||value>100)return toast("Enter a value from 0 to 100.");const list=read(STORAGE.tanks,[]);const tank=list.find(t=>t.id===id);tank.level=value;write(STORAGE.tanks,list);addActivity(`Admin updated ${tank.name} to ${value}%.`);renderAll();renderTanks();toast("Tank reading updated.");}));
}
function renderInsights() {
  const tanks=read(STORAGE.tanks,[]), complaints=read(STORAGE.complaints,[]);
  const avg=tanks.length?Math.round(tanks.reduce((s,t)=>s+t.level,0)/tanks.length):0;
  const open=complaints.filter(c=>c.status!=="Completed").length, urgent=complaints.filter(c=>c.priority==="High"||c.priority==="Emergency").length;
  const cards=[
    ["💧","Average tank level",`${avg}% average across ${tanks.length} tanks.`,avg<30?"Tank levels are low. Check supply and refill plans.":"Tank levels are currently above the low-level threshold."],
    ["🚨","Open water complaints",`${open} complaint(s) still need attention.`,open?"Review pending reports and assign repair work.":"There are no open complaints in the current demo data."],
    ["⚠️","High-priority reports",`${urgent} high or emergency report(s).`,urgent?"Prioritise urgent reports and check the affected locations.":"No high-priority reports are currently recorded."]
  ];
  $("insightCards").innerHTML=cards.map(c=>`<article class="insight-card"><div style="font-size:24px;margin-bottom:12px">${c[0]}</div><b>${c[1]}</b><p>${c[2]}</p><p>${c[3]}</p></article>`).join("");
}
$("refreshInsights").addEventListener("click",()=>{renderInsights();toast("Demo insights refreshed.");});
function renderDashboard() {
  const tanks=read(STORAGE.tanks,[]), complaints=read(STORAGE.complaints,[]), visible=currentUser.role==="student"?complaints.filter(c=>c.studentId===currentUser.id):complaints;
  const avg=tanks.length?Math.round(tanks.reduce((s,t)=>s+t.level,0)/tanks.length):0;
  $("statTanks").textContent=tanks.length;$("statOpen").textContent=visible.filter(c=>c.status!=="Completed").length;$("statDone").textContent=visible.filter(c=>c.status==="Completed").length;$("statLevel").textContent=avg+"%";
  $("tankMiniList").innerHTML=tanks.map(t=>`<div><div class="tank-mini-top"><span>${safe(t.name)}</span><span>${t.level}%</span></div><div class="progress"><span style="width:${t.level}%"></span></div></div>`).join("");
  drawChart(visible);
  const acts=read(STORAGE.activity,[]).slice(0,5);
  $("recentActivity").innerHTML=acts.length?acts.map(a=>`<div class="activity-item"><span class="activity-dot"></span><div>${safe(a.text)}<small>${safe(a.at)}</small></div></div>`).join(""):`<div class="empty">No recent activity yet.</div>`;
}
function drawChart(items) {
  const canvas=$("complaintChart"), ctx=canvas.getContext("2d"), counts=[items.filter(c=>c.status==="Pending").length,items.filter(c=>c.status==="In Progress").length,items.filter(c=>c.status==="Completed").length], colors=["#e7a33e","#398ed0","#28a879"];
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const total=counts.reduce((a,b)=>a+b,0);
  if(!total){ctx.fillStyle="#8295a5";ctx.font="14px DM Sans";ctx.textAlign="center";ctx.fillText("No complaint data yet",180,112);}
  else {let start=-Math.PI/2;counts.forEach((n,i)=>{if(!n)return;const end=start+n/total*Math.PI*2;ctx.beginPath();ctx.arc(180,108,78,start,end);ctx.arc(180,108,48,end,start,true);ctx.closePath();ctx.fillStyle=colors[i];ctx.fill();start=end;});ctx.fillStyle="#19334c";ctx.font="bold 22px Manrope";ctx.textAlign="center";ctx.fillText(total,180,115);ctx.font="11px DM Sans";ctx.fillStyle="#718398";ctx.fillText("reports",180,132);}
  $("chartLegend").innerHTML=[["Pending",colors[0]],["In Progress",colors[1]],["Completed",colors[2]]].map(x=>`<span style="--dot:${x[1]}">${x[0]}</span>`).join("");
}
function renderAll(){renderDashboard();renderComplaints();renderTanks();renderInsights();}
$("pdfBtn").addEventListener("click",()=>window.print());
function updateClock(){ $("clock").textContent=new Date().toLocaleString(undefined,{weekday:"short",hour:"2-digit",minute:"2-digit",second:"2-digit"}); }
seedData(); updateClock(); setInterval(updateClock,1000);
