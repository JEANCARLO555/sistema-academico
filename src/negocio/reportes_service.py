from src.negocio.calificaciones_service import CalificacionesService


class ReportesService:
    """Módulo de reportes: boletines, listados por curso, demanda e indicadores."""

    def __init__(self, repo):
        self.repo = repo

    def obtener_estado_completo(self):
        estudiantes = self.repo.listar_estudiantes()
        docentes = self.repo.listar_docentes()
        cursos = self.repo.listar_cursos()
        matriculas = self.repo.listar_matriculas_detalladas()
        todas_evals = self.repo.listar_evaluaciones_curso()

        evals_por_curso = {}
        for ev in todas_evals:
            evals_por_curso.setdefault(ev["curso_id"], []).append(ev)

        for c in cursos:
            c["evaluaciones"] = evals_por_curso.get(c["id"], [])

        matriculas_enriquecidas = []
        for m in matriculas:
            evals = evals_por_curso.get(m["curso_id"], [])
            nota, estado = CalificacionesService.calcular_nota_y_estado(evals, m["notas"])
            item = dict(m)
            item["notas"] = {str(k): v for k, v in m["notas"].items()}
            item["evaluaciones"] = evals
            item["nota"] = nota
            item["estado"] = estado
            matriculas_enriquecidas.append(item)

        cursos_demanda = sorted(
            cursos,
            key=lambda c: (c["matriculados"] / c["cupo_maximo"]) if c["cupo_maximo"] else 0,
            reverse=True,
        )
        cursos_sin_docente = [c for c in cursos if not c["docente_id"]]

        return {
            "kpis": {
                "estudiantes": len(estudiantes),
                "docentes": len(docentes),
                "cursos": len(cursos),
                "matriculas": len(matriculas),
            },
            "cursos_sin_docente": cursos_sin_docente,
            "cursos_demanda": cursos_demanda,
            "matriculas": matriculas_enriquecidas,
        }
