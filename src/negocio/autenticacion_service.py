class AutenticacionService:
    """Módulo de autenticación, configuración inicial de administrador y control de roles."""

    def __init__(self, repo):
        self.repo = repo

    def login(self, correo, password, rol_esperado=None):
        if not correo or not password:
            raise ValueError("Debe ingresar correo institucional y contraseña.")
        usuario = self.repo.autenticar_usuario(correo, password)
        if not usuario:
            raise ValueError("Correo o contraseña incorrectos.")
        if rol_esperado and usuario["rol"] != rol_esperado:
            etiquetas = {
                "administrador": "Administrador",
                "docente": "Docente",
                "estudiante": "Estudiante",
            }
            rol_real = etiquetas.get(usuario["rol"], usuario["rol"])
            rol_sel = etiquetas.get(rol_esperado, rol_esperado)
            raise ValueError(
                f"Esta cuenta pertenece al perfil {rol_real}, no a {rol_sel}. Cambia el perfil de acceso e intenta nuevamente."
            )
        return usuario

    def tiene_administrador(self):
        return self.repo.contar_administradores() > 0

    def registrar_administrador_inicial(self, data):
        if self.tiene_administrador():
            raise PermissionError("El registro público está deshabilitado. Solo el administrador puede crear usuarios.")

        nombre = (data.get("nombre") or "").strip()
        correo = (data.get("correo") or "").strip().lower()
        password = (data.get("password") or "").strip()

        if not nombre or not correo or not password:
            raise ValueError("Nombre, correo institucional y contraseña obligatorios.")
        if len(password) < 4:
            raise ValueError("La contraseña debe tener al menos 4 caracteres.")

        return self.repo.crear_usuario_admin(nombre, correo, password)

    def cambiar_rol(self, data):
        rol_actual = (data.get("rol_actual") or "").strip().lower()
        referencia_id = data.get("referencia_id")
        nuevo_rol = (data.get("nuevo_rol") or "").strip().lower()

        if rol_actual not in ("estudiante", "docente"):
            raise ValueError("Solo se puede cambiar el rol de estudiantes o docentes.")
        if nuevo_rol not in ("administrador", "docente", "estudiante"):
            raise ValueError("Debe seleccionar un rol destino válido.")
        if not referencia_id:
            raise ValueError("Identificador de usuario inválido.")

        return self.repo.cambiar_rol_usuario(rol_actual, int(referencia_id), nuevo_rol, extra=data)

    def obtener_perfiles_disponibles(self):
        return self.repo.listar_usuarios()
