export interface ProcessedFile {
  id: string;
  originalFile: File;
  originalName: string;
  newName: string;
  previewUrl: string;
  size: number;
}

export interface MagicEraserConfig {
  enabled: boolean;
  targetColor: string; // Hex color to remove
  tolerance: number; // 0-100
  feather: number; // 0-10 edge softening
}

export interface VisualEffectsConfig {
  pixelate: number; // 0 (off) to 20 (block size)
  noise: number; // 0-100 amount
  vignette: number; // 0-100 intensity
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  opacity: number; // 0-1
  size: number; // % relative to image height
  color: string;
  position: 'center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
}

export interface ImageConfig {
  // Format
  format: 'png' | 'jpeg' | 'webp' | 'avif';
  quality: number; // 0-1
  
  // Geometry
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  borderRadius: number; // 0-50 (%)
  padding: number; // 0-50 (%)
  
  // Color & Filters
  grayscale: boolean;
  tintColor: string | null; // Hex
  brightness: number; // 1 = normal
  contrast: number; // 1 = normal
  blur: number; // px

  // Advanced Tools
  magicEraser: MagicEraserConfig;
  effects: VisualEffectsConfig;
  watermark: WatermarkConfig;

  // Resize
  maxWidth: number | null;
  maxHeight: number | null;

  // Android Specific
  outputType: 'drawable' | 'mipmap';
}