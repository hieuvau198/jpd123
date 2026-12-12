import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useAppVersionCheck } from '@/shared/hooks/useAppVersionCheck';

export default function AppUpdateBanner() {
  const { hasUpdate, applyUpdate, dismissUpdate } = useAppVersionCheck();

  if (!hasUpdate) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        borderRadius: 999,
        background: 'rgba(15, 23, 42, 0.94)',
        color: '#ffffff',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        maxWidth: 'calc(100vw - 24px)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap' }}>
        Đã có phiên bản mới
      </span>

      <button
        type="button"
        onClick={applyUpdate}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 999,
          border: 'none',
          background: '#1b74b8',
          color: '#ffffff',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <RefreshCw size={14} />
        Cập nhật ngay
      </button>

      <button
        type="button"
        onClick={dismissUpdate}
        aria-label="Đóng thông báo cập nhật"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 4,
          borderRadius: '50%',
          border: 'none',
          background: 'transparent',
          color: 'rgba(255, 255, 255, 0.72)',
          cursor: 'pointer',
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
