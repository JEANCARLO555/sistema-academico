from src.datos.database import get_connection


class RepositorioAcademico:
    def __init__(self, db_path=None):
        self.db_path = db_path

    def _conn(self):
        return get_connection(self.db_path)

    # --- Usuarios / Autenticación ---
    def listar_usuarios(self):
        with self._conn() as conn:
            return conn.execute("SELECT id, nombre, correo, rol, referencia_id FROM Usuario ORDER BY id").fetchall()

    def contar_administradores(self):
        with self._conn() as conn:
            row = conn.execute("SELECT COUNT(*) AS total FROM Usuario WHERE rol = 'administrador'").fetchone()
            return int(row["total"]) if row else 0

    def crear_usuario_admin(self, nombre, correo, password):
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO Usuario (nombre, correo, password, rol, referencia_id) VALUES (?, ?, ?, 'administrador', NULL)",
                (nombre.strip(), correo.strip().lower(), password),
            )
            conn.commit()
            return self.autenticar_usuario(correo, password)

    def autenticar_usuario(self, correo, password):
        with self._conn() as conn:
            user = conn.execute(
                "SELECT id, nombre, correo, rol, referencia_id FROM Usuario WHERE correo = ? AND password = ?",
                (correo.strip().lower(), password),
            ).fetchone()
            if not user:
                return None
            if user["rol"] == "administrador":
                user["subtitulo"] = "Secretaría académica"
            elif user["rol"] == "docente" and user["referencia_id"]:
                doc = conn.execute(
                    "SELECT departamento, estado FROM Docente WHERE id = ?",
                    (user["referencia_id"],),
                ).fetchone()
                if doc and doc.get("estado") == "Inactivo":
                    raise ValueError("Tu cuenta docente se encuentra Inactiva. Contacta al administrador.")
                user["subtitulo"] = doc["departamento"] if doc else "Docente"
            elif user["rol"] == "estudiante" and user["referencia_id"]:
                est = conn.execute(
                    "SELECT programa, semestre, estado FROM Estudiante WHERE id = ?",
                    (user["referencia_id"],),
                ).fetchone()
                if est and est.get("estado") in ("Inactiva", "Retirada"):
                    raise ValueError(f"Tu cuenta estudiantil está en estado {est['estado']}. Contacta al administrador.")
                user["subtitulo"] = f"Semestre {est['semestre']}" if est else "Estudiante"
            return user

    def cambiar_rol_usuario(self, rol_actual, referencia_id, nuevo_rol, extra=None):
        extra = extra or {}
        with self._conn() as conn:
            user = conn.execute(
                "SELECT * FROM Usuario WHERE rol = ? AND referencia_id = ?",
                (rol_actual, int(referencia_id)),
            ).fetchone()
            if not user:
                raise ValueError("No se encontró la cuenta de usuario asociada.")

            if nuevo_rol == rol_actual:
                return user

            if rol_actual == "estudiante":
                perfil = conn.execute("SELECT * FROM Estudiante WHERE id = ?", (int(referencia_id),)).fetchone()
                if not perfil:
                    raise ValueError("El perfil del estudiante no existe.")
                nombre = (extra.get("nombre") or perfil["nombre"]).strip()
                documento = (extra.get("documento") or perfil["documento"]).strip()
                correo = (extra.get("correo") or perfil["correo"]).strip().lower()

                if nuevo_rol == "docente":
                    departamento = (extra.get("departamento") or "General").strip()
                    cur = conn.execute(
                        "INSERT INTO Docente (nombre, documento, correo, departamento, estado) VALUES (?, ?, ?, ?, 'Activo')",
                        (nombre, documento, correo, departamento),
                    )
                    nuevo_id = cur.lastrowid
                    conn.execute(
                        "UPDATE Usuario SET nombre = ?, correo = ?, rol = 'docente', referencia_id = ? WHERE id = ?",
                        (nombre, correo, nuevo_id, user["id"]),
                    )
                elif nuevo_rol == "administrador":
                    conn.execute(
                        "UPDATE Usuario SET nombre = ?, correo = ?, rol = 'administrador', referencia_id = NULL WHERE id = ?",
                        (nombre, correo, user["id"]),
                    )
                else:
                    raise ValueError("Rol destino inválido.")

                conn.execute("DELETE FROM Estudiante WHERE id = ?", (int(referencia_id),))

            elif rol_actual == "docente":
                perfil = conn.execute("SELECT * FROM Docente WHERE id = ?", (int(referencia_id),)).fetchone()
                if not perfil:
                    raise ValueError("El perfil del docente no existe.")
                nombre = (extra.get("nombre") or perfil["nombre"]).strip()
                documento = (extra.get("documento") or perfil["documento"]).strip()
                correo = (extra.get("correo") or perfil["correo"]).strip().lower()

                if nuevo_rol == "estudiante":
                    programa = (extra.get("programa") or "Ingeniería de Sistemas").strip()
                    semestre = int(extra.get("semestre") or 1)
                    cur = conn.execute(
                        "INSERT INTO Estudiante (nombre, documento, correo, programa, semestre, estado) VALUES (?, ?, ?, ?, ?, 'Activa')",
                        (nombre, documento, correo, programa, semestre),
                    )
                    nuevo_id = cur.lastrowid
                    conn.execute(
                        "UPDATE Usuario SET nombre = ?, correo = ?, rol = 'estudiante', referencia_id = ? WHERE id = ?",
                        (nombre, correo, nuevo_id, user["id"]),
                    )
                elif nuevo_rol == "administrador":
                    conn.execute(
                        "UPDATE Usuario SET nombre = ?, correo = ?, rol = 'administrador', referencia_id = NULL WHERE id = ?",
                        (nombre, correo, user["id"]),
                    )
                else:
                    raise ValueError("Rol destino inválido.")

                conn.execute("UPDATE Curso SET docente_id = NULL WHERE docente_id = ?", (int(referencia_id),))
                conn.execute("DELETE FROM Docente WHERE id = ?", (int(referencia_id),))
            else:
                raise ValueError("Cambio de rol no soportado.")

            conn.commit()
            return conn.execute(
                "SELECT id, nombre, correo, rol, referencia_id FROM Usuario WHERE id = ?",
                (user["id"],),
            ).fetchone()

    # --- Estudiantes (CRUD completo) ---
    def listar_estudiantes(self):
        with self._conn() as conn:
            return conn.execute("SELECT * FROM Estudiante ORDER BY id").fetchall()

    def obtener_estudiante(self, estudiante_id):
        with self._conn() as conn:
            return conn.execute("SELECT * FROM Estudiante WHERE id = ?", (estudiante_id,)).fetchone()

    def crear_estudiante(self, nombre, documento, correo, programa, semestre, password, estado="Activa"):
        with self._conn() as conn:
            cur = conn.execute(
                "INSERT INTO Estudiante (nombre, documento, correo, programa, semestre, estado) VALUES (?, ?, ?, ?, ?, ?)",
                (nombre.strip(), documento.strip(), correo.strip().lower(), programa.strip(), int(semestre), estado),
            )
            est_id = cur.lastrowid
            conn.execute(
                "INSERT INTO Usuario (nombre, correo, password, rol, referencia_id) VALUES (?, ?, ?, 'estudiante', ?)",
                (nombre.strip(), correo.strip().lower(), password, est_id),
            )
            conn.commit()
            return self.obtener_estudiante(est_id)

    def actualizar_estudiante(self, estudiante_id, nombre, documento, correo, programa, semestre, estado="Activa"):
        with self._conn() as conn:
            conn.execute(
                """UPDATE Estudiante
                   SET nombre = ?, documento = ?, correo = ?, programa = ?, semestre = ?, estado = ?
                   WHERE id = ?""",
                (nombre.strip(), documento.strip(), correo.strip().lower(), programa.strip(), int(semestre), estado, estudiante_id),
            )
            conn.execute(
                "UPDATE Usuario SET nombre = ?, correo = ? WHERE rol = 'estudiante' AND referencia_id = ?",
                (nombre.strip(), correo.strip().lower(), estudiante_id),
            )
            conn.commit()
            return self.obtener_estudiante(estudiante_id)

    def eliminar_estudiante(self, estudiante_id):
        with self._conn() as conn:
            conn.execute("DELETE FROM Usuario WHERE rol = 'estudiante' AND referencia_id = ?", (estudiante_id,))
            conn.execute("DELETE FROM Estudiante WHERE id = ?", (estudiante_id,))
            conn.commit()

    # --- Docentes (CRUD completo) ---
    def listar_docentes(self):
        with self._conn() as conn:
            return conn.execute("SELECT * FROM Docente ORDER BY id").fetchall()

    def obtener_docente(self, docente_id):
        with self._conn() as conn:
            return conn.execute("SELECT * FROM Docente WHERE id = ?", (docente_id,)).fetchone()

    def crear_docente(self, nombre, documento, correo, departamento, password, estado="Activo"):
        with self._conn() as conn:
            cur = conn.execute(
                "INSERT INTO Docente (nombre, documento, correo, departamento, estado) VALUES (?, ?, ?, ?, ?)",
                (nombre.strip(), documento.strip(), correo.strip().lower(), departamento.strip(), estado),
            )
            doc_id = cur.lastrowid
            conn.execute(
                "INSERT INTO Usuario (nombre, correo, password, rol, referencia_id) VALUES (?, ?, ?, 'docente', ?)",
                (nombre.strip(), correo.strip().lower(), password, doc_id),
            )
            conn.commit()
            return self.obtener_docente(doc_id)

    def actualizar_docente(self, docente_id, nombre, documento, correo, departamento, estado="Activo"):
        with self._conn() as conn:
            conn.execute(
                """UPDATE Docente
                   SET nombre = ?, documento = ?, correo = ?, departamento = ?, estado = ?
                   WHERE id = ?""",
                (nombre.strip(), documento.strip(), correo.strip().lower(), departamento.strip(), estado, docente_id),
            )
            conn.execute(
                "UPDATE Usuario SET nombre = ?, correo = ? WHERE rol = 'docente' AND referencia_id = ?",
                (nombre.strip(), correo.strip().lower(), docente_id),
            )
            conn.commit()
            return self.obtener_docente(docente_id)

    def eliminar_docente(self, docente_id):
        with self._conn() as conn:
            conn.execute("DELETE FROM Usuario WHERE rol = 'docente' AND referencia_id = ?", (docente_id,))
            conn.execute("DELETE FROM Docente WHERE id = ?", (docente_id,))
            conn.commit()

    # --- Cursos y Evaluaciones ---
    def listar_cursos(self):
        with self._conn() as conn:
            return conn.execute("""
                SELECT c.*, d.nombre AS docente_nombre,
                       (SELECT COUNT(*) FROM Matricula m WHERE m.curso_id = c.id) AS matriculados
                FROM Curso c
                LEFT JOIN Docente d ON c.docente_id = d.id
                ORDER BY c.id
            """).fetchall()

    def obtener_curso(self, curso_id):
        with self._conn() as conn:
            return conn.execute("""
                SELECT c.*, d.nombre AS docente_nombre,
                       (SELECT COUNT(*) FROM Matricula m WHERE m.curso_id = c.id) AS matriculados
                FROM Curso c
                LEFT JOIN Docente d ON c.docente_id = d.id
                WHERE c.id = ?
            """, (curso_id,)).fetchone()

    def crear_curso(self, codigo, nombre, docente_id, horario, creditos, cupo_maximo, color="#0891B2"):
        with self._conn() as conn:
            cur = conn.execute(
                """INSERT INTO Curso (codigo, nombre, docente_id, horario, creditos, cupo_maximo, color)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (codigo.strip().upper(), nombre.strip(), docente_id or None, horario.strip(), int(creditos), int(cupo_maximo), color),
            )
            curso_id = cur.lastrowid
            evaluaciones_base = [
                (curso_id, "Corte 1", 30.0, 1),
                (curso_id, "Corte 2", 30.0, 2),
                (curso_id, "Final", 40.0, 3),
            ]
            conn.executemany(
                "INSERT INTO EvaluacionCurso (curso_id, nombre, porcentaje, orden) VALUES (?, ?, ?, ?)",
                evaluaciones_base,
            )
            conn.commit()
            return self.obtener_curso(curso_id)

    def actualizar_curso(self, curso_id, codigo, nombre, docente_id, horario, creditos, cupo_maximo, color):
        with self._conn() as conn:
            conn.execute(
                """UPDATE Curso
                   SET codigo = ?, nombre = ?, docente_id = ?, horario = ?, creditos = ?, cupo_maximo = ?, color = ?
                   WHERE id = ?""",
                (codigo.strip().upper(), nombre.strip(), docente_id or None, horario.strip(), int(creditos), int(cupo_maximo), color, curso_id),
            )
            conn.commit()
            return self.obtener_curso(curso_id)

    def eliminar_curso(self, curso_id):
        with self._conn() as conn:
            conn.execute("DELETE FROM Curso WHERE id = ?", (curso_id,))
            conn.commit()

    def asignar_docente_curso(self, curso_id, docente_id):
        with self._conn() as conn:
            conn.execute(
                "UPDATE Curso SET docente_id = ? WHERE id = ?",
                (docente_id if docente_id else None, curso_id),
            )
            conn.commit()
            return self.obtener_curso(curso_id)

    def listar_evaluaciones_curso(self, curso_id=None):
        with self._conn() as conn:
            if curso_id is not None:
                return conn.execute(
                    "SELECT * FROM EvaluacionCurso WHERE curso_id = ? ORDER BY orden, id",
                    (curso_id,),
                ).fetchall()
            return conn.execute("SELECT * FROM EvaluacionCurso ORDER BY curso_id, orden, id").fetchall()

    def guardar_esquema_evaluaciones(self, curso_id, items):
        with self._conn() as conn:
            ids_conservados = [int(it["id"]) for it in items if it.get("id")]
            if ids_conservados:
                placeholders = ",".join("?" for _ in ids_conservados)
                conn.execute(
                    f"DELETE FROM EvaluacionCurso WHERE curso_id = ? AND id NOT IN ({placeholders})",
                    [curso_id, *ids_conservados],
                )
            else:
                conn.execute("DELETE FROM EvaluacionCurso WHERE curso_id = ?", (curso_id,))

            for idx, it in enumerate(items, start=1):
                if it.get("id"):
                    conn.execute(
                        "UPDATE EvaluacionCurso SET nombre = ?, porcentaje = ?, orden = ? WHERE id = ? AND curso_id = ?",
                        (it["nombre"].strip(), float(it["porcentaje"]), idx, int(it["id"]), curso_id),
                    )
                else:
                    conn.execute(
                        "INSERT INTO EvaluacionCurso (curso_id, nombre, porcentaje, orden) VALUES (?, ?, ?, ?)",
                        (curso_id, it["nombre"].strip(), float(it["porcentaje"]), idx),
                    )
            conn.commit()
            return self.listar_evaluaciones_curso(curso_id)

    # --- Matrículas y Calificaciones ---
    def listar_matriculas_detalladas(self):
        with self._conn() as conn:
            matriculas = conn.execute("""
                SELECT m.id AS matricula_id, m.estudiante_id, m.curso_id, m.periodo,
                       e.nombre AS estudiante_nombre, e.documento AS estudiante_documento,
                       e.correo AS estudiante_correo, e.programa AS estudiante_programa,
                       e.semestre AS estudiante_semestre, e.estado AS estudiante_estado,
                       c.codigo AS curso_codigo, c.nombre AS curso_nombre, c.creditos AS curso_creditos,
                       c.horario AS curso_horario, c.color AS curso_color, c.docente_id,
                       d.nombre AS docente_nombre
                FROM Matricula m
                JOIN Estudiante e ON m.estudiante_id = e.id
                JOIN Curso c ON m.curso_id = c.id
                LEFT JOIN Docente d ON c.docente_id = d.id
                ORDER BY m.id
            """).fetchall()

            notas_rows = conn.execute("SELECT matricula_id, evaluacion_id, valor FROM NotaEvaluacion").fetchall()
            notas_map = {}
            for nr in notas_rows:
                val = float(nr["valor"]) if nr["valor"] is not None else None
                notas_map.setdefault(nr["matricula_id"], {})[nr["evaluacion_id"]] = val

            for m in matriculas:
                m["notas"] = notas_map.get(m["matricula_id"], {})
            return matriculas

    def crear_matricula(self, estudiante_id, curso_id, periodo="2026-2"):
        with self._conn() as conn:
            cur = conn.execute(
                "INSERT INTO Matricula (estudiante_id, curso_id, periodo) VALUES (?, ?, ?)",
                (estudiante_id, curso_id, periodo),
            )
            conn.commit()
            return cur.lastrowid

    def eliminar_matricula(self, estudiante_id, curso_id):
        with self._conn() as conn:
            conn.execute(
                "DELETE FROM Matricula WHERE estudiante_id = ? AND curso_id = ?",
                (estudiante_id, curso_id),
            )
            conn.commit()

    def guardar_nota_evaluacion(self, matricula_id, evaluacion_id, valor):
        with self._conn() as conn:
            if valor is None:
                conn.execute(
                    "DELETE FROM NotaEvaluacion WHERE matricula_id = ? AND evaluacion_id = ?",
                    (matricula_id, evaluacion_id),
                )
            else:
                if conn.engine == "mysql":
                    conn.execute(
                        """INSERT INTO NotaEvaluacion (matricula_id, evaluacion_id, valor)
                           VALUES (?, ?, ?)
                           ON DUPLICATE KEY UPDATE valor = VALUES(valor)""",
                        (matricula_id, evaluacion_id, valor),
                    )
                else:
                    conn.execute(
                        """INSERT INTO NotaEvaluacion (matricula_id, evaluacion_id, valor)
                           VALUES (?, ?, ?)
                           ON CONFLICT(matricula_id, evaluacion_id) DO UPDATE SET valor = excluded.valor""",
                        (matricula_id, evaluacion_id, valor),
                    )
            conn.commit()
