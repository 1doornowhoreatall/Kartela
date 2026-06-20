import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'kartela-frontend',
    timestamp: new Date().toISOString(),
  });
}
