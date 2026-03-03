import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import DeleteModal from '../components/DeleteModal';
import VersionHistory from '../components/VersionHistory';
import FilePreview from '../components/FilePreview';
import RenameModal from '../components/RenameModal';
import PermissionModal from '../components/PermissionModal';
import ShareModal from '../components/ShareModal';
import CommentsPanel from '../components/CommentsPanel';
import NotificationBell from '../components/NotificationBell';
import AuditLogPage from './AuditLogPage';
import {
    Folder, File as FileIcon, Upload, Trash2, History,
    LogOut, ChevronRight, Plus, Search, Eye, Pencil,
    Trash, RotateCcw, FolderOpen, Shield, Share2,
    MessageSquare, Activity
} from 'lucide-react';

type View = 'files' | 'trash' | 'audit';

const Dashboard: React.FC = () => {
    const { user, logout } = useAuth();
    const [projects, setProjects] = useState<any[]>([]);
    const [currentProject, setCurrentProject] = useState<any>(null);
    const [files, setFiles] = useState<any[]>([]);
    const [trash, setTrash] = useState<any[]>([]);
    const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
    const [pathStack, setPathStack] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState<View>('files');
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [selectedItem, setSelectedItem] = useState<any>(null);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [isRenameOpen, setIsRenameOpen] = useState(false);
    const [isPermOpen, setIsPermOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isCommentsOpen, setIsCommentsOpen] = useState(false);

    useEffect(() => {
        const fetchProjects = async () => {
            try {
                const projRes = await api.get('/projects/');
                setProjects(projRes.data);
                if (projRes.data.length > 0) setCurrentProject(projRes.data[0]);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchProjects();
    }, []);

    const fetchFiles = async () => {
        if (!currentProject) return;
        try {
            const res = await api.get(`/files/project/${currentProject.id}`, {
                params: { parent_id: currentFolderId }
            });
            setFiles(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchTrash = async () => {
        if (!currentProject) return;
        try {
            const res = await api.get('/files/trash', { params: { project_id: currentProject.id } });
            setTrash(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        if (view === 'files') fetchFiles();
        else if (view === 'trash') fetchTrash();
    }, [currentProject, currentFolderId, view]);

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const uploadFiles = e.target.files;
        if (!uploadFiles || !uploadFiles.length || !currentProject) return;
        const formData = new FormData();
        Array.from(uploadFiles).forEach(f => formData.append('files', f));
        try {
            await api.post(
                `/files/upload?project_id=${currentProject.id}${currentFolderId ? `&parent_id=${currentFolderId}` : ''}`,
                formData,
                { headers: { 'Content-Type': 'multipart/form-data' } }
            );
            fetchFiles();
        } catch {
            alert('上传失败');
        } finally {
            e.target.value = '';
        }
    };

    const handleCreateFolder = async () => {
        const name = prompt('请输入文件夹名称');
        if (!name || !currentProject) return;
        try {
            await api.post('/files/folders', { name, project_id: currentProject.id, parent_id: currentFolderId });
            fetchFiles();
        } catch {
            alert('创建文件夹失败');
        }
    };

    const handleRename = async (newName: string) => {
        if (!selectedItem) return;
        try {
            await api.patch(`/files/${selectedItem.id}/rename`, { new_name: newName });
            fetchFiles();
            setIsRenameOpen(false);
        } catch {
            alert('重命名失败');
        }
    };

    const confirmDelete = async () => {
        if (!selectedItem) return;
        try {
            await api.delete(`/files/${selectedItem.id}`);
            fetchFiles();
            setIsDeleteOpen(false);
        } catch {
            alert('删除失败');
        }
    };

    const confirmPermanentDelete = async () => {
        if (!selectedItem) return;
        try {
            await api.delete(`/files/${selectedItem.id}/permanent`);
            fetchTrash();
            setIsDeleteOpen(false);
        } catch {
            alert('永久删除失败');
        }
    };

    const handleRestore = async (file: any) => {
        try {
            await api.post(`/files/${file.id}/restore`);
            fetchTrash();
        } catch {
            alert('还原失败');
        }
    };

    const navigateToFolder = (folder: any) => {
        setCurrentFolderId(folder.id);
        setPathStack([...pathStack, folder]);
    };

    const navigateUp = (index: number) => {
        if (index === -1) {
            setCurrentFolderId(null);
            setPathStack([]);
        } else {
            setCurrentFolderId(pathStack[index].id);
            setPathStack(pathStack.slice(0, index + 1));
        }
    };

    const openFileModal = (file: any, modal: 'delete' | 'history' | 'preview' | 'rename' | 'perm' | 'share' | 'comments') => {
        setSelectedItem(file);
        if (modal === 'delete') setIsDeleteOpen(true);
        else if (modal === 'history') setIsHistoryOpen(true);
        else if (modal === 'preview') setIsPreviewOpen(true);
        else if (modal === 'rename') setIsRenameOpen(true);
        else if (modal === 'perm') setIsPermOpen(true);
        else if (modal === 'share') setIsShareOpen(true);
        else if (modal === 'comments') setIsCommentsOpen(true);
    };

    if (loading) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-slate-50">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <p className="text-slate-500 font-medium">加载中...</p>
                </div>
            </div>
        );
    }

    const displayedFiles = view === 'trash' ? trash : files.filter(f =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const isAdmin = (user as any)?.role === 'admin';

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden">
            {/* Sidebar */}
            <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0">
                <div className="p-6 pb-4">
                    <span className="text-lg font-bold text-white leading-tight block">秧苗文件版本控制<br />与权限管理软件</span>
                </div>

                <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-2">我的项目</div>
                    {projects.map(p => (
                        <button
                            key={p.id}
                            onClick={() => { setCurrentProject(p); setView('files'); setCurrentFolderId(null); setPathStack([]); }}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${currentProject?.id === p.id && view === 'files' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}
                        >
                            <FolderOpen className="w-4 h-4 shrink-0" />
                            <span className="truncate">{p.name}</span>
                        </button>
                    ))}

                    <div className="mt-4 pt-4 border-t border-slate-800 space-y-1">
                        <button
                            onClick={() => setView('trash')}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${view === 'trash' ? 'bg-red-900/40 text-red-300' : 'hover:bg-slate-800 text-slate-400'}`}
                        >
                            <Trash className="w-4 h-4 shrink-0" />
                            <span>回收站</span>
                        </button>
                        <button
                            onClick={() => setView('audit')}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${view === 'audit' ? 'bg-indigo-900/40 text-indigo-300' : 'hover:bg-slate-800 text-slate-400'}`}
                        >
                            <Activity className="w-4 h-4 shrink-0" />
                            <span>操作日志</span>
                        </button>
                    </div>
                </nav>

                <div className="p-4 border-t border-slate-800">
                    <div className="flex items-center gap-3 px-2 mb-4">
                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {(user as any)?.username?.[0]?.toUpperCase()}
                        </div>
                        <div className="flex-1 truncate">
                            <div className="text-sm font-medium text-white">{(user as any)?.username}</div>
                            <div className="text-xs text-slate-500 capitalize">{(user as any)?.role}</div>
                        </div>
                    </div>
                    <button
                        onClick={logout}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-900/20 hover:text-red-400 transition-colors"
                    >
                        <LogOut className="w-4 h-4" />
                        <span>退出登录</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col overflow-hidden">
                <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
                    <div className="flex items-center gap-2 text-sm text-slate-500 overflow-hidden">
                        {view === 'trash' ? (
                            <span className="text-slate-900 font-medium flex items-center gap-2"><Trash className="w-4 h-4 text-red-500" />回收站</span>
                        ) : view === 'audit' ? (
                            <span className="text-slate-900 font-medium flex items-center gap-2"><Activity className="w-4 h-4 text-indigo-500" />操作日志</span>
                        ) : (
                            <>
                                <span className="cursor-pointer hover:text-blue-600 shrink-0" onClick={() => navigateUp(-1)}>主面板</span>
                                <ChevronRight className="w-4 h-4 shrink-0" />
                                <span className="text-slate-900 font-medium truncate shrink-0">{currentProject?.name}</span>
                                {pathStack.map((folder, i) => (
                                    <React.Fragment key={folder.id}>
                                        <ChevronRight className="w-4 h-4 shrink-0" />
                                        <span className="cursor-pointer hover:text-blue-600 truncate" onClick={() => navigateUp(i)}>{folder.name}</span>
                                    </React.Fragment>
                                ))}
                            </>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        {view === 'files' && (
                            <div className="relative">
                                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="搜索文件..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="pl-10 pr-4 py-2 bg-slate-100 border-transparent rounded-full text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none w-48 lg:w-64"
                                />
                            </div>
                        )}
                        <NotificationBell />
                    </div>
                </header>

                <div className="flex-1 overflow-auto p-8">
                    {view === 'audit' ? (
                        <AuditLogPage />
                    ) : (
                        <>
                            {/* Toolbar */}
                            <div className="flex items-center justify-between mb-8">
                                <div>
                                    <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
                                        {view === 'trash' && <Trash className="w-6 h-6 text-red-400" />}
                                        {view === 'trash' ? '回收站' : pathStack.length > 0 ? pathStack[pathStack.length - 1].name : '根目录'}
                                    </h2>
                                    <p className="text-sm text-slate-500 mt-1">{displayedFiles.length} 个项目</p>
                                </div>
                                {view === 'files' && (
                                    <div className="flex gap-3">
                                        <button
                                            onClick={handleCreateFolder}
                                            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
                                        >
                                            <Plus className="w-4 h-4" />新建文件夹
                                        </button>
                                        <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-shadow shadow-lg shadow-blue-500/20 text-sm font-medium cursor-pointer">
                                            <Upload className="w-4 h-4" />上传文件
                                            <input type="file" className="hidden" multiple onChange={handleUpload} />
                                        </label>
                                    </div>
                                )}
                            </div>

                            {/* File grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                                {displayedFiles.map(file => (
                                    <div
                                        key={file.id}
                                        onClick={() => view === 'files' && file.is_folder ? navigateToFolder(file) : null}
                                        className={`glass-card p-4 hover:shadow-xl hover:scale-[1.02] transition-all cursor-pointer group animate-in fade-in zoom-in duration-200 ${view === 'trash' ? 'opacity-75 hover:opacity-100' : ''}`}
                                    >
                                        <div className="flex items-start justify-between mb-3">
                                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${file.is_folder ? 'bg-amber-50' : 'bg-indigo-50'}`}>
                                                {file.is_folder ? <Folder className="text-amber-500 w-6 h-6" /> : <FileIcon className="text-indigo-500 w-6 h-6" />}
                                            </div>
                                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-wrap justify-end">
                                                {view === 'files' && !file.is_folder && (
                                                    <>
                                                        <button onClick={e => { e.stopPropagation(); openFileModal(file, 'preview'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-purple-500 transition-colors" title="预览"><Eye className="w-3.5 h-3.5" /></button>
                                                        <button onClick={e => { e.stopPropagation(); openFileModal(file, 'history'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-500 transition-colors" title="版本历史"><History className="w-3.5 h-3.5" /></button>
                                                        <button onClick={e => { e.stopPropagation(); openFileModal(file, 'comments'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-sky-500 transition-colors" title="评论"><MessageSquare className="w-3.5 h-3.5" /></button>
                                                        <button onClick={e => { e.stopPropagation(); openFileModal(file, 'share'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-sky-600 transition-colors" title="分享"><Share2 className="w-3.5 h-3.5" /></button>
                                                    </>
                                                )}
                                                {view === 'files' && (
                                                    <>
                                                        {isAdmin && <button onClick={e => { e.stopPropagation(); openFileModal(file, 'perm'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-purple-600 transition-colors" title="权限管理"><Shield className="w-3.5 h-3.5" /></button>}
                                                        <button onClick={e => { e.stopPropagation(); openFileModal(file, 'rename'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-500 transition-colors" title="重命名"><Pencil className="w-3.5 h-3.5" /></button>
                                                        <button onClick={e => { e.stopPropagation(); openFileModal(file, 'delete'); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-red-500 transition-colors" title="删除"><Trash2 className="w-3.5 h-3.5" /></button>
                                                    </>
                                                )}
                                                {view === 'trash' && (
                                                    <>
                                                        <button onClick={e => { e.stopPropagation(); handleRestore(file); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-emerald-500 transition-colors" title="还原"><RotateCcw className="w-3.5 h-3.5" /></button>
                                                        <button onClick={e => { e.stopPropagation(); setSelectedItem(file); setIsDeleteOpen(true); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-red-500 transition-colors" title="永久删除"><Trash2 className="w-3.5 h-3.5" /></button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                        <h3 className="font-semibold text-slate-900 truncate text-sm" title={file.name}>{file.name}</h3>
                                        <div className="flex items-center gap-2 mt-1.5">
                                            {!file.is_folder && file.latest_version && (
                                                <span className="px-1.5 py-0.5 bg-blue-100 text-blue-600 text-[10px] font-bold rounded">V{file.latest_version.version_number}</span>
                                            )}
                                            <p className="text-[10px] text-slate-400 uppercase tracking-tight">
                                                {file.is_folder ? '文件夹' : (file.latest_version?.mime_type?.split('/')[1] || '文件')}
                                                {file.latest_version && ` • ${(file.latest_version.file_size / 1024).toFixed(1)} KB`}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                                {displayedFiles.length === 0 && (
                                    <div className="col-span-full py-20 flex flex-col items-center justify-center text-slate-300">
                                        {view === 'trash' ? <Trash className="w-16 h-16 mb-4 opacity-20" /> : <Folder className="w-16 h-16 mb-4 opacity-20" />}
                                        <p className="text-lg font-medium">{view === 'trash' ? '回收站为空' : '目录为空'}</p>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </main>

            {/* All Modals */}
            <DeleteModal isOpen={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} onConfirm={view === 'trash' ? confirmPermanentDelete : confirmDelete} itemName={selectedItem?.name} />
            <VersionHistory isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} fileId={selectedItem?.id} fileName={selectedItem?.name || ''} mimeType={selectedItem?.latest_version?.mime_type} onRollback={fetchFiles} />
            <FilePreview isOpen={isPreviewOpen} onClose={() => setIsPreviewOpen(false)} fileId={selectedItem?.id} fileName={selectedItem?.name || ''} />
            <RenameModal isOpen={isRenameOpen} onClose={() => setIsRenameOpen(false)} onConfirm={handleRename} currentName={selectedItem?.name || ''} />
            <PermissionModal isOpen={isPermOpen} onClose={() => setIsPermOpen(false)} fileId={selectedItem?.id} fileName={selectedItem?.name || ''} />
            <ShareModal isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} fileId={selectedItem?.id} fileName={selectedItem?.name || ''} />
            <CommentsPanel isOpen={isCommentsOpen} onClose={() => setIsCommentsOpen(false)} fileId={selectedItem?.id} fileName={selectedItem?.name || ''} />
        </div>
    );
};

export default Dashboard;
