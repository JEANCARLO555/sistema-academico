import json
import os
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from app import crear_handler
from src.datos.database import init_db


class TestApiIntegracion(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".db")
        self.tmp.close()
        init_db(db_path=self.tmp.name, clear_all=True)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), crear_handler(db_path=self.tmp.name))
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        if os.path.exists(self.tmp.name):
            os.remove(self.tmp.name)

    def _req(self, path, method="GET", body=None):
        url = f"http://127.0.0.1:{self.port}{path}"
        data = json.dumps(body).encode("utf-8") if body is not None else None
        headers = {"Content-Type": "application/json"} if body is not None else {}
        req = Request(url, data=data, headers=headers, method=method)
        with urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def test_solo_admin_puede_crear_usuarios_y_bloquea_registro_publico(self):
        _, setup_ini = self._req("/api/auth/setup")
        self.assertFalse(setup_ini["tiene_admin"])

        status_reg, reg_out = self._req(
            "/api/registro",
            method="POST",
            body={
                "nombre": "Jean Carlo Buritica",
                "correo": "jean.admin@campus.edu.co",
                "password": "clave_admin",
            },
        )
        self.assertEqual(status_reg, 201)
        self.assertEqual(reg_out["usuario"]["rol"], "administrador")

        _, setup_despues = self._req("/api/auth/setup")
        self.assertTrue(setup_despues["tiene_admin"])

        with self.assertRaises(HTTPError) as ctx:
            self._req(
                "/api/registro",
                method="POST",
                body={
                    "nombre": "Intruso",
                    "correo": "intruso@campus.edu.co",
                    "password": "clave_intruso",
                },
            )
        self.assertEqual(ctx.exception.code, 403)

    def test_admin_gestiona_estados_y_cambio_de_rol(self):
        self._req(
            "/api/registro",
            method="POST",
            body={
                "nombre": "Admin",
                "correo": "admin@campus.edu.co",
                "password": "clave_admin",
            },
        )

        status_est, est_out = self._req(
            "/api/estudiantes",
            method="POST",
            body={
                "nombre": "Laura Gómez Arias",
                "documento": "1036482115",
                "correo": "laura.gomez@campus.edu.co",
                "programa": "Ingeniería de Sistemas",
                "semestre": 5,
                "password": "clave_est",
                "estado": "Activa",
            },
        )
        self.assertEqual(status_est, 201)
        est_id = est_out["estudiante"]["id"]

        # Cambiar estado a Inactiva impide login
        self._req(
            f"/api/estudiantes/{est_id}",
            method="PUT",
            body={
                "nombre": "Laura Gómez Arias",
                "documento": "1036482115",
                "correo": "laura.gomez@campus.edu.co",
                "programa": "Ingeniería de Sistemas",
                "semestre": 5,
                "estado": "Inactiva",
            },
        )
        with self.assertRaises(HTTPError) as ctx:
            self._req(
                "/api/login",
                method="POST",
                body={"correo": "laura.gomez@campus.edu.co", "password": "clave_est"},
            )
        self.assertEqual(ctx.exception.code, 401)

        # Cambiar rol de estudiante a docente
        status_cr, cr_out = self._req(
            "/api/usuarios/cambiar-rol",
            method="PUT",
            body={
                "rol_actual": "estudiante",
                "referencia_id": est_id,
                "nuevo_rol": "docente",
                "departamento": "Ingeniería de Software",
            },
        )
        self.assertEqual(status_cr, 200)
        self.assertEqual(cr_out["usuario"]["rol"], "docente")

        status_login, login_out = self._req(
            "/api/login",
            method="POST",
            body={"correo": "laura.gomez@campus.edu.co", "password": "clave_est"},
        )
        self.assertEqual(status_login, 200)
        self.assertEqual(login_out["usuario"]["rol"], "docente")


    def test_login_valida_rol_seleccionado_en_bienvenida(self):
        self._req(
            "/api/registro",
            method="POST",
            body={
                "nombre": "Admin",
                "correo": "admin@campus.edu.co",
                "password": "clave_admin",
            },
        )
        with self.assertRaises(HTTPError) as ctx:
            self._req(
                "/api/login",
                method="POST",
                body={
                    "correo": "admin@campus.edu.co",
                    "password": "clave_admin",
                    "rol": "estudiante",
                },
            )
        self.assertEqual(ctx.exception.code, 401)


if __name__ == "__main__":
    unittest.main()
