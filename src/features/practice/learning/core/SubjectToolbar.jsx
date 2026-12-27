import React from 'react';
import { FlaskConical, Wrench } from 'lucide-react';
import { useSubjectModule } from './SubjectContext';

/**
 * Compact on-demand Subject Toolkit button rendered in Learning top bars
 * only when the active subject module registers a ToolkitDrawer.
 */
export const SubjectToolbarButton = ({ isLightMode = true, compact = false }) => {
  const { subjectModule, openToolkit } = useSubjectModule();

  if (!subjectModule?.ToolkitDrawer) return null;

  const isChem = subjectModule.id === 'chemistry';
  const label = subjectModule.ToolbarLabel || 'Công cụ';

  return (
    <button
      type="button"
      onClick={() => openToolkit()}
      title={`Mở ${label.toLowerCase()} ${subjectModule.label}`}
      className={`h-8 ${compact ? 'px-2' : 'px-2.5'} rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
        isLightMode
          ? isChem
            ? 'bg-cyan-50 border-cyan-300 text-cyan-800 hover:bg-cyan-100'
            : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
          : isChem
          ? 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300 hover:border-cyan-400'
          : 'bg-indigo-950/60 border-indigo-500/40 text-indigo-300 hover:border-indigo-400'
      }`}
    >
      {isChem ? <FlaskConical size={13} /> : <Wrench size={13} />}
      <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
    </button>
  );
};

/**
 * Mounts the active subject's on-demand ToolkitDrawer once inside LearningSession.
 */
export const SubjectToolkitHost = ({ isLightMode = true }) => {
  const { subjectModule, toolkitOpen, toolkitTab, setToolkitTab, closeToolkit } =
    useSubjectModule();

  const DrawerComponent = subjectModule?.ToolkitDrawer;
  if (!DrawerComponent) return null;

  return (
    <DrawerComponent
      open={toolkitOpen}
      activeTab={toolkitTab}
      onTabChange={setToolkitTab}
      onClose={closeToolkit}
      isLightMode={isLightMode}
    />
  );
};
