from src.datos.database import init_db
from src.datos.repositorios import RepositorioAcademico
from src.negocio.autenticacion_service import AutenticacionService
from src.negocio.estudiantes_service import EstudiantesService
from src.negocio.docentes_service import DocentesService
from src.negocio.cursos_service import CursosService
from src.negocio.matriculas_service import MatriculasService
from src.negocio.calificaciones_service import CalificacionesService
from src.negocio.reportes_service import ReportesService


class ControladorAcademico:
    """Capa de Presentación (Controlador HTTP/JSON) que coordina los servicios de negocio."""

    def __init__(self, db_path=None):
        self.db_path = db_path

    def _servicios(self):
        repo = RepositorioAcademico(db_path=self.db_path)
        return {
            "repo": repo,
            "auth": AutenticacionService(repo),
            "estudiantes": EstudiantesService(repo),
            "docentes": DocentesService(repo),
            "cursos": CursosService(repo),
            "matriculas": MatriculasService(repo),
            "calificaciones": CalificacionesService(repo),
            "reportes": ReportesService(repo),
        }

    def estado_setup(self):
        srv = self._servicios()
        return 200, {"tiene_admin": srv["auth"].tiene_administrador()}

    def obtener_estado(self):
        srv = self._servicios()
        reporte = srv["reportes"].obtener_estado_completo()
        return 200, {
            "tiene_admin": srv["auth"].tiene_administrador(),
            "kpis": reporte["kpis"],
            "cursos_sin_docente": reporte["cursos_sin_docente"],
            "cursos_demanda": reporte["cursos_demanda"],
            "estudiantes": srv["estudiantes"].listar_con_metricas(),
            "docentes": srv["docentes"].listar_con_carga(),
            "cursos": srv["cursos"].listar_cursos(),
            "matriculas": reporte["matriculas"],
            "usuarios": srv["auth"].obtener_perfiles_disponibles(),
        }

    def login(self, data):
        srv = self._servicios()
        try:
            usuario = srv["auth"].login(data.get("correo", ""), data.get("password", ""), rol_esperado=data.get("rol"))
            return 200, {"ok": True, "usuario": usuario}
        except ValueError as e:
            return 401, {"ok": False, "error": str(e)}

    def registrar_usuario(self, data):
        srv = self._servicios()
        try:
            usuario = srv["auth"].registrar_administrador_inicial(data)
            return 201, {"ok": True, "usuario": usuario}
        except PermissionError as e:
            return 403, {"ok": False, "error": str(e)}
        except ValueError as e:
            return 400, {"ok": False, "error": str(e)}
        except Exception:
            return 400, {"ok": False, "error": "Ya existe un usuario con ese correo."}

    def cambiar_rol(self, data):
        srv = self._servicios()
        try:
            usuario = srv["auth"].cambiar_rol(data)
            return 200, {"ok": True, "usuario": usuario}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def crear_estudiante(self, data):
        srv = self._servicios()
        try:
            est = srv["estudiantes"].registrar_estudiante(
                data.get("nombre"),
                data.get("documento"),
                data.get("correo"),
                data.get("programa"),
                data.get("semestre", 1),
                password=data.get("password"),
                estado=data.get("estado", "Activa"),
            )
            return 201, {"ok": True, "estudiante": est}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def editar_estudiante(self, estudiante_id, data):
        srv = self._servicios()
        try:
            est = srv["estudiantes"].editar_estudiante(
                int(estudiante_id),
                data.get("nombre"),
                data.get("documento"),
                data.get("correo"),
                data.get("programa"),
                data.get("semestre", 1),
                estado=data.get("estado", "Activa"),
            )
            nuevo_rol = (data.get("rol") or "estudiante").strip().lower()
            if nuevo_rol != "estudiante":
                srv["auth"].cambiar_rol({
                    "rol_actual": "estudiante",
                    "referencia_id": int(estudiante_id),
                    "nuevo_rol": nuevo_rol,
                    "nombre": data.get("nombre"),
                    "documento": data.get("documento"),
                    "correo": data.get("correo"),
                    "departamento": data.get("departamento") or "Ingeniería de Software",
                })
                return 200, {"ok": True, "rol_cambiado": True}
            return 200, {"ok": True, "estudiante": est}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def eliminar_estudiante(self, estudiante_id):
        srv = self._servicios()
        try:
            srv["estudiantes"].eliminar_estudiante(int(estudiante_id))
            return 200, {"ok": True}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def crear_docente(self, data):
        srv = self._servicios()
        try:
            doc = srv["docentes"].registrar_docente(
                data.get("nombre"),
                data.get("documento"),
                data.get("correo"),
                data.get("departamento"),
                password=data.get("password"),
                estado=data.get("estado", "Activo"),
            )
            return 201, {"ok": True, "docente": doc}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def editar_docente(self, docente_id, data):
        srv = self._servicios()
        try:
            doc = srv["docentes"].editar_docente(
                int(docente_id),
                data.get("nombre"),
                data.get("documento"),
                data.get("correo"),
                data.get("departamento"),
                estado=data.get("estado", "Activo"),
            )
            nuevo_rol = (data.get("rol") or "docente").strip().lower()
            if nuevo_rol != "docente":
                srv["auth"].cambiar_rol({
                    "rol_actual": "docente",
                    "referencia_id": int(docente_id),
                    "nuevo_rol": nuevo_rol,
                    "nombre": data.get("nombre"),
                    "documento": data.get("documento"),
                    "correo": data.get("correo"),
                    "programa": data.get("programa") or "Ingeniería de Sistemas",
                    "semestre": data.get("semestre") or 1,
                })
                return 200, {"ok": True, "rol_cambiado": True}
            return 200, {"ok": True, "docente": doc}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def eliminar_docente(self, docente_id):
        srv = self._servicios()
        try:
            srv["docentes"].eliminar_docente(int(docente_id))
            return 200, {"ok": True}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def crear_curso(self, data):
        srv = self._servicios()
        try:
            curso = srv["cursos"].crear_curso(
                data.get("codigo"),
                data.get("nombre"),
                data.get("docente_id"),
                data.get("horario"),
                data.get("creditos", 3),
                data.get("cupo_maximo", 30),
                data.get("color", "#0891B2"),
            )
            return 201, {"ok": True, "curso": curso}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def editar_curso(self, curso_id, data):
        srv = self._servicios()
        try:
            curso = srv["cursos"].editar_curso(
                int(curso_id),
                data.get("codigo"),
                data.get("nombre"),
                data.get("docente_id"),
                data.get("horario"),
                data.get("creditos", 3),
                data.get("cupo_maximo", 30),
                data.get("color", "#0891B2"),
            )
            return 200, {"ok": True, "curso": curso}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def eliminar_curso(self, curso_id):
        srv = self._servicios()
        try:
            srv["cursos"].eliminar_curso(int(curso_id))
            return 200, {"ok": True}
        except Exception as e:
            return 400, {"ok": False, "error": str(e)}

    def asignar_docente(self, curso_id, data):
        srv = self._servicios()
        try:
            docente_id = data.get("docente_id")
            docente_id = int(docente_id) if docente_id not in (None, "", 0, "0") else None
            curso = srv["cursos"].asignar_docente(int(curso_id), docente_id)
            return 200, {"ok": True, "curso": curso}
        except ValueError as e:
            return 400, {"ok": False, "error": str(e)}

    def configurar_evaluaciones(self, curso_id, data):
        srv = self._servicios()
        try:
            evals = srv["calificaciones"].configurar_evaluaciones(
                int(curso_id),
                data.get("evaluaciones", []),
            )
            return 200, {"ok": True, "evaluaciones": evals}
        except ValueError as e:
            return 400, {"ok": False, "error": str(e)}

    def matricular(self, data):
        srv = self._servicios()
        try:
            mat_id = srv["matriculas"].matricular_estudiante(
                int(data["estudiante_id"]),
                int(data["curso_id"]),
            )
            return 201, {"ok": True, "matricula_id": mat_id}
        except (ValueError, KeyError) as e:
            return 400, {"ok": False, "error": str(e)}

    def cancelar_matricula(self, data):
        srv = self._servicios()
        try:
            srv["matriculas"].cancelar_matricula(
                int(data["estudiante_id"]),
                int(data["curso_id"]),
            )
            return 200, {"ok": True}
        except (ValueError, KeyError) as e:
            return 400, {"ok": False, "error": str(e)}

    def guardar_calificaciones(self, data):
        srv = self._servicios()
        try:
            srv["calificaciones"].guardar_notas_curso(data.get("registros", []))
            return 200, {"ok": True}
        except ValueError as e:
            return 400, {"ok": False, "error": str(e)}

    def limpiar_todo(self):
        init_db(db_path=self.db_path, clear_all=True)
        return 200, {"ok": True}
