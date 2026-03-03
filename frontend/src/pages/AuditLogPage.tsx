import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { Download, Filter, Search, RefreshCw, User, Clock, Activity } from 'lucide-react';

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
    UPLOAD: { label: '上传', color: 'bg-blue-100 text-blue-700' },
    DELETE: { label: '删除', color: 'bg-red-100 text-red-700' },
    PERMANENT_DELETE: { label: '永久删除', color: 'bg-rose-100 text-rose-800' },
    RESTORE: { label: '还原', color: 'bg-emerald-100 text-emerald-700' },
    RENAME: { label: '重命名', color: 'bg-yellow-100 text-yellow-700' },
    CREATE_FOLDER: { label: '创建文件夹', color: 'bg-amber-100 text-amber-700' },
    ROLLBACK: { label: '版本回滚', color: 'bg-purple-100 text-purple-700' },
    CREATE_SHARE: { label: '创建分享', color: 'bg-sky-100 text-sky-700' },
    LOGIN: { label: '登录', color: 'bg-slate-100 text-slate-600' },
};

interface AuditLogPageProps {
    projectId?: number;
}

const AuditLogPage: React.FC<AuditLogPageProps> = () => {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchUser, setSearchUser] = useState('');
    const [filterAction, setFilterAction] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const params: any = { limit: 200 };
            if (filterAction) params.action = filterAction;
            if (startDate) params.start_date = startDate;
            if (endDate) params.end_date = endDate;
            const res = await api.get('/audit/logs', { params });
            setLogs(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [filterAction, startDate, endDate]);

    useEffect(() => { fetchLogs(); }, [fetchLogs]);

    const displayedLogs = logs.filter(log =>
        !searchUser || (log.username || '').toLowerCase().includes(searchUser.toLowerCase())
    );

    const exportCSV = () => {
        const header = ['时间', '用户', '操作', '资源类型', '资源ID', '详情'];
        const rows = displayedLogs.map(log => [
            new Date(log.timestamp).toLocaleString('zh-CN'),
            log.username || log.user_id || '',
            ACTION_LABELS[log.action]?.label || log.action,
            log.resource_type || '',
            log.resource_id || '',
            `"${(log.details || '').replace(/"/g, '""')}"`
        ]);
        const csvContent = [header, ...rows].map(row => row.join(',')).join('\n');
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `审计日志_${new Date().toLocaleDateString('zh-CN')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div>
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
                        <Activity className="w-6 h-6 text-indigo-500" />
                        操作日志
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">共 {displayedLogs.length} 条记录</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={fetchLogs}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        刷新
                    </button>
                    <button
                        onClick={exportCSV}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-500/20"
                    >
                        <Download className="w-4 h-4" />
                        导出 CSV
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="glass-card p-4 mb-6 flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[160px]">
                    <label className="text-xs font-medium text-slate-600 mb-1.5 block flex items-center gap-1"><User className="w-3 h-3" />用户名搜索</label>
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchUser}
                            onChange={e => setSearchUser(e.target.value)}
                            placeholder="搜索用户..."
                            className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                </div>
                <div className="flex-1 min-w-[160px]">
                    <label className="text-xs font-medium text-slate-600 mb-1.5 block flex items-center gap-1"><Filter className="w-3 h-3" />操作类型</label>
                    <select
                        value={filterAction}
                        onChange={e => setFilterAction(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                    >
                        <option value="">全部操作</option>
                        {Object.entries(ACTION_LABELS).map(([key, val]) => (
                            <option key={key} value={key}>{val.label}</option>
                        ))}
                    </select>
                </div>
                <div className="flex-1 min-w-[140px]">
                    <label className="text-xs font-medium text-slate-600 mb-1.5 block flex items-center gap-1"><Clock className="w-3 h-3" />开始日期</label>
                    <input
                        type="date"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
                <div className="flex-1 min-w-[140px]">
                    <label className="text-xs font-medium text-slate-600 mb-1.5 block">结束日期</label>
                    <input
                        type="date"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
            </div>

            {/* Log Table */}
            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">时间</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">用户</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">操作</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">详情</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={4} className="text-center py-12 text-slate-400">加载中...</td></tr>
                            ) : displayedLogs.length === 0 ? (
                                <tr><td colSpan={4} className="text-center py-12 text-slate-400">暂无日志记录</td></tr>
                            ) : displayedLogs.map(log => (
                                <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">
                                        {new Date(log.timestamp).toLocaleString('zh-CN')}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="flex items-center gap-2">
                                            <span className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                                                {(log.username || '?')[0].toUpperCase()}
                                            </span>
                                            <span className="font-medium text-slate-800">{log.username || log.user_id}</span>
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${ACTION_LABELS[log.action]?.color || 'bg-slate-100 text-slate-600'}`}>
                                            {ACTION_LABELS[log.action]?.label || log.action}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-slate-600 text-xs max-w-xs truncate" title={log.details}>
                                        {log.details || '—'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default AuditLogPage;
