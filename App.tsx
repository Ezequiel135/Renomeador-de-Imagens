import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DropZone } from './components/DropZone';
import { FileRow } from './components/FileRow';
import { LoadingOverlay } from './components/LoadingOverlay';
import { ProcessedFile, ImageConfig } from './types';
import { generateSafeName, downloadAsZip, processAndDownloadFile, processImageToBlob, loadImage } from './utils/fileUtils';
import { 
  Trash2, Archive, Eraser, Smartphone, 
  Layers, Palette, Crop, Image as ImageIcon, Box,
  Wand2, Stamp, Sparkles, Eye
} from 'lucide-react';

export const App: React.FC = () => {
  const [files, setFiles] = useState<ProcessedFile[]>([]);
  
  // --- STATE ---
  
  // Basic Renaming
  const [customName, setCustomName] = useState('');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  
  // Advanced Config
  const [imgConfig, setImgConfig] = useState<ImageConfig>({
    format: 'png',
    quality: 0.9,
    rotation: 0,
    flipH: false,
    flipV: false,
    borderRadius: 0,
    padding: 0,
    grayscale: false,
    tintColor: null,
    brightness: 1,
    contrast: 1,
    blur: 0,
    maxWidth: null,
    maxHeight: null,
    outputType: 'drawable',
    magicEraser: {
      enabled: false,
      targetColor: '#ffffff',
      tolerance: 20,
      feather: 0
    },
    effects: {
      pixelate: 0,
      noise: 0,
      vignette: 0
    },
    watermark: {
      enabled: false,
      text: '',
      opacity: 0.5,
      size: 10,
      color: '#ffffff',
      position: 'bottom-right'
    }
  });

  const [genDensities, setGenDensities] = useState(false);
  const [activeTab, setActiveTab] = useState<'format' | 'geometry' | 'color' | 'eraser' | 'effects' | 'watermark' | 'android'>('android');
  
  // Loading
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Live Preview
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // Cleanup
  useEffect(() => {
    return () => {
      files.forEach(file => URL.revokeObjectURL(file.previewUrl));
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, []);

  // --- LOGIC ---

  const reprocessNames = (
    currentFiles: ProcessedFile[], 
    baseName: string,
    pfx: string,
    sfx: string,
    format: string
  ) => {
    const existingNames = new Set<string>();
    
    return currentFiles.map((file, index) => {
      const tempName = generateSafeName(file.originalName, baseName, index, pfx, sfx);
      const nameWithoutExt = tempName.substring(0, tempName.lastIndexOf('.'));
      let finalExtension = `.${format === 'jpeg' ? 'jpg' : format}`;
      
      let finalName = `${nameWithoutExt}${finalExtension}`;
      
      if (!baseName) {
         let counter = 1;
         while (existingNames.has(finalName)) {
           finalName = `${nameWithoutExt}_${counter}${finalExtension}`;
           counter++;
         }
      }
      existingNames.add(finalName);
      
      return { ...file, newName: finalName };
    });
  };

  useEffect(() => {
    if (files.length > 0) {
      setFiles(prev => reprocessNames(prev, customName, prefix, suffix, imgConfig.format));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customName, prefix, suffix, imgConfig.format]);

  // LIVE PREVIEW GENERATOR
  useEffect(() => {
    if (files.length === 0) {
      setPreviewBlobUrl(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsPreviewLoading(true);
      try {
        const file = files[0];
        const img = await loadImage(file.originalFile);
        // Use 0.5 scale for performance during preview
        const blob = await processImageToBlob(img, 0.5, imgConfig);
        
        if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlobUrl(URL.createObjectURL(blob));
      } catch (err) {
        console.error("Preview generation failed", err);
      } finally {
        setIsPreviewLoading(false);
      }
    }, 500); // 500ms debounce

    return () => clearTimeout(timer);
  }, [files, imgConfig]);

  const handleFilesSelected = (newFiles: File[]) => {
    setIsLoading(true);
    setLoadingMessage('Importando...');
    setIsSuccess(false);
    
    setTimeout(() => {
      try {
        setFiles(prevFiles => {
          const newProcessedFiles: ProcessedFile[] = newFiles.map(file => ({
            id: crypto.randomUUID(),
            originalFile: file,
            originalName: file.name,
            newName: '', 
            previewUrl: URL.createObjectURL(file),
            size: file.size,
          }));

          const allFiles = [...prevFiles, ...newProcessedFiles];
          return reprocessNames(allFiles, customName, prefix, suffix, imgConfig.format);
        });
      } finally {
        setIsLoading(false);
      }
    }, 200);
  };

  const handleRemoveFile = (id: string) => {
    setFiles(prev => {
      const fileToRemove = prev.find(f => f.id === id);
      if (fileToRemove) URL.revokeObjectURL(fileToRemove.previewUrl);
      const newFiles = prev.filter(f => f.id !== id);
      return reprocessNames(newFiles, customName, prefix, suffix, imgConfig.format);
    });
  };

  const handleClearAll = useCallback(() => {
    if (window.confirm('Limpar lista e resetar todas as configurações?')) {
      files.forEach(file => URL.revokeObjectURL(file.previewUrl));
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
      setFiles([]);
      setCustomName('');
      setPrefix('');
      setSuffix('');
      setPreviewBlobUrl(null);
    }
  }, [files, previewBlobUrl]);

  const handleDownloadAll = useCallback(async () => {
    if (files.length === 0) return;
    setIsLoading(true);
    setIsSuccess(false);

    try {
      setLoadingMessage('Aplicando efeitos, apagando fundos e gerando ZIP...');
      await new Promise(resolve => setTimeout(resolve, 100));
      await downloadAsZip(files, { generateDensities: genDensities, imageConfig: imgConfig });

      setIsSuccess(true);
      setLoadingMessage('Sucesso!');
      setTimeout(() => {
        setIsLoading(false);
        setIsSuccess(false);
      }, 2000);

    } catch (error) {
      console.error(error);
      setIsLoading(false);
      alert("Erro ao processar.");
    }
  }, [files, genDensities, imgConfig]);

  const handleDownloadSingle = async (file: ProcessedFile) => {
    setIsLoading(true);
    setLoadingMessage('Processando imagem...');
    try {
      await new Promise(resolve => setTimeout(resolve, 50)); // UI yield
      await processAndDownloadFile(file, imgConfig);
      setIsSuccess(true);
      setTimeout(() => {
        setIsLoading(false);
        setIsSuccess(false);
      }, 1000);
    } catch (e) {
      console.error(e);
      alert('Erro ao baixar arquivo');
      setIsLoading(false);
    }
  };

  // --- UI COMPONENTS ---

  const TabButton = ({ id, label, icon: Icon }: any) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`flex items-center gap-2 px-3 py-3 text-sm font-medium transition-all whitespace-nowrap
        ${activeTab === id 
          ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50' 
          : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
        }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-20 font-sans text-slate-900">
      <LoadingOverlay isVisible={isLoading} message={loadingMessage} isSuccess={isSuccess} />

      {/* Hero Header */}
      <div className="bg-slate-900 text-white pt-10 pb-24 px-4 shadow-lg">
        <div className="max-w-6xl mx-auto flex flex-col items-center text-center">
           <div className="bg-gradient-to-br from-blue-500 to-purple-600 p-4 rounded-2xl mb-4 shadow-2xl shadow-blue-500/20 transform rotate-3">
             <Wand2 className="h-10 w-10 text-white" />
           </div>
           <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-2 bg-gradient-to-r from-blue-200 to-white bg-clip-text text-transparent">
             Estúdio de Assets Pro
           </h1>
           <p className="text-slate-400 max-w-xl">
             Remova fundos, aplique efeitos, renomeie e gere assets para Android.
           </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto -mt-16 px-4 space-y-6">
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main Editor Panel */}
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            
            {/* Global Renaming Bar */}
            <div className="bg-slate-50 p-6 border-b border-slate-200 flex flex-col md:flex-row gap-4 items-end">
               <div className="w-full md:w-1/4">
                 <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Prefixo</label>
                 <input 
                   value={prefix} onChange={e => setPrefix(e.target.value)}
                   className="mt-1 w-full p-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none" 
                   placeholder="ic_" 
                 />
               </div>
               <div className="w-full md:w-2/4">
                 <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Nome Base</label>
                 <input 
                   value={customName} onChange={e => setCustomName(e.target.value)}
                   className="mt-1 w-full p-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none" 
                   placeholder="Ex: personagem_hero" 
                 />
               </div>
               <div className="w-full md:w-1/4">
                 <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sufixo</label>
                 <input 
                   value={suffix} onChange={e => setSuffix(e.target.value)}
                   className="mt-1 w-full p-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none" 
                   placeholder="_final" 
                 />
               </div>
            </div>

            {/* Tools Tabs */}
            <div className="flex border-b border-slate-200 overflow-x-auto hide-scrollbar">
              <TabButton id="android" label="Android Export" icon={Layers} />
              <TabButton id="format" label="Formato" icon={ImageIcon} />
              <TabButton id="eraser" label="Apagar Fundo" icon={Eraser} />
              <TabButton id="effects" label="Efeitos Visuais" icon={Sparkles} />
              <TabButton id="geometry" label="Geometria" icon={Crop} />
              <TabButton id="color" label="Cores" icon={Palette} />
              <TabButton id="watermark" label="Marca D'água" icon={Stamp} />
            </div>

            <div className="p-6 min-h-[300px] bg-white">
              
              {/* TAB: ANDROID */}
              {activeTab === 'android' && (
                <div className="flex flex-col sm:flex-row gap-6 animate-in fade-in">
                  <label className={`flex-1 relative flex items-start p-4 rounded-xl border-2 cursor-pointer transition-all ${genDensities ? 'border-purple-500 bg-purple-50' : 'border-slate-200 hover:border-slate-300'}`}>
                    <input type="checkbox" checked={genDensities} onChange={e => setGenDensities(e.target.checked)} className="mt-1 mr-3 w-5 h-5 text-purple-600 focus:ring-purple-500" />
                    <div>
                      <span className="block font-bold text-slate-800">Gerar Densidades Múltiplas</span>
                      <span className="text-sm text-slate-500">Cria pastas mdpi ~ xxxhdpi automaticamente.</span>
                    </div>
                  </label>
                  <div className="flex-1 space-y-2">
                    <label className="text-sm font-bold text-slate-700">Tipo de Pasta</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button onClick={() => setImgConfig(p => ({...p, outputType: 'drawable'}))} className={`p-3 text-sm font-medium rounded-lg border ${imgConfig.outputType === 'drawable' ? 'bg-blue-100 border-blue-400 text-blue-800' : 'border-slate-200'}`}>Drawable</button>
                      <button onClick={() => setImgConfig(p => ({...p, outputType: 'mipmap'}))} className={`p-3 text-sm font-medium rounded-lg border ${imgConfig.outputType === 'mipmap' ? 'bg-blue-100 border-blue-400 text-blue-800' : 'border-slate-200'}`}>Mipmap</button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: MAGIC ERASER */}
              {activeTab === 'eraser' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                  <div>
                     <label className="flex items-center gap-3 p-4 border-2 border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 mb-4 transition-colors">
                       <input type="checkbox" checked={imgConfig.magicEraser.enabled} onChange={e => setImgConfig(p => ({...p, magicEraser: {...p.magicEraser, enabled: e.target.checked}}))} className="w-5 h-5 text-red-500 rounded focus:ring-red-500" />
                       <div>
                         <span className="font-bold text-slate-800">Ativar Magic Eraser (Chroma Key)</span>
                         <p className="text-xs text-slate-500">Torna uma cor específica transparente.</p>
                       </div>
                     </label>
                     
                     <div className={`space-y-4 transition-opacity ${!imgConfig.magicEraser.enabled ? 'opacity-40 pointer-events-none' : ''}`}>
                        <div>
                          <label className="block text-sm font-bold text-slate-700 mb-2">Cor para Remover</label>
                          <div className="flex gap-2">
                            <input type="color" value={imgConfig.magicEraser.targetColor} onChange={e => setImgConfig(p => ({...p, magicEraser: {...p.magicEraser, targetColor: e.target.value}}))} className="h-12 w-full rounded cursor-pointer" />
                          </div>
                        </div>
                     </div>
                  </div>
                  <div className={`space-y-6 ${!imgConfig.magicEraser.enabled ? 'opacity-40 pointer-events-none' : ''}`}>
                    <div>
                      <div className="flex justify-between mb-2">
                        <label className="text-sm font-bold text-slate-700">Tolerância (Força)</label>
                        <span className="text-sm font-mono bg-slate-100 px-2 rounded text-slate-600">{imgConfig.magicEraser.tolerance}%</span>
                      </div>
                      <input type="range" min="1" max="150" value={imgConfig.magicEraser.tolerance} onChange={e => setImgConfig(p => ({...p, magicEraser: {...p.magicEraser, tolerance: parseInt(e.target.value)}}))} className="w-full h-2 bg-slate-200 rounded-lg accent-red-500" />
                      <p className="text-xs text-slate-500 mt-2">Aumente se sobrar bordas da cor original.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: VISUAL EFFECTS */}
              {activeTab === 'effects' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 animate-in fade-in">
                  <div>
                    <div className="flex justify-between mb-2">
                      <label className="text-sm font-bold text-slate-700">Pixel Art (Block Size)</label>
                      <span className="text-sm text-slate-500">{imgConfig.effects.pixelate}px</span>
                    </div>
                    <input type="range" min="0" max="20" step="1" value={imgConfig.effects.pixelate} onChange={e => setImgConfig(p => ({...p, effects: {...p.effects, pixelate: parseInt(e.target.value)}}))} className="w-full accent-purple-600" />
                    <p className="text-xs text-slate-400 mt-1">0 = Desligado. Cria efeito retrô.</p>
                  </div>
                  <div>
                    <div className="flex justify-between mb-2">
                      <label className="text-sm font-bold text-slate-700">Ruído (Noise)</label>
                      <span className="text-sm text-slate-500">{imgConfig.effects.noise}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={imgConfig.effects.noise} onChange={e => setImgConfig(p => ({...p, effects: {...p.effects, noise: parseInt(e.target.value)}}))} className="w-full accent-purple-600" />
                    <p className="text-xs text-slate-400 mt-1">Adiciona textura granulada.</p>
                  </div>
                  <div>
                    <div className="flex justify-between mb-2">
                      <label className="text-sm font-bold text-slate-700">Vinheta</label>
                      <span className="text-sm text-slate-500">{imgConfig.effects.vignette}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={imgConfig.effects.vignette} onChange={e => setImgConfig(p => ({...p, effects: {...p.effects, vignette: parseInt(e.target.value)}}))} className="w-full accent-purple-600" />
                    <p className="text-xs text-slate-400 mt-1">Escurece as bordas.</p>
                  </div>
                </div>
              )}

              {/* TAB: WATERMARK */}
              {activeTab === 'watermark' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                  <div>
                    <label className="flex items-center gap-3 mb-4">
                       <input type="checkbox" checked={imgConfig.watermark.enabled} onChange={e => setImgConfig(p => ({...p, watermark: {...p.watermark, enabled: e.target.checked}}))} className="w-4 h-4 text-blue-600" />
                       <span className="font-bold text-slate-800">Ativar Marca D'água</span>
                    </label>
                    <input 
                      disabled={!imgConfig.watermark.enabled}
                      value={imgConfig.watermark.text}
                      onChange={e => setImgConfig(p => ({...p, watermark: {...p.watermark, text: e.target.value}}))}
                      placeholder="Digite seu texto (ex: @meuinsta)"
                      className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <div className="flex gap-4 mt-4">
                      <input type="color" value={imgConfig.watermark.color} onChange={e => setImgConfig(p => ({...p, watermark: {...p.watermark, color: e.target.value}}))} disabled={!imgConfig.watermark.enabled} className="h-10 w-14" />
                      <select 
                        disabled={!imgConfig.watermark.enabled}
                        value={imgConfig.watermark.position}
                        onChange={e => setImgConfig(p => ({...p, watermark: {...p.watermark, position: e.target.value as any}}))}
                        className="flex-1 p-2 border border-slate-300 rounded-lg"
                      >
                        <option value="bottom-right">Inferior Direito</option>
                        <option value="bottom-left">Inferior Esquerdo</option>
                        <option value="top-right">Superior Direito</option>
                        <option value="top-left">Superior Esquerdo</option>
                        <option value="center">Centro</option>
                      </select>
                    </div>
                  </div>
                  <div className={!imgConfig.watermark.enabled ? 'opacity-50 pointer-events-none' : ''}>
                    <div className="mb-4">
                      <label className="text-xs font-bold text-slate-500 uppercase">Tamanho</label>
                      <input type="range" min="1" max="50" value={imgConfig.watermark.size} onChange={e => setImgConfig(p => ({...p, watermark: {...p.watermark, size: parseInt(e.target.value)}}))} className="w-full" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase">Opacidade</label>
                      <input type="range" min="0" max="1" step="0.1" value={imgConfig.watermark.opacity} onChange={e => setImgConfig(p => ({...p, watermark: {...p.watermark, opacity: parseFloat(e.target.value)}}))} className="w-full" />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: FORMAT */}
              {activeTab === 'format' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                  <div>
                     <label className="block text-sm font-bold text-slate-700 mb-3">Formato de Saída</label>
                     <div className="grid grid-cols-2 gap-2">
                       {['png', 'webp', 'jpeg', 'avif'].map((fmt) => (
                         <button
                           key={fmt}
                           onClick={() => setImgConfig(p => ({...p, format: fmt as any}))}
                           className={`py-2 px-4 rounded-lg uppercase text-sm font-bold border transition-all ${imgConfig.format === fmt ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'}`}
                         >
                           {fmt}
                         </button>
                       ))}
                     </div>
                     <p className="text-xs text-orange-600 mt-2 font-medium">Use PNG ou WEBP para manter a transparência do Apagador Mágico!</p>
                  </div>
                  <div>
                    <div className="flex justify-between mb-2">
                      <label className="text-sm font-bold text-slate-700">Qualidade</label>
                      <span className="text-sm font-mono bg-slate-100 px-2 rounded text-slate-600">{Math.round(imgConfig.quality * 100)}%</span>
                    </div>
                    <input type="range" min="0.1" max="1" step="0.05" value={imgConfig.quality} onChange={e => setImgConfig(p => ({...p, quality: parseFloat(e.target.value)}))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                  </div>
                </div>
              )}

              {/* TAB: GEOMETRY */}
              {activeTab === 'geometry' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                  <div className="space-y-6">
                     <div>
                       <label className="block text-sm font-bold text-slate-700 mb-3">Rotação</label>
                       <div className="flex gap-2">
                         {[0, 90, 180, 270].map(deg => (
                           <button key={deg} onClick={() => setImgConfig(p => ({...p, rotation: deg as any}))} className={`flex-1 py-2 rounded-lg text-sm font-medium border ${imgConfig.rotation === deg ? 'bg-blue-50 border-blue-500 text-blue-700' : 'border-slate-200 text-slate-600'}`}>{deg}°</button>
                         ))}
                       </div>
                     </div>
                     <div className="flex gap-4">
                       <button onClick={() => setImgConfig(p => ({...p, flipH: !p.flipH}))} className={`flex-1 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 ${imgConfig.flipH ? 'bg-blue-50 border-blue-500 text-blue-700' : 'border-slate-200'}`}><Box className="w-4 h-4" /> Flip H</button>
                       <button onClick={() => setImgConfig(p => ({...p, flipV: !p.flipV}))} className={`flex-1 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 ${imgConfig.flipV ? 'bg-blue-50 border-blue-500 text-blue-700' : 'border-slate-200'}`}><Box className="w-4 h-4" /> Flip V</button>
                     </div>
                  </div>
                  <div className="space-y-6">
                    <div>
                      <label className="text-sm font-bold text-slate-700">Arredondamento: {imgConfig.borderRadius}%</label>
                      <input type="range" min="0" max="100" value={imgConfig.borderRadius} onChange={e => setImgConfig(p => ({...p, borderRadius: parseInt(e.target.value)}))} className="w-full" />
                    </div>
                    <div>
                      <label className="text-sm font-bold text-slate-700">Margem (Padding): {imgConfig.padding}%</label>
                      <input type="range" min="0" max="40" value={imgConfig.padding} onChange={e => setImgConfig(p => ({...p, padding: parseInt(e.target.value)}))} className="w-full" />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: COLOR */}
              {activeTab === 'color' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                  <div className="space-y-4">
                    <label className="flex items-center gap-3 p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <input type="checkbox" checked={imgConfig.grayscale} onChange={e => setImgConfig(p => ({...p, grayscale: e.target.checked}))} className="w-5 h-5 text-blue-600 rounded" />
                      <span className="font-medium text-slate-700">Preto & Branco</span>
                    </label>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Tintura</label>
                      <div className="flex gap-2 items-center">
                        <input type="color" value={imgConfig.tintColor || '#000000'} onChange={e => setImgConfig(p => ({...p, tintColor: e.target.value}))} className="h-10 w-14 rounded cursor-pointer" disabled={!imgConfig.tintColor} />
                        <button onClick={() => setImgConfig(p => ({...p, tintColor: p.tintColor ? null : '#000000'}))} className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium border ${imgConfig.tintColor ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-white border-slate-300'}`}>{imgConfig.tintColor ? 'Desativar' : 'Ativar Tintura'}</button>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-5">
                     <div><label className="text-xs font-bold text-slate-500 uppercase">Brilho</label><input type="range" min="0" max="2" step="0.1" value={imgConfig.brightness} onChange={e => setImgConfig(p => ({...p, brightness: parseFloat(e.target.value)}))} className="w-full" /></div>
                     <div><label className="text-xs font-bold text-slate-500 uppercase">Contraste</label><input type="range" min="0" max="2" step="0.1" value={imgConfig.contrast} onChange={e => setImgConfig(p => ({...p, contrast: parseFloat(e.target.value)}))} className="w-full" /></div>
                     <div><label className="text-xs font-bold text-slate-500 uppercase">Blur</label><input type="range" min="0" max="10" step="1" value={imgConfig.blur} onChange={e => setImgConfig(p => ({...p, blur: parseFloat(e.target.value)}))} className="w-full" /></div>
                  </div>
                </div>
              )}

            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex flex-wrap gap-4 items-center justify-between text-xs text-slate-500">
               <div className="flex flex-wrap gap-4">
                 {imgConfig.magicEraser.enabled && <span className="flex items-center gap-1 text-red-600 font-bold"><Eraser className="w-3 h-3" /> Magic Eraser</span>}
                 {imgConfig.watermark.enabled && <span className="flex items-center gap-1 text-blue-600 font-bold"><Stamp className="w-3 h-3" /> Watermark</span>}
                 {(imgConfig.effects.noise > 0 || imgConfig.effects.pixelate > 0) && <span className="flex items-center gap-1 text-purple-600 font-bold"><Sparkles className="w-3 h-3" /> VFX</span>}
               </div>
               <div>
                 {genDensities ? 'Exportação Android: 5x Arquivos' : 'Exportação: 1:1'}
               </div>
            </div>
          </div>

          {/* RIGHT SIDE: PREVIEW & LIST */}
          <div className="flex flex-col gap-6">
            
            {/* LIVE PREVIEW BOX */}
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
               <div className="bg-slate-800 text-white px-4 py-3 flex items-center justify-between">
                 <h3 className="font-bold text-sm flex items-center gap-2"><Eye className="w-4 h-4" /> Live Preview</h3>
                 <span className="text-xs text-slate-400">Primeira imagem</span>
               </div>
               <div className="relative w-full aspect-square bg-[url('https://media.istockphoto.com/id/1145618475/vector/transparent-background-pattern-gray-and-white.jpg?s=612x612&w=0&k=20&c=NCDy5tD8e48jKryPDBo895-OqDClTf-5_1q0Fz_hJ-w=')] bg-cover flex items-center justify-center p-4">
                  {files.length === 0 ? (
                    <div className="text-slate-400 text-sm text-center">Adicione arquivos para ver o preview</div>
                  ) : isPreviewLoading ? (
                    <div className="animate-pulse bg-slate-200 w-32 h-32 rounded-lg"></div>
                  ) : previewBlobUrl ? (
                    <img src={previewBlobUrl} className="max-w-full max-h-full object-contain shadow-2xl" alt="Live Preview" />
                  ) : (
                    <div className="text-slate-400 text-sm text-center">Carregando...</div>
                  )}
               </div>
            </div>

            {/* Upload & List */}
            <DropZone onFilesSelected={handleFilesSelected} />

            {files.length > 0 && (
              <div className="animate-in slide-in-from-bottom-4 duration-500 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row justify-between items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="bg-slate-200 text-slate-600 px-2 py-1 rounded text-xs font-bold">{files.length}</span>
                    <span className="font-semibold text-slate-700">Fila</span>
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button onClick={handleClearAll} className="flex-1 sm:flex-none px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Limpar</button>
                    <button onClick={handleDownloadAll} className="flex-1 sm:flex-none px-4 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2"><Archive className="w-4 h-4" /> ZIP</button>
                  </div>
                </div>
                <div className="max-h-[400px] overflow-y-auto p-4 space-y-3 bg-slate-100/50">
                  {files.map(file => (
                    <FileRow key={file.id} file={file} onRemove={handleRemoveFile} onDownload={handleDownloadSingle} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};