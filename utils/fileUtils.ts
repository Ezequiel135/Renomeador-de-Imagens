import JSZip from 'jszip';
import { ProcessedFile, ImageConfig } from '../types';

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const sanitizeString = (str: string): string => {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/-/g, '_')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
};

export const generateSafeName = (
  originalFilename: string, 
  customBaseName?: string, 
  index?: number,
  prefix: string = '',
  suffix: string = ''
): string => {
  const lastDotIndex = originalFilename.lastIndexOf('.');
  const extension = lastDotIndex !== -1 ? originalFilename.substring(lastDotIndex).toLowerCase() : '';
  
  const cleanPrefix = prefix ? sanitizeString(prefix) : '';
  const cleanSuffix = suffix ? sanitizeString(suffix) : '';

  let basePart = '';

  if (customBaseName && customBaseName.trim().length > 0) {
    basePart = sanitizeString(customBaseName);
    basePart = `${basePart}_${(index ?? 0) + 1}`;
  } else {
    const nameWithoutExt = lastDotIndex !== -1 ? originalFilename.substring(0, lastDotIndex) : originalFilename;
    basePart = sanitizeString(nameWithoutExt);
  }

  let finalName = basePart;
  
  if (cleanPrefix) {
    finalName = `${cleanPrefix}${finalName.startsWith('_') ? '' : (cleanPrefix.endsWith('_') ? '' : '_')}${finalName}`;
  }
  
  if (cleanSuffix) {
    finalName = `${finalName}${finalName.endsWith('_') ? '' : (cleanSuffix.startsWith('_') ? '' : '_')}${cleanSuffix}`;
  }

  finalName = finalName.replace(/__+/g, '_');
  finalName = finalName.replace(/^_+|_+$/g, '');

  return `${finalName}${extension}`;
};

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// --- IMAGE PROCESSING ENGINE ---

export const loadImage = (file: File): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
};

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
};

export const processImageToBlob = async (
  img: HTMLImageElement, 
  scale: number, 
  config: ImageConfig
): Promise<Blob> => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas context failed');

  // 1. Calculations
  let targetWidth = img.width * scale;
  let targetHeight = img.height * scale;

  if (config.maxWidth || config.maxHeight) {
    const ratio = Math.min(
      config.maxWidth ? config.maxWidth / targetWidth : 1,
      config.maxHeight ? config.maxHeight / targetHeight : 1
    );
    if (ratio < 1) {
      targetWidth *= ratio;
      targetHeight *= ratio;
    }
  }

  // Pixelate Effect (Step 1: Downscale heavily if pixelate is on)
  let pixelScale = 1;
  if (config.effects.pixelate > 0) {
    pixelScale = 1 / (config.effects.pixelate / 2); // Factor to shrink
    // Ensure we don't shrink to 0
    if (targetWidth * pixelScale < 1) pixelScale = 1 / targetWidth;
  }

  const paddingPx = Math.min(targetWidth, targetHeight) * (config.padding / 100);
  const drawWidth = targetWidth - (paddingPx * 2);
  const drawHeight = targetHeight - (paddingPx * 2);

  const isRotated90 = config.rotation === 90 || config.rotation === 270;
  canvas.width = isRotated90 ? targetHeight : targetWidth;
  canvas.height = isRotated90 ? targetWidth : targetHeight;

  // --- DRAWING ---

  // Disable smoothing for pixel art look if pixelate is on
  ctx.imageSmoothingEnabled = config.effects.pixelate === 0;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);

  if (config.rotation !== 0) {
    ctx.rotate((config.rotation * Math.PI) / 180);
  }
  if (config.flipH) ctx.scale(-1, 1);
  if (config.flipV) ctx.scale(1, -1);

  // Filters (CSS style)
  const filters: string[] = [];
  if (config.grayscale) filters.push('grayscale(100%)');
  if (config.brightness !== 1) filters.push(`brightness(${config.brightness * 100}%)`);
  if (config.contrast !== 1) filters.push(`contrast(${config.contrast * 100}%)`);
  if (config.blur > 0) filters.push(`blur(${config.blur}px)`);
  if (filters.length > 0) ctx.filter = filters.join(' ');

  const x = -drawWidth / 2;
  const y = -drawHeight / 2;

  // Border Radius Clipping
  if (config.borderRadius > 0) {
    ctx.beginPath();
    const radius = Math.min(drawWidth, drawHeight) * (config.borderRadius / 100) / 2;
    ctx.roundRect(x, y, drawWidth, drawHeight, radius);
    ctx.clip();
  }

  // Draw Image
  if (config.effects.pixelate > 0) {
      // Draw tiny
      const tinyW = drawWidth * pixelScale;
      const tinyH = drawHeight * pixelScale;
      // We need a temp canvas to draw tiny then scale up
      const tempC = document.createElement('canvas');
      tempC.width = tinyW;
      tempC.height = tinyH;
      const tempCtx = tempC.getContext('2d');
      if (tempCtx) {
          tempCtx.imageSmoothingEnabled = false;
          tempCtx.drawImage(img, 0, 0, tinyW, tinyH);
          ctx.drawImage(tempC, x, y, drawWidth, drawHeight);
      } else {
          ctx.drawImage(img, x, y, drawWidth, drawHeight);
      }
  } else {
      ctx.drawImage(img, x, y, drawWidth, drawHeight);
  }

  // Tinting
  if (config.tintColor) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = config.tintColor;
    ctx.fillRect(x, y, drawWidth, drawHeight);
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.restore();

  // --- PIXEL MANIPULATION (Magic Eraser & Noise) ---
  
  if (config.magicEraser.enabled || config.effects.noise > 0 || config.effects.vignette > 0) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const len = data.length;

    // Magic Eraser Config
    const target = hexToRgb(config.magicEraser.targetColor);
    const tolSq = config.magicEraser.tolerance * config.magicEraser.tolerance * (255*255/10000) * 3; // Approximation
    
    // Noise Config
    const noiseAmt = config.effects.noise;

    // Vignette Config
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const maxDist = Math.sqrt(centerX*centerX + centerY*centerY);
    const vigStrength = config.effects.vignette / 100;

    for (let i = 0; i < len; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];

      if (a === 0) continue;

      // 1. Magic Eraser
      if (config.magicEraser.enabled) {
        const dist = (r - target.r)**2 + (g - target.g)**2 + (b - target.b)**2;
        if (dist <= tolSq) {
          data[i + 3] = 0; // Alpha to 0
          continue; // Skip other effects for invisible pixels
        }
      }

      // 2. Noise
      if (noiseAmt > 0) {
        const noise = (Math.random() - 0.5) * noiseAmt * 2.55;
        data[i] = Math.max(0, Math.min(255, r + noise));
        data[i + 1] = Math.max(0, Math.min(255, g + noise));
        data[i + 2] = Math.max(0, Math.min(255, b + noise));
      }

      // 3. Vignette
      if (vigStrength > 0) {
        const px = (i / 4) % canvas.width;
        const py = Math.floor((i / 4) / canvas.width);
        const distFromCenter = Math.sqrt((px - centerX)**2 + (py - centerY)**2);
        const vig = 1 - (distFromCenter / maxDist) * vigStrength;
        data[i] *= vig;
        data[i+1] *= vig;
        data[i+2] *= vig;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }

  // --- WATERMARK ---
  if (config.watermark.enabled && config.watermark.text) {
      ctx.save();
      const fontSize = Math.max(12, canvas.height * (config.watermark.size / 100));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.globalAlpha = config.watermark.opacity;
      ctx.fillStyle = config.watermark.color;
      
      const textMetrics = ctx.measureText(config.watermark.text);
      const textW = textMetrics.width;
      const margin = canvas.width * 0.05;

      let tx = margin;
      let ty = canvas.height - margin;

      switch(config.watermark.position) {
          case 'center':
              tx = (canvas.width - textW) / 2;
              ty = (canvas.height + fontSize) / 2;
              break;
          case 'top-left':
              tx = margin;
              ty = margin + fontSize;
              break;
          case 'top-right':
              tx = canvas.width - textW - margin;
              ty = margin + fontSize;
              break;
          case 'bottom-right':
              tx = canvas.width - textW - margin;
              ty = canvas.height - margin;
              break;
          case 'bottom-left':
          default:
              tx = margin;
              ty = canvas.height - margin;
              break;
      }

      // Optional Shadow for visibility
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 4;
      ctx.fillText(config.watermark.text, tx, ty);
      ctx.restore();
  }

  // 6. Output
  let mimeType = 'image/png';
  if (config.format === 'jpeg') mimeType = 'image/jpeg';
  if (config.format === 'webp') mimeType = 'image/webp';
  if (config.format === 'avif') mimeType = 'image/avif';

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas conversion failed'));
    }, mimeType, config.quality); 
  });
};

export const processAndDownloadFile = async (file: ProcessedFile, config: ImageConfig) => {
  const img = await loadImage(file.originalFile);
  const blob = await processImageToBlob(img, 1.0, config);
  downloadBlob(blob, file.newName);
};

interface ZipOptions {
  generateDensities: boolean;
  imageConfig: ImageConfig;
}

export const downloadAsZip = async (files: ProcessedFile[], options: ZipOptions) => {
  const zip = new JSZip();
  const rootFolder = zip.folder("assets_processed") || zip;

  const densities = [
    { name: 'xxxhdpi', scale: 1.0 },
    { name: 'xxhdpi', scale: 0.75 },
    { name: 'xhdpi', scale: 0.50 },
    { name: 'hdpi', scale: 0.375 },
    { name: 'mdpi', scale: 0.25 },
  ];

  const extMap: Record<string, string> = {
    'png': '.png',
    'jpeg': '.jpg',
    'webp': '.webp',
    'avif': '.avif'
  };
  const targetExt = extMap[options.imageConfig.format];

  for (const file of files) {
    const nameParts = file.newName.split('.');
    nameParts.pop(); 
    const baseName = nameParts.join('.');
    
    const img = await loadImage(file.originalFile);
    
    if (!options.generateDensities) {
      const blob = await processImageToBlob(img, 1.0, options.imageConfig);
      rootFolder.file(`${baseName}${targetExt}`, blob);
    } else {
      const folderPrefix = options.imageConfig.outputType === 'mipmap' ? 'mipmap' : 'drawable';
      for (const density of densities) {
        const blob = await processImageToBlob(img, density.scale, options.imageConfig);
        const folderName = `${folderPrefix}-${density.name}`;
        rootFolder.folder(folderName)?.file(`${baseName}${targetExt}`, blob);
      }
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  
  downloadBlob(content, `assets_pack_${new Date().getTime()}.zip`);
};