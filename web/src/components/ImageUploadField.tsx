import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  formatImageSizeLabel,
  isUploadedDataImage,
  processDishImageFile,
  processLogoImageFile
} from '../utils/imageUpload';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  inputId?: string;
  placeholder?: string;
  previewShape?: 'square' | 'circle';
  preserveTransparency?: boolean;
  isLogo?: boolean;
  maxDimension?: number;
  emptyLabel?: string;
  hintText?: string;
  fallbackText?: string;
  uploadLabel?: string;
  hideUrlInput?: boolean;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  inputId = 'dish-image-url',
  placeholder = 'https://... (o sube una imagen desde tu dispositivo)',
  previewShape = 'square',
  preserveTransparency = false,
  isLogo = false,
  maxDimension = 800,
  emptyLabel = 'Sin foto',
  hintText,
  fallbackText,
  uploadLabel,
  hideUrlInput = false
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasUploadedData = isUploadedDataImage(value);
  const hasImage = Boolean(value.trim());
  const sizeLabel = formatImageSizeLabel(value);
  const logoMode = isLogo || previewShape === 'circle';

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      const dataUrl =
        logoMode || preserveTransparency
          ? await processLogoImageFile(file, {
              maxDimension: Math.min(maxDimension, 512)
            })
          : await processDishImageFile(file, maxDimension, 0.82, {
              preserveTransparency
            });
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const defaultUploadText = logoMode
    ? hasImage
      ? 'Cambiar logotipo'
      : 'Subir desde dispositivo'
    : hasImage
    ? 'Cambiar foto'
    : 'Subir desde dispositivo';

  return (
    <div className="field image-upload-field">
      <label htmlFor={inputId}>{label}</label>

      <div
        className={`image-upload-dropzone ${isDragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <div
          className={`image-upload-preview ${
            previewShape === 'circle' ? 'is-circle' : ''
          } ${logoMode && hasImage ? 'is-logo-preview' : ''}`}
        >
          {hasImage ? (
            <img src={value} alt={`Vista previa de ${label}`} />
          ) : fallbackText ? (
            <div className="image-upload-fallback-badge" title="Badge actual de texto">
              <span>{fallbackText}</span>
            </div>
          ) : (
            <div className="image-upload-empty">
              <ImagePlus size={22} />
              <span>{emptyLabel}</span>
            </div>
          )}
        </div>

        <div className="image-upload-controls">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.png,.jpg,.jpeg,.webp,.svg"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />

          <div className="image-upload-actions">
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              {isProcessing ? 'Optimizando...' : uploadLabel || defaultUploadText}
            </button>

            {hasImage && (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => {
                  setError(null);
                  onChange('');
                }}
              >
                <Trash2 size={14} />
                Quitar
              </button>
            )}
          </div>

          <span className="image-upload-hint">
            {hasUploadedData
              ? `Archivo cargado desde tu dispositivo${sizeLabel ? ` (${sizeLabel})` : ''}.`
              : hintText ||
                'Selecciona un archivo PNG, JPG, WebP o SVG desde tu celular o computador, o arrástralo aquí.'}
          </span>

          {hasUploadedData && (
            <span className="image-upload-badge">
              {logoMode ? 'Logotipo optimizado · listo para guardar' : 'Foto lista para guardar'}
            </span>
          )}
        </div>
      </div>

      {error && <span className="image-upload-error">{error}</span>}

      {!hideUrlInput && (
        <input
          id={inputId}
          value={hasUploadedData ? '' : value}
          onChange={(e) => {
            setError(null);
            onChange(e.target.value);
          }}
          placeholder={
            hasUploadedData
              ? 'O pega una URL externa para reemplazar la imagen subida'
              : placeholder
          }
        />
      )}
    </div>
  );
}
