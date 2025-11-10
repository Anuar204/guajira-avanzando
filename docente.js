// --- Control de sesión para el panel Docente ---
const LS_AUTH = "ga-auth";

function getAuth() {
  try { return JSON.parse(localStorage.getItem(LS_AUTH)) || null; }
  catch { return null; }
}
function goLogin() {
  // vuelve al index y abre el bloque de login
  window.location.href = "index.html#login";
}

document.addEventListener("DOMContentLoaded", () => {
  // 1) Gate: exige sesión de docente
  const auth = getAuth();
  if (!auth || auth.role !== "Teacher") { goLogin(); return; }

  // 2) UI de sesión (nombre + logout)
  const nameEl = document.getElementById("doc-user-name");
  if (nameEl) nameEl.textContent = auth.name || "Docente";

  const btnLogout = document.getElementById("btn-logout");
  btnLogout?.addEventListener("click", () => {
    localStorage.removeItem(LS_AUTH);
    goLogin();
  });

  // 3) (Opcional) Si por algún motivo tienes secciones login/panel en esta misma página:
  const loginSection = document.getElementById("loginSection");
  const adminPanel   = document.getElementById("adminPanel");
  if (loginSection && adminPanel) {
    loginSection.style.display = "none";
    adminPanel.style.display   = "block";
  }

  // ...a partir de aquí sigue tu lógica de cursos/tareas/asistencia
});
