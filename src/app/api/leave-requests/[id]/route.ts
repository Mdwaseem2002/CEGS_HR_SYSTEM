// src/app/api/leave-requests/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import LeaveRequest from '@/models/LeaveRequest';
import { verifyAuth } from '@/lib/auth-middleware';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await verifyAuth(request);
    if (!authResult.success || authResult.user?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Unauthorized - Admin access required' },
        { status: 401 }
      );
    }

    await connectDB();
    const updateData = await request.json();

    // Only allow updating status and isPaid fields
    const allowedUpdates: any = {};
    if (updateData.status) allowedUpdates.status = updateData.status;
    if (updateData.isPaid !== undefined) allowedUpdates.isPaid = updateData.isPaid;

    const leaveRequest = await LeaveRequest.findByIdAndUpdate(
      params.id,
      allowedUpdates,
      { new: true, runValidators: true }
    );

    if (!leaveRequest) {
      return NextResponse.json(
        { success: false, message: 'Leave request not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: leaveRequest });
  } catch (error) {
    console.error('Update leave request error:', error);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await verifyAuth(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    // Admin can delete any, employee can only delete their own pending requests
    const query: any = { _id: params.id };
    if (authResult.user?.role !== 'admin') {
      query.employeeId = authResult.user?.id;
      query.status = 'pending';
    }

    const leaveRequest = await LeaveRequest.findOneAndDelete(query);

    if (!leaveRequest) {
      return NextResponse.json(
        { success: false, message: 'Leave request not found or cannot be deleted' },
        { status: 404 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Leave request deleted successfully' 
    });
  } catch (error) {
    console.error('Delete leave request error:', error);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
}