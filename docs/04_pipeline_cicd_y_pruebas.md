# 4. Pipeline de CI/CD y Pruebas del Sistema

## 4.1 Pipeline CI/CD (`.github/workflows/ci.yml`)
Ante cada `push` o `pull_request` a `develop` o `main`:
1. Descarga el código (`actions/checkout@v4`).
2. Configura Python 3.11 (`actions/setup-python@v5`).
3. Verifica compilación (`python -m compileall src tests app.py`).
4. Ejecuta la suite de pruebas (`python -m unittest discover -s tests -v`).
5. Si es un push a `main`, ejecuta el paso de despliegue productivo.
