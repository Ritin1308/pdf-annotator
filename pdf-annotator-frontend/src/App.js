import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { PDFProvider } from './contexts/PDFContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import Dashboard from './components/Dashboard/Dashboard';
import PDFViewer from './components/PDFViewer/PDFViewer';
import { ToastProvider } from './contexts/ToastContext';
import Toast from './components/UI/Toast';
import './App.css';

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PDFProvider>
          <Router>
            <div className="App">
              <Navbar />
              <main className="main-content">
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route 
                    path="/dashboard" 
                    element={
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/pdf/:uuid" 
                    element={
                      <ProtectedRoute>
                        <PDFViewer />
                      </ProtectedRoute>
                    } 
                  />
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </main>
              <Toast />
            </div>
          </Router>
        </PDFProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;