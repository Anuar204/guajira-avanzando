// Archivo: js/script.js
/* =======================================================
   Guajira Avanzando — script.js (landing con login + alta estudiante)
   ======================================================= */

const LS_KEY         = "ga-docente-state-v1";     // estado (cursos, estudiantes, etc.)
const LS_STUDENT_ID  = "ga-student-current-id";   // preferencia estudiante activo
const LS_AUTH        = "ga-auth";                 // sesión actual {username, role, name, studentId}
const LS_ACCOUNTS    = "ga-accounts";             // cuentas persistentes [{username,password,role,name,studentId?}]

// --- Cuentas demo (persisten junto a LS_ACCOUNTS si agregas nuevas) ---
const DefaultAccounts = [
  { username: "ana",   password: "1234", role: "Teacher",  name: "Profe Ana"  },
  { username: "luis",  password: "1234", role: "Teacher",  name: "Profe Luis" },
  { username: "maria", password: "1234", role: "Student",  name: "María",  studentId: 1 },
  { username: "diego", password: "1234", role: "Student",  name: "Diego",  studentId: 2 },
  { username: "sofia", password: "1234", role: "Student",  name: "Sofía",  studentId: 3 },
];

// --- Datos de ejemplo (igual a paneles) ---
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

/* =================== Helpers de fecha y util =================== */
function todayStr(){ const d=new Date(); return d.toISOString().slice(0,10); }
function addDaysStr(yyyyMMdd, days){ const d=new Date(yyyyMMdd); d.setDate(d.getDate()+days); return d.toISOString().slice(0,10); }
function escapeHTML(s){ return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;"); }

/* =================== Estado y cuentas =================== */
function ensureState(){
  try{ if(!localStorage.getItem(LS_KEY)) localStorage.setItem(LS_KEY, JSON.stringify(Seed)); }
  catch{ localStorage.setItem(LS_KEY, JSON.stringify(Seed)); }
}
function loadState(){
  try{ return JSON.parse(localStorage.getItem(LS_KEY)) || structuredClone(Seed); }
  catch{ return structuredClone(Seed); }
}
function saveState(state){
  localStorage.setItem(LS_KEY, JSON.stringify(state));
}

function loadAccounts(){
  try{
    const raw = localStorage.getItem(LS_ACCOUNTS);
    if (!raw){ localStorage.setItem(LS_ACCOUNTS, JSON.stringify(DefaultAccounts)); return [...DefaultAccounts]; }
    const arr = JSON.parse(raw) || [];
    // Mezcla con defaults por si borraron storage pero no queremos perder demos
    const merged = mergeAccounts(arr, DefaultAccounts);
    if (merged.changed) localStorage.setItem(LS_ACCOUNTS, JSON.stringify(merged.data));
    return merged.data;
  }catch{
    localStorage.setItem(LS_ACCOUNTS, JSON.stringify(DefaultAccounts));
    return [...DefaultAccounts];
  }
}
function saveAccounts(accs){ localStorage.setItem(LS_ACCOUNTS, JSON.stringify(accs)); }
function mergeAccounts(base, defs){
  const map = new Map(base.map(a=>[a.username, a]));
  let changed = false;
  for (const d of defs){
    if (!map.has(d.username)){ map.set(d.username, d); changed = true; }
  }
  return { data: Array.from(map.values()), changed };
}

/* =================== Login / alta =================== */
function doLogin(username, password){
  const accounts = loadAccounts();
  const acc = accounts.find(a => a.username === username && a.password === password);
  if(!acc) return {ok:false, error:"Usuario o contraseña incorrectos"};

  // Preferencia estudiante
  if (acc.role === "Student" && acc.studentId){
    localStorage.setItem(LS_STUDENT_ID, String(acc.studentId));
  }

  // Guarda sesión simple
  localStorage.setItem(LS_AUTH, JSON.stringify({
    username: acc.username, role: acc.role, name: acc.name, studentId: acc.studentId ?? null
  }));

  return {ok:true, role: acc.role};
}

function createStudent({name, username, password}){
  // Validaciones básicas
  if (!name?.trim() || !username?.trim() || !password?.trim()){
    return {ok:false, error:"Completa todos los campos."};
  }
  if (!/^[a-z0-9._-]+$/.test(username)) return {ok:false, error:"El usuario solo puede tener minúsculas/números/._-"};
  if (password.length < 3) return {ok:false, error:"Contraseña mínimo 3 caracteres."};

  // Cuentas
  const accounts = loadAccounts();
  if (accounts.some(a => a.username === username)) return {ok:false, error:"Ese usuario ya existe."};

  // Estado (agrega estudiante y lo inscribe opcionalmente al primer curso)
  const state = loadState();
  const newId = (state.students.at?.(-1)?.id ?? state.students.length) + 1;
  state.students.push({ id: newId, name: name.trim() });

  // Inscribir al primer curso disponible (opcional, facilita la demo)
  if (state.courses[0]) state.enrollments.push({ courseId: state.courses[0].id, studentId: newId });
  saveState(state);

  // Crear cuenta
  accounts.push({ username, password, role: "Student", name: name.trim(), studentId: newId });
  saveAccounts(accounts);

  // Preferencia
  localStorage.setItem(LS_STUDENT_ID, String(newId));

  return {ok:true, studentId:newId};
}

function redirectByRole(role){
  if (role === "Teacher") window.location.href = "docente.html";
  else window.location.href = "estudiante.html";
}

/* =================== Init UI =================== */
document.addEventListener("DOMContentLoaded", () => {
  // Año
  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  // Garantiza datos
  ensureState();
  loadAccounts(); // asegura que existan cuentas por defecto

  // Scroll al login con el botón principal
  const btnComenzar = document.getElementById("btnComenzar");
  if (btnComenzar){
    btnComenzar.addEventListener("click", () => {
      document.getElementById("login")?.scrollIntoView({ behavior: "smooth" });
    });
  }

  // Reset demo (datos + sesión + cuentas a defaults)
  const btnReset = document.getElementById("btnReset");
  if (btnReset){
    btnReset.addEventListener("click", () => {
      if (!confirm("Esto borrará los datos y la sesión en este navegador. ¿Continuar?")) return;
      localStorage.removeItem(LS_KEY);
      localStorage.removeItem(LS_STUDENT_ID);
      localStorage.removeItem(LS_AUTH);
      localStorage.removeItem(LS_ACCOUNTS);
      ensureState();
      loadAccounts();
      alert("Demo reiniciada.");
    });
  }

  // --- Login ---
  const btnLogin = document.getElementById("btnLogin");
  const userEl   = document.getElementById("login-user");
  const passEl   = document.getElementById("login-pass");

  if (btnLogin && userEl && passEl){
    const submit = () => {
      const username = (userEl.value||"").trim().toLowerCase();
      const password = passEl.value||"";
      const res = doLogin(username, password);
      if (!res.ok){ alert(res.error); return; }
      redirectByRole(res.role);
    };
    btnLogin.addEventListener("click", submit);
    [userEl, passEl].forEach(el => el?.addEventListener("keydown", e => { if (e.key === "Enter") submit(); }));
  }

  // --- Alta de nuevo estudiante ---
  const btnCreate = document.getElementById("btnCreateStudent");
  const nameEl = document.getElementById("new-name");
  const unEl   = document.getElementById("new-username");
  const pwEl   = document.getElementById("new-password");

  if (btnCreate && nameEl && unEl && pwEl){
    btnCreate.addEventListener("click", () => {
      const res = createStudent({
        name: nameEl.value,
        username: (unEl.value||"").toLowerCase().trim(),
        password: pwEl.value
      });
      if (!res.ok){ alert(res.error); return; }
      alert("Estudiante creado. Ya puedes iniciar sesión con ese usuario.");
      // Limpia campos
      nameEl.value = ""; unEl.value = ""; pwEl.value = "";
      // Abre el acordeón si estaba cerrado
      document.getElementById("create-student")?.setAttribute("open","");
    });
  }
});
