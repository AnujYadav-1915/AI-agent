-- Seed Data: Sample Organizations, Members, Workflows, Steps & Triggers

-- Org A and Org B UUIDs
DO $$
DECLARE
    org_a_id UUID := 'a0000000-0000-0000-0000-00000000000a';
    org_b_id UUID := 'b0000000-0000-0000-0000-00000000000b';
    
    user_alice UUID := '11111111-1111-1111-1111-111111111111'; -- Org A Owner
    user_bob   UUID := '22222222-2222-2222-2222-222222222222'; -- Org A Editor
    user_charlie UUID := '33333333-3333-3333-3333-333333333333'; -- Org B Owner
    user_dave  UUID := '44444444-4444-4444-4444-444444444444'; -- Org A Viewer

    wf_a_id UUID := 'a1111111-1111-1111-1111-111111111111';
    wf_b_id UUID := 'b1111111-1111-1111-1111-111111111111';
BEGIN
    -- 1. Insert Organizations
    INSERT INTO public.organizations (id, name, quota_allowed, quota_used)
    VALUES 
        (org_a_id, 'Acme AI Corp (Org A)', 100, 14),
        (org_b_id, 'Stark Industries (Org B)', 50, 4)
    ON CONFLICT (id) DO NOTHING;

    -- 2. Insert Org Members
    INSERT INTO public.org_members (org_id, user_id, role)
    VALUES
        (org_a_id, user_alice, 'owner'),
        (org_a_id, user_bob, 'editor'),
        (org_a_id, user_dave, 'viewer'),
        (org_b_id, user_charlie, 'owner')
    ON CONFLICT (org_id, user_id) DO NOTHING;

    -- 3. Insert Workflows
    INSERT INTO public.workflows (id, org_id, name, description, created_by, is_active)
    VALUES
        (wf_a_id, org_a_id, 'Customer Feedback AI Analysis & Approval Pipeline', 'Multi-step AI workflow containing LLM analysis, API fetch, condition evaluation, and approval gate.', user_alice, true),
        (wf_b_id, org_b_id, 'Stark Industries Confidential Data Pipeline', 'Private Org B workflow testing cross-tenant data isolation.', user_charlie, true)
    ON CONFLICT (id) DO NOTHING;

    -- 4. Insert Steps for Org A Workflow
    INSERT INTO public.workflow_steps (workflow_id, step_order, name, type, config)
    VALUES
        (wf_a_id, 1, 'Analyze Customer Review with Gemini', 'llm_call', '{"prompt": "Analyze sentiment for review: Great product, highly recommended!", "model": "gemini-1.5-flash"}'::jsonb),
        (wf_a_id, 2, 'Fetch Customer Metadata API', 'http_request', '{"url": "https://httpbin.org/json", "method": "GET"}'::jsonb),
        (wf_a_id, 3, 'Evaluate Sentiment Condition', 'conditional_branch', '{"condition_key": "result", "expected_value": "APPROVED"}'::jsonb),
        (wf_a_id, 4, 'Executive Approval Gate', 'approval_gate', '{"required_role": "editor"}'::jsonb),
        (wf_a_id, 5, 'Store Results in Database', 'db_write', '{"table": "workflow_outputs"}'::jsonb),
        (wf_a_id, 6, 'Dispatch Slack Notification', 'notify', '{"channel": "customer-alerts"}'::jsonb)
    ON CONFLICT DO NOTHING;

    -- 5. Insert Steps for Org B Workflow
    INSERT INTO public.workflow_steps (workflow_id, step_order, name, type, config)
    VALUES
        (wf_b_id, 1, 'Internal Health Check', 'http_request', '{"url": "https://httpbin.org/get", "method": "GET"}'::jsonb)
    ON CONFLICT DO NOTHING;

    -- 6. Insert Triggers
    INSERT INTO public.workflow_triggers (workflow_id, trigger_type, config)
    VALUES
        (wf_a_id, 'manual', '{}'::jsonb),
        (wf_a_id, 'webhook', '{"secret": "webhook-secret-acme"}'::jsonb),
        (wf_b_id, 'manual', '{}'::jsonb)
    ON CONFLICT DO NOTHING;

END $$;
