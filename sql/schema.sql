-- ============================================================================
-- CAMPUS SGA - ESQUEMA RELACIONAL EN MYSQL 8.0+
-- Asignatura: Bases de Datos (Prof. Juliana Franco Villegas)
--             Entornos de Desarrollo de Software (Prof. Juan Camilo Olarte)
-- Autores: Jean Carlo Buritica y Estefanía Giraldo
-- ============================================================================

CREATE DATABASE IF NOT EXISTS campus_sga
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campus_sga;

CREATE TABLE IF NOT EXISTS Usuario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    rol ENUM('administrador', 'docente', 'estudiante') NOT NULL,
    referencia_id INT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Estudiante (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    documento VARCHAR(40) NOT NULL UNIQUE,
    correo VARCHAR(150) NOT NULL UNIQUE,
    programa VARCHAR(120) NOT NULL,
    semestre INT NOT NULL DEFAULT 1,
    estado VARCHAR(20) NOT NULL DEFAULT 'Activa',
    CONSTRAINT chk_estudiante_semestre CHECK (semestre >= 1 AND semestre <= 14)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Docente (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    documento VARCHAR(40) NOT NULL UNIQUE,
    correo VARCHAR(150) NOT NULL UNIQUE,
    departamento VARCHAR(120) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'Activo'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Curso (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(140) NOT NULL,
    docente_id INT NULL,
    horario VARCHAR(100) NOT NULL,
    creditos INT NOT NULL DEFAULT 3,
    cupo_maximo INT NOT NULL DEFAULT 30,
    color VARCHAR(20) NOT NULL DEFAULT '#0891B2',
    CONSTRAINT fk_curso_docente
        FOREIGN KEY (docente_id) REFERENCES Docente(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Matricula (
    id INT AUTO_INCREMENT PRIMARY KEY,
    estudiante_id INT NOT NULL,
    curso_id INT NOT NULL,
    periodo VARCHAR(20) NOT NULL DEFAULT '2026-2',
    CONSTRAINT uq_matricula_periodo UNIQUE (estudiante_id, curso_id, periodo),
    CONSTRAINT fk_matricula_estudiante
        FOREIGN KEY (estudiante_id) REFERENCES Estudiante(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_matricula_curso
        FOREIGN KEY (curso_id) REFERENCES Curso(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS EvaluacionCurso (
    id INT AUTO_INCREMENT PRIMARY KEY,
    curso_id INT NOT NULL,
    nombre VARCHAR(80) NOT NULL,
    porcentaje DECIMAL(5,2) NOT NULL,
    orden INT NOT NULL DEFAULT 1,
    CONSTRAINT fk_evaluacion_curso
        FOREIGN KEY (curso_id) REFERENCES Curso(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS NotaEvaluacion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    matricula_id INT NOT NULL,
    evaluacion_id INT NOT NULL,
    valor DECIMAL(3,1) NULL,
    CONSTRAINT uq_nota_matricula_eval UNIQUE (matricula_id, evaluacion_id),
    CONSTRAINT chk_nota_rango CHECK (valor IS NULL OR (valor >= 0.0 AND valor <= 5.0)),
    CONSTRAINT fk_nota_matricula
        FOREIGN KEY (matricula_id) REFERENCES Matricula(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_nota_evaluacion
        FOREIGN KEY (evaluacion_id) REFERENCES EvaluacionCurso(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;
