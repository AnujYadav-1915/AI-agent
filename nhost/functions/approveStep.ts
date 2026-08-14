// Hasura Action Handler: approveStep
import { Request, Response } from 'express';
import { executeGraphQL } from './_lib/db';
import { runWorkflowExecution } from './_lib/executor';

export default async function handler(req: Request, res: Response) {
  try {
    const { input } = req.body || {};
    const stepRunId = input?.step_run_id;

    if (!stepRunId) {
      return res.status(400).json({ success: false, message: 'Missing step_run_id' });
    }

    const userId = req.headers['x-hasura-user-id'] as string || req.body?.session_variables?.['x-hasura-user-id'] || '00000000-0000-0000-0000-000000000001';

    // 1. Fetch Step Run, Workflow Run & Org Membership Details
    const stepRunQuery = await executeGraphQL(
      `
      query GetStepRunForApproval($stepRunId: uuid!) {
        step_runs_by_pk(id: $stepRunId) {
          id
          step_order
          status
          workflow_run {
            id
            workflow_id
            status
            workflow {
              id
              org_id
              organization {
                id
                members {
                  user_id
                  role
                }
              }
            }
          }
        }
      }
    `,
      { stepRunId }
    );

    const stepRun = stepRunQuery.step_runs_by_pk;
    if (!stepRun) {
      return res.status(404).json({ success: false, message: 'Step run not found' });
    }

    if (stepRun.status !== 'paused') {
      return res.status(400).json({
        success: false,
        message: `Invalid action: Step run is currently '${stepRun.status}', expected 'paused'.`,
      });
    }

    const workflowRun = stepRun.workflow_run;
    const org = workflowRun.workflow.organization;
    const member = org.members.find((m: any) => m.user_id === userId);

    // Layer 1 & Layer 2 Security Gating: Approver MUST be an owner or editor in THIS org
    if (!member) {
      return res.status(403).json({
        success: false,
        message: `Cross-Org Security Violation: Caller '${userId}' is not a member of Organization '${org.id}'`,
      });
    }

    if (member.role === 'viewer') {
      return res.status(403).json({
        success: false,
        message: `Layer 2 Security Check Failed: Role 'viewer' is not authorized to approve step gates in Org '${org.id}'`,
      });
    }

    // 2. Mark step_run as approved and completed
    await executeGraphQL(
      `
      mutation ApproveStepRun($stepRunId: uuid!, $approvedBy: uuid!) {
        update_step_runs_by_pk(
          pk_columns: { id: $stepRunId },
          _set: {
            status: "completed",
            approved_by: $approvedBy,
            approved_at: "now()",
            output: { approved: true, approvedByRole: "${member.role}" }
          }
        ) { id }
      }
    `,
      { stepRunId, approvedBy: userId }
    );

    // 3. Resume Workflow Execution from the next step order
    const resumeResult = await runWorkflowExecution({
      workflowRunId: workflowRun.id,
      workflowId: workflowRun.workflow_id,
      orgId: org.id,
      userId,
      userRole: member.role,
      resumeFromStepOrder: stepRun.step_order + 1,
    });

    return res.status(200).json({
      success: true,
      message: `Step approved successfully. Workflow execution status: ${resumeResult.status}`,
    });
  } catch (err: any) {
    console.error('Error in approveStep:', err);
    return res.status(500).json({ success: false, message: err.message || 'Internal Server Error' });
  }
}
