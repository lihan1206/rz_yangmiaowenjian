import React, { useState, useEffect } from 'react';
import { X, MessageSquare, Send, Trash2, Loader2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

interface CommentsPanelProps {
    isOpen: boolean;
    onClose: () => void;
    fileId: number | null;
    fileName: string;
}

const CommentsPanel: React.FC<CommentsPanelProps> = ({ isOpen, onClose, fileId, fileName }) => {
    const { user } = useAuth();
    const [comments, setComments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen && fileId) fetchComments();
        if (!isOpen) setComments([]);
    }, [isOpen, fileId]);

    const fetchComments = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/comments/file/${fileId}`);
            setComments(res.data);
        } catch { /* ignore */ }
        setLoading(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim() || !fileId) return;
        setSubmitting(true);
        try {
            await api.post(`/comments/file/${fileId}`, { content: newComment.trim() });
            setNewComment('');
            fetchComments();
        } catch { alert('评论发布失败'); }
        setSubmitting(false);
    };

    const handleDelete = async (commentId: number) => {
        try {
            await api.delete(`/comments/${commentId}`);
            fetchComments();
        } catch { alert('删除失败'); }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/20 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="w-full max-w-sm h-full bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-sky-500" />
                            评论与批注
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[220px]">{fileName}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                        <X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>

                <div className="flex-1 overflow-auto p-5 space-y-4">
                    {loading ? (
                        <div className="flex justify-center py-10">
                            <Loader2 className="w-6 h-6 animate-spin text-slate-300" />
                        </div>
                    ) : comments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-slate-300">
                            <MessageSquare className="w-12 h-12 mb-3 opacity-30" />
                            <p className="text-sm">暂无评论，来添加第一条吧</p>
                        </div>
                    ) : comments.map(c => (
                        <div key={c.id} className="flex gap-3 group">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                {(c.user?.username || '?')[0].toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-semibold text-slate-800">{c.user?.username || `用户 ${c.user_id}`}</span>
                                    <div className="flex items-center gap-1">
                                        <span className="text-[10px] text-slate-400">
                                            {new Date(c.created_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {(c.user_id === (user as any)?.id || (user as any)?.role === 'admin') && (
                                            <button
                                                onClick={() => handleDelete(c.id)}
                                                className="p-1 opacity-0 group-hover:opacity-100 hover:bg-red-50 rounded transition-all text-slate-300 hover:text-red-500 ml-1"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <p className="text-sm text-slate-700 mt-1 leading-relaxed">{c.content}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <form onSubmit={handleSubmit} className="p-4 border-t border-slate-100 bg-slate-50">
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={newComment}
                            onChange={e => setNewComment(e.target.value)}
                            placeholder="添加评论..."
                            className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
                        />
                        <button
                            type="submit"
                            disabled={!newComment.trim() || submitting}
                            className="px-4 py-2.5 bg-sky-600 text-white rounded-xl text-sm hover:bg-sky-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center"
                        >
                            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CommentsPanel;
