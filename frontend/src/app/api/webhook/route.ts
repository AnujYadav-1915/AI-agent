import { NextRequest, NextResponse } from 'next/server';
import { triggerRun } from '@/lib/api';

export async function POST(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const workflowId = searchParams.get('workflow_id') || 'a1111111-1111-1111-1111-111111111111';

    const result = await triggerRun({
      workflowId,
      orgId: 'a0000000-0000-0000-0000-00000000000a',
      userId: '11111111-1111-1111-1111-111111111111',
      userRole: 'owner',
      triggeredBy: 'webhook',
    });

    return NextResponse.json({
      success: true,
      trigger: 'webhook',
      run_id: result.run_id,
      status: result.status,
      message: 'Inbound Webhook execution started automatically.',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message || 'Webhook trigger error' }, { status: 400 });
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
