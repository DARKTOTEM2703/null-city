-- 008 dejó a la bitácora sin permiso de borrado: borrar una nota propia fallaba con el rol limitado.
-- El servidor sigue borrando solo filas de quien lo pide (owner_id).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nullcity_app') THEN
    EXECUTE 'GRANT DELETE ON notebook_entries TO nullcity_app';
  END IF;
END
$$;
