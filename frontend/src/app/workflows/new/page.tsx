'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useOrgContext } from '@/lib/orgContext';
import { saveWorkflow } from '@/lib/api';
import { StepType, WorkflowStep } from '@/lib/types';
import { Zap, Plus, Trash2, ArrowLeft, Bot, Globe, Database, Bell, GitFork, ShieldAlert, Save, ShieldX } from 'lucide-react';

const STEP_TYPES: Array<{ type: StepType; label: string; description: string; ownerOnly?: boolean }> = [
  { type: 'llm_call', label: 'LLM Agent Call', description: 'Calls real Gemini / OpenRouter API with prompt context.' },
  { type: 'http_request', label: 'HTTP API Request', description: 'Generic REST API request with automatic exponential retries.' },
  { type: 'conditional_branch', label: 'Conditional Logic', description: 'Branch execution based on output from prior step.' },
  { type: 'approval_gate', label: 'Approval Gate', description: 'Pauses workflow run until an Owner/Editor approves.' },
  { type: 'db_write', label: 'Database Write', description: 'Saves payload result into database output table.', ownerOnly: true },
  { type: 'notify', label: 'Event Alert Notification', description: 'Triggers external Slack / Email notification alert.', ownerOnly: true },
];

export default function NewWorkflowPage() {
  const router = useRouter();
  const { currentUser } = useOrgContext();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState<WorkflowStep[]>([
    {
      id: 'step-init-1',
      step_order: 1,
      name: 'Analyze Review with LLM',
      type: 'llm_call',
      config: { prompt: 'Analyze sentiment for customer input: {{input}}', model: 'gemini-1.5-flash' },
    },
    {
      id: 'step-init-2',
      step_order: 2,
      name: 'Fetch Customer Metadata',
      type: 'http_request',
      config: { url: 'https://httpbin.org/json', method: 'GET' },
    },
    {
      id: 'step-init-3',
      step_order: 3,
      name: 'Human Approval Gate',
      type: 'approval_gate',
      config: { required_role: 'editor' },
    },
  ]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canEdit = currentUser.role === 'owner' || currentUser.role === 'editor';

  const addStep = (type: StepType) => {
    const newStep: WorkflowStep = {
      id: `step-${Date.now()}`,
      step_order: steps.length + 1,
      name: `New ${type.replace('_', ' ')} Step`,
      type,
      config:
        type === 'llm_call'
          ? { prompt: 'Process prompt input: {{input}}', model: 'gemini-1.5-flash' }
          : type === 'http_request'
          ? { url: 'https://httpbin.org/json', method: 'GET' }
          : type === 'conditional_branch'
          ? { condition_key: 'result', expected_value: 'APPROVED' }
          : type === 'approval_gate'
          ? { required_role: 'editor' }
          : type === 'db_write'
          ? { table: 'workflow_outputs' }
          : { channel: 'general-alerts' },
    };
    setSteps([...steps, newStep]);
  };

  const removeStep = (index: number) => {
    const updated = steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, step_order: i + 1 }));
    setSteps(updated);
  };

  const updateStep = (index: number, fields: Partial<WorkflowStep>) => {
    const updated = [...steps];
    updated[index] = { ...updated[index], ...fields };
    setSteps(updated);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a workflow name');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const saved = await saveWorkflow(
        {
          name,
          description,
          steps,
          triggers: [
            { id: `trig-m-${Date.now()}`, trigger_type: 'manual', config: {} },
            { id: `trig-w-${Date.now()}`, trigger_type: 'webhook', config: { secret: 'auto-generated-secret' } },
          ],
        },
        currentUser.orgId,
        currentUser.role
      );

      router.push(`/workflows/${saved.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to save workflow');
    } finally {
      setSaving(false);
    }
  };

  if (!canEdit) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center border border-rose-500/20 max-w-xl mx-auto space-y-4">
        <ShieldX className="w-12 h-12 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">Access Denied: Viewer Role</h2>
        <p className="text-xs text-gray-400">
          Your current persona <span className="font-bold text-white">{currentUser.name}</span> has <span className="uppercase font-mono text-amber-300">viewer</span> role in {currentUser.orgName}.
          Viewers are not authorized to create or edit workflows.
        </p>
        <button onClick={() => router.push('/')} className="px-4 py-2 rounded-xl bg-gray-800 text-xs text-white">
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="p-2.5 rounded-xl glass-panel border border-white/10 hover:bg-card text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">Workflow Builder</h1>
            <p className="text-xs text-gray-400 font-mono">Organization: {currentUser.orgName}</p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold text-sm shadow-xl shadow-blue-500/20 transition-all flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save & Deploy Workflow'}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Metadata Card */}
      <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider text-gray-400">Workflow Metadata</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Workflow Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Customer Support AI Classifier & Approval Gate"
              className="w-full px-4 py-2.5 rounded-xl bg-card border border-white/10 text-white text-sm focus:outline-none focus:border-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the pipeline execution flow"
              className="w-full px-4 py-2.5 rounded-xl bg-card border border-white/10 text-white text-sm focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Steps Canvas */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center space-x-2">
            <Zap className="w-5 h-5 text-blue-400" />
            <span>Execution Steps ({steps.length})</span>
          </h3>
        </div>

        <div className="space-y-4">
          {steps.map((step, idx) => (
            <div key={step.id} className="glass-panel rounded-2xl p-5 border border-white/10 space-y-4 relative">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-400 font-mono text-xs flex items-center justify-center font-bold border border-blue-500/20">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={step.name}
                    onChange={(e) => updateStep(idx, { name: e.target.value })}
                    className="bg-transparent text-white font-semibold text-base focus:outline-none border-b border-transparent hover:border-white/20 focus:border-blue-500 px-1"
                  />
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 font-mono text-gray-300 uppercase">
                    {step.type.replace('_', ' ')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  className="p-1.5 text-gray-500 hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Step Parameters Configuration */}
              <div className="pt-3 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {step.type === 'llm_call' && (
                  <>
                    <div className="col-span-2">
                      <label className="block text-gray-400 mb-1">Prompt Template</label>
                      <input
                        type="text"
                        value={step.config.prompt || ''}
                        onChange={(e) => updateStep(idx, { config: { ...step.config, prompt: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-card border border-white/10 text-white font-mono"
                      />
                    </div>
                  </>
                )}

                {step.type === 'http_request' && (
                  <>
                    <div>
                      <label className="block text-gray-400 mb-1">Endpoint URL</label>
                      <input
                        type="text"
                        value={step.config.url || ''}
                        onChange={(e) => updateStep(idx, { config: { ...step.config, url: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-card border border-white/10 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-400 mb-1">Method</label>
                      <select
                        value={step.config.method || 'GET'}
                        onChange={(e) => updateStep(idx, { config: { ...step.config, method: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-card border border-white/10 text-white"
                      >
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                      </select>
                    </div>
                  </>
                )}

                {step.type === 'conditional_branch' && (
                  <>
                    <div>
                      <label className="block text-gray-400 mb-1">Condition Field Key</label>
                      <input
                        type="text"
                        value={step.config.condition_key || 'result'}
                        onChange={(e) => updateStep(idx, { config: { ...step.config, condition_key: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-card border border-white/10 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-400 mb-1">Expected Match Value</label>
                      <input
                        type="text"
                        value={step.config.expected_value || 'APPROVED'}
                        onChange={(e) => updateStep(idx, { config: { ...step.config, expected_value: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-card border border-white/10 text-white font-mono"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add Step Selector palette */}
        <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-3">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Add Step to Pipeline</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {STEP_TYPES.map((st) => (
              <button
                key={st.type}
                type="button"
                onClick={() => addStep(st.type)}
                className="p-3.5 rounded-2xl glass-panel-hover border border-white/10 text-left transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-xs text-white group-hover:text-blue-400">{st.label}</span>
                  <Plus className="w-4 h-4 text-gray-500 group-hover:text-blue-400" />
                </div>
                <p className="text-[10px] text-gray-400 line-clamp-2 leading-relaxed">{st.description}</p>
                {st.ownerOnly && (
                  <span className="mt-2 inline-block text-[9px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30">
                    Owner Only
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
