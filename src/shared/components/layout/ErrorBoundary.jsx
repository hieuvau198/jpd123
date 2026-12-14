import React from 'react';
import {
  forceHardReload,
  isChunkLoadError,
  triggerSafeChunkReload,
} from '@/shared/utils/lazyWithRetry';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Unhandled UI error caught by ErrorBoundary:', error, errorInfo);
    if (isChunkLoadError(error)) {
      triggerSafeChunkReload();
    }
  }

  handleReload = () => {
    forceHardReload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    forceHardReload({ targetPath: '/' });
  };

  render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message
        ? String(this.state.error.message).slice(0, 180)
        : '';

      return (
        <div
          style={{
            minHeight: '70vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px 16px',
            position: 'relative',
            zIndex: 20,
          }}
        >
          <div
            style={{
              maxWidth: 460,
              width: '100%',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              borderRadius: 20,
              padding: '28px 24px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.18)',
              textAlign: 'center',
            }}
          >
            <h2 style={{ margin: '0 0 10px 0', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
              Trang gặp sự cố khi hiển thị
            </h2>
            <p style={{ margin: '0 0 20px 0', fontSize: 14, lineHeight: 1.6, color: '#475569' }}>
              Có thể phiên bản web vừa được cập nhật hoặc trình duyệt tạm gián đoạn khi tải trang.
              Vui lòng tải lại để tiếp tục.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  backgroundColor: '#4f46e5',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 12,
                  padding: '10px 20px',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Tải lại trang
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                style={{
                  backgroundColor: '#f1f5f9',
                  color: '#1e293b',
                  border: '1px solid #cbd5e1',
                  borderRadius: 12,
                  padding: '10px 20px',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Về trang chủ
              </button>
            </div>
            {errorMessage ? (
              <p
                style={{
                  margin: '16px 0 0 0',
                  fontSize: 11,
                  lineHeight: 1.4,
                  color: '#94a3b8',
                  wordBreak: 'break-word',
                }}
              >
                {errorMessage}
              </p>
            ) : null}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
