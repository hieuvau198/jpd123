import React from 'react';
import { Drawer } from 'antd';
import { FlaskConical, Atom, Calculator, BookMarked } from 'lucide-react';
import useIsMobile from '@/shared/hooks/useIsMobile';
import PeriodicTableTool from './PeriodicTableTool';
import MolarMassCalculatorTool from './MolarMassCalculatorTool';
import SolubilityAndSeriesTool from './SolubilityAndSeriesTool';

const TABS = [
  { key: 'periodic', label: 'Bảng tuần hoàn', icon: Atom },
  { key: 'molar', label: 'Tính M', icon: Calculator },
  { key: 'reference', label: 'Tính tan & Sổ tay', icon: BookMarked },
];

const ChemToolkitDrawer = ({
  open,
  activeTab = 'periodic',
  onTabChange,
  onClose,
  isLightMode = true,
}) => {
  const isMobile = useIsMobile(640);
  const currentTab = TABS.some((t) => t.key === activeTab) ? activeTab : 'periodic';

  return (
    <Drawer
      title={
        <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
          <FlaskConical size={16} className="text-cyan-600" />
          <span>Tra cứu Hóa học</span>
        </div>
      }
      placement={isMobile ? 'bottom' : 'right'}
      height={isMobile ? '80vh' : undefined}
      width={isMobile ? undefined : 460}
      open={open}
      onClose={onClose}
      zIndex={120}
      styles={{
        header: {
          padding: '10px 14px',
          background: isLightMode ? '#ffffff' : '#070b24',
          color: isLightMode ? '#0f172a' : '#f8fafc',
          borderBottom: isLightMode ? '1px solid #e2e8f0' : '1px solid #1e293b',
        },
        body: {
          padding: isMobile ? 12 : 16,
          background: isLightMode ? '#ffffff' : '#060a1e',
          color: isLightMode ? '#0f172a' : '#f1f5f9',
        },
      }}
    >
      {/* 3-tab segmented switcher */}
      <div
        className={`grid grid-cols-3 gap-1 p-1 rounded-xl border mb-3.5 ${
          isLightMode
            ? 'bg-slate-100 border-slate-200'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = currentTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onTabChange?.(t.key)}
              className={`h-8 px-1.5 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 border-none cursor-pointer transition-all ${
                active
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : isLightMode
                  ? 'bg-transparent text-slate-600 hover:text-slate-900'
                  : 'bg-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Icon size={13} className="shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {currentTab === 'periodic' && <PeriodicTableTool isLightMode={isLightMode} />}
      {currentTab === 'molar' && <MolarMassCalculatorTool isLightMode={isLightMode} />}
      {currentTab === 'reference' && <SolubilityAndSeriesTool isLightMode={isLightMode} />}
    </Drawer>
  );
};

export default ChemToolkitDrawer;
