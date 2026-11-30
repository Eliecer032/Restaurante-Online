import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { isUploadedDataImage, processDishImageFile } from '../utils/imageUpload';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  inputId?: string;
  placeholder?: string;
  previewShape?: 'square' | 'circle';
  preserveTransparency?: boolean;
  maxDimension?: number;
  emptyLabel?: string;
  hintText?: string;
  fallbackText?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  inputId = 'dish-image-url',
  placeholder = 'https://... (o sube una foto arriba)',
  previewShape = 'square',
  preserveTransparency = false,
  maxDimension = 800,
  emptyLabel = 'Sin foto',
  hintText,
  fallbackText
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasUploadedData = isUploadedDataImage(value);
  const hasImage = Boolean(value.trim());

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      const dataUrl = await processDishImageFile(file, maxDimension, 0.82, {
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
          className={`image-upload-preview ${previewShape === 'circle' ? 'is-circle' : ''}`}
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
            accept="image/*"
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
              {isProcessing
                ? 'Procesando...'
                : hasImage
                ? 'Cambiar foto'
                : 'Subir de galería'}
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
              ? 'Imagen cargada desde tu dispositivo (lista para sincronizar)'
              : hintText ||
                'Sube una imagen JPG, PNG o WebP desde tu dispositivo o arrástrala aquí.'}
          </span>

          {hasUploadedData && (
            <span className="image-upload-badge">Foto lista para guardar</span>
          )}
        </div>
      </div>

      {error && <span className="image-upload-error">{error}</span>}

      <input
        id={inputId}
        value={hasUploadedData ? '' : value}
        onChange={(e) => {
          setError(null);
          onChange(e.target.value);
        }}
        placeholder={
          hasUploadedData
            ? 'O pega una URL externa para reemplazar la foto subida'
            : placeholder
        }
      />
    </div>
  );
}
