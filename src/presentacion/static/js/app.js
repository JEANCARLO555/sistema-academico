const SESSION_KEY = "campus_sga_session_v1";

const state = {
  data: null,
  session: null,
  selectedLoginRole: null,
  activeTab: "resumen",
  searchEstudiante: "",
  selectedDocenteCursoId: null,
  selectedReporteCursoId: null,
  simuladorActivo: false,
  notasSimuladas: {},
};

const MENUS = {
  administrador: [
    { id: "resumen", label: "Resumen" },
    { id: "estudiantes", label: "Estudiantes" },
    { id: "docentes", label: "Docentes" },
    { id: "cursos", label: "Cursos" },
    { id: "reportes", label: "Reportes" },
  ],
  docente: [
    { id: "mis-cursos", label: "Mis cursos" },
    { id: "calificaciones", label: "Calificaciones" },
  ],
  estudiante: [
    { id: "inicio", label: "Inicio" },
    { id: "matricula", label: "Matrícula" },
    { id: "mis-notas", label: "Mis notas" },
  ],
};

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 2800);
}

function cargarSesionGuardada() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const user = JSON.parse(raw);
      if (user && user.rol) {
        state.session = user;
        state.activeTab = MENUS[user.rol][0].id;
      }
    }
  } catch (_) {}
}

function actualizarVistaAuth() {
  const loginView = document.getElementById("login-view");
  const appView = document.getElementById("app-view");

  if (!state.session) {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    return false;
  }

  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  return true;
}

const ROLE_META = {
  estudiante: {
    label: "Estudiante",
    badgeClass: "role-estudiante",
    placeholder: "estudiante@campus.edu.co",
    subtitle: "Ingresa con tu correo institucional de estudiante",
    btnText: "Ingresar como Estudiante",
  },
  docente: {
    label: "Docente",
    badgeClass: "role-docente",
    placeholder: "docente@campus.edu.co",
    subtitle: "Ingresa con tu correo institucional docente",
    btnText: "Ingresar como Docente",
  },
  administrador: {
    label: "Administrador",
    badgeClass: "role-admin",
    placeholder: "admin@campus.edu.co",
    subtitle: "Ingresa con tu cuenta de Secretaría Académica",
    btnText: "Ingresar como Administrador",
  },
};

function mostrarPanelBienvenida() {
  state.selectedLoginRole = null;
  document.getElementById("welcome-role-step").classList.remove("hidden");
  document.getElementById("login-form").classList.add("hidden");
  document.getElementById("setup-admin-form").classList.add("hidden");
  document.getElementById("login-error").classList.add("hidden");
  document.getElementById("setup-error").classList.add("hidden");
  document.getElementById("welcome-subtitle").textContent =
    "Selecciona tu perfil para ingresar al Sistema de Gestión Académica";
}

function seleccionarPerfilLogin(rol) {
  const meta = ROLE_META[rol];
  if (!meta) return;
  state.selectedLoginRole = rol;
  document.getElementById("welcome-role-step").classList.add("hidden");
  document.getElementById("setup-admin-form").classList.add("hidden");
  document.getElementById("login-form").classList.remove("hidden");
  document.getElementById("login-error").classList.add("hidden");

  const pill = document.getElementById("selected-role-pill");
  pill.className = "role-badge " + meta.badgeClass;
  pill.textContent = meta.label;
  document.getElementById("welcome-subtitle").textContent = meta.subtitle;
  document.getElementById("login-correo").placeholder = meta.placeholder;
  document.getElementById("btn-submit-login").textContent = meta.btnText;
  document.getElementById("login-correo").focus();
}

async function verificarSetupAdmin() {
  try {
    const res = await fetch("/api/auth/setup");
    const out = await res.json();
    const banner = document.getElementById("setup-admin-banner");
    if (!out.tiene_admin) {
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
  } catch (_) {}
}

async function fetchEstado() {
  if (!actualizarVistaAuth()) {
    mostrarPanelBienvenida();
    await verificarSetupAdmin();
    return;
  }
  const res = await fetch("/api/estado");
  state.data = await res.json();
  render();
}

function cerrarSesion() {
  sessionStorage.removeItem(SESSION_KEY);
  state.session = null;
  state.data = null;
  state.simuladorActivo = false;
  state.notasSimuladas = {};
  document.getElementById("login-form").reset();
  actualizarVistaAuth();
  mostrarPanelBienvenida();
  verificarSetupAdmin();
  showToast("Sesión cerrada");
}

function renderSidebar() {
  const { rol, nombre, subtitulo } = state.session;
  const badge = document.getElementById("role-badge");
  badge.className = "role-badge " + (rol === "administrador" ? "role-admin" : rol === "docente" ? "role-docente" : "role-estudiante");
  badge.textContent = rol === "administrador" ? "Administrador" : rol === "docente" ? "Docente" : "Estudiante";

  const avatar = document.getElementById("user-avatar");
  avatar.className = "avatar-circle " + (rol === "administrador" ? "avatar-green" : rol === "docente" ? "avatar-peach" : "avatar-blue");
  avatar.textContent = rol === "administrador" ? "AA" : getInitials(nombre);

  document.getElementById("user-name").textContent = nombre;
  document.getElementById("user-sub").textContent = subtitulo || "";

  const nav = document.getElementById("sidebar-nav");
  const activeClass = rol === "administrador" ? "active-admin" : rol === "docente" ? "active-docente" : "active-estudiante";

  nav.innerHTML = MENUS[rol]
    .map(
      (item) => `
      <button class="nav-item ${state.activeTab === item.id ? activeClass : ""}" data-tab="${item.id}">
        <span>${item.label}</span>
      </button>
    `
    )
    .join("");

  nav.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab;
      render();
    });
  });
}

/* ================= ADMINISTRADOR ================= */
function renderAdminResumen(main) {
  const { kpis, cursos_sin_docente, cursos_demanda } = state.data;
  const alerta = cursos_sin_docente[0];

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Secretaría académica</div>
        <h1 class="page-title">Resumen general</h1>
        <p class="page-subtitle">Todo lo importante de la institución, de un vistazo.</p>
      </div>
      <button class="btn btn-outline" id="btn-limpiar-todo">🗑️ Reiniciar base de datos</button>
    </div>

    <div class="kpi-grid">
      <div class="card">
        <div class="kpi-top"><span class="kpi-label">Estudiantes</span><span class="kpi-icon" style="background:#E0F2FE;color:#0369A1;">👥</span></div>
        <div class="kpi-value">${kpis.estudiantes}</div>
      </div>
      <div class="card">
        <div class="kpi-top"><span class="kpi-label">Docentes</span><span class="kpi-icon" style="background:#FFEDD5;color:#C2410C;">👤</span></div>
        <div class="kpi-value">${kpis.docentes}</div>
      </div>
      <div class="card">
        <div class="kpi-top"><span class="kpi-label">Cursos</span><span class="kpi-icon" style="background:#DCFCE7;color:#15803D;">📖</span></div>
        <div class="kpi-value">${kpis.cursos}</div>
      </div>
      <div class="card">
        <div class="kpi-top"><span class="kpi-label">Matrículas</span><span class="kpi-icon" style="background:#FEF3C7;color:#92400E;">📋</span></div>
        <div class="kpi-value">${kpis.matriculas}</div>
      </div>
    </div>

    ${
      alerta
        ? `<div class="alert-banner">
            <span>⚠️ El curso <strong>${alerta.nombre}</strong> no tiene docente asignado.</span>
            <button class="btn btn-outline btn-sm" id="btn-ir-asignar">Asignar docente</button>
          </div>`
        : ""
    }

    <div class="dashboard-split">
      <div>
        <h3 class="section-title">Módulos</h3>
        <div class="modules-grid">
          <div class="module-tile" data-goto="estudiantes">
            <span class="kpi-icon" style="background:#E0F2FE;color:#0369A1;">👥</span>
            <h4>Estudiantes</h4>
            <p>Registra y consulta estudiantes</p>
          </div>
          <div class="module-tile" data-goto="docentes">
            <span class="kpi-icon" style="background:#FFEDD5;color:#C2410C;">👤</span>
            <h4>Docentes</h4>
            <p>Gestiona el equipo docente</p>
          </div>
          <div class="module-tile" data-goto="cursos">
            <span class="kpi-icon" style="background:#DCFCE7;color:#15803D;">📖</span>
            <h4>Cursos</h4>
            <p>Asignaturas, horarios y cupos</p>
          </div>
          <div class="module-tile" data-goto="reportes">
            <span class="kpi-icon" style="background:#FEF3C7;color:#92400E;">📊</span>
            <h4>Reportes</h4>
            <p>Listados y estadísticas</p>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="section-title">Cursos con más demanda</h3>
        ${
          cursos_demanda.length
            ? cursos_demanda
                .slice(0, 5)
                .map((c) => {
                  const pct = Math.min(100, Math.round((c.matriculados / c.cupo_maximo) * 100));
                  const barColor = pct >= 90 ? "#EC4899" : c.color;
                  return `
                    <div class="demand-item">
                      <div class="demand-row">
                        <span><span class="dot" style="background:${c.color}"></span>${c.nombre}</span>
                        <span style="color:var(--text-muted)">${c.matriculados}/${c.cupo_maximo}</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${pct}%;background:${barColor}"></div>
                      </div>
                    </div>
                  `;
                })
                .join("")
            : `<p class="cell-sub" style="padding:18px 0">Aún no hay cursos registrados. Crea el primero desde el módulo <strong>Cursos</strong>.</p>`
        }
      </div>
    </div>
  `;

  document.getElementById("btn-limpiar-todo").addEventListener("click", async () => {
    await fetch("/api/reset", { method: "POST" });
    cerrarSesion();
    showToast("Base de datos reiniciada (0 usuarios y 0 registros)");
  });

  const btnAsignar = document.getElementById("btn-ir-asignar");
  if (btnAsignar) {
    btnAsignar.addEventListener("click", () => {
      state.activeTab = "cursos";
      render();
    });
  }

  main.querySelectorAll(".module-tile").forEach((tile) => {
    tile.addEventListener("click", () => {
      state.activeTab = tile.dataset.goto;
      render();
    });
  });
}

function pillEstadoEstudiante(estado) {
  const est = estado || "Activa";
  const cls =
    est === "Activa"
      ? "pill-green"
      : est === "Graduada"
      ? "pill-blue"
      : est === "Inactiva"
      ? "pill-amber"
      : "pill-red";
  return `<span class="pill ${cls}">${est}</span>`;
}

function renderAdminEstudiantes(main) {
  const q = state.searchEstudiante.toLowerCase();
  const filtrados = state.data.estudiantes.filter(
    (e) =>
      e.nombre.toLowerCase().includes(q) ||
      e.documento.toLowerCase().includes(q) ||
      e.programa.toLowerCase().includes(q) ||
      (e.estado || "Activa").toLowerCase().includes(q)
  );

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Módulo de estudiantes</div>
        <h1 class="page-title">Estudiantes</h1>
        <p class="page-subtitle">${state.data.estudiantes.length} estudiantes registrados. Consulta detalles, edita perfil/estado/matrículas o cambia rol.</p>
      </div>
      <button class="btn btn-primary" id="btn-nuevo-estudiante">+ Nuevo estudiante</button>
    </div>

    ${
      state.data.estudiantes.length === 0
        ? `<div class="empty-state">
            <h3>No hay estudiantes registrados</h3>
            <p>Agrega el primer estudiante para comenzar a gestionar matrículas y notas.</p>
            <button class="btn btn-primary" id="btn-empty-est">+ Registrar estudiante</button>
          </div>`
        : `
          <input type="text" class="search-bar" id="search-est" placeholder="Buscar por nombre, documento, programa o estado..." value="${state.searchEstudiante}" />
          <div class="table-card">
            <table>
              <thead>
                <tr>
                  <th>ESTUDIANTE</th>
                  <th>DOCUMENTO</th>
                  <th>PROGRAMA</th>
                  <th>SEMESTRE</th>
                  <th>ESTADO</th>
                  <th>CURSOS</th>
                  <th>PROMEDIO</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                ${filtrados
                  .map(
                    (e) => `
                  <tr>
                    <td>
                      <div class="cell-flex">
                        <div class="avatar-circle avatar-blue">${getInitials(e.nombre)}</div>
                        <div>
                          <div class="cell-main">${e.nombre}</div>
                          <div class="cell-sub">${e.correo}</div>
                        </div>
                      </div>
                    </td>
                    <td>${e.documento}</td>
                    <td>${e.programa}</td>
                    <td><span class="pill pill-neutral">${e.semestre}°</span></td>
                    <td>${pillEstadoEstudiante(e.estado)}</td>
                    <td><strong>${e.cursos_count}</strong></td>
                    <td><span class="pill ${e.cursos_count === 0 ? "pill-neutral" : e.promedio >= 3.0 ? "pill-green" : "pill-red"}">${e.cursos_count === 0 ? "—" : e.promedio.toFixed(1)}</span></td>
                    <td>
                      <div style="display:flex;gap:5px;flex-wrap:wrap">
                        <button class="btn btn-outline btn-sm btn-view-est" data-id="${e.id}" title="Ver detalle">👁️</button>
                        <button class="btn btn-outline btn-sm btn-edit-est" data-id="${e.id}" title="Editar perfil, estado y matrículas">✏️</button>
                        <button class="btn btn-outline btn-sm btn-role-est" data-id="${e.id}" title="Cambiar rol">🔄</button>
                        <button class="btn btn-ghost btn-sm btn-del-est" data-id="${e.id}" title="Eliminar">🗑️</button>
                      </div>
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
    }
  `;

  document.getElementById("btn-nuevo-estudiante").addEventListener("click", () => openModalEstudiante());
  const btnEmpty = document.getElementById("btn-empty-est");
  if (btnEmpty) btnEmpty.addEventListener("click", () => openModalEstudiante());

  main.querySelectorAll(".btn-view-est").forEach((btn) => {
    btn.addEventListener("click", () => {
      const est = state.data.estudiantes.find((x) => x.id === Number(btn.dataset.id));
      if (est) openModalDetalleEstudiante(est);
    });
  });

  main.querySelectorAll(".btn-edit-est").forEach((btn) => {
    btn.addEventListener("click", () => {
      const est = state.data.estudiantes.find((x) => x.id === Number(btn.dataset.id));
      if (est) openModalEstudiante(est);
    });
  });

  main.querySelectorAll(".btn-role-est").forEach((btn) => {
    btn.addEventListener("click", () => {
      const est = state.data.estudiantes.find((x) => x.id === Number(btn.dataset.id));
      if (est) openModalCambiarRol("estudiante", est);
    });
  });

  main.querySelectorAll(".btn-del-est").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const res = await fetch(`/api/estudiantes/${btn.dataset.id}`, { method: "DELETE" });
      const out = await res.json();
      if (!out.ok) return showToast("Error: " + out.error);
      showToast("Estudiante eliminado");
      fetchEstado();
    });
  });

  const searchInput = document.getElementById("search-est");
  if (searchInput) {
    searchInput.addEventListener("input", (ev) => {
      state.searchEstudiante = ev.target.value;
      renderAdminEstudiantes(main);
      const inp = document.getElementById("search-est");
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
  }
}

function renderAdminDocentes(main) {
  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Módulo de docentes</div>
        <h1 class="page-title">Docentes</h1>
        <p class="page-subtitle">Consulta detalles, edita perfil/estado, asigna cursos o cambia el rol del equipo docente.</p>
      </div>
      <button class="btn btn-primary" id="btn-nuevo-docente">+ Nuevo docente</button>
    </div>

    ${
      state.data.docentes.length === 0
        ? `<div class="empty-state">
            <h3>No hay docentes registrados</h3>
            <p>Registra docentes para luego asignarlos a las asignaturas del periodo.</p>
            <button class="btn btn-primary" id="btn-empty-doc">+ Registrar docente</button>
          </div>`
        : `<div class="teachers-grid">
            ${state.data.docentes
              .map(
                (d) => `
              <div class="teacher-card">
                <div>
                  <div class="teacher-header" style="justify-content:space-between;align-items:flex-start;gap:8px">
                    <div style="display:flex;align-items:center;gap:12px">
                      <div class="avatar-circle avatar-peach">${getInitials(d.nombre)}</div>
                      <div>
                        <div class="cell-main">${d.nombre}</div>
                        <div class="cell-sub">${d.departamento}</div>
                        <div style="margin-top:4px">
                          <span class="pill ${(d.estado || "Activo") === "Activo" ? "pill-green" : "pill-amber"}">${d.estado || "Activo"}</span>
                        </div>
                      </div>
                    </div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
                      <button class="btn btn-outline btn-sm btn-view-doc" data-id="${d.id}" title="Ver detalle">👁️</button>
                      <button class="btn btn-outline btn-sm btn-edit-doc" data-id="${d.id}" title="Editar docente">✏️</button>
                      <button class="btn btn-outline btn-sm btn-courses-doc" data-id="${d.id}" title="Asignar cursos">📚</button>
                      <button class="btn btn-outline btn-sm btn-role-doc" data-id="${d.id}" title="Cambiar rol">🔄</button>
                      <button class="btn btn-ghost btn-sm btn-del-doc" data-id="${d.id}" title="Eliminar">🗑️</button>
                    </div>
                  </div>
                  <div class="teacher-email">✉️ ${d.correo} · CC ${d.documento}</div>
                  <div class="teacher-pills">
                    ${
                      d.cursos.length
                        ? d.cursos.map((c) => `<span class="pill pill-blue">${c.nombre}</span>`).join("")
                        : `<span class="cell-sub">Sin cursos asignados</span>`
                    }
                  </div>
                </div>
                <div class="teacher-footer">
                  <span><strong>${d.cursos_count}</strong> cursos</span>
                  <span><strong>${d.estudiantes_count}</strong> estudiantes</span>
                </div>
              </div>
            `
              )
              .join("")}
          </div>`
    }
  `;

  document.getElementById("btn-nuevo-docente").addEventListener("click", () => openModalDocente());
  const btnEmpty = document.getElementById("btn-empty-doc");
  if (btnEmpty) btnEmpty.addEventListener("click", () => openModalDocente());

  main.querySelectorAll(".btn-view-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = state.data.docentes.find((x) => x.id === Number(btn.dataset.id));
      if (doc) openModalDetalleDocente(doc);
    });
  });

  main.querySelectorAll(".btn-edit-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = state.data.docentes.find((x) => x.id === Number(btn.dataset.id));
      if (doc) openModalDocente(doc);
    });
  });

  main.querySelectorAll(".btn-courses-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = state.data.docentes.find((x) => x.id === Number(btn.dataset.id));
      if (doc) openModalAsignarCursosDocente(doc);
    });
  });

  main.querySelectorAll(".btn-role-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = state.data.docentes.find((x) => x.id === Number(btn.dataset.id));
      if (doc) openModalCambiarRol("docente", doc);
    });
  });

  main.querySelectorAll(".btn-del-doc").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const res = await fetch(`/api/docentes/${btn.dataset.id}`, { method: "DELETE" });
      const out = await res.json();
      if (!out.ok) return showToast("Error: " + out.error);
      showToast("Docente eliminado");
      fetchEstado();
    });
  });
}

function renderAdminCursos(main) {
  const docentes = state.data.docentes;
  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Módulo de cursos</div>
        <h1 class="page-title">Cursos</h1>
        <p class="page-subtitle">Crea, edita o elimina asignaturas y asigna docentes.</p>
      </div>
      <button class="btn btn-primary" id="btn-nuevo-curso">+ Nuevo curso</button>
    </div>

    ${
      state.data.cursos.length === 0
        ? `<div class="empty-state">
            <h3>No hay cursos creados</h3>
            <p>Crea las asignaturas con su código, horario, créditos y cupos máximos.</p>
            <button class="btn btn-primary" id="btn-empty-cur">+ Crear primer curso</button>
          </div>`
        : `<div class="table-card">
            <table>
              <thead>
                <tr>
                  <th>CURSO</th>
                  <th>DOCENTE</th>
                  <th>HORARIO</th>
                  <th>CRÉDITOS</th>
                  <th>CUPOS</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                ${state.data.cursos
                  .map((c) => {
                    const pct = Math.min(100, Math.round((c.matriculados / c.cupo_maximo) * 100));
                    return `
                    <tr>
                      <td>
                        <div class="cell-flex">
                          <span class="dot" style="background:${c.color}"></span>
                          <div>
                            <div class="cell-main">${c.nombre}</div>
                            <div class="cell-sub">${c.codigo}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <select class="select-inline assign-docente-select" data-curso-id="${c.id}">
                          <option value="">Sin asignar</option>
                          ${docentes
                            .map(
                              (d) => `<option value="${d.id}" ${c.docente_id === d.id ? "selected" : ""}>${d.nombre}</option>`
                            )
                            .join("")}
                        </select>
                      </td>
                      <td>${c.horario}</td>
                      <td><strong>${c.creditos}</strong></td>
                      <td style="min-width:110px">
                        <div style="font-size:12.5px;margin-bottom:4px;color:var(--text-muted)">${c.matriculados} de ${c.cupo_maximo}</div>
                        <div class="progress-track">
                          <div class="progress-fill" style="width:${pct}%;background:${c.color}"></div>
                        </div>
                      </td>
                      <td>
                        <div style="display:flex;gap:6px">
                          <button class="btn btn-outline btn-sm btn-edit-cur" data-id="${c.id}" title="Editar">✏️</button>
                          <button class="btn btn-ghost btn-sm btn-del-cur" data-id="${c.id}" title="Eliminar">🗑️</button>
                        </div>
                      </td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>`
    }
  `;

  main.querySelectorAll(".assign-docente-select").forEach((sel) => {
    sel.addEventListener("change", async (e) => {
      const cursoId = e.target.dataset.cursoId;
      const docenteId = e.target.value;
      await fetch(`/api/cursos/${cursoId}/docente`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docente_id: docenteId }),
      });
      showToast("Docente actualizado correctamente");
      fetchEstado();
    });
  });

  main.querySelectorAll(".btn-edit-cur").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cur = state.data.cursos.find((x) => x.id === Number(btn.dataset.id));
      if (cur) openModalCurso(cur);
    });
  });

  main.querySelectorAll(".btn-del-cur").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const res = await fetch(`/api/cursos/${btn.dataset.id}`, { method: "DELETE" });
      const out = await res.json();
      if (!out.ok) return showToast("Error: " + out.error);
      showToast("Curso eliminado");
      fetchEstado();
    });
  });

  document.getElementById("btn-nuevo-curso").addEventListener("click", () => openModalCurso());
  const btnEmpty = document.getElementById("btn-empty-cur");
  if (btnEmpty) btnEmpty.addEventListener("click", () => openModalCurso());
}

function renderAdminReportes(main) {
  const cursos = state.data.cursos;
  if (!cursos.length) {
    main.innerHTML = `
      <div class="page-header">
        <div>
          <div class="eyebrow">Módulo de reportes</div>
          <h1 class="page-title">Reportes académicos</h1>
        </div>
      </div>
      <div class="empty-state">
        <h3>Sin datos para reportar</h3>
        <p>Crea cursos y matricula estudiantes para visualizar los listados por asignatura.</p>
      </div>
    `;
    return;
  }

  const cursoActual = cursos.find((c) => c.id === state.selectedReporteCursoId) || cursos[0];
  state.selectedReporteCursoId = cursoActual.id;
  const inscritos = state.data.matriculas.filter((m) => m.curso_id === cursoActual.id);

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Módulo de reportes</div>
        <h1 class="page-title">Reportes académicos</h1>
        <p class="page-subtitle">Listados por asignatura, estado académico y rendimiento.</p>
      </div>
      <button class="btn btn-outline" onclick="window.print()">🖨️ Imprimir listado</button>
    </div>

    <div class="card">
      <div class="page-header" style="margin-bottom:18px">
        <div>
          <h3 class="section-title" style="margin-bottom:2px">Listado por curso</h3>
          <div class="cell-sub">${cursoActual.nombre} · ${inscritos.length} estudiantes</div>
        </div>
        <select id="select-reporte-curso" class="select-inline">
          ${cursos
            .map(
              (c) => `<option value="${c.id}" ${c.id === cursoActual.id ? "selected" : ""}>${c.nombre}</option>`
            )
            .join("")}
        </select>
      </div>

      <table>
        <thead>
          <tr>
            <th>ESTUDIANTE</th>
            <th>DOCUMENTO</th>
            <th>NOTA</th>
            <th>ESTADO</th>
          </tr>
        </thead>
        <tbody>
          ${
            inscritos.length
              ? inscritos
                  .map(
                    (m) => `
              <tr>
                <td class="cell-main">${m.estudiante_nombre}</td>
                <td>${m.estudiante_documento}</td>
                <td>
                  ${
                    m.nota !== null
                      ? `<span class="pill ${m.nota >= 3.0 ? "pill-green" : "pill-red"}">${m.nota.toFixed(1)}</span>`
                      : `<span class="pill pill-neutral">—</span>`
                  }
                </td>
                <td><span class="pill ${m.estado === "Aprobado" ? "pill-green" : m.estado === "Reprobado" ? "pill-red" : "pill-blue"}">${m.estado}</span></td>
              </tr>
            `
                  )
                  .join("")
              : `<tr><td colspan="4" class="cell-sub">No hay estudiantes matriculados en este curso.</td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("select-reporte-curso").addEventListener("change", (e) => {
    state.selectedReporteCursoId = Number(e.target.value);
    render();
  });
}

/* ================= DOCENTE ================= */
function renderDocenteMisCursos(main) {
  const docId = state.session.referencia_id;
  const docente = state.data.docentes.find((d) => d.id === docId);
  if (!docente) {
    main.innerHTML = `<div class="empty-state"><h3>Perfil docente no encontrado</h3></div>`;
    return;
  }
  const misCursos = state.data.cursos.filter((c) => c.docente_id === docente.id);
  const misIds = new Set(misCursos.map((c) => c.id));
  const misMats = state.data.matriculas.filter((m) => misIds.has(m.curso_id));

  let notasPendientes = 0;
  misMats.forEach((m) => {
    (m.evaluaciones || []).forEach((ev) => {
      if (m.notas[String(ev.id)] === undefined || m.notas[String(ev.id)] === null) notasPendientes++;
    });
  });

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">${docente.departamento}</div>
        <h1 class="page-title">Hola, profe ${docente.nombre.split(" ")[0]}</h1>
        <p class="page-subtitle">Configura los porcentajes de evaluación y registra las notas de tus cursos.</p>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card"><div class="kpi-top"><span class="kpi-label">Cursos asignados</span><span class="kpi-icon" style="background:#FFEDD5;color:#C2410C;">📖</span></div><div class="kpi-value">${misCursos.length}</div></div>
      <div class="card"><div class="kpi-top"><span class="kpi-label">Estudiantes</span><span class="kpi-icon" style="background:#E0F2FE;color:#0369A1;">👥</span></div><div class="kpi-value">${misMats.length}</div></div>
      <div class="card"><div class="kpi-top"><span class="kpi-label">Notas pendientes</span><span class="kpi-icon" style="background:#FEF3C7;color:#92400E;">📋</span></div><div class="kpi-value">${notasPendientes}</div><div class="kpi-foot">Entre todos tus cursos</div></div>
    </div>

    <h3 class="section-title">Mis cursos</h3>
    ${
      misCursos.length === 0
        ? `<div class="empty-state"><h3>Aún no tienes cursos asignados</h3><p>El administrador debe asignarte una asignatura en el módulo Cursos.</p></div>`
        : `<div class="teachers-grid">
            ${misCursos
              .map((c) => {
                const matsCurso = misMats.filter((m) => m.curso_id === c.id);
                const evals = c.evaluaciones || [];
                const totalCeldas = matsCurso.length * evals.length || 1;
                const registradas = matsCurso.reduce(
                  (acc, m) => acc + evals.filter((ev) => m.notas[String(ev.id)] !== undefined && m.notas[String(ev.id)] !== null).length,
                  0
                );
                const pct = matsCurso.length ? Math.round((registradas / totalCeldas) * 100) : 0;
                return `
                <div class="card">
                  <div class="eyebrow" style="color:${c.color}">${c.codigo}</div>
                  <h3 style="font-size:19px;margin-bottom:8px">${c.nombre}</h3>
                  <div class="cell-sub" style="margin-bottom:4px">👥 ${matsCurso.length} estudiantes · 📝 ${evals.length} evaluaciones</div>
                  <div class="cell-sub" style="margin-bottom:16px">🕒 ${c.horario}</div>
                  <div class="demand-row"><span class="cell-sub">Notas registradas</span><strong>${pct}%</strong></div>
                  <div class="progress-track" style="margin-bottom:16px"><div class="progress-fill" style="width:${pct}%;background:${c.color}"></div></div>
                  <button class="btn btn-outline" style="width:100%;justify-content:center" data-grade-course="${c.id}">✏️ Gestionar y calificar</button>
                </div>
              `;
              })
              .join("")}
          </div>`
    }
  `;

  main.querySelectorAll("[data-grade-course]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedDocenteCursoId = Number(btn.dataset.gradeCourse);
      state.activeTab = "calificaciones";
      render();
    });
  });
}

function renderDocenteCalificaciones(main) {
  const docId = state.session.referencia_id;
  const misCursos = state.data.cursos.filter((c) => c.docente_id === docId);
  if (!misCursos.length) {
    main.innerHTML = `<div class="empty-state"><h3>Sin cursos asignados</h3><p>No tienes asignaturas asignadas para calificar todavía.</p></div>`;
    return;
  }
  const curso = misCursos.find((c) => c.id === state.selectedDocenteCursoId) || misCursos[0];
  state.selectedDocenteCursoId = curso.id;
  const evals = curso.evaluaciones || [];
  const inscritos = state.data.matriculas.filter((m) => m.curso_id === curso.id);
  const resumenPesos = evals.map((e) => `${e.nombre} ${e.porcentaje}%`).join(", ");

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Registro y configuración de notas</div>
        <h1 class="page-title">Calificaciones</h1>
        <p class="page-subtitle">Pesos actuales: <strong>${resumenPesos}</strong>.</p>
      </div>
      <button class="btn btn-outline" id="btn-config-evals">⚙️ Editar porcentajes y agregar notas</button>
    </div>

    <div class="course-tabs">
      ${misCursos.map((c) => `<button class="course-tab ${c.id === curso.id ? "active" : ""}" data-cid="${c.id}">${c.nombre}</button>`).join("")}
    </div>

    <div class="card">
      <div class="page-header" style="margin-bottom:16px">
        <div>
          <h3 class="section-title" style="margin-bottom:2px">${curso.nombre}</h3>
          <div class="cell-sub">${curso.codigo} · ${inscritos.length} estudiantes</div>
        </div>
        <div style="display:flex;gap:10px">
          <button class="btn btn-ghost" id="btn-descartar-notas">↻ Descartar</button>
          <button class="btn btn-primary" id="btn-guardar-notas">💾 Guardar cambios</button>
        </div>
      </div>

      ${inscritos.length === 0 ? `<p class="cell-sub">Aún no hay estudiantes matriculados en este curso.</p>` : `
        <div style="overflow-x:auto">
          <table>
            <thead>
              <tr>
                <th>ESTUDIANTE</th>
                ${evals.map((ev) => `<th>${ev.nombre.toUpperCase()} (${ev.porcentaje}%)</th>`).join("")}
                <th>NOTA</th>
                <th>ESTADO</th>
              </tr>
            </thead>
            <tbody>
              ${inscritos.map((m) => `
                <tr data-mat-id="${m.matricula_id}">
                  <td>
                    <div class="cell-flex">
                      <div class="avatar-circle" style="background:#F1EFEA">${getInitials(m.estudiante_nombre)}</div>
                      <div><div class="cell-main">${m.estudiante_nombre}</div><div class="cell-sub">${m.estudiante_documento}</div></div>
                    </div>
                  </td>
                  ${evals.map((ev) => {
                    const val = m.notas[String(ev.id)];
                    return `<td><input type="number" step="0.1" min="0" max="5" class="grade-input inp-eval" data-eval-id="${ev.id}" value="${val ?? ""}" placeholder="—" /></td>`;
                  }).join("")}
                  <td><span class="pill ${m.nota !== null ? (m.nota >= 3.0 ? "pill-green" : "pill-red") : "pill-neutral"}">${m.nota !== null ? m.nota.toFixed(1) : "—"}</span></td>
                  <td><span class="pill ${m.estado === "Aprobado" ? "pill-green" : m.estado === "Reprobado" ? "pill-red" : "pill-blue"}">${m.estado}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  main.querySelectorAll(".course-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedDocenteCursoId = Number(btn.dataset.cid);
      render();
    });
  });

  document.getElementById("btn-config-evals").addEventListener("click", () => openModalConfigurarEvaluaciones(curso));
  document.getElementById("btn-descartar-notas").addEventListener("click", () => {
    showToast("Cambios descartados");
    fetchEstado();
  });

  document.getElementById("btn-guardar-notas").addEventListener("click", async () => {
    const registros = [];
    main.querySelectorAll("tbody tr[data-mat-id]").forEach((tr) => {
      const matId = Number(tr.dataset.matId);
      tr.querySelectorAll(".inp-eval").forEach((inp) => {
        registros.push({
          matricula_id: matId,
          evaluacion_id: Number(inp.dataset.evalId),
          valor: inp.value,
        });
      });
    });

    const res = await fetch("/api/calificaciones", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ registros }),
    });
    const out = await res.json();
    if (!out.ok) return showToast("Error: " + out.error);
    showToast("Calificaciones guardadas correctamente");
    fetchEstado();
  });
}

function openModalConfigurarEvaluaciones(curso) {
  let items = (curso.evaluaciones || []).map((e) => ({ ...e }));

  function renderModal() {
    const suma = items.reduce((acc, it) => acc + (parseFloat(it.porcentaje) || 0), 0);
    const valido = Math.round(suma * 100) === 10000;

    openModal(`
      <h3 class="modal-title">Evaluaciones · ${curso.nombre}</h3>
      <p class="modal-desc">Agrega, elimina o edita el porcentaje de cada nota. Deben sumar <strong>100%</strong>.</p>

      <div id="eval-rows">
        ${items.map((it, idx) => `
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
            <input type="text" class="ev-name" data-idx="${idx}" value="${it.nombre}" placeholder="Ej. Quiz 1 / Taller" style="flex:2;padding:9px 12px;border-radius:10px;border:1px solid var(--border)" />
            <input type="number" step="0.5" min="1" max="100" class="ev-pct" data-idx="${idx}" value="${it.porcentaje}" style="width:85px;padding:9px 10px;border-radius:10px;border:1px solid var(--border);text-align:center" />
            <span style="font-weight:700">%</span>
            <button type="button" class="btn btn-ghost btn-sm btn-del-ev" data-idx="${idx}" ${items.length <= 1 ? "disabled" : ""}>✕</button>
          </div>
        `).join("")}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px">
        <button type="button" class="btn btn-outline btn-sm" id="btn-add-ev">+ Agregar nota</button>
        <span class="pill ${valido ? "pill-green" : "pill-red"}">Total: ${suma.toFixed(1)}%</span>
      </div>

      <div class="modal-actions">
        <button class="btn btn-outline" id="btn-cancel-ev">Cancelar</button>
        <button class="btn btn-primary" id="btn-save-ev">Guardar estructura</button>
      </div>
    `);

    document.querySelectorAll(".ev-name").forEach((inp) => {
      inp.oninput = (e) => { items[Number(e.target.dataset.idx)].nombre = e.target.value; };
    });
    document.querySelectorAll(".ev-pct").forEach((inp) => {
      inp.oninput = (e) => {
        items[Number(e.target.dataset.idx)].porcentaje = e.target.value;
        const s = items.reduce((acc, it) => acc + (parseFloat(it.porcentaje) || 0), 0);
        const pill = document.querySelector("#modal-box .pill");
        pill.textContent = `Total: ${s.toFixed(1)}%`;
        pill.className = "pill " + (Math.round(s * 100) === 10000 ? "pill-green" : "pill-red");
      };
    });
    document.querySelectorAll(".btn-del-ev").forEach((btn) => {
      btn.onclick = (e) => {
        items.splice(Number(e.target.dataset.idx), 1);
        renderModal();
      };
    });
    document.getElementById("btn-add-ev").onclick = () => {
      items.push({ id: null, nombre: `Nota ${items.length + 1}`, porcentaje: 10 });
      renderModal();
    };
    document.getElementById("btn-cancel-ev").onclick = closeModal;
    document.getElementById("btn-save-ev").onclick = async () => {
      const res = await fetch(`/api/cursos/${curso.id}/evaluaciones`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluaciones: items }),
      });
      const out = await res.json();
      if (!out.ok) return showToast("Error: " + out.error);
      closeModal();
      showToast("Porcentajes y evaluaciones actualizados");
      fetchEstado();
    };
  }

  renderModal();
}

/* ================= ESTUDIANTE ================= */
function renderEstudianteInicio(main) {
  const estId = state.session.referencia_id;
  const est = state.data.estudiantes.find((e) => e.id === estId);
  if (!est) {
    main.innerHTML = `<div class="empty-state"><h3>Perfil estudiante no encontrado</h3></div>`;
    return;
  }
  const misMats = state.data.matriculas.filter((m) => m.estudiante_id === est.id);

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">${est.programa} · Semestre ${est.semestre}</div>
        <h1 class="page-title">Hola, ${est.nombre.split(" ")[0]}</h1>
        <p class="page-subtitle">Consulta tu avance académico, matricula asignaturas y simula tus calificaciones.</p>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card">
        <div class="kpi-top"><span class="kpi-label">Cursos matriculados</span><span class="kpi-icon" style="background:#E0F2FE;color:#0369A1;">📖</span></div>
        <div class="kpi-value">${misMats.length}</div>
      </div>
      <div class="card">
        <div class="kpi-top"><span class="kpi-label">Promedio acumulado</span><span class="kpi-icon" style="background:#DCFCE7;color:#15803D;">🎓</span></div>
        <div class="kpi-value" style="color:var(--teal)">${est.cursos_count ? est.promedio.toFixed(2) : "0.00"}</div>
      </div>
    </div>

    ${
      misMats.length === 0
        ? `<div class="empty-state">
            <h3>No tienes asignaturas matriculadas</h3>
            <p>Ve a la pestaña <strong>Matrícula</strong> para inscribir tus cursos del periodo.</p>
          </div>`
        : `<div class="teachers-grid">
            ${misMats
              .map(
                (m) => `
              <div class="card">
                <div class="eyebrow" style="color:${m.curso_color}">${m.curso_codigo}</div>
                <h3 style="font-size:18px;margin-bottom:6px">${m.curso_nombre}</h3>
                <div class="cell-sub" style="margin-bottom:12px">Docente: ${m.docente_nombre || "Por asignar"} · ${m.curso_horario}</div>
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="pill ${m.nota !== null && m.nota >= 3.0 ? "pill-green" : "pill-blue"}">Nota: ${m.nota !== null ? m.nota.toFixed(1) : "—"}</span>
                  <span class="pill pill-neutral">${m.estado}</span>
                </div>
              </div>
            `
              )
              .join("")}
          </div>`
    }
  `;
}

function renderEstudianteMatricula(main) {
  const estId = state.session.referencia_id;
  const misCursosIds = new Set(
    state.data.matriculas.filter((m) => m.estudiante_id === estId).map((m) => m.curso_id)
  );

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">Inscripción de asignaturas</div>
        <h1 class="page-title">Matrícula académica</h1>
        <p class="page-subtitle">Inscribe o cancela asignaturas disponibles para el periodo actual.</p>
      </div>
    </div>

    ${
      state.data.cursos.length === 0
        ? `<div class="empty-state"><h3>No hay cursos ofertados todavía</h3><p>El administrador debe crear cursos primero.</p></div>`
        : `<div class="table-card">
            <table>
              <thead>
                <tr>
                  <th>ASIGNATURA</th>
                  <th>DOCENTE</th>
                  <th>HORARIO</th>
                  <th>CRÉDITOS</th>
                  <th>CUPOS</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                ${state.data.cursos
                  .map((c) => {
                    const inscrito = misCursosIds.has(c.id);
                    const lleno = c.matriculados >= c.cupo_maximo;
                    return `
                    <tr>
                      <td>
                        <div class="cell-flex">
                          <span class="dot" style="background:${c.color}"></span>
                          <div>
                            <div class="cell-main">${c.nombre}</div>
                            <div class="cell-sub">${c.codigo}</div>
                          </div>
                        </div>
                      </td>
                      <td>${c.docente_nombre || "Sin asignar"}</td>
                      <td>${c.horario}</td>
                      <td>${c.creditos}</td>
                      <td>${c.matriculados} / ${c.cupo_maximo}</td>
                      <td>
                        ${
                          inscrito
                            ? `<button class="btn btn-outline btn-sm btn-cancelar-mat" data-cid="${c.id}">Cancelar</button>`
                            : lleno
                            ? `<span class="pill pill-red">Cupo lleno</span>`
                            : `<button class="btn btn-primary btn-sm btn-matricular" data-cid="${c.id}">Matricular</button>`
                        }
                      </td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>`
    }
  `;

  main.querySelectorAll(".btn-matricular").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const res = await fetch("/api/matriculas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estudiante_id: estId, curso_id: Number(btn.dataset.cid) }),
      });
      const out = await res.json();
      if (!out.ok) return showToast(out.error);
      showToast("Asignatura matriculada");
      fetchEstado();
    });
  });

  main.querySelectorAll(".btn-cancelar-mat").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch("/api/matriculas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estudiante_id: estId, curso_id: Number(btn.dataset.cid) }),
      });
      showToast("Matrícula cancelada");
      fetchEstado();
    });
  });
}

function calcularNotaSimuladaLocal(evaluaciones, notasObj) {
  if (!evaluaciones || !evaluaciones.length) return { nota: null, estado: "En curso" };
  const regs = [];
  for (const ev of evaluaciones) {
    const raw = notasObj[String(ev.id)];
    if (raw !== undefined && raw !== null && raw !== "") {
      regs.push({ val: parseFloat(raw), peso: parseFloat(ev.porcentaje) / 100 });
    }
  }
  if (!regs.length) return { nota: null, estado: "En curso" };
  if (regs.length === evaluaciones.length) {
    const nota = Math.round(regs.reduce((a, r) => a + r.val * r.peso, 0) * 10) / 10;
    return { nota, estado: nota >= 3.0 ? "Aprobado" : "Reprobado" };
  }
  const sumP = regs.reduce((a, r) => a + r.val * r.peso, 0);
  const wP = regs.reduce((a, r) => a + r.peso, 0);
  return { nota: Math.round((sumP / wP) * 10) / 10, estado: "En curso" };
}

function renderEstudianteNotas(main) {
  const estId = state.session.referencia_id;
  const est = state.data.estudiantes.find((e) => e.id === estId);
  if (!est) return;
  const misMats = state.data.matriculas.filter((m) => m.estudiante_id === est.id);

  const notasSimPorMat = {};
  const notasParaPromedio = [];

  misMats.forEach((m) => {
    const combinadas = { ...m.notas };
    if (state.simuladorActivo) {
      (m.evaluaciones || []).forEach((ev) => {
        const key = `${m.matricula_id}_${ev.id}`;
        if (state.notasSimuladas[key] !== undefined) {
          combinadas[String(ev.id)] = state.notasSimuladas[key];
        }
      });
    }
    const calc = state.simuladorActivo
      ? calcularNotaSimuladaLocal(m.evaluaciones, combinadas)
      : { nota: m.nota, estado: m.estado };
    notasSimPorMat[m.matricula_id] = { ...calc, combinadas };
    if (calc.nota !== null) notasParaPromedio.push(calc.nota);
  });

  const promedioMostrar = notasParaPromedio.length
    ? (notasParaPromedio.reduce((a, b) => a + b, 0) / notasParaPromedio.length).toFixed(2)
    : "0.00";

  main.innerHTML = `
    <div class="page-header">
      <div>
        <div class="eyebrow">${est.nombre} · ${est.documento}</div>
        <h1 class="page-title">Mis notas ${state.simuladorActivo ? '<span class="pill pill-amber" style="vertical-align:middle">Modo Simulador</span>' : ""}</h1>
        <p class="page-subtitle">Consulta tus calificaciones reales o activa el simulador para proyectar qué nota necesitas.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn ${state.simuladorActivo ? "btn-primary" : "btn-outline"}" id="btn-toggle-sim">
          🧮 ${state.simuladorActivo ? "Salir del simulador" : "Simular notas"}
        </button>
        ${state.simuladorActivo ? `<button class="btn btn-ghost" id="btn-reset-sim">↻ Limpiar simulación</button>` : ""}
        <button class="btn btn-outline" onclick="window.print()">🖨️ Imprimir boletín</button>
      </div>
    </div>

    <div class="student-summary-row">
      <div class="card">
        <div class="kpi-label" style="margin-bottom:8px">${state.simuladorActivo ? "Promedio simulado" : "Promedio del semestre"}</div>
        <div class="kpi-value" style="color:var(--teal);font-size:38px">${promedioMostrar}</div>
      </div>
      <div class="info-box-blue">
        <span style="font-size:22px">ℹ️</span>
        <div>
          ${state.simuladorActivo
            ? "Estás en <strong>Modo Simulador</strong>: escribe notas hipotéticas (0.0 a 5.0) en cualquier corte para calcular tu proyección. <strong>Tus notas oficiales no se alteran.</strong>"
            : "Cada curso aplica los porcentajes definidos por su docente. Apruebas con <strong>3.0 o más</strong>."}
        </div>
      </div>
    </div>

    ${misMats.length === 0 ? `<div class="empty-state"><h3>Aún no tienes cursos matriculados</h3></div>` :
      misMats.map((m) => {
        const evals = m.evaluaciones || [];
        const info = notasSimPorMat[m.matricula_id];
        return `
          <div class="card" style="margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px">
              <div class="cell-flex">
                <span class="dot" style="background:${m.curso_color}"></span>
                <div>
                  <div class="cell-main" style="font-size:16px">${m.curso_nombre}</div>
                  <div class="cell-sub">${m.curso_codigo} · ${m.docente_nombre || "Sin docente"}</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:center">
                <span class="pill ${info.nota !== null ? (info.nota >= 3.0 ? "pill-green" : "pill-red") : "pill-neutral"}">
                  ${state.simuladorActivo ? "Proyección:" : "Nota:"} ${info.nota !== null ? info.nota.toFixed(1) : "—"}
                </span>
                <span class="pill ${info.estado === "Aprobado" ? "pill-green" : info.estado === "Reprobado" ? "pill-red" : "pill-blue"}">${info.estado}</span>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px">
              ${evals.map((ev) => {
                const realVal = m.notas[String(ev.id)];
                const simVal = info.combinadas[String(ev.id)];
                return `
                  <div style="background:#FAF8F5;border:1px solid var(--border);border-radius:12px;padding:12px">
                    <div class="cell-sub" style="margin-bottom:6px"><strong>${ev.nombre}</strong> (${ev.porcentaje}%)</div>
                    ${state.simuladorActivo
                      ? `<input type="number" step="0.1" min="0" max="5" class="grade-input sim-input"
                           data-mat="${m.matricula_id}" data-ev="${ev.id}"
                           value="${simVal ?? ""}" placeholder="${realVal ?? "Simular"}" style="width:100%" />`
                      : `<div style="font-size:18px;font-weight:800">${realVal !== undefined && realVal !== null ? Number(realVal).toFixed(1) : "—"}</div>`
                    }
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }).join("")
    }
  `;

  document.getElementById("btn-toggle-sim").addEventListener("click", () => {
    state.simuladorActivo = !state.simuladorActivo;
    if (!state.simuladorActivo) state.notasSimuladas = {};
    render();
  });

  const btnResetSim = document.getElementById("btn-reset-sim");
  if (btnResetSim) {
    btnResetSim.addEventListener("click", () => {
      state.notasSimuladas = {};
      render();
    });
  }

  main.querySelectorAll(".sim-input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const key = `${e.target.dataset.mat}_${e.target.dataset.ev}`;
      const val = e.target.value;
      if (val === "") {
        delete state.notasSimuladas[key];
      } else {
        const num = Math.max(0, Math.min(5, parseFloat(val)));
        state.notasSimuladas[key] = num;
      }
      renderEstudianteNotas(main);
      const active = main.querySelector(`.sim-input[data-mat="${e.target.dataset.mat}"][data-ev="${e.target.dataset.ev}"]`);
      if (active) active.focus();
    });
  });
}

/* ================= MODALES ================= */
function openModal(html) {
  const backdrop = document.getElementById("modal-backdrop");
  const box = document.getElementById("modal-box");
  box.innerHTML = html;
  backdrop.classList.remove("hidden");
  backdrop.onclick = (e) => {
    if (e.target === backdrop) closeModal();
  };
}

function closeModal() {
  document.getElementById("modal-backdrop").classList.add("hidden");
}

function openModalDetalleEstudiante(est) {
  const mats = state.data.matriculas.filter((m) => m.estudiante_id === est.id);
  openModal(`
    <h3 class="modal-title">Ficha del estudiante</h3>
    <p class="modal-desc">Información académica, estado y cursos matriculados.</p>
    <div style="background:#FAF8F5;border:1px solid var(--border);border-radius:14px;padding:14px 16px;margin-bottom:16px;font-size:13.5px;line-height:1.7">
      <div><strong>Nombre:</strong> ${est.nombre}</div>
      <div><strong>Documento:</strong> ${est.documento}</div>
      <div><strong>Correo:</strong> ${est.correo}</div>
      <div><strong>Programa:</strong> ${est.programa} · <strong>Semestre:</strong> ${est.semestre}°</div>
      <div><strong>Estado:</strong> ${pillEstadoEstudiante(est.estado)} · <strong>Promedio:</strong> ${est.cursos_count === 0 ? "—" : est.promedio.toFixed(2)}</div>
    </div>
    <div style="font-size:13px;font-weight:700;margin-bottom:8px">Cursos matriculados (${mats.length})</div>
    ${
      mats.length
        ? mats
            .map(
              (m) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;font-size:13px">
            <div><strong>${m.curso_nombre}</strong> <span class="cell-sub">(${m.curso_codigo})</span></div>
            <span class="pill ${m.nota !== null ? (m.nota >= 3.0 ? "pill-green" : "pill-red") : "pill-neutral"}">
              ${m.nota !== null ? m.nota.toFixed(1) : "Sin nota"}
            </span>
          </div>`
            )
            .join("")
        : `<p class="cell-sub">No tiene asignaturas matriculadas.</p>`
    }
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-det-edit">✏️ Editar</button>
      <button class="btn btn-primary" id="btn-cancel-m">Cerrar</button>
    </div>
  `);
  document.getElementById("btn-cancel-m").onclick = closeModal;
  document.getElementById("btn-det-edit").onclick = () => openModalEstudiante(est);
}

function openModalEstudiante(est = null) {
  const isEdit = Boolean(est);
  const estadoActual = isEdit ? est.estado || "Activa" : "Activa";
  const matsActuales = isEdit ? state.data.matriculas.filter((m) => m.estudiante_id === est.id) : [];
  const idsMatriculados = new Set(matsActuales.map((m) => m.curso_id));
  const cursosDisponibles = isEdit ? state.data.cursos.filter((c) => !idsMatriculados.has(c.id)) : [];

  openModal(`
    <h3 class="modal-title">${isEdit ? "Editar estudiante" : "Nuevo estudiante"}</h3>
    <p class="modal-desc">${isEdit ? "Actualiza perfil, estado académico, rol y matrículas del estudiante." : "Registra un estudiante y define su contraseña de acceso."}</p>
    <div class="form-group"><label>Nombre completo</label><input id="f-est-nombre" value="${isEdit ? est.nombre : ""}" placeholder="Ej. Laura Gómez Arias" /></div>
    <div class="form-group"><label>Documento</label><input id="f-est-doc" value="${isEdit ? est.documento : ""}" placeholder="Ej. 1036 482 115" /></div>
    <div class="form-group"><label>Correo institucional</label><input id="f-est-correo" value="${isEdit ? est.correo : ""}" placeholder="laura.gomez@campus.edu.co" /></div>
    ${isEdit ? "" : `<div class="form-group"><label>Contraseña de acceso</label><input id="f-est-pwd" type="text" value="estudiante123" /></div>`}
    <div class="form-group"><label>Programa</label><input id="f-est-prog" value="${isEdit ? est.programa : ""}" placeholder="Ej. Ingeniería de Sistemas" /></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="form-group"><label>Semestre</label><input id="f-est-sem" type="number" min="1" max="14" value="${isEdit ? est.semestre : 1}" /></div>
      <div class="form-group">
        <label>Estado académico</label>
        <select id="f-est-estado">
          <option value="Activa" ${estadoActual === "Activa" ? "selected" : ""}>Activa</option>
          <option value="Inactiva" ${estadoActual === "Inactiva" ? "selected" : ""}>Inactiva</option>
          <option value="Retirada" ${estadoActual === "Retirada" ? "selected" : ""}>Retirada</option>
          <option value="Graduada" ${estadoActual === "Graduada" ? "selected" : ""}>Graduada</option>
        </select>
      </div>
    </div>
    ${
      isEdit
        ? `
        <div class="form-group">
          <label>Rol en la plataforma</label>
          <select id="f-est-rol">
            <option value="estudiante" selected>Estudiante</option>
            <option value="docente">Cambiar a Docente</option>
            <option value="administrador">Cambiar a Administrador</option>
          </select>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:10px">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px">Matrículas del estudiante (${matsActuales.length})</div>
          ${
            matsActuales.length
              ? matsActuales
                  .map(
                    (m) => `
                <div style="display:flex;justify-content:space-between;align-items:center;background:#FAF8F5;border:1px solid var(--border);border-radius:10px;padding:7px 12px;margin-bottom:6px;font-size:13px">
                  <span><strong>${m.curso_nombre}</strong> (${m.curso_codigo})</span>
                  <button type="button" class="btn btn-ghost btn-sm btn-unmat-admin" data-cid="${m.curso_id}" style="color:#B91C1C">Quitar</button>
                </div>`
                  )
                  .join("")
              : `<div class="cell-sub" style="margin-bottom:8px">Sin cursos matriculados.</div>`
          }
          ${
            cursosDisponibles.length
              ? `<div style="display:flex;gap:8px;margin-top:8px">
                  <select id="f-est-add-curso" style="flex:1;padding:8px 12px;border-radius:10px;border:1px solid var(--border);font-family:inherit;font-size:13px">
                    ${cursosDisponibles.map((c) => `<option value="${c.id}">${c.nombre} (${c.matriculados}/${c.cupo_maximo})</option>`).join("")}
                  </select>
                  <button type="button" class="btn btn-outline btn-sm" id="btn-add-mat-admin">+ Matricular</button>
                </div>`
              : ""
          }
        </div>
      `
        : ""
    }
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-cancel-m">Cancelar</button>
      <button class="btn btn-primary" id="btn-save-est">${isEdit ? "Actualizar" : "Guardar"}</button>
    </div>
  `);

  document.getElementById("btn-cancel-m").onclick = closeModal;

  if (isEdit) {
    document.querySelectorAll(".btn-unmat-admin").forEach((btn) => {
      btn.onclick = async () => {
        const res = await fetch("/api/matriculas", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estudiante_id: est.id, curso_id: Number(btn.dataset.cid) }),
        });
        const out = await res.json();
        if (!out.ok) return showToast("Error: " + out.error);
        showToast("Matrícula cancelada");
        await fetchEstado();
        const actualizado = state.data.estudiantes.find((x) => x.id === est.id);
        if (actualizado) openModalEstudiante(actualizado);
      };
    });

    const btnAddMat = document.getElementById("btn-add-mat-admin");
    if (btnAddMat) {
      btnAddMat.onclick = async () => {
        const cid = Number(document.getElementById("f-est-add-curso").value);
        const res = await fetch("/api/matriculas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estudiante_id: est.id, curso_id: cid }),
        });
        const out = await res.json();
        if (!out.ok) return showToast("Error: " + out.error);
        showToast("Curso matriculado al estudiante");
        await fetchEstado();
        const actualizado = state.data.estudiantes.find((x) => x.id === est.id);
        if (actualizado) openModalEstudiante(actualizado);
      };
    }
  }

  document.getElementById("btn-save-est").onclick = async () => {
    const payload = {
      nombre: document.getElementById("f-est-nombre").value,
      documento: document.getElementById("f-est-doc").value,
      correo: document.getElementById("f-est-correo").value,
      programa: document.getElementById("f-est-prog").value,
      semestre: document.getElementById("f-est-sem").value,
      estado: document.getElementById("f-est-estado").value,
    };
    if (!isEdit) {
      payload.password = document.getElementById("f-est-pwd").value;
    } else {
      payload.rol = document.getElementById("f-est-rol").value;
      payload.departamento = payload.programa;
    }

    const res = await fetch(isEdit ? `/api/estudiantes/${est.id}` : "/api/estudiantes", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const out = await res.json();
    if (!out.ok) return showToast("Error: " + out.error);
    closeModal();
    showToast(out.rol_cambiado ? "Rol actualizado correctamente" : isEdit ? "Estudiante actualizado" : "Estudiante registrado");
    fetchEstado();
  };
}

function openModalDetalleDocente(doc) {
  openModal(`
    <h3 class="modal-title">Ficha del docente</h3>
    <p class="modal-desc">Información institucional y carga académica asignada.</p>
    <div style="background:#FAF8F5;border:1px solid var(--border);border-radius:14px;padding:14px 16px;margin-bottom:16px;font-size:13.5px;line-height:1.7">
      <div><strong>Nombre:</strong> ${doc.nombre}</div>
      <div><strong>Documento:</strong> ${doc.documento}</div>
      <div><strong>Correo:</strong> ${doc.correo}</div>
      <div><strong>Departamento:</strong> ${doc.departamento}</div>
      <div><strong>Estado:</strong> <span class="pill ${(doc.estado || "Activo") === "Activo" ? "pill-green" : "pill-amber"}">${doc.estado || "Activo"}</span> · <strong>Estudiantes:</strong> ${doc.estudiantes_count}</div>
    </div>
    <div style="font-size:13px;font-weight:700;margin-bottom:8px">Cursos asignados (${doc.cursos.length})</div>
    ${
      doc.cursos.length
        ? doc.cursos
            .map(
              (c) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;font-size:13px">
            <div><strong>${c.nombre}</strong> <span class="cell-sub">(${c.codigo} · ${c.horario})</span></div>
            <span class="pill pill-blue">${c.matriculados}/${c.cupo_maximo}</span>
          </div>`
            )
            .join("")
        : `<p class="cell-sub">No tiene asignaturas asignadas actualmente.</p>`
    }
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-doc-det-edit">✏️ Editar</button>
      <button class="btn btn-primary" id="btn-cancel-m">Cerrar</button>
    </div>
  `);
  document.getElementById("btn-cancel-m").onclick = closeModal;
  document.getElementById("btn-doc-det-edit").onclick = () => openModalDocente(doc);
}

function openModalDocente(doc = null) {
  const isEdit = Boolean(doc);
  const estadoActual = isEdit ? doc.estado || "Activo" : "Activo";
  openModal(`
    <h3 class="modal-title">${isEdit ? "Editar docente" : "Nuevo docente"}</h3>
    <p class="modal-desc">${isEdit ? "Modifica los datos, estado y rol del docente." : "Agrega un profesor y define su contraseña de acceso."}</p>
    <div class="form-group"><label>Nombre completo</label><input id="f-doc-nombre" value="${isEdit ? doc.nombre : ""}" placeholder="Ej. Carlos Restrepo" /></div>
    <div class="form-group"><label>Documento</label><input id="f-doc-doc" value="${isEdit ? doc.documento : ""}" placeholder="Ej. 71234501" /></div>
    <div class="form-group"><label>Correo institucional</label><input id="f-doc-correo" value="${isEdit ? doc.correo : ""}" placeholder="carlos.restrepo@campus.edu.co" /></div>
    ${isEdit ? "" : `<div class="form-group"><label>Contraseña de acceso</label><input id="f-doc-pwd" type="text" value="docente123" /></div>`}
    <div class="form-group"><label>Departamento</label><input id="f-doc-dep" value="${isEdit ? doc.departamento : ""}" placeholder="Ej. Ingeniería de Software" /></div>
    <div class="form-group">
      <label>Estado docente</label>
      <select id="f-doc-estado">
        <option value="Activo" ${estadoActual === "Activo" ? "selected" : ""}>Activo</option>
        <option value="Inactivo" ${estadoActual === "Inactivo" ? "selected" : ""}>Inactivo</option>
      </select>
    </div>
    ${
      isEdit
        ? `<div class="form-group">
            <label>Rol en la plataforma</label>
            <select id="f-doc-rol">
              <option value="docente" selected>Docente</option>
              <option value="estudiante">Cambiar a Estudiante</option>
              <option value="administrador">Cambiar a Administrador</option>
            </select>
          </div>`
        : ""
    }
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-cancel-m">Cancelar</button>
      <button class="btn btn-primary" id="btn-save-doc">${isEdit ? "Actualizar" : "Guardar"}</button>
    </div>
  `);
  document.getElementById("btn-cancel-m").onclick = closeModal;
  document.getElementById("btn-save-doc").onclick = async () => {
    const payload = {
      nombre: document.getElementById("f-doc-nombre").value,
      documento: document.getElementById("f-doc-doc").value,
      correo: document.getElementById("f-doc-correo").value,
      departamento: document.getElementById("f-doc-dep").value,
      estado: document.getElementById("f-doc-estado").value,
    };
    if (!isEdit) {
      payload.password = document.getElementById("f-doc-pwd").value;
    } else {
      payload.rol = document.getElementById("f-doc-rol").value;
      payload.programa = payload.departamento;
    }

    const res = await fetch(isEdit ? `/api/docentes/${doc.id}` : "/api/docentes", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const out = await res.json();
    if (!out.ok) return showToast("Error: " + out.error);
    closeModal();
    showToast(out.rol_cambiado ? "Rol actualizado correctamente" : isEdit ? "Docente actualizado" : "Docente registrado");
    fetchEstado();
  };
}

function openModalAsignarCursosDocente(doc) {
  const cursos = state.data.cursos;
  openModal(`
    <h3 class="modal-title">Asignar cursos · ${doc.nombre}</h3>
    <p class="modal-desc">Selecciona las asignaturas que dictará este docente.</p>
    ${
      cursos.length === 0
        ? `<p class="cell-sub">Aún no hay cursos creados en el catálogo.</p>`
        : cursos
            .map(
              (c) => `
          <label style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid var(--border);border-radius:12px;margin-bottom:8px;cursor:pointer">
            <div>
              <div class="cell-main">${c.nombre} <span class="cell-sub">(${c.codigo})</span></div>
              <div class="cell-sub">${c.horario} · ${c.docente_nombre && c.docente_id !== doc.id ? "Actual: " + c.docente_nombre : c.docente_id === doc.id ? "Asignado a este docente" : "Sin asignar"}</div>
            </div>
            <input type="checkbox" class="chk-doc-course" data-cid="${c.id}" ${c.docente_id === doc.id ? "checked" : ""} style="width:18px;height:18px" />
          </label>`
            )
            .join("")
    }
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-cancel-m">Cancelar</button>
      <button class="btn btn-primary" id="btn-save-doc-courses">Guardar asignaciones</button>
    </div>
  `);
  document.getElementById("btn-cancel-m").onclick = closeModal;
  document.getElementById("btn-save-doc-courses").onclick = async () => {
    const checks = Array.from(document.querySelectorAll(".chk-doc-course"));
    for (const chk of checks) {
      const cid = Number(chk.dataset.cid);
      const curso = state.data.cursos.find((x) => x.id === cid);
      const estabaAsignado = curso && curso.docente_id === doc.id;
      if (chk.checked && !estabaAsignado) {
        await fetch(`/api/cursos/${cid}/docente`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docente_id: doc.id }),
        });
      } else if (!chk.checked && estabaAsignado) {
        await fetch(`/api/cursos/${cid}/docente`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docente_id: null }),
        });
      }
    }
    closeModal();
    showToast("Asignación de cursos actualizada");
    fetchEstado();
  };
}

function openModalCambiarRol(rolActual, persona) {
  openModal(`
    <h3 class="modal-title">Cambiar rol de usuario</h3>
    <p class="modal-desc">Convierte la cuenta de <strong>${persona.nombre}</strong> (${persona.correo}) a otro rol conservando su acceso.</p>
    <div class="form-group">
      <label>Nuevo rol</label>
      <select id="f-cr-rol">
        ${rolActual !== "estudiante" ? `<option value="estudiante">Estudiante</option>` : ""}
        ${rolActual !== "docente" ? `<option value="docente">Docente</option>` : ""}
        <option value="administrador">Administrador</option>
      </select>
    </div>
    <div id="cr-depto-box" class="form-group hidden">
      <label>Departamento académico (para Docente)</label>
      <input id="f-cr-depto" value="${persona.departamento || persona.programa || "Ingeniería de Software"}" />
    </div>
    <div id="cr-prog-box" class="form-group hidden">
      <label>Programa académico (para Estudiante)</label>
      <input id="f-cr-prog" value="${persona.programa || persona.departamento || "Ingeniería de Sistemas"}" />
    </div>
    <div id="cr-sem-box" class="form-group hidden">
      <label>Semestre</label>
      <input id="f-cr-sem" type="number" min="1" max="14" value="${persona.semestre || 1}" />
    </div>
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-cancel-m">Cancelar</button>
      <button class="btn btn-primary" id="btn-save-cr">Confirmar cambio</button>
    </div>
  `);

  const sel = document.getElementById("f-cr-rol");
  function syncCrFields() {
    document.getElementById("cr-depto-box").classList.toggle("hidden", sel.value !== "docente");
    document.getElementById("cr-prog-box").classList.toggle("hidden", sel.value !== "estudiante");
    document.getElementById("cr-sem-box").classList.toggle("hidden", sel.value !== "estudiante");
  }
  sel.addEventListener("change", syncCrFields);
  syncCrFields();

  document.getElementById("btn-cancel-m").onclick = closeModal;
  document.getElementById("btn-save-cr").onclick = async () => {
    const res = await fetch("/api/usuarios/cambiar-rol", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rol_actual: rolActual,
        referencia_id: persona.id,
        nuevo_rol: sel.value,
        departamento: document.getElementById("f-cr-depto").value,
        programa: document.getElementById("f-cr-prog").value,
        semestre: document.getElementById("f-cr-sem").value,
      }),
    });
    const out = await res.json();
    if (!out.ok) return showToast("Error: " + out.error);
    closeModal();
    showToast("Rol cambiado exitosamente");
    fetchEstado();
  };
}

function openModalCurso(cur = null) {
  const isEdit = Boolean(cur);
  const docentes = state.data.docentes;
  openModal(`
    <h3 class="modal-title">${isEdit ? "Editar curso" : "Nuevo curso"}</h3>
    <p class="modal-desc">${isEdit ? "Actualiza la información de la asignatura." : "Crea una asignatura y define su horario y cupos."}</p>
    <div class="form-group"><label>Código</label><input id="f-cur-cod" value="${isEdit ? cur.codigo : ""}" placeholder="Ej. IS402" /></div>
    <div class="form-group"><label>Nombre de asignatura</label><input id="f-cur-nom" value="${isEdit ? cur.nombre : ""}" placeholder="Ej. Bases de Datos" /></div>
    <div class="form-group">
      <label>Docente asignado</label>
      <select id="f-cur-doc">
        <option value="">Sin asignar</option>
        ${docentes.map((d) => `<option value="${d.id}" ${isEdit && cur.docente_id === d.id ? "selected" : ""}>${d.nombre}</option>`).join("")}
      </select>
    </div>
    <div class="form-group"><label>Horario</label><input id="f-cur-hor" value="${isEdit ? cur.horario : ""}" placeholder="Ej. Mar y Jue · 9:00 – 11:00" /></div>
    <div class="form-group"><label>Créditos</label><input id="f-cur-cred" type="number" min="1" max="10" value="${isEdit ? cur.creditos : 3}" /></div>
    <div class="form-group"><label>Cupo máximo</label><input id="f-cur-cupo" type="number" min="1" max="100" value="${isEdit ? cur.cupo_maximo : 30}" /></div>
    <div class="form-group">
      <label>Color identificador</label>
      <select id="f-cur-color">
        <option value="#0891B2" ${isEdit && cur.color === "#0891B2" ? "selected" : ""}>Azul Turquesa</option>
        <option value="#E07A5F" ${isEdit && cur.color === "#E07A5F" ? "selected" : ""}>Coral</option>
        <option value="#2A9D8F" ${isEdit && cur.color === "#2A9D8F" ? "selected" : ""}>Verde Esmeralda</option>
        <option value="#E9A825" ${isEdit && cur.color === "#E9A825" ? "selected" : ""}>Ámbar</option>
        <option value="#D96B8A" ${isEdit && cur.color === "#D96B8A" ? "selected" : ""}>Rosa</option>
      </select>
    </div>
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-cancel-m">Cancelar</button>
      <button class="btn btn-primary" id="btn-save-cur">${isEdit ? "Actualizar" : "Crear curso"}</button>
    </div>
  `);
  document.getElementById("btn-cancel-m").onclick = closeModal;
  document.getElementById("btn-save-cur").onclick = async () => {
    const res = await fetch(isEdit ? `/api/cursos/${cur.id}` : "/api/cursos", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        codigo: document.getElementById("f-cur-cod").value,
        nombre: document.getElementById("f-cur-nom").value,
        docente_id: document.getElementById("f-cur-doc").value,
        horario: document.getElementById("f-cur-hor").value,
        creditos: document.getElementById("f-cur-cred").value,
        cupo_maximo: document.getElementById("f-cur-cupo").value,
        color: document.getElementById("f-cur-color").value,
      }),
    });
    const out = await res.json();
    if (!out.ok) return showToast("Error: " + out.error);
    closeModal();
    showToast(isEdit ? "Curso actualizado" : "Curso creado");
    fetchEstado();
  };
}

function render() {
  if (!state.data || !state.session) return;
  renderSidebar();
  const main = document.getElementById("main-content");
  const { rol } = state.session;

  if (rol === "administrador") {
    if (state.activeTab === "resumen") renderAdminResumen(main);
    else if (state.activeTab === "estudiantes") renderAdminEstudiantes(main);
    else if (state.activeTab === "docentes") renderAdminDocentes(main);
    else if (state.activeTab === "cursos") renderAdminCursos(main);
    else if (state.activeTab === "reportes") renderAdminReportes(main);
  } else if (rol === "docente") {
    if (state.activeTab === "mis-cursos") renderDocenteMisCursos(main);
    else if (state.activeTab === "calificaciones") renderDocenteCalificaciones(main);
  } else if (rol === "estudiante") {
    if (state.activeTab === "inicio") renderEstudianteInicio(main);
    else if (state.activeTab === "matricula") renderEstudianteMatricula(main);
    else if (state.activeTab === "mis-notas") renderEstudianteNotas(main);
  }
}

/* ================= EVENTOS INICIALES ================= */
document.querySelectorAll("[data-select-role]").forEach((btn) => {
  btn.addEventListener("click", () => {
    seleccionarPerfilLogin(btn.dataset.selectRole);
  });
});

document.getElementById("btn-volver-roles").addEventListener("click", () => {
  document.getElementById("login-form").reset();
  mostrarPanelBienvenida();
});

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errBox = document.getElementById("login-error");
  errBox.classList.add("hidden");

  const correo = document.getElementById("login-correo").value;
  const password = document.getElementById("login-password").value;

  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ correo, password, rol: state.selectedLoginRole }),
  });
  const out = await res.json();

  if (!out.ok) {
    errBox.textContent = out.error || "No se pudo iniciar sesión.";
    errBox.classList.remove("hidden");
    return;
  }

  state.session = out.usuario;
  state.activeTab = MENUS[out.usuario.rol][0].id;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(out.usuario));
  showToast(`Bienvenido/a, ${out.usuario.nombre}`);
  fetchEstado();
});

const btnShowAdminSetup = document.getElementById("btn-show-admin-setup");
const btnBackLogin = document.getElementById("btn-back-login");
const setupAdminForm = document.getElementById("setup-admin-form");

if (btnShowAdminSetup) {
  btnShowAdminSetup.addEventListener("click", () => {
    document.getElementById("welcome-role-step").classList.add("hidden");
    document.getElementById("login-form").classList.add("hidden");
    setupAdminForm.classList.remove("hidden");
    document.getElementById("welcome-subtitle").textContent =
      "Configura la cuenta principal de Secretaría Académica";
  });
}

if (btnBackLogin) {
  btnBackLogin.addEventListener("click", () => {
    mostrarPanelBienvenida();
  });
}

if (setupAdminForm) {
  setupAdminForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = document.getElementById("setup-error");
    errBox.classList.add("hidden");

    const res = await fetch("/api/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: document.getElementById("setup-nombre").value,
        correo: document.getElementById("setup-correo").value,
        password: document.getElementById("setup-password").value,
      }),
    });
    const out = await res.json();
    if (!out.ok) {
      errBox.textContent = out.error || "No se pudo crear el administrador.";
      errBox.classList.remove("hidden");
      return;
    }

    state.session = out.usuario;
    state.activeTab = MENUS[out.usuario.rol][0].id;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(out.usuario));
    setupAdminForm.reset();
    showToast(`Administrador configurado. ¡Bienvenido/a, ${out.usuario.nombre}!`);
    fetchEstado();
  });
}

document.getElementById("btn-cerrar-sesion").addEventListener("click", cerrarSesion);

document.querySelectorAll(".btn-toggle-pwd").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    btn.title = isHidden ? "Ocultar contraseña" : "Mostrar contraseña";
    btn.querySelector(".icon-eye").classList.toggle("hidden", isHidden);
    btn.querySelector(".icon-eye-off").classList.toggle("hidden", !isHidden);
  });
});

cargarSesionGuardada();
fetchEstado();
