import React from 'react';
import { Download, ArrowRight, Trash2 } from 'lucide-react';
import { ProcessedFile } from '../types';
import { formatFileSize } from '../utils/fileUtils';

interface FileRowProps {
  file: ProcessedFile;
  onRemove: (id: string) => void;
  onDownload: (file: ProcessedFile) => void;
}

export const FileRow: React.FC<FileRowProps> = ({ file, onRemove, onDownload }) => {
  return (
    <div className="group flex flex-col md:flex-row items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:shadow-md hover:border-blue-200 animate-in fade-in zoom-in-95 duration-200">
      {/* Thumbnail */}
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-slate-200">
        <img 
          src={file.previewUrl} 
          alt="Original Preview" 
          className="h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 text-[10px] font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity">
           RAW
        </div>
      </div>

      {/* Info Container */}
      <div className="flex flex-1 flex-col gap-2 md:flex-row md:items-center md:justify-between w-full min-w-0">
        
        {/* Names Transformation */}
        <div className="flex flex-1 flex-col gap-1 md:flex-row md:items-center md:gap-4 min-w-0">
          <div className="flex flex-col min-w-0 max-w-[150px]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Original</span>
            <span className="truncate text-sm font-medium text-slate-500 line-through decoration-slate-300" title={file.originalName}>
              {file.originalName}
            </span>
          </div>

          <div className="hidden md:flex text-slate-300">
            <ArrowRight className="h-5 w-5" />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600/70">Nome Final (Processado)</span>
            <span className="truncate text-sm font-bold text-slate-800 font-mono bg-blue-50/50 px-2 py-1 rounded border border-blue-100 w-full md:w-fit" title={file.newName}>
              {file.newName}
            </span>
          </div>
        </div>

        {/* Metadata & Action */}
        <div className="mt-3 flex items-center justify-between gap-3 md:mt-0 md:justify-end w-full md:w-auto">
          <span className="text-xs text-slate-400 whitespace-nowrap">{formatFileSize(file.size)}</span>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => onDownload(file)}
              title="Processar e Baixar"
              className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors border border-blue-100 hover:border-blue-600"
            >
              <Download className="h-4 w-4" />
            </button>
            
            <button
              onClick={() => onRemove(file.id)}
              title="Remover da lista"
              className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-red-100 hover:text-red-600 transition-colors border border-slate-200"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};