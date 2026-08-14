// Library: Workflow Execution Engine with Layer 2 Permissions, Retry Logic, and Approval Pause
import { executeGraphQL, queryPostgres } from './db';
import { callLLM } from './llm';

export interface ExecutionContext {
  workflowRunId: string;
  workflowId: string;
  orgId: string;
  userId: string;
  userRole: string; // 'owner' | 'editor' | 'viewer'
  resumeFromStepOrder?: number;
}

export async function runWorkflowExecution(ctx: ExecutionContext): Promise<{ status: string; message: string }> {
  const { workflowRunId, workflowId, orgId, userId, userRole, resumeFromStepOrder } = ctx;

  // 1. Fetch Workflow & Steps
  const workflowData = await executeGraphQL(
    `
    query GetWorkflowForExecution($workflowId: uuid!) {
      workflows_by_pk(id: $workflowId) {
        id
        org_id
        name
        steps(order_by: { step_order: asc }) {
          id
          step_order
          name
          type
          config
        }
      }
    }
  `,
    { workflowId }
  );

  const workflow = workflowData.workflows_by_pk;
  if (!workflow) {
    throw new Error('Workflow not found');
  }

  const steps = workflow.steps;
  if (!steps || steps.length === 0) {
    await executeGraphQL(
      `
      mutation UpdateRunEmpty($runId: uuid!) {
        update_workflow_runs_by_pk(pk_columns: { id: $runId }, _set: { status: "completed", finished_at: "now()" }) {
          id
        }
      }
    `,
      { runId: workflowRunId }
    );
    return { status: 'completed', message: 'Workflow completed (no steps)' };
  }

  // 2. Fetch existing step_runs for this run
  const existingStepRunsData = await executeGraphQL(
    `
    query GetStepRuns($runId: uuid!) {
      step_runs(where: { workflow_run_id: { _eq: $runId } }, order_by: { step_order: asc }) {
        id
        step_id
        step_order
        status
        output
      }
    }
  `,
    { runId: workflowRunId }
  );

  const existingStepRuns: any[] = existingStepRunsData.step_runs || [];
  let previousStepOutput: any = null;

  // Update overall run status to running
  await executeGraphQL(
    `
    mutation MarkRunRunning($runId: uuid!) {
      update_workflow_runs_by_pk(pk_columns: { id: $runId }, _set: { status: "running" }) { id }
    }
  `,
    { runId: workflowRunId }
  );

  // Iterate steps sequentially
  for (const step of steps) {
    const stepOrder = step.step_order;

    // Skip steps prior to resume order if resuming
    if (resumeFromStepOrder !== undefined && stepOrder < resumeFromStepOrder) {
      const match = existingStepRuns.find((sr) => sr.step_order === stepOrder);
      if (match) previousStepOutput = match.output;
      continue;
    }

    // Layer 2 Permission Check: Only 'owner' can execute db_write or notify steps
    if (['db_write', 'notify'].includes(step.type) && userRole !== 'owner') {
      const errMessage = `Layer 2 Security Failure: Step '${step.name}' (${step.type}) requires Organization Owner privileges. Caller has '${userRole}' role.`;
      
      await createOrUpdateStepRun({
        runId: workflowRunId,
        stepId: step.id,
        stepOrder,
        status: 'failed',
        error: errMessage,
      });

      await executeGraphQL(
        `
        mutation FailWorkflowRun($runId: uuid!) {
          update_workflow_runs_by_pk(pk_columns: { id: $runId }, _set: { status: "failed", finished_at: "now()" }) { id }
        }
      `,
        { runId: workflowRunId }
      );

      return { status: 'failed', message: errMessage };
    }

    // Mark step as running
    const currentStepRunId = await createOrUpdateStepRun({
      runId: workflowRunId,
      stepId: step.id,
      stepOrder,
      status: 'running',
      input: { previousOutput: previousStepOutput, config: step.config },
    });

    try {
      let stepOutput: any = null;

      // Handle Step Types
      if (step.type === 'llm_call') {
        const prompt = step.config?.prompt || 'Summarize the input text';
        const formattedPrompt = prompt.replace('{{input}}', typeof previousStepOutput === 'string' ? previousStepOutput : JSON.stringify(previousStepOutput || ''));
        const llmResult = await callLLM(formattedPrompt, step.config?.model);
        stepOutput = { prompt: formattedPrompt, result: llmResult };
      } else if (step.type === 'http_request') {
        // Retry logic: up to 3 attempts with exponential delay
        let attempts = 0;
        let success = false;
        let lastErr: any = null;
        let httpRes: any = null;
        const targetUrl = step.config?.url || 'https://httpbin.org/json';

        while (attempts < 3 && !success) {
          attempts++;
          try {
            const res = await fetch(targetUrl, {
              method: step.config?.method || 'GET',
              headers: { 'Content-Type': 'application/json', ...(step.config?.headers || {}) },
              body: ['POST', 'PUT'].includes(step.config?.method) ? JSON.stringify(step.config?.body || {}) : undefined,
            });
            if (res.ok) {
              httpRes = await res.json().catch(() => ({ statusText: res.statusText }));
              success = true;
            } else {
              throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }
          } catch (err: any) {
            lastErr = err.message;
            if (attempts < 3) await new Promise((r) => setTimeout(r, attempts * 500));
          }
        }

        if (!success) {
          throw new Error(`HTTP request failed after ${attempts} attempts: ${lastErr}`);
        }
        stepOutput = { url: targetUrl, attempts, data: httpRes };
      } else if (step.type === 'db_write') {
        // Write to workflow_outputs
        const payload = {
          org_id: orgId,
          workflow_run_id: workflowRunId,
          data: previousStepOutput || { note: 'Manual payload write' },
        };
        await executeGraphQL(
          `
          mutation InsertWorkflowOutput($orgId: uuid!, $runId: uuid!, $data: jsonb!) {
            insert_workflow_outputs_one(object: { org_id: $orgId, workflow_run_id: $runId, data: $data }) { id }
          }
        `,
          { orgId, runId: workflowRunId, data: payload.data }
        );
        stepOutput = { saved: true, record: payload.data };
      } else if (step.type === 'notify') {
        // Event Trigger / Notification alert
        stepOutput = {
          notified: true,
          channel: step.config?.channel || 'slack',
          message: `Alert: Workflow '${workflow.name}' reached step '${step.name}'. Output summary: ${JSON.stringify(previousStepOutput).slice(0, 100)}`,
        };
      } else if (step.type === 'conditional_branch') {
        // Evaluates prior step output
        const conditionField = step.config?.condition_key || 'result';
        const expectedValue = step.config?.expected_value || 'APPROVED';
        const actualVal = typeof previousStepOutput === 'object' ? previousStepOutput?.[conditionField] || JSON.stringify(previousStepOutput) : String(previousStepOutput);
        const conditionPassed = String(actualVal).includes(String(expectedValue)) || actualVal === expectedValue;

        stepOutput = {
          conditionPassed,
          evaluatedValue: actualVal,
          expectedValue,
        };
      } else if (step.type === 'approval_gate') {
        // Approval Gate Pauses execution!
        await createOrUpdateStepRun({
          runId: workflowRunId,
          stepId: step.id,
          stepOrder,
          status: 'paused',
          input: { previousOutput: previousStepOutput },
          output: { message: 'Awaiting authorization approval from organization owner/editor.' },
        });

        await executeGraphQL(
          `
          mutation PauseWorkflowRun($runId: uuid!) {
            update_workflow_runs_by_pk(pk_columns: { id: $runId }, _set: { status: "paused" }) { id }
          }
        `,
          { runId: workflowRunId }
        );

        return { status: 'paused', message: `Run paused at approval gate step '${step.name}'. Awaiting approval.` };
      }

      // Mark step completed
      await createOrUpdateStepRun({
        runId: workflowRunId,
        stepId: step.id,
        stepOrder,
        status: 'completed',
        output: stepOutput,
      });

      previousStepOutput = stepOutput;
    } catch (stepErr: any) {
      await createOrUpdateStepRun({
        runId: workflowRunId,
        stepId: step.id,
        stepOrder,
        status: 'failed',
        error: stepErr.message || 'Step execution error',
      });

      await executeGraphQL(
        `
        mutation FailRun($runId: uuid!) {
          update_workflow_runs_by_pk(pk_columns: { id: $runId }, _set: { status: "failed", finished_at: "now()" }) { id }
        }
      `,
        { runId: workflowRunId }
      );

      return { status: 'failed', message: `Step '${step.name}' failed: ${stepErr.message}` };
    }
  }

  // All steps completed successfully -> Increment org quota
  await executeGraphQL(
    `
    mutation CompleteWorkflowRun($runId: uuid!, $orgId: uuid!) {
      update_workflow_runs_by_pk(pk_columns: { id: $runId }, _set: { status: "completed", finished_at: "now()" }) { id }
      update_organizations_by_pk(pk_columns: { id: $orgId }, _inc: { quota_used: 1 }) { id quota_used }
    }
  `,
    { runId: workflowRunId, orgId }
  );

  return { status: 'completed', message: 'Workflow execution completed successfully.' };
}

async function createOrUpdateStepRun(params: {
  runId: string;
  stepId: string;
  stepOrder: number;
  status: string;
  input?: any;
  output?: any;
  error?: string;
}) {
  const { runId, stepId, stepOrder, status, input, output, error } = params;

  // Check if step_run exists
  const existing = await executeGraphQL(
    `
    query CheckExistingStepRun($runId: uuid!, $stepId: uuid!) {
      step_runs(where: { workflow_run_id: { _eq: $runId }, step_id: { _eq: $stepId } }) { id }
    }
  `,
    { runId, stepId }
  );

  if (existing.step_runs && existing.step_runs.length > 0) {
    const stepRunId = existing.step_runs[0].id;
    await executeGraphQL(
      `
      mutation UpdateStepRun($id: uuid!, $status: String!, $output: jsonb, $error: String) {
        update_step_runs_by_pk(
          pk_columns: { id: $id },
          _set: { status: $status, output: $output, error: $error, updated_at: "now()" }
        ) { id }
      }
    `,
      { id: stepRunId, status, output: output || null, error: error || null }
    );
    return stepRunId;
  } else {
    const inserted = await executeGraphQL(
      `
      mutation InsertStepRun($runId: uuid!, $stepId: uuid!, $stepOrder: Int!, $status: String!, $input: jsonb, $output: jsonb, $error: String) {
        insert_step_runs_one(object: {
          workflow_run_id: $runId,
          step_id: $stepId,
          step_order: $stepOrder,
          status: $status,
          input: $input,
          output: $output,
          error: $error
        }) { id }
      }
    `,
      { runId, stepId, stepOrder, status, input: input || null, output: output || null, error: error || null }
    );
    return inserted.insert_step_runs_one.id;
  }
}
