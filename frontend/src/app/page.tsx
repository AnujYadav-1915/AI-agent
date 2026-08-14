'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOrgContext } from '@/lib/orgContext';
import { getWorkflows, subscribeToStore } from '@/lib/api';
import { Workflow } from '@/lib/types';
import { Zap, Plus, Layers, ShieldCheck, ArrowRight, Play, Eye, Lock } from 'lucide-react';

export default function DashboardPage() {
  const { currentUser } = useOrgContext();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWorkflows = async () => {
    setLoading(true);
    try {
      const data = await getWorkflows(currentUser.orgId, currentUser.userId);
      setWorkflows(data);
    } catch (err) {
      console.error('Failed to load workflows:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflows();
    return subscribeToStore(loadWorkflows);
  }, [currentUser]);

  const canCreate = currentUser.role === 'owner' || currentUser.role === 'editor';

  return (
    <div className="space-y-8">
      {/* Top Banner Header */}
      <div className="glass-panel rounded-3xl p-8 border border-border/80 relative overflow-hidden bg-gradient-to-r from-blue-950/20 via-indigo-950/20 to-purple-950/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span>Airtight Multi-Tenant Sandbox Active</span>
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight sm:text-4xl">
              AI Agent Workflows
            </h1>
            <p className="text-gray-400 text-sm leading-relaxed">
              Chain LLM agent calls, external APIs, conditional logic, and human approval gates. Controlled by two distinct security permission layers.
            </p>
          </div>

          <div>
            {canCreate ? (
              <Link
                href="/workflows/new"
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-semibold text-sm shadow-xl shadow-blue-500/25 transition-all flex items-center space-x-2 group"
              >
                <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
                <span>Build New Workflow</span>
              </Link>
            ) : (
              <div className="px-4 py-2.5 rounded-xl bg-gray-800/80 border border-gray-700 text-gray-400 text-xs flex items-center space-x-2">
                <Lock className="w-4 h-4 text-gray-400" />
                <span>Viewer Role (Read Only)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Security Isolation Notice */}
      <div className="glass-panel p-4 rounded-2xl border border-amber-500/20 bg-amber-500/5 text-xs text-amber-300 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shrink-0" />
          <div>
            <span className="font-bold text-amber-200">Cross-Org Security Verification:</span> You are currently viewing workflows scoped to{' '}
            <span className="font-semibold underline text-white">{currentUser.orgName}</span> as <span className="uppercase font-mono font-bold text-amber-300">{currentUser.role}</span>.
            Switch persona to Charlie (Stark Industries - Org B) to test that Org A workflows are strictly inaccessible.
          </div>
        </div>
      </div>

      {/* Workflows Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Layers className="w-5 h-5 text-blue-400" />
            <span>Active Workflows ({workflows.length})</span>
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="glass-panel rounded-2xl p-6 h-48 animate-pulse bg-gray-900/50" />
            ))}
          </div>
        ) : workflows.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center border border-white/5 space-y-4">
            <Zap className="w-12 h-12 text-gray-600 mx-auto" />
            <h3 className="text-lg font-semibold text-white">No Workflows Found in {currentUser.orgName}</h3>
            <p className="text-xs text-gray-400 max-w-md mx-auto">
              This organization does not have any active workflows created yet. Click below to create your first multi-step AI pipeline.
            </p>
            {canCreate && (
              <Link
                href="/workflows/new"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-medium text-xs hover:bg-blue-500 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create Workflow</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {workflows.map((wf) => (
              <div key={wf.id} className="glass-panel glass-panel-hover rounded-2xl p-6 border border-white/10 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-mono text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-lg border border-blue-500/20 font-semibold">
                      {wf.steps?.length || 0} Step Engine
                    </span>
                    <span className="text-[11px] text-gray-400 font-mono">
                      Created: {new Date(wf.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white leading-snug">{wf.name}</h3>
                  <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">{wf.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs text-gray-400 font-mono">
                    <span>Triggers:</span>
                    <span className="text-gray-300 capitalize">{wf.triggers?.map((t) => t.trigger_type).join(', ') || 'manual'}</span>
                  </div>

                  <Link
                    href={`/workflows/${wf.id}`}
                    className="px-4 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-xs font-semibold border border-blue-500/30 transition-all flex items-center space-x-1.5"
                  >
                    <span>Inspect & Run</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
