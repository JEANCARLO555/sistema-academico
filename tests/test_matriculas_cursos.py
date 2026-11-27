import os
import tempfile
import unittest
from src.datos.database import init_db
from src.datos.repositorios import RepositorioAcademico
from src.negocio.calificaciones_service import CalificacionesService
from src.negocio.cursos_service import CursosService
from src.negocio.docentes_service import DocentesService
from src.negocio.estudiantes_service import EstudiantesService
from src.negocio.matriculas_service import MatriculasService


class TestMatriculasYCursos(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".db")
        self.tmp.close()
        init_db(db_path=self.tmp.name, clear_all=True)
        self.repo = RepositorioAcademico(db_path=self.tmp.name)

    def tearDown(self):
        if os.path.exists(self.tmp.name):
            os.remove(self.tmp.name)

    def test_crud_completo_estudiantes_docentes_cursos(self):
        est_srv = EstudiantesService(self.repo)
        doc_srv = DocentesService(self.repo)
        cursos_srv = CursosService(self.repo)

        # CREATE
        est = est_srv.registrar_estudiante("Ana Ruiz", "1001", "ana@utp.edu.co", "Sistemas", 3)
        doc = doc_srv.registrar_docente("Carlos Mejía", "2001", "carlos@utp.edu.co", "Sistemas")
        cur = cursos_srv.crear_curso("IS402", "Bases de Datos", doc["id"], "Lun 14:00", 4, 30)

        # UPDATE
        est_upd = est_srv.editar_estudiante(est["id"], "Ana María Ruiz", "1001", "ana@utp.edu.co", "Sistemas", 4)
        self.assertEqual(est_upd["semestre"], 4)

        doc_upd = doc_srv.editar_docente(doc["id"], "Carlos A. Mejía", "2001", "carlos@utp.edu.co", "Computación")
        self.assertEqual(doc_upd["departamento"], "Computación")

        cur_upd = cursos_srv.editar_curso(cur["id"], "IS402", "Bases de Datos Avanzadas", doc["id"], "Mar 10:00", 4, 35)
        self.assertEqual(cur_upd["cupo_maximo"], 35)

        # DELETE docente -> Curso queda sin docente (ON DELETE SET NULL)
        doc_srv.eliminar_docente(doc["id"])
        cur_after_doc_del = self.repo.obtener_curso(cur["id"])
        self.assertIsNone(cur_after_doc_del["docente_id"])

        # DELETE estudiante y curso
        est_srv.eliminar_estudiante(est["id"])
        cursos_srv.eliminar_curso(cur["id"])
        self.assertEqual(len(self.repo.listar_estudiantes()), 0)
        self.assertEqual(len(self.repo.listar_cursos()), 0)

    def test_asignar_docente_y_editar_porcentajes(self):
        doc_srv = DocentesService(self.repo)
        cursos_srv = CursosService(self.repo)
        cal_srv = CalificacionesService(self.repo)

        doc = doc_srv.registrar_docente("María Fernanda Ospina", "43567802", "mf@campus.edu.co", "Matemáticas")
        curso = cursos_srv.crear_curso("MAT101", "Cálculo Diferencial", None, "Lun 7:00", 4, 30)
        actualizado = cursos_srv.asignar_docente(curso["id"], doc["id"])
        self.assertEqual(actualizado["docente_id"], doc["id"])

        with self.assertRaises(ValueError):
            cal_srv.configurar_evaluaciones(curso["id"], [{"nombre": "Parcial", "porcentaje": 60}])

        nuevas = cal_srv.configurar_evaluaciones(
            curso["id"],
            [
                {"nombre": "Taller 1", "porcentaje": 20},
                {"nombre": "Parcial 1", "porcentaje": 30},
                {"nombre": "Quiz", "porcentaje": 10},
                {"nombre": "Final", "porcentaje": 40},
            ],
        )
        self.assertEqual(len(nuevas), 4)

    def test_matricula_valida_cupo_lleno_y_duplicado(self):
        est_srv = EstudiantesService(self.repo)
        cursos_srv = CursosService(self.repo)
        mat_srv = MatriculasService(self.repo)

        e1 = est_srv.registrar_estudiante("Laura Gómez", "1036482115", "laura@campus.edu.co", "Sistemas", 5)
        e2 = est_srv.registrar_estudiante("Mateo Zapata", "1152077301", "mateo@campus.edu.co", "Industrial", 3)
        curso = cursos_srv.crear_curso("SIS310", "Ingeniería de Requisitos", None, "Jue 16:00", 3, 1)

        mat_id = mat_srv.matricular_estudiante(e1["id"], curso["id"])
        self.assertGreater(mat_id, 0)

        with self.assertRaises(ValueError):
            mat_srv.matricular_estudiante(e1["id"], curso["id"])

        with self.assertRaises(ValueError):
            mat_srv.matricular_estudiante(e2["id"], curso["id"])


if __name__ == "__main__":
    unittest.main()
