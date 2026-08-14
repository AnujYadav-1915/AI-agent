'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useOrgContext, PRESET_USERS } from '@/lib/orgContext';
import { Workflow, Shield, Zap, UserCheck, Layers, PieChart } from 'lucide-react';
import QuotaBadge from './QuotaBadge';

export default function Navbar() {
  const pathname = usePathname();
  const { currentUser, switchUserById } = useOrgContext();

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-border/60 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div className="flex items-center space-x-3">
            <Link href="/" className="flex items-center space-x-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
                <Zap className="w-5 h-5 text-white fill-white/20" />
              </div>
              <div>
                <span className="font-bold text-lg text-white tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                  AgentFlow
                </span>
                <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 font-mono border border-blue-500/20">
                  v1.0
                </span>
              </div>
            </Link>

            {/* Navigation links */}
            <nav className="hidden md:flex space-x-1 ml-8">
              <Link
                href="/"
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${
                  pathname === '/' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'text-gray-400 hover:text-white hover:bg-card/50'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Workflows</span>
              </Link>

              <Link
                href="/workflows/new"
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${
                  pathname === '/workflows/new' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'text-gray-400 hover:text-white hover:bg-card/50'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>Builder</span>
              </Link>

              <Link
                href="/analytics"
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${
                  pathname === '/analytics' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'text-gray-400 hover:text-white hover:bg-card/50'
                }`}
              >
                <PieChart className="w-4 h-4" />
                <span>Usage & Quota</span>
              </Link>
            </nav>
          </div>

          {/* Right side: Quota Indicator & Persona Switcher */}
          <div className="flex items-center space-x-4">
            <QuotaBadge orgId={currentUser.orgId} />

            {/* User Persona Switcher */}
            <div className="flex items-center space-x-2 glass-panel px-3 py-1.5 rounded-xl border-border/80">
              <UserCheck className="w-4 h-4 text-blue-400" />
              <div className="text-left">
                <select
                  value={currentUser.userId}
                  onChange={(e) => switchUserById(e.target.value)}
                  className="bg-transparent text-xs text-white font-medium focus:outline-none cursor-pointer pr-1"
                >
                  {PRESET_USERS.map((u) => (
                    <option key={u.userId} value={u.userId} className="bg-card text-white">
                      {u.name} ({u.orgName.split(' ')[0]} - {u.role.toUpperCase()})
                    </option>
                  ))}
                </select>
                <div className="text-[10px] text-gray-400 font-mono flex items-center space-x-1">
                  <span>Role:</span>
                  <span className={`capitalize font-semibold ${
                    currentUser.role === 'owner' ? 'text-amber-400' : currentUser.role === 'editor' ? 'text-blue-400' : 'text-gray-400'
                  }`}>
                    {currentUser.role}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
