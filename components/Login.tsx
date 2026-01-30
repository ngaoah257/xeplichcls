
import React, { useState, useEffect } from 'react';
import { Lock, Mail, ArrowRight, Activity, ShieldCheck, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { User, Role } from '../types.ts';
import { supabase } from '../supabaseClient.ts';

interface LoginProps {
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedEmail = localStorage.getItem('medlink_remembered_email');
    const savedPassword = localStorage.getItem('medlink_remembered_pwd');
    if (savedEmail && savedPassword) {
      setEmail(savedEmail.split('@')[0]);
      try {
        setPassword(atob(savedPassword));
      } catch (e) {
        setPassword('');
      }
      setRememberMe(true);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const input = email.trim();
    const isFullEmail = input.includes('@');

    try {
      if (!supabase) throw new Error("Chưa khởi tạo Supabase Client.");

      console.log("--- BẮT ĐẦU ĐĂNG NHẬP ---");
      console.log("Dữ liệu nhập:", input);

      let query = supabase
        .from('medlink_users')
        .select('*')
        .eq('password', password.trim());

      // Nếu người dùng nhập đầy đủ email (có @), tìm chính xác email đó
      // Nếu chỉ nhập username (không có @), tìm các email khớp với đuôi .vn hoặc .com
      if (isFullEmail) {
        query = query.eq('email', input);
      } else {
        query = query.or(`email.eq.${input}@medlink.vn,email.eq.${input}@medlink.com`);
      }

      const { data: users, error: fetchError } = await query;

      if (fetchError) {
        console.error("Lỗi Supabase:", fetchError);
        throw new Error(`Lỗi kết nối database: ${fetchError.message}`);
      }

      console.log("Số lượng user tìm thấy:", users?.length || 0);

      if (users && users.length > 0) {
        const foundUser = users[0];
        console.log("Đã tìm thấy User ID:", foundUser.id);

        if (foundUser.is_approved === false) {
          setError('Tài khoản của bạn đang bị tạm khóa.');
          setLoading(false);
          return;
        }

        if (rememberMe) {
          localStorage.setItem('medlink_remembered_email', foundUser.email);
          localStorage.setItem('medlink_remembered_pwd', btoa(password));
        } else {
          localStorage.removeItem('medlink_remembered_email');
          localStorage.removeItem('medlink_remembered_pwd');
        }

        const user: User = {
          id: foundUser.id, // Sử dụng UUID chính xác từ Supabase
          username: foundUser.email.split('@')[0],
          fullName: foundUser.full_name,
          role: foundUser.role as Role,
          email: foundUser.email,
          isApproved: foundUser.is_approved
        };
        onLogin(user);
      } else {
        setError(`Sai tài khoản hoặc mật khẩu. Hệ thống đã kiểm tra cả đuôi @medlink.vn và @medlink.com.`);
      }
    } catch (err: any) {
      setError(err.message || 'Lỗi hệ thống không xác định.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-10 animate-fadeIn">
          <div className="inline-flex p-5 bg-indigo-600 rounded-[2rem] shadow-2xl shadow-indigo-200 mb-6">
            <Activity className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-black text-slate-800 tracking-tighter">MedLink CLS</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.3em] mt-3">Smart Radiology Coordination</p>
        </div>

        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl shadow-slate-200 border border-slate-100 animate-slideUp">
          <form onSubmit={handleLogin} className="space-y-6 text-left">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Tên đăng nhập / Email</label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                <input 
                  type="text" 
                  required 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  className="w-full pl-14 pr-6 py-5 bg-slate-50 border border-slate-100 rounded-3xl outline-none focus:ring-4 focus:ring-indigo-100 transition-all font-bold text-slate-700" 
                  placeholder="admin hoặc manhtc..." 
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-2">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                <input 
                  type="password" 
                  required 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  className="w-full pl-14 pr-6 py-5 bg-slate-50 border border-slate-100 rounded-3xl outline-none focus:ring-4 focus:ring-indigo-100 transition-all font-bold text-slate-700" 
                  placeholder="••••••••" 
                />
              </div>
            </div>

            <div className="flex items-center justify-between px-2">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    className="sr-only" 
                    checked={rememberMe} 
                    onChange={() => setRememberMe(!rememberMe)} 
                  />
                  <div className={`w-6 h-6 rounded-lg border-2 transition-all flex items-center justify-center ${rememberMe ? 'bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-100' : 'bg-white border-slate-200 group-hover:border-indigo-300'}`}>
                    {rememberMe && <CheckCircle2 className="w-4 h-4 text-white" />}
                  </div>
                </div>
                <span className={`text-[11px] font-black uppercase tracking-wider transition-colors ${rememberMe ? 'text-indigo-600' : 'text-slate-400'}`}>Ghi nhớ đăng nhập</span>
              </label>
            </div>

            {error && (
              <div className="p-4 bg-red-50 rounded-2xl flex items-start gap-3 text-red-600 text-[11px] font-bold animate-fadeIn leading-relaxed">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading} 
              className="w-full py-6 bg-indigo-600 text-white rounded-[1.5rem] font-black shadow-2xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-3"
            >
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <>ĐĂNG NHẬP <ArrowRight className="w-6 h-6" /></>
              )}
            </button>
          </form>

          <div className="mt-10 pt-10 border-t border-slate-50 flex items-center justify-center gap-2 text-slate-300 text-[10px] font-black uppercase tracking-widest">
            <ShieldCheck className="w-4 h-4" /> Secure MedLink Access
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
