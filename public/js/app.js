
const auth = window.auth;
const api = window.api;

const $ = id => document.getElementById(id);

let currentProfile = null;
let workTimer = null;
let finishingWork = false;
let autoFinishAttempted = false;
function show(id) {
  ["auth-view", "character-view", "game-view"].forEach(x => {
    $(x).classList.toggle("hidden", x !== id);
  });
}

function message(id, text, error = false) {
  $(id).textContent = text;
  $(id).classList.toggle("error", error);
}

function money(n) {
  return new Intl.NumberFormat("es-DO", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(Number(n || 0));
}

function dateLabel(value) {
  if (!value) return "Fecha no disponible";
  return new Date(value).toLocaleString("es-DO", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

function durationLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h ${m} min`;
}

// Pestañas de acceso
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => {
      t.classList.toggle("active", t === tab);
    });

    $("login-form").classList.toggle("hidden", tab.dataset.tab !== "login");
    $("register-form").classList.toggle("hidden", tab.dataset.tab !== "register");
    message("auth-message", "");
  });
});

// Inicio de sesión
$("login-form").addEventListener("submit", async e => {
  e.preventDefault();
  message("auth-message", "Iniciando sesión...");

  const email = $("login-email").value.trim();
  const password = $("login-password").value;

  try {
    await auth.signInWithEmailAndPassword(email, password);
    message("auth-message", "Conectando con Ciudad Oculta...");
    await loadGame();
  } catch (err) {
    console.error("ERROR LOGIN:", err);
    message("auth-message", friendlyError(err), true);
  }
});

// Registro
$("register-form").addEventListener("submit", async e => {
  e.preventDefault();
  message("auth-message", "Creando cuenta...");

  const email = $("register-email").value.trim();
  const password = $("register-password").value;

  try {
    await auth.createUserWithEmailAndPassword(email, password);
    message("auth-message", "Cuenta creada correctamente.");
  } catch (err) {
    console.error("ERROR REGISTRO:", err);
    message("auth-message", friendlyError(err), true);
  }
});

function friendlyError(err) {
  const map = {
    "auth/email-already-in-use": "Ese correo ya está registrado.",
    "auth/invalid-email": "Correo electrónico inválido.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/network-request-failed": "No se pudo conectar. Revisa tu conexión."
  };

  return map[err.code] || err.message || "Ocurrió un error.";
}

// Crear personaje
$("character-form").addEventListener("submit", async e => {
  e.preventDefault();
  message("character-message", "Creando personaje...");

  try {
    await api("/api/player/create-character", {
      method: "POST",
      body: JSON.stringify({
        name: $("character-name").value,
        district: $("character-district").value
      })
    });

    await loadGame();
  } catch (err) {
    message("character-message", err.message, true);
  }
});

$("logout-btn").addEventListener("click", () => auth.signOut());

$("refresh-btn").addEventListener("click", loadGame);

$("finish-work-btn").addEventListener("click", () => {
  finishActiveWork(false);
});

// Sesión de Firebase
auth.onAuthStateChanged(async user => {
  if (!user) {
    currentProfile = null;
    stopWorkTimer();
    show("auth-view");
    return;
  }

  try {
    await loadGame();
  } catch (err) {
    console.error("ERROR AL CARGAR:", err);
    show("character-view");
    message("character-message", err.message, true);
  }
});

// Cargar todos los datos
async function loadGame() {
  const data = await api("/api/player/me");

  if (!data.character) {
    currentProfile = null;
    stopWorkTimer();
    show("character-view");
    return;
  }

  currentProfile = data;

  renderProfile(data);
  show("game-view");

  if (data.autoCompleted) {
    message(
      "work-message",
      "Tu jornada de 4 horas terminó mientras no estabas conectado. El pago y la XP fueron acreditados."
    );
  }

  await Promise.all([
    loadJobs(),
    loadEvents(),
    loadHistory()
  ]);
}

// Perfil
function renderProfile(data) {
  const c = data.character;
  const w = data.wallet || {};

  $("player-name").textContent = c.name;
  $("character-display").textContent = c.name;
  $("balance").textContent = money(w.balance);
  $("level").textContent = c.level || 1;
  $("xp").textContent = `${c.xp || 0} XP`;
  $("employment").textContent = c.activeJobTitle || "Sin empleo";
  $("job-status").textContent = c.activeSession
    ? "Jornada en curso"
    : "Busca tu primera oportunidad";

  $("reputation").textContent = c.reputation || 0;

  const districts = {
    centro: "Centro urbano",
    residencial: "Zona residencial",
    industrial: "Distrito industrial",
    comercial: "Zona comercial"
  };

  $("district").textContent = districts[c.district] || c.district;
  $("character-state").textContent = c.activeSession
    ? "Trabajando"
    : "Disponible";

  if (c.activeSession) {
    $("active-work-panel").classList.remove("hidden");
    $("active-job-title").textContent = c.activeSession.jobTitle;
    startWorkTimer();
  } else {
    $("active-work-panel").classList.add("hidden");
    stopWorkTimer();
  }
}

// Cronómetro y salario acumulado
function startWorkTimer() {
  stopWorkTimer();
  autoFinishAttempted = false;
  updateWorkTimer();
  workTimer = setInterval(updateWorkTimer, 1000);
}

function stopWorkTimer() {
  if (workTimer) {
    clearInterval(workTimer);
    workTimer = null;
  }
}

function clockLabel(ms) {
  const seconds = Math.floor(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return [h, m, s]
    .map(n => String(n).padStart(2, "0"))
    .join(":");
}

function updateWorkTimer() {
  const session = currentProfile?.character?.activeSession;
  if (!session) {
    stopWorkTimer();
    return;
  }

  const startedAt = Number(session.startedAtMs || 0);

  if (!startedAt) {
    $("work-timer").textContent = "--:--:--";
    $("work-earned").textContent = money(0);
    return;
  }

  const maxMs = 4 * 60 * 60 * 1000;
  const elapsedMs = Math.max(0, Date.now() - startedAt);
  const cappedMs = Math.min(elapsedMs, maxMs);
  const remainingMs = Math.max(0, maxMs - elapsedMs);

  const minutes = Math.floor(cappedMs / 60000);
  const rate = Number(session.hourlyRate || 0);
  const earned = Math.round((rate * minutes / 60) * 100) / 100;

  $("work-timer").textContent = clockLabel(cappedMs);
  $("work-earned").textContent = money(earned);
  $("work-remaining").textContent = clockLabel(remainingMs);

  const percent = Math.min(100, (elapsedMs / maxMs) * 100);

  $("work-progress-bar").style.width = `${percent}%`;
  $("work-progress-label").textContent =
    `${Math.floor(percent)}% completado · Jornada máxima de 4 horas`;

  if (elapsedMs >= maxMs && !finishingWork && !autoFinishAttempted) {
  autoFinishAttempted = true;
  finishActiveWork(true);
}
}

// Finalización manual o automática desde el navegador
async function finishActiveWork(automatic) {
  if (finishingWork) return;

  finishingWork = true;
  $("finish-work-btn").disabled = true;

  message(
    "finish-work-message",
    automatic ? "Completando las 4 horas y procesando tu pago..." :
      "Finalizando jornada y calculando tu pago..."
  );

  try {
    const result = await api("/api/jobs/finish", {
      method: "POST",
      body: JSON.stringify({})
    });

    stopWorkTimer();

    message(
      "work-message",
      `Jornada completada. Recibiste ${money(result.amount)} y ${result.xpGain} XP.`
    );

    message(
      "finish-work-message",
      `Pago acreditado: ${money(result.amount)} · ${result.minutes} minutos trabajados.`
    );

    await loadGame();

  } catch (err) {
    message("finish-work-message", err.message, true);
  } finally {
    finishingWork = false;
    $("finish-work-btn").disabled = false;
  }
}

// Trabajos disponibles
async function loadJobs() {
  const data = await api("/api/jobs");
  const list = $("jobs-list");

  list.innerHTML = "";

  data.jobs.forEach(job => {
    const row = document.createElement("div");
    row.className = "job-card";

    const icon = document.createElement("div");
    icon.className = "job-icon";
    icon.textContent = job.icon;

    const info = document.createElement("div");
    info.className = "job-info";

    const title = document.createElement("b");
    title.textContent = job.title;

    const desc = document.createElement("small");
    desc.textContent = job.description;

    info.append(title, desc);

    const pay = document.createElement("div");
    pay.className = "job-pay";
    pay.textContent = `${money(job.hourlyRate)}/h`;

    const button = document.createElement("button");
    button.className = "btn secondary";
    button.textContent = currentProfile?.character?.activeSession
      ? "En jornada"
      : "Iniciar";

    button.disabled = !!currentProfile?.character?.activeSession;

    button.addEventListener("click", async () => {
      button.disabled = true;
      message("work-message", "Iniciando jornada...");

      try {
        await api("/api/jobs/start", {
          method: "POST",
          body: JSON.stringify({ jobId: job.id })
        });

        message("work-message", "Jornada iniciada.");
        await loadGame();

      } catch (err) {
        message("work-message", err.message, true);
        button.disabled = false;
      }
    });

    row.append(icon, info, pay, button);
    list.append(row);
  });
}

// Historial de trabajos y pagos
async function loadHistory() {
  const data = await api("/api/jobs/history");
  const list = $("jobs-history-list");

  list.innerHTML = "";

  if (!data.sessions || !data.sessions.length) {
    list.innerHTML =
      '<div class="loading">Todavía no tienes trabajos completados.</div>';
    return;
  }

  data.sessions.forEach(session => {
    const row = document.createElement("div");
    row.className = "history-row";

    const info = document.createElement("div");
    info.className = "history-info";

    const title = document.createElement("b");
    title.textContent = session.jobTitle;

    const detail = document.createElement("small");
    detail.textContent =
      `${durationLabel(session.minutes)} · ${dateLabel(session.endedAtMs)}`;

    info.append(title, detail);

    const payment = document.createElement("div");
    payment.className = "history-payment";

    const amount = document.createElement("b");
    amount.textContent = money(session.paid);

    const xp = document.createElement("small");
    xp.textContent = `+${session.xpGain} XP`;

    payment.append(amount, xp);
    row.append(info, payment);
    list.append(row);
  });
}

// Actividad reciente
async function loadEvents() {
  const data = await api("/api/events/recent");
  const list = $("events-list");

  list.innerHTML = "";

  if (!data.events.length) {
    list.innerHTML =
      '<div class="loading">Todavía no hay actividad. Tu historia comienza ahora.</div>';
    return;
  }

  data.events.forEach(ev => {
    const row = document.createElement("div");
    row.className = "event-row";

    const mark = document.createElement("div");
    mark.className = "event-mark";
    mark.textContent = "•";

    const body = document.createElement("div");

    const title = document.createElement("b");
    title.textContent = ev.title;

    const detail = document.createElement("small");
    detail.textContent =
      `${ev.description} · ${dateLabel(ev.createdAt)}`;

    body.append(title, detail);
    row.append(mark, body);
    list.append(row);
  });
}
