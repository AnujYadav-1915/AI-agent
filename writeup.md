# Technical Write-up — AI Agent Workflow Builder

## 1. Data Model & Schema Design

The relational model is designed around strict tenant isolation, ordered step execution, and granular execution auditing:

- `organizations`: Root tenant container storing billing quota constraints (`quota_allowed`, `quota_used`).
- `org_members`: Maps `user_id` to an `org_id` with role classification (`owner`, `editor`, `viewer`). Enforces unique `(org_id, user_id)` constraint.
- `workflows` & `workflow_steps`: Workflows belong strictly to an organization. `workflow_steps` maintains explicit `step_order` ordering and stores step-specific configurations (prompts, URLs, condition fields) in JSONB.
- `workflow_triggers`: Supports `manual`, `webhook`, `scheduled`, and `db_event` trigger bindings.
- `workflow_runs` & `step_runs`: `workflow_runs` tracks top-level execution lifecycle (`pending`, `running`, `paused`, `completed`, `failed`). `step_runs` captures individual step execution input, output payload, error traces, retry attempt count, and approval audit fields (`approved_by`, `approved_at`).
- `org_usage_stats`: PostgreSQL view aggregating monthly execution counts and average run duration.

---

## 2. Two-Layer Permission Architecture

### Layer 1: Row-Level Security (Org + Role Scoping)
Enforced at the Hasura GraphQL Engine layer using session variables (`X-Hasura-User-Id`, `X-Hasura-Org-Id`, `X-Hasura-Role`).
Every GraphQL operation dynamically traverses relationships through `org_members`. An editor or owner in Org A can never read, modify, or trigger workflows in Org B — even if they know or guess the exact UUID of an Org B workflow.

- `owner`: Read/Write on workflows, steps, triggers, org members.
- `editor`: Read/Write on workflows, steps, triggers; insert on workflow runs. Cannot edit `org_members`.
- `viewer`: Read-only access to workflows, steps, and runs. Cannot trigger runs.

### Layer 2: Mid-Execution & Action Step Gating
Row-level database permissions alone cannot sanitize mid-execution sandbox escapes. Layer 2 is programmatically enforced inside the Hasura Action handlers (`triggerWorkflowRun` and `approveStep`):
- **Dangerous Step Types (`db_write`, `notify`, `webhook`)**: When the execution engine reaches these steps, it inspects the caller's role in `org_members`. If the caller is an `editor` or `viewer`, execution immediately halts with a Layer 2 permission failure (`403 Forbidden`).
- **Mid-Execution Approval Gate**: When clearing a paused `approval_gate`, the `approveStep` Action handler queries the database to confirm the approver's membership and role in that organization prior to mutating state.

---

## 3. Approval Gate Pause / Resume Mechanism

1. **Pause Phase**: When `triggerWorkflowRun` executes steps sequentially and encounters an `approval_gate` step:
   - The engine updates `step_run.status = 'paused'` and `workflow_run.status = 'paused'`.
   - The execution loop halts immediately without completing subsequent steps.
   - Hasura GraphQL WebSocket subscriptions broadcast the `paused` state in real time to connected clients, rendering the Approval Banner UI.

2. **Resume Phase**: An authorized user (Owner or Editor in that Org) invokes the `approveStep` Hasura Action:
   - `approveStep` validates the caller's role.
   - It updates `step_run` (`status = 'completed'`, `approved_by = userId`, `approved_at = now()`).
   - It re-invokes the execution engine starting at `resumeFromStepOrder = paused_step_order + 1`.
   - Subsequent steps continue executing, and upon successful completion, the organization's quota (`quota_used`) is incremented.
