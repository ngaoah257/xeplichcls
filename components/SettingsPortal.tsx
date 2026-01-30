
import React, { useState, useRef } from 'react';
import { 
  Settings, 
  Database, 
  Cpu, 
  Hospital, 
  ToggleLeft, 
  ToggleRight, 
  Trash2, 
  Save, 
  CheckCircle,
  Layout,
  Plus,
  X,
  MapPin,
  Activity,
  Users,
  ShieldCheck,
  UserPlus,
  Key,
  Mail,
  MoreVertical,
  AlertCircle,
  Loader2,
  Lock,
  Download,
  Upload,
  FileText,
  Smartphone,
  CreditCard,
  Briefcase,
  Layers,
  HardDrive,
  Terminal,
  Copy,
  Edit2,
  Check,
  Ban
} from 'lucide-react';
import { SystemSettings, TestType, RoomConfig, User, Role } from '../types.ts';
import { supabase } from '../supabaseClient.ts';
import * as XLSX from 'xlsx';

interface SettingsPortalProps {
  currentUser: User;
  users: User[];
  settings: SystemSettings;
  onSave: (newSettings: SystemSettings) => void;
  onResetData: () => void;
}

const SettingsPortal: React.FC<SettingsPortalProps> = ({ currentUser, users, settings, onSave, onResetData }) => {
  const [localSettings, setLocalSettings] = useState<SystemSettings>(settings);
  const [saveStatus, setSaveStatus] = useState(false);
  const [activeTab, setActiveTab] = useState<'system' | 'users' | 'infrastructure'>('system');

  // State for User Management
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingUser, setEditingUser] = useState<(User & { password?: string }) | null>(null);
  const [newUser, setNewUser] = useState({
    fullName: '',
    username: '',
    password: '',
    role: 'doctor' as Role,
    cchn: '',
    department: '',
    phone: ''
  });
  const [loadingUserAction, setLoadingUserAction] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{id: string, email: string} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    onSave(localSettings);
    setSaveStatus(true);
    setTimeout(() => setSaveStatus(false), 2000);
  };

  const toggleTestType = (type: TestType) => {
    const current = localSettings.allowedTestTypes;
    if (current.includes(type)) {
      setLocalSettings({ ...localSettings, allowedTestTypes: current.filter(t => t !== type) });
    } else {
      setLocalSettings({ ...localSettings, allowedTestTypes: [...current, type] });
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoadingUserAction(true);
    setDbError(null);
    const email = newUser.username.includes('@') ? newUser.username : `${newUser.username}@medlink.vn`;
    try {
      const { error } = await supabase.from('medlink_users').insert([{
        full_name: newUser.fullName,
        email: email,
        password: newUser.password,
        role: newUser.role,
        cchn: newUser.cchn,
        department: newUser.department,
        phone: newUser.phone,
        is_approved: true
      }]);
      
      if (error) throw error;
      
      setShowAddUser(false);
      setNewUser({ fullName: '', username: '', password: '', role: 'doctor', cchn: '', department: '', phone: '' });
    } catch (err: any) {
      setDbError(err.message);
    } finally {
      setLoadingUserAction(false);
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !supabase) return;
    setLoadingUserAction(true);
    try {
      const updateData: any = {
        full_name: editingUser.fullName,
        email: editingUser.email,
        role: editingUser.role,
        phone: editingUser.phone,
        department: editingUser.department,
        cchn: editingUser.cchn
      };

      // Chỉ cập nhật mật khẩu nếu Admin nhập mật khẩu mới
      if (editingUser.password && editingUser.password.trim() !== '') {
        updateData.password = editingUser.password;
      }

      const { error } = await supabase
        .from('medlink_users')
        .update(updateData)
        .eq('id', editingUser.id);

      if (error) throw error;
      setEditingUser(null);
    } catch (err: any) {
      alert("Lỗi cập nhật: " + err.message);
    } finally {
      setLoadingUserAction(false);
    }
  };

  const toggleApproval = async (id: string, currentStatus: boolean) => {
    if (!supabase) return;
    try {
      const { error } = await supabase
        .from('medlink_users')
        .update({ is_approved: !currentStatus })
        .eq('id', id);
      if (error) throw error;
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    }
  };

  const handleDeleteUser = async () => {
    if (!confirmDelete || !supabase) return;
    setLoadingUserAction(true);
    try {
      const { error } = await supabase.from('medlink_users').delete().eq('id', confirmDelete.id);
      if (error) throw error;
      setConfirmDelete(null);
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setLoadingUserAction(false);
    }
  };

  const sqlCode = `ALTER TABLE medlink_users ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT TRUE;
ALTER TABLE medlink_users DROP CONSTRAINT IF EXISTS medlink_users_role_check;
ALTER TABLE medlink_users ADD CONSTRAINT medlink_users_role_check 
CHECK (role IN ('admin', 'doctor', 'radiology', 'yhhn', 'settings', 'nspq'));`;

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fadeIn pb-20 text-left">
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-200/50 rounded-2xl w-fit">
        <button onClick={() => setActiveTab('system')} className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all ${activeTab === 'system' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-indigo-500'}`}><Settings className="w-4 h-4" /> Vận hành</button>
        <button onClick={() => setActiveTab('infrastructure')} className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all ${activeTab === 'infrastructure' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-indigo-500'}`}><Layers className="w-4 h-4" /> Hạ tầng & Kỹ thuật</button>
        <button onClick={() => setActiveTab('users')} className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all ${activeTab === 'users' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-indigo-500'}`}><Users className="w-4 h-4" /> Nhân sự</button>
      </div>

      {activeTab === 'system' && (
        <div className="space-y-8">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm animate-fadeIn">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-600 rounded-2xl text-white"><Settings className="w-6 h-6" /></div>
                <div>
                  <h3 className="text-xl font-black text-slate-800 tracking-tight">Cấu hình vận hành</h3>
                  <p className="text-[11px] text-slate-400 font-black uppercase tracking-widest">Hospital Information Systems</p>
                </div>
              </div>
              <button onClick={handleSave} className={`flex items-center gap-2 px-8 py-4 rounded-2xl font-black transition-all ${saveStatus ? 'bg-emerald-500 text-white shadow-emerald-100' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xl shadow-indigo-100'}`}>
                {saveStatus ? <CheckCircle className="w-5 h-5" /> : <Save className="w-5 h-5" />}
                {saveStatus ? 'ĐÃ LƯU' : 'LƯU THIẾT LẬP'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-6">
                <div><label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Tên bệnh viện</label><input type="text" value={localSettings.hospitalName} onChange={e => setLocalSettings({...localSettings, hospitalName: e.target.value})} className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-700 outline-none" /></div>
              </div>
              <div className="space-y-6">
                <div className="flex items-center justify-between p-5 bg-slate-50 border border-slate-200 rounded-3xl">
                  <div><div className="text-sm font-black text-slate-800">Tự động số hóa phiếu khám</div></div>
                  <button onClick={() => setLocalSettings({...localSettings, enabledAI: !localSettings.enabledAI})}>{localSettings.enabledAI ? <ToggleRight className="w-10 h-10 text-indigo-600" /> : <ToggleLeft className="w-10 h-10 text-slate-300" />}</button>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-slate-900 p-8 rounded-3xl shadow-xl">
             <div className="flex items-center justify-between mb-6"><div className="flex items-center gap-3 text-indigo-400"><Terminal className="w-6 h-6" /><div><h3 className="text-white font-black text-sm uppercase tracking-widest">Database Fixer</h3></div></div><button onClick={() => {navigator.clipboard.writeText(sqlCode); alert("Đã copy SQL!");}} className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase">Copy SQL</button></div>
             <pre className="text-indigo-300 text-xs font-mono bg-slate-950 p-6 rounded-2xl">{sqlCode}</pre>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm min-h-[600px] flex flex-col animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8 text-left">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-indigo-600 rounded-2xl text-white"><ShieldCheck className="w-6 h-6" /></div>
              <div><h3 className="text-xl font-black text-slate-800 tracking-tight">Quản lý nhân sự</h3><p className="text-[11px] text-slate-400 font-black uppercase tracking-widest">Personnel & Access Control</p></div>
            </div>
            <button onClick={() => { setShowAddUser(!showAddUser); setEditingUser(null); }} className={`flex items-center gap-2 px-6 py-4 rounded-2xl font-black text-xs transition-all shadow-xl ${showAddUser ? 'bg-slate-100 text-slate-600' : 'bg-indigo-600 text-white shadow-indigo-100'}`}>
              {showAddUser ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />} {showAddUser ? 'HỦY BỎ' : 'THÊM NHÂN VIÊN'}
            </button>
          </div>

          {(showAddUser || editingUser) && (
            <div className="mb-10 p-8 bg-slate-50 border border-slate-200 rounded-[2rem] animate-slideDown shadow-inner text-left">
              <h4 className="text-xs font-black text-indigo-600 uppercase mb-6">{editingUser ? 'Cập nhật tài khoản nhân viên' : 'Đăng ký nhân viên mới'}</h4>
              <form onSubmit={editingUser ? handleEditUser : handleCreateUser} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div><label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Họ và tên</label>
                    <input required type="text" value={editingUser ? editingUser.fullName : newUser.fullName} onChange={e => editingUser ? setEditingUser({...editingUser, fullName: e.target.value}) : setNewUser({...newUser, fullName: e.target.value})} className="w-full px-4 py-4 bg-white border border-slate-200 rounded-2xl font-bold" />
                  </div>
                  <div><label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Số điện thoại</label>
                    <input type="text" value={editingUser ? editingUser.phone : newUser.phone} onChange={e => editingUser ? setEditingUser({...editingUser, phone: e.target.value}) : setNewUser({...newUser, phone: e.target.value})} className="w-full px-4 py-4 bg-white border border-slate-200 rounded-2xl font-bold" />
                  </div>
                  <div><label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Khoa / Phòng</label>
                    <input type="text" value={editingUser ? editingUser.department : newUser.department} onChange={e => editingUser ? setEditingUser({...editingUser, department: e.target.value}) : setNewUser({...newUser, department: e.target.value})} className="w-full px-4 py-4 bg-white border border-slate-200 rounded-2xl font-bold" />
                  </div>
                  <div><label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Vai trò</label>
                    <select value={editingUser ? editingUser.role : newUser.role} onChange={e => editingUser ? setEditingUser({...editingUser, role: e.target.value as Role}) : setNewUser({...newUser, role: e.target.value as Role})} className="w-full px-4 py-4 bg-white border border-slate-200 rounded-2xl font-bold">
                      <option value="doctor">Bác sĩ Chỉ định</option><option value="radiology">KTV/BS CĐHA</option><option value="yhhn">KTV/BS Y học hạt nhân</option><option value="nspq">KTV/BS Nội soi PQ</option><option value="admin">Quản trị viên</option>
                    </select>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Tên đăng nhập (Email)</label>
                    <input 
                      required 
                      type="text" 
                      value={editingUser ? editingUser.email : newUser.username} 
                      onChange={e => editingUser ? setEditingUser({...editingUser, email: e.target.value}) : setNewUser({...newUser, username: e.target.value})} 
                      className="w-full px-4 py-4 bg-white border border-slate-200 rounded-2xl font-bold" 
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">
                      {editingUser ? 'Mật khẩu mới (Bỏ trống nếu không đổi)' : 'Mật khẩu'}
                    </label>
                    <input 
                      required={!editingUser} 
                      type="password" 
                      value={editingUser ? (editingUser.password || '') : newUser.password} 
                      onChange={e => editingUser ? setEditingUser({...editingUser, password: e.target.value}) : setNewUser({...newUser, password: e.target.value})} 
                      className="w-full px-4 py-4 bg-white border border-slate-200 rounded-2xl font-bold" 
                    />
                  </div>
                  
                  <div className="flex items-end">
                    {editingUser ? (
                      <div className="flex gap-3 w-full">
                        <button type="button" onClick={() => setEditingUser(null)} className="flex-1 py-4 font-black text-slate-400 uppercase text-xs">Hủy</button>
                        <button type="submit" disabled={loadingUserAction} className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg flex items-center justify-center gap-2">
                          {loadingUserAction ? <Loader2 className="w-5 h-5 animate-spin" /> : 'LƯU THAY ĐỔI'}
                        </button>
                      </div>
                    ) : (
                      <button type="submit" disabled={loadingUserAction} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg flex items-center justify-center gap-2">
                        {loadingUserAction ? <Loader2 className="w-5 h-5 animate-spin" /> : 'TẠO TÀI KHOẢN'}
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          )}

          <div className="flex-1 overflow-hidden rounded-[2rem] border border-slate-100 shadow-sm bg-slate-50/30">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-100/50">
                    <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Nhân sự</th>
                    <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Vai trò</th>
                    <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Duyệt</th>
                    <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map(u => (
                    <tr key={u.id} className="group bg-white hover:bg-indigo-50/30 transition-all">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm shadow-sm ${u.isApproved ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>{u.fullName.split(' ').pop()?.charAt(0)}</div>
                          <div><div className="font-black text-slate-800 text-sm">{u.fullName}</div><div className="text-[10px] font-bold text-slate-400">{u.email}</div></div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${u.role === 'admin' ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>{u.role}</span>
                      </td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => toggleApproval(u.id, u.isApproved ?? true)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${u.isApproved ? 'bg-emerald-500' : 'bg-slate-300'}`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${u.isApproved ? 'translate-x-6' : 'translate-x-1'}`} />
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                           <button onClick={() => { setEditingUser({...u, password: ''}); setShowAddUser(false); }} className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl shadow-sm border border-transparent hover:border-slate-100"><Edit2 className="w-4 h-4" /></button>
                           {u.email !== currentUser.email && <button onClick={() => setConfirmDelete({id: u.id, email: u.email || ''})} className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-white rounded-xl shadow-sm border border-transparent hover:border-red-100"><Trash2 className="w-4 h-4" /></button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white w-full max-sm rounded-[2.5rem] shadow-2xl overflow-hidden animate-slideUp text-center p-10"><div className="w-20 h-20 rounded-3xl mx-auto mb-6 flex items-center justify-center bg-red-50 text-red-500"><Trash2 className="w-10 h-10" /></div><h3 className="text-xl font-black text-slate-800 mb-2">Xác nhận xóa</h3><p className="text-sm font-bold text-slate-500 mb-8">Bạn có chắc muốn xóa nhân sự này?</p><div className="flex gap-3"><button onClick={() => setConfirmDelete(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black uppercase text-xs">Hủy bỏ</button><button onClick={handleDeleteUser} disabled={loadingUserAction} className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black uppercase text-xs shadow-lg flex items-center justify-center gap-2">{loadingUserAction ? <Loader2 className="w-4 h-4 animate-spin" /> : 'XÁC NHẬN XÓA'}</button></div></div>
        </div>
      )}
    </div>
  );
};

export default SettingsPortal;
