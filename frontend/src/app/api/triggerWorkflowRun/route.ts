import { NextRequest, NextResponse } from 'next/server';
import { triggerRun } from '@/lib/api';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { workflow_id, triggered_by } = body.input || body;
    const triggeredBy = triggered_by || 'manual';
    const userId = req.headers.get('x-hasura-user-id') || '11111111-1111-1111-1111-111111111111';
    const userRole = req.headers.get('x-hasura-role') || 'owner';
    const orgId = req.headers.get('x-hasura-org-id') || 'a0000000-0000-0000-0000-00000000000a';

    const result = await triggerRun({
      workflowId: workflow_id,
      orgId,
      userId,
      userRole,
      triggeredBy,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ message: err.message || 'Error triggering run' }, { status: 400 });
  }
}
