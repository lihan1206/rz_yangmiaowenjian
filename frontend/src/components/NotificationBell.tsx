import React, { useState, useEffect, useRef } from 'react';
import { Bell, Check } from 'lucide-react';
import api from '../api/client';

const NotificationBell: React.FC = () => {
    const [count, setCount] = useState(0);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    // 轮询未读数
    useEffect(() => {
        const poll = async () => {
            try {
                const res = await api.get('/notifications/unread-count');
                setCount(res.data.count);
            } catch { /* ignore */ }
        };
        poll();
        const iv = setInterval(poll, 30000); // 每30秒轮询一次
        return () => clearInterval(iv);
    }, []);

    const fetchNotifications = async () => {
        try {
            const res = await api.get('/notifications/');
            setNotifications(res.data);
        } catch { /* ignore */ }
    };

    const handleOpen = () => {
        setOpen(!open);
        if (!open) fetchNotifications();
    };

    const markAllRead = async () => {
        try {
            await api.post('/notifications/read-all');
            setCount(0);
            setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        } catch { /* ignore */ }
    };

    // Close on outside click
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    return (
        <div className="relative" ref={ref}>
            <button
                onClick={handleOpen}
                className="relative p-2 hover:bg-slate-100 rounded-lg transition-colors"
                title="通知"
            >
                <Bell className="w-5 h-5 text-slate-500" />
                {count > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full px-1 shadow">
                        {count > 99 ? '99+' : count}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">消息通知</h3>
                        {count > 0 && (
                            <button
                                onClick={markAllRead}
                                className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                            >
                                <Check className="w-3 h-3" />全部已读
                            </button>
                        )}
                    </div>
                    <div className="max-h-72 overflow-auto">
                        {notifications.length === 0 ? (
                            <div className="py-10 flex flex-col items-center text-slate-300">
                                <Bell className="w-8 h-8 mb-2 opacity-30" />
                                <p className="text-xs">暂无通知</p>
                            </div>
                        ) : notifications.map(n => (
                            <div
                                key={n.id}
                                className={`px-4 py-3 border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors ${!n.is_read ? 'bg-blue-50/50' : ''}`}
                            >
                                {!n.is_read && (
                                    <span className="inline-block w-1.5 h-1.5 bg-blue-500 rounded-full mr-2 mb-0.5" />
                                )}
                                <p className="text-sm text-slate-700 leading-snug">{n.message}</p>
                                <p className="text-[10px] text-slate-400 mt-1">
                                    {new Date(n.created_at).toLocaleString('zh-CN')}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
