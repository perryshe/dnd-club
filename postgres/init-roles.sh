#!/usr/bin/env bash
# Идемпотентно создаёт роли приложений и базу t21.
# Запускается одноразовым сервисом db-init при каждом деплое, поэтому
# работает и на уже существующем pgdata (initdb.d выполняется только один раз).
set -euo pipefail

PGUSER="${POSTGRES_USER:-dndclub}"
PGHOST="${PGHOST:-db}"
PGPORT="${PGPORT:-5432}"
PGPASSWORD="${POSTGRES_PASSWORD:-${PGPASSWORD:-dndclub_pass}}"
DND_APP_PASSWORD="${DND_APP_PASSWORD:-dndclub_pass}"
T21_APP_PASSWORD="${T21_APP_PASSWORD:-dndclub_pass}"

export PGPASSWORD

psql -v ON_ERROR_STOP=1 \
     --host "$PGHOST" \
     --port "$PGPORT" \
     --username "$PGUSER" \
     --dbname postgres \
     -v dnd_pass="$DND_APP_PASSWORD" \
     -v t21_pass="$T21_APP_PASSWORD" <<'SQL'
-- Роли приложений: без CREATEDB/CREATEROLE. DDL выполняет только суперпользователь.
SELECT format('CREATE ROLE dnd_app LOGIN PASSWORD %L', :'dnd_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dnd_app')
\gexec

ALTER ROLE dnd_app WITH LOGIN PASSWORD :'dnd_pass';

SELECT format('CREATE ROLE t21_app LOGIN PASSWORD %L', :'t21_pass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 't21_app')
\gexec

ALTER ROLE t21_app WITH LOGIN PASSWORD :'t21_pass';

SELECT 'CREATE DATABASE tic_tac OWNER t21_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'tic_tac')
\gexec

ALTER DATABASE tic_tac OWNER TO t21_app;

-- dnd-club: приложению нужны только DML-права на таблицы dndclub.
\connect dndclub

GRANT CONNECT ON DATABASE dndclub TO dnd_app;
GRANT USAGE ON SCHEMA public TO dnd_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO dnd_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO dnd_app;

-- Enum-типы Prisma (например Role) принадлежат dndclub. Для работы с
-- колонками таких типов dnd_app нужен USAGE. Синтаксиса ALL TYPES IN SCHEMA
-- в GRANT нет, поэтому выдаём права точечно. Операция только добавляет права.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT t.typname
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typtype = 'e'
  LOOP
    EXECUTE format('GRANT USAGE ON TYPE public.%I TO dnd_app', r.typname);
  END LOOP;
END
$$;

-- prisma db push выполняется суперпользователем dndclub; новые таблицы
-- автоматически получают права для dnd_app.
ALTER DEFAULT PRIVILEGES FOR ROLE dndclub IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dnd_app;
ALTER DEFAULT PRIVILEGES FOR ROLE dndclub IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO dnd_app;
ALTER DEFAULT PRIVILEGES FOR ROLE dndclub IN SCHEMA public
  GRANT USAGE ON TYPES TO dnd_app;

-- t21: приложение владеет своей базой и само создаёт таблицы при старте.
\connect tic_tac

ALTER SCHEMA public OWNER TO t21_app;
GRANT ALL ON SCHEMA public TO t21_app;

-- Старые таблицы мог создать dndclub. Передаём владение t21_app,
-- чтобы приложение могло создавать индексы и менять схему.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tableowner <> 't21_app' LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO t21_app', r.tablename);
  END LOOP;
  FOR r IN SELECT sequencename FROM pg_sequences
           WHERE schemaname = 'public' AND sequenceowner <> 't21_app' LOOP
    EXECUTE format('ALTER SEQUENCE public.%I OWNER TO t21_app', r.sequencename);
  END LOOP;
END
$$;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO t21_app;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO t21_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO t21_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO t21_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON TYPES TO t21_app;
SQL

echo "db-init: roles dnd_app/t21_app and database tic_tac are ready"
