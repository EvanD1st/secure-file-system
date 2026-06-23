"use client";

import { useState, useRef } from 'react';

export default function Home() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [retrievalKey, setRetrievalKey] = useState('');
  const [uploadError, setUploadError] = useState('');
  
  const [downloadKey, setDownloadKey] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  // UI state
  const [showModal, setShowModal] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setUploadError('');
      setRetrievalKey('');
      setAgreedToTerms(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setUploadError('');
      setRetrievalKey('');
      setAgreedToTerms(false);
    }
  };

  const startUploadProcess = () => {
    if (!file) return;
    setShowModal(true);
  };

  const confirmUpload = async () => {
    if (!file || !agreedToTerms) return;

    setShowModal(false);
    setUploading(true);
    setUploadError('');
    setRetrievalKey('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed');
      }

      setRetrievalKey(data.key);
      setFile(null); // Reset after successful upload
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
      setAgreedToTerms(false);
    }
  };

  const handleDownload = async () => {
    if (!downloadKey) return;

    setDownloading(true);
    setDownloadError('');

    try {
      const response = await fetch(`/api/download/${downloadKey}`);
      
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Download failed or invalid key');
      }

      // Get filename from content-disposition header if available
      const disposition = response.headers.get('Content-Disposition');
      let filename = 'downloaded_file';
      if (disposition && disposition.includes('filename="')) {
        filename = disposition.split('filename="')[1].split('"')[0];
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(retrievalKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="container">
      <h1 className="animate-in">SecureVault</h1>
      <p className="subtitle animate-in delay-1">
        Upload files securely with lightweight encryption. Keep your retrieval key safe to access your files later.
      </p>

      <div className="card-container">
        {/* Upload Card */}
        <div className="glass-card animate-in delay-2">
          <div className="card-title">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            Secure Upload
          </div>

          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            style={{ display: 'none' }} 
          />

          <div 
            className={`upload-zone ${file ? 'active' : ''}`}
            onClick={() => fileInputRef.current.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            {file ? (
              <div className="file-info">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
                <div className="file-name">{file.name}</div>
                <div className="file-size">{formatSize(file.size)}</div>
              </div>
            ) : (
              <>
                <svg className="upload-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                <div>Click to browse or drag & drop</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Any file type supported</div>
              </>
            )}
          </div>

          {uploadError && <div className="alert alert-error">{uploadError}</div>}
          
          {retrievalKey && (
            <div className="alert alert-success">
              File encrypted and stored successfully. Save your key:
              <div className="key-display">
                <span>{retrievalKey}</span>
                <button className="copy-btn" onClick={copyToClipboard}>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          <button 
            className="btn" 
            onClick={startUploadProcess} 
            disabled={!file || uploading}
          >
            {uploading ? 'Encrypting & Uploading...' : 'Upload File'}
          </button>
        </div>

        {/* Retrieve Card */}
        <div className="glass-card animate-in delay-3">
          <div className="card-title">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            Retrieve File
          </div>

          <div className="input-group">
            <label>Retrieval Key</label>
            <input 
              type="text" 
              placeholder="Enter your 16-character key" 
              value={downloadKey}
              onChange={(e) => setDownloadKey(e.target.value)}
            />
          </div>

          {downloadError && <div className="alert alert-error">{downloadError}</div>}

          <button 
            className="btn" 
            onClick={handleDownload}
            disabled={!downloadKey || downloading}
          >
            {downloading ? 'Decrypting & Downloading...' : 'Retrieve File'}
          </button>
        </div>
      </div>

      {/* Warning Modal */}
      {showModal && (
        <div className="modal-overlay animate-in">
          <div className="modal-content">
            <div className="modal-title">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
              Important Security Warning
            </div>
            <div className="modal-body">
              <p>To ensure complete anonymity and security, we <strong>do not allow account creation</strong> and we do not track who uploads what.</p>
              <br/>
              <p>Because of this, <strong>if you lose your retrieval key, your file is permanently lost.</strong> There is no password reset or email recovery. Please keep your key very, very safe.</p>
            </div>
            
            <div className="checkbox-group" onClick={() => setAgreedToTerms(!agreedToTerms)}>
              <input 
                type="checkbox" 
                checked={agreedToTerms}
                onChange={() => {}} // Handled by div click
              />
              <label>I understand that if I lose my key, my file is lost forever.</label>
            </div>

            <div className="modal-actions">
              <button className="btn btn-cancel" onClick={() => setShowModal(false)} style={{ width: 'auto' }}>
                Cancel
              </button>
              <button 
                className="btn" 
                onClick={confirmUpload}
                disabled={!agreedToTerms}
                style={{ width: 'auto' }}
              >
                Confirm & Upload
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
