# Campus SGA — Sistema de Gestión Académica

Proyecto Integrador Unificado para las asignaturas:
1. **Bases de Datos** — Docente: **Juliana Franco Villegas** (Universidad Tecnológica de Pereira).
2. **Entornos de Desarrollo de Software** — Docente: **Juan Camilo Olarte**.

* **Autores:** Jean Carlo Buritica y Estefanía Giraldo.
* **Arquitectura:** Cliente-Servidor en 3 capas (`presentacion`, `negocio`, `datos`) con motor relacional **MySQL 8.0** (y soporte local portable), pruebas automatizadas (`unittest`) y CI/CD en GitHub Actions.

---

## 1. Funcionalidades Principales
1. **Registro e Inicio de Sesión por Rol (0 usuarios iniciales):** La base de datos inicia completamente vacía. En la pantalla de acceso se pueden crear cuentas nuevas (**Administrador**, **Docente** o **Estudiante**) con botón para mostrar/ocultar contraseña.
2. **CRUD Completo (`INSERT`, `SELECT`, `UPDATE`, `DELETE`) sobre MySQL:** Gestión integral de Estudiantes, Docentes, Cursos, Matrículas, Evaluaciones y Calificaciones.
3. **Evaluaciones y porcentajes configurables por curso (Docente):** El docente puede agregar, eliminar o editar los porcentajes de cada evaluación validando que sumen **100%**.
4. **Simulador de notas en tiempo real (Estudiante):** Permite proyectar notas hipotéticas y el promedio semestral sin alterar las notas oficiales.

---

## 2. Ejecución con MySQL (XAMPP / MySQL Workbench)

1. Inicia tu servidor **MySQL** local (por ejemplo desde **XAMPP** o **MySQL Service** en `127.0.0.1:3306`, usuario `root` sin contraseña, o define las variables `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`).
2. Entra a la carpeta interna `campus-sga` e instala el conector MySQL:
   ```bash
   cd campus-sga
   pip install -r requirements.txt
   ```
3. Inicia la aplicación (creará automáticamente la base de datos `campus_sga` y sus 7 tablas):
   ```bash
   python app.py
   ```
   *(También puedes importar `sql/schema.sql` directamente desde **MySQL Workbench**).*
4. Abre en tu navegador: **`http://127.0.0.1:5000`**.

---

## 3. Ejecución de Pruebas Automáticas

```bash
python -m unittest discover -s tests -v
```

---

## 4. Índice de Documentación Técnica (`docs/`)
* `docs/01_descripcion_y_analisis.md`: Levantamiento de requerimientos (RF / RNF) y actores.
* `docs/02_diagramas_uml.md`: Diagramas UML (Casos de Uso, Clases y Secuencia).
* `docs/03_git_branching_y_flujo.md`: Estrategia de ramas Git (`main`, `develop`, `feature/*`).
* `docs/04_pipeline_cicd_y_pruebas.md`: Pipeline de CI/CD en GitHub Actions con MySQL 8.0.
* `docs/05_modelo_relacional_bd.md`: Modelo Entidad-Relación (MER), Esquema Relacional y Diccionario de Datos.
* `docs/06_matriz_de_pruebas.md`: Matriz formal de casos de prueba, niveles y valores límite.
* `docs/diagramas/`: Imágenes PNG de los diagramas en estilo **Dia**.
