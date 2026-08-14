'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useOrgContext } from '@/lib/orgContext';
import { getWorkflowById, triggerRun, approveStepRun, getStepRunsForRun, subscribeToStore } from '@/lib/api';
import { Workflow, StepRun, WorkflowRun } from '@/lib/types';
import StepCard from '@/components/StepCard';
import { Play, ArrowLeft, ShieldAlert, CheckCircle2, Clock, XCircle, Globe, Copy, Check, Lock, Loader2, Sparkles } from 'lucide-react';

export default function WorkflowDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workflowId = params.id as string;
  const { currentUser } = useOrgContext();

  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [stepRuns, setStepRuns] = useState<StepRun[]>([]);
  const [activeRun, setActiveRun] = useState<WorkflowRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const canRun = currentUser.role === 'owner' || currentUser.role === 'editor';
  const canApprove = currentUser.role === 'owner' || currentUser.role === 'editor';

  const loadWorkflowData = async () => {
    setError(null);
    try {
      const data = await getWorkflowById(workflowId, currentUser.orgId);
      setWorkflow(data);

      if (data?.runs && data.runs.length > 0) {
        const latestRun = data.runs[data.runs.length - 1];
        if (!activeRunId) {
          setActiveRunId(latestRun.id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Access Denied: Workflow not accessible in your organization.');
      setWorkflow(null);
    }
  };

  useEffect(() => {
    loadWorkflowData();
    return subscribeToStore(loadWorkflowData);
  }, [workflowId, currentUser]);

  // Live Subscription effect for active run step progress
  useEffect(() => {
    if (!activeRunId) return;

    const syncLiveRuns = () => {
      const liveSteps = getStepRunsForRun(activeRunId);
      setStepRuns(liveSteps);
    };

    syncLiveRuns();
    const unsubscribe = subscribeToStore(syncLiveRuns);
    return () => unsubscribe();
  }, [activeRunId]);

  const handleStartRun = async (triggeredBy = 'manual') => {
    if (!canRun) return;
    setRunning(true);
    setError(null);

    try {
      const res = await triggerRun({
        workflowId,
        orgId: currentUser.orgId,
        userId: currentUser.userId,
        userRole: currentUser.role,
        triggeredBy,
      });

      setActiveRunId(res.run_id);
    } catch (err: any) {
      setError(err.message || 'Failed to trigger run.');
    } finally {
      setRunning(false);
    }
  };

  const handleApproveStep = async (stepRunId: string) => {
    if (!activeRunId || !canApprove) return;
    try {
      await approveStepRun(stepRunId, activeRunId, currentUser.orgId, currentUser.userId, currentUser.role);
    } catch (err: any) {
      setError(err.message || 'Failed to approve step.');
    }
  };

  const copyWebhookUrl = () => {
    const webhookUrl = `${window.location.origin}/api/webhook?workflow_id=${workflowId}`;
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  if (error && !workflow) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center border border-rose-500/30 max-w-2xl mx-auto space-y-6">
        <ShieldAlert className="w-16 h-16 text-rose-400 mx-auto animate-pulse" />
        <div className="space-y-2">
          <h2 className="text-2xl font-extrabold text-white">Cross-Org Isolation Security Check</h2>
          <p className="text-xs text-rose-300 font-mono leading-relaxed p-4 rounded-2xl bg-rose-950/40 border border-rose-500/20">
            {error}
          </p>
        </div>
        <p className="text-xs text-gray-400">
          This proves that Org B users (like Charlie) cannot guess or directly request Org A&apos;s workflow UUIDs.
        </p>
        <button
          onClick={() => router.push('/')}
          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors"
        >
          Return to Org Workflows Dashboard
        </button>
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className="text-center py-20">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-3" />
        <p className="text-xs text-gray-400 font-mono">Loading workflow configuration & active runs...</p>
      </div>
    );
  }

  const latestStepRun = stepRuns.find((sr) => sr.status === 'paused');

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Top Navigation & Controls Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => router.push('/')}
            className="p-2.5 rounded-xl glass-panel border border-white/10 hover:bg-card text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-2xl font-extrabold text-white">{workflow.name}</h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">
                {workflow.steps?.length || 0} Steps
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">{workflow.description}</p>
          </div>
        </div>

        {/* Action Run Button */}
        <div>
          {canRun ? (
            <button
              onClick={() => handleStartRun('manual')}
              disabled={running}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black font-extrabold text-sm shadow-xl shadow-emerald-500/25 transition-all flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-black" />}
              <span>Execute Workflow Run</span>
            </button>
          ) : (
            <div className="px-4 py-2.5 rounded-xl bg-gray-800/80 border border-gray-700 text-gray-400 text-xs flex items-center space-x-2">
              <Lock className="w-4 h-4 text-gray-400" />
              <span>Viewer Role (Run Button Hidden)</span>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Trigger Integrations Box (Manual + Webhook Endpoint) */}
      <div className="glass-panel p-5 rounded-3xl border border-white/10 space-y-3 bg-gradient-to-r from-blue-950/20 to-indigo-950/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs font-bold text-blue-400 uppercase tracking-wider">
            <Globe className="w-4 h-4 text-blue-400" />
            <span>Inbound Webhook Trigger (Auto-Start Without Button Click)</span>
          </div>

          <button
            onClick={() => handleStartRun('webhook')}
            disabled={!canRun}
            className="text-xs px-3 py-1.5 rounded-xl bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 border border-blue-500/40 font-mono transition-all flex items-center space-x-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>Simulate Webhook Trigger</span>
          </button>
        </div>

        <div className="flex items-center space-x-2 bg-card/80 p-2.5 rounded-xl border border-white/10 text-xs font-mono text-gray-300">
          <span className="text-gray-500 shrink-0">POST</span>
          <span className="truncate flex-1 text-blue-300">
            {typeof window !== 'undefined' ? `${window.location.origin}/api/webhook?workflow_id=${workflowId}` : `/api/webhook?workflow_id=${workflowId}`}
          </span>
          <button
            onClick={copyWebhookUrl}
            className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors shrink-0"
          >
            {copiedWebhook ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Approval Gate Banner (When Paused) */}
      {latestStepRun && (
        <div className="glass-panel p-6 rounded-3xl border border-amber-500/40 bg-amber-500/10 glow-amber flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6 text-amber-400 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-amber-200">Execution Paused at Approval Gate</h3>
              <p className="text-xs text-amber-300/80">
                Step {latestStepRun.step_order} paused mid-run. Requires manual approval from an Owner or Editor in {currentUser.orgName}.
              </p>
            </div>
          </div>

          {canApprove ? (
            <button
              onClick={() => handleApproveStep(latestStepRun.id)}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-extrabold text-xs shadow-xl shadow-amber-500/20 transition-all flex items-center space-x-2 shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-black" />
              <span>Approve & Resume Workflow</span>
            </button>
          ) : (
            <div className="px-4 py-2 rounded-xl bg-gray-800/80 border border-gray-700 text-gray-400 text-xs font-mono">
              Viewers Cannot Approve
            </div>
          )}
        </div>
      )}

      {/* Steps Execution Canvas */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">Live Step-by-Step Execution</h3>
          {activeRunId && (
            <span className="text-xs font-mono text-gray-400 bg-card px-3 py-1 rounded-full border border-white/10">
              Active Run ID: {activeRunId}
            </span>
          )}
        </div>

        <div className="space-y-4">
          {workflow.steps?.map((step) => {
            const stepRun = stepRuns.find((sr) => sr.step_id === step.id);
            return (
              <StepCard
                key={step.id}
                step={step}
                stepRun={stepRun}
                onApproveClick={handleApproveStep}
                canApprove={canApprove}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
