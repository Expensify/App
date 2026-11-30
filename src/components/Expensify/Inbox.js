import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';

const Inbox = ({ reports }) => {
  const [readReports, setReadReports] = useState(new Set());
  const [filteredReports, setFilteredReports] = useState(reports);

  useEffect(() => {
    // Filter out read reports from the main list
    const unreadReports = reports.filter(report => !readReports.has(report.id));
    setFilteredReports(unreadReports);
  }, [reports, readReports]);

  const handleReportClick = (reportId) => {
    // Mark report as read
    setReadReports(prev => new Set(prev).add(reportId));
    
    // Remove report from filtered list immediately
    setFilteredReports(prev => prev.filter(report => report.id !== reportId));
    
    // Here you would typically also call an API to update the backend
    // markReportAsRead(reportId);
  };

  return (
    <div className="inbox-container">
      <h2>Inbox</h2>
      
      {filteredReports.length === 0 ? (
        <div className="empty-inbox">
          <p>No reports in your inbox</p>
        </div>
      ) : (
        <div className="report-list">
          {filteredReports.map(report => (
            <div 
              key={report.id} 
              className="report-item unread" 
              onClick={() => handleReportClick(report.id)}
            >
              <div className="report-title">{report.title}</div>
              <div className="report-date">{new Date(report.createdAt).toLocaleDateString()}</div>
              <div className="report-preview">{report.preview}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

Inbox.propTypes = {
  reports: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      preview: PropTypes.string,
      createdAt: PropTypes.string.isRequired
    })
  ).isRequired
};

export default Inbox;