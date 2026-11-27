# 5. Diseño de la Base de Datos — Modelo Relacional y Diccionario de Datos

* **Asignatura:** Bases de Datos (Universidad Tecnológica de Pereira)
* **Docente:** Juliana Franco Villegas
* **Autores:** Jean Carlo Buritica y Estefanía Giraldo
* **Motor SGBD:** MySQL 8.0 (InnoDB, codificación `utf8mb4_unicode_ci`)

---

## 5.1 Diagrama Entidad-Relación / Relacional (Estilo Dia)

La imagen completa del modelo relacional se encuentra en `docs/diagramas/diagrama_01_modelo_relacional_dia.png`.

```mermaid
erDiagram
    USUARIO {
        INT id PK
        VARCHAR nombre
        VARCHAR correo UK
        VARCHAR password
        ENUM rol
        INT referencia_id
    }

    DOCENTE {
        INT id PK
        VARCHAR nombre
        VARCHAR documento UK
        VARCHAR correo UK
        VARCHAR departamento
    }

    ESTUDIANTE {
        INT id PK
        VARCHAR nombre
        VARCHAR documento UK
        VARCHAR correo UK
        VARCHAR programa
        INT semestre
    }

    CURSO {
        INT id PK
        VARCHAR codigo UK
        VARCHAR nombre
        INT docente_id FK
        VARCHAR horario
        INT creditos
        INT cupo_maximo
        VARCHAR color
    }

    MATRICULA {
        INT id PK
        INT estudiante_id FK
        INT curso_id FK
        VARCHAR periodo
    }

    EVALUACION_CURSO {
        INT id PK
        INT curso_id FK
        VARCHAR nombre
        DECIMAL porcentaje
        INT orden
    }

    NOTA_EVALUACION {
        INT id PK
        INT matricula_id FK
        INT evaluacion_id FK
        DECIMAL valor
    }

    DOCENTE ||--o{ CURSO : "dicta (ON DELETE SET NULL)"
    ESTUDIANTE ||--o{ MATRICULA : "inscribe (ON DELETE CASCADE)"
    CURSO ||--o{ MATRICULA : "recibe (ON DELETE CASCADE)"
    CURSO ||--|{ EVALUACION_CURSO : "define (ON DELETE CASCADE)"
    MATRICULA ||--o{ NOTA_EVALUACION : "tiene (ON DELETE CASCADE)"
    EVALUACION_CURSO ||--o{ NOTA_EVALUACION : "evalua (ON DELETE CASCADE)"
```

---

## 5.2 Diccionario de Datos

### Tabla `Usuario`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador único de cuenta de acceso. |
| `nombre` | `VARCHAR(120)` | `NOT NULL` | Nombre completo del usuario. |
| `correo` | `VARCHAR(150)` | `NOT NULL, UNIQUE` | Correo institucional usado como credencial de ingreso. |
| `password` | `VARCHAR(255)` | `NOT NULL` | Contraseña de acceso al sistema. |
| `rol` | `ENUM` | `NOT NULL` | Rol del usuario (`administrador`, `docente`, `estudiante`). |
| `referencia_id` | `INT` | `NULL` | ID asociado en `Docente` o `Estudiante` (`NULL` si es administrador). |

### Tabla `Estudiante`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador único del estudiante. |
| `nombre` | `VARCHAR(120)` | `NOT NULL` | Nombres y apellidos del estudiante. |
| `documento` | `VARCHAR(40)` | `NOT NULL, UNIQUE` | Número de documento de identidad. |
| `correo` | `VARCHAR(150)` | `NOT NULL, UNIQUE` | Correo institucional del estudiante. |
| `programa` | `VARCHAR(120)` | `NOT NULL` | Programa académico al que pertenece. |
| `semestre` | `INT` | `NOT NULL, CHECK (1..14)` | Semestre actual cursado. |

### Tabla `Docente`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador único del docente. |
| `nombre` | `VARCHAR(120)` | `NOT NULL` | Nombres y apellidos del profesor. |
| `documento` | `VARCHAR(40)` | `NOT NULL, UNIQUE` | Documento de identidad del docente. |
| `correo` | `VARCHAR(150)` | `NOT NULL, UNIQUE` | Correo institucional del docente. |
| `departamento` | `VARCHAR(120)` | `NOT NULL` | Departamento o facultad académica. |

### Tabla `Curso`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador único de la asignatura. |
| `codigo` | `VARCHAR(20)` | `NOT NULL, UNIQUE` | Código único de materia (ej. `IS402`). |
| `nombre` | `VARCHAR(140)` | `NOT NULL` | Nombre de la asignatura. |
| `docente_id` | `INT` | `NULL, FK -> Docente(id)` | Docente asignado (`ON DELETE SET NULL`). |
| `horario` | `VARCHAR(100)` | `NOT NULL` | Franja horaria de clase. |
| `creditos` | `INT` | `NOT NULL, DEFAULT 3` | Número de créditos académicos. |
| `cupo_maximo` | `INT` | `NOT NULL, DEFAULT 30` | Capacidad máxima de estudiantes. |
| `color` | `VARCHAR(20)` | `NOT NULL` | Identificador visual en la interfaz. |

### Tabla `Matricula`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador único de inscripción. |
| `estudiante_id` | `INT` | `NOT NULL, FK -> Estudiante(id)` | Estudiante matriculado (`ON DELETE CASCADE`). |
| `curso_id` | `INT` | `NOT NULL, FK -> Curso(id)` | Curso matriculado (`ON DELETE CASCADE`). |
| `periodo` | `VARCHAR(20)` | `NOT NULL, UNIQUE(est, cur, per)` | Periodo académico (evita doble matrícula en un mismo curso). |

### Tabla `EvaluacionCurso`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador de la evaluación/corte. |
| `curso_id` | `INT` | `NOT NULL, FK -> Curso(id)` | Curso dueño de la evaluación (`ON DELETE CASCADE`). |
| `nombre` | `VARCHAR(80)` | `NOT NULL` | Nombre del corte (ej. `Corte 1`, `Taller`, `Final`). |
| `porcentaje` | `DECIMAL(5,2)` | `NOT NULL` | Peso porcentual (la suma por curso debe ser `100.00%`). |
| `orden` | `INT` | `NOT NULL` | Orden de presentación en la planilla. |

### Tabla `NotaEvaluacion`
| Atributo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `PRIMARY KEY, AUTO_INCREMENT` | Identificador del registro de nota. |
| `matricula_id` | `INT` | `NOT NULL, FK -> Matricula(id)` | Matrícula evaluada (`ON DELETE CASCADE`). |
| `evaluacion_id` | `INT` | `NOT NULL, FK -> EvaluacionCurso(id)` | Corte evaluado (`ON DELETE CASCADE`). |
| `valor` | `DECIMAL(3,1)` | `NULL, CHECK (0.0..5.0)` | Calificación obtenida en escala de `0.0` a `5.0`. |
