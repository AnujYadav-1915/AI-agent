// Hasura Action Handler: triggerWorkflowRun
import { Request, Response } from 'express';
import { executeGraphQL } from './_lib/db';
import { runWorkflowExecution } from './_lib/executor';

export default async function handler(req: Request, res: Response) {
  try {
    const { input } = req.body || {};
    const workflowId = input?.workflow_id;
    const triggeredBy = input?.triggered_by || 'manual';

    if (!workflowId) {
      return res.status(400).json({ message: 'Missing workflow_id' });
    }

    // Extract User ID from session headers (Layer 1 Org Scoping)
    const userId = req.headers['x-hasura-user-id'] as string || req.body?.session_variables?.['x-hasura-user-id'] || '00000000-0000-0000-0000-000000000001';

    // 1. Fetch Workflow & Organization Membership
    const workflowQuery = await executeGraphQL(
      `
      query GetWorkflowAuth($workflowId: uuid!) {
        workflows_by_pk(id: $workflowId) {
          id
          org_id
          name
          organization {
            id
            quota_allowed
            quota_used
            members {
              user_id
              role
            }
          }
        }
      }
    `,
      { workflowId }
    );

    const workflow = workflowQuery.workflows_by_pk;
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const org = workflow.organization;
    const member = org.members.find((m: any) => m.user_id === userId);

    // Layer 1 Security Check: Caller MUST be a member of this workflow's organization
    if (!member) {
      return res.status(403).json({
        message: `Layer 1 Security Violation: User '${userId}' does not belong to Organization '${org.id}'`,
      });
    }

    // Role Scoping: Viewers cannot trigger workflow runs
    if (member.role === 'viewer') {
      return res.status(403).json({
        message: `Layer 1 Permission Denied: Role 'viewer' is not authorized to trigger runs in Org '${org.id}'`,
      });
    }

    // Quota Enforcement Check
    if (org.quota_used >= org.quota_allowed) {
      return res.status(402).json({
        message: `Quota Exhausted: Organization has used ${org.quota_used}/${org.quota_allowed} allocated executions. Upgrade quota to proceed.`,
      });
    }

    // 2. Create Workflow Run record
    const runInsert = await executeGraphQL(
      `
      mutation CreateRun($workflowId: uuid!, $triggeredBy: String!) {
        insert_workflow_runs_one(object: {
          workflow_id: $workflowId,
          status: "pending",
          triggered_by: $triggeredBy
        }) { id }
      }
    `,
      { workflowId, triggeredBy }
    );

    const runId = runInsert.insert_workflow_runs_one.id;

    // 3. Initiate Execution Engine
    const execResult = await runWorkflowExecution({
      workflowRunId: runId,
      workflowId,
      orgId: org.id,
      userId,
      userRole: member.role,
    });

    return res.status(200).json({
      run_id: runId,
      status: execResult.status,
      message: execResult.message,
    });
  } catch (err: any) {
    console.error('Error in triggerWorkflowRun:', err);
    return res.status(500).json({ message: err.message || 'Internal Server Error' });
  }
}
