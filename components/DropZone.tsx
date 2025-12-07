import React, { useState } from 'react';
import { Upload, Plus } from 'lucide-react';

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
}

export const DropZone: React.FC<DropZoneProps> = ({ onFilesSelected }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndPassFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndPassFiles(Array.from(e.target.files));
      // Reset input so same files can be selected again if needed
      e.target.value = '';
    }
  };

  const validateAndPassFiles = (files: File[]) => {
    // Filter for images only (PNG/JPG) based on MIME type and extension for max compatibility
    const validFiles = files.filter(file => 
      file.type === 'image/jpeg' || 
      file.type === 'image/png' ||
      file.name.toLowerCase().endsWith('.jpg') ||
      file.name.toLowerCase().endsWith('.jpeg') ||
      file.name.toLowerCase().endsWith('.png')
    );
    
    if (validFiles.length > 0) {
      onFilesSelected(validFiles);
    } else {
      alert('Por favor, selecione apenas arquivos .JPG ou .PNG');
    }
  };

  return (
    <label
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`
        relative flex flex-col items-center justify-center w-full cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-300 ease-out group
        ${isDragging 
          ? 'border-blue-500 bg-blue-50 scale-[1.01] shadow-lg' 
          : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50'
        }
      `}
    >
      <input
        type="file"
        multiple
        accept="image/png, image/jpeg, .png, .jpg, .jpeg"
        onChange={handleFileInput}
        className="sr-only" // Use sr-only instead of hidden to ensure accessibility
      />
      
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className={`
          mb-4 rounded-full p-4 transition-colors duration-300
          ${isDragging ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-500'}
        `}>
          {isDragging ? <Plus className="h-8 w-8" /> : <Upload className="h-8 w-8" />}
        </div>
        
        <h3 className="mb-2 text-xl font-semibold text-slate-700">
          Clique para selecionar ou arraste
        </h3>
        <p className="text-sm text-slate-500 max-w-sm mx-auto">
          Suporta arquivos <span className="font-medium text-slate-700">.PNG</span> e <span className="font-medium text-slate-700">.JPG</span>.
        </p>
      </div>
    </label>
  );
};