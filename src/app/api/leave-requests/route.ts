// src/app/api/leave-requests/route.ts
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import LeaveRequest from '@/models/LeaveRequest';
import { verifyAuth } from '@/lib/auth-middleware';

export async function GET(request: NextRequest) {
  try {
    const authResult = await verifyAuth(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    // If admin, get all leave requests. If employee, get only their own
    const query = authResult.user?.role === 'admin' 
      ? {} 
      : { employeeId: authResult.user?.id };

    const leaveRequests = await LeaveRequest.find(query).sort({ appliedDate: -1, createdAt: -1 });
    
    return NextResponse.json({ success: true, data: leaveRequests });
  } catch (error) {
    console.error('Get leave requests error:', error);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await verifyAuth(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();
    const leaveData = await request.json();

    // Add employeeId and employeeName from authenticated user
    leaveData.employeeId = authResult.user?.id;
    leaveData.employeeName = authResult.user?.name;
    leaveData.appliedDate = new Date().toISOString().split('T')[0];
    leaveData.status = 'pending';
    leaveData.isPaid = false;

    const leaveRequest = new LeaveRequest(leaveData);
    await leaveRequest.save();

    return NextResponse.json({ success: true, data: leaveRequest });
  } catch (error: any) {
    console.error('Create leave request error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Server error' },
      { status: 500 }
    );
  }
}