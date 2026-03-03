import React, { useState, useEffect } from 'react';
import { Clock, Download, Tag, X, Loader2, RotateCcw, GitCompare, Check } from 'lucide-react';
import api from '../api/client';

interface VersionHistoryProps {
    isOpen: boolean;
    onClose: () => void;
    fileId: number | null;
    fileName: string;
    mimeType?: string;
    onRollback?: () => void;
}

interface DiffLine {
    type: 'added' | 'removed' | 'unchanged';
    content: string;
}

function computeDiff(oldText: string, newText: string): DiffLine[] {
    const oldLineArr = oldText.split('\n');
    const newLineArr = newText.split('\n');
    const result: DiffLine[] = [];

    const maxLen = Math.max(oldLineArr.length, newLineArr.length);
    for (let i = 0; i < maxLen; i++) {
        const o = oldLineArr[i];
        const n = newLineArr[i];
        if (o === undefined || o === null) {
            result.push({ type: 'added', content: n });
        } else if (n === undefined || n === null) {
            result.push({ type: 'removed', content: o });
        } else if (o === n) {
            result.push({ type: 'unchanged', content: o });
        } else {
            result.push({ type: 'removed', content: o });
            result.push({ type: 'added', content: n });
        }
    }
    return result;
}

const VersionHistory: React.FC<VersionHistoryProps> = ({
    isOpen, onClose, fileId, fileName, mimeType, onRollback
}) => {
    const [versions, setVersions] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [tagInputId, setTagInputId] = useState<number | null>(null);
    const [tagValue, setTagValue] = useState('');
    const [diffMode, setDiffMode] = useState(false);
    const [diffSelected, setDiffSelected] = useState<number[]>([]);
    const [diffResult, setDiffResult] = useState<DiffLine[] | null>(null);
    const [diffLoading, setDiffLoading] = useState(false);
    const [rollbackLoading, setRollbackLoading] = useState<number | null>(null);

    const isTextFile = mimeType?.startsWith('text/') || mimeType === 'application/json';

    useEffect(() => {
        if (isOpen && fileId) fetchVersions();
        if (!isOpen) {
            setDiffMode(false);
            setDiffSelected([]);
            setDiffResult(null);
            setTagInputId(null);
        }
    }, [isOpen, fileId]);

    const fetchVersions = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/files/${fileId}/versions`);
            setVersions(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (versionId: number) => {
        const res = await api.get(`/files/versions/${versionId}/download`);
        window.open(res.data.url, '_blank');
    };

    const handleTagSave = async (versionId: number) => {
        try {
            await api.patch(`/files/versions/${versionId}/tag`, { tag: tagValue });
            setTagInputId(null);
            setTagValue('');
            fetchVersions();
        } catch {
            alert('标签保存失败');
        }
    };

    const handleRollback = async (versionId: number) => {
        if (!fileId) return;
        setRollbackLoading(versionId);
        try {
            await api.post(`/files/${fileId}/rollback/${versionId}`);
            fetchVersions();
            onRollback?.();
            alert('✅ 回滚成功！已创建新版本。');
        } catch {
            alert('回滚失败');
        } finally {
            setRollbackLoading(null);
        }
    };

    const toggleDiffSelect = (versionId: number) => {
        if (diffSelected.includes(versionId)) {
            setDiffSelected(diffSelected.filter(id => id !== versionId));
        } else if (diffSelected.length < 2) {
            setDiffSelected([...diffSelected, versionId]);
        }
    };

    const handleDiff = async () => {
        if (diffSelected.length !== 2) return;
        setDiffLoading(true);
        setDiffResult(null);
        try {
            const [urlA, urlB] = await Promise.all(diffSelected.map((id: number) =>
                api.get(`/files/versions/${id}/download`).then((r: any) => r.data.url as string)
            ));
            const [textA, textB] = await Promise.all([
                fetch(urlA).then(r => r.text()),
                fetch(urlB).then(r => r.text())
            ]);
            setDiffResult(computeDiff(textA, textB));
        } catch {
            alert('获取 Diff 失败');
        } finally {
            setDiffLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/20 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="w-full max-w-lg h-full bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">版本历史</h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[300px]">{fileName}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {isTextFile && (
                            <button
                                onClick={() => { setDiffMode(!diffMode); setDiffSelected([]); setDiffResult(null); }}
                                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${diffMode ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                            >
                                <GitCompare className="w-3.5 h-3.5" />
                                {diffMode ? '退出对比' : '版本对比'}
                            </button>
                        )}
                        <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                            <X className="w-5 h-5 text-slate-400" />
                        </button>
                    </div>
                </div>

                {diffMode && isTextFile && (
                    <div className="px-5 py-3 bg-violet-50 border-b border-violet-100 flex items-center justify-between">
                        <p className="text-xs text-violet-700">
                            {diffSelected.length === 0 && '请选择两个版本进行对比'}
                            {diffSelected.length === 1 && '再选一个版本'}
                            {diffSelected.length === 2 && '点击"查看对比"'}
                        </p>
                        {diffSelected.length === 2 && (
                            <button
                                onClick={handleDiff}
                                disabled={diffLoading}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 text-white text-xs font-medium rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50"
                            >
                                {diffLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <GitCompare className="w-3 h-3" />}
                                查看对比
                            </button>
                        )}
                    </div>
                )}

                <div className="flex-1 overflow-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center h-40 gap-3 text-slate-400">
                            <Loader2 className="w-8 h-8 animate-spin" />
                            <p className="text-sm">读取历史中...</p>
                        </div>
                    ) : diffResult ? (
                        <div className="p-4">
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="text-sm font-bold text-slate-800">版本差异 (Diff)</h4>
                                <button onClick={() => setDiffResult(null)} className="text-xs text-slate-500 hover:text-slate-700">返回列表</button>
                            </div>
                            <div className="rounded-xl overflow-hidden border border-slate-200 font-mono text-xs">
                                {diffResult.map((line, i) => (
                                    <div key={i} className={`px-3 py-0.5 whitespace-pre-wrap ${line.type === 'added' ? 'bg-emerald-50 text-emerald-800 border-l-4 border-emerald-400' :
                                        line.type === 'removed' ? 'bg-red-50 text-red-800 border-l-4 border-red-400' :
                                            'text-slate-600'
                                        }`}>
                                        <span className="mr-2 opacity-50">{line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}</span>
                                        {line.content}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="p-5 space-y-5">
                            {versions.map((v, i) => (
                                <div key={v.id} className="relative pl-8 group">
                                    {i < versions.length - 1 && (
                                        <div className="absolute left-[11px] top-6 bottom-[-20px] w-0.5 bg-slate-100 group-hover:bg-blue-100 transition-colors" />
                                    )}
                                    {diffMode ? (
                                        <button
                                            onClick={() => toggleDiffSelect(v.id)}
                                            className={`absolute left-0 top-1.5 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all z-10 ${diffSelected.includes(v.id) ? 'bg-violet-600 border-violet-600' : 'bg-white border-slate-200 hover:border-violet-400'
                                                }`}
                                        >
                                            {diffSelected.includes(v.id) && <Check className="w-3 h-3 text-white" />}
                                        </button>
                                    ) : (
                                        <div className="absolute left-0 top-1.5 w-6 h-6 bg-white border-2 border-slate-200 rounded-full flex items-center justify-center group-hover:border-blue-400 transition-colors z-10">
                                            <div className="w-2 h-2 bg-slate-300 rounded-full group-hover:bg-blue-500 transition-colors" />
                                        </div>
                                    )}

                                    <div className="bg-slate-50 rounded-xl p-4 hover:bg-blue-50/50 transition-colors">
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded uppercase">V{v.version_number}</span>
                                            <div className="flex items-center gap-1 text-[10px] text-slate-400">
                                                <Clock className="w-3 h-3" />
                                                {new Date(v.created_at).toLocaleString('zh-CN')}
                                            </div>
                                        </div>

                                        <p className="text-sm text-slate-700 mb-3">{v.commit_message || '无提交描述'}</p>

                                        {/* Tag */}
                                        {tagInputId === v.id ? (
                                            <div className="flex items-center gap-2 mb-3">
                                                <input
                                                    autoFocus
                                                    value={tagValue}
                                                    onChange={e => setTagValue(e.target.value)}
                                                    placeholder="输入标签..."
                                                    className="flex-1 text-xs px-2 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    onKeyDown={e => e.key === 'Enter' && handleTagSave(v.id)}
                                                />
                                                <button onClick={() => handleTagSave(v.id)} className="text-xs px-2 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700">保存</button>
                                                <button onClick={() => setTagInputId(null)} className="text-xs px-2 py-1.5 text-slate-400 hover:text-slate-600">取消</button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-1.5 mb-3 cursor-pointer group/tag" onClick={() => { setTagInputId(v.id); setTagValue(v.tag || ''); }}>
                                                <Tag className="w-3 h-3 text-slate-400 group-hover/tag:text-blue-400" />
                                                <span className={`text-xs ${v.tag ? 'text-blue-600 font-medium' : 'text-slate-400 italic'} group-hover/tag:text-blue-600`}>
                                                    {v.tag || '点击添加标签'}
                                                </span>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-2 flex-wrap">
                                            <button
                                                onClick={() => handleDownload(v.id)}
                                                className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 px-2 py-1 hover:bg-blue-100 rounded-lg transition-colors"
                                            >
                                                <Download className="w-3 h-3" />
                                                下载
                                            </button>
                                            {i !== 0 && (
                                                <button
                                                    onClick={() => handleRollback(v.id)}
                                                    disabled={rollbackLoading === v.id}
                                                    className="flex items-center gap-1 text-xs font-medium text-amber-600 hover:text-amber-700 px-2 py-1 hover:bg-amber-50 rounded-lg transition-colors disabled:opacity-50"
                                                >
                                                    {rollbackLoading === v.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                                                    回滚至此版本
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {versions.length === 0 && (
                                <p className="text-center py-16 text-sm text-slate-400 italic">暂无版本记录</p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VersionHistory;
