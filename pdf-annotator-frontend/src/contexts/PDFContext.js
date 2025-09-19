import React, { createContext, useContext, useReducer } from 'react';
import { useAuth } from './AuthContext';

const PDFContext = createContext();

const initialState = {
  pdfs: [],
  currentPDF: null,
  highlights: [],
  loading: false,
  error: null,
  uploadProgress: 0,
};

const pdfReducer = (state, action) => {
  switch (action.type) {
    case 'SET_LOADING':
      return {
        ...state,
        loading: action.payload,
      };
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
        loading: false,
      };
    case 'CLEAR_ERROR':
      return {
        ...state,
        error: null,
      };
    case 'SET_PDFS':
      return {
        ...state,
        pdfs: action.payload,
        loading: false,
      };
    case 'ADD_PDF':
      return {
        ...state,
        pdfs: [action.payload, ...state.pdfs],
        loading: false,
      };
    case 'UPDATE_PDF':
      return {
        ...state,
        pdfs: state.pdfs.map(pdf =>
          pdf.uuid === action.payload.uuid ? action.payload : pdf
        ),
        currentPDF: state.currentPDF?.uuid === action.payload.uuid 
          ? action.payload 
          : state.currentPDF,
      };
    case 'DELETE_PDF':
      return {
        ...state,
        pdfs: state.pdfs.filter(pdf => pdf.uuid !== action.payload),
        currentPDF: state.currentPDF?.uuid === action.payload ? null : state.currentPDF,
      };
    case 'SET_CURRENT_PDF':
      return {
        ...state,
        currentPDF: action.payload,
      };
    case 'SET_HIGHLIGHTS':
      return {
        ...state,
        highlights: action.payload,
        loading: false,
      };
    case 'ADD_HIGHLIGHT':
      return {
        ...state,
        highlights: [...state.highlights, action.payload],
      };
    case 'UPDATE_HIGHLIGHT':
      return {
        ...state,
        highlights: state.highlights.map(highlight =>
          highlight.id === action.payload.id ? action.payload : highlight
        ),
      };
    case 'DELETE_HIGHLIGHT':
      return {
        ...state,
        highlights: state.highlights.filter(highlight => highlight.id !== action.payload),
      };
    case 'SET_UPLOAD_PROGRESS':
      return {
        ...state,
        uploadProgress: action.payload,
      };
    default:
      return state;
  }
};

export const PDFProvider = ({ children }) => {
  const [state, dispatch] = useReducer(pdfReducer, initialState);
  const { api } = useAuth();

  // Load user's PDFs
  const loadPDFs = async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await api.get('/pdfs');
      dispatch({ type: 'SET_PDFS', payload: response.data.pdfs });
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load PDFs';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Upload PDF
  const uploadPDF = async (file, onProgress = null) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_UPLOAD_PROGRESS', payload: 0 });

      const formData = new FormData();
      formData.append('pdf', file);

      const response = await api.post('/pdfs/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          dispatch({ type: 'SET_UPLOAD_PROGRESS', payload: progress });
          if (onProgress) onProgress(progress);
        },
      });

      dispatch({ type: 'ADD_PDF', payload: response.data.pdf });
      dispatch({ type: 'SET_UPLOAD_PROGRESS', payload: 0 });
      return { success: true, pdf: response.data.pdf };
    } catch (error) {
      const message = error.response?.data?.message || 'Upload failed';
      dispatch({ type: 'SET_ERROR', payload: message });
      dispatch({ type: 'SET_UPLOAD_PROGRESS', payload: 0 });
      return { success: false, error: message };
    }
  };

  // Get PDF metadata
  const getPDF = async (uuid) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await api.get(`/pdfs/${uuid}`);
      dispatch({ type: 'SET_CURRENT_PDF', payload: response.data.pdf });
      return { success: true, pdf: response.data.pdf };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load PDF';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Update PDF
  const updatePDF = async (uuid, data) => {
    try {
      const response = await api.put(`/pdfs/${uuid}`, data);
      dispatch({ type: 'UPDATE_PDF', payload: response.data.pdf });
      return { success: true, pdf: response.data.pdf };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update PDF';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Delete PDF
  const deletePDF = async (uuid) => {
    try {
      await api.delete(`/pdfs/${uuid}`);
      dispatch({ type: 'DELETE_PDF', payload: uuid });
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to delete PDF';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Load highlights for a PDF
  const loadHighlights = async (pdfUuid) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await api.get(`/highlights/${pdfUuid}`);
      dispatch({ type: 'SET_HIGHLIGHTS', payload: response.data.highlights });
      return { success: true, highlights: response.data.highlights };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to load highlights';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Create highlight
  const createHighlight = async (highlightData) => {
    try {
      const response = await api.post('/highlights', highlightData);
      dispatch({ type: 'ADD_HIGHLIGHT', payload: response.data.highlight });
      return { success: true, highlight: response.data.highlight };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to create highlight';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Update highlight
  const updateHighlight = async (id, data) => {
    try {
      const response = await api.put(`/highlights/${id}`, data);
      dispatch({ type: 'UPDATE_HIGHLIGHT', payload: response.data.highlight });
      return { success: true, highlight: response.data.highlight };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update highlight';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Delete highlight
  const deleteHighlight = async (id) => {
    try {
      await api.delete(`/highlights/${id}`);
      dispatch({ type: 'DELETE_HIGHLIGHT', payload: id });
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to delete highlight';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Search PDFs
  const searchPDFs = async (query) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await api.get(`/pdfs/search/${encodeURIComponent(query)}`);
      dispatch({ type: 'SET_PDFS', payload: response.data.pdfs });
      return { success: true, pdfs: response.data.pdfs };
    } catch (error) {
      const message = error.response?.data?.message || 'Search failed';
      dispatch({ type: 'SET_ERROR', payload: message });
      return { success: false, error: message };
    }
  };

  // Get PDF file URL
  const getPDFFileUrl = (uuid) => {
    const baseURL = process.env.REACT_APP_BASE_URL || '';
    return `${baseURL}/api/pdfs/${uuid}/file`;
  };

  // Clear error
  const clearError = () => {
    dispatch({ type: 'CLEAR_ERROR' });
  };

  const value = {
    ...state,
    loadPDFs,
    uploadPDF,
    getPDF,
    updatePDF,
    deletePDF,
    loadHighlights,
    createHighlight,
    updateHighlight,
    deleteHighlight,
    searchPDFs,
    getPDFFileUrl,
    clearError,
  };

  return <PDFContext.Provider value={value}>{children}</PDFContext.Provider>;
};

export const usePDF = () => {
  const context = useContext(PDFContext);
  if (!context) {
    throw new Error('usePDF must be used within a PDFProvider');
  }
  return context;
};