-- Creates the database. Run once, connected to the "postgres" database:
--   psql -U postgres -h localhost -p 5433 -f sql/00_create_database.sql
-- Fails harmlessly with "already exists" on a second run.
CREATE DATABASE "test-vissava"
    WITH ENCODING 'UTF8'
    TEMPLATE template0;
