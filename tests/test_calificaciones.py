import unittest
from src.negocio.calificaciones_service import CalificacionesService


class TestCalificaciones(unittest.TestCase):
    def setUp(self):
        self.evals = [
            {"id": 1, "nombre": "Corte 1", "porcentaje": 30.0},
            {"id": 2, "nombre": "Corte 2", "porcentaje": 30.0},
            {"id": 3, "nombre": "Final", "porcentaje": 40.0},
        ]

    def test_calculo_nota_definitiva_aprobado(self):
        nota, estado = CalificacionesService.calcular_nota_y_estado(self.evals, {1: 4.8, 2: 4.5, 3: 4.7})
        self.assertEqual(nota, 4.7)
        self.assertEqual(estado, "Aprobado")

    def test_calculo_nota_definitiva_reprobado(self):
        nota, estado = CalificacionesService.calcular_nota_y_estado(self.evals, {1: 2.5, 2: 2.8, 3: 2.0})
        self.assertEqual(nota, 2.4)
        self.assertEqual(estado, "Reprobado")

    def test_calculo_nota_acumulada_en_curso(self):
        nota, estado = CalificacionesService.calcular_nota_y_estado(self.evals, {1: 4.2, 2: 3.8})
        self.assertEqual(nota, 4.0)
        self.assertEqual(estado, "En curso")

    def test_calculo_porcentajes_personalizados_4_notas(self):
        evals_custom = [
            {"id": 10, "nombre": "Quiz", "porcentaje": 15.0},
            {"id": 11, "nombre": "Taller", "porcentaje": 25.0},
            {"id": 12, "nombre": "Parcial", "porcentaje": 30.0},
            {"id": 13, "nombre": "Proyecto", "porcentaje": 30.0},
        ]
        nota, estado = CalificacionesService.calcular_nota_y_estado(
            evals_custom, {10: 5.0, 11: 4.0, 12: 3.0, 13: 4.0}
        )
        # 5*0.15 + 4*0.25 + 3*0.30 + 4*0.30 = 0.75 + 1.0 + 0.9 + 1.2 = 3.85 -> 3.9
        self.assertEqual(nota, 3.9)
        self.assertEqual(estado, "Aprobado")

    def test_validacion_rango_notas(self):
        self.assertEqual(CalificacionesService.validar_nota("4.5"), 4.5)
        self.assertIsNone(CalificacionesService.validar_nota(""))
        with self.assertRaises(ValueError):
            CalificacionesService.validar_nota(5.5)
        with self.assertRaises(ValueError):
            CalificacionesService.validar_nota(-0.1)


if __name__ == "__main__":
    unittest.main()
