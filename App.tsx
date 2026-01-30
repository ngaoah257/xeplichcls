
import React, { useState, useEffect } from 'react';
import {
  Bell,
  Stethoscope,
  Activity,
  Users,
  LogOut,
  Settings,
  Loader2,
  RefreshCw,
  Wind,
  Menu,
  X
} from 'lucide-react';
import { OrderStatus, CLSOrder, User, Role, OrderLog, SystemSettings, TestType, RoomConfig, UrgencyLevel } from './types.ts';
import DoctorPortal from './components/DoctorPortal.tsx';
import RadiologyPortal from './components/RadiologyPortal.tsx';
import SettingsPortal from './components/SettingsPortal.tsx';
import Login from './components/Login.tsx';
import { supabase } from './supabaseClient.ts';

const DEFAULT_SETTINGS: SystemSettings = {
  maxCapacityPerHour: 4,
  rooms: [
    { id: 'ct1', name: 'Máy CLVT - 01', department: 'Khoa CĐHA&TDCN', testType: TestType.CT, maxCapacityPerHour: 4 },
    { id: 'mri1', name: 'Máy MRI - 01', department: 'Khoa CĐHA&TDCN', testType: TestType.MRI, maxCapacityPerHour: 2 },
    { id: 'ns1', name: 'Máy Nội soi - 01', department: 'Khoa CĐHA&TDCN', testType: TestType.ENDOSCOPY, maxCapacityPerHour: 3 },
    { id: 'xh1', name: 'Máy Xạ hình - 01', department: 'Đơn nguyên YHHN', testType: TestType.SCINTIGRAPHY, maxCapacityPerHour: 1 },
    { id: 'nspq1', name: 'Máy Nội soi PQ - 01', department: 'Khoa Thăm dò chức năng', testType: TestType.BRONCHOSCOPY, maxCapacityPerHour: 2 },
    { id: 'st1', name: 'Phòng Sinh thiết', department: 'Khoa CĐHA&TDCN', testType: TestType.BIOPSY, maxCapacityPerHour: 2 },
  ],
  enabledAI: true,
  autoTriage: true,
  hospitalName: 'Hệ thống Y tế MedLink',
  allowedTestTypes: [TestType.CT, TestType.MRI, TestType.ENDOSCOPY, TestType.SCINTIGRAPHY, TestType.BRONCHOSCOPY, TestType.BIOPSY]
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<Role>('doctor');
  const [orders, setOrders] = useState<CLSOrder[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const fetchInitialData = async () => {
    setLoading(true);

    const savedUser = localStorage.getItem('medlink_user');
    let currentUser: User | null = null;

    if (savedUser) {
      currentUser = JSON.parse(savedUser);
      setUser(currentUser);
      setActiveView(currentUser!.role === 'admin' ? 'doctor' : (currentUser!.role as Role));
    }

    if (supabase) {
      try {
        // Xây dựng câu truy vấn
        let query = supabase
          .from('cls_orders')
          .select('*, logs:order_logs(*)')
          .order('created_at', { ascending: false });

        // NẾU LÀ BÁC SĨ: Chỉ lấy chỉ định của chính mình
        // Admin và các bộ phận điều phối vẫn xem được tất cả
        if (currentUser && currentUser.role === 'doctor') {
          query = query.eq('doctor_id', currentUser.id);
        }

        const { data: ordersData, error: ordersError } = await query;

        if (!ordersError && ordersData) {
          const mappedOrders: CLSOrder[] = ordersData.map((o: any) => ({
            id: o.id,
            patientName: o.patient_name,
            patientId: o.patient_id,
            doctorId: o.doctor_id,
            doctorName: o.doctor_name,
            testType: o.test_type as TestType,
            clinicalDiagnosis: o.clinical_diagnosis,
            urgency: o.urgency as UrgencyLevel,
            createdAt: o.created_at,
            status: o.status as OrderStatus,
            scheduledTime: o.scheduled_time,
            roomNumber: o.room_number,
            departmentName: o.department_name,
            logs: (o.logs || []).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          }));
          setOrders(mappedOrders);
        }

        const { data: usersData, error: usersError } = await supabase
          .from('medlink_users')
          .select('*');

        if (!usersError && usersData) {
          setAllUsers(usersData.map((u: any) => ({
            id: u.id,
            username: u.email.split('@')[0],
            fullName: u.full_name,
            role: u.role as Role,
            email: u.email,
            phone: u.phone,
            department: u.department,
            cchn: u.cchn,
            isApproved: u.is_approved ?? true
          })));
        }

      } catch (err: any) {
        console.error("Lỗi tải dữ liệu:", err.message);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInitialData();

    const channel = supabase
      .channel('cls_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cls_orders' }, () => {
        fetchInitialData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medlink_users' }, () => {
        fetchInitialData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleLogin = (userData: User) => {
    setUser(userData);
    localStorage.setItem('medlink_user', JSON.stringify(userData));
    setActiveView(userData.role === 'admin' ? 'doctor' : (userData.role as Role));
    fetchInitialData();
  };

  const updateOrderStatus = async (orderId: string, updates: Partial<CLSOrder>) => {
    setLoading(true);
    if (!supabase) return;

    const isCancelling = updates.status === OrderStatus.PENDING;

    const dbUpdates: any = {
      status: updates.status,
      scheduled_time: isCancelling ? null : (updates.scheduledTime || undefined),
      room_number: isCancelling ? null : (updates.roomNumber || undefined),
      department_name: isCancelling ? null : (updates.departmentName || undefined),
    };

    Object.keys(dbUpdates).forEach(key => dbUpdates[key] === undefined && delete dbUpdates[key]);

    try {
      const { error } = await supabase
        .from('cls_orders')
        .update(dbUpdates)
        .eq('id', orderId);

      if (error) throw error;

      let action = 'Cập nhật';
      let details = isCancelling ? 'Đã hủy lịch thực hiện' : `Chuyển sang ${updates.status}`;

      await supabase.from('order_logs').insert([{
        order_id: orderId,
        action,
        changed_by: user?.fullName || 'Hệ thống',
        details
      }]);

      await fetchInitialData();
    } catch (err: any) {
      console.error("Lỗi cập nhật:", err);
      alert("Đã xảy ra lỗi khi cập nhật.");
    }
    setLoading(false);
  };

  const deleteOrder = async (orderId: string) => {
    setLoading(true);
    if (!supabase) return;

    try {
      await supabase.from('order_logs').delete().eq('order_id', orderId);

      const { error } = await supabase
        .from('cls_orders')
        .delete()
        .eq('id', orderId);

      if (error) throw error;

      await fetchInitialData();
    } catch (err: any) {
      console.error("Lỗi khi xóa:", err);
      alert("Không thể xóa chỉ định này.");
    }
    setLoading(false);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('medlink_user');
  };

  const addOrder = async (newOrder: CLSOrder) => {
    setLoading(true);
    if (supabase && user) {
      const { data, error } = await supabase.from('cls_orders').insert([{
        patient_name: newOrder.patientName,
        patient_id: newOrder.patientId,
        doctor_name: user.fullName, // Sử dụng tên của user đang đăng nhập
        doctor_id: user.id,        // Lưu ID của user đang đăng nhập
        test_type: newOrder.testType,
        clinical_diagnosis: newOrder.clinicalDiagnosis,
        urgency: newOrder.urgency,
        status: OrderStatus.PENDING
      }]).select();

      if (!error && data) {
        await supabase.from('order_logs').insert([{
          order_id: data[0].id,
          action: 'Tạo chỉ định',
          changed_by: user.fullName,
          details: `Chỉ định mới: ${newOrder.testType}`
        }]);
      }
      fetchInitialData();
    }
    setLoading(false);
  };

  const handleResetData = async () => {
    if (confirm('Xóa sạch dữ liệu trên Supabase?')) {
      await supabase.from('cls_orders').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      window.location.reload();
    }
  };

  const renderContent = () => {
    if (!user) return null;

    switch (activeView) {
      case 'doctor':
        return <DoctorPortal user={user} orders={orders} onAddOrder={addOrder} onDeleteOrder={deleteOrder} settings={systemSettings} />;
      case 'radiology':
      case 'yhhn':
      case 'nspq':
        return <RadiologyPortal user={user} orders={orders} onUpdateOrder={updateOrderStatus} settings={systemSettings} />;
      case 'settings':
        return <SettingsPortal
          currentUser={user}
          users={allUsers}
          settings={systemSettings}
          onSave={setSystemSettings}
          onResetData={handleResetData}
        />;
      default:
        return null;
    }
  };

  if (!user) return <Login onLogin={handleLogin} />;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      <aside className={`bg-slate-900 text-white p-6 md:p-8 md:h-screen sticky top-0 z-50 flex flex-col shadow-2xl transition-all duration-300 ${isMobileMenuOpen ? 'h-screen fixed inset-0 w-full' : 'w-full md:w-72'}`}>
        <div className="flex items-center justify-between mb-8 md:mb-12">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600 rounded-2xl">
              <Activity className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">MedLink</h1>
          </div>
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="md:hidden p-2 text-slate-400 hover:text-white">
            {isMobileMenuOpen ? <X className="w-8 h-8" /> : <Menu className="w-8 h-8" />}
          </button>
        </div>

        <nav className={`space-y-3 flex-1 ${isMobileMenuOpen ? 'block' : 'hidden md:block'}`}>
          {(user.role === 'doctor' || user.role === 'admin') && (
            <button onClick={() => { setActiveView('doctor'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all ${activeView === 'doctor' ? 'bg-indigo-600 shadow-xl' : 'hover:bg-white/5 text-slate-400'}`}>
              <Stethoscope className="w-5 h-5" /> <span className="font-bold">Bác sĩ</span>
            </button>
          )}

          {(user.role === 'radiology' || user.role === 'admin') && (
            <button onClick={() => { setActiveView('radiology'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all ${activeView === 'radiology' ? 'bg-indigo-600 shadow-xl' : 'hover:bg-white/5 text-slate-400'}`}>
              <Users className="w-5 h-5" /> <span className="font-bold">CĐHA & Nội soi</span>
            </button>
          )}

          {(user.role === 'nspq' || user.role === 'admin') && (
            <button onClick={() => { setActiveView('nspq'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all ${activeView === 'nspq' ? 'bg-indigo-600 shadow-xl' : 'hover:bg-white/5 text-slate-400'}`}>
              <Wind className="w-5 h-5" /> <span className="font-bold">Nội soi PQ</span>
            </button>
          )}

          {(user.role === 'yhhn' || user.role === 'admin') && (
            <button onClick={() => { setActiveView('yhhn'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all ${activeView === 'yhhn' ? 'bg-indigo-600 shadow-xl' : 'hover:bg-white/5 text-slate-400'}`}>
              <Activity className="w-5 h-5" /> <span className="font-bold">Y học hạt nhân</span>
            </button>
          )}

          {user.role === 'admin' && (
            <button onClick={() => { setActiveView('settings'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all ${activeView === 'settings' ? 'bg-indigo-600 shadow-xl' : 'hover:bg-white/5 text-slate-400'}`}>
              <Settings className="w-5 h-5" /> <span className="font-bold">Hệ thống</span>
            </button>
          )}
        </nav>

        <div className={`mt-auto pt-8 border-t border-white/10 ${isMobileMenuOpen ? 'block' : 'hidden md:block'}`}>
          <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl">
            <div className="flex items-center gap-3 overflow-hidden text-left">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center font-black flex-shrink-0">
                {user.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="truncate">
                <div className="text-sm font-bold truncate text-white">{user.fullName}</div>
                <div className="text-[10px] text-slate-400 font-black uppercase">{user.role}</div>
              </div>
            </div>
            <button onClick={handleLogout} className="p-2 hover:bg-red-500/20 rounded-lg text-slate-400 hover:text-red-300">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10 overflow-y-auto custom-scrollbar">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10 text-left">
          <div className="animate-fadeIn">
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-black rounded uppercase tracking-widest">
                {systemSettings.hospitalName}
              </span>
              {loading && <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />}
            </div>
            <h2 className="text-3xl font-black text-slate-800 tracking-tight">
              {activeView === 'doctor' ? 'Chỉ định CLS' : (activeView === 'radiology' || activeView === 'yhhn' || activeView === 'nspq') ? 'Điều phối hạ tầng' : 'Cấu hình hạ tầng'}
            </h2>
          </div>
          <div className="flex items-center gap-6">
            <button onClick={fetchInitialData} className="p-3 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 shadow-sm">
              <RefreshCw className={`w-5 h-5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <div className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center font-black shadow-sm ${user.role === 'admin' ? 'border-amber-400 bg-amber-50 text-amber-600' : 'border-indigo-100 bg-white text-indigo-600'}`}>
              {user.fullName.split(' ').pop()?.charAt(0)}
            </div>
          </div>
        </header>
        {renderContent()}
      </main>
    </div>
  );
};

export default App;
