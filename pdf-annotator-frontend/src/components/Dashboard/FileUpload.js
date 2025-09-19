import React, { useState, useRef } from 'react';
import { usePDF } from '../../contexts/PDFContext';
import './FileUpload.css';

const FileUpload = ({ onSuccess, onError, onCancel }) => {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const inputRef = useRef(null);
  const { uploadPDF } = usePDF();

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleChange = (e) => {
    e.preventDefault();
    const files = Array.from(e.target.files);
    handleFiles(files);
  };

  const handleFiles = (files) => {
    if (files.length === 0) return;
    
    const file = files[0];
    if (file.type !== 'application/pdf') {
      onError('Please select a PDF file');
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      onError('File size must be less than 10MB');
      return;
    }
    
    uploadFile(file);
  };

  const uploadFile = async (file) => {
    setUploading(true);
    setUploadProgress(0);
    
    const result = await uploadPDF(file, (progress) => {
      setUploadProgress(progress);
    });
    
    setUploading(false);
    setUploadProgress(0);
    
    if (result.success) {
      onSuccess(result.pdf);
    } else {
      onError(result.error);
    }
  };

  const openFileDialog = () => {
    inputRef.current.click();
  };

  return (
    <div className="file-upload">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf"
        onChange={handleChange}
        style={{ display: 'none' }}
      />
      
      <div
        className={`upload-area ${dragActive ? 'drag-active' : ''} ${uploading ? 'uploading' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={!uploading ? openFileDialog : undefined}
      >
        {uploading ? (
          <div className="upload-progress">
            <div className="progress-circle">
              <div className="spinner"></div>
              <span className="progress-text">{uploadProgress}%</span>
            </div>
            <p>Uploading PDF...</p>
          </div>
        ) : (
          <>
            <div className="upload-icon">📁</div>
            <h3>Drop your PDF here</h3>
            <p>or click to browse files</p>
            <div className="upload-info">
              <small>Maximum file size: 10MB</small>
            </div>
          </>
        )}
      </div>
      
      {!uploading && (
        <div className="upload-actions">
          <button onClick={onCancel} className="button secondary">
            Cancel
          </button>
          <button onClick={openFileDialog} className="button primary">
            Choose File
          </button>
        </div>
      )}
    </div>
  );
};

export default FileUpload;