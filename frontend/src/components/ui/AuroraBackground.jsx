import React from 'react';

const AuroraBackground = ({ children }) => {
    return (
        <div className="aurora-container">
            <div className="aurora-blob blob-1"></div>
            <div className="aurora-blob blob-2"></div>
            <div className="aurora-blob blob-3"></div>
            <div className="content-wrapper">
                {children}
            </div>
        </div>
    );
};

export default AuroraBackground;
