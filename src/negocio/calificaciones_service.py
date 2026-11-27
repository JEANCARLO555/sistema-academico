from decimal import Decimal, ROUND_HALF_UP


def _redondear_nota(valor_decimal):
    return float(valor_decimal.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


class CalificacionesService:
    """Módulo de calificaciones dinámicas con porcentajes configurables por curso."""

    NOTA_MINIMA_APROBACION = 3.0

    @classmethod
    def calcular_nota_y_estado(cls, evaluaciones, notas_dict):
        if not evaluaciones:
            return None, "En curso"

        registradas = []
        for ev in evaluaciones:
            val = notas_dict.get(ev["id"]) if notas_dict else None
            if val is not None:
                registradas.append((Decimal(str(val)), Decimal(str(ev["porcentaje"])) / Decimal("100")))

        if not registradas:
            return None, "En curso"

        if len(registradas) == len(evaluaciones):
            nota = _redondear_nota(sum(n * p for n, p in registradas))
            estado = "Aprobado" if nota >= cls.NOTA_MINIMA_APROBACION else "Reprobado"
            return nota, estado

        suma_ponderada = sum(n * p for n, p in registradas)
        peso_acumulado = sum(p for _, p in registradas)
        nota_acumulada = _redondear_nota(suma_ponderada / peso_acumulado) if peso_acumulado > 0 else None
        return nota_acumulada, "En curso"

    @staticmethod
    def validar_nota(valor):
        if valor is None or valor == "":
            return None
        num = float(valor)
        if num < 0.0 or num > 5.0:
            raise ValueError("La nota debe estar entre 0.0 y 5.0.")
        return _redondear_nota(Decimal(str(num)))

    def __init__(self, repo):
        self.repo = repo

    def configurar_evaluaciones(self, curso_id, items):
        if not items:
            raise ValueError("El curso debe tener al menos una evaluación.")
        total_pct = 0.0
        limpios = []
        for it in items:
            nombre = (it.get("nombre") or "").strip()
            if not nombre:
                raise ValueError("Todas las evaluaciones deben tener nombre.")
            pct = float(it.get("porcentaje", 0))
            if pct <= 0 or pct > 100:
                raise ValueError("Cada porcentaje debe ser mayor a 0% y menor o igual a 100%.")
            total_pct += pct
            limpios.append({"id": it.get("id"), "nombre": nombre, "porcentaje": round(pct, 2)})

        if round(total_pct, 2) != 100.0:
            raise ValueError(f"La suma de los porcentajes debe ser exactamente 100% (actual: {total_pct:.1f}%).")

        return self.repo.guardar_esquema_evaluaciones(curso_id, limpios)

    def guardar_notas_curso(self, registros):
        for item in registros:
            mat_id = int(item["matricula_id"])
            ev_id = int(item["evaluacion_id"])
            val = self.validar_nota(item.get("valor"))
            self.repo.guardar_nota_evaluacion(mat_id, ev_id, val)
