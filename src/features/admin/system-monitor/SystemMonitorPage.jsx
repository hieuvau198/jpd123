import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Drawer,
  Popconfirm,
  Spin,
  Switch,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Database,
  HardDrive,
  PenLine,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import {
  cleanupOldTelemetryDays,
  fetchSystemMonitorData,
  updateTelemetryConfig,
} from '@/shared/services/systemMonitorService';
import {
  isTelemetryLocallyDisabled,
  setTelemetryLocallyDisabled,
} from '@/shared/services/telemetryTracker';
import {
  aggregateTelemetryPeriod,
  formatCompactNumber,
  formatFullNumber,
} from './monitorUtils';
import MonitorOverviewTab from './MonitorOverviewTab';
import MonitorCollectionsTab from './MonitorCollectionsTab';
import MonitorUsersTab from './MonitorUsersTab';
import MonitorInventoryLiveTab from './MonitorInventoryLiveTab';

const { Title, Text } = Typography;

const DAY_RANGE_OPTIONS = [
  { label: 'Hôm nay', value: 1 },
  { label: '7 ngày', value: 7 },
  { label: '14 ngày', value: 14 },
  { label: '30 ngày', value: 30 },
];

const TAB_ITEMS = [
  { key: 'overview', label: 'Tổng quan', icon: Activity },
  { key: 'collections', label: 'Loại dữ liệu', icon: Database },
  { key: 'users', label: 'Người dùng', icon: Users },
  { key: 'live', label: 'Kho & Trực tiếp', icon: HardDrive },
];

const SystemMonitorPage = () => {
  const navigate = useNavigate();
  const [days, setDays] = useState(7);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [scanningInventory, setScanningInventory] = useState(false);
  const [data, setData] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [cleaningOld, setCleaningOld] = useState(false);
  const [localDisabled, setLocalDisabled] = useState(isTelemetryLocallyDisabled);

  const loadData = useCallback(
    async ({ targetDays = days, forceRefresh = false, refreshInventory = false } = {}) => {
      if (refreshInventory) {
        setScanningInventory(true);
      } else {
        setLoading(true);
      }
      try {
        const res = await fetchSystemMonitorData({
          days: targetDays,
          includeInventory: true,
          refreshInventory,
          forceRefresh,
        });
        setData(res);
      } catch (err) {
        console.error('System monitor load error:', err);
        message.error('Không thể tải dữ liệu giám sát hệ thống');
      } finally {
        setLoading(false);
        setScanningInventory(false);
      }
    },
    [days]
  );

  useEffect(() => {
    loadData({ targetDays: days, forceRefresh: false });
  }, [days, loadData]);

  const stats = useMemo(
    () => aggregateTelemetryPeriod(data?.daily || [], data?.inventory || null),
    [data?.daily, data?.inventory]
  );

  const handleToggleGlobal = async (checked) => {
    setSavingConfig(true);
    try {
      const res = await updateTelemetryConfig(checked);
      setData((prev) => (prev ? { ...prev, config: res.config || { enabled: checked } } : prev));
      message.success(
        checked ? 'Đã bật thu thập lưu lượng toàn hệ thống' : 'Đã tạm dừng thu thập lưu lượng'
      );
    } catch (err) {
      console.error(err);
      message.error('Không thể cập nhật cấu hình');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleLocal = (checked) => {
    const disabled = !checked;
    setTelemetryLocallyDisabled(disabled);
    setLocalDisabled(disabled);
    message.info(
      disabled
        ? 'Đã tắt gửi telemetry riêng trên trình duyệt này'
        : 'Đã bật gửi telemetry trên trình duyệt này'
    );
  };

  const handleCleanupOld = async () => {
    setCleaningOld(true);
    try {
      const res = await cleanupOldTelemetryDays(60);
      message.success(
        res.deleted > 0
          ? `Đã dọn ${res.deleted} bản ghi ngày cũ hơn ${res.cutoffKey}`
          : 'Không có bản ghi nào cũ hơn 60 ngày'
      );
    } catch (err) {
      message.error(err?.message || 'Không thể dọn dẹp dữ liệu cũ');
    } finally {
      setCleaningOld(false);
    }
  };

  const kpiCards = [
    {
      key: 'reads',
      label: 'Lượt Read',
      value: formatCompactNumber(stats.totals.reads),
      fullValue: formatFullNumber(stats.totals.reads),
      sub: `Hôm nay: ${stats.todayQuota.readsPct}% free`,
      icon: BookOpen,
      color: '#2563eb',
      bg: '#eff6ff',
    },
    {
      key: 'writes',
      label: 'Lượt Write',
      value: formatCompactNumber(stats.totals.writes),
      fullValue: formatFullNumber(stats.totals.writes),
      sub: `Hôm nay: ${stats.todayQuota.writesPct}% free`,
      icon: PenLine,
      color: '#d97706',
      bg: '#fffbeb',
    },
    {
      key: 'deletes',
      label: 'Lượt Delete',
      value: formatCompactNumber(stats.totals.deletes),
      fullValue: formatFullNumber(stats.totals.deletes),
      sub: `${formatCompactNumber(stats.totals.calls)} lần gọi`,
      icon: Trash2,
      color: '#e11d48',
      bg: '#fff1f2',
    },
    {
      key: 'cache',
      label: 'Cache tiết kiệm',
      value: `${stats.cacheHitRate}%`,
      fullValue: `${formatFullNumber(stats.totalSavedReads)} reads đã được chặn bởi Cache/CDN`,
      sub: `Cứu ${formatCompactNumber(stats.totalSavedReads)} reads`,
      icon: Zap,
      color: '#059669',
      bg: '#ecfdf5',
    },
  ];

  const isGlobalEnabled = data?.config?.enabled !== false;

  return (
    <div className="max-w-[1160px] mx-auto px-3 sm:px-5 pt-16 pb-8">
      {/* Compact Mobile-First Header */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-sm border border-slate-100 p-3.5 sm:p-4 mb-3.5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              size="small"
              icon={<ArrowLeft size={15} />}
              onClick={() => navigate('/admin')}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Title level={4} style={{ margin: 0, fontSize: 'clamp(16px, 4vw, 20px)' }} className="truncate">
                  Giám sát hệ thống
                </Title>
                {!isGlobalEnabled && (
                  <Tag color="default" style={{ margin: 0, fontSize: 10 }}>
                    Đang tắt
                  </Tag>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Tooltip title="Tải lại dữ liệu">
              <Button
                size="small"
                icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}
                onClick={() => loadData({ targetDays: days, forceRefresh: true })}
                disabled={loading}
              />
            </Tooltip>
            <Tooltip title="Cài đặt & Cơ chế tiết kiệm">
              <Button
                size="small"
                icon={<SlidersHorizontal size={14} />}
                onClick={() => setSettingsOpen(true)}
              >
                <span className="hidden sm:inline">Cài đặt</span>
              </Button>
            </Tooltip>
          </div>
        </div>

        {/* Date Range Chips + Transparent Read Cost Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {DAY_RANGE_OPTIONS.map((opt) => {
              const active = days === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDays(opt.value)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {data?.monitorCost && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full transition cursor-pointer"
            >
              <ShieldCheck size={12} />
              <span>
                Tải trang: <strong>{data.monitorCost.readsUsed} reads</strong>
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Compact 2x2 / 4-col KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-3.5">
        {kpiCards.map((kpi) => {
          const IconComp = kpi.icon;
          return (
            <Tooltip key={kpi.key} title={kpi.fullValue}>
              <div className="bg-white/95 rounded-xl border border-slate-100 shadow-xs px-3 py-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3">
                <div
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: kpi.bg }}
                >
                  <IconComp size={18} color={kpi.color} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 truncate">{kpi.label}</div>
                  <div className="text-lg sm:text-xl font-bold text-slate-900 leading-tight">
                    {kpi.value}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">{kpi.sub}</div>
                </div>
              </div>
            </Tooltip>
          );
        })}
      </div>

      {/* Horizontal Scrollable Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2.5 no-scrollbar">
        {TAB_ITEMS.map((tab) => {
          const IconComp = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white/90 text-slate-600 border-slate-200 hover:bg-white'
              }`}
            >
              <IconComp size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <Spin spinning={loading && !data} tip="Đang tải dữ liệu giám sát...">
        <div className="min-h-[260px]">
          {activeTab === 'overview' && (
            <MonitorOverviewTab stats={stats} onNavigateTab={setActiveTab} />
          )}
          {activeTab === 'collections' && <MonitorCollectionsTab stats={stats} />}
          {activeTab === 'users' && <MonitorUsersTab stats={stats} />}
          {activeTab === 'live' && (
            <MonitorInventoryLiveTab
              inventory={data?.inventory}
              scanningInventory={scanningInventory}
              onRefreshInventory={() =>
                loadData({ targetDays: days, refreshInventory: true })
              }
              onAfterFlush={() =>
                loadData({ targetDays: days, forceRefresh: true })
              }
            />
          )}
        </div>
      </Spin>

      {/* Secondary Controls & Cost-Efficiency Explanation Drawer */}
      <Drawer
        title="Cài đặt & Cơ chế tiết kiệm Read/Write"
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        width={400}
      >
        <div className="flex flex-col gap-5">
          {/* Global & Local Toggles */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  Thu thập lưu lượng toàn hệ thống
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Tắt công tắc này nếu bạn muốn ngừng ghi mọi dữ liệu giám sát (0 write).
                </div>
              </div>
              <Switch
                checked={isGlobalEnabled}
                loading={savingConfig}
                onChange={handleToggleGlobal}
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  Ghi nhận từ trình duyệt này
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Tắt riêng nếu Admin không muốn tính các lượt thao tác thử nghiệm của máy này.
                </div>
              </div>
              <Switch checked={!localDisabled} onChange={handleToggleLocal} />
            </div>
          </div>

          {/* Transparent Architecture Explanation */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-slate-700 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800 text-sm">
              <ShieldCheck size={16} />
              <span>Tại sao trang này gần như KHÔNG tốn Read/Write?</span>
            </div>
            <ul className="list-disc pl-4 space-y-1.5 m-0">
              <li>
                <strong>Gom trong RAM trình duyệt:</strong> Mọi thao tác đọc/ghi của học sinh được cộng dồn trong bộ nhớ tạm (0 request khi đang học).
              </li>
              <li>
                <strong>Đẩy theo lô (Batched Flush):</strong> Chỉ gửi đúng <strong>1 gói nhỏ</strong> sau mỗi 5 phút hoặc khi học sinh đóng tab bằng <code>sendBeacon</code>. Server dùng <code>FieldValue.increment()</code> ghi đè trực tiếp → <strong>chỉ 1 write, 0 read</strong>.
              </li>
              <li>
                <strong>1 Document / Ngày:</strong> Toàn bộ thống kê hệ thống (collection, khung giờ, trang, user) trong 1 ngày nằm gọn trong 1 doc <code>system_telemetry_daily/YYYY-MM-DD</code>. Xem báo cáo 7 ngày chỉ tốn <strong>7 reads</strong>!
              </li>
              <li>
                <strong>Kiểm kê bằng <code>count()</code> + Cache 30 phút:</strong> Đếm số bản ghi toàn DB bằng server aggregation và lưu cache 30 phút nên mở lại chỉ tốn <strong>1 read</strong>.
              </li>
              <li>
                <strong>Tự loại trừ vòng lặp:</strong> Mọi thao tác đọc/ghi vào bảng telemetry đều không tự đếm lại chính nó.
              </li>
            </ul>
          </div>

          {/* Data Retention / Cleanup */}
          <div className="pt-2 border-t border-slate-100">
            <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
              Dọn dẹp dữ liệu cũ
            </Text>
            <div className="text-xs text-slate-500 mb-2.5">
              Xóa các bản ghi thống kê ngày cũ hơn 60 ngày để giữ kho dữ liệu gọn nhẹ.
            </div>
            <Popconfirm
              title="Xóa nhật ký cũ hơn 60 ngày?"
              description="Thao tác này chỉ xóa thống kê telemetry cũ, không ảnh hưởng dữ liệu học tập."
              onConfirm={handleCleanupOld}
              okText="Xóa"
              cancelText="Hủy"
            >
              <Button danger size="small" loading={cleaningOld} icon={<Trash2 size={13} />}>
                Dọn log cũ &gt; 60 ngày
              </Button>
            </Popconfirm>
          </div>
        </div>
      </Drawer>
    </div>
  );
};

export default SystemMonitorPage;
