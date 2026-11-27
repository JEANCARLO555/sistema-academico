ESTADOS_DOCENTE_VALIDOS = ("Activo", "Inactivo")


class DocentesService:
    """Módulo de docentes: gestión docente (crear, editar, estado, eliminar) y carga académica."""

    def __init__(self, repo):
        self.repo = repo

    def listar_con_carga(self):
        docentes = self.repo.listar_docentes()
        cursos = self.repo.listar_cursos()
        matriculas = self.repo.listar_matriculas_detalladas()

        resultado = []
        for doc in docentes:
            cursos_doc = [c for c in cursos if c["docente_id"] == doc["id"]]
            curso_ids = {c["id"] for c in cursos_doc}
            estudiantes_count = sum(1 for m in matriculas if m["curso_id"] in curso_ids)
            doc_info = dict(doc)
            doc_info["estado"] = doc_info.get("estado") or "Activo"
            doc_info["cursos"] = cursos_doc
            doc_info["cursos_count"] = len(cursos_doc)
            doc_info["estudiantes_count"] = estudiantes_count
            resultado.append(doc_info)
        return resultado

    def registrar_docente(self, nombre, documento, correo, departamento, password=None, estado="Activo"):
        if not nombre or not documento or not correo or not departamento:
            raise ValueError("Todos los campos del docente son obligatorios.")
        estado_limpio = estado if estado in ESTADOS_DOCENTE_VALIDOS else "Activo"
        pwd = (password or "").strip() or "1234"
        return self.repo.crear_docente(nombre, documento, correo, departamento, pwd, estado=estado_limpio)

    def editar_docente(self, docente_id, nombre, documento, correo, departamento, estado="Activo"):
        if not self.repo.obtener_docente(docente_id):
            raise ValueError("El docente no existe.")
        if not nombre or not documento or not correo or not departamento:
            raise ValueError("Todos los campos del docente son obligatorios.")
        estado_limpio = estado if estado in ESTADOS_DOCENTE_VALIDOS else "Activo"
        return self.repo.actualizar_docente(docente_id, nombre, documento, correo, departamento, estado=estado_limpio)

    def eliminar_docente(self, docente_id):
        if not self.repo.obtener_docente(docente_id):
            raise ValueError("El docente no existe.")
        self.repo.eliminar_docente(docente_id)
