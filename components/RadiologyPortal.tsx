
import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Edit2,
  CalendarDays,
  History,
  X,
  MapPin,
  Clock,
  XCircle,
  Undo2,
  AlertTriangle,
  Sparkles,
  Loader2,
  Zap
} from 'lucide-react';
import { OrderStatus, CLSOrder, TestType, SystemSettings, RoomConfig, User } from '../types.ts';
import { suggestSchedules } from '../geminiService.ts';

interface RadiologyPortalProps {
  user: User;
  orders: CLSOrder[];
  onUpdateOrder: (id: string, updates: Partial<CLSOrder>) => void;
  settings: SystemSettings;
}

const RadiologyPortal: React.FC<RadiologyPortalProps> = ({ user, orders, onUpdateOrder, settings }) => {
  const [selectedOrder, setSelectedOrder] = useState<CLSOrder | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isMapExpanded, setIsMapExpanded] = useState(true);
  const [showHistory, setShowHistory] = useState<CLSOrder | null>(null);
  const [scheduleData, setScheduleData] = useState({ time: '', roomId: '' });
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiSchedules, setAiSchedules] = useState<any[] | null>(null);

  // Logic phân quyền lọc kỹ thuật CHI TIẾT
  const visibleTestTypes = useMemo(() => {
    if (user.role === 'admin') return settings.allowedTestTypes;
    if (user.role === 'yhhn') return [TestType.SCINTIGRAPHY];
    if (user.role === 'nspq') return [TestType.BRONCHOSCOPY];
    if (user.role === 'radiology') {
      return [TestType.CT, TestType.MRI, TestType.ENDOSCOPY, TestType.BIOPSY];
    }
    return [];
  }, [user.role, settings.allowedTestTypes]);

  const filteredOrders = useMemo(() => {
    return orders.filter(o => visibleTestTypes.includes(o.testType));
  }, [orders, visibleTestTypes]);

  const filteredRooms = useMemo(() => {
    return settings.rooms.filter(r => visibleTestTypes.includes(r.testType));
  }, [settings.rooms, visibleTestTypes]);

  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    action: () => void;
    type: 'danger' | 'success' | 'info';
  }>({
    show: false,
    title: '',
    message: '',
    action: () => { },
    type: 'info'
  });

  useEffect(() => {
    if (selectedOrder) {
      const currentRoom = settings.rooms.find(r => r.name === selectedOrder.roomNumber);
      setScheduleData({
        time: selectedOrder.scheduledTime || '',
        roomId: currentRoom?.id || ''
      });
    }
  }, [selectedOrder, settings.rooms]);

  const timeSlots = [
    { label: 'Sáng (07:00-09:00)', start: 7, end: 9 },
    { label: 'Sáng (09:00-11:00)', start: 9, end: 11 },
    { label: 'Trưa (11:00-13:00)', start: 11, end: 13 },
    { label: 'Chiều (13:00-15:00)', start: 13, end: 15 },
    { label: 'Chiều (15:00-17:00)', start: 15, end: 17 },
  ];

  const capacityStats = useMemo(() => {
    const stats: Record<string, Record<string, number>> = {};
    filteredOrders.forEach(order => {
      if (order.status === OrderStatus.SCHEDULED && order.scheduledTime) {
        const date = order.scheduledTime.split('T')[0];
        const hour = new Date(order.scheduledTime).getHours();
        if (!stats[date]) stats[date] = {};
        const slot = timeSlots.find(s => hour >= s.start && hour < s.end);
        if (slot) {
          const key = `${order.testType}_${slot.label}`;
          stats[date][key] = (stats[date][key] || 0) + 1;
        }
      }
    });
    return stats;
  }, [filteredOrders, selectedDate]);

  const handleAIScheduling = async () => {
    const pending = filteredOrders.filter(o => o.status === OrderStatus.PENDING);
    if (pending.length === 0) {
      alert("Không có ca nào đang chờ để xếp lịch.");
      return;
    }

    setLoadingAI(true);
    const existingCount: Record<string, number> = {};
    filteredOrders.forEach(o => {
      if (o.status === OrderStatus.SCHEDULED && o.scheduledTime?.startsWith(selectedDate)) {
        const hour = new Date(o.scheduledTime).getHours();
        const key = `${o.roomNumber}_${hour}`;
        existingCount[key] = (existingCount[key] || 0) + 1;
      }
    });

    const suggestions = await suggestSchedules(pending, filteredRooms, selectedDate, existingCount);
    if (suggestions) {
      setAiSchedules(suggestions);
    } else {
      alert("AI không thể đưa ra đề xuất lúc này.");
    }
    setLoadingAI(false);
  };

  const applyAISchedules = async () => {
    if (!aiSchedules) return;

    setConfirmModal({
      show: true,
      title: 'Áp dụng lịch AI',
      message: `Bạn có muốn lưu đồng loạt ${aiSchedules.length} đề xuất xếp lịch từ AI?`,
      type: 'success',
      action: async () => {
        for (const sugg of aiSchedules) {
          const room = settings.rooms.find(r => r.id === sugg.roomId);
          if (room) {
            onUpdateOrder(sugg.orderId, {
              status: OrderStatus.SCHEDULED,
              scheduledTime: sugg.scheduledTime,
              roomNumber: room.name,
              departmentName: room.department
            });
          }
        }
        setAiSchedules(null);
        setConfirmModal(prev => ({ ...prev, show: false }));
      }
    });
  };

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const room = settings.rooms.find(r => r.id === scheduleData.roomId);
    if (!room) return;

    onUpdateOrder(selectedOrder.id, {
      status: OrderStatus.SCHEDULED,
      scheduledTime: scheduleData.time,
      roomNumber: room.name,
      departmentName: room.department
    });
    setSelectedOrder(null);
  };

  const handleCancelSchedule = (orderId: string) => {
    setConfirmModal({
      show: true,
      title: 'Xác nhận hủy lịch',
      message: 'Bạn có chắc chắn muốn hủy lịch thực hiện này? Bệnh nhân sẽ quay lại danh sách "Chờ tiếp nhận".',
      type: 'danger',
      action: () => {
        onUpdateOrder(orderId, { status: OrderStatus.PENDING });
        if (selectedOrder?.id === orderId) setSelectedOrder(null);
        setConfirmModal(prev => ({ ...prev, show: false }));
      }
    });
  };

  const handleCompleteOrder = (orderId: string) => {
    setConfirmModal({
      show: true,
      title: 'Xác nhận hoàn thành',
      message: 'Xác nhận bệnh nhân đã thực hiện xong kỹ thuật này?',
      type: 'success',
      action: () => {
        onUpdateOrder(orderId, { status: OrderStatus.COMPLETED });
        if (selectedOrder?.id === orderId) setSelectedOrder(null);
        setConfirmModal(prev => ({ ...prev, show: false }));
      }
    });
  };

  const pendingOrders = filteredOrders.filter(o => o.status === OrderStatus.PENDING);
  const scheduledOrdersOnSelectedDate = filteredOrders.filter(o =>
    o.status === OrderStatus.SCHEDULED &&
    o.scheduledTime?.startsWith(selectedDate)
  ).sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));

  const availableRoomsForOrder = useMemo(() => {
    if (!selectedOrder) return [];
    return filteredRooms.filter(r => r.testType === selectedOrder.testType);
  }, [selectedOrder, filteredRooms]);

  return (
    <div className="space-y-8 animate-fadeIn text-left">
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-indigo-600 rounded-2xl text-white"><CalendarDays className="w-8 h-8" /></div>
          <div>
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Lịch làm việc</div>
            <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="text-xl font-black text-slate-800 bg-transparent border-none p-0 outline-none cursor-pointer" />
          </div>
        </div>

        <div className="flex flex-1 justify-center gap-6 overflow-x-auto px-4">
          {visibleTestTypes.map(t => (
            <div key={t} className="text-center px-4 border-r border-slate-100 last:border-0 min-w-[80px]">
              <div className="text-[9px] font-black text-slate-400 uppercase mb-1 truncate">{t}</div>
              <div className="text-xl font-black text-indigo-950">
                {filteredOrders.filter(o => o.testType === t && o.status === OrderStatus.SCHEDULED && o.scheduledTime?.startsWith(selectedDate)).length}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleAIScheduling}
          disabled={loadingAI || pendingOrders.length === 0}
          className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-2xl font-black text-xs flex items-center gap-2 shadow-xl shadow-indigo-100 hover:scale-105 transition-all disabled:opacity-50 disabled:scale-100"
        >
          {loadingAI ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
          XẾP LỊCH TỰ ĐỘNG AI
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-all" onClick={() => setIsMapExpanded(!isMapExpanded)}>
              <div className="flex items-center gap-3">
                <LayoutGrid className="w-5 h-5 text-indigo-600" />
                <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">
                  Tải trọng phòng máy {user.role === 'yhhn' ? 'YHHN' : user.role === 'nspq' ? 'Nội soi PQ' : user.role === 'radiology' ? 'CĐHA & Nội soi' : ''}
                </h3>
              </div>
              {isMapExpanded ? <ChevronUp className="text-slate-300" /> : <ChevronDown className="text-slate-300" />}
            </div>
            {isMapExpanded && (
              <div className="p-6 pt-0 overflow-x-auto animate-slideDown">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left p-4 text-slate-400 font-black uppercase text-[10px] border-b border-slate-50">Khung giờ</th>
                      {visibleTestTypes.map(t => (
                        <th key={t} className="p-4 text-slate-400 font-black uppercase text-[10px] text-left border-b border-slate-50">{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {timeSlots.map(slot => (
                      <tr key={slot.label} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4 font-bold text-slate-500 whitespace-nowrap">{slot.label}</td>
                        {visibleTestTypes.map(t => {
                          const count = capacityStats[selectedDate]?.[`${t}_${slot.label}`] || 0;
                          const room = settings.rooms.find(r => r.testType === t);
                          const max = room?.maxCapacityPerHour || settings.maxCapacityPerHour;
                          return (
                            <td key={t} className="p-3">
                              <div className={`p-2.5 rounded-xl text-center font-black ${count >= max ? 'bg-red-50 text-red-600 border border-red-100' : count > 0 ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'bg-slate-50 text-slate-300'}`}>
                                {count}/{max}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm h-[500px] flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-black text-slate-800 uppercase tracking-widest text-[10px] ml-1">Chờ tiếp nhận ({pendingOrders.length})</h3>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-2">
                {pendingOrders.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-300"><CheckCircle className="w-10 h-10 mb-2 opacity-20" /><p className="text-[10px] font-black uppercase tracking-widest">Đã sạch hàng đợi</p></div>
                ) : (
                  pendingOrders.map(o => (
                    <div key={o.id} onClick={() => setSelectedOrder(o)} className={`p-5 border-2 rounded-2xl cursor-pointer transition-all ${selectedOrder?.id === o.id ? 'border-indigo-600 bg-indigo-50 shadow-lg' : 'border-slate-50 hover:border-indigo-100 hover:bg-slate-50'}`}>
                      <div className="flex justify-between items-start mb-2"><div className="font-black text-slate-800 text-sm">{o.patientName}</div><span className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase ${o.urgency === 'Tối khẩn' ? 'bg-red-500 text-white' : 'bg-slate-200 text-slate-600'}`}>{o.urgency}</span></div>
                      <div className="text-[10px] font-black text-indigo-600 uppercase tracking-tight">{o.testType}</div>
                      <div className="mt-2 text-[10px] text-slate-400 font-medium truncate">{o.clinicalDiagnosis}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm h-[500px] flex flex-col">
              <h3 className="font-black text-slate-800 mb-6 uppercase tracking-widest text-[10px] ml-1">Lịch thực hiện hôm nay ({scheduledOrdersOnSelectedDate.length})</h3>
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-2">
                {scheduledOrdersOnSelectedDate.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-300"><CalendarDays className="w-10 h-10 mb-2 opacity-20" /><p className="text-[10px] font-black uppercase tracking-widest">Chưa có lịch xếp</p></div>
                ) : (
                  scheduledOrdersOnSelectedDate.map(o => (
                    <div key={o.id} className="p-4 bg-slate-50/50 border border-slate-100 rounded-2xl group hover:shadow-md transition-all relative">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black">{new Date(o.scheduledTime!).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div>
                          <div className="max-w-[150px]"><div className="font-black text-slate-800 text-xs truncate">{o.patientName}</div><div className="text-[9px] font-black text-indigo-400 uppercase truncate">{o.roomNumber}</div></div>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => setShowHistory(o)} title="Lịch sử" className="p-1.5 text-slate-300 hover:text-indigo-600 transition-colors"><History className="w-4 h-4" /></button>
                          <button onClick={() => setSelectedOrder(o)} title="Chỉnh sửa" className="p-1.5 text-slate-300 hover:text-indigo-600 transition-colors"><Edit2 className="w-4 h-4" /></button>
                          <button onClick={() => handleCancelSchedule(o.id)} title="Hủy lịch" className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"><XCircle className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <div className="mt-2 text-[8px] font-black text-slate-400 uppercase tracking-widest border-t border-slate-100 pt-2 flex items-center justify-between">
                        <div className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {o.departmentName}</div>
                        <button onClick={() => handleCompleteOrder(o.id)} className="flex items-center gap-1 text-emerald-500 hover:bg-emerald-50 px-2 py-0.5 rounded transition-colors"><CheckCircle className="w-3 h-3" /> HOÀN THÀNH</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Action Panel */}
        <div className="lg:col-span-4">
          {selectedOrder ? (
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-2xl sticky top-8 animate-slideUp">
              <div className="flex items-center justify-between mb-8"><h3 className="font-black text-[10px] uppercase tracking-widest text-indigo-950">Điều phối ca thực hiện</h3><button onClick={() => setSelectedOrder(null)} className="p-2 hover:bg-slate-100 rounded-xl transition-all"><X className="w-5 h-5 text-slate-300" /></button></div>
              <div className="p-5 bg-indigo-50 border border-indigo-100 rounded-2xl mb-8">
                <div className="text-[9px] font-black text-indigo-400 uppercase tracking-widest mb-1">{selectedOrder.testType}</div>
                <div className="font-black text-lg text-indigo-900 mb-1">{selectedOrder.patientName}</div>
                <div className="text-[8px] font-black text-slate-400 uppercase">{selectedOrder.clinicalDiagnosis}</div>
              </div>
              <form onSubmit={handleSchedule} className="space-y-6">
                <div><label className="text-[10px] font-black uppercase text-slate-400 block mb-2 ml-1">Thời gian thực hiện</label><input required type="datetime-local" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-700 outline-none focus:ring-4 focus:ring-indigo-50" value={scheduleData.time} onChange={e => setScheduleData({ ...scheduleData, time: e.target.value })} /></div>
                <div><label className="text-[10px] font-black uppercase text-slate-400 block mb-2 ml-1">Phòng máy & Đơn vị</label><select required className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-700" value={scheduleData.roomId} onChange={e => setScheduleData({ ...scheduleData, roomId: e.target.value })}><option value="">-- Chọn hệ thống --</option>{availableRoomsForOrder.map(room => <option key={room.id} value={room.id}>{room.name} ({room.department})</option>)}</select></div>
                <div className="flex gap-3 pt-4">
                  <button type="submit" className="flex-1 py-5 bg-indigo-600 text-white rounded-2xl font-black shadow-xl hover:bg-indigo-700 transition-all uppercase text-sm tracking-wider">LƯU LỊCH HẸN</button>
                  {selectedOrder.status === OrderStatus.SCHEDULED && <button type="button" onClick={() => handleCancelSchedule(selectedOrder.id)} className="px-5 bg-red-50 text-red-600 border border-red-100 rounded-2xl hover:bg-red-100" title="Hủy lịch"><Undo2 className="w-5 h-5" /></button>}
                </div>
              </form>
            </div>
          ) : (
            <div className="bg-slate-50/50 p-12 rounded-3xl border-4 border-dashed border-slate-100 text-center sticky top-8 flex flex-col items-center justify-center min-h-[300px]"><LayoutGrid className="w-12 h-12 text-slate-200 mb-4" /><p className="text-slate-300 font-black uppercase text-[10px] tracking-[0.2em]">Chọn một ca chỉ định để xếp lịch</p></div>
          )}
        </div>
      </div>

      {/* AI Preview Modal */}
      {aiSchedules && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-slideUp flex flex-col max-h-[90vh]">
            <div className="p-5 md:p-8 bg-indigo-600 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-2xl"><Sparkles className="w-6 h-6" /></div>
                <div>
                  <h3 className="text-xl font-black tracking-tight">Đề xuất điều phối AI</h3>
                  <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mt-1">Smarter Infrastructure Distribution</p>
                </div>
              </div>
              <button onClick={() => setAiSchedules(null)} className="p-2 hover:bg-white/10 rounded-xl transition-all"><X className="w-6 h-6" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
              <div className="space-y-4">
                {aiSchedules.map((sugg, idx) => (
                  <div key={idx} className="p-5 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between group hover:border-indigo-200 hover:bg-white transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center font-black text-indigo-600 text-xs">
                        {idx + 1}
                      </div>
                      <div>
                        <div className="font-black text-slate-800 text-sm">{sugg.patientName}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-black text-indigo-500 uppercase">{sugg.roomName}</span>
                          <span className="text-[10px] text-slate-300">•</span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {new Date(sugg.scheduledTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="hidden md:block text-right">
                        <div className="text-[9px] font-black text-slate-400 uppercase tracking-tight">AI Reasoning</div>
                        <div className="text-[10px] font-medium text-slate-500 max-w-[150px] truncate">{sugg.reason || 'Dựa trên độ khẩn & tải phòng.'}</div>
                      </div>
                      <div className="p-2 bg-emerald-50 text-emerald-500 rounded-lg"><CheckCircle className="w-4 h-4" /></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-8 border-t bg-slate-50 flex items-center justify-between gap-6 shrink-0">
              <div className="flex items-center gap-3 text-amber-600">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <p className="text-[10px] font-bold uppercase leading-tight">Lưu ý: Bạn có thể chỉnh sửa thủ công sau khi áp dụng.</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setAiSchedules(null)} className="px-6 py-4 font-black text-slate-400 hover:text-slate-600 text-xs uppercase">Bỏ qua</button>
                <button onClick={applyAISchedules} className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl hover:bg-indigo-700 transition-all text-xs flex items-center gap-2">
                  <Zap className="w-4 h-4" /> ÁP DỤNG ĐỀ XUẤT
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2rem] shadow-2xl overflow-hidden animate-slideUp text-center p-8">
            <div className={`w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center ${confirmModal.type === 'danger' ? 'bg-red-50 text-red-500' :
                confirmModal.type === 'success' ? 'bg-emerald-50 text-emerald-500' : 'bg-indigo-50 text-indigo-500'
              }`}>
              {confirmModal.type === 'danger' ? <XCircle className="w-10 h-10" /> :
                confirmModal.type === 'success' ? <CheckCircle className="w-10 h-10" /> : <AlertTriangle className="w-10 h-10" />}
            </div>
            <h3 className="text-xl font-black text-slate-800 mb-2">{confirmModal.title}</h3>
            <p className="text-sm font-bold text-slate-500 leading-relaxed mb-8">{confirmModal.message}</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))} className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-xs">Bỏ qua</button>
              <button onClick={confirmModal.action} className={`flex-1 py-4 text-white rounded-2xl font-black uppercase text-xs shadow-lg ${confirmModal.type === 'danger' ? 'bg-red-500 shadow-red-100' :
                  confirmModal.type === 'success' ? 'bg-emerald-500 shadow-emerald-100' : 'bg-indigo-600 shadow-indigo-100'
                }`}>Đồng ý</button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistory && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-slideUp text-left">
            <div className="p-6 border-b bg-slate-900 text-white flex items-center justify-between"><div className="flex items-center gap-3"><History className="text-indigo-400" /><h3 className="font-black text-sm">Nhật ký: {showHistory.patientName}</h3></div><button onClick={() => setShowHistory(null)}><X className="w-6 h-6 text-slate-400" /></button></div>
            <div className="p-8 max-h-[60vh] overflow-y-auto custom-scrollbar"><div className="space-y-6">{showHistory.logs?.map((log) => (<div key={log.id} className="relative pl-6 border-l-2 border-slate-100"><div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-indigo-600 border-4 border-white shadow-sm"></div><div className="flex justify-between items-center mb-1"><div className="font-black text-[11px] text-indigo-950 uppercase">{log.action}</div><div className="text-[9px] text-slate-400">{new Date(log.created_at).toLocaleString('vi-VN')}</div></div><div className="text-xs text-slate-600 bg-slate-50 p-4 rounded-2xl border border-slate-100"><div className="font-black text-indigo-600 mb-1 text-[10px] uppercase">{log.changed_by}</div><div className="leading-relaxed font-medium">{log.details}</div></div></div>))}</div></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RadiologyPortal;
