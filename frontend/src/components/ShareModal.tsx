import React, { useState, useEffect } from 'react';
import { X, Link2, Copy, Clock, Check, Trash2, Loader2, Share2 } from 'lucide-react';
import api from '../api/client';

interface ShareModalProps {
    isOpen: boolean;
    onClose: () => void;
    fileId: number | null;
    fileName: string;
}

const EXPIRY_OPTIONS = [
    { label: '1 天', days: 1 },
    { label: '7 天', days: 7 },
    { label: '30 天', days: 30 },
    { label: '永久', days: null },
];

const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose, fileId, fileName }) => {
    const [links, setLinks] = useState<any[]>([]);
    const [expiryDays, setExpiryDays] = useState<number | null>(7);
    const [isReadOnly, setIsReadOnly] = useState(true);
    const [creating, setCreating] = useState(false);
    const [copiedToken, setCopiedToken] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen && fileId) fetchLinks();
        if (!isOpen) setLinks([]);
    }, [isOpen, fileId]);

    const fetchLinks = async () => {
        try {
            const res = await api.get('/share/my');
            setLinks(res.data.filter((l: any) => l.file_id === fileId && l.is_active));
        } catch { /* ignore */ }
    };

    const handleCreate = async () => {
        if (!fileId) return;
        setCreating(true);
        try {
            await api.post('/share/', { file_id: fileId, expires_in_days: expiryDays, is_read_only: isReadOnly });
            fetchLinks();
        } catch { alert('创建分享链接失败'); }
        setCreating(false);
    };

    const handleRevoke = async (token: string) => {
        try {
            await api.delete(`/share/${token}`);
            fetchLinks();
        } catch { alert('撤销失败'); }
    };

    const copyLink = (token: string) => {
        const url = `${window.location.origin}/share/${token}`;
        navigator.clipboard.writeText(url);
        setCopiedToken(token);
        setTimeout(() => setCopiedToken(null), 2000);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
                <div className="p-5 border-b border-slate-100 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-sky-100 flex items-center justify-center shrink-0">
                        <Share2 className="w-5 h-5 text-sky-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-base font-bold text-slate-900">分享文件</h3>
                        <p className="text-xs text-slate-500 truncate">{fileName}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                        <X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>

                <div className="flex-1 overflow-auto p-5 space-y-5">
                    {/* Create new link */}
                    <div>
                        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">生成分享链接</h4>
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-medium text-slate-700 mb-1.5 block flex items-center gap-1"><Clock className="w-3 h-3" />有效期</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {EXPIRY_OPTIONS.map(opt => (
                                        <button
                                            key={opt.label}
                                            onClick={() => setExpiryDays(opt.days)}
                                            className={`py-2 text-sm rounded-lg border transition-colors font-medium ${expiryDays === opt.days ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-600 hover:border-sky-300'}`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-medium text-slate-700 mb-1.5 block">权限类型</label>
                                <div className="flex gap-3">
                                    {[{ label: '只读', value: true }, { label: '可编辑', value: false }].map(opt => (
                                        <button
                                            key={opt.label}
                                            onClick={() => setIsReadOnly(opt.value)}
                                            className={`flex-1 py-2 text-sm rounded-lg border transition-colors font-medium ${isReadOnly === opt.value ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-600 hover:border-sky-300'}`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <button
                                onClick={handleCreate}
                                disabled={creating}
                                className="w-full flex items-center justify-center gap-2 py-2.5 bg-sky-600 text-white rounded-xl text-sm font-medium hover:bg-sky-700 transition-colors disabled:opacity-50"
                            >
                                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                                生成链接
                            </button>
                        </div>
                    </div>

                    {/* Existing links */}
                    {links.length > 0 && (
                        <div className="border-t border-slate-100 pt-4">
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">有效分享链接</h4>
                            <div className="space-y-2">
                                {links.map(link => (
                                    <div key={link.token} className="p-3 bg-slate-50 rounded-xl flex items-center gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${link.is_read_only ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-700'}`}>
                                                    {link.is_read_only ? '只读' : '可编辑'}
                                                </span>
                                                {link.expires_at && (
                                                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                                        <Clock className="w-2.5 h-2.5" />
                                                        {new Date(link.expires_at).toLocaleDateString('zh-CN')} 过期
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 font-mono mt-1 truncate">{link.token}</p>
                                        </div>
                                        <button
                                            onClick={() => copyLink(link.token)}
                                            className={`p-1.5 rounded-lg transition-colors shrink-0 ${copiedToken === link.token ? 'bg-emerald-100 text-emerald-600' : 'hover:bg-slate-200 text-slate-400 hover:text-sky-600'}`}
                                        >
                                            {copiedToken === link.token ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                        </button>
                                        <button
                                            onClick={() => handleRevoke(link.token)}
                                            className="p-1.5 hover:bg-red-50 rounded-lg transition-colors text-slate-400 hover:text-red-500 shrink-0"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ShareModal;
