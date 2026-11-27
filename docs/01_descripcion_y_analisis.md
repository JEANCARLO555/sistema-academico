# 1. Descripción y Análisis del Sistema — Campus SGA

## 1.1 Descripción General del Proyecto
* **Nombre del sistema:** Campus SGA (Sistema de Gestión Académica).
* **Autores:** Jean Carlo Buritica y Estefanía Giraldo.
* **Problema que resuelve:** Centraliza y automatiza los procesos académicos de una institución educativa (autenticación por rol, registro de estudiantes y docentes, creación de cursos con horarios y cupos, inscripción de matrículas, evaluación con porcentajes configurables y simulación académica para estudiantes).
* **Usuarios del sistema (Actores):**
  1. **Administrador (Secretaría Académica):** Gestiona estudiantes, docentes, cursos, asignación de profesores y reportes institucionales.
  2. **Docente:** Configura las evaluaciones y porcentajes de sus cursos y registra las calificaciones de sus estudiantes.
  3. **Estudiante:** Matricula asignaturas, consulta su boletín oficial y utiliza el simulador de notas para proyectar su rendimiento.

---

## 1.2 Requerimientos Funcionales (RF) y No Funcionales (RNF)

### Requerimientos Funcionales
* **RF-01:** El sistema debe solicitar inicio de sesión con correo y contraseña antes de acceder a los módulos.
* **RF-02:** El administrador debe poder crear estudiantes, docentes (asignándoles credenciales de ingreso) y cursos.
* **RF-03:** El estudiante debe poder matricularse en cursos con cupos disponibles y cancelar matrículas vigentes.
* **RF-04:** El sistema debe impedir la matrícula cuando `matriculados >= cupo_maximo` o si el estudiante ya está inscrito.
* **RF-05:** El docente debe poder agregar, eliminar o editar los porcentajes de evaluación de cada curso, validando que sumen `100%`.
* **RF-06:** El docente debe poder registrar notas entre `0.0` y `5.0` y el sistema calculará automáticamente la definitiva y el estado (`Aprobado >= 3.0`).
* **RF-07:** El estudiante debe poder activar un simulador de notas en tiempo real sin alterar sus calificaciones oficiales.

### Requerimientos No Funcionales
* **RNF-01 (Arquitectura):** Arquitectura Cliente-Servidor en 3 capas desacopladas (`presentacion`, `negocio`, `datos`).
* **RNF-02 (Seguridad de Acceso):** Control de sesión mediante autenticación por correo y contraseña.
* **RNF-03 (Integridad de Datos):** Persistencia relacional SQLite con llaves foráneas y restricciones de unicidad.
* **RNF-04 (Calidad y CI/CD):** Pruebas automatizadas con `unittest` y flujo de integración continua en GitHub Actions.
