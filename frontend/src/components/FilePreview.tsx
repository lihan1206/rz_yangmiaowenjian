import React, { useState, useEffect } from 'react';
import { X, Loader2, FileText, Image, File } from 'lucide-react';
import api from '../api/client';

interface FilePreviewProps {
    isOpen: boolean;
    onClose: () => void;
    fileId: number | null;
    fileName: string;
}

const FilePreview: React.FC<FilePreviewProps> = ({ isOpen, onClose, fileId, fileName }) => {
    const [loading, setLoading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [mimeType, setMimeType] = useState<string>('');
    const [textContent, setTextContent] = useState<string>('');

    useEffect(() => {
        if (!isOpen || !fileId) return;

        const load = async () => {
            setLoading(true);
            setTextContent('');
            setPreviewUrl(null);
            try {
                // 获取最新版本列表
                const vRes = await api.get(`/files/${fileId}/versions`);
                if (!vRes.data.length) return;
                const latestVersion = vRes.data[0];

                // 获取预签名 URL
                const dlRes = await api.get(`/files/versions/${latestVersion.id}/download`);
                const { url, mime_type } = dlRes.data;
                setMimeType(mime_type || '');
                setPreviewUrl(url);

                // 文本类型：直接拉取内容
                if (mime_type?.startsWith('text/') || mime_type === 'application/json') {
                    const textRes = await fetch(url);
                    const text = await textRes.text();
                    setTextContent(text);
                }
            } catch (err) {
                console.error('Preview error:', err);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [isOpen, fileId]);

    if (!isOpen) return null;

    const renderPreview = () => {
        if (loading) {
            return (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400">
                    <Loader2 className="w-10 h-10 animate-spin" />
                    <p>加载预览中...</p>
                </div>
            );
        }

        if (!previewUrl) {
            return (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400">
                    <File className="w-16 h-16 opacity-30" />
                    <p>无法预览此文件</p>
                </div>
            );
        }

        if (mimeType?.startsWith('image/')) {
            return (
                <div className="flex items-center justify-center h-full p-6 bg-slate-100">
                    <img src={previewUrl} alt={fileName} className="max-w-full max-h-full object-contain rounded-lg shadow-md" />
                </div>
            );
        }

        if (mimeType === 'application/pdf') {
            return <iframe src={previewUrl} title={fileName} className="w-full h-full border-none" />;
        }

        if (mimeType?.startsWith('text/') || mimeType === 'application/json') {
            return (
                <div className="h-full overflow-auto bg-slate-950 p-6">
                    <pre className="text-emerald-300 text-sm font-mono whitespace-pre-wrap leading-relaxed">{textContent || '文件内容为空'}</pre>
                </div>
            );
        }

        return (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-400">
                <File className="w-16 h-16 opacity-30" />
                <p className="text-sm">此文件类型 ({mimeType}) 不支持在线预览</p>
                <a href={previewUrl} target="_blank" rel="noreferrer" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors">
                    下载文件
                </a>
            </div>
        );
    };

    const mimeIcon = mimeType?.startsWith('image/') ? <Image className="w-4 h-4 text-purple-400" /> :
        mimeType?.startsWith('text/') ? <FileText className="w-4 h-4 text-emerald-400" /> :
            <File className="w-4 h-4 text-slate-400" />;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="w-full max-w-5xl h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
                    {mimeIcon}
                    <h3 className="text-base font-semibold text-slate-900 flex-1 truncate">{fileName}</h3>
                    <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">{mimeType || '未知类型'}</span>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors ml-2">
                        <X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>
                <div className="flex-1 overflow-hidden">
                    {renderPreview()}
                </div>
            </div>
        </div>
    );
};

export default FilePreview;
