import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface DeleteModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    itemName: string;
}

const DeleteModal: React.FC<DeleteModalProps> = ({ isOpen, onClose, onConfirm, itemName }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="glass-card w-full max-w-sm p-6 shadow-2xl animate-in zoom-in duration-200">
                <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center">
                        <AlertTriangle className="text-red-500 w-6 h-6" />
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>

                <h3 className="text-lg font-bold text-slate-900 mb-2">确认删除？</h3>
                <p className="text-sm text-slate-500 mb-6">
                    您即将删除 <span className="font-semibold text-slate-800">"{itemName}"</span>。此操作可能无法撤销，文件版本历史也会被清理。
                </p>

                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 font-medium transition-colors text-sm"
                    >
                        取消
                    </button>
                    <button
                        onClick={onConfirm}
                        className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium transition-shadow shadow-lg shadow-red-500/20 text-sm"
                    >
                        确认删除
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeleteModal;
