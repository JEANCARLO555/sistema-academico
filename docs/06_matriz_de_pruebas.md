# 6. Matriz de Pruebas del Sistema

* **Asignaturas:** Bases de Datos (Juliana Franco Villegas) · Entornos de Desarrollo de Software (Juan Camilo Olarte)
* **Autores:** Jean Carlo Buritica y Estefanía Giraldo

## 6.1 Estrategia de Pruebas Aplicada
Siguiendo la pirámide de pruebas y las técnicas de diseño de casos (partición de equivalencia y valores límite):
1. **Pruebas Unitarias (`tests/test_calificaciones.py`):** Validan el cálculo ponderado de notas, redondeo académico (`ROUND_HALF_UP`), aprobados (`>= 3.0`), reprobados (`< 3.0`) y valores límite (`0.0`, `5.0`, `-0.1`, `5.5`).
2. **Pruebas de Integración con BD (`tests/test_matriculas_cursos.py`):** Verifican operaciones CRUD (`INSERT`, `SELECT`, `UPDATE`, `DELETE`), integridad referencial (`ON DELETE SET NULL` / `CASCADE`), validación de cupo lleno y suma exacta de `100%` en porcentajes.
3. **Pruebas de Sistema / API (`tests/test_api_integracion.py`):** Ejecutan peticiones HTTP reales (`POST`, `GET`, `PUT`, `DELETE`) probando registro de usuarios, inicio de sesión, CRUD completo y rechazo de credenciales inválidas.

## 6.2 Matriz de Casos de Prueba

| ID | Nivel | Requerimiento | Entrada / Acción | Resultado Esperado | Resultado Obtenido | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-01** | Sistema | RF-01 (Registro/Login) | `POST /api/registro` con rol `administrador` y luego `POST /api/login` | HTTP 201 al crear y HTTP 200 con perfil `administrador` al ingresar | HTTP 201 y HTTP 200 | **APROBADO** |
| **CP-02** | Sistema | RF-01 (Seguridad Login) | `POST /api/login` con contraseña incorrecta | HTTP 401 con mensaje `"Correo o contraseña incorrectos."` | HTTP 401 rechazado | **APROBADO** |
| **CP-03** | Integración | RF-02 (CRUD Estudiantes) | Crear estudiante, editar semestre (`UPDATE`) y eliminar (`DELETE`) | Registro actualizado en BD y eliminado limpiamente | Actualizado y eliminado | **APROBADO** |
| **CP-04** | Integración | RF-02 (CRUD Docentes/Cursos) | Crear docente, asignarlo a curso y luego eliminar docente | `Curso.docente_id` pasa a `NULL` (`ON DELETE SET NULL`) sin borrar el curso | `docente_id = NULL` | **APROBADO** |
| **CP-05** | Integración | RF-04 (Cupo Límite) | Matricular 2 estudiantes en curso con `cupo_maximo = 1` | 1ra matrícula exitosa; 2da lanza `ValueError` (cupo lleno) | Bloquea 2do cupo | **APROBADO** |
| **CP-06** | Integración | RF-05 (Porcentajes 100%) | Configurar evaluaciones cuya suma es `60%` vs `100%` | Rechaza `60%` con `ValueError`; guarda esquema si suma `100%` | Validación exacta | **APROBADO** |
| **CP-07** | Unitaria | RF-06 (Valores Límite Nota) | Validar notas `0.0`, `5.0`, `-0.1` y `5.5` | Acepta `0.0` y `5.0`; rechaza `-0.1` y `5.5` | Límites verificados | **APROBADO** |
| **CP-08** | Unitaria | RF-06 (Aprobación Borde) | Notas finales ponderadas `3.0` y `2.9` | `3.0 -> Aprobado`; `2.9 -> Reprobado` | Estado correcto | **APROBADO** |
