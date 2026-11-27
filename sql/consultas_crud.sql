-- ============================================================================
-- CONSULTAS SQL DE REFERENCIA (SELECT, UPDATE, DELETE) - CAMPUS SGA
-- ============================================================================

USE campus_sga;

-- 1. CONSULTAR (SELECT con JOIN, agregaciones y subconsultas)
SELECT c.codigo, c.nombre AS asignatura, d.nombre AS docente,
       COUNT(m.id) AS total_matriculados, c.cupo_maximo
FROM Curso c
LEFT JOIN Docente d ON c.docente_id = d.id
LEFT JOIN Matricula m ON m.curso_id = c.id
GROUP BY c.id, c.codigo, c.nombre, d.nombre, c.cupo_maximo;

-- Consulta de calificaciones ponderadas por estudiante
SELECT e.nombre AS estudiante, c.nombre AS curso,
       ROUND(SUM(n.valor * (ev.porcentaje / 100)), 1) AS nota_definitiva
FROM Matricula m
JOIN Estudiante e ON m.estudiante_id = e.id
JOIN Curso c ON m.curso_id = c.id
JOIN EvaluacionCurso ev ON ev.curso_id = c.id
JOIN NotaEvaluacion n ON n.matricula_id = m.id AND n.evaluacion_id = ev.id
GROUP BY m.id, e.nombre, c.nombre;

-- 2. MODIFICAR (UPDATE)
UPDATE Estudiante
SET semestre = 7, programa = 'Ingeniería de Sistemas y Computación'
WHERE id = 1;

UPDATE Curso
SET cupo_maximo = 35, horario = 'Mar y Jue 10:00 - 12:00'
WHERE codigo = 'IS402';

-- 3. ELIMINAR (DELETE con integridad referencial ON DELETE CASCADE / SET NULL)
DELETE FROM Matricula WHERE estudiante_id = 1 AND curso_id = 1;
DELETE FROM Estudiante WHERE id = 1;