import json
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from src.datos.database import init_db
from src.presentacion.routes import ControladorAcademico

BASE_PRESENTACION = Path(__file__).resolve().parent / "src" / "presentacion"


def crear_handler(db_path=None):
    controlador = ControladorAcademico(db_path=db_path)

    class CampusHTTPHandler(BaseHTTPRequestHandler):
        def _send_json(self, status, payload):
            body = json.dumps(payload, ensure_ascii=False, default=float).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _send_file(self, file_path):
            if not file_path.is_file():
                self.send_error(404, "Archivo no encontrado")
                return
            mime, _ = mimetypes.guess_type(str(file_path))
            mime = mime or "application/octet-stream"
            content_type = f"{mime}; charset=utf-8" if mime.startswith(("text/", "application/javascript", "application/json")) else mime
            data = file_path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _read_json(self):
            length = int(self.headers.get("Content-Length", 0))
            if length == 0:
                return {}
            raw = self.rfile.read(length).decode("utf-8")
            return json.loads(raw) if raw else {}

        def do_GET(self):
            path = urlparse(self.path).path
            if path == "/":
                return self._send_file(BASE_PRESENTACION / "templates" / "index.html")
            if path.startswith("/static/"):
                rel = path.replace("/static/", "", 1)
                safe_target = (BASE_PRESENTACION / "static" / rel).resolve()
                if str(safe_target).startswith(str((BASE_PRESENTACION / "static").resolve())):
                    return self._send_file(safe_target)
                return self.send_error(403)
            if path == "/api/auth/setup":
                status, payload = controlador.estado_setup()
                return self._send_json(status, payload)
            if path == "/api/estado":
                status, payload = controlador.obtener_estado()
                return self._send_json(status, payload)
            self.send_error(404)

        def do_POST(self):
            path = urlparse(self.path).path
            data = self._read_json()
            if path == "/api/login":
                return self._send_json(*controlador.login(data))
            if path == "/api/registro":
                return self._send_json(*controlador.registrar_usuario(data))
            if path == "/api/estudiantes":
                return self._send_json(*controlador.crear_estudiante(data))
            if path == "/api/docentes":
                return self._send_json(*controlador.crear_docente(data))
            if path == "/api/cursos":
                return self._send_json(*controlador.crear_curso(data))
            if path == "/api/matriculas":
                return self._send_json(*controlador.matricular(data))
            if path == "/api/reset":
                return self._send_json(*controlador.limpiar_todo())
            self.send_error(404)

        def do_PUT(self):
            path = urlparse(self.path).path
            parts = [p for p in path.split("/") if p]
            data = self._read_json()
            if path == "/api/usuarios/cambiar-rol":
                return self._send_json(*controlador.cambiar_rol(data))
            if len(parts) == 3 and parts[:2] == ["api", "estudiantes"]:
                return self._send_json(*controlador.editar_estudiante(parts[2], data))
            if len(parts) == 3 and parts[:2] == ["api", "docentes"]:
                return self._send_json(*controlador.editar_docente(parts[2], data))
            if len(parts) == 3 and parts[:2] == ["api", "cursos"]:
                return self._send_json(*controlador.editar_curso(parts[2], data))
            if len(parts) == 4 and parts[:2] == ["api", "cursos"] and parts[3] == "docente":
                return self._send_json(*controlador.asignar_docente(parts[2], data))
            if len(parts) == 4 and parts[:2] == ["api", "cursos"] and parts[3] == "evaluaciones":
                return self._send_json(*controlador.configurar_evaluaciones(parts[2], data))
            if path == "/api/calificaciones":
                return self._send_json(*controlador.guardar_calificaciones(data))
            self.send_error(404)

        def do_DELETE(self):
            path = urlparse(self.path).path
            parts = [p for p in path.split("/") if p]
            if len(parts) == 3 and parts[:2] == ["api", "estudiantes"]:
                return self._send_json(*controlador.eliminar_estudiante(parts[2]))
            if len(parts) == 3 and parts[:2] == ["api", "docentes"]:
                return self._send_json(*controlador.eliminar_docente(parts[2]))
            if len(parts) == 3 and parts[:2] == ["api", "cursos"]:
                return self._send_json(*controlador.eliminar_curso(parts[2]))
            data = self._read_json()
            if path == "/api/matriculas":
                return self._send_json(*controlador.cancelar_matricula(data))
            self.send_error(404)

        def log_message(self, format, *args):
            pass

    return CampusHTTPHandler


def iniciar_servidor(host=None, port=None, db_path=None):
    env_port = os.environ.get("PORT")
    final_port = int(port or env_port or 5000)
    final_host = host or ("0.0.0.0" if env_port else "127.0.0.1")
    engine = init_db(db_path=db_path)
    server = ThreadingHTTPServer((final_host, final_port), crear_handler(db_path=db_path))
    print(f"Campus SGA ejecutándose en http://{final_host}:{final_port} [Motor BD: {engine.upper()}]")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    iniciar_servidor()