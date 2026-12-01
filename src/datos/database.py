import os
import sqlite3
from pathlib import Path

try:
    import pymysql
    from pymysql.cursors import DictCursor
except ImportError:
    pymysql = None
    DictCursor = None

DEFAULT_SQLITE_PATH = Path(__file__).resolve().parent.parent.parent / "campus_sga_local.db"


class UnifiedCursor:
    """Envuelve cursores de MySQL (PyMySQL) o SQLite con interfaz uniforme (? -> %s)."""

    def __init__(self, cursor, engine):
        self._cur = cursor
        self._engine = engine

    def _adapt(self, sql):
        if self._engine == "mysql":
            return sql.replace("?", "%s")
        return sql

    def execute(self, sql, params=None):
        adapted = self._adapt(sql)
        if params is not None:
            self._cur.execute(adapted, tuple(params))
        else:
            self._cur.execute(adapted)
        return self

    def executemany(self, sql, seq_params):
        adapted = self._adapt(sql)
        self._cur.executemany(adapted, [tuple(p) for p in seq_params])
        return self

    def fetchone(self):
        row = self._cur.fetchone()
        if row is None:
            return None
        return dict(row) if not isinstance(row, dict) else row

    def fetchall(self):
        rows = self._cur.fetchall()
        return [dict(r) if not isinstance(r, dict) else r for r in rows]

    @property
    def lastrowid(self):
        return self._cur.lastrowid


class UnifiedConnection:
    """Conexión unificada a MySQL (motor principal) o SQLite (pruebas aisladas sin servidor)."""

    def __init__(self, conn, engine):
        self._conn = conn
        self.engine = engine

    def execute(self, sql, params=None):
        cur = UnifiedCursor(self._conn.cursor(), self.engine)
        return cur.execute(sql, params)

    def executemany(self, sql, seq_params):
        cur = UnifiedCursor(self._conn.cursor(), self.engine)
        return cur.executemany(sql, seq_params)

    def cursor(self):
        return UnifiedCursor(self._conn.cursor(), self.engine)

    def commit(self):
        self._conn.commit()

    def close(self):
        self._conn.close()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if exc_type:
            try:
                self._conn.rollback()
            except Exception:
                pass
        self.close()


def _mysql_config():
    return {
        "host": os.environ.get("MYSQL_HOST", "127.0.0.1"),
        "port": int(os.environ.get("MYSQL_PORT", "3306")),
        "user": os.environ.get("MYSQL_USER", "root"),
        "password": os.environ.get("MYSQL_PASSWORD", "12345678"),
        "database": os.environ.get("MYSQL_DATABASE", "campus_sga"),
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
    }


def get_connection(db_path=None):
    forced_engine = os.environ.get("DB_ENGINE", "").lower()

    if db_path is None and forced_engine != "sqlite" and pymysql is not None:
        cfg = _mysql_config()
        try:
            conn = pymysql.connect(**cfg)
            return UnifiedConnection(conn, "mysql")
        except Exception:
            if forced_engine == "mysql":
                raise

    target = str(db_path or os.environ.get("CAMPUS_DB_PATH") or DEFAULT_SQLITE_PATH)
    conn = sqlite3.connect(target)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return UnifiedConnection(conn, "sqlite")


def _init_mysql(clear_all=False):
    cfg = _mysql_config()
    db_name = cfg["database"]
    server_cfg = {k: v for k, v in cfg.items() if k != "database"}

    root_conn = pymysql.connect(**server_cfg)
    with root_conn.cursor() as cur:
        cur.execute(
            f"CREATE DATABASE IF NOT EXISTS `{db_name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        )
    root_conn.commit()
    root_conn.close()

    conn = get_connection(db_path=None)
    cur = conn.cursor()

    ddl_statements = [
        """CREATE TABLE IF NOT EXISTS Usuario (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(120) NOT NULL,
            correo VARCHAR(150) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            rol ENUM('administrador', 'docente', 'estudiante') NOT NULL,
            referencia_id INT NULL
        ) ENGINE=InnoDB""",
        """CREATE TABLE IF NOT EXISTS Estudiante (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(120) NOT NULL,
            documento VARCHAR(40) NOT NULL UNIQUE,
            correo VARCHAR(150) NOT NULL UNIQUE,
            programa VARCHAR(120) NOT NULL,
            semestre INT NOT NULL DEFAULT 1,
            estado VARCHAR(20) NOT NULL DEFAULT 'Activa'
        ) ENGINE=InnoDB""",
        """CREATE TABLE IF NOT EXISTS Docente (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(120) NOT NULL,
            documento VARCHAR(40) NOT NULL UNIQUE,
            correo VARCHAR(150) NOT NULL UNIQUE,
            departamento VARCHAR(120) NOT NULL,
            estado VARCHAR(20) NOT NULL DEFAULT 'Activo'
        ) ENGINE=InnoDB""",
        """CREATE TABLE IF NOT EXISTS Curso (
            id INT AUTO_INCREMENT PRIMARY KEY,
            codigo VARCHAR(20) NOT NULL UNIQUE,
            nombre VARCHAR(140) NOT NULL,
            docente_id INT NULL,
            horario VARCHAR(100) NOT NULL,
            creditos INT NOT NULL DEFAULT 3,
            cupo_maximo INT NOT NULL DEFAULT 30,
            color VARCHAR(20) NOT NULL DEFAULT '#0891B2',
            FOREIGN KEY (docente_id) REFERENCES Docente(id) ON DELETE SET NULL
        ) ENGINE=InnoDB""",
        """CREATE TABLE IF NOT EXISTS Matricula (
            id INT AUTO_INCREMENT PRIMARY KEY,
            estudiante_id INT NOT NULL,
            curso_id INT NOT NULL,
            periodo VARCHAR(20) NOT NULL DEFAULT '2026-2',
            UNIQUE KEY uq_matricula (estudiante_id, curso_id, periodo),
            FOREIGN KEY (estudiante_id) REFERENCES Estudiante(id) ON DELETE CASCADE,
            FOREIGN KEY (curso_id) REFERENCES Curso(id) ON DELETE CASCADE
        ) ENGINE=InnoDB""",
        """CREATE TABLE IF NOT EXISTS EvaluacionCurso (
            id INT AUTO_INCREMENT PRIMARY KEY,
            curso_id INT NOT NULL,
            nombre VARCHAR(80) NOT NULL,
            porcentaje DECIMAL(5,2) NOT NULL,
            orden INT NOT NULL DEFAULT 1,
            FOREIGN KEY (curso_id) REFERENCES Curso(id) ON DELETE CASCADE
        ) ENGINE=InnoDB""",
        """CREATE TABLE IF NOT EXISTS NotaEvaluacion (
            id INT AUTO_INCREMENT PRIMARY KEY,
            matricula_id INT NOT NULL,
            evaluacion_id INT NOT NULL,
            valor DECIMAL(3,1) NULL,
            UNIQUE KEY uq_nota (matricula_id, evaluacion_id),
            FOREIGN KEY (matricula_id) REFERENCES Matricula(id) ON DELETE CASCADE,
            FOREIGN KEY (evaluacion_id) REFERENCES EvaluacionCurso(id) ON DELETE CASCADE
        ) ENGINE=InnoDB""",
    ]

    for stmt in ddl_statements:
        cur.execute(stmt)

    for tbl, default_val in (("Estudiante", "Activa"), ("Docente", "Activo")):
        try:
            cur.execute(f"ALTER TABLE {tbl} ADD COLUMN estado VARCHAR(20) NOT NULL DEFAULT '{default_val}'")
        except Exception:
            pass

    if clear_all:
        cur.execute("SET FOREIGN_KEY_CHECKS = 0;")
        for tbl in ("NotaEvaluacion", "EvaluacionCurso", "Matricula", "Curso", "Docente", "Estudiante", "Usuario"):
            cur.execute(f"TRUNCATE TABLE {tbl};")
        cur.execute("SET FOREIGN_KEY_CHECKS = 1;")

    conn.commit()
    conn.close()
    return "mysql"


def init_db(db_path=None, clear_all=False):
    forced_engine = os.environ.get("DB_ENGINE", "").lower()
    if db_path is None and forced_engine != "sqlite" and pymysql is not None:
        try:
            return _init_mysql(clear_all=clear_all)
        except Exception:
            if forced_engine == "mysql":
                raise

    conn = get_connection(db_path=db_path)
    cur = conn._conn.cursor()

    cur.executescript("""
    CREATE TABLE IF NOT EXISTS Usuario (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        correo TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        rol TEXT NOT NULL CHECK(rol IN ('administrador', 'docente', 'estudiante')),
        referencia_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS Estudiante (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        documento TEXT UNIQUE NOT NULL,
        correo TEXT UNIQUE NOT NULL,
        programa TEXT NOT NULL,
        semestre INTEGER NOT NULL DEFAULT 1,
        estado TEXT NOT NULL DEFAULT 'Activa'
    );

    CREATE TABLE IF NOT EXISTS Docente (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        documento TEXT UNIQUE NOT NULL,
        correo TEXT UNIQUE NOT NULL,
        departamento TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'Activo'
    );

    CREATE TABLE IF NOT EXISTS Curso (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT UNIQUE NOT NULL,
        nombre TEXT NOT NULL,
        docente_id INTEGER NULL,
        horario TEXT NOT NULL,
        creditos INTEGER NOT NULL DEFAULT 3,
        cupo_maximo INTEGER NOT NULL DEFAULT 30,
        color TEXT NOT NULL DEFAULT '#0891B2',
        FOREIGN KEY (docente_id) REFERENCES Docente(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS Matricula (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        estudiante_id INTEGER NOT NULL,
        curso_id INTEGER NOT NULL,
        periodo TEXT NOT NULL DEFAULT '2026-2',
        UNIQUE(estudiante_id, curso_id, periodo),
        FOREIGN KEY (estudiante_id) REFERENCES Estudiante(id) ON DELETE CASCADE,
        FOREIGN KEY (curso_id) REFERENCES Curso(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS EvaluacionCurso (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        curso_id INTEGER NOT NULL,
        nombre TEXT NOT NULL,
        porcentaje REAL NOT NULL,
        orden INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (curso_id) REFERENCES Curso(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS NotaEvaluacion (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        matricula_id INTEGER NOT NULL,
        evaluacion_id INTEGER NOT NULL,
        valor REAL NULL,
        UNIQUE(matricula_id, evaluacion_id),
        FOREIGN KEY (matricula_id) REFERENCES Matricula(id) ON DELETE CASCADE,
        FOREIGN KEY (evaluacion_id) REFERENCES EvaluacionCurso(id) ON DELETE CASCADE
    );
    """)

    for tbl, default_val in (("Estudiante", "Activa"), ("Docente", "Activo")):
        cols = [r[1] for r in cur.execute(f"PRAGMA table_info({tbl})").fetchall()]
        if "estado" not in cols:
            cur.execute(f"ALTER TABLE {tbl} ADD COLUMN estado TEXT NOT NULL DEFAULT '{default_val}'")

    if clear_all:
        cur.executescript("""
        DELETE FROM NotaEvaluacion;
        DELETE FROM EvaluacionCurso;
        DELETE FROM Matricula;
        DELETE FROM Curso;
        DELETE FROM Docente;
        DELETE FROM Estudiante;
        DELETE FROM Usuario;
        DELETE FROM sqlite_sequence;
        """)

    conn.commit()
    conn.close()
    return "sqlite"
