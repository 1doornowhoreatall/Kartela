-- Migration: Fix RLS policies on subscriptions and subscription_payments
-- These tables were missing the bypass_rls escape clause, causing registration
-- to fail when runWithoutRls() was used to create subscriptions.

-- subscriptions
DROP POLICY IF EXISTS tenant_isolation_policy ON subscriptions;
CREATE POLICY tenant_isolation_policy ON subscriptions FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'
  );

-- subscription_payments
DROP POLICY IF EXISTS tenant_isolation_policy ON subscription_payments;
CREATE POLICY tenant_isolation_policy ON subscription_payments FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'
  );
