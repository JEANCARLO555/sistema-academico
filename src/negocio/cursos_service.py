class CursosService:
    """Módulo de cursos: crear, editar, eliminar asignaturas, cupos y asignación de docentes."""

    def __init__(self, repo):
        self.repo = repo

    def listar_cursos(self):
        cursos = self.repo.listar_cursos()
        evaluaciones = self.repo.listar_evaluaciones_curso()
        evals_por_curso = {}
        for ev in evaluaciones:
            evals_por_curso.setdefault(ev["curso_id"], []).append({
                "id": ev["id"],
                "curso_id": ev["curso_id"],
                "nombre": ev["nombre"],
                "porcentaje": float(ev["porcentaje"]),
                "orden": ev["orden"],
            })
        for c in cursos:
            c["evaluaciones"] = evals_por_curso.get(c["id"], [])
        return cursos

    def crear_curso(self, codigo, nombre, docente_id, horario, creditos, cupo_maximo, color="#0891B2"):
        if not codigo or not nombre or not horario:
            raise ValueError("Código, nombre y horario son obligatorios.")
        if int(cupo_maximo) <= 0:
            raise ValueError("El cupo máximo debe ser mayor a 0.")
        doc_id = int(docente_id) if docente_id not in (None, "", 0, "0") else None
        return self.repo.crear_curso(codigo, nombre, doc_id, horario, creditos, cupo_maximo, color)

    def editar_curso(self, curso_id, codigo, nombre, docente_id, horario, creditos, cupo_maximo, color="#0891B2"):
        curso = self.repo.obtener_curso(curso_id)
        if not curso:
            raise ValueError("El curso seleccionado no existe.")
        if not codigo or not nombre or not horario:
            raise ValueError("Código, nombre y horario son obligatorios.")
        if int(cupo_maximo) < curso["matriculados"]:
            raise ValueError(f"El cupo máximo no puede ser menor a los {curso['matriculados']} matriculados actuales.")
        doc_id = int(docente_id) if docente_id not in (None, "", 0, "0") else None
        return self.repo.actualizar_curso(curso_id, codigo, nombre, doc_id, horario, creditos, cupo_maximo, color)

    def eliminar_curso(self, curso_id):
        if not self.repo.obtener_curso(curso_id):
            raise ValueError("El curso seleccionado no existe.")
        self.repo.eliminar_curso(curso_id)

    def asignar_docente(self, curso_id, docente_id):
        curso = self.repo.obtener_curso(curso_id)
        if not curso:
            raise ValueError("El curso seleccionado no existe.")
        return self.repo.asignar_docente_curso(curso_id, docente_id)