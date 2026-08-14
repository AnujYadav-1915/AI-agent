'use client';

import React from 'react';
import { WorkflowStep, StepRun } from '@/lib/types';
import { Bot, Globe, Database, Bell, GitFork, ShieldAlert, CheckCircle2, XCircle, Clock, Loader2, PlayCircle } from 'lucide-react';

interface StepCardProps {
  step: WorkflowStep;
  stepRun?: StepRun;
  onApproveClick?: (stepRunId: string) => void;
  canApprove?: boolean;
}

const STEP_ICONS: Record<string, React.ReactNode> = {
  llm_call: <Bot className="w-5 h-5 text-purple-400" />,
  http_request: <Globe className="w-5 h-5 text-blue-400" />,
  db_write: <Database className="w-5 h-5 text-amber-400" />,
  notify: <Bell className="w-5 h-5 text-emerald-400" />,
  conditional_branch: <GitFork className="w-5 h-5 text-indigo-400" />,
  approval_gate: <ShieldAlert className="w-5 h-5 text-rose-400" />,
};

const STEP_COLORS: Record<string, string> = {
  llm_call: 'border-purple-500/30 bg-purple-950/10',
  http_request: 'border-blue-500/30 bg-blue-950/10',
  db_write: 'border-amber-500/30 bg-amber-950/10',
  notify: 'border-emerald-500/30 bg-emerald-950/10',
  conditional_branch: 'border-indigo-500/30 bg-indigo-950/10',
  approval_gate: 'border-rose-500/30 bg-rose-950/10',
};

export default function StepCard({ step, stepRun, onApproveClick, canApprove = false }: StepCardProps) {
  const isOwnerOnly = ['db_write', 'notify'].includes(step.type);
  const isApprovalGate = step.type === 'approval_gate';

  const status = stepRun?.status || 'pending';

  return (
    <div
      className={`glass-panel rounded-2xl p-5 border transition-all duration-300 relative ${STEP_COLORS[step.type]} ${
        status === 'running'
          ? 'ring-2 ring-blue-500 glow-blue animate-pulse-ring'
          : status === 'paused'
          ? 'ring-2 ring-amber-500 glow-amber'
          : status === 'completed'
          ? 'border-emerald-500/40'
          : status === 'failed'
          ? 'border-rose-500/50 bg-rose-950/20'
          : 'opacity-90'
      }`}
    >
      {/* Header & Step Number */}
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-card border border-white/10 flex items-center justify-center shadow-inner">
            {STEP_ICONS[step.type]}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono font-bold text-gray-400">Step {step.step_order}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 font-mono text-gray-300 uppercase tracking-wider border border-white/10">
                {step.type.replace('_', ' ')}
              </span>
              {isOwnerOnly && (
                <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30 font-semibold">
                  Owner Only (L2)
                </span>
              )}
            </div>
            <h4 className="text-base font-semibold text-white mt-1">{step.name}</h4>
          </div>
        </div>

        {/* Status Indicator */}
        <div className="flex items-center space-x-2">
          {status === 'running' && (
            <span className="flex items-center space-x-1.5 text-xs text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/30">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Executing...</span>
            </span>
          )}

          {status === 'paused' && (
            <span className="flex items-center space-x-1.5 text-xs text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/30 font-semibold animate-pulse">
              <Clock className="w-3.5 h-3.5" />
              <span>Paused (Awaiting Approval)</span>
            </span>
          )}

          {status === 'completed' && (
            <span className="flex items-center space-x-1.5 text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-full border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Passed</span>
            </span>
          )}

          {status === 'failed' && (
            <span className="flex items-center space-x-1.5 text-xs text-rose-400 bg-rose-500/10 px-2 py-1 rounded-full border border-rose-500/30">
              <XCircle className="w-3.5 h-3.5" />
              <span>Failed</span>
            </span>
          )}

          {status === 'pending' && (
            <span className="text-xs text-gray-500 bg-gray-800/50 px-2.5 py-1 rounded-full border border-gray-700">
              Pending
            </span>
          )}
        </div>
      </div>

      {/* Step Config Summary */}
      <div className="mt-4 pt-3 border-t border-white/5 text-xs text-gray-400 font-mono space-y-1">
        {step.type === 'llm_call' && (
          <div>
            <span className="text-gray-500">Prompt:</span> &quot;{step.config.prompt}&quot;
          </div>
        )}
        {step.type === 'http_request' && (
          <div>
            <span className="text-gray-500">URL:</span> {step.config.method || 'GET'} {step.config.url}
          </div>
        )}
        {step.type === 'conditional_branch' && (
          <div>
            <span className="text-gray-500">Check:</span> {step.config.condition_key} contains &quot;{step.config.expected_value}&quot;
          </div>
        )}
        {step.type === 'approval_gate' && (
          <div>
            <span className="text-amber-400">Gate Policy:</span> Pauses run until an Owner/Editor in this org approves execution.
          </div>
        )}
      </div>

      {/* Live Step Output / Error Container */}
      {stepRun && (stepRun.output || stepRun.error) && (
        <div className="mt-4 p-3 rounded-xl bg-card/90 border border-white/10 text-xs font-mono overflow-x-auto">
          {stepRun.error ? (
            <div className="text-rose-400 flex items-start space-x-2">
              <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
              <div>
                <span className="font-bold">Error Trace:</span> {stepRun.error}
              </div>
            </div>
          ) : (
            <div className="space-y-1 text-gray-300">
              <div className="text-emerald-400 font-semibold text-[11px] uppercase tracking-wider mb-1 flex items-center justify-between">
                <span>Output Result Payload</span>
                {stepRun.attempt_count > 1 && <span className="text-gray-400 font-normal">Attempts: {stepRun.attempt_count}</span>}
              </div>
              <pre className="text-gray-300 leading-relaxed max-h-36 overflow-y-auto font-mono text-[11px]">
                {JSON.stringify(stepRun.output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Paused Approval Gate Actions */}
      {status === 'paused' && isApprovalGate && (
        <div className="mt-4 pt-3 border-t border-amber-500/30 flex items-center justify-between bg-amber-500/10 p-3.5 rounded-xl border border-amber-500/20">
          <div className="text-xs text-amber-200">
            <span className="font-semibold block text-amber-300">Action Required:</span>
            {canApprove
              ? 'You are authorized to approve and resume this workflow run.'
              : 'Viewers cannot approve step gates. Log in as an Owner or Editor in this Org.'}
          </div>

          {canApprove ? (
            <button
              onClick={() => stepRun && onApproveClick && onApproveClick(stepRun.id)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold text-xs shadow-lg shadow-amber-500/20 transition-all flex items-center space-x-2 shrink-0 cursor-pointer"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Approve & Resume</span>
            </button>
          ) : (
            <span className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-400 text-xs font-mono border border-gray-700">
              Approval Restricted
            </span>
          )}
        </div>
      )}
    </div>
  );
}
