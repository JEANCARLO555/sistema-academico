# 2. Diagramas UML (Versión Mejorada — Entrega Final)

## 2.1 Diagrama de Casos de Uso

```mermaid
flowchart LR
    Admin([Administrador])
    Docente([Docente])
    Estudiante([Estudiante])

    subgraph Campus_SGA [Sistema de Gestión Académica - Campus SGA]
        UC1((CU-01 Iniciar / Cerrar sesión))
        UC2((CU-02 Gestionar estudiantes y docentes))
        UC3((CU-03 Gestionar cursos y asignar docente))
        UC4((CU-04 Consultar reportes por curso))
        UC5((CU-05 Configurar evaluaciones y porcentajes 100%))
        UC6((CU-06 Registrar calificaciones))
        UC7((CU-07 Matricular / Cancelar curso))
        UC8((CU-08 Consultar y simular notas))
    end

    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC4

    Docente --> UC1
    Docente --> UC5
    Docente --> UC6

    Estudiante --> UC1
    Estudiante --> UC7
    Estudiante --> UC8
```

---

## 2.2 Diagrama de Clases

```mermaid
classDiagram
    class Usuario {
        +int id
        +string nombre
        +string correo
        +string password
        +string rol
        +int referencia_id
    }

    class Estudiante {
        +int id
        +string nombre
        +string documento
        +string correo
        +string programa
        +int semestre
    }

    class Docente {
        +int id
        +string nombre
        +string documento
        +string correo
        +string departamento
    }

    class Curso {
        +int id
        +string codigo
        +string nombre
        +int docente_id
        +string horario
        +int creditos
        +int cupo_maximo
    }

    class EvaluacionCurso {
        +int id
        +int curso_id
        +string nombre
        +float porcentaje
        +int orden
    }

    class Matricula {
        +int id
        +int estudiante_id
        +int curso_id
        +string periodo
    }

    class NotaEvaluacion {
        +int id
        +int matricula_id
        +int evaluacion_id
        +float valor
    }

    Docente "0..1" --> "0..*" Curso : dicta
    Curso "1" --> "1..*" EvaluacionCurso : define
    Estudiante "1" --> "0..*" Matricula : realiza
    Curso "1" --> "0..*" Matricula : tiene
    Matricula "1" --> "0..*" NotaEvaluacion : registra
    EvaluacionCurso "1" --> "0..*" NotaEvaluacion : califica
```

---

## 2.3 Diagrama de Secuencia — Autenticación e Ingreso

```mermaid
sequenceDiagram
    actor U as Usuario (Admin / Docente / Estudiante)
    participant UI as Vista Login (index.html / app.js)
    participant CTRL as ControladorAcademico
    participant AUTH as AutenticacionService
    participant DB as RepositorioAcademico

    U->>UI: Ingresa correo y contraseña
    UI->>CTRL: POST /api/login
    CTRL->>AUTH: login(correo, password)
    AUTH->>DB: autenticar_usuario(correo, password)
    DB-->>AUTH: Datos de usuario y rol
    alt Credenciales válidas
        AUTH-->>CTRL: Usuario autenticado
        CTRL-->>UI: HTTP 200 + perfil
        UI-->>U: Carga panel según rol
    else Credenciales inválidas
        AUTH-->>CTRL: ValueError
        CTRL-->>UI: HTTP 401 Error
        UI-->>U: Muestra mensaje de error
    end
```
