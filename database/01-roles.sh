#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_password DB_PASSWORD
\getenv owner_password MIGRATION_PASSWORD
CREATE ROLE bruma_migrator LOGIN PASSWORD :'owner_password';
CREATE ROLE bruma_app LOGIN PASSWORD :'app_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO bruma_migrator;
GRANT USAGE ON SCHEMA public TO bruma_app;
SQL
