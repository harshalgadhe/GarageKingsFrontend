import React, { useState, useRef, useEffect } from 'react';
import { useLoading } from '../../providers/LoadingProvider';

export default function ScreenshotUploader({ orderId, onUploadSuccess, endpoint = 'screenshot' }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const { showLoader, hideLoader } = useLoading();

  const API_BASE_URL = '/api/v1';

  const handleFileChange = (e) => {
    setError('');
    const selected = e.target.files[0];
    if (!selected) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024) {
      setError('Choose a JPG, PNG or WebP image up to 5 MB.');
      return;
    }

    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a payment screenshot first.');
      return;
    }

    setUploading(true);
    showLoader('Uploading payment proof...');
    setError('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}/orders/${orderId}/${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      });

      if (!response.ok) {
        let errorMsg = 'Upload failed. Please check your image.';
        try {
          const data = await response.json();
          errorMsg = data.message || errorMsg;
        } catch (e) {
          try {
            const text = await response.text();
            if (text) errorMsg = text;
          } catch (_) {}
        }
        throw new Error(errorMsg);
      }

      const data = await response.json();

      hideLoader();
      if (onUploadSuccess) {
        onUploadSuccess();
      }
    } catch (err) {
      hideLoader();
      setError(err.message || 'Could not upload payment proof.');
    } finally {
      setUploading(false);
    }
  };

  const triggerInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <input type="file" ref={fileInputRef} onChange={handleFileChange}
          accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} />
        {previewUrl && <img src={previewUrl} alt="Selected payment screenshot"
          className="max-h-44 w-full rounded-xl bg-black object-contain p-2" />}
        <button type="button" onClick={triggerInput} disabled={uploading}
          className="shop-field w-full border-dashed px-3 py-2">
          {file ? 'Change screenshot' : 'Choose payment screenshot'}
        </button>
        <p className="break-all text-sm text-[var(--shop-muted)]">{file?.name || 'JPG, PNG or WebP, up to 5 MB.'}</p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-[var(--shop-error,#fca5a5)]">
          {error}
        </div>
      )}

      {file && (
        <button
          type="button" onClick={handleUpload}
          disabled={uploading}
          className="shop-purchase min-h-11 w-full rounded-xl px-4 py-2 text-sm font-semibold"
        >
          {uploading ? 'Uploading screenshot…' : 'Submit payment proof'}
        </button>
      )}
    </div>
  );
}
