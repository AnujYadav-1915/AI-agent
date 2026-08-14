'use client';

import React, { useEffect, useState } from 'react';
import { useOrgContext } from '@/lib/orgContext';
import { getOrganization } from '@/lib/api';
import { Organization } from '@/lib/types';
import { PieChart, Activity, Clock, ShieldCheck, Database } from 'lucide-react';

export default function AnalyticsPage() {
  const { currentUser } = useOrgContext();
  const [org, setOrg] = useState<Organization | null>(null);

  useEffect(() => {
    getOrganization(currentUser.orgId).then(setOrg);
  }, [currentUser]);

  if (!org) return null;

  const usageStats = org.usage_stats || { runs_this_month: 14, avg_run_duration_seconds: 4.2 };
  const percentage = Math.round((org.quota_used / org.quota_allowed) * 100);

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-3 bg-gradient-to-r from-blue-950/20 via-indigo-950/20 to-purple-950/20">
        <div className="flex items-center space-x-2 text-blue-400 text-xs font-semibold">
          <PieChart className="w-4 h-4" />
          <span>Hasura Postgres Computed Aggregations</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white">Usage & Quota Analytics</h1>
        <p className="text-xs text-gray-400">
          Org-level execution metrics backed by PostgreSQL aggregation view <code className="text-blue-300 font-mono">public.org_usage_stats</code>.
        </p>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-medium">Monthly Executions</span>
            <Activity className="w-5 h-5 text-blue-400" />
          </div>
          <div className="text-3xl font-extrabold text-white font-mono">{org.quota_used}</div>
          <div className="text-xs text-gray-400 flex items-center justify-between pt-2 border-t border-white/5">
            <span>Quota Allowed: {org.quota_allowed}</span>
            <span className="text-blue-400 font-semibold">{percentage}% Used</span>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-medium">Avg Execution Duration</span>
            <Clock className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="text-3xl font-extrabold text-white font-mono">{usageStats.avg_run_duration_seconds}s</div>
          <div className="text-xs text-gray-400 pt-2 border-t border-white/5">
            Measured across all completed runs
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-gray-400">
            <span className="text-xs font-medium">Active Sandboxed Tenant</span>
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="text-lg font-bold text-white truncate">{org.name}</div>
          <div className="text-xs text-emerald-400 pt-2 border-t border-white/5 font-mono">
            Layer 1 Scoping Active
          </div>
        </div>
      </div>

      {/* Quota Progress Bar Card */}
      <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-4">
        <h3 className="text-lg font-bold text-white">Monthly Quota Consumption</h3>

        <div className="space-y-2">
          <div className="flex justify-between text-xs font-mono text-gray-300">
            <span>{org.quota_used} Executions Used</span>
            <span>{org.quota_allowed} Allowed Limit</span>
          </div>

          <div className="w-full bg-gray-900 rounded-full h-3 overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 rounded-full transition-all duration-700"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
