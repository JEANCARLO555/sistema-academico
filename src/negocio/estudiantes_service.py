from src.negocio.calificaciones_service import CalificacionesService

ESTADOS_ESTUDIANTE_VALIDOS = ("Activa", "Inactiva", "Retirada", "Graduada")


class EstudiantesService:
    """Módulo de estudiantes: registro, actualización, estado académico y cálculo de promedio."""

    def __init__(self, repo):
        self.repo = repo

    def listar_con_metricas(self):
        estudiantes = self.repo.listar_estudiantes()
        matriculas = self.repo.listar_matriculas_detalladas()
        todas_evals = self.repo.listar_evaluaciones_curso()

        evals_por_curso = {}
        for ev in todas_evals:
            evals_por_curso.setdefault(ev["curso_id"], []).append(ev)

        resultado = []
        for est in estudiantes:
            mats_est = [m for m in matriculas if m["estudiante_id"] == est["id"]]
            notas = []
            for m in mats_est:
                evals = evals_por_curso.get(m["curso_id"], [])
                nota, _ = CalificacionesService.calcular_nota_y_estado(evals, m["notas"])
                if nota is not None:
                    notas.append(nota)
            promedio = round(sum(notas) / len(notas), 2) if notas else 0.0
            est_info = dict(est)
            est_info["estado"] = est_info.get("estado") or "Activa"
            est_info["cursos_count"] = len(mats_est)
            est_info["promedio"] = promedio
            resultado.append(est_info)
        return resultado

    def registrar_estudiante(self, nombre, documento, correo, programa, semestre, password=None, estado="Activa"):
        if not nombre or not documento or not correo or not programa:
            raise ValueError("Todos los campos del estudiante son obligatorios.")
        estado_limpio = estado if estado in ESTADOS_ESTUDIANTE_VALIDOS else "Activa"
        pwd = (password or "").strip() or "1234"
        return self.repo.crear_estudiante(nombre, documento, correo, programa, semestre or 1, pwd, estado=estado_limpio)

    def editar_estudiante(self, estudiante_id, nombre, documento, correo, programa, semestre, estado="Activa"):
        if not self.repo.obtener_estudiante(estudiante_id):
            raise ValueError("El estudiante no existe.")
        if not nombre or not documento or not correo or not programa:
            raise ValueError("Todos los campos del estudiante son obligatorios.")
        estado_limpio = estado if estado in ESTADOS_ESTUDIANTE_VALIDOS else "Activa"
        return self.repo.actualizar_estudiante(estudiante_id, nombre, documento, correo, programa, semestre or 1, estado=estado_limpio)

    def eliminar_estudiante(self, estudiante_id):
        if not self.repo.obtener_estudiante(estudiante_id):
            raise ValueError("El estudiante no existe.")
        self.repo.eliminar_estudiante(estudiante_id)
