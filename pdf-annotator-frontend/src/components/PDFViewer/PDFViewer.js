import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { usePDF } from '../../contexts/PDFContext';
import { useToast } from '../../contexts/ToastContext';
import HighlightLayer from './HighlightLayer';
import ViewerControls from './ViewerControls';
import SidePanel from './SidePanel';
import './PDFViewer.css';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/3.9.179/pdf.worker.min.js`;

const PDFViewer = () => {
  const { uuid } = useParams();
  const navigate = useNavigate();
  
  const [pdfDocument, setPdfDocument] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState(null);
  const [showSidePanel, setShowSidePanel] = useState(true);
  
  const canvasRef = useRef(null);
  const textLayerRef = useRef(null);
  const selectionRef = useRef(null);
  
  const {
    currentPDF,
    highlights,
    loading,
    error,
    getPDF,
    loadHighlights,
    createHighlight,
    deleteHighlight,
    getPDFFileUrl,
    clearError,
  } = usePDF();
  
  const { showSuccess, showError } = useToast();

  // Load PDF and highlights
  useEffect(() => {
    if (uuid) {
      initializePDF();
    }
  }, [uuid]);

  const initializePDF = async () => {
    try {
      // Load PDF metadata
      const pdfResult = await getPDF(uuid);
      if (!pdfResult.success) {
        showError(pdfResult.error);
        navigate('/dashboard');
        return;
      }

      // Load PDF document
      const url = getPDFFileUrl(uuid);
      const loadingTask = pdfjsLib.getDocument(url);
      const pdf = await loadingTask.promise;
      
      setPdfDocument(pdf);
      setTotalPages(pdf.numPages);
      
      // Load highlights
      await loadHighlights(uuid);
    } catch (error) {
      console.error('Error loading PDF:', error);
      showError('Failed to load PDF document');
      navigate('/dashboard');
    }
  };

  // Render current page
  useEffect(() => {
    if (pdfDocument && currentPage) {
      renderPage();
    }
  }, [pdfDocument, currentPage, scale]);

  const renderPage = async () => {
    if (!pdfDocument || !canvasRef.current) return;

    try {
      const page = await pdfDocument.getPage(currentPage);
      const viewport = page.getViewport({ scale });
      
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      
      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };
      
      // Clear previous render
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      // Render PDF page
      await page.render(renderContext).promise;
      
      // Render text layer for selection
      if (textLayerRef.current) {
        const textContent = await page.getTextContent();
        renderTextLayer(textContent, viewport);
      }
    } catch (error) {
      console.error('Error rendering page:', error);
      showError('Error rendering PDF page');
    }
  };

  const renderTextLayer = (textContent, viewport) => {
    const textLayer = textLayerRef.current;
    textLayer.innerHTML = '';
    textLayer.style.height = `${viewport.height}px`;
    textLayer.style.width = `${viewport.width}px`;

    const textLayerFactory = new pdfjsLib.TextLayerBuilder({
      textLayerDiv: textLayer,
      pageIndex: currentPage - 1,
      viewport: viewport,
    });

    textLayerFactory.setTextContent(textContent);
    textLayerFactory.render();
  };

  // Text selection handling
  const handleMouseDown = (e) => {
    if (e.target.closest('.text-layer')) {
      setIsSelecting(true);
    }
  };

  const handleMouseUp = useCallback(() => {
    if (isSelecting) {
      const selection = window.getSelection();
      if (selection.toString().trim()) {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        const canvasRect = canvasRef.current.getBoundingClientRect();
        
        const highlightData = {
          text: selection.toString().trim(),
          pageNumber: currentPage,
          position: {
            x: (rect.left - canvasRect.left) / scale,
            y: (rect.top - canvasRect.top) / scale,
            width: rect.width / scale,
            height: rect.height / scale,
          },
          color: '#FFFF00',
        };

        setSelection(highlightData);
      }
      setIsSelecting(false);
    }
  }, [isSelecting, currentPage, scale]);

  // Create highlight
  const handleCreateHighlight = async (color = '#FFFF00') => {
    if (!selection) return;

    const highlightData = {
      ...selection,
      pdfUuid: uuid,
      color,
    };

    const result = await createHighlight(highlightData);
    if (result.success) {
      showSuccess('Highlight created!');
      setSelection(null);
      window.getSelection().removeAllRanges();
    } else {
      showError(result.error);
    }
  };

  // Delete highlight
  const handleDeleteHighlight = async (highlightId) => {
    const result = await deleteHighlight(highlightId);
    if (result.success) {
      showSuccess('Highlight deleted');
    } else {
      showError(result.error);
    }
  };

  // Navigation functions
  const goToPage = (pageNum) => {
    if (pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum);
    }
  };

  const nextPage = () => goToPage(currentPage + 1);
  const prevPage = () => goToPage(currentPage - 1);

  const zoomIn = () => setScale(prev => Math.min(prev + 0.2, 3));
  const zoomOut = () => setScale(prev => Math.max(prev - 0.2, 0.5));
  const resetZoom = () => setScale(1.2);

  if (loading) {
    return (
      <div className="pdf-viewer-loading">
        <div className="spinner large"></div>
        <p>Loading PDF document...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pdf-viewer-error">
        <div className="error-icon">⚠️</div>
        <h3>Error Loading PDF</h3>
        <p>{error}</p>
        <div className="error-actions">
          <button onClick={() => navigate('/dashboard')} className="button">
            Back to Dashboard
          </button>
          <button onClick={clearError} className="button secondary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pdf-viewer">
      <div className="viewer-header">
        <div className="header-left">
          <button 
            onClick={() => navigate('/dashboard')}
            className="back-button"
          >
            ← Back
          </button>
          <h2>{currentPDF?.originalName}</h2>
        </div>
        <ViewerControls
          currentPage={currentPage}
          totalPages={totalPages}
          scale={scale}
          onPageChange={goToPage}
          onPrevPage={prevPage}
          onNextPage={nextPage}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onResetZoom={resetZoom}
          onToggleSidePanel={() => setShowSidePanel(!showSidePanel)}
          showSidePanel={showSidePanel}
        />
      </div>

      <div className="viewer-content">
        <div className={`pdf-container ${showSidePanel ? 'with-sidebar' : ''}`}>
          <div 
            className="pdf-page-container"
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
          >
            <canvas 
              ref={canvasRef} 
              className="pdf-canvas"
            />
            <div 
              ref={textLayerRef} 
              className="text-layer"
            />
            <HighlightLayer
              highlights={highlights.filter(h => h.pageNumber === currentPage)}
              scale={scale}
              onDeleteHighlight={handleDeleteHighlight}
            />
            {selection && (
              <div className="highlight-popup">
                <div className="popup-content">
                  <p>Create highlight?</p>
                  <div className="color-options">
                    {['#FFFF00', '#00FF00', '#FF6B6B', '#4ECDC4', '#45B7D1'].map(color => (
                      <button
                        key={color}
                        className="color-button"
                        style={{ backgroundColor: color }}
                        onClick={() => handleCreateHighlight(color)}
                      />
                    ))}
                  </div>
                  <button 
                    onClick={() => setSelection(null)}
                    className="cancel-button"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {showSidePanel && (
          <SidePanel
            highlights={highlights}
            currentPage={currentPage}
            totalPages={totalPages}
            onGoToPage={goToPage}
            onDeleteHighlight={handleDeleteHighlight}
          />
        )}
      </div>
    </div>
  );
};

export default PDFViewer;