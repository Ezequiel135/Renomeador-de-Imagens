import React from 'react';
import { Loader2, CheckCircle2 } from 'lucide-react';

interface LoadingOverlayProps {
  isVisible: boolean;
  message: string;
  isSuccess?: boolean;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ isVisible, message, isSuccess = false }) => {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm transition-all animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full mx-4 flex flex-col items-center text-center space-y-4">
        {isSuccess ? (
          <div className="rounded-full bg-green-100 p-3 text-green-600 animate-in zoom-in duration-300">
            <CheckCircle2 className="h-10 w-10" />
          </div>
        ) : (
          <div className="rounded-full bg-blue-50 p-3 text-blue-600">
            <Loader2 className="h-10 w-10 animate-spin" />
          </div>
        )}
        
        <div>
          <h3 className="text-lg font-bold text-slate-800">
            {isSuccess ? 'Sucesso!' : 'Aguarde...'}
          </h3>
          <p className="text-slate-500 mt-1">{message}</p>
        </div>
      </div>
    </div>
  );
};