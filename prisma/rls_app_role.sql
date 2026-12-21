-- Kartela.al — non-superuser application role for RLS enforcement.
--
-- PostgreSQL superusers (and roles with BYPASSRLS) ignore row-level security even
-- with FORCE. For the tenant_isolation policies to have any effect, the application
-- must connect as a dedicated non-superuser role.
--
-- Usage (run once per database, as a superuser, e.g. postgres):
--   psql "$DATABASE_URL" -v app_db_password="$KARTELA_APP_DB_PASSWORD" -f prisma/rls_app_role.sql
-- Pass the password RAW: :'app_db_password' below adds the SQL quotes itself.
--
-- Then point the backend DATABASE_URL at this role, e.g.:
--   postgresql://kartela_app:<password>@postgres:5432/kartela_emr
-- Migrations should still run as the owner/superuser role (DDL needs ownership).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kartela_app') THEN
    CREATE ROLE kartela_app LOGIN;
  END IF;
END
$$;

ALTER ROLE kartela_app LOGIN PASSWORD :'app_db_password';
ALTER ROLE kartela_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;

DO $$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO kartela_app', current_database());
END
$$;

GRANT USAGE ON SCHEMA public TO kartela_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kartela_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO kartela_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO kartela_app;
