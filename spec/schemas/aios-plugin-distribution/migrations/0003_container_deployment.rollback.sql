-- Rollback for 0003_container_deployment.sql: drop the derived T-922 local projection
-- tables in reverse dependency order. No authoritative deployment manifest, artifact,
-- container record or artifact-ledger revision is deleted by this rollback; those live
-- in docs/containers/, $DSH_HOME/aios/containers/ and $DSH_HOME/storages/aios_containers.json.

DROP TABLE IF EXISTS container_fork_responses;
DROP TABLE IF EXISTS container_fork_requests;
DROP TABLE IF EXISTS container_deployment_artifacts;
DROP TABLE IF EXISTS container_deployments;
