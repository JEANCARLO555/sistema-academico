# 3. Estrategia de Ramas (Git Branching) y Flujo de Desarrollo

## 3.1 Estrategia de Ramas Definida
1. **`main`:** Rama estable de producción/entrega. Solo recibe merges aprobados desde `develop`.
2. **`develop`:** Rama de integración donde se unen las funcionalidades desarrolladas por el equipo.
3. **`feature/<funcionalidad>`:** Ramas individuales creadas desde `develop` (ej. `feature/login-auth`, `feature/porcentajes-dinamicos`, `feature/simulador-notas`).

## 3.2 Flujo de Desarrollo
1. **Crear rama:** `git checkout develop && git checkout -b feature/nueva-funcionalidad`
2. **Commit semántico:** `git commit -m "feat(calificaciones): permitir editar porcentajes y simular notas"`
3. **Pull Request y Merge:** Se abre PR hacia `develop`, se valida que el pipeline de CI ejecute `python -m unittest discover -s tests -v` y se fusiona.
