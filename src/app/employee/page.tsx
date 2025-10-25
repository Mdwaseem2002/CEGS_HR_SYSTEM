// src/app/employee/page.tsx
'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';

interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  position?: string;
}

interface AttendanceRecord {
  _id: string;
  date: string;
  loginTime: string;
  logoutTime?: string;
  totalHours?: number;
  isLate: boolean;
}

interface LeaveRequest {
  _id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  status: string;
  isPaid?: boolean;
}

export default function EmployeeDashboard() {
  const router = useRouter();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  const [recentLeaves, setRecentLeaves] = useState<LeaveRequest[]>([]);
  const [weeklyAttendance, setWeeklyAttendance] = useState<AttendanceRecord[]>([]);

  useEffect(() => {
    console.log('[EmployeePage] Component mounted');
    loadData();
    
    // Update current time every second
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('hrms_token');
      
      if (!token) {
        console.log('[EmployeePage] No token found');
        router.push('/login?type=employee');
        return;
      }

      // Verify token and get user info
      const verifyResponse = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      const verifyData = await verifyResponse.json();

      if (!verifyData.success || !verifyData.user) {
        console.log('[EmployeePage] Token verification failed');
        router.push('/login?type=employee');
        return;
      }

      setUserInfo(verifyData.user);
      
      // Load employee attendance and leave data
      await Promise.all([
        loadAttendanceData(verifyData.user.id, token),
        loadLeaveData(verifyData.user.id, token)
      ]);

    } catch (error) {
      console.error('[EmployeePage] Error loading data:', error);
      router.push('/login?type=employee');
    } finally {
      setLoading(false);
    }
  };

  const loadAttendanceData = async (employeeId: string, token: string) => {
    try {
      const response = await fetch(`/api/attendance?employeeId=${employeeId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          const records = data.data;
          
          // Find today's attendance
          const today = new Date().toISOString().split('T')[0];
          const todayRecord = records.find((r: AttendanceRecord) => r.date === today);
          setTodayAttendance(todayRecord || null);
          
          // Get last 7 days
          const oneWeekAgo = new Date();
          oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
          const weekly = records.filter((r: AttendanceRecord) => 
            new Date(r.date) >= oneWeekAgo
          ).slice(0, 7);
          setWeeklyAttendance(weekly);
        }
      }
    } catch (error) {
      console.error('Error loading attendance:', error);
    }
  };

  const loadLeaveData = async (employeeId: string, token: string) => {
    try {
      const response = await fetch(`/api/leave-requests?employeeId=${employeeId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setRecentLeaves(data.data.slice(0, 5));
        }
      }
    } catch (error) {
      console.error('Error loading leaves:', error);
    }
  };

  const handleCheckIn = async () => {
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('hrms_token');
      const now = new Date();
      const loginTime = now.toTimeString().slice(0, 5);
      const isLate = parseInt(loginTime.replace(':', '')) > 900; // 9:00 AM

      console.log('=== CHECK IN DEBUG ===');
      console.log('User Info:', userInfo);
      console.log('User ID:', userInfo?.id);
      console.log('User Name:', userInfo?.name);

      const attendanceData = {
        id: `ATT${Date.now()}`, // Generate unique ID
        employeeId: userInfo?.id,
        employeeName: userInfo?.name,
        date: now.toISOString().split('T')[0],
        loginTime,
        isLate,
        location: 'Office'
      };

      console.log('Attendance data to send:', JSON.stringify(attendanceData, null, 2));

      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(attendanceData)
      });

      console.log('Response status:', response.status);
      
      const data = await response.json();
      console.log('Response data:', JSON.stringify(data, null, 2));

      if (response.ok && data.success) {
        setTodayAttendance(data.data);
        alert('✅ Checked in successfully!');
        // Reload attendance data
        if (userInfo?.id && token) {
          await loadAttendanceData(userInfo.id, token);
        }
      } else {
        console.error('Check-in failed:', data);
        alert(data.message || 'Failed to check in');
      }
    } catch (error) {
      console.error('Error checking in:', error);
      alert('Failed to check in. Please try again.');
    }
  };

  const handleCheckOut = async () => {
    if (!todayAttendance) return;

    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('hrms_token');
      const now = new Date();
      const logoutTime = now.toTimeString().slice(0, 5);
      
      // Calculate working hours
      const loginParts = todayAttendance.loginTime.split(':');
      const logoutParts = logoutTime.split(':');
      const loginMinutes = parseInt(loginParts[0]) * 60 + parseInt(loginParts[1]);
      const logoutMinutes = parseInt(logoutParts[0]) * 60 + parseInt(logoutParts[1]);
      const totalHours = Math.round(((logoutMinutes - loginMinutes) / 60) * 100) / 100;

      console.log('Checking out:', { logoutTime, totalHours });

      const response = await fetch(`/api/attendance/${todayAttendance._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          logoutTime,
          totalHours
        })
      });

      const data = await response.json();
      console.log('Check-out response:', data);

      if (response.ok && data.success) {
        setTodayAttendance(data.data);
        alert('✅ Checked out successfully!');
        // Reload attendance data
        await loadAttendanceData(userInfo!.id, token!);
      } else {
        alert(data.message || 'Failed to check out');
      }
    } catch (error) {
      console.error('Error checking out:', error);
      alert('Failed to check out. Please try again.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('hrms_token');
    sessionStorage.removeItem('hrms_user');
    router.push('/login?type=employee');
  };

  if (loading) {
    return (
      <ProtectedRoute adminOnly={false}>
        <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-400"></div>
            <p className="mt-4 text-blue-300 font-semibold">Loading dashboard...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const isLoggedIn = todayAttendance && !todayAttendance.logoutTime;
  const greeting = currentTime.getHours() < 12 ? 'Good Morning' : currentTime.getHours() < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <ProtectedRoute adminOnly={false}>
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 relative overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0">
          <div className="absolute top-20 left-10 w-72 h-72 bg-blue-400/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-purple-400/10 rounded-full blur-3xl animate-pulse delay-1000" />
        </div>

        {/* Header */}
        <header className="relative z-10 bg-black/20 backdrop-blur-lg border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-white">👤 Employee Dashboard</h1>
                <p className="text-blue-300 text-sm mt-1">{greeting}, {userInfo?.name}!</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-lg font-mono text-blue-300">{currentTime.toLocaleTimeString()}</div>
                  <div className="text-xs text-blue-400">{currentTime.toLocaleDateString()}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="bg-red-500/20 hover:bg-red-500/30 text-red-300 px-4 py-2 rounded-lg font-semibold transition-all"
                >
                  🚪 Logout
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* User Info Card */}
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl border border-white/20 p-6 mb-8">
            <div className="flex items-center gap-6">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-4xl">
                👤
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">{userInfo?.name}</h2>
                <p className="text-blue-200">{userInfo?.position} • {userInfo?.department}</p>
                <p className="text-sm text-blue-300 mt-1">{userInfo?.email}</p>
                <div className="mt-2 inline-flex items-center px-3 py-1 bg-blue-500/20 border border-blue-400/30 rounded-full text-sm">
                  <span className="text-blue-300 font-semibold">ID: {userInfo?.id}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {/* Attendance Card */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow-xl border border-white/20 p-6">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                🕒 Today's Attendance
              </h3>
              
              {todayAttendance ? (
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-blue-200">Check In:</span>
                    <span className={`font-bold ${todayAttendance.isLate ? 'text-red-400' : 'text-green-400'}`}>
                      {todayAttendance.loginTime} {todayAttendance.isLate && '(Late)'}
                    </span>
                  </div>
                  {todayAttendance.logoutTime && (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-blue-200">Check Out:</span>
                        <span className="font-bold text-blue-400">{todayAttendance.logoutTime}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-blue-200">Total Hours:</span>
                        <span className="font-bold text-purple-400">{todayAttendance.totalHours}h</span>
                      </div>
                    </>
                  )}
                  {isLoggedIn && (
                    <button
                      onClick={handleCheckOut}
                      className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-2 rounded-lg transition-all"
                    >
                      🚪 Check Out
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <p className="text-blue-200 mb-4 text-sm">Not checked in yet</p>
                  <button
                    onClick={handleCheckIn}
                    className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-2 rounded-lg transition-all"
                  >
                    🚀 Check In
                  </button>
                </div>
              )}
            </div>

            {/* Quick Stats */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow-xl border border-white/20 p-6">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                📊 This Week
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-blue-200">Days Present:</span>
                  <span className="font-bold text-green-400">{weeklyAttendance.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-200">Late Arrivals:</span>
                  <span className="font-bold text-red-400">
                    {weeklyAttendance.filter(r => r.isLate).length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-200">Total Hours:</span>
                  <span className="font-bold text-blue-400">
                    {weeklyAttendance.reduce((sum, r) => sum + (r.totalHours || 0), 0).toFixed(1)}h
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow-xl border border-white/20 p-6">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                ⚡ Quick Actions
              </h3>
              <div className="space-y-3">
                <button
                  onClick={() => router.push('/employee/attendance')}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 rounded-lg transition-all"
                >
                  🕒 View Attendance
                </button>
                <button
                  onClick={() => router.push('/employee/leave')}
                  className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-semibold py-2 rounded-lg transition-all"
                >
                  📝 Request Leave
                </button>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Attendance */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow-xl border border-white/20 p-6">
              <h3 className="text-lg font-bold text-white mb-4">📅 Recent Attendance</h3>
              <div className="space-y-2">
                {weeklyAttendance.slice(0, 5).map((record) => (
                  <div key={record._id} className="flex justify-between items-center p-3 bg-black/20 rounded-lg">
                    <div>
                      <div className="text-white font-semibold">
                        {new Date(record.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                      <div className="text-sm text-blue-300">
                        {record.loginTime} - {record.logoutTime || 'Active'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-xs font-bold ${record.isLate ? 'text-red-400' : 'text-green-400'}`}>
                        {record.isLate ? '🔴 Late' : '🟢 On Time'}
                      </div>
                      <div className="text-sm text-blue-300">{record.totalHours || 0}h</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Leaves */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow-xl border border-white/20 p-6">
              <h3 className="text-lg font-bold text-white mb-4">📋 Recent Leave Requests</h3>
              <div className="space-y-2">
                {recentLeaves.length === 0 ? (
                  <p className="text-blue-200 text-center py-4">No leave requests</p>
                ) : (
                  recentLeaves.map((leave) => (
                    <div key={leave._id} className="p-3 bg-black/20 rounded-lg">
                      <div className="flex justify-between items-start mb-1">
                        <div className="font-semibold text-white">{leave.leaveType}</div>
                        <span className={`px-2 py-1 rounded text-xs font-bold ${
                          leave.status === 'approved' ? 'bg-green-500' :
                          leave.status === 'rejected' ? 'bg-red-500' : 'bg-yellow-500'
                        } text-white`}>
                          {leave.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-sm text-blue-300">
                        {leave.startDate} to {leave.endDate}
                      </div>
                      {leave.isPaid !== undefined && (
                        <div className="text-xs text-blue-200 mt-1">
                          {leave.isPaid ? '💰 Paid' : '📋 Unpaid'}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}