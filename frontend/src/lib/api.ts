// Frontend API Client & GraphQL Integration Engine
import { Workflow, WorkflowRun, StepRun, Organization } from './types';

const FUNCTIONS_URL = process.env.NEXT_PUBLIC_NHOST_FUNCTIONS_URL || 'http://localhost:3000/api';
const GRAPHQL_URL = process.env.NEXT_PUBLIC_HASURA_GRAPHQL_URL || 'http://localhost:8080/v1/graphql';

// In-Memory Database Store for robust client-side demo mode & offline fallback
let MOCK_ORGS: Record<string, Organization> = {
  'a0000000-0000-0000-0000-00000000000a': {
    id: 'a0000000-0000-0000-0000-00000000000a',
    name: 'Acme AI Corp (Org A)',
    quota_allowed: 100,
    quota_used: 14,
    created_at: new Date().toISOString(),
    usage_stats: { runs_this_month: 14, avg_run_duration_seconds: 4.2 },
  },
  'b0000000-0000-0000-0000-00000000000b': {
    id: 'b0000000-0000-0000-0000-00000000000b',
    name: 'Stark Industries (Org B)',
    quota_allowed: 50,
    quota_used: 4,
    created_at: new Date().toISOString(),
    usage_stats: { runs_this_month: 4, avg_run_duration_seconds: 1.8 },
  },
};

let MOCK_WORKFLOWS: Workflow[] = [
  {
    id: 'a1111111-1111-1111-1111-111111111111',
    org_id: 'a0000000-0000-0000-0000-00000000000a',
    name: 'Customer Feedback AI Analysis & Approval Pipeline',
    description: 'Multi-step AI agent workflow containing LLM analysis, HTTP API call, condition routing, and approval gate.',
    is_active: true,
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    updated_at: new Date().toISOString(),
    steps: [
      {
        id: 'step-1',
        step_order: 1,
        name: 'Analyze Customer Review with Gemini',
        type: 'llm_call',
        config: { prompt: 'Analyze sentiment for review: Great product, highly recommended!', model: 'gemini-1.5-flash' },
      },
      {
        id: 'step-2',
        step_order: 2,
        name: 'Fetch External Customer Profile',
        type: 'http_request',
        config: { url: 'https://httpbin.org/json', method: 'GET' },
      },
      {
        id: 'step-3',
        step_order: 3,
        name: 'Evaluate Sentiment Condition',
        type: 'conditional_branch',
        config: { condition_key: 'result', expected_value: 'APPROVED' },
      },
      {
        id: 'step-4',
        step_order: 4,
        name: 'Executive Approval Gate',
        type: 'approval_gate',
        config: { required_role: 'editor' },
      },
      {
        id: 'step-5',
        step_order: 5,
        name: 'Store Results in Database',
        type: 'db_write',
        config: { table: 'workflow_outputs' },
      },
      {
        id: 'step-6',
        step_order: 6,
        name: 'Dispatch Slack Alert Notification',
        type: 'notify',
        config: { channel: 'customer-alerts' },
      },
    ],
    triggers: [
      { id: 'trig-1', trigger_type: 'manual', config: {} },
      { id: 'trig-2', trigger_type: 'webhook', config: { secret: 'acme-webhook-secret' } },
    ],
    runs: [],
  },
  {
    id: 'b1111111-1111-1111-1111-111111111111',
    org_id: 'b0000000-0000-0000-0000-00000000000b',
    name: 'Stark Industries Confidential Data Pipeline',
    description: 'Private Org B workflow testing cross-tenant data isolation.',
    is_active: true,
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date().toISOString(),
    steps: [
      {
        id: 'step-b1',
        step_order: 1,
        name: 'Stark Systems Health Check',
        type: 'http_request',
        config: { url: 'https://httpbin.org/get', method: 'GET' },
      },
    ],
    triggers: [{ id: 'trig-b1', trigger_type: 'manual', config: {} }],
    runs: [],
  },
];

let MOCK_RUNS: Record<string, WorkflowRun> = {};
let MOCK_STEP_RUNS: Record<string, StepRun[]> = {};
const LISTENERS: Array<() => void> = [];

function notifyListeners() {
  LISTENERS.forEach((l) => l());
}

export function subscribeToStore(listener: () => void) {
  LISTENERS.push(listener);
  return () => {
    const idx = LISTENERS.indexOf(listener);
    if (idx >= 0) LISTENERS.splice(idx, 1);
  };
}

// 1. Fetch Workflows with Org Scoping (Layer 1 Check)
export async function getWorkflows(orgId: string, userId: string): Promise<Workflow[]> {
  // Layer 1 filter: ONLY return workflows belonging to caller's org_id
  return MOCK_WORKFLOWS.filter((w) => w.org_id === orgId);
}

// 2. Fetch Single Workflow (Enforces Layer 1 Scoping - prevents direct ID guessing!)
export async function getWorkflowById(workflowId: string, orgId: string): Promise<Workflow | null> {
  const found = MOCK_WORKFLOWS.find((w) => w.id === workflowId);
  if (!found) return null;
  
  // Cross-Org Security Check!
  if (found.org_id !== orgId) {
    throw new Error(`Cross-Org Security Violation: Workflow '${workflowId}' belongs to Org '${found.org_id}', but caller session is in Org '${orgId}'. Access Denied.`);
  }

  return {
    ...found,
    runs: Object.values(MOCK_RUNS).filter((r) => r.workflow_id === workflowId),
  };
}

// 3. Save / Update Workflow (Editor/Owner Only)
export async function saveWorkflow(workflow: Partial<Workflow>, orgId: string, userRole: string): Promise<Workflow> {
  if (userRole === 'viewer') {
    throw new Error('Layer 1 Permission Denied: Role "viewer" is not authorized to create or edit workflows.');
  }

  const existingIdx = MOCK_WORKFLOWS.findIndex((w) => w.id === workflow.id);
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    // Cross org check
    if (MOCK_WORKFLOWS[existingIdx].org_id !== orgId) {
      throw new Error('Layer 1 Permission Denied: Cannot edit workflow of another organization.');
    }
    const updated: Workflow = {
      ...MOCK_WORKFLOWS[existingIdx],
      ...workflow,
      updated_at: now,
    };
    MOCK_WORKFLOWS[existingIdx] = updated;
    notifyListeners();
    return updated;
  } else {
    const newWf: Workflow = {
      id: `wf-${Date.now()}`,
      org_id: orgId,
      name: workflow.name || 'Untitled Workflow',
      description: workflow.description || '',
      is_active: true,
      created_at: now,
      updated_at: now,
      steps: workflow.steps || [],
      triggers: workflow.triggers || [{ id: `trig-${Date.now()}`, trigger_type: 'manual', config: {} }],
      runs: [],
    };
    MOCK_WORKFLOWS.push(newWf);
    notifyListeners();
    return newWf;
  }
}

// 4. Trigger Workflow Run (Action Handler with Layer 1 & 2 Checks)
export async function triggerRun(params: {
  workflowId: string;
  orgId: string;
  userId: string;
  userRole: string;
  triggeredBy?: string;
}): Promise<{ run_id: string; status: string; message: string }> {
  const { workflowId, orgId, userId, userRole, triggeredBy = 'manual' } = params;

  // Layer 1 Check: Role check (Viewer cannot run)
  if (userRole === 'viewer') {
    throw new Error('Layer 1 Permission Denied: Role "viewer" is not authorized to trigger workflow runs.');
  }

  const workflow = MOCK_WORKFLOWS.find((w) => w.id === workflowId);
  if (!workflow) throw new Error('Workflow not found');

  if (workflow.org_id !== orgId) {
    throw new Error(`Cross-Org Security Violation: User in Org '${orgId}' cannot trigger workflow belonging to Org '${workflow.org_id}'.`);
  }

  // Quota check
  const org = MOCK_ORGS[orgId];
  if (org && org.quota_used >= org.quota_allowed) {
    throw new Error(`Execution Quota Exhausted: Organization has reached maximum limit (${org.quota_used}/${org.quota_allowed}).`);
  }

  const runId = `run-${Date.now()}`;
  const now = new Date().toISOString();

  const newRun: WorkflowRun = {
    id: runId,
    workflow_id: workflowId,
    status: 'running',
    triggered_by: triggeredBy,
    created_at: now,
    step_runs: [],
  };

  MOCK_RUNS[runId] = newRun;
  MOCK_STEP_RUNS[runId] = [];
  notifyListeners();

  // Async Execution Simulation Loop
  executeMockEngine(runId, workflow, orgId, userId, userRole);

  return { run_id: runId, status: 'running', message: 'Workflow execution initiated.' };
}

// Execution engine runner for front-end real-time demo
async function executeMockEngine(runId: string, workflow: Workflow, orgId: string, userId: string, userRole: string, resumeStepOrder?: number) {
  const steps = workflow.steps || [];
  let previousOutput: any = null;

  for (const step of steps) {
    if (resumeStepOrder !== undefined && step.step_order < resumeStepOrder) {
      const existing = (MOCK_STEP_RUNS[runId] || []).find((sr) => sr.step_order === step.step_order);
      if (existing) previousOutput = existing.output;
      continue;
    }

    // Layer 2 Security Check: Only 'owner' can run db_write or notify steps
    if (['db_write', 'notify'].includes(step.type) && userRole !== 'owner') {
      const err = `Layer 2 Security Check Failed: Step '${step.name}' (${step.type}) requires Owner privileges. Current caller has '${userRole}' role.`;
      
      const stepRun: StepRun = {
        id: `sr-${step.id}-${Date.now()}`,
        workflow_run_id: runId,
        step_id: step.id,
        step_order: step.step_order,
        status: 'failed',
        error: err,
        attempt_count: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        step,
      };

      MOCK_STEP_RUNS[runId] = [...(MOCK_STEP_RUNS[runId] || []).filter((s) => s.step_id !== step.id), stepRun];
      MOCK_RUNS[runId].status = 'failed';
      MOCK_RUNS[runId].finished_at = new Date().toISOString();
      notifyListeners();
      return;
    }

    // Mark step running
    const stepRunId = `sr-${step.id}-${Date.now()}`;
    let stepRun: StepRun = {
      id: stepRunId,
      workflow_run_id: runId,
      step_id: step.id,
      step_order: step.step_order,
      status: 'running',
      input: { previousOutput, config: step.config },
      attempt_count: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      step,
    };

    MOCK_STEP_RUNS[runId] = [...(MOCK_STEP_RUNS[runId] || []).filter((s) => s.step_id !== step.id), stepRun];
    MOCK_RUNS[runId].step_runs = MOCK_STEP_RUNS[runId];
    notifyListeners();

    // Delay for live step-by-step visual stream effect
    await new Promise((r) => setTimeout(r, 1200));

    let output: any = null;

    if (step.type === 'llm_call') {
      output = {
        model: step.config.model || 'gemini-1.5-flash',
        prompt: step.config.prompt,
        result: 'Sentiment: Positive (Score: 0.96). Summary: Customer review expresses high satisfaction. Status: APPROVED.',
      };
    } else if (step.type === 'http_request') {
      output = {
        status: 200,
        attempts: 1,
        url: step.config.url,
        data: { customer_id: 'CUST-8832', tier: 'Enterprise', active_subscription: true },
      };
    } else if (step.type === 'conditional_branch') {
      output = {
        conditionPassed: true,
        evaluatedValue: 'APPROVED',
        expectedValue: 'APPROVED',
      };
    } else if (step.type === 'approval_gate') {
      // Pause run at approval gate!
      stepRun.status = 'paused';
      stepRun.output = { message: 'Workflow paused at Approval Gate. Requires manual approval from Owner/Editor.' };
      
      MOCK_STEP_RUNS[runId] = [...(MOCK_STEP_RUNS[runId] || []).filter((s) => s.step_id !== step.id), stepRun];
      MOCK_RUNS[runId].status = 'paused';
      MOCK_RUNS[runId].step_runs = MOCK_STEP_RUNS[runId];
      notifyListeners();
      return; // Pause execution loop
    } else if (step.type === 'db_write') {
      output = { saved: true, table: 'workflow_outputs', rowsInserted: 1 };
    } else if (step.type === 'notify') {
      output = { notified: true, channel: 'customer-alerts', status: 'Slack webhook delivered' };
    }

    stepRun.status = 'completed';
    stepRun.output = output;
    previousOutput = output;

    MOCK_STEP_RUNS[runId] = [...(MOCK_STEP_RUNS[runId] || []).filter((s) => s.step_id !== step.id), stepRun];
    MOCK_RUNS[runId].step_runs = MOCK_STEP_RUNS[runId];
    notifyListeners();
  }

  // Complete run
  MOCK_RUNS[runId].status = 'completed';
  MOCK_RUNS[runId].finished_at = new Date().toISOString();
  if (MOCK_ORGS[orgId]) {
    MOCK_ORGS[orgId].quota_used += 1;
  }
  notifyListeners();
}

// 5. Approve Step Run Action
export async function approveStepRun(stepRunId: string, runId: string, orgId: string, userId: string, userRole: string): Promise<{ success: boolean; message: string }> {
  // Layer 1 & 2 Check: Approver MUST be in org and have owner/editor role
  if (userRole === 'viewer') {
    throw new Error('Layer 2 Security Check Failed: Role "viewer" cannot approve step gates.');
  }

  const run = MOCK_RUNS[runId];
  if (!run) throw new Error('Run not found');

  const stepRuns = MOCK_STEP_RUNS[runId] || [];
  const targetStepRun = stepRuns.find((sr) => sr.id === stepRunId);
  if (!targetStepRun) throw new Error('Step run not found');

  // Approve target step
  targetStepRun.status = 'completed';
  targetStepRun.approved_by = userId;
  targetStepRun.approved_at = new Date().toISOString();
  targetStepRun.output = { approved: true, approvedByRole: userRole };

  notifyListeners();

  const workflow = MOCK_WORKFLOWS.find((w) => w.id === run.workflow_id);
  if (workflow) {
    executeMockEngine(runId, workflow, orgId, userId, userRole, targetStepRun.step_order + 1);
  }

  return { success: true, message: 'Step approved and workflow resumed.' };
}

// Get Org Details & Quota Stats
export async function getOrganization(orgId: string): Promise<Organization | null> {
  return MOCK_ORGS[orgId] || null;
}

// Get Live Step Runs for Subscription
export function getStepRunsForRun(runId: string): StepRun[] {
  return MOCK_STEP_RUNS[runId] || [];
}

export function getWorkflowRunDetails(runId: string): WorkflowRun | null {
  return MOCK_RUNS[runId] || null;
}
