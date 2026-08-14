import type { Metadata } from 'next';
import '@/styles/globals.css';
import { OrgProvider } from '@/lib/orgContext';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'AgentFlow — AI Agent Workflow Builder',
  description: 'Multi-tenant workflow engine for chaining AI agent steps with Hasura GraphQL & Nhost.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#080b11] text-gray-100 antialiased min-h-screen flex flex-col">
        <OrgProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </main>
          <footer className="glass-panel border-t border-border/40 py-4 text-center text-xs text-gray-400 mt-12">
            <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
              <span>AgentFlow &copy; 2026 — Nhost + Hasura + GraphQL Full-Stack Engine</span>
              <span className="font-mono text-gray-400">Two-Layer Security Architecture Enforced</span>
            </div>
          </footer>
        </OrgProvider>
      </body>
    </html>
  );
}
