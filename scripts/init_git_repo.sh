#!/usr/bin/env bash
set -e

git init -b main
git config user.name "Jean Carlo Buritica & Estefania Giraldo"
git config user.email "equipo@campus.edu.co"

git add README.md docs/01_descripcion_y_analisis.md docs/02_diagramas_uml.md docs/03_git_branching_y_flujo.md
git commit -m "docs(entrega1): agregar análisis, arquitectura en 3 capas, UML y estrategia de ramas"

git checkout -b develop
git add src/datos requirements.txt .gitignore
git commit -m "feat(datos): implementar esquema SQLite con evaluaciones dinámicas y autenticación"

git add src/negocio
git commit -m "feat(negocio): implementar login, porcentajes configurables, matrículas y reportes"

git add src/presentacion app.py
git commit -m "feat(presentacion): implementar login inicial, editor de notas y simulador estudiantil"

git add tests .github docs/04_pipeline_cicd_y_pruebas.md scripts
git commit -m "test(ci): agregar pruebas automatizadas y pipeline de GitHub Actions"

git checkout main
git merge develop --no-ff -m "chore(release): integrar versión completa de Entrega Final"

echo "Repositorio Git inicializado correctamente."
