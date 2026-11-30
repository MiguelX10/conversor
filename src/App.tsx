import { useState, useEffect, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { FileText, Upload, Download, Loader2, AlertCircle, CheckCircle, Image, FileSpreadsheet, Presentation, Globe, Grid, Minimize2, Video, Settings, Combine, SplitSquareHorizontal, Music, Film, Archive, FileImage, FileType, Palette, FileAudio, Headphones, Volume2, Camera, Zap, Code, BookOpen, FileCode, Layers, Lock, Database, HardDrive, Smartphone, Menu, ChevronDown, History, Eye, Trash2, Star, FolderOpen, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { saveAs } from 'file-saver'
import DarkModeToggle from './components/DarkModeToggle'
import { useDarkMode } from './contexts/DarkModeContext'
import { trackConversionStarted, trackConversionCompleted, trackConversionError, trackToolSelection, trackFileUploaded } from './utils/analytics'
import { MonetizationService } from './services/monetizationService'
import RewardedVideoModal from './components/RewardedVideoModal'
import UsageBanner from './components/UsageBanner'
import { useAuth } from './contexts/AuthContext'
import LoginModal from './components/LoginModal'
import UserProfile from './components/UserProfile'
import PremiumModal from './components/PremiumModal'
import AvisoInactividad from './components/AvisoInactividad'
import Hero from './components/Hero'
import ProgresoConversion from './components/ProgresoConversion'
import ExitoConversion from './components/ExitoConversion'
import ToolCard from './components/ToolCard'
import { gsap, ScrollTrigger, useGSAP, reducirMovimiento } from './lib/gsap'
import { convertirEnServidor, descargar, nombreSeguro, type PeticionConversion } from './services/conversionApi'
import { convertirLocal, esHerramientaLocal, sePuedeLocal } from './services/conversionLocal'

interface ConversionState {
  status: 'idle' | 'uploading' | 'converting' | 'downloading' | 'completed' | 'error'
  progress: number
  message: string
  error?: string
}

interface BatchConversionState {
  files: FileWithProgress[]
  overallProgress: number
  completed: number
  failed: number
  status: 'idle' | 'processing' | 'completed' | 'error'
}

interface FileWithProgress {
  file: File
  id: string
  progress: number
  status: 'pending' | 'processing' | 'completed' | 'error'
  error?: string
  downloadUrl?: string
}

interface ConversionHistory {
  id: string
  fileName: string
  inputFormat: string
  outputFormat: string
  tool: string
  date: Date
  fileSize: number
  downloadUrl?: string
  isFavorite: boolean
}

interface UserSettings {
  defaultQuality: number
  preferredFormats: { [key: string]: string }
  favoriteTools: string[]
  theme: 'light' | 'dark' | 'auto'
  showPreview: boolean
  batchSize: number
  autoDownload: boolean
}

interface FilePreview {
  url: string
  type: 'image' | 'pdf' | 'text' | 'video' | 'audio'
  thumbnailUrl?: string
}

interface ConversionTool {
  id: string
  name: string
  description: string
  inputFormat: string
  outputFormat: string
  icon: any
  acceptTypes: { [key: string]: string[] }
  category: 'from-pdf' | 'to-pdf' | 'optimize' | 'image-convert' | 'pdf-tools' | 'media-convert' | 'document-convert' | 'ebook-convert' | 'archive-convert' | 'data-convert' | 'design-convert'
  isOptimization?: boolean
  isImageConverter?: boolean
  optimizationSettings?: OptimizationSettings
  imageConversionSettings?: ImageConversionSettings
  isMultiFile?: boolean
  multiFileSettings?: MultiFileSettings
  isSplitTool?: boolean
  splitSettings?: SplitSettings
  maxFileSize?: number // in MB
  redirectUrl?: string // URL para redireccionar a conversor específico
}

interface MultiFileSettings {
  maxFiles: number
  description: string
}

interface SplitSettings {
  modes: string[]
  description: string
}

interface ImageConversionSettings {
  supportedInputFormats: string[]
  supportedOutputFormats: string[]
  supportsQuality: boolean
  supportsBackground: boolean
  supportsResize: boolean
  defaultQuality: number
}

interface OptimizationSettings {
  type: 'pdf' | 'image' | 'video'
  qualityLevels?: { label: string; value: number; description: string }[]
  defaultQuality?: number
  supportsResize?: boolean
  maxWidth?: number
  videoCodec?: string
  preset?: string
}

const CONVERSION_TOOLS: ConversionTool[] = [
  // Conversiones desde PDF
  {
    id: 'pdf-to-word',
    name: 'PDF a Word',
    description: 'Convierte PDF a documento Word editable',
    inputFormat: 'pdf',
    outputFormat: 'docx',
    icon: FileText,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'from-pdf',
    redirectUrl: '/converter.html' // Redirige a tu conversor específico
  },
  {
    id: 'pdf-to-jpg',
    name: 'PDF a JPG',
    description: 'Extrae páginas del PDF como imágenes JPG',
    inputFormat: 'pdf',
    outputFormat: 'jpg',
    icon: Image,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'from-pdf',
    redirectUrl: '/pdf-to-jpg' // Ejemplo: página específica para PDF a JPG
  },
  {
    id: 'pdf-to-excel',
    name: 'PDF a Excel',
    description: 'Convierte PDF a hoja de cálculo Excel',
    inputFormat: 'pdf',
    outputFormat: 'xlsx',
    icon: FileSpreadsheet,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'from-pdf'
  },
  {
    id: 'pdf-to-powerpoint',
    name: 'PDF a PowerPoint',
    description: 'Convierte PDF a presentación PowerPoint',
    inputFormat: 'pdf',
    outputFormat: 'pptx',
    icon: Presentation,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'from-pdf'
  },
  {
    id: 'pdf-to-html',
    name: 'PDF a HTML',
    description: 'Convierte PDF a página web HTML',
    inputFormat: 'pdf',
    outputFormat: 'html',
    icon: Globe,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'from-pdf'
  },
  // Conversiones hacia PDF
  {
    id: 'word-to-pdf',
    name: 'Word a PDF',
    description: 'Convierte documento Word a PDF',
    inputFormat: 'docx',
    outputFormat: 'pdf',
    icon: FileText,
    acceptTypes: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'application/msword': ['.doc'] },
    category: 'to-pdf'
  },
  {
    id: 'excel-to-pdf',
    name: 'Excel a PDF',
    description: 'Convierte hoja de cálculo Excel a PDF',
    inputFormat: 'xlsx',
    outputFormat: 'pdf',
    icon: FileSpreadsheet,
    acceptTypes: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/vnd.ms-excel': ['.xls'] },
    category: 'to-pdf'
  },
  {
    id: 'powerpoint-to-pdf',
    name: 'PowerPoint a PDF',
    description: 'Convierte presentación PowerPoint a PDF',
    inputFormat: 'pptx',
    outputFormat: 'pdf',
    icon: Presentation,
    acceptTypes: { 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'], 'application/vnd.ms-powerpoint': ['.ppt'] },
    category: 'to-pdf'
  },
  {
    id: 'jpg-to-pdf',
    name: 'JPG a PDF',
    description: 'Convierte imágenes JPG/PNG a documento PDF (soporta múltiples imágenes)',
    inputFormat: 'jpg',
    outputFormat: 'pdf',
    icon: Image,
    acceptTypes: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    category: 'to-pdf',
    isMultiFile: true
  },
  {
    id: 'html-to-pdf',
    name: 'HTML a PDF',
    description: 'Convierte página web HTML a PDF',
    inputFormat: 'html',
    outputFormat: 'pdf',
    icon: Globe,
    acceptTypes: { 'text/html': ['.html', '.htm'] },
    category: 'to-pdf'
  },
  // Herramientas de optimización
  {
    id: 'optimize-pdf',
    name: 'Optimizar PDF',
    description: 'Reduce el tamaño del PDF comprimiendo imágenes y eliminando objetos no usados',
    inputFormat: 'pdf',
    outputFormat: 'pdf',
    icon: Minimize2,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'optimize',
    isOptimization: true,
    optimizationSettings: {
      type: 'pdf',
      qualityLevels: [
        { label: 'Ligera', value: 90, description: 'Compresión mínima, máxima calidad' },
        { label: 'Media', value: 75, description: 'Balance entre calidad y tamaño' },
        { label: 'Alta', value: 60, description: 'Máxima compresión, menor tamaño' }
      ],
      defaultQuality: 75
    }
  },
  {
    id: 'optimize-image',
    name: 'Optimizar Imagen',
    description: 'Reduce el tamaño de imágenes JPG/PNG manteniendo calidad visual',
    inputFormat: 'image',
    outputFormat: 'jpg',
    icon: Image,
    acceptTypes: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/bmp': ['.bmp']
    },
    category: 'optimize',
    isOptimization: true,
    optimizationSettings: {
      type: 'image',
      qualityLevels: [
        { label: 'Alta calidad', value: 85, description: '85% - Ideal para fotos importantes' },
        { label: 'Media calidad', value: 70, description: '70% - Balance perfecto' },
        { label: 'Baja calidad', value: 50, description: '50% - Máximo ahorro de espacio' }
      ],
      defaultQuality: 70,
      supportsResize: true,
      maxWidth: 1920
    }
  },
  {
    id: 'optimize-video',
    name: 'Optimizar Video',
    description: 'Reduce el tamaño de videos manteniendo calidad visual mediante compresión H.264',
    inputFormat: 'video',
    outputFormat: 'mp4',
    icon: Video,
    acceptTypes: {
      'video/mp4': ['.mp4'],
      'video/avi': ['.avi'],
      'video/mov': ['.mov'],
      'video/mkv': ['.mkv'],
      'video/webm': ['.webm']
    },
    category: 'optimize',
    isOptimization: true,
    optimizationSettings: {
      type: 'video',
      qualityLevels: [
        { label: '1080p', value: 1080, description: 'Full HD - Alta calidad' },
        { label: '720p', value: 720, description: 'HD - Balance calidad/tamaño' },
        { label: '480p', value: 480, description: 'SD - Máxima compresión' }
      ],
      defaultQuality: 720,
      videoCodec: 'h264',
      preset: 'medium'
    },
    maxFileSize: 2048
  },
  // Herramientas de conversión de imágenes
  {
    id: 'convert-images',
    name: 'Convertir Imágenes',
    description: 'Convierte entre diferentes formatos de imagen con control de calidad',
    inputFormat: 'image',
    outputFormat: 'image',
    icon: Image,
    acceptTypes: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/gif': ['.gif'],
      'image/heic': ['.heic', '.heif'],
      'image/bmp': ['.bmp'],
      'image/tiff': ['.tiff', '.tif']
    },
    category: 'image-convert',
    isImageConverter: true,
    imageConversionSettings: {
      supportedInputFormats: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'bmp', 'tiff', 'tif'],
      supportedOutputFormats: ['jpg', 'png', 'webp'],
      supportsQuality: true,
      supportsBackground: true,
      supportsResize: true,
      defaultQuality: 85
    }
  },
  // Nuevos formatos de conversión populares
  {
    id: 'pdf-to-txt',
    name: 'PDF a TXT',
    description: 'Extrae texto del PDF como archivo de texto plano',
    inputFormat: 'pdf',
    outputFormat: 'txt',
    icon: FileType,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'from-pdf'
  },
  {
    id: 'png-to-jpg',
    name: 'PNG a JPG',
    description: 'Convierte PNG a JPG con fondo personalizable',
    inputFormat: 'png',
    outputFormat: 'jpg',
    icon: FileImage,
    acceptTypes: { 'image/png': ['.png'] },
    category: 'image-convert'
  },
  {
    id: 'jpg-to-png',
    name: 'JPG a PNG',
    description: 'Convierte JPG a PNG con transparencia',
    inputFormat: 'jpg',
    outputFormat: 'png',
    icon: FileImage,
    acceptTypes: { 'image/jpeg': ['.jpg', '.jpeg'] },
    category: 'image-convert'
  },
  {
    id: 'webp-to-jpg',
    name: 'WEBP a JPG',
    description: 'Convierte imagen moderna WEBP a JPG compatible',
    inputFormat: 'webp',
    outputFormat: 'jpg',
    icon: FileImage,
    acceptTypes: { 'image/webp': ['.webp'] },
    category: 'image-convert'
  },
  {
    id: 'jpg-to-webp',
    name: 'JPG a WEBP',
    description: 'Convierte JPG a formato WEBP moderno y ligero',
    inputFormat: 'jpg',
    outputFormat: 'webp',
    icon: FileImage,
    acceptTypes: { 'image/jpeg': ['.jpg', '.jpeg'] },
    category: 'image-convert'
  },
  // Herramientas de merge/split PDFs
  {
    id: 'merge-pdfs',
    name: 'Unir PDFs',
    description: 'Combina múltiples archivos PDF en un solo documento',
    inputFormat: 'pdf',
    outputFormat: 'pdf',
    icon: Combine,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'pdf-tools',
    isMultiFile: true,
    multiFileSettings: {
      maxFiles: 20,
      description: 'Selecciona hasta 20 archivos PDF para combinar'
    },
    maxFileSize: 25
  },
  {
    id: 'split-pdf',
    name: 'Dividir PDF',
    description: 'Separa un PDF en páginas individuales o rangos específicos',
    inputFormat: 'pdf',
    outputFormat: 'pdf',
    icon: SplitSquareHorizontal,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'pdf-tools',
    isSplitTool: true,
    splitSettings: {
      modes: ['pages', 'range'],
      description: 'Divide por páginas individuales o rangos personalizados'
    },
    maxFileSize: 100
  },
  // Audio/Video (populares para monetización)
  {
    id: 'mp4-to-mp3',
    name: 'MP4 a MP3',
    description: 'Extrae audio de video MP4 como archivo MP3',
    inputFormat: 'mp4',
    outputFormat: 'mp3',
    icon: Music,
    acceptTypes: { 'video/mp4': ['.mp4'] },
    category: 'media-convert',
    maxFileSize: 750
  },
  {
    id: 'compress-video',
    name: 'Comprimir Video',
    description: 'Reduce el tamaño de videos manteniendo calidad visual',
    inputFormat: 'mp4',
    outputFormat: 'mp4',
    icon: Film,
    acceptTypes: { 'video/mp4': ['.mp4'], 'video/avi': ['.avi'], 'video/mov': ['.mov'] },
    category: 'optimize',
    isOptimization: true,
    optimizationSettings: {
      type: 'video',
      qualityLevels: [
        { label: 'Alta calidad', value: 85, description: '1080p - Ideal para streaming' },
        { label: 'Calidad media', value: 70, description: '720p - Balance tamaño/calidad' },
        { label: 'Compresión máxima', value: 50, description: '480p - Mínimo tamaño' }
      ],
      defaultQuality: 70
    },
    maxFileSize: 2048
  },
  // Más conversiones de audio populares
  {
    id: 'wav-to-mp3',
    name: 'WAV a MP3',
    description: 'Convierte audio WAV a MP3 comprimido',
    inputFormat: 'wav',
    outputFormat: 'mp3',
    icon: Volume2,
    acceptTypes: { 'audio/wav': ['.wav'] },
    category: 'media-convert'
  },
  {
    id: 'flac-to-mp3',
    name: 'FLAC a MP3',
    description: 'Convierte audio FLAC sin pérdida a MP3',
    inputFormat: 'flac',
    outputFormat: 'mp3',
    icon: Headphones,
    acceptTypes: { 'audio/flac': ['.flac'] },
    category: 'media-convert'
  },
  {
    id: 'mp3-to-wav',
    name: 'MP3 a WAV',
    description: 'Convierte audio MP3 a formato WAV sin compresión',
    inputFormat: 'mp3',
    outputFormat: 'wav',
    icon: FileAudio,
    acceptTypes: { 'audio/mp3': ['.mp3'] },
    category: 'media-convert'
  },
  {
    id: 'aac-to-mp3',
    name: 'AAC a MP3',
    description: 'Convierte audio AAC a MP3',
    inputFormat: 'aac',
    outputFormat: 'mp3',
    icon: Music,
    acceptTypes: { 'audio/aac': ['.aac'] },
    category: 'media-convert'
  },
  // Más conversiones de video populares
  {
    id: 'avi-to-mp4',
    name: 'AVI a MP4',
    description: 'Convierte video AVI a formato MP4 moderno',
    inputFormat: 'avi',
    outputFormat: 'mp4',
    icon: Film,
    acceptTypes: { 'video/x-msvideo': ['.avi'] },
    category: 'media-convert',
    maxFileSize: 800
  },
  {
    id: 'mov-to-mp4',
    name: 'MOV a MP4',
    description: 'Convierte video QuickTime MOV a MP4',
    inputFormat: 'mov',
    outputFormat: 'mp4',
    icon: Camera,
    acceptTypes: { 'video/quicktime': ['.mov'] },
    category: 'media-convert',
    maxFileSize: 800
  },
  {
    id: 'wmv-to-mp4',
    name: 'WMV a MP4',
    description: 'Convierte video Windows Media a MP4',
    inputFormat: 'wmv',
    outputFormat: 'mp4',
    icon: Video,
    acceptTypes: { 'video/x-ms-wmv': ['.wmv'] },
    category: 'media-convert',
    maxFileSize: 700
  },
  {
    id: 'mkv-to-mp4',
    name: 'MKV a MP4',
    description: 'Convierte video Matroska a MP4 compatible',
    inputFormat: 'mkv',
    outputFormat: 'mp4',
    icon: Film,
    acceptTypes: { 'video/x-matroska': ['.mkv'] },
    category: 'media-convert',
    maxFileSize: 1000
  },
  {
    id: 'webm-to-mp4',
    name: 'WEBM a MP4',
    description: 'Convierte video WEBM a MP4',
    inputFormat: 'webm',
    outputFormat: 'mp4',
    icon: Globe,
    acceptTypes: { 'video/webm': ['.webm'] },
    category: 'media-convert',
    maxFileSize: 600
  },
  // Más conversiones de documentos
  {
    id: 'rtf-to-pdf',
    name: 'RTF a PDF',
    description: 'Convierte Rich Text Format a PDF',
    inputFormat: 'rtf',
    outputFormat: 'pdf',
    icon: FileText,
    acceptTypes: { 'application/rtf': ['.rtf'] },
    category: 'document-convert'
  },
  {
    id: 'txt-to-pdf',
    name: 'TXT a PDF',
    description: 'Convierte archivo de texto plano a PDF',
    inputFormat: 'txt',
    outputFormat: 'pdf',
    icon: FileType,
    acceptTypes: { 'text/plain': ['.txt'] },
    category: 'document-convert'
  },
  {
    id: 'odt-to-pdf',
    name: 'ODT a PDF',
    description: 'Convierte OpenDocument Text a PDF',
    inputFormat: 'odt',
    outputFormat: 'pdf',
    icon: BookOpen,
    acceptTypes: { 'application/vnd.oasis.opendocument.text': ['.odt'] },
    category: 'document-convert'
  },
  {
    id: 'pages-to-pdf',
    name: 'Pages a PDF',
    description: 'Convierte documento Apple Pages a PDF',
    inputFormat: 'pages',
    outputFormat: 'pdf',
    icon: FileText,
    acceptTypes: { 'application/x-iwork-pages-sffpages': ['.pages'] },
    category: 'document-convert'
  },
  // eBooks (muy populares para monetización)
  {
    id: 'epub-to-pdf',
    name: 'EPUB a PDF',
    description: 'Convierte libro electrónico EPUB a PDF',
    inputFormat: 'epub',
    outputFormat: 'pdf',
    icon: BookOpen,
    acceptTypes: { 'application/epub+zip': ['.epub'] },
    category: 'ebook-convert'
  },
  {
    id: 'pdf-to-epub',
    name: 'PDF a EPUB',
    description: 'Convierte PDF a libro electrónico EPUB',
    inputFormat: 'pdf',
    outputFormat: 'epub',
    icon: BookOpen,
    acceptTypes: { 'application/pdf': ['.pdf'] },
    category: 'ebook-convert'
  },
  {
    id: 'mobi-to-pdf',
    name: 'MOBI a PDF',
    description: 'Convierte eBook MOBI (Kindle) a PDF',
    inputFormat: 'mobi',
    outputFormat: 'pdf',
    icon: Smartphone,
    acceptTypes: { 'application/x-mobipocket-ebook': ['.mobi'] },
    category: 'ebook-convert'
  },
  // Formatos de archivo comprimido
  {
    id: 'rar-to-zip',
    name: 'RAR a ZIP',
    description: 'Convierte archivo RAR a ZIP',
    inputFormat: 'rar',
    outputFormat: 'zip',
    icon: Archive,
    acceptTypes: { 'application/vnd.rar': ['.rar'] },
    category: 'archive-convert',
    maxFileSize: 300
  },
  {
    id: '7z-to-zip',
    name: '7Z a ZIP',
    description: 'Convierte archivo 7-Zip a ZIP estándar',
    inputFormat: '7z',
    outputFormat: 'zip',
    icon: HardDrive,
    acceptTypes: { 'application/x-7z-compressed': ['.7z'] },
    category: 'archive-convert',
    maxFileSize: 400
  },
  // Formatos CAD y diseño
  {
    id: 'dwg-to-pdf',
    name: 'DWG a PDF',
    description: 'Convierte dibujo AutoCAD DWG a PDF',
    inputFormat: 'dwg',
    outputFormat: 'pdf',
    icon: Layers,
    acceptTypes: { 'application/acad': ['.dwg'] },
    category: 'design-convert'
  },
  {
    id: 'svg-to-png',
    name: 'SVG a PNG',
    description: 'Convierte gráfico vectorial SVG a imagen PNG',
    inputFormat: 'svg',
    outputFormat: 'png',
    icon: Palette,
    acceptTypes: { 'image/svg+xml': ['.svg'] },
    category: 'design-convert'
  },
  {
    id: 'eps-to-pdf',
    name: 'EPS a PDF',
    description: 'Convierte PostScript EPS a PDF',
    inputFormat: 'eps',
    outputFormat: 'pdf',
    icon: Image,
    acceptTypes: { 'application/postscript': ['.eps'] },
    category: 'design-convert'
  },
  // Formatos de código y desarrollo
  {
    id: 'markdown-to-pdf',
    name: 'Markdown a PDF',
    description: 'Convierte archivo Markdown a PDF formateado',
    inputFormat: 'md',
    outputFormat: 'pdf',
    icon: FileCode,
    acceptTypes: { 'text/markdown': ['.md'] },
    category: 'data-convert'
  },
  {
    id: 'json-to-csv',
    name: 'JSON a CSV',
    description: 'Convierte datos JSON a tabla CSV',
    inputFormat: 'json',
    outputFormat: 'csv',
    icon: Database,
    acceptTypes: { 'application/json': ['.json'] },
    category: 'data-convert'
  },
  {
    id: 'xml-to-json',
    name: 'XML a JSON',
    description: 'Convierte estructura XML a formato JSON',
    inputFormat: 'xml',
    outputFormat: 'json',
    icon: Code,
    acceptTypes: { 'application/xml': ['.xml'], 'text/xml': ['.xml'] },
    category: 'data-convert'
  },
  // Más formatos de hoja de cálculo
  {
    id: 'csv-to-excel',
    name: 'CSV a Excel',
    description: 'Convierte tabla CSV a hoja Excel XLSX',
    inputFormat: 'csv',
    outputFormat: 'xlsx',
    icon: FileSpreadsheet,
    acceptTypes: { 'text/csv': ['.csv'] },
    category: 'document-convert'
  },
  {
    id: 'ods-to-excel',
    name: 'ODS a Excel',
    description: 'Convierte OpenDocument Spreadsheet a Excel',
    inputFormat: 'ods',
    outputFormat: 'xlsx',
    icon: FileSpreadsheet,
    acceptTypes: { 'application/vnd.oasis.opendocument.spreadsheet': ['.ods'] },
    category: 'document-convert'
  },
  // Formatos de presentación
  {
    id: 'keynote-to-powerpoint',
    name: 'Keynote a PowerPoint',
    description: 'Convierte presentación Apple Keynote a PowerPoint',
    inputFormat: 'key',
    outputFormat: 'pptx',
    icon: Presentation,
    acceptTypes: { 'application/x-iwork-keynote-sffkey': ['.key'] },
    category: 'document-convert'
  },
  {
    id: 'odp-to-powerpoint',
    name: 'ODP a PowerPoint',
    description: 'Convierte OpenDocument Presentation a PowerPoint',
    inputFormat: 'odp',
    outputFormat: 'pptx',
    icon: Presentation,
    acceptTypes: { 'application/vnd.oasis.opendocument.presentation': ['.odp'] },
    category: 'document-convert'
  },
  // Formatos de imagen adicionales populares
  {
    id: 'heic-to-jpg',
    name: 'HEIC a JPG',
    description: 'Convierte foto iPhone HEIC a JPG universal',
    inputFormat: 'heic',
    outputFormat: 'jpg',
    icon: Camera,
    acceptTypes: { 'image/heic': ['.heic'], 'image/heif': ['.heif'] },
    category: 'image-convert'
  },
  {
    id: 'tiff-to-jpg',
    name: 'TIFF a JPG',
    description: 'Convierte imagen TIFF de alta calidad a JPG',
    inputFormat: 'tiff',
    outputFormat: 'jpg',
    icon: Image,
    acceptTypes: { 'image/tiff': ['.tiff', '.tif'] },
    category: 'image-convert'
  },
  {
    id: 'bmp-to-png',
    name: 'BMP a PNG',
    description: 'Convierte bitmap BMP a PNG optimizado',
    inputFormat: 'bmp',
    outputFormat: 'png',
    icon: FileImage,
    acceptTypes: { 'image/bmp': ['.bmp'] },
    category: 'image-convert'
  },
  {
    id: 'ico-to-png',
    name: 'ICO a PNG',
    description: 'Convierte icono ICO a imagen PNG',
    inputFormat: 'ico',
    outputFormat: 'png',
    icon: Zap,
    acceptTypes: { 'image/x-icon': ['.ico'] },
    category: 'image-convert'
  }
]

const HERRAMIENTAS_LOCALES_TOTAL = CONVERSION_TOOLS.filter(t => esHerramientaLocal(t.id)).length

// Tamaño máximo (MB) por herramienta; se aplica en la zona de arrastre.
function getFileSizeLimit(tool: ConversionTool): number {
  // If tool has specific maxFileSize, use it
  if (tool.maxFileSize) return tool.maxFileSize

  // Otherwise, determine based on category and input format
  switch (tool.category) {
    case 'media-convert':
      if (tool.inputFormat.includes('video') || tool.outputFormat === 'mp4') return 500 // 500MB for videos
      if (tool.inputFormat.includes('audio') || tool.outputFormat === 'mp3') return 50  // 50MB for audio
      return 100
    case 'image-convert':
    case 'optimize':
      if (tool.optimizationSettings?.type === 'video') return 500
      if (tool.optimizationSettings?.type === 'image' || tool.isImageConverter) return 25 // 25MB for images
      return 100 // PDFs and other optimizations
    case 'pdf-tools':
      return 50 // 50MB per PDF for merge/split
    case 'archive-convert':
      return 200 // 200MB for compressed files
    case 'design-convert':
      return 100 // 100MB for CAD/design files
    case 'ebook-convert':
      return 20 // 20MB for eBooks
    case 'data-convert':
      return 10 // 10MB for data files (JSON, XML, CSV)
    case 'document-convert':
      return 30 // 30MB for documents
    case 'from-pdf':
    case 'to-pdf':
    default:
      return 50 // 50MB default for PDF conversions
  }
}

function App() {
  const { isDarkMode, toggleDarkMode } = useDarkMode()
  const { user, isRegistered } = useAuth()

  const [selectedTool, setSelectedTool] = useState<ConversionTool>(CONVERSION_TOOLS[0])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [conversionState, setConversionState] = useState<ConversionState>({
    status: 'idle',
    progress: 0,
    message: ''
  })
  const [optimizationQuality, setOptimizationQuality] = useState<number>(75)
  const [resizeImage, setResizeImage] = useState<boolean>(true)
  // Estados para conversión de imágenes
  const [selectedInputFormat, setSelectedInputFormat] = useState<string>('jpg')
  const [selectedOutputFormat, setSelectedOutputFormat] = useState<string>('png')
  const [imageQuality, setImageQuality] = useState<number>(85)
  const [backgroundColor, setBackgroundColor] = useState<string>('white')
  const [enableResize, setEnableResize] = useState<boolean>(false)
  const [imageWidth, setImageWidth] = useState<number>(1920)
  // Estado para navegación por secciones
  const [activeSection, setActiveSection] = useState<'from-pdf' | 'to-pdf' | 'optimize' | 'image-convert' | 'pdf-tools' | 'media-convert' | 'document-convert' | 'ebook-convert' | 'archive-convert' | 'data-convert' | 'design-convert' | 'all'>('all')

  // Estados para el menú móvil
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isMobileView, setIsMobileView] = useState(false)
  const mobileMenuRef = useRef<HTMLDivElement>(null)

  // Estados para las nuevas funcionalidades
  const [batchConversion, setBatchConversion] = useState<BatchConversionState>({
    files: [],
    overallProgress: 0,
    completed: 0,
    failed: 0,
    status: 'idle'
  })
  const [conversionHistory, setConversionHistory] = useState<ConversionHistory[]>(() => {
    try {
      const saved = localStorage.getItem('conversionHistory')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [userSettings, setUserSettings] = useState<UserSettings>({
    defaultQuality: 85,
    preferredFormats: {},
    favoriteTools: [],
    theme: 'auto',
    showPreview: true,
    batchSize: 10,
    autoDownload: true
  })
  const [filePreview, setFilePreview] = useState<FilePreview | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [archivosDescargados, setArchivosDescargados] = useState(1)
  const [formatoDescargado, setFormatoDescargado] = useState('')
  const gridRef = useRef<HTMLDivElement>(null)
  const converterRef = useRef<HTMLDivElement>(null)

  // Tarjetas: aparecen en cascada al entrar en pantalla y al cambiar de sección.
  useGSAP(() => {
    const items = gridRef.current?.querySelectorAll('.tool-item')
    if (!items?.length || reducirMovimiento()) return
    gsap.set(items, { opacity: 0, y: 28, scale: 0.97 })
    ScrollTrigger.batch(items, {
      start: 'top 92%',
      once: true,
      onEnter: (lote) => gsap.to(lote, { opacity: 1, y: 0, scale: 1, duration: 0.7, stagger: 0.05, ease: 'power3.out', overwrite: true }),
    })
  }, { scope: gridRef, dependencies: [activeSection], revertOnUpdate: true })

  // Panel de conversión: entra al hacer scroll.
  useGSAP(() => {
    if (!converterRef.current || reducirMovimiento()) return
    gsap.from(converterRef.current, {
      y: 50, opacity: 0, duration: 1,
      scrollTrigger: { trigger: converterRef.current, start: 'top 88%', once: true },
    })
  }, { scope: converterRef })

  // Liberar la URL temporal de la vista previa anterior (evita fugas de memoria).
  useEffect(() => {
    if (!filePreview) return
    return () => URL.revokeObjectURL(filePreview.url)
  }, [filePreview])

  // Al cerrar sesión, vaciar también el historial que está en pantalla.
  useEffect(() => {
    const vaciar = () => setConversionHistory([])
    window.addEventListener('convertpro:sesion-cerrada', vaciar)
    return () => window.removeEventListener('convertpro:sesion-cerrada', vaciar)
  }, [])

  // Cerrar la vista previa con Escape.
  useEffect(() => {
    if (!showPreviewModal) return
    const alPresionar = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowPreviewModal(false) }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [showPreviewModal])

  // Estados para merge/split PDFs
  const [multipleFiles, setMultipleFiles] = useState<File[]>([])

  // Estados para monetización
  const [showRewardedVideoModal, setShowRewardedVideoModal] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [showPremiumModal, setShowPremiumModal] = useState(false)
  const [premiumModalTrigger, setPremiumModalTrigger] = useState<'conversions_exhausted' | 'premium_feature' | 'manual'>('manual')
  const [splitMode, setSplitMode] = useState<'pages' | 'range'>('pages')
  const [splitPages, setSplitPages] = useState<string>('1-10') // Rango como "1-5,8,10-12"

  // Analytics tracking

  // Effect para detectar tamaño de pantalla
  useEffect(() => {
    const checkMobileView = () => {
      // Incluir específicamente 1280x800 y resoluciones menores
      setIsMobileView(window.innerWidth <= 1280)
    }

    checkMobileView()
    window.addEventListener('resize', checkMobileView)

    return () => window.removeEventListener('resize', checkMobileView)
  }, [])

  // Effect para cerrar menú móvil cuando se hace click fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setIsMobileMenuOpen(false)
      }
    }

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isMobileMenuOpen])

  const validateFile = (file: File): boolean => {
    const acceptedExtensions = Object.values(selectedTool.acceptTypes).flat()
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase()

    return acceptedExtensions.includes(fileExtension)
  }

  const detectOptimalTool = (file: File): ConversionTool | null => {
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase()

    // Buscar herramientas de optimización que coincidan
    for (const tool of CONVERSION_TOOLS) {
      if (tool.isOptimization && Object.values(tool.acceptTypes).flat().includes(fileExtension)) {
        return tool
      }
    }

    // Si no hay herramienta de optimización, buscar conversión regular
    for (const tool of CONVERSION_TOOLS) {
      if (!tool.isOptimization && Object.values(tool.acceptTypes).flat().includes(fileExtension)) {
        return tool
      }
    }

    return null
  }

  const { getRootProps, getInputProps, isDragActive, open: abrirSelectorArchivo } = useDropzone({
    accept: selectedTool.acceptTypes,
    multiple: selectedTool.isMultiFile || userSettings.batchSize > 1,
    maxFiles: userSettings.batchSize,
    maxSize: getFileSizeLimit(selectedTool) * 1024 * 1024,
    onDrop: async (acceptedFiles, rejectedFiles) => {
      const muyGrande = rejectedFiles.find(r => r.errors.some(e => e.code === 'file-too-large'))
      if (muyGrande) {
        setConversionState({
          status: 'error',
          progress: 0,
          message: 'Archivo demasiado grande',
          error: `${muyGrande.file.name} pesa ${(muyGrande.file.size / 1024 / 1024).toFixed(1)} MB. El máximo para ${selectedTool.name} es ${getFileSizeLimit(selectedTool)} MB.`
        })
        return
      }
      if (rejectedFiles.length > 0 && acceptedFiles.length === 0) {
        // Si no hay archivos aceptados, intentar detectar herramienta automáticamente
        if (rejectedFiles.length > 0) {
          const file = rejectedFiles[0].file
          const optimalTool = detectOptimalTool(file)

          if (optimalTool) {
            // Cambiar automáticamente a la herramienta detectada
            selectTool(optimalTool)
            setSelectedFile(file)
            setConversionState({
              status: 'idle',
              progress: 0,
              message: '',
              error: `Se detectó automáticamente: ${optimalTool.name}`
            })

            // Limpiar el error después de 3 segundos
            setTimeout(() => {
              setConversionState(prev => ({ ...prev, error: undefined }))
            }, 3000)
            return
          }
        }

        setConversionState({
          status: 'error',
          progress: 0,
          message: 'Archivo no válido',
          error: `Por favor selecciona un archivo ${Object.values(selectedTool.acceptTypes).flat().join(', ')} válido para ${selectedTool.name}`
        })
        return
      }

      if (acceptedFiles.length > 0) {
        // Manejar múltiples archivos - conversión por lotes o herramientas multi-archivo
        if (acceptedFiles.length > 1 || selectedTool.isMultiFile) {
          if (selectedTool.isMultiFile) {
            // Para herramientas como merge PDF
            setMultipleFiles(acceptedFiles)
          } else {
            // Para conversión por lotes
            addFilesToBatch(acceptedFiles)
          }

          setConversionState({
            status: 'idle',
            progress: 0,
            message: `${acceptedFiles.length} archivos agregados`,
            error: undefined
          })

          // Track multiple files upload
          acceptedFiles.forEach(file => trackFileUploaded(file.type, file.size))

          // Generar vista previa para el primer archivo si está habilitada
          if (userSettings.showPreview && acceptedFiles.length > 0) {
            const preview = await generatePreview(acceptedFiles[0])
            setFilePreview(preview)
          }
          return
        }

        // Manejar archivo individual
        const file = acceptedFiles[0]

        if (!validateFile(file)) {
          // Intentar detectar herramienta automáticamente
          const optimalTool = detectOptimalTool(file)

          if (optimalTool) {
            selectTool(optimalTool)
            setSelectedFile(file)
            setConversionState({
              status: 'idle',
              progress: 0,
              message: '',
              error: `Se cambió automáticamente a: ${optimalTool.name}`
            })

            // Limpiar el mensaje después de 3 segundos
            setTimeout(() => {
              setConversionState(prev => ({ ...prev, error: undefined }))
            }, 3000)
            return
          }

          setConversionState({
            status: 'error',
            progress: 0,
            message: 'Formato de archivo incorrecto',
            error: `El archivo seleccionado no es compatible con ${selectedTool.name}. Formatos aceptados: ${Object.values(selectedTool.acceptTypes).flat().join(', ')}`
          })
          return
        }

        setSelectedFile(file)
        setConversionState({ status: 'idle', progress: 0, message: '' })

        // Generar vista previa si está habilitada
        if (userSettings.showPreview) {
          const preview = await generatePreview(file)
          setFilePreview(preview)
        }

        // Track file upload
        trackFileUploaded(file.type, file.size)
      }
    }
  })

  const convertFile = async () => {
    // Validar que tengamos archivos según el tipo de herramienta
    if (selectedTool.isMultiFile && multipleFiles.length === 0) return
    if (!selectedTool.isMultiFile && !selectedFile) return

    const archivos = selectedTool.isMultiFile ? multipleFiles : [selectedFile!]
    const esLocal = sePuedeLocal(selectedTool.id, archivos)

    // El límite diario solo aplica a lo que gasta créditos en el servidor;
    // lo que se convierte en el navegador es gratis e ilimitado.
    if (!esLocal) {
      // Verificar límites de conversión antes de proceder
      if (!MonetizationService.canConvert(isRegistered, user?.uid)) {
        const state = MonetizationService.getMonetizationState(isRegistered, user?.uid)

        // Detectar si estamos en móvil
        const isMobile = window.innerWidth < 768;

        if (state.canWatchAd) {
          setShowRewardedVideoModal(true)
          return
        } else {
          // Si estamos en móvil y no hay anuncios disponibles, mostrar Premium
          if (isMobile) {
            setPremiumModalTrigger('conversions_exhausted')
            setShowPremiumModal(true)
          }
          // En desktop/tablet, el banner se mostrará automáticamente con ambos botones
          return
        }
      }
    }


    // Track conversion start
    const startTime = Date.now()
    trackConversionStarted(selectedTool.inputFormat, selectedTool.outputFormat, selectedTool.name)

    try {
      setConversionState({
        status: 'uploading',
        progress: 10,
        message: selectedTool.isOptimization ? 'Preparando optimización...' :
                selectedTool.isMultiFile ? 'Preparando merge de PDFs...' :
                selectedTool.isSplitTool ? 'Preparando división de PDF...' :
                'Preparando conversión...'
      })

      const inputFormat = selectedTool.inputFormat
      const outputFormat = selectedTool.isImageConverter ? selectedOutputFormat : selectedTool.outputFormat

      // Solo describimos QUÉ queremos; el servidor arma el job y guarda la llave.
      const crearPeticion = (): PeticionConversion => {
        if (selectedTool.isMultiFile && selectedTool.id === 'merge-pdfs') {
          return { operation: 'merge', output_format: 'pdf' }
        }
        if (selectedTool.isSplitTool) {
          return splitMode === 'range'
            ? { operation: 'split', options: { pages: splitPages } }
            : { operation: 'split' }
        }
        if (selectedTool.isImageConverter && selectedTool.imageConversionSettings) {
          const options: Record<string, string | number> = { quality: imageQuality }
          if (selectedOutputFormat === 'jpg' && backgroundColor !== 'transparent') options.background = backgroundColor
          if (enableResize) { options.fit = 'max'; options.width = imageWidth }
          return { operation: 'convert', input_format: selectedInputFormat, output_format: selectedOutputFormat, options }
        }
        if (selectedTool.isOptimization && selectedTool.optimizationSettings) {
          const tipo = selectedTool.optimizationSettings.type
          if (tipo === 'pdf') {
            const profile = optimizationQuality >= 90 ? 'print' : optimizationQuality >= 75 ? 'web' : 'max'
            return { operation: 'optimize', input_format: 'pdf', options: { profile } }
          }
          if (tipo === 'image') {
            const options: Record<string, string | number> = { quality: optimizationQuality }
            if (resizeImage && selectedTool.optimizationSettings.maxWidth) {
              options.fit = 'max'
              options.width = selectedTool.optimizationSettings.maxWidth
            }
            return { operation: 'convert', output_format: 'jpg', options }
          }
          // Video: los niveles son 1080/720/480 o 85/70/50 según la herramienta.
          const altura = optimizationQuality >= 144 ? optimizationQuality
            : optimizationQuality >= 85 ? 1080 : optimizationQuality >= 70 ? 720 : 480
          return { operation: 'convert', output_format: 'mp4', options: { video_codec: 'x264', preset: 'medium', height: altura } }
        }
        if (selectedTool.isMultiFile) {
          // JPG a PDF con varias imágenes: se combinan en un solo PDF.
          return multipleFiles.length > 1
            ? { operation: 'merge', output_format: 'pdf' }
            : { operation: 'convert', output_format: outputFormat }
        }
        return { operation: 'convert', output_format: outputFormat }
      }

      if (esLocal) {
        const resultados = await convertirLocal(archivos, {
          toolId: selectedTool.id,
          formatoSalida: selectedOutputFormat,
          calidad: selectedTool.isImageConverter ? imageQuality
            : selectedTool.id === 'optimize-image' ? optimizationQuality : undefined,
          fondo: backgroundColor,
          ancho: selectedTool.isImageConverter && enableResize ? imageWidth
            : selectedTool.id === 'optimize-image' && resizeImage ? selectedTool.optimizationSettings?.maxWidth : undefined,
          modoDivision: splitMode,
          paginas: splitPages,
        }, (progress, message) => setConversionState({ status: 'converting', progress, message }))
        for (const r of resultados) saveAs(r.blob, nombreSeguro(r.filename))
        setArchivosDescargados(resultados.length)
        setFormatoDescargado(resultados[0]?.filename.split('.').pop() || '')
      } else {
        // Solo se cobra el cupo cuando de verdad se va a usar el servidor.
        MonetizationService.incrementConversion(isRegistered, user?.uid)
        const listos = await convertirEnServidor(crearPeticion(), archivos, (status, progress, message) => {
          setConversionState({ status, progress, message })
        })

        setConversionState({ status: 'downloading', progress: 92, message: 'Descargando resultado...' })

        setArchivosDescargados(listos.length)
        setFormatoDescargado(listos[0]?.filename.split('.').pop() || '')
        const baseName = selectedFile?.name.replace(/\.[^/.]+$/, '') || 'archivo_convertido'
        for (const listo of listos) {
          const blob = await descargar(listo.url)
          let filename = listo.filename || `${baseName}.${outputFormat}`
          if (filename.endsWith(`.${inputFormat}.${outputFormat}`)) {
            filename = filename.replace(`.${inputFormat}.${outputFormat}`, `.${outputFormat}`)
          } else if (selectedTool.isOptimization) {
            filename = `${baseName}_optimizado.${filename.split('.').pop()}`
          }
          saveAs(blob, nombreSeguro(filename))
        }
      }

      // Track successful conversion
      const duration = Date.now() - startTime
      trackConversionCompleted(selectedTool.inputFormat, selectedTool.outputFormat, selectedTool.name, duration)

      // Agregar al historial
      if (selectedTool.isMultiFile && multipleFiles.length > 0) {
        // Para conversiones multi-archivo, crear una sola entrada en el historial
        const historyItem: ConversionHistory = {
          id: crypto.randomUUID(),
          fileName: `${multipleFiles.length} ${selectedTool.inputFormat.toUpperCase()} → ${selectedTool.outputFormat.toUpperCase()}`,
          inputFormat: selectedTool.inputFormat,
          outputFormat: selectedTool.outputFormat,
          tool: selectedTool.name,
          date: new Date(),
          fileSize: multipleFiles.reduce((total, file) => total + file.size, 0),
          isFavorite: false
        }
        setConversionHistory(prev => {
          const newHistory = [historyItem, ...prev].slice(0, 50)
          try {
            localStorage.setItem('conversionHistory', JSON.stringify(newHistory))
          } catch (error) {
            console.warn('No se pudo guardar el historial en localStorage:', error)
          }
          return newHistory
        })
      } else if (selectedFile) {
        // Para conversiones de archivo único
        addToHistory(selectedFile, selectedTool)
      }

      setConversionState({
        status: 'completed',
        progress: 100,
        message: selectedTool.isOptimization
          ? 'Optimización completada exitosamente'
          : 'Conversión completada exitosamente'
      })

    } catch (error) {
      console.error('Error en conversión CloudConvert:', error)

      // Track conversion error
      const errorMessage = getErrorMessage(error)
      trackConversionError(selectedTool.inputFormat, selectedTool.outputFormat, selectedTool.name, errorMessage)

      setConversionState({
        status: 'error',
        progress: 0,
        message: 'Error en la conversión',
        error: errorMessage
      })
    }
  }

  const getErrorMessage = (error: unknown): string => {
    if (typeof error === 'string') return error
    if (error instanceof DOMException && error.name === 'AbortError') return 'Conversión cancelada'
    if (error instanceof TypeError) return 'Error de conexión. Revisa tu internet e intenta de nuevo.'
    if (error instanceof Error && error.message) return error.message
    return 'Error desconocido en la conversión'
  }

  const resetConverter = () => {
    setSelectedFile(null)
    setMultipleFiles([])
    setConversionState({ status: 'idle', progress: 0, message: '' })
  }

  const selectTool = (tool: ConversionTool) => {
    setSelectedTool(tool)
    setSelectedFile(null)
    setMultipleFiles([])
    setConversionState({ status: 'idle', progress: 0, message: '' })

    // Track tool selection
    trackToolSelection(tool.name, tool.category)

    if (tool.isOptimization && tool.optimizationSettings?.defaultQuality) {
      setOptimizationQuality(tool.optimizationSettings.defaultQuality)
    }

    // Scroll automático hacia la sección de conversión
    setTimeout(() => {
      const conversionSection = document.getElementById('conversion-section')
      if (conversionSection) {
        conversionSection.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      }
    }, 100) // Pequeño delay para asegurar que el estado se actualice primero
  }

  const getFilteredTools = (category: string) => {
    if (category === 'all') {
      return CONVERSION_TOOLS
    }

    // Lógica especial para categorías que incluyen herramientas de múltiples categorías
    if (category === 'image-convert') {
      return CONVERSION_TOOLS.filter(tool =>
        tool.category === 'image-convert' ||
        tool.inputFormat.includes('jpg') || tool.inputFormat.includes('png') ||
        tool.outputFormat.includes('jpg') || tool.outputFormat.includes('png') ||
        tool.id === 'pdf-to-jpg' || tool.id === 'jpg-to-pdf'
      )
    }

    if (category === 'document-convert') {
      return CONVERSION_TOOLS.filter(tool =>
        tool.category === 'document-convert' ||
        tool.inputFormat.includes('docx') || tool.inputFormat.includes('doc') ||
        tool.outputFormat.includes('docx') || tool.outputFormat.includes('doc') ||
        tool.inputFormat.includes('xlsx') || tool.inputFormat.includes('xls') ||
        tool.outputFormat.includes('xlsx') || tool.outputFormat.includes('xls') ||
        tool.inputFormat.includes('pptx') || tool.inputFormat.includes('ppt') ||
        tool.outputFormat.includes('pptx') || tool.outputFormat.includes('ppt') ||
        tool.id.includes('word') || tool.id.includes('excel') || tool.id.includes('powerpoint')
      )
    }

    return CONVERSION_TOOLS.filter(tool => tool.category === category)
  }

  const getSectionTitle = (category: string) => {
    switch (category) {
      case 'from-pdf': return 'Desde PDF'
      case 'to-pdf': return 'Hacia PDF'
      case 'optimize': return 'Herramientas de Optimización'
      case 'image-convert': return 'Conversión de Imágenes'
      case 'pdf-tools': return 'Herramientas PDF'
      case 'media-convert': return 'Audio y Video'
      case 'document-convert': return 'Documentos'
      case 'ebook-convert': return 'eBooks'
      case 'archive-convert': return 'Archivos Comprimidos'
      case 'data-convert': return 'Datos'
      case 'design-convert': return 'Diseño y CAD'
      default: return 'Todas las Herramientas'
    }
  }

  // Función para obtener el label de la sección activa
  const getActiveSectionLabel = () => {
    const menuItems = [
      { id: 'all', label: 'Todas', icon: Grid },
      { id: 'from-pdf', label: 'Desde PDF', icon: FileText },
      { id: 'to-pdf', label: 'Hacia PDF', icon: FileText },
      { id: 'pdf-tools', label: 'PDF Tools', icon: Combine },
      { id: 'optimize', label: 'Optimizar', icon: Settings },
      { id: 'image-convert', label: 'Imágenes', icon: Image },
      { id: 'media-convert', label: 'Audio/Video', icon: Film },
      { id: 'document-convert', label: 'Documentos', icon: FileSpreadsheet },
      { id: 'ebook-convert', label: 'eBooks', icon: BookOpen },
      { id: 'archive-convert', label: 'Archivos', icon: Archive },
      { id: 'data-convert', label: 'Datos', icon: Database },
      { id: 'design-convert', label: 'Diseño', icon: Layers }
    ]
    const activeItem = menuItems.find(item => item.id === activeSection)
    return activeItem ? activeItem.label : 'Herramientas'
  }

  // Funciones para conversión por lotes
  const addFilesToBatch = (files: File[]) => {
    const newFiles: FileWithProgress[] = files.map(file => ({
      file,
      id: crypto.randomUUID(),
      progress: 0,
      status: 'pending'
    }))

    setBatchConversion(prev => ({
      ...prev,
      files: [...prev.files, ...newFiles]
    }))
  }

  const removeFileFromBatch = (id: string) => {
    setBatchConversion(prev => ({
      ...prev,
      files: prev.files.filter(f => f.id !== id)
    }))
  }

  const processBatchConversion = async () => {
    setBatchConversion(prev => ({ ...prev, status: 'processing' }))

    for (let i = 0; i < batchConversion.files.length; i++) {
      const fileItem = batchConversion.files[i]

      try {
        setBatchConversion(prev => ({
          ...prev,
          files: prev.files.map(f =>
            f.id === fileItem.id ? { ...f, status: 'processing' } : f
          )
        }))

        // Simular conversión individual
        await new Promise(resolve => setTimeout(resolve, 2000))

        setBatchConversion(prev => ({
          ...prev,
          files: prev.files.map(f =>
            f.id === fileItem.id ? {
              ...f,
              status: 'completed',
              progress: 100,
              downloadUrl: `converted_${f.file.name}`
            } : f
          ),
          completed: prev.completed + 1,
          overallProgress: ((i + 1) / batchConversion.files.length) * 100
        }))

        // Agregar al historial
        addToHistory(fileItem.file, selectedTool)

      } catch (error) {
        setBatchConversion(prev => ({
          ...prev,
          files: prev.files.map(f =>
            f.id === fileItem.id ? {
              ...f,
              status: 'error',
              error: 'Error en conversión'
            } : f
          ),
          failed: prev.failed + 1
        }))
      }
    }

    setBatchConversion(prev => ({ ...prev, status: 'completed' }))
  }

  // Funciones para historial
  const addToHistory = (file: File, tool: ConversionTool) => {
    const historyItem: ConversionHistory = {
      id: crypto.randomUUID(),
      fileName: file.name,
      inputFormat: file.name.split('.').pop() || '',
      outputFormat: tool.outputFormat,
      tool: tool.name,
      date: new Date(),
      fileSize: file.size,
      isFavorite: false
    }

    setConversionHistory(prev => {
      const newHistory = [historyItem, ...prev].slice(0, 50)
      // Guardar en localStorage
      try {
        localStorage.setItem('conversionHistory', JSON.stringify(newHistory))
      } catch (error) {
        console.warn('No se pudo guardar el historial en localStorage:', error)
      }
      return newHistory
    })
  }

  const toggleFavorite = (id: string) => {
    setConversionHistory(prev => {
      const newHistory = prev.map(item =>
        item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
      )
      // Guardar en localStorage
      try {
        localStorage.setItem('conversionHistory', JSON.stringify(newHistory))
      } catch (error) {
        console.warn('No se pudo guardar el historial en localStorage:', error)
      }
      return newHistory
    })
  }

  const clearHistory = () => {
    setConversionHistory([])
    // Limpiar localStorage
    try {
      localStorage.removeItem('conversionHistory')
    } catch (error) {
      console.warn('No se pudo limpiar el historial del localStorage:', error)
    }
  }

  // Función para vista previa
  const generatePreview = async (file: File): Promise<FilePreview | null> => {
    const url = URL.createObjectURL(file)

    if (file.type.startsWith('image/')) {
      return { url, type: 'image' }
    } else if (file.type === 'application/pdf') {
      return { url, type: 'pdf' }
    } else if (file.type.startsWith('video/')) {
      return { url, type: 'video' }
    } else if (file.type.startsWith('audio/')) {
      return { url, type: 'audio' }
    }

    return null
  }



  return (
    <div className="bg-app min-h-screen overflow-x-clip transition-colors duration-300">
      {/* Navigation Bar - Fixed position */}
      <div className="fixed top-0 left-0 right-0 z-50 border-b transition-colors duration-300" style={{ backgroundColor: 'color-mix(in srgb, var(--bg-primary) 72%, transparent)', borderColor: 'var(--border-primary)', backdropFilter: 'saturate(160%) blur(14px)', WebkitBackdropFilter: 'saturate(160%) blur(14px)' }}>
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
          <div className="flex items-center justify-between py-3 gap-2">
            {/* Left side controls - Logo + Menu + Dark Mode Toggle */}
            <div className="flex items-center gap-1.5 sm:gap-3">
              <a href="#" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="mr-1 flex items-center gap-2 font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }} aria-label="ConvertPro, ir al inicio">
                <img src="/favicon.svg" alt="" className="h-7 w-7" />
                <span className="hidden text-[0.95rem] md:inline">ConvertPro</span>
              </a>
              {/* Navigation - Desktop/Mobile Adaptive */}
              {isMobileView ? (
                // Mobile Menu
                <div className="relative" ref={mobileMenuRef}>
                  <button
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    className="flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 shadow-sm hover:shadow-md"
                    style={{
                      backgroundColor: isDarkMode ? '#374151' : '#f8fafc',
                      color: isDarkMode ? '#e5e7eb' : '#374151',
                      border: `1px solid ${isDarkMode ? '#4b5563' : '#e2e8f0'}`
                    }}
                  >
                    <Menu className="h-4 w-4" />
                    <span className="hidden xs:inline">{getActiveSectionLabel()}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isMobileMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                {/* Dropdown Menu */}
                {isMobileMenuOpen && (
                  <div
                    className="fixed left-4 right-4 mt-2 rounded-lg shadow-lg border z-50 max-h-[70vh] overflow-y-auto"
                    style={{
                      backgroundColor: isDarkMode ? '#1f2937' : '#ffffff',
                      borderColor: isDarkMode ? '#374151' : '#e5e7eb',
                      top: '60px',
                      boxSizing: 'border-box'
                    }}
                  >
                    {[
                      { id: 'all', label: 'Todas', icon: Grid },
                      { id: 'from-pdf', label: 'Desde PDF', icon: FileText },
                      { id: 'to-pdf', label: 'Hacia PDF', icon: FileText },
                      { id: 'pdf-tools', label: 'PDF Tools', icon: Combine },
                      { id: 'optimize', label: 'Optimizar', icon: Settings },
                      { id: 'image-convert', label: 'Imágenes', icon: Image },
                      { id: 'media-convert', label: 'Audio/Video', icon: Film },
                      { id: 'document-convert', label: 'Documentos', icon: FileSpreadsheet },
                      { id: 'ebook-convert', label: 'eBooks', icon: BookOpen },
                      { id: 'archive-convert', label: 'Archivos', icon: Archive },
                      { id: 'data-convert', label: 'Datos', icon: Database },
                      { id: 'design-convert', label: 'Diseño', icon: Layers }
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        onClick={() => {
                          setActiveSection(id as any)
                          setIsMobileMenuOpen(false)
                        }}
                        className={`flex items-center gap-3 w-full px-3 py-2.5 text-left text-sm transition-all duration-150 first:rounded-t-lg last:rounded-b-lg ${
                          activeSection === id
                            ? 'font-medium'
                            : 'hover:font-medium'
                        }`}
                        style={{
                          backgroundColor: activeSection === id
                            ? (isDarkMode ? '#3b82f620' : '#dbeafe')
                            : 'transparent',
                          color: activeSection === id
                            ? '#3b82f6'
                            : (isDarkMode ? '#e5e7eb' : '#374151'),
                          boxSizing: 'border-box'
                        }}
                        onMouseEnter={(e) => {
                          if (activeSection !== id) {
                            e.currentTarget.style.backgroundColor = isDarkMode ? '#374151' : '#f8fafc'
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (activeSection !== id) {
                            e.currentTarget.style.backgroundColor = 'transparent'
                          }
                        }}
                      >
                        <Icon className="h-4 w-4 flex-shrink-0" />
                        <span className="flex-1">{label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
                // Desktop Navigation - Dropdown menu like mobile
                <div className="relative">
                  <button
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    className="flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-200 hover:shadow-sm"
                    style={{
                      backgroundColor: isDarkMode ? '#374151' : '#f8fafc',
                      color: isDarkMode ? '#e5e7eb' : '#374151'
                    }}
                  >
                    {(() => {
                      const currentSection = [
                        { id: 'all', label: 'Todas', icon: Grid },
                        { id: 'from-pdf', label: 'Desde PDF', icon: FileText },
                        { id: 'to-pdf', label: 'Hacia PDF', icon: FileText },
                        { id: 'pdf-tools', label: 'PDF Tools', icon: Combine },
                        { id: 'optimize', label: 'Optimizar', icon: Settings },
                        { id: 'image-convert', label: 'Imágenes', icon: Image },
                        { id: 'media-convert', label: 'Audio/Video', icon: Film },
                        { id: 'document-convert', label: 'Documentos', icon: FileSpreadsheet },
                        { id: 'ebook-convert', label: 'eBooks', icon: BookOpen },
                        { id: 'archive-convert', label: 'Archivos', icon: Archive },
                        { id: 'data-convert', label: 'Datos', icon: Database },
                        { id: 'design-convert', label: 'Diseño', icon: Layers }
                      ].find(s => s.id === activeSection)
                      const Icon = currentSection?.icon || Grid
                      return (
                        <>
                          <Icon className="h-4 w-4" />
                          <span className="text-sm font-medium">{currentSection?.label || 'Todas'}</span>
                          <ChevronDown className="h-4 w-4" />
                        </>
                      )
                    })()}
                  </button>

                  {isMobileMenuOpen && (
                    <div
                      className="absolute top-full left-0 mt-2 w-56 rounded-lg shadow-lg z-50 py-2 max-h-[70vh] overflow-y-auto"
                      style={{
                        backgroundColor: isDarkMode ? '#1f2937' : '#ffffff',
                        border: `1px solid ${isDarkMode ? '#374151' : '#e5e7eb'}`,
                        boxSizing: 'border-box'
                      }}
                    >
                      {[
                        { id: 'all', label: 'Todas', icon: Grid },
                        { id: 'from-pdf', label: 'Desde PDF', icon: FileText },
                        { id: 'to-pdf', label: 'Hacia PDF', icon: FileText },
                        { id: 'pdf-tools', label: 'PDF Tools', icon: Combine },
                        { id: 'optimize', label: 'Optimizar', icon: Settings },
                        { id: 'image-convert', label: 'Imágenes', icon: Image },
                        { id: 'media-convert', label: 'Audio/Video', icon: Film },
                        { id: 'document-convert', label: 'Documentos', icon: FileSpreadsheet },
                        { id: 'ebook-convert', label: 'eBooks', icon: BookOpen },
                        { id: 'archive-convert', label: 'Archivos', icon: Archive },
                        { id: 'data-convert', label: 'Datos', icon: Database },
                        { id: 'design-convert', label: 'Diseño', icon: Layers }
                      ].map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          onClick={() => {
                            setActiveSection(id as any)
                            setIsMobileMenuOpen(false)
                          }}
                          className="flex items-center space-x-2 w-full px-4 py-2 text-sm font-medium transition-all duration-200"
                          style={{
                            backgroundColor: activeSection === id
                              ? (isDarkMode ? '#3b82f620' : '#dbeafe')
                              : 'transparent',
                            color: activeSection === id
                              ? '#3b82f6'
                              : (isDarkMode ? '#e5e7eb' : '#374151'),
                            boxSizing: 'border-box',
                            maxWidth: '100%',
                            overflow: 'hidden'
                          }}
                          onMouseEnter={(e) => {
                            if (activeSection !== id) {
                              e.currentTarget.style.backgroundColor = isDarkMode ? '#374151' : '#f8fafc'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (activeSection !== id) {
                              e.currentTarget.style.backgroundColor = 'transparent'
                            }
                          }}
                        >
                          <Icon className="h-4 w-4 flex-shrink-0" />
                          <span className="truncate">{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Dark Mode Toggle - Moved to left side */}
              <div className="transform scale-[0.7] sm:scale-[0.8]">
                <DarkModeToggle isDark={isDarkMode} onToggle={toggleDarkMode} />
              </div>
            </div>

            {/* Right side controls - History, Settings, User/Register */}
            <div className="flex items-center gap-2">
              {/* History button */}
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="p-1.5 sm:p-2 rounded-lg transition-all duration-200 hover:shadow-sm"
                style={{
                  backgroundColor: showHistory ? (isDarkMode ? '#3b82f620' : '#dbeafe') : 'transparent',
                  color: showHistory ? '#3b82f6' : (isDarkMode ? '#e5e7eb' : '#6b7280')
                }}
                title="Historial de conversiones"
                aria-label="Historial de conversiones"
                aria-expanded={showHistory}
              >
                <History className="h-4 w-4" />
              </button>

              {/* Settings button */}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-1.5 sm:p-2 rounded-lg transition-all duration-200 hover:shadow-sm"
                style={{
                  backgroundColor: showSettings ? (isDarkMode ? '#3b82f620' : '#dbeafe') : 'transparent',
                  color: showSettings ? '#3b82f6' : (isDarkMode ? '#e5e7eb' : '#6b7280')
                }}
                title="Configuración"
                aria-label="Configuración"
                aria-expanded={showSettings}
              >
                <Settings className="h-4 w-4" />
              </button>

              {/* User Profile or Register Button */}
              {isRegistered ? (
                <UserProfile />
              ) : (
                <button
                  onClick={() => setShowLoginModal(true)}
                  className="btn-primary !rounded-xl !px-3 sm:!px-4 !py-1.5 sm:!py-2 text-xs sm:text-sm flex-shrink-0"
                >
                  <span className="hidden xs:inline">Registrarse</span>
                  <span className="xs:hidden">Entrar</span>
                </button>
              )}
            </div>

            {/* Usage Banner */}
            <div className="px-4 pb-4 flex justify-center">
              <UsageBanner
                onShowRewardedVideo={() => setShowRewardedVideoModal(true)}
                onShowPremium={() => {
                  setPremiumModalTrigger('manual')
                  setShowPremiumModal(true)
                }}
                onShowLogin={() => setShowLoginModal(true)}
                isRegistered={isRegistered}
                userUid={user?.uid}
              />
            </div>
          </div>
        </div>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="fixed inset-0 z-40 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] overflow-hidden"
            style={{
              backgroundColor: isDarkMode ? '#1f2937' : '#ffffff'
            }}
          >
            <div className="flex justify-between items-center p-6 border-b" style={{ borderColor: isDarkMode ? '#374151' : '#e5e7eb' }}>
              <h2 className="text-xl font-bold" style={{ color: isDarkMode ? '#e5e7eb' : '#1f2937' }}>
                Historial de Conversiones
              </h2>
              <button
                onClick={() => setShowHistory(false)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              {conversionHistory.length === 0 ? (
                <div className="text-center py-12" style={{ color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                  <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No hay conversiones en el historial</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {conversionHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 rounded-lg border"
                      style={{
                        backgroundColor: isDarkMode ? '#374151' : '#f8fafc',
                        borderColor: isDarkMode ? '#4b5563' : '#e2e8f0'
                      }}
                    >
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <FileText className="h-5 w-5 text-blue-500" />
                          <div>
                            <p className="font-medium" style={{ color: isDarkMode ? '#e5e7eb' : '#1f2937' }}>
                              {item.fileName}
                            </p>
                            <p className="text-sm" style={{ color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                              {item.inputFormat.toUpperCase()} → {item.outputFormat.toUpperCase()} • {item.tool}
                            </p>
                            <p className="text-xs" style={{ color: isDarkMode ? '#6b7280' : '#9ca3af' }}>
                              {new Date(item.date).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => toggleFavorite(item.id)}
                          className={`p-2 rounded-lg transition-colors ${
                            item.isFavorite ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${item.isFavorite ? 'fill-current' : ''}`} />
                        </button>
                        {item.downloadUrl && (
                          <button className="p-2 rounded-lg text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900">
                            <Download className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-4 border-t flex justify-between" style={{ borderColor: isDarkMode ? '#374151' : '#e5e7eb' }}>
              <button
                onClick={clearHistory}
                className="px-4 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900 rounded-lg transition-colors"
              >
                <Trash2 className="h-4 w-4 inline mr-2" />
                Limpiar Historial
              </button>
              <p className="text-sm self-center" style={{ color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                {conversionHistory.length} conversiones
              </p>
            </div>
          </motion.div>
        </div>
      )}

      {/* Settings Panel */}
      {showSettings && (
        <div className="fixed inset-0 z-40 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
            style={{
              backgroundColor: isDarkMode ? '#1f2937' : '#ffffff'
            }}
          >
            <div className="flex justify-between items-center p-6 border-b" style={{ borderColor: isDarkMode ? '#374151' : '#e5e7eb' }}>
              <h2 className="text-xl font-bold" style={{ color: isDarkMode ? '#e5e7eb' : '#1f2937' }}>
                Configuración
              </h2>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              {/* Quality Settings */}
              <div>
                <label className="block text-sm font-medium mb-3" style={{ color: isDarkMode ? '#e5e7eb' : '#374151' }}>
                  Calidad por defecto: {userSettings.defaultQuality}%
                </label>
                <input
                  type="range"
                  min="50"
                  max="100"
                  value={userSettings.defaultQuality}
                  onChange={(e) => setUserSettings(prev => ({ ...prev, defaultQuality: parseInt(e.target.value) }))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                />
              </div>

              {/* Batch Size */}
              <div>
                <label className="block text-sm font-medium mb-3" style={{ color: isDarkMode ? '#e5e7eb' : '#374151' }}>
                  Archivos por lote: {userSettings.batchSize}
                </label>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={userSettings.batchSize}
                  onChange={(e) => setUserSettings(prev => ({ ...prev, batchSize: parseInt(e.target.value) }))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                />
              </div>

              {/* Toggle Settings */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span style={{ color: isDarkMode ? '#e5e7eb' : '#374151' }}>Vista previa automática</span>
                  <button
                    onClick={() => setUserSettings(prev => ({ ...prev, showPreview: !prev.showPreview }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      userSettings.showPreview ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        userSettings.showPreview ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span style={{ color: isDarkMode ? '#e5e7eb' : '#374151' }}>Descarga automática</span>
                  <button
                    onClick={() => setUserSettings(prev => ({ ...prev, autoDownload: !prev.autoDownload }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      userSettings.autoDownload ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        userSettings.autoDownload ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-6xl pt-40 sm:pt-44 md:pt-48">

        <Hero
          totalFormatos={60}
          totalLocales={HERRAMIENTAS_LOCALES_TOTAL}
          onElegirArchivo={() => {
            document.getElementById('conversion-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            setTimeout(() => abrirSelectorArchivo(), 450)
          }}
          onVerHerramientas={() => document.getElementById('herramientas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />

        {/* Tool Selector */}
        <section id="herramientas" className="mb-12 scroll-mt-40 sm:mb-16" aria-labelledby="herramientas-titulo">
          <div className="mb-6 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>Herramientas</p>
              <h2 id="herramientas-titulo" className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: 'var(--text-primary)' }}>
                {getSectionTitle(activeSection)}
              </h2>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
              {getFilteredTools(activeSection).length} herramientas · elige una y suelta tu archivo
            </p>
          </div>

          <div ref={gridRef} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {getFilteredTools(activeSection).map((tool) => (
              <div key={tool.id} className="tool-item h-full">
                <ToolCard
                  nombre={tool.name}
                  descripcion={tool.description}
                  entrada={tool.inputFormat}
                  salida={tool.outputFormat}
                  categoria={tool.category}
                  Icono={tool.icon}
                  seleccionada={selectedTool.id === tool.id}
                  local={esHerramientaLocal(tool.id)}
                  onSelect={() => selectTool(tool)}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Main Converter */}
        <div ref={converterRef} id="conversion-section" className="mx-auto max-w-3xl scroll-mt-36 rounded-3xl border overflow-hidden mb-12 sm:mb-16 transition-all duration-300" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-primary)', boxShadow: 'var(--shadow-xl)' }}>
          <div className="p-4 sm:p-6 md:p-8">

            {/* File Upload */}
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg sm:rounded-xl p-6 sm:p-8 md:p-12 text-center cursor-pointer transition-all min-h-[120px] flex flex-col items-center justify-center ${
                isDragActive
                  ? 'border-blue-400'
                  : selectedFile
                  ? 'border-green-400'
                  : 'hover:border-gray-400'
              }`}
              style={{
                borderColor: isDragActive ? '#60a5fa' : selectedFile ? '#34d399' : 'var(--border-secondary)',
                backgroundColor: isDragActive ? (isDarkMode ? '#1e3a8a20' : '#dbeafe') : selectedFile ? (isDarkMode ? '#04731430' : '#dcfce7') : 'transparent'
              }}
            >
              <input {...getInputProps()} />
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.5, type: "spring", bounce: 0.3 }}
              >
                <Upload className="mx-auto mb-3 sm:mb-4" style={{ color: 'var(--text-tertiary)' }} size={36} />
              </motion.div>

              {/* Mostrar archivos múltiples para merge */}
              {multipleFiles.length > 0 && selectedTool.isMultiFile ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, type: "spring" }}
                >
                  <p className="text-base sm:text-lg font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
                    {multipleFiles.length} archivos seleccionados para merge
                  </p>
                  <div className="space-y-1">
                    {multipleFiles.map((file, index) => (
                      <p key={index} className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {file.name}
                      </p>
                    ))}
                  </div>
                  <p className="text-xs mt-2" style={{ color: 'var(--text-tertiary)' }}>
                    Los archivos se combinarán en el orden mostrado
                  </p>
                </motion.div>
              ) : selectedFile ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, type: "spring" }}
                >
                  <motion.div
                    className="flex items-center justify-center mb-2"
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                  >
                    <motion.div
                      initial={{ rotate: -180, scale: 0 }}
                      animate={{ rotate: 0, scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <selectedTool.icon className="h-5 w-5 sm:h-6 sm:w-6 mr-2 text-green-600" />
                    </motion.div>
                    <motion.p
                      className="text-green-600 font-medium text-sm sm:text-base"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.3 }}
                    >
                      Archivo seleccionado:
                    </motion.p>
                  </motion.div>
                  <motion.p
                    className="text-sm sm:text-base"
                    style={{ color: 'var(--text-primary)' }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    {selectedFile.name}
                  </motion.p>
                  <motion.p
                    className="text-xs sm:text-sm"
                    style={{ color: 'var(--text-secondary)' }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                  >
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </motion.p>

                  {/* File Preview */}
                  {filePreview && userSettings.showPreview && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 }}
                      className="mt-4 relative group"
                    >
                      <div
                        className="relative overflow-hidden rounded-lg border-2 cursor-pointer"
                        style={{
                          borderColor: isDarkMode ? '#374151' : '#e5e7eb'
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label="Ver vista previa"
                        onClick={() => setShowPreviewModal(true)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setShowPreviewModal(true) }}
                      >
                        {filePreview.type === 'image' && (
                          <div className="aspect-video bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                            <img
                              src={filePreview.url}
                              alt="Preview"
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        )}
                        {filePreview.type === 'pdf' && (
                          <div className="aspect-video bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                            <div className="text-center">
                              <FileText className="h-12 w-12 mx-auto mb-2 text-red-600" />
                              <p className="text-sm text-gray-600 dark:text-gray-400">Documento PDF</p>
                              <p className="text-xs text-gray-500">Click para ver completo</p>
                            </div>
                          </div>
                        )}
                        {filePreview.type === 'video' && (
                          <div className="aspect-video bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                            <div className="text-center">
                              <Video className="h-12 w-12 mx-auto mb-2 text-blue-600" />
                              <p className="text-sm text-gray-600 dark:text-gray-400">Video</p>
                              <p className="text-xs text-gray-500">Click para reproducir</p>
                            </div>
                          </div>
                        )}
                        {filePreview.type === 'audio' && (
                          <div className="aspect-video bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                            <div className="text-center">
                              <Headphones className="h-12 w-12 mx-auto mb-2 text-green-600" />
                              <p className="text-sm text-gray-600 dark:text-gray-400">Audio</p>
                              <p className="text-xs text-gray-500">Click para reproducir</p>
                            </div>
                          </div>
                        )}

                        {/* Preview overlay */}
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300 flex items-center justify-center">
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="bg-white dark:bg-gray-800 rounded-full p-3 shadow-lg">
                              <Eye className="h-6 w-6 text-gray-700 dark:text-gray-300" />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Preview close button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setFilePreview(null)
                        }}
                        className="absolute top-2 right-2 bg-gray-900 bg-opacity-50 hover:bg-opacity-70 text-white rounded-full p-1 transition-all duration-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </motion.div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4 }}
                >
                  <motion.div
                    className="flex items-center justify-center mb-2"
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                  >
                    <motion.div
                      initial={{ rotate: -180, scale: 0 }}
                      animate={{ rotate: 0, scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                    >
                      <selectedTool.icon className="h-6 w-6 mr-2" style={{ color: 'var(--text-tertiary)' }} />
                    </motion.div>
                    <motion.p
                      className="mb-2"
                      style={{ color: 'var(--text-secondary)' }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.4 }}
                    >
                      {selectedTool.name}
                    </motion.p>
                  </motion.div>
                  <motion.p
                    className="mb-2"
                    style={{ color: 'var(--text-secondary)' }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                  >
                    {selectedTool.isMultiFile
                      ? `Arrastra múltiples archivos ${selectedTool.inputFormat.toUpperCase()} aquí o haz click para seleccionar`
                      : `Arrastra un archivo ${selectedTool.inputFormat.toUpperCase()} aquí o haz click para seleccionar`
                    }
                  </motion.p>
                  <motion.p
                    className="text-sm"
                    style={{ color: 'var(--text-tertiary)' }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                  >
                    Solo archivos {Object.values(selectedTool.acceptTypes).flat().join(', ')} • Máximo {getFileSizeLimit(selectedTool)}MB
                  </motion.p>
                </motion.div>
              )}
            </div>

            {/* Optimization Controls */}
            {selectedTool.isOptimization && selectedTool.optimizationSettings && (
              <div className="mt-6 p-6 rounded-xl border" style={{ backgroundColor: 'var(--bg-tertiary)', borderColor: 'var(--border-secondary)' }}>
                <h3 className="text-lg font-semibold mb-4 flex items-center" style={{ color: 'var(--text-primary)' }}>
                  <Settings className="h-5 w-5 mr-2" />
                  Configuración de Optimización
                </h3>

                {/* Quality Control */}
                <div className="mb-6">
                  <label className="block text-sm font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
                    {selectedTool.optimizationSettings.type === 'pdf' ? 'Nivel de Compresión' :
                     selectedTool.optimizationSettings.type === 'image' ? 'Calidad de Imagen' :
                     'Resolución de Video'}
                  </label>

                  {/* Quality Levels Buttons */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                    {selectedTool.optimizationSettings.qualityLevels?.map((level) => (
                      <button
                        key={level.value}
                        onClick={() => setOptimizationQuality(level.value)}
                        className={`p-3 rounded-lg border-2 transition-all duration-200 text-left ${
                          optimizationQuality === level.value
                            ? 'border-orange-500 shadow-md'
                            : 'border-transparent hover:border-gray-300'
                        }`}
                        style={{
                          backgroundColor: optimizationQuality === level.value
                            ? (isDarkMode ? '#ea580c20' : '#fed7aa')
                            : 'var(--bg-secondary)',
                          borderColor: optimizationQuality === level.value ? '#ea580c' : 'var(--border-secondary)'
                        }}
                      >
                        <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{level.label}</div>
                        <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>{level.description}</div>
                      </button>
                    ))}
                  </div>

                  {/* Custom Quality Slider */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Personalizado:</span>
                      <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>
                        {selectedTool.optimizationSettings.type === 'video' ? `${optimizationQuality}p` : `${optimizationQuality}%`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={selectedTool.optimizationSettings.type === 'video' ? 480 : 30}
                      max={selectedTool.optimizationSettings.type === 'video' ? 1080 : 100}
                      value={optimizationQuality}
                      onChange={(e) => setOptimizationQuality(Number(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                      style={{
                        background: `linear-gradient(to right, #ea580c 0%, #ea580c ${((optimizationQuality - (selectedTool.optimizationSettings.type === 'video' ? 480 : 30)) / ((selectedTool.optimizationSettings.type === 'video' ? 1080 : 100) - (selectedTool.optimizationSettings.type === 'video' ? 480 : 30))) * 100}%, #e5e7eb ${((optimizationQuality - (selectedTool.optimizationSettings.type === 'video' ? 480 : 30)) / ((selectedTool.optimizationSettings.type === 'video' ? 1080 : 100) - (selectedTool.optimizationSettings.type === 'video' ? 480 : 30))) * 100}%, #e5e7eb 100%)`
                      }}
                    />
                  </div>
                </div>

                {/* Image Resize Option */}
                {selectedTool.optimizationSettings.type === 'image' && selectedTool.optimizationSettings.supportsResize && (
                  <div className="mb-4">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={resizeImage}
                        onChange={(e) => setResizeImage(e.target.checked)}
                        className="mr-3 h-4 w-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500"
                      />
                      <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        Redimensionar automáticamente (máximo {selectedTool.optimizationSettings.maxWidth}px de ancho)
                      </span>
                    </label>
                  </div>
                )}

                {/* Info Box */}
                <div className="p-3 rounded-lg" style={{ backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc', borderLeft: '4px solid #ea580c' }}>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    <strong>💡 Consejo:</strong> {
                      selectedTool.optimizationSettings.type === 'pdf'
                        ? 'La compresión media ofrece el mejor balance entre calidad y tamaño.'
                        : selectedTool.optimizationSettings.type === 'image'
                        ? 'Para web usa 70%, para impresión usa 85%.'
                        : 'Para web usa 720p, para almacenamiento local usa 1080p.'
                    }
                  </p>
                </div>
              </div>
            )}

            {/* Image Conversion Controls */}
            {selectedTool.isImageConverter && selectedTool.imageConversionSettings && (
              <div className="mt-6 p-6 rounded-xl border" style={{ backgroundColor: 'var(--bg-tertiary)', borderColor: 'var(--border-secondary)' }}>
                <h3 className="text-lg font-semibold mb-4 flex items-center" style={{ color: 'var(--text-primary)' }}>
                  <Image className="h-5 w-5 mr-2" />
                  Configuración de Conversión de Imágenes
                </h3>

                {/* Format Selection */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  {/* Input Format */}
                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                      Formato de Entrada
                    </label>
                    <select
                      value={selectedInputFormat}
                      onChange={(e) => setSelectedInputFormat(e.target.value)}
                      className="w-full p-3 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-secondary)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      {selectedTool.imageConversionSettings.supportedInputFormats.map(format => (
                        <option key={format} value={format}>
                          {format.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Output Format */}
                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                      Formato de Salida
                    </label>
                    <select
                      value={selectedOutputFormat}
                      onChange={(e) => setSelectedOutputFormat(e.target.value)}
                      className="w-full p-3 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-secondary)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      {selectedTool.imageConversionSettings.supportedOutputFormats.map(format => (
                        <option key={format} value={format}>
                          {format.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Quality Control */}
                {selectedTool.imageConversionSettings.supportsQuality && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
                      Calidad de Imagen
                    </label>
                    <div className="mb-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Calidad:</span>
                        <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>{imageQuality}%</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="100"
                        value={imageQuality}
                        onChange={(e) => setImageQuality(Number(e.target.value))}
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        style={{
                          background: `linear-gradient(to right, #7c3aed 0%, #7c3aed ${(imageQuality - 50) / 50 * 100}%, #e5e7eb ${(imageQuality - 50) / 50 * 100}%, #e5e7eb 100%)`
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Background Color for PNG with transparency */}
                {selectedTool.imageConversionSettings.supportsBackground && selectedOutputFormat === 'jpg' && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
                      Color de Fondo (para transparencias)
                    </label>
                    <div className="flex gap-3">
                      {['white', 'black', 'transparent'].map(color => (
                        <button
                          key={color}
                          onClick={() => setBackgroundColor(color)}
                          className={`px-4 py-2 rounded-lg border-2 transition-all duration-200 ${
                            backgroundColor === color ? 'border-purple-500' : 'border-transparent hover:border-gray-300'
                          }`}
                          style={{
                            backgroundColor: backgroundColor === color
                              ? (isDarkMode ? '#7c3aed20' : '#e9d5ff')
                              : 'var(--bg-secondary)',
                            color: 'var(--text-primary)'
                          }}
                        >
                          {color === 'white' ? 'Blanco' : color === 'black' ? 'Negro' : 'Transparente'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Resize Options */}
                {selectedTool.imageConversionSettings.supportsResize && (
                  <div className="mb-6">
                    <label className="flex items-center cursor-pointer mb-3">
                      <input
                        type="checkbox"
                        checked={enableResize}
                        onChange={(e) => setEnableResize(e.target.checked)}
                        className="mr-3 h-4 w-4 text-purple-600 rounded border-gray-300 focus:ring-purple-500"
                      />
                      <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        Redimensionar imagen
                      </span>
                    </label>

                    {enableResize && (
                      <div className="ml-7">
                        <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                          Ancho máximo (px)
                        </label>
                        <input
                          type="number"
                          value={imageWidth}
                          onChange={(e) => setImageWidth(Number(e.target.value))}
                          min="100"
                          max="4000"
                          className="w-32 p-2 rounded-lg border"
                          style={{
                            backgroundColor: 'var(--bg-secondary)',
                            borderColor: 'var(--border-secondary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Info Box */}
                <div className="p-3 rounded-lg" style={{ backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc', borderLeft: '4px solid #7c3aed' }}>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    <strong>💡 Consejo:</strong> {
                      selectedOutputFormat === 'jpg'
                        ? 'JPG es ideal para fotos sin transparencia. Menor tamaño de archivo.'
                        : selectedOutputFormat === 'png'
                        ? 'PNG preserva transparencias y es ideal para gráficos con bordes definidos.'
                        : 'WEBP ofrece la mejor compresión manteniendo alta calidad.'
                    }
                  </p>
                </div>
              </div>
            )}

            {/* Split PDF Configuration */}
            {selectedTool.isSplitTool && selectedFile && (
              <div className="mt-6 p-6 rounded-xl border" style={{ backgroundColor: 'var(--bg-tertiary)', borderColor: 'var(--border-secondary)' }}>
                <h3 className="text-lg font-semibold mb-4 flex items-center" style={{ color: 'var(--text-primary)' }}>
                  <SplitSquareHorizontal className="h-5 w-5 mr-2" />
                  Configuración de División
                </h3>

                {/* Split Mode Selection */}
                <div className="mb-6">
                  <label className="block text-sm font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
                    Método de división
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      onClick={() => setSplitMode('pages')}
                      className={`p-3 rounded-lg border-2 transition-all duration-200 text-left ${
                        splitMode === 'pages'
                          ? 'border-green-500 shadow-md'
                          : 'border-transparent hover:border-gray-300'
                      }`}
                      style={{
                        backgroundColor: splitMode === 'pages'
                          ? (isDarkMode ? '#05966920' : '#d1fae5')
                          : 'var(--bg-secondary)',
                        borderColor: splitMode === 'pages' ? '#059669' : 'var(--border-secondary)'
                      }}
                    >
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>Por páginas</div>
                      <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Dividir cada N páginas</div>
                    </button>
                    <button
                      onClick={() => setSplitMode('range')}
                      className={`p-3 rounded-lg border-2 transition-all duration-200 text-left ${
                        splitMode === 'range'
                          ? 'border-green-500 shadow-md'
                          : 'border-transparent hover:border-gray-300'
                      }`}
                      style={{
                        backgroundColor: splitMode === 'range'
                          ? (isDarkMode ? '#05966920' : '#d1fae5')
                          : 'var(--bg-secondary)',
                        borderColor: splitMode === 'range' ? '#059669' : 'var(--border-secondary)'
                      }}
                    >
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>Por rango</div>
                      <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Especificar páginas exactas</div>
                    </button>
                  </div>
                </div>

                {/* Split Configuration Input */}
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                    {splitMode === 'pages' ? 'Páginas por archivo' : 'Rango de páginas (ej: 1-5,8-12)'}
                  </label>
                  <input
                    type={splitMode === 'pages' ? 'number' : 'text'}
                    value={splitPages}
                    onChange={(e) => setSplitPages(e.target.value)}
                    min={splitMode === 'pages' ? '1' : undefined}
                    placeholder={splitMode === 'pages' ? '5' : '1-10,15-20'}
                    className="w-full p-3 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-secondary)',
                      color: 'var(--text-primary)'
                    }}
                  />
                </div>

                {/* Info Box */}
                <div className="p-3 rounded-lg" style={{ backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc', borderLeft: '4px solid #059669' }}>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    <strong>💡 Consejo:</strong> {
                      splitMode === 'pages'
                        ? 'Cada archivo tendrá el número de páginas especificado (excepto el último que puede tener menos).'
                        : 'Usa formato "inicio-fin" separado por comas. Ej: "1-3,7-10" creará 2 archivos.'
                    }
                  </p>
                </div>
              </div>
            )}

            {/* Convert Button */}
            {((selectedFile && !selectedTool.isMultiFile) || (multipleFiles.length > 0 && selectedTool.isMultiFile)) && conversionState.status === 'idle' && (
              <div className="flex justify-center mt-6 sm:mt-8 space-x-3 sm:space-x-4">
                <button
                  type="button"
                  onClick={convertFile}
                  className="btn-primary w-full sm:w-auto sm:min-w-[260px] !py-4 text-base"
                >
                  <selectedTool.icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  <span>
                    {selectedTool.isMultiFile && selectedTool.id === 'jpg-to-pdf' ? 'Crear PDF con Imágenes' :
                     selectedTool.isMultiFile ? 'Combinar PDFs' :
                     selectedTool.isSplitTool ? 'Dividir PDF' :
                     `Convertir a ${selectedTool.outputFormat.toUpperCase()}`}
                  </span>
                </button>

                {/* Batch Conversion Button */}
                {batchConversion.files.length > 0 && (
                  <button
                    onClick={processBatchConversion}
                    disabled={batchConversion.status === 'processing'}
                    className="bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700 disabled:from-gray-400 disabled:to-gray-500 text-white font-semibold py-4 px-8 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 flex items-center space-x-3"
                  >
                    {batchConversion.status === 'processing' ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <FolderOpen className="h-5 w-5" />
                    )}
                    <span>
                      {batchConversion.status === 'processing'
                        ? `Procesando ${batchConversion.files.length} archivos...`
                        : `Convertir Lote (${batchConversion.files.length})`
                      }
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Progress */}
            {conversionState.status !== 'idle' && conversionState.status !== 'completed' && conversionState.status !== 'error' && (
              <ProgresoConversion
                estado={conversionState.status}
                progreso={conversionState.progress}
                mensaje={conversionState.message}
                local={sePuedeLocal(selectedTool.id, selectedTool.isMultiFile ? multipleFiles : selectedFile ? [selectedFile] : [])}
              />
            )}

            {/* Success */}
            {conversionState.status === 'completed' && (
              <ExitoConversion
                formato={formatoDescargado || (selectedTool.isImageConverter ? selectedOutputFormat : selectedTool.outputFormat)}
                cantidad={archivosDescargados}
                onOtro={resetConverter}
              />
            )}

            {/* Error */}
            {conversionState.status === 'error' && (
              <div className="mt-8 rounded-2xl border p-6 text-center" role="alert"
                style={{ backgroundColor: 'color-mix(in srgb, #ef4444 8%, var(--bg-secondary))', borderColor: 'color-mix(in srgb, #ef4444 35%, transparent)' }}>
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-500/15">
                  <AlertCircle className="h-6 w-6 text-red-500" />
                </div>
                <h3 className="mt-4 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>{conversionState.message || 'No se pudo convertir'}</h3>
                <p className="mx-auto mt-1 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>{conversionState.error || 'Por favor, intenta de nuevo'}</p>
                <button type="button" onClick={resetConverter} className="btn-ghost mt-5">
                  Intentar de nuevo
                </button>
              </div>
            )}

            {/* Batch Conversion Panel */}
            {batchConversion.files.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 p-6 rounded-xl border"
                style={{
                  backgroundColor: isDarkMode ? '#1f2937' : '#ffffff',
                  borderColor: isDarkMode ? '#374151' : '#e5e7eb'
                }}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold" style={{ color: isDarkMode ? '#e5e7eb' : '#1f2937' }}>
                    Conversión por Lotes ({batchConversion.files.length} archivos)
                  </h3>
                  <button
                    onClick={() => setBatchConversion({ files: [], overallProgress: 0, completed: 0, failed: 0, status: 'idle' })}
                    className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Overall Progress */}
                {batchConversion.status === 'processing' && (
                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-2" style={{ color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                      <span>Progreso general</span>
                      <span>{Math.round(batchConversion.overallProgress)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
                      <div
                        className="bg-green-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${batchConversion.overallProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* File List */}
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {batchConversion.files.map((fileItem) => (
                    <div
                      key={fileItem.id}
                      className="flex items-center justify-between p-4 rounded-lg border"
                      style={{
                        backgroundColor: isDarkMode ? '#374151' : '#f8fafc',
                        borderColor: isDarkMode ? '#4b5563' : '#e2e8f0'
                      }}
                    >
                      <div className="flex items-center space-x-3 flex-1">
                        <div className="relative">
                          {fileItem.status === 'completed' && (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          )}
                          {fileItem.status === 'processing' && (
                            <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                          )}
                          {fileItem.status === 'error' && (
                            <AlertCircle className="h-5 w-5 text-red-500" />
                          )}
                          {fileItem.status === 'pending' && (
                            <div className="h-5 w-5 rounded-full border-2 border-gray-300" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate" style={{ color: isDarkMode ? '#e5e7eb' : '#1f2937' }}>
                            {fileItem.file.name}
                          </p>
                          <p className="text-sm" style={{ color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                            {(fileItem.file.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                          {fileItem.error && (
                            <p className="text-sm text-red-500 mt-1">{fileItem.error}</p>
                          )}
                        </div>

                        {/* Progress bar for individual file */}
                        {fileItem.status === 'processing' && (
                          <div className="w-24">
                            <div className="w-full bg-gray-200 rounded-full h-1 dark:bg-gray-700">
                              <div
                                className="bg-blue-600 h-1 rounded-full transition-all duration-300"
                                style={{ width: `${fileItem.progress}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 ml-4">
                        {fileItem.downloadUrl && fileItem.status === 'completed' && (
                          <button
                            onClick={() => {
                              // Simulate download
                              const a = document.createElement('a')
                              a.href = fileItem.downloadUrl || '#'
                              a.download = fileItem.file.name.replace(/\.[^/.]+$/, `.${selectedTool.outputFormat}`)
                              a.click()
                            }}
                            className="p-2 text-green-500 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900 rounded-lg transition-colors"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        )}

                        <button
                          onClick={() => removeFileFromBatch(fileItem.id)}
                          className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900 rounded-lg transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Batch Summary */}
                {batchConversion.status === 'completed' && (
                  <div className="mt-4 pt-4 border-t" style={{ borderColor: isDarkMode ? '#4b5563' : '#e5e7eb' }}>
                    <div className="flex justify-between items-center">
                      <div className="text-sm" style={{ color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                        <span className="text-green-600 font-medium">{batchConversion.completed} completados</span>
                        {batchConversion.failed > 0 && (
                          <span className="text-red-600 font-medium ml-4">{batchConversion.failed} fallidos</span>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          // Download all completed files
                          batchConversion.files
                            .filter(f => f.status === 'completed' && f.downloadUrl)
                            .forEach(f => {
                              if (f.downloadUrl) {
                                const a = document.createElement('a')
                                a.href = f.downloadUrl
                                a.download = f.file.name.replace(/\.[^/.]+$/, `.${selectedTool.outputFormat}`)
                                a.click()
                              }
                            })
                        }}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center space-x-2"
                      >
                        <Download className="h-4 w-4" />
                        <span>Descargar Todos</span>
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-20 pt-16 pb-8 border-t" style={{ borderColor: 'var(--border-primary)' }}>
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            {/* Brand */}
            <div className="md:col-span-1">
              <div className="mb-4 flex items-center gap-2.5">
                <img src="/favicon.svg" alt="" className="h-8 w-8" />
                <span className="text-lg font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>ConvertPro</span>
              </div>
              <p className="mb-4 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Convierte más de 60 formatos gratis, sin instalar nada.
              </p>
              <p className="flex items-start gap-2 rounded-xl border p-3 text-xs leading-relaxed" style={{ borderColor: 'var(--border-primary)', color: 'var(--text-tertiary)' }}>
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>
                  <strong style={{ color: 'var(--text-secondary)' }}>Tu privacidad:</strong> las herramientas marcadas «En tu navegador» nunca suben tu archivo.
                  Las demás lo envían cifrado a CloudConvert, que lo borra en menos de 24 h. No guardamos tus archivos.
                </span>
              </p>
            </div>

            {/* Popular Tools */}
            <div>
              <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
                Herramientas Populares
              </h3>
              <ul className="space-y-2 text-sm">
                {['PDF a Word', 'Video a MP3', 'HEIC a JPG', 'Comprimir PDF', 'Merge PDFs', 'Split PDFs'].map(tool => (
                  <li key={tool}>
                    <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                      {tool}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Formatos */}
            <div>
              <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
                Formatos Soportados
              </h3>
              <ul className="space-y-2 text-sm">
                {['Documentos (PDF, Word, Excel)', 'Imágenes (JPG, PNG, HEIC)', 'Audio (MP3, WAV, FLAC)', 'Video (MP4, AVI, MOV)', 'eBooks (EPUB, MOBI)', 'Archivos (ZIP, RAR, 7Z)'].map(format => (
                  <li key={format}>
                    <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      {format}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Legal & Info */}
            <div>
              <h3 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
                Información
              </h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                    Política de Privacidad
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                    Términos de Servicio
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                    FAQ
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                    Contacto
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                    API Documentation
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-blue-600 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                    Blog
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom section */}
          <div className="pt-8 border-t flex flex-col md:flex-row justify-between items-center" style={{ borderColor: 'var(--border-secondary)' }}>
            <div className="flex items-center space-x-6 text-sm mb-4 md:mb-0">
              <p style={{ color: 'var(--text-tertiary)' }}>
                &copy; {new Date().getFullYear()} ConvertPro. Todos los derechos reservados.
              </p>
            </div>

            <div className="flex items-center space-x-4 text-xs">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span style={{ color: 'var(--text-tertiary)' }}>Servicio en línea</span>
              </div>
              <div className="flex items-center space-x-1">
                <Lock className="h-3 w-3 text-green-600" />
                <span style={{ color: 'var(--text-tertiary)' }}>Conexión segura</span>
              </div>
            </div>
          </div>
        </footer>

        {/* Modals */}
        <RewardedVideoModal
          isOpen={showRewardedVideoModal}
          onClose={() => setShowRewardedVideoModal(false)}
          onVideoWatched={() => {
            MonetizationService.rewardAdWatch(user?.uid)
            setShowRewardedVideoModal(false)
            // Reintentar conversión después de ver el anuncio
            convertFile()
          }}
          remainingAdWatches={MonetizationService.getMonetizationState(isRegistered, user?.uid).remainingAdWatches}
        />

        <LoginModal
          isOpen={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          onSuccess={() => {
            setShowLoginModal(false)
          }}
          trigger="conversion_limit"
        />

        <AvisoInactividad />

        {showPreviewModal && filePreview && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Vista previa de ${selectedFile?.name ?? 'archivo'}`}
            onClick={() => setShowPreviewModal(false)}
          >
            <button
              type="button"
              className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              onClick={() => setShowPreviewModal(false)}
              aria-label="Cerrar vista previa"
            >
              <X className="h-6 w-6" />
            </button>
            <p className="absolute left-4 top-5 max-w-[70%] truncate text-sm text-white/80">{selectedFile?.name}</p>
            <div className="flex h-full w-full items-center justify-center" onClick={(e) => e.stopPropagation()}>
              {filePreview.type === 'image' && <img src={filePreview.url} alt="" className="max-h-full max-w-full object-contain" />}
              {filePreview.type === 'pdf' && <iframe src={filePreview.url} title="Vista previa del PDF" className="h-full w-full max-w-5xl rounded-lg bg-white" />}
              {filePreview.type === 'video' && <video src={filePreview.url} controls className="max-h-full max-w-full" />}
              {filePreview.type === 'audio' && <audio src={filePreview.url} controls className="w-80" />}
            </div>
          </div>
        )}

        <PremiumModal
          isOpen={showPremiumModal}
          onClose={() => setShowPremiumModal(false)}
          trigger={premiumModalTrigger}
        />
      </main>
    </div>
  )
}

export default App