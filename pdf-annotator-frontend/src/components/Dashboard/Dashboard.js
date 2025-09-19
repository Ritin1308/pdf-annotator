import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePDF } from '../../contexts/PDFContext';
import { useToast } from '../../contexts/ToastContext';
import FileUpload from './FileUpload';
import PDFCard from './PDFCard';
import SearchBar from '../UI/SearchBar';
import Modal from '../UI/Modal';
import './Dashboard.css';

const Dashboard = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [selectedPDF, setSelectedPDF] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  
  const { 
    pdfs, 
    loading, 
    error, 
    loadPDFs, 
    deletePDF, 
    searchPDFs,
    clearError 
  } = usePDF();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const searchTimeoutRef = useRef(null);

  useEffect(() => {
    loadPDFs();
  }, []);

  // Clear errors when component unmounts
  useEffect(() => {
    return () => clearError();
  }, [clearError]);

  // Handle search with debouncing
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      if (searchQuery.trim()) {
        handleSearch(searchQuery.trim());
      } else {
        loadPDFs(); // Load all PDFs when search is cleared
      }
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const handleSearch = async (query) => {
    const result = await searchPDFs(query);
    if (!result.success) {
      showError(result.error);
    }
  };

  const handleUploadSuccess = (pdf) => {
    showSuccess('PDF uploaded successfully!');
    setShowUpload(false);
  };

  const handleUploadError = (error) => {
    showError(error);
  };

  const handleOpenPDF = (uuid) => {
    navigate(`/pdf/${uuid}`);
  };

  const handleDeleteClick = (pdf) => {
    setSelectedPDF(pdf);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (selectedPDF) {
      const result = await deletePDF(selectedPDF.uuid);
      if (result.success) {
        showSuccess('PDF deleted successfully');
      } else {
        showError(result.error);
      }
    }
    setShowDeleteModal(false);
    setSelectedPDF(null);
  };

  const handleDeleteCancel = () => {
    setShowDeleteModal(false);
    setSelectedPDF(null);
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (error) {
    return (
      <div className="dashboard-container">
        <div className="error-state">
          <div className="error-icon">⚠️</div>
          <h3>Something went wrong</h3>
          <p>{error}</p>
          <button 
            onClick={() => {
              clearError();
              loadPDFs();
            }}
            className="retry-button"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div className="header-content">
          <h1>My PDF Library</h1>
          <p>Manage and annotate your PDF documents</p>
        </div>
        <button 
          onClick={() => setShowUpload(true)}
          className="upload-button"
        >
          <span className="button-icon">📁</span>
          Upload PDF
        </button>
      </div>

      <div className="dashboard-controls">
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search PDFs by name..."
        />
        <div className="stats">
          {pdfs.length} {pdfs.length === 1 ? 'document' : 'documents'}
        </div>
      </div>

      <div className="dashboard-content">
        {loading ? (
          <div className="loading-state">
            <div className="spinner large"></div>
            <p>Loading your PDFs...</p>
          </div>
        ) : pdfs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📄</div>
            <h3>No PDFs found</h3>
            <p>
              {searchQuery 
                ? `No documents match "${searchQuery}"`
                : 'Upload your first PDF to get started'
              }
            </p>
            {!searchQuery && (
              <button 
                onClick={() => setShowUpload(true)}
                className="upload-button"
              >
                Upload PDF
              </button>
            )}
          </div>
        ) : (
          <div className="pdf-grid">
            {pdfs.map((pdf) => (
              <PDFCard
                key={pdf.uuid}
                pdf={pdf}
                onOpen={() => handleOpenPDF(pdf.uuid)}
                onDelete={() => handleDeleteClick(pdf)}
                formatFileSize={formatFileSize}
                formatDate={formatDate}
              />
            ))}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      <Modal
        isOpen={showUpload}
        onClose={() => setShowUpload(false)}
        title="Upload PDF Document"
        size="medium"
      >
        <FileUpload
          onSuccess={handleUploadSuccess}
          onError={handleUploadError}
          onCancel={() => setShowUpload(false)}
        />
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={handleDeleteCancel}
        title="Delete PDF"
        size="small"
      >
        <div className="delete-confirmation">
          <div className="warning-icon">⚠️</div>
          <p>
            Are you sure you want to delete <strong>{selectedPDF?.originalName}</strong>?
          </p>
          <p className="warning-text">
            This action cannot be undone. All annotations will also be deleted.
          </p>
          <div className="modal-actions">
            <button 
              onClick={handleDeleteCancel}
              className="button secondary"
            >
              Cancel
            </button>
            <button 
              onClick={handleDeleteConfirm}
              className="button danger"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Dashboard;