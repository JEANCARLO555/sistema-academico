class MatriculasService:
    """Módulo de matrículas: inscripción y cancelación de cursos con validación de estado y cupos."""

    def __init__(self, repo):
        self.repo = repo

    def matricular_estudiante(self, estudiante_id, curso_id):
        est = self.repo.obtener_estudiante(estudiante_id)
        if not est:
            raise ValueError("El estudiante no existe.")
        estado_est = est.get("estado") or "Activa"
        if estado_est != "Activa":
            raise ValueError(f"No se puede matricular: el estudiante tiene estado '{estado_est}'.")

        curso = self.repo.obtener_curso(curso_id)
        if not curso:
            raise ValueError("El curso no existe.")
        if curso["matriculados"] >= curso["cupo_maximo"]:
            raise ValueError(f"El curso {curso['nombre']} no tiene cupos disponibles.")

        matriculas = self.repo.listar_matriculas_detalladas()
        if any(m["estudiante_id"] == estudiante_id and m["curso_id"] == curso_id for m in matriculas):
            raise ValueError("El estudiante ya se encuentra matriculado en este curso.")

        return self.repo.crear_matricula(estudiante_id, curso_id)

    def cancelar_matricula(self, estudiante_id, curso_id):
        self.repo.eliminar_matricula(estudiante_id, curso_id)
