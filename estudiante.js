// Archivo: js/estudiante.js
/* =======================================================
   Guajira Avanzando — Estudiante (sesión + avatar + entregas con archivo)
   ======================================================= */

/* ---------- Storage keys ---------- */
const LS_KEY        = "ga-docente-state-v1";          // estado compartido
const LS_STUDENT_ID = "ga-student-current-id";        // preferencia estudiante
const LS_AUTH       = "ga-auth";                      // sesión {username, role, name, studentId}
const AVATAR_PREFIX = "ga-student-avatar-";           // foto por estudiante
const SUBMIT_MAX_BYTES = 2 * 1024 * 1024;             // 2 MB adjuntos

/* ---------- Helpers de sesión ---------- */
function getAuth(){ try{ return JSON.parse(localStorage.getItem(LS_AUTH)) || null; }catch{ return null; } }
function goLogin(){ window.location.href = "index.html#login"; }
function requireStudent(){
  const auth = getAuth();
  if (!auth || auth.role !== "Student") goLogin();
  return auth;
}
function avatarKey(studentId){ return `${AVATAR_PREFIX}${studentId}`; }

function readFileAsDataURL(file){
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

/* ---------- Estado y persistencia ---------- */
const Seed = {
  courses: [
    { id: 1, title: "Matemáticas 1" },
    { id: 2, title: "Programación" },
  ],
  students: [
    { id: 1, name: "María" },
    { id: 2, name: "Diego" },
    { id: 3, name: "Sofía" },
  ],
  enrollments: [
    { courseId: 1, studentId: 1 },
    { courseId: 1, studentId: 2 },
    { courseId: 2, studentId: 2 },
    { courseId: 2, studentId: 3 },
  ],
  assignments: [
    { id: 1, courseId: 1, title: "Ejercicios de Álgebra", dueDate: addDaysStr(todayStr(), 3) },
    { id: 2, courseId: 2, title: "Hola Mundo (JS)",       dueDate: addDaysStr(todayStr(), 5) },
  ],
  attendance: [],
  announcements: [],
  submissions: []
};

function loadState(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? JSON.parse(raw) : structuredClone(Seed);
    parsed.announcements = parsed.announcements || [];
    parsed.submissions  = parsed.submissions  || [];
    return parsed;
  }catch{
    return structuredClone(Seed);
  }
}
function saveState(){ localStorage.setItem(LS_KEY, JSON.stringify(State)); }

/* ---------- Fechas ---------- */
function todayStr(){ const d = new Date(); return d.toISOString().slice(0,10); }
function addDaysStr(yyyyMMdd, days){ const d = new Date(yyyyMMdd); d.setDate(d.getDate()+days); return d.toISOString().slice(0,10); }
function fmtDate(yyyyMMdd){ const d = new Date(yyyyMMdd); return d.toLocaleDateString(); }

/* ---------- Utils ---------- */
function escapeHTML(s){
  return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;")
                  .replaceAll(">","&gt;").replaceAll('"',"&quot;")
                  .replaceAll("'","&#039;");
}
function getStudentName(id){ return State.students.find(s => s.id === id)?.name || "Estudiante"; }

/* ---------- DOM refs ---------- */
const elYear           = () => document.getElementById("year");
const elStuHeaderName  = () => document.getElementById("stu-user-name");
const elBtnLogout      = () => document.getElementById("btn-logout");

const elStudentName    = () => document.getElementById("student-name");
const elAvatarImg      = () => document.getElementById("student-avatar");
const elAvatarInput    = () => document.getElementById("avatar-input");
const elAvatarRemove   = () => document.getElementById("avatar-remove");

const elSelectCurso    = () => document.getElementById("select-curso");
const elCursosList     = () => document.getElementById("cursos-list");
const elAnunciosList   = () => document.getElementById("anuncios-list");
const elTareasList     = () => document.getElementById("tareas-list");
const elEntregasList   = () => document.getElementById("entregas-list");
const elFiltroEstado   = () => document.getElementById("filtro-estado");

/* ---------- Estado en memoria ---------- */
let State = loadState();
let ui = {
  currentStudentId: getInitialStudentId(),
  currentCourseId : null
};

/* =======================================================
   Init
   ======================================================= */
document.addEventListener("DOMContentLoaded", () => {
  // 1) Exigir sesión de Estudiante
  const auth = requireStudent();

  // 2) UI de sesión (nombres + logout)
  if (elStuHeaderName()) elStuHeaderName().textContent = auth?.name || getStudentName(ui.currentStudentId);
  if (elStudentName())   elStudentName().textContent   = auth?.name || getStudentName(ui.currentStudentId);
  elBtnLogout()?.addEventListener("click", () => {
    localStorage.removeItem(LS_AUTH);
    goLogin();
  });

  // 3) Año
  if (elYear()) elYear().textContent = new Date().getFullYear();

  // 4) Avatar: cargar si existe + listeners
  const storedAvatar = localStorage.getItem(avatarKey(ui.currentStudentId));
  if (storedAvatar && elAvatarImg()) elAvatarImg().src = storedAvatar;

  elAvatarInput()?.addEventListener("change", async () => {
    const file = elAvatarInput().files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")){ alert("Selecciona una imagen."); return; }
    if (file.size > SUBMIT_MAX_BYTES){ alert("Máximo 2 MB."); return; }
    const dataUrl = await readFileAsDataURL(file);
    localStorage.setItem(avatarKey(ui.currentStudentId), dataUrl);
    if (elAvatarImg()) elAvatarImg().src = dataUrl;
  });
  elAvatarRemove()?.addEventListener("click", () => {
    localStorage.removeItem(avatarKey(ui.currentStudentId));
    if (elAvatarImg()) elAvatarImg().src = "./img/avatars/estudiante.png";
    if (elAvatarInput()) elAvatarInput().value = "";
  });

  // 5) Render inicial
  renderCourseSelect();
  renderMyCourses();
  renderAnnouncements();
  renderTasks();
  renderSubmissions();

  // 6) Eventos
  elSelectCurso()?.addEventListener("change", () => {
    ui.currentCourseId = Number(elSelectCurso().value) || null;
    renderAnnouncements();
    renderTasks();
  });
  elFiltroEstado()?.addEventListener("change", renderTasks);
});

/* =======================================================
   Bootstrap estudiante
   ======================================================= */
function getInitialStudentId(){
  // Prioriza el studentId de la sesión si viene del login
  const auth = getAuth();
  if (auth?.studentId && State.students.some(s => s.id === auth.studentId)){
    localStorage.setItem(LS_STUDENT_ID, String(auth.studentId));
    return auth.studentId;
  }
  const raw = localStorage.getItem(LS_STUDENT_ID);
  const id = raw ? Number(raw) : null;
  if (id && State.students.some(s => s.id === id)) return id;
  const fallback = State.students[0]?.id ?? 1;
  localStorage.setItem(LS_STUDENT_ID, String(fallback));
  return fallback;
}

/* =======================================================
   Cursos
   ======================================================= */
function myCourseIds(){
  return State.enrollments.filter(e => e.studentId === ui.currentStudentId).map(e => e.courseId);
}
function renderCourseSelect(){
  const sel = elSelectCurso(); if (!sel) return;
  const ids = myCourseIds();
  const myCourses = State.courses.filter(c => ids.includes(c.id));
  sel.innerHTML = myCourses.map(c => `<option value="${c.id}">${escapeHTML(c.title)}</option>`).join("");
  if (!ui.currentCourseId || !ids.includes(ui.currentCourseId)) ui.currentCourseId = myCourses[0]?.id ?? null;
  if (ui.currentCourseId) sel.value = String(ui.currentCourseId);
}
function renderMyCourses(){
  const wrap = elCursosList(); if (!wrap) return;
  const ids = myCourseIds();
  const myCourses = State.courses.filter(c => ids.includes(c.id));
  if (!myCourses.length){ wrap.innerHTML = `<div class="ga-card ga-muted">No estás inscrito en cursos aún.</div>`; return; }
  wrap.innerHTML = myCourses.map(c => `
    <div class="curso-card">
      <strong>${escapeHTML(c.title)}</strong>
      <div class="ga-muted">Inscrito</div>
    </div>
  `).join("");
}

/* =======================================================
   Anuncios (puede estar vacío)
   ======================================================= */
function renderAnnouncements(){
  const list = elAnunciosList(); if (!list) return;
  if (!ui.currentCourseId){ list.innerHTML = `<div class="ga-card ga-muted">Selecciona un curso para ver anuncios.</div>`; return; }
  const anns = (State.announcements||[]).filter(a => a.courseId === ui.currentCourseId)
                 .sort((a,b)=>(a.createdAt||"").localeCompare(b.createdAt||""));
  if (!anns.length){ list.innerHTML = `<div class="anuncio-item"><span class="ga-muted">No hay anuncios en este curso.</span></div>`; return; }
  list.innerHTML = anns.map(a => `
    <div class="anuncio-item">
      <span>${escapeHTML(a.message || "")}</span>
      <small class="ga-muted">${a.createdAt ? new Date(a.createdAt).toLocaleString() : ""}</small>
    </div>
  `).join("");
}

/* =======================================================
   Tareas y entregas
   ======================================================= */
function isSubmitted(assignmentId){
  return (State.submissions||[]).some(s => s.assignmentId === assignmentId && s.studentId === ui.currentStudentId);
}

function renderTasks(){
  const box = elTareasList(); if (!box) return;
  if (!ui.currentCourseId){ box.innerHTML = `<div class="ga-card ga-muted">Selecciona un curso para ver tareas.</div>`; return; }

  const tasks = State.assignments.filter(a => a.courseId === ui.currentCourseId)
                  .sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  if (!tasks.length){ box.innerHTML = `<div class="ga-card ga-muted">Este curso no tiene tareas.</div>`; return; }

  const filtro = (elFiltroEstado()?.value || "todas");
  const filtered = tasks.filter(a => {
    const sub = isSubmitted(a.id);
    if (filtro === "pendientes") return !sub;
    if (filtro === "entregadas") return sub;
    return true;
  });
  if (!filtered.length){ box.innerHTML = `<div class="ga-card ga-muted">No hay tareas para el filtro seleccionado.</div>`; return; }

  box.innerHTML = filtered.map(a => {
    const entregada = isSubmitted(a.id);
    return `
      <div class="tarea-item">
        <div>
          <strong>${escapeHTML(a.title)}</strong>
          <div class="tarea-meta">Vence: ${fmtDate(a.dueDate)}</div>
        </div>
        <div class="tarea-actions">
          ${
            entregada
              ? `<span class="badge">Entregada</span>`
              : `<button class="btn btn-ghost" data-action="entregar" data-id="${a.id}">Entregar</button>`
          }
        </div>
      </div>
    `;
  }).join("");

  // Handler de entrega (con archivo opcional)
  box.querySelectorAll("button[data-action='entregar']").forEach(btn => {
    btn.addEventListener("click", async () => {
      const assignmentId = Number(btn.dataset.id);

      // File picker invisible
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = ".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.gif";
      picker.style.display = "none";
      document.body.appendChild(picker);

      picker.addEventListener("change", async () => {
        const file = picker.files?.[0] || null;
        let attachment = null;
        if (file) {
          if (file.size <= SUBMIT_MAX_BYTES) {
            const dataUrl = await readFileAsDataURL(file);
            attachment = { name:file.name, type:file.type||"application/octet-stream", size:file.size, dataUrl };
          } else {
            alert("Archivo > 2 MB. Se guardará solo como referencia.");
            attachment = { name:file.name, type:file.type||"application/octet-stream", size:file.size, dataUrl:null };
          }
        }
        submitAssignment(assignmentId, attachment);
        renderTasks();
        renderSubmissions();
        picker.remove();
      });

      picker.click();
    });
  });
}

function renderSubmissions(){
  const box = elEntregasList(); if (!box) return;

  const subs = (State.submissions||[])
    .filter(s => s.studentId === ui.currentStudentId)
    .sort((a,b)=>(a.submittedAt||"").localeCompare(b.submittedAt||""));

  if (!subs.length){
    box.innerHTML = `<div class="entrega-item"><span class="ga-muted">Aún no has realizado entregas.</span></div>`;
    return;
  }

  box.innerHTML = subs.map(s => {
    const asg = State.assignments.find(a => a.id === s.assignmentId);
    const course = asg ? State.courses.find(c => c.id === asg.courseId) : null;
    const att = s.attachment;
    const link = att
      ? (att.dataUrl
          ? `<a href="${att.dataUrl}" download="${escapeHTML(att.name)}" class="ga-muted" style="margin-left:8px;">(descargar ${escapeHTML(att.name)})</a>`
          : `<span class="ga-muted" style="margin-left:8px;">(adjunto: ${escapeHTML(att.name)})</span>`
        )
      : "";

    return `
      <div class="entrega-item">
        <div>
          <strong>${escapeHTML(asg?.title || "Tarea")}</strong>
          <div class="ga-muted">${escapeHTML(course?.title || "")}</div>
          ${link}
        </div>
        <small class="ga-muted">${s.submittedAt ? new Date(s.submittedAt).toLocaleString() : ""}</small>
      </div>
    `;
  }).join("");
}

function submitAssignment(assignmentId, attachment = null){
  if (isSubmitted(assignmentId)) return;

  const id = (State.submissions?.at?.(-1)?.id ?? State.submissions.length ?? 0) + 1;
  const payload = {
    id,
    assignmentId,
    studentId: ui.currentStudentId,
    submittedAt: new Date().toISOString(),
    attachment
  };

  State.submissions = State.submissions || [];
  State.submissions.push(payload);
  saveState();
}
