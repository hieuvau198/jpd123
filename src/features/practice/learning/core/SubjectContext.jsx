import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { defaultSubjectModule } from '../subjects/default';

const SubjectContext = createContext({
  subjectModule: defaultSubjectModule,
  lessonData: null,
  toolkitOpen: false,
  toolkitTab: null,
  openToolkit: () => {},
  closeToolkit: () => {},
});

export const SubjectProvider = ({ subjectModule, lessonData = null, children }) => {
  const resolvedModule = subjectModule || defaultSubjectModule;
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [toolkitTab, setToolkitTab] = useState(resolvedModule.defaultToolkitTab || 'periodic');

  const openToolkit = useCallback(
    (tabKey = null) => {
      if (tabKey) setToolkitTab(tabKey);
      setToolkitOpen(true);
    },
    []
  );

  const closeToolkit = useCallback(() => {
    setToolkitOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      subjectModule: resolvedModule,
      lessonData,
      toolkitOpen,
      toolkitTab,
      setToolkitTab,
      openToolkit,
      closeToolkit,
    }),
    [resolvedModule, lessonData, toolkitOpen, toolkitTab, openToolkit, closeToolkit]
  );

  return <SubjectContext.Provider value={value}>{children}</SubjectContext.Provider>;
};

export const useSubjectModule = () => useContext(SubjectContext);
