// Inbound Webhook Endpoint: Starts workflow execution automatically without a UI button click
import { Request, Response } from 'express';
import { executeGraphQL } from './_lib/db';
import { runWorkflowExecution } from './_lib/executor';

export default async function handler(req: Request, res: Response) {
  try {
    const workflowId = (req.query?.workflow_id as string) || req.body?.workflow_id;

    if (!workflowId) {
      return res.status(400).json({ success: false, message: 'Query parameter or body field "workflow_id" is required' });
    }

    // 1. Fetch Workflow details and default Org Owner to run context
    const workflowQuery = await executeGraphQL(
      `
      query GetWebhookWorkflow($workflowId: uuid!) {
        workflows_by_pk(id: $workflowId) {
          id
          org_id
          name
          is_active
          organization {
            id
            quota_allowed
            quota_used
            members(where: { role: { _eq: "owner" } }, limit: 1) {
              user_id
              role
            }
          }
          triggers(where: { trigger_type: { _eq: "webhook" } }) {
            id
            config
          }
        }
      }
    `,
      { workflowId }
    );

    const workflow = workflowQuery.workflows_by_pk;
    if (!workflow) {
      return res.status(404).json({ success: false, message: 'Workflow not found' });
    }

    if (!workflow.is_active) {
      return res.status(400).json({ success: false, message: 'Workflow is currently inactive' });
    }

    const org = workflow.organization;
    const ownerMember = org.members[0];
    if (!ownerMember) {
      return res.status(400).json({ success: false, message: 'No organization owner found for execution context' });
    }

    // Quota check
    if (org.quota_used >= org.quota_allowed) {
      return res.status(402).json({ success: false, message: 'Organization execution quota exhausted' });
    }

    // 2. Create Workflow Run record for Webhook trigger
    const runInsert = await executeGraphQL(
      `
      mutation CreateWebhookRun($workflowId: uuid!) {
        insert_workflow_runs_one(object: {
          workflow_id: $workflowId,
          status: "pending",
          triggered_by: "webhook"
        }) { id }
      }
    `,
      { workflowId }
    );

    const runId = runInsert.insert_workflow_runs_one.id;

    // 3. Initiate Execution
    const execResult = await runWorkflowExecution({
      workflowRunId: runId,
      workflowId,
      orgId: org.id,
      userId: ownerMember.user_id,
      userRole: ownerMember.role,
    });

    return res.status(200).json({
      success: true,
      trigger: 'webhook',
      run_id: runId,
      status: execResult.status,
      message: execResult.message,
    });
  } catch (err: any) {
    console.error('Error handling webhook trigger:', err);
    return res.status(500).json({ success: false, message: err.message || 'Internal Server Error' });
  }
}
