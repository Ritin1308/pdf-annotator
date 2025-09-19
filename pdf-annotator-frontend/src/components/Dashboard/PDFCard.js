import React, { useState } from 'react';
import './PDFCard.css';

const PDFCard = ({ pdf, onOpen, onDelete, formatFileSize, formatDate }) => {
  const [showMenu, setShowMenu] = useState(false);

  const handleMenuClick = (e) => {
    e.stopPropagation();
    setShowMenu(!showMenu);
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    setShowMenu(false);
    onDelete(pdf);
  };

  return (
    <div className="pdf-card" onClick={onOpen}>
      <div className="card-header">
        <div className="pdf-icon">📄</div>
        <div className="card-menu">
          <button onClick={handleMenuClick} className="menu-button">
            ⋮
          </button>
          {showMenu && (
            <div className="menu-dropdown">
              <button onClick={handleDelete} className="menu-item delete">
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
      
      <div className="card-body">
        <h3 className="pdf-title" title={pdf.originalName}>
          {pdf.originalName}
        </h3>
        <div className="pdf-meta">
          <span className="file-size">{formatFileSize(pdf.fileSize)}</span>
          <span className="upload-date">{formatDate(pdf.uploadedAt)}</span>
        </div>
      </div>
    </div>
  );
};

export default PDFCard;
