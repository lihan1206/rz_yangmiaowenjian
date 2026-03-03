import React, { useState, useEffect } from 'react';
import { X, Shield, Plus, Trash2, Loader2 } from 'lucide-react';
import api from '../api/client';

interface PermissionModalProps {
    isOpen: boolean;
    onClose: () => void;
    fileId: number | null;
    fileName: string;
}

const PERM_LABELS = [
    { key: 'can_read', label: '读取', color: 'text-blue-600' },
    { key: 'can_write', label: '写入', color: 'text-emerald-600' },
    { key: 'can_delete', label: '删除', color: 'text-red-600' },
    { key: 'can_share', label: '分享', color: 'text-purple-600' },
];

const PermissionModal: React.FC<PermissionModalProps> = ({ isOpen, onClose, fileId, fileName }) => {
    const [permissions, setPermissions] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [newPerm, setNewPerm] = useState({ can_read: true, can_write: false, can_delete: false, can_share: false });

    useEffect(() => {
        if (!isOpen || !fileId) return;
        fetchPermissions();
        fetchUsers();
    }, [isOpen, fileId]);

    const fetchPermissions = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/permissions/file/${fileId}`);
            setPermissions(res.data);
        } catch { /* ignore */ }
        setLoading(false);
    };

    const fetchUsers = async () => {
        try {
            const res = await api.get('/audit/users');
            setUsers(res.data);
        } catch { /* non-admin */ }
    };

    const handleAdd = async () => {
        if (!selectedUserId || !fileId) return;
        try {
            await api.post(`/permissions/file/${fileId}`, { user_id: selectedUserId, ...newPerm });
            fetchPermissions();
            setSelectedUserId(null);
        } catch { alert('设置权限失败'); }
    };

    const handleDelete = async (permId: number) => {
        try {
            await api.delete(`/permissions/${permId}`);
            fetchPermissions();
        } catch { alert('删除权限失败'); }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
                <div className="p-5 border-b border-slate-100 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                        <Shield className="w-5 h-5 text-purple-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-base font-bold text-slate-900">权限管理</h3>
                        <p className="text-xs text-slate-500 truncate">{fileName}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                        <X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>

                <div className="flex-1 overflow-auto p-5 space-y-5">
                    {/* Current permissions */}
                    <div>
                        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">当前权限</h4>
                        {loading ? (
                            <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>
                        ) : permissions.length === 0 ? (
                            <p className="text-sm text-slate-400 italic text-center py-4">未设置特定权限（默认所有人只读）</p>
                        ) : (
                            <div className="space-y-2">
                                {permissions.map(p => (
                                    <div key={p.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                            {(p.user?.username || '?')[0].toUpperCase()}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-slate-800">{p.user?.username || `用户 ${p.user_id}`}</p>
                                            <div className="flex gap-2 mt-1 flex-wrap">
                                                {PERM_LABELS.map(pl => (
                                                    <span key={pl.key} className={`text-[10px] font-medium ${(p as any)[pl.key] ? pl.color : 'text-slate-300'}`}>
                                                        {(p as any)[pl.key] ? '✓' : '✗'} {pl.label}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                        <button onClick={() => handleDelete(p.id)} className="p-1.5 hover:bg-red-50 rounded-lg transition-colors text-slate-400 hover:text-red-500">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Add new permission */}
                    {users.length > 0 && (
                        <div className="border-t border-slate-100 pt-4">
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">添加权限</h4>
                            <select
                                value={selectedUserId || ''}
                                onChange={e => setSelectedUserId(Number(e.target.value))}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 mb-3"
                            >
                                <option value="">-- 选择用户 --</option>
                                {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                            </select>
                            <div className="flex gap-4 mb-3 flex-wrap">
                                {PERM_LABELS.map(pl => (
                                    <label key={pl.key} className="flex items-center gap-1.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={(newPerm as any)[pl.key]}
                                            onChange={e => setNewPerm(prev => ({ ...prev, [pl.key]: e.target.checked }))}
                                            className="w-4 h-4 rounded accent-purple-600"
                                        />
                                        <span className="text-sm text-slate-700">{pl.label}</span>
                                    </label>
                                ))}
                            </div>
                            <button
                                onClick={handleAdd}
                                disabled={!selectedUserId}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <Plus className="w-4 h-4" />保存权限
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PermissionModal;
