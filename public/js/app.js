const auth = window.auth;
const api = window.api;
const createUserWithEmailAndPassword = (...args) => auth.createUserWithEmailAndPassword(...args);
const signInWithEmailAndPassword = (...args) => auth.signInWithEmailAndPassword(...args);
const signOut = (...args) => auth.signOut(...args);
const onAuthStateChanged = (...args) => auth.onAuthStateChanged(...args);

const $ = (id) => document.getElementById(id);
let currentProfile = null;

function show(id) { ["auth-view","character-view","game-view"].forEach(x => $(x).classList.toggle("hidden", x !== id)); }
function message(id, text, error=false) { $(id).textContent = text; $(id).classList.toggle("error", error); }
function money(n) { return new Intl.NumberFormat("es-DO",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(Number(n||0)); }
function dateLabel(value) { return new Date(value).toLocaleString("es-DO",{dateStyle:"short",timeStyle:"short"}); }

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active",t===tab));
  $("login-form").classList.toggle("hidden",tab.dataset.tab!=="login");
  $("register-form").classList.toggle("hidden",tab.dataset.tab!=="register");
  message("auth-message","");
}));



$("login-form").addEventListener("submit", async function(e) {
  e.preventDefault();

  message("auth-message", "Iniciando sesión...");

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    const credential = await firebase.auth()
      .signInWithEmailAndPassword(email, password);

    console.log("LOGIN EXITOSO:", credential.user.uid);

    message("auth-message", "Conectando con Ciudad Oculta...");

    await loadGame();

  } catch (err) {
    console.error("ERROR LOGIN:", err.code, err.message);
    message("auth-message", err.code + ": " + err.message, true);
  }
});



$("register-form").addEventListener("submit", async function(e) {
  e.preventDefault();

  message("auth-message", "Creando cuenta...");

  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;

  console.log("REGISTRO - email:", email);
  console.log("REGISTRO - tipo email:", typeof email);
  console.log("REGISTRO - tipo password:", typeof password);

  try {
    const credential = await firebase.auth()
      .createUserWithEmailAndPassword(email, password);

    console.log("CUENTA CREADA:", credential.user.uid);

    message("auth-message", "Cuenta creada correctamente.");

  } catch (err) {
    console.error("ERROR REGISTRO:", err.code, err.message);
    message("auth-message", err.code + ": " + err.message, true);
  }
});

$("character-form").addEventListener("submit", async e => {
  e.preventDefault(); message("character-message","Creando personaje...");
  try {
    await api("/api/player/create-character",{method:"POST",body:JSON.stringify({name:$("character-name").value,district:$("character-district").value})});
    await loadGame();
  } catch(err) { message("character-message",err.message,true); }
});
$("logout-btn").addEventListener("click",()=>signOut(auth));
$("refresh-btn").addEventListener("click",loadGame);

function friendlyError(err) {
  const map = {"auth/email-already-in-use":"Ese correo ya está registrado.","auth/invalid-email":"Correo electrónico inválido.","auth/weak-password":"La contraseña debe tener al menos 6 caracteres.","auth/invalid-credential":"Correo o contraseña incorrectos.","auth/network-request-failed":"No se pudo conectar. Revisa tu conexión."};
  return map[err.code] || err.message || "Ocurrió un error.";
}

onAuthStateChanged(auth, async user => {
  if (!user) { currentProfile=null; show("auth-view"); return; }
  try { await loadGame(); }
  catch(err) { show("character-view"); message("character-message",err.message,true); }
});

async function loadGame() {
  const data = await api("/api/player/me");
  if (!data.character) { show("character-view"); return; }
  currentProfile=data;
  renderProfile(data);
  show("game-view");
  await Promise.all([loadJobs(),loadEvents()]);
}
function renderProfile(data) {
  const c=data.character, w=data.wallet||{};
  $("player-name").textContent=c.name;
  $("character-display").textContent=c.name;
  $("balance").textContent=money(w.balance);
  $("level").textContent=c.level||1;
  $("xp").textContent=`${c.xp||0} XP`;
  $("employment").textContent=c.activeJobTitle||"Sin empleo";
  $("job-status").textContent=c.activeSession?"Jornada en curso":"Busca tu primera oportunidad";
  $("reputation").textContent=c.reputation||0;
  const districts={centro:"Centro urbano",residencial:"Zona residencial",industrial:"Distrito industrial",comercial:"Zona comercial"};
  $("district").textContent=districts[c.district]||c.district;
  $("character-state").textContent=c.activeSession?"Trabajando":"Disponible";
}
async function loadJobs() {
  const data=await api("/api/jobs");
  const list=$("jobs-list"); list.innerHTML="";
  data.jobs.forEach(job=>{
    const row=document.createElement("div"); row.className="job-card";
    const icon=document.createElement("div"); icon.className="job-icon"; icon.textContent=job.icon;
    const info=document.createElement("div"); info.className="job-info";
    const title=document.createElement("b"); title.textContent=job.title;
    const desc=document.createElement("small"); desc.textContent=job.description;
    info.append(title,desc);
    const pay=document.createElement("div"); pay.className="job-pay"; pay.textContent=`${money(job.hourlyRate)}/h`;
    const button=document.createElement("button"); button.className="btn secondary"; button.textContent=currentProfile?.character?.activeSession?"En jornada":"Iniciar";
    button.disabled=!!currentProfile?.character?.activeSession;
    button.addEventListener("click",async()=>{
      button.disabled=true; message("work-message","Iniciando jornada...");
      try { await api("/api/jobs/start",{method:"POST",body:JSON.stringify({jobId:job.id})}); message("work-message","Jornada iniciada. Puedes volver para finalizarla."); await loadGame(); }
      catch(err){message("work-message",err.message,true);button.disabled=false;}
    });
    row.append(icon,info,pay,button); list.append(row);
  });
}
async function loadEvents() {
  const data=await api("/api/events/recent");
  const list=$("events-list"); list.innerHTML="";
  if(!data.events.length){list.innerHTML='<div class="loading">Todavía no hay actividad. Tu historia comienza ahora.</div>';return;}
  data.events.forEach(ev=>{
    const row=document.createElement("div");row.className="event-row";
    const mark=document.createElement("div");mark.className="event-mark";mark.textContent="•";
    const body=document.createElement("div");const title=document.createElement("b");title.textContent=ev.title;
    const detail=document.createElement("small");detail.textContent=`${ev.description} · ${dateLabel(ev.createdAt)}`;
    body.append(title,detail);row.append(mark,body);list.append(row);
  });
}
