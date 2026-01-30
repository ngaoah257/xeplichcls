
import React, { useState, useRef } from 'react';
import {
  PlusCircle,
  Send,
  ClipboardList,
  Sparkles,
  Loader2,
  Camera,
  Image as ImageIcon,
  X,
  RefreshCw,
  Trash2,
  AlertTriangle,
  XCircle,
  CheckCircle
} from 'lucide-react';
import { TestType, UrgencyLevel, OrderStatus, CLSOrder, SystemSettings, User } from '../types.ts';
import { analyzeTriageUrgency, extractOrderFromImage } from '../geminiService.ts';

interface DoctorPortalProps {
  user: User;
  orders: CLSOrder[];
  onAddOrder: (order: CLSOrder) => void;
  onDeleteOrder: (id: string) => void;
  settings: SystemSettings;
}

const DoctorPortal: React.FC<DoctorPortalProps> = ({ user, orders, onAddOrder, onDeleteOrder, settings }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    patientName: '',
    patientId: '',
    testType: settings.allowedTestTypes[0] || TestType.CT,
    clinicalDiagnosis: '',
    urgency: UrgencyLevel.NORMAL
  });
  const [aiSuggestion, setAiSuggestion] = useState<{ urgency: string, reason: string } | null>(null);

  // Custom Confirm Modal State
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    action: () => void;
  }>({
    show: false,
    title: '',
    message: '',
    action: () => { }
  });

  const startCamera = async () => {
    setShowCamera(true);
    setCapturedImage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera access error:", err);
      alert("Không thể mở camera.");
      setShowCamera(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);
        const base64 = canvasRef.current.toDataURL('image/jpeg');
        setCapturedImage(base64);
        stopCamera();
        autoAnalyzeImage(base64);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setCapturedImage(base64);
        autoAnalyzeImage(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const autoAnalyzeImage = async (image: string) => {
    setLoadingAI(true);
    const result = await extractOrderFromImage(image);
    if (result) {
      const urgencyMap: Record<string, UrgencyLevel> = {
        'Thường': UrgencyLevel.NORMAL,
        'Cấp cứu': UrgencyLevel.URGENT,
        'Tối khẩn': UrgencyLevel.VERY_URGENT
      };

      setFormData({
        patientName: (result.patientName || '').toUpperCase(),
        patientId: result.patientId || '',
        testType: (result.testType as TestType) || TestType.CT,
        clinicalDiagnosis: result.clinicalDiagnosis || '',
        urgency: urgencyMap[result.urgency] || UrgencyLevel.NORMAL
      });

      setAiSuggestion({
        urgency: result.urgency,
        reason: result.reason || 'Thông tin trích xuất từ AI.'
      });
    }
    setLoadingAI(false);
  };

  const handleAISuggestion = async () => {
    if (!formData.clinicalDiagnosis) return;
    setLoadingAI(true);
    const suggestion = await analyzeTriageUrgency(formData.clinicalDiagnosis);
    if (suggestion) {
      setAiSuggestion(suggestion);
      const urgencyMap: Record<string, UrgencyLevel> = {
        'Thường': UrgencyLevel.NORMAL,
        'Cấp cứu': UrgencyLevel.URGENT,
        'Tối khẩn': UrgencyLevel.VERY_URGENT
      };
      setFormData(prev => ({ ...prev, urgency: urgencyMap[suggestion.urgency] || UrgencyLevel.NORMAL }));
    }
    setLoadingAI(false);
  };

  // FIX: Populate doctorId and doctorName from user prop to satisfy CLSOrder type
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newOrder: CLSOrder = {
      ...formData,
      id: Math.random().toString(36).substr(2, 9),
      doctorId: user.id,
      doctorName: user.fullName,
      createdAt: new Date().toISOString(),
      status: OrderStatus.PENDING
    };
    onAddOrder(newOrder);
    setIsAdding(false);
    resetForm();
  };

  const handleDelete = (id: string, name: string) => {
    setConfirmModal({
      show: true,
      title: 'Xác nhận xóa chỉ định',
      message: `Bạn có chắc chắn muốn xóa chỉ định của bệnh nhân "${name}"? Hành động này không thể hoàn tác.`,
      action: () => {
        onDeleteOrder(id);
        setConfirmModal(prev => ({ ...prev, show: false }));
      }
    });
  };

  const resetForm = () => {
    setFormData({
      patientName: '',
      patientId: '',
      testType: settings.allowedTestTypes[0] || TestType.CT,
      clinicalDiagnosis: '',
      urgency: UrgencyLevel.NORMAL
    });
    setAiSuggestion(null);
    setCapturedImage(null);
  };

  return (
    <div className="space-y-6 animate-fadeIn text-left">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">Chờ tiếp nhận</div>
            <div className="text-3xl font-black text-slate-800">{orders.filter(o => o.status === OrderStatus.PENDING).length}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-indigo-400 text-[10px] font-black uppercase tracking-wider mb-1">Đã có lịch</div>
            <div className="text-3xl font-black text-indigo-600">{orders.filter(o => o.status === OrderStatus.SCHEDULED).length}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-emerald-400 text-[10px] font-black uppercase tracking-wider mb-1">Đã hoàn thành</div>
            <div className="text-3xl font-black text-emerald-600">{orders.filter(o => o.status === OrderStatus.COMPLETED).length}</div>
          </div>
        </div>

        <div className="flex items-center justify-end">
          <button
            onClick={() => { setIsAdding(!isAdding); if (isAdding) resetForm(); }}
            className="flex items-center gap-2 px-6 py-4 bg-indigo-600 text-white rounded-2xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 font-black text-sm"
          >
            {isAdding ? <ClipboardList className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
            {isAdding ? 'XEM DANH SÁCH' : 'TẠO CHỈ ĐỊNH MỚI'}
          </button>
        </div>
      </div>

      {isAdding ? (
        <div className="bg-white p-4 md:p-8 rounded-3xl border border-slate-200 shadow-xl max-w-5xl mx-auto animate-slideUp">
          <div className="flex flex-col md:flex-row gap-8">
            <div className="flex-1 space-y-6">
              <h3 className="text-xl font-black text-indigo-950">Phiếu chỉ định điện tử</h3>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Họ tên bệnh nhân</label>
                    <input required type="text" value={formData.patientName} onChange={e => setFormData({ ...formData, patientName: e.target.value.toUpperCase() })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold uppercase" placeholder="NGUYỄN VĂN A" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Mã bệnh nhân (PID)</label>
                    <input required type="text" value={formData.patientId} onChange={e => setFormData({ ...formData, patientId: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold" placeholder="BN0001" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Kỹ thuật CLS</label>
                    <select value={formData.testType} onChange={e => setFormData({ ...formData, testType: e.target.value as TestType })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                      {settings.allowedTestTypes.map(type => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Ưu tiên</label>
                    <select value={formData.urgency} onChange={e => setFormData({ ...formData, urgency: e.target.value as UrgencyLevel })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                      {Object.values(UrgencyLevel).map(level => <option key={level} value={level}>{level}</option>)}
                    </select>
                  </div>
                </div>

                <div className="relative">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Chẩn đoán lâm sàng</label>
                  <textarea required rows={3} value={formData.clinicalDiagnosis} onChange={e => setFormData({ ...formData, clinicalDiagnosis: e.target.value })} className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-xl font-bold" placeholder="Nhập chẩn đoán lâm sàng của bệnh nhân..."></textarea>
                  <button type="button" onClick={handleAISuggestion} disabled={loadingAI || !formData.clinicalDiagnosis} className="absolute right-3 bottom-3 flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-all text-[10px] font-black uppercase tracking-widest">
                    {loadingAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    AI Tư vấn
                  </button>
                </div>

                {aiSuggestion && (
                  <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl animate-slideDown">
                    <div className="text-[10px] font-black text-indigo-900 mb-1 uppercase tracking-widest flex items-center gap-2">
                      <Sparkles className="w-3 h-3" /> AI Đề xuất: {aiSuggestion.urgency}
                    </div>
                    <div className="text-xs text-indigo-700 font-bold leading-relaxed">{aiSuggestion.reason}</div>
                  </div>
                )}

                <div className="pt-6 border-t border-slate-100 flex justify-end gap-3">
                  <button type="button" onClick={() => setIsAdding(false)} className="px-6 py-3 font-black text-slate-400 hover:text-slate-600 text-sm">HỦY BỎ</button>
                  <button type="submit" className="px-8 py-4 bg-indigo-600 text-white rounded-2xl shadow-xl font-black flex items-center gap-2 text-sm">GỬI CHỈ ĐỊNH <Send className="w-4 h-4" /></button>
                </div>
              </form>
            </div>

            <div className="w-full md:w-80 space-y-4">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 text-left">Số hóa phiếu khám</h3>
              {!capturedImage && !showCamera && (
                <div onClick={() => fileInputRef.current?.click()} className="h-64 border-4 border-dashed border-slate-100 rounded-3xl flex flex-col items-center justify-center gap-3 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all cursor-pointer p-6 text-center">
                  <ImageIcon className="w-10 h-10 text-slate-200" />
                  <p className="font-black text-slate-400 text-xs">Tải ảnh phiếu chỉ định</p>
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload} />
                </div>
              )}

              {showCamera && (
                <div className="relative h-64 bg-slate-900 rounded-3xl overflow-hidden">
                  <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  <div className="absolute bottom-4 inset-x-0 flex justify-center gap-3">
                    <button onClick={capturePhoto} className="p-3 bg-white text-indigo-600 rounded-full shadow-xl"><Camera className="w-6 h-6" /></button>
                    <button onClick={stopCamera} className="p-3 bg-red-500 text-white rounded-full shadow-xl"><X className="w-6 h-6" /></button>
                  </div>
                </div>
              )}

              {capturedImage && (
                <div className="relative group rounded-3xl overflow-hidden border border-slate-200">
                  <img src={capturedImage} className="w-full h-64 object-cover" alt="Captured" />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-2">
                    <button onClick={() => autoAnalyzeImage(capturedImage)} className="p-2 bg-white text-indigo-700 rounded-xl shadow-lg"><RefreshCw className={`w-5 h-5 ${loadingAI ? 'animate-spin' : ''}`} /></button>
                    <button onClick={() => setCapturedImage(null)} className="p-2 bg-red-500 text-white rounded-xl shadow-lg"><X className="w-5 h-5" /></button>
                  </div>
                  {loadingAI && (
                    <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center">
                      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-2" />
                      <span className="text-[10px] font-black text-indigo-950 uppercase tracking-widest">Đang trích xuất...</span>
                    </div>
                  )}
                </div>
              )}

              {!showCamera && !capturedImage && (
                <button onClick={startCamera} className="w-full py-4 bg-white border-2 border-indigo-50 text-indigo-600 rounded-2xl font-black text-xs flex items-center justify-center gap-2 hover:bg-indigo-50 transition-all">
                  <Camera className="w-5 h-5" /> CHỤP PHIẾU GIẤY
                </button>
              )}
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" />
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-slideUp">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Bệnh nhân</th>
                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Kỹ thuật</th>
                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ưu tiên</th>
                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Trạng thái</th>
                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Lịch hẹn</th>
                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center opacity-20">
                        <ClipboardList className="w-12 h-12 mb-2" />
                        <p className="text-xs font-black uppercase">Chưa có chỉ định nào</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  orders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="font-black text-slate-800">{order.patientName}</div>
                        <div className="text-[10px] font-bold text-slate-400">{order.patientId}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs font-black text-indigo-600">{order.testType}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter ${order.urgency === UrgencyLevel.VERY_URGENT ? 'bg-red-500 text-white' :
                            order.urgency === UrgencyLevel.URGENT ? 'bg-amber-400 text-white' :
                              'bg-slate-200 text-slate-600'
                          }`}>
                          {order.urgency}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${order.status === OrderStatus.SCHEDULED ? 'bg-indigo-500' :
                              order.status === OrderStatus.PENDING ? 'bg-amber-400 animate-pulse' :
                                order.status === OrderStatus.COMPLETED ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}></div>
                          <span className="text-xs font-bold text-slate-700">{order.status}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {order.scheduledTime ? (
                          <div className="bg-indigo-50 p-2 rounded-xl inline-block border border-indigo-100">
                            <div className="text-[10px] font-black text-indigo-600 uppercase mb-0.5">
                              {new Date(order.scheduledTime).toLocaleDateString('vi-VN')}
                            </div>
                            <div className="text-xs font-black text-indigo-900">
                              {new Date(order.scheduledTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} • {order.roomNumber}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Đang đợi xếp lịch</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          onClick={() => handleDelete(order.id, order.patientName)}
                          className="p-3 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                          title="Xóa chỉ định"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[2rem] shadow-2xl overflow-hidden animate-slideUp text-center p-8">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center bg-red-50 text-red-500">
              <AlertTriangle className="w-10 h-10" />
            </div>
            <h3 className="text-xl font-black text-slate-800 mb-2">{confirmModal.title}</h3>
            <p className="text-sm font-bold text-slate-500 leading-relaxed mb-8">{confirmModal.message}</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))} className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-xs">Bỏ qua</button>
              <button onClick={confirmModal.action} className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black uppercase text-xs shadow-lg shadow-red-100 hover:bg-red-600">Xóa vĩnh viễn</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorPortal;
