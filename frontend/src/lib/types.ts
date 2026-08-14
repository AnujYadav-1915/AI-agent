export type Role = 'owner' | 'editor' | 'viewer';
export type StepType = 'llm_call' | 'http_request' | 'db_write' | 'notify' | 'conditional_branch' | 'approval_gate';
export type TriggerType = 'manual' | 'webhook' | 'scheduled' | 'db_event';
export type RunStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed';
export type StepRunStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'skipped';

export interface UserSession {
  userId: string;
  name: string;
  email: string;
  orgId: string;
  orgName: string;
  role: Role;
}

export interface Organization {
  id: string;
  name: string;
  quota_allowed: number;
  quota_used: number;
  created_at: string;
  members?: OrgMember[];
  usage_stats?: {
    runs_this_month: number;
    avg_run_duration_seconds: number;
  };
}

export interface OrgMember {
  id: string;
  org_id: string;
  user_id: string;
  role: Role;
}

export interface WorkflowStep {
  id: string;
  workflow_id?: string;
  step_order: number;
  name: string;
  type: StepType;
  config: Record<string, any>;
}

export interface WorkflowTrigger {
  id: string;
  workflow_id?: string;
  trigger_type: TriggerType;
  config: Record<string, any>;
}

export interface Workflow {
  id: string;
  org_id: string;
  name: string;
  description?: string;
  created_by?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  steps?: WorkflowStep[];
  triggers?: WorkflowTrigger[];
  runs?: WorkflowRun[];
  organization?: Organization;
}

export interface StepRun {
  id: string;
  workflow_run_id: string;
  step_id: string;
  step_order: number;
  status: StepRunStatus;
  input?: Record<string, any>;
  output?: Record<string, any>;
  error?: string;
  attempt_count: number;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  updated_at: string;
  step?: WorkflowStep;
}

export interface WorkflowRun {
  id: string;
  workflow_id: string;
  status: RunStatus;
  triggered_by: string;
  created_at: string;
  finished_at?: string;
  step_runs?: StepRun[];
}
