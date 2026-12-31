-- Rollback for the local derived Container and staged-connection projection only.
-- The authoritative aios_containers and aios_watchdog_connections documents are untouched.
-- @prov ENT-CONTAINER, ENT-CONTAINERS-DOC, ENT-CONNECTION-OAUTH
DROP TABLE IF EXISTS connection_records;
DROP TABLE IF EXISTS container_documents;
DROP TABLE IF EXISTS container_records;
