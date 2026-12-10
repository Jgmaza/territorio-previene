-- Login institucional sencillo (admin/campo) sobre public.usuario.
-- Hoy la app también acepta la convención temporal:
--   cedula_hash = 'login:<usuario>:scrypt$<salt>$<hash>'
-- Esta migración añade columnas propias cuando se pueda aplicar DDL.

ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS login text,
  ADD COLUMN IF NOT EXISTS password_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_login
  ON usuario (login)
  WHERE login IS NOT NULL;

COMMENT ON COLUMN usuario.login IS 'Usuario institucional (p. ej. admin, campo). Null en ciudadanía por cédula.';
COMMENT ON COLUMN usuario.password_hash IS 'scrypt$salt$hash; solo roles monitoreo/campo demo.';
