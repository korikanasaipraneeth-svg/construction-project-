-- Migration 002: Least-Privilege PostgreSQL Grants for Application Role (anuradha_app)
-- Prevents application role from altering schema, dropping tables, or modifying/deleting audit logs.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anuradha_app') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anuradha_app;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anuradha_app;

    -- Operational tables
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      users,
      customer_profiles,
      vendor_profiles,
      sessions,
      otp_tokens,
      consultations,
      documents,
      notifications,
      rate_limit_buckets
    TO anuradha_app;

    -- Reference / Catalog tables
    GRANT SELECT ON TABLE
      roles,
      permissions,
      role_permissions,
      masterplan_buildings
    TO anuradha_app;

    GRANT SELECT, INSERT, UPDATE ON TABLE projects TO anuradha_app;

    -- Append-only Security Audit Log (NO UPDATE, NO DELETE, NO TRUNCATE)
    GRANT SELECT, INSERT ON TABLE security_audit_logs TO anuradha_app;
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE security_audit_logs FROM anuradha_app;

    -- Sequences
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anuradha_app;
  END IF;
END
$$;
