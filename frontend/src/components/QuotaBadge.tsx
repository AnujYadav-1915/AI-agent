'use client';

import React, { useEffect, useState } from 'react';
import { getOrganization, subscribeToStore } from '@/lib/api';
import { Organization } from '@/lib/types';
import { Activity, AlertCircle } from 'lucide-react';

export default function QuotaBadge({ orgId }: { orgId: string }) {
  const [org, setOrg] = useState<Organization | null>(null);

  const fetchOrg = async () => {
    const data = await getOrganization(orgId);
    setOrg(data);
  };

  useEffect(() => {
    fetchOrg();
    return subscribeToStore(fetchOrg);
  }, [orgId]);

  if (!org) return null;

  const percentage = Math.min(100, Math.round((org.quota_used / org.quota_allowed) * 100));
  const isFull = percentage >= 100;

  return (
    <div className="hidden lg:flex items-center space-x-3 glass-panel px-3 py-1.5 rounded-xl border border-border/60 text-xs">
      <div className="flex items-center space-x-1.5 text-gray-300 font-medium">
        <Activity className={`w-3.5 h-3.5 ${isFull ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`} />
        <span>Quota:</span>
        <span className="font-mono text-white">
          {org.quota_used} / {org.quota_allowed}
        </span>
      </div>

      <div className="w-20 bg-gray-800 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full transition-all duration-500 rounded-full ${
            isFull ? 'bg-rose-500' : percentage > 80 ? 'bg-amber-400' : 'bg-gradient-to-r from-blue-500 to-indigo-500'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {isFull && (
        <span className="text-[10px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded border border-rose-500/30 font-semibold flex items-center space-x-1">
          <AlertCircle className="w-3 h-3" />
          <span>Exhausted</span>
        </span>
      )}
    </div>
  );
}
