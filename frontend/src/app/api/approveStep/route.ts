import { NextRequest, NextResponse } from 'next/server';
import { approveStepRun } from '@/lib/api';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { step_run_id, run_id } = body.input || body;
    const userId = req.headers.get('x-hasura-user-id') || '11111111-1111-1111-1111-111111111111';
    const userRole = req.headers.get('x-hasura-role') || 'owner';
    const orgId = req.headers.get('x-hasura-org-id') || 'a0000000-0000-0000-0000-00000000000a';

    const result = await approveStepRun(step_run_id, run_id, orgId, userId, userRole);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message || 'Error approving step' }, { status: 400 });
  }
}
