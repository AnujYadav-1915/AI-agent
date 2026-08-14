'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserSession } from './types';

export const PRESET_USERS: UserSession[] = [
  {
    userId: '11111111-1111-1111-1111-111111111111',
    name: 'Alice Vance',
    email: 'alice@acme.ai',
    orgId: 'a0000000-0000-0000-0000-00000000000a',
    orgName: 'Acme AI Corp (Org A)',
    role: 'owner',
  },
  {
    userId: '22222222-2222-2222-2222-222222222222',
    name: 'Bob Miller',
    email: 'bob@acme.ai',
    orgId: 'a0000000-0000-0000-0000-00000000000a',
    orgName: 'Acme AI Corp (Org A)',
    role: 'editor',
  },
  {
    userId: '44444444-4444-4444-4444-444444444444',
    name: 'Dave Specter',
    email: 'dave@acme.ai',
    orgId: 'a0000000-0000-0000-0000-00000000000a',
    orgName: 'Acme AI Corp (Org A)',
    role: 'viewer',
  },
  {
    userId: '33333333-3333-3333-3333-333333333333',
    name: 'Charlie Stark',
    email: 'charlie@stark.com',
    orgId: 'b0000000-0000-0000-0000-00000000000b',
    orgName: 'Stark Industries (Org B)',
    role: 'owner',
  },
];

interface OrgContextType {
  currentUser: UserSession;
  setCurrentUser: (user: UserSession) => void;
  switchUserById: (userId: string) => void;
}

const OrgContext = createContext<OrgContextType | undefined>(undefined);

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<UserSession>(PRESET_USERS[0]);

  const switchUserById = (userId: string) => {
    const found = PRESET_USERS.find((u) => u.userId === userId);
    if (found) setCurrentUser(found);
  };

  return (
    <OrgContext.Provider value={{ currentUser, setCurrentUser, switchUserById }}>
      {children}
    </OrgContext.Provider>
  );
}

export function useOrgContext() {
  const ctx = useContext(OrgContext);
  if (!ctx) {
    throw new Error('useOrgContext must be used within an OrgProvider');
  }
  return ctx;
}
