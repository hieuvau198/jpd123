// src/components/admin/DataManager/DataManager.jsx
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Button, Tabs, Select } from 'antd';
import {
  ArrowLeft,
  FileJson,
  FileQuestion,
  FlaskConical,
  Beaker,
  FileText,
  Database,
  Filter,
  ArrowUpDown,
  ClipboardCheck,
  GraduationCap,
} from 'lucide-react';

import LearningManager from './LearningManager';
import FlashcardManager from './FlashcardManager';
import ChemistryManager from './ChemistryManager';
import ChemReactionManager from './ChemReactionManager';
import ReadingManager from './ReadingManager';
import ExamManager from './ExamManager';
import TagAndCleanupTab from './TagAndCleanupTab';
import { DATA_SORT_OPTIONS } from './dataSortUtils';

import gradesData from '@/shared/data/grades.json';
import readingTagsData from '@/shared/data/reading_tags.json';
import chemTagsData from '@/shared/data/chem_tags.json';
import { getAllTags } from '@/shared/services/tagService';

import {
  getAllChemistry,
  getChemistryByTag,
  saveChemistrySet,
  deleteChemistrySet,
} from '@/features/practice/chemistry/quiz/services/chemistryService';
import {
  getAllChemReactions,
  getChemReactionsByTag,
  saveChemReactionSet,
  deleteChemReactionSet,
} from '@/features/practice/chemistry/reactions/services/chemReactionService';

const { Title } = Typography;

const TAB_CONFIGS = [
  { key: 'flashcard', label: 'Từ vựng', mode: 'dynamic' },
  { key: 'quiz', label: 'Bài Học', mode: 'dynamic' },
  { key: 'exam', label: 'Đề thi', mode: 'dynamic' },
  { key: 'tag_cleanup', label: 'Quản lý Tag & Dọn dẹp', mode: 'management' },
  { key: 'reading', label: 'Đọc hiểu', tags: readingTagsData },
  { key: 'chem_quiz', label: 'Hóa học (Quiz)', tags: chemTagsData },
  { key: 'chem_reaction', label: 'Phản ứng hóa học', tags: chemTagsData },
];

const DataManager = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('flashcard');
  const [selectedGrade, setSelectedGrade] = useState('none');
  const [selectedTag, setSelectedTag] = useState('none');
  const [sortBy, setSortBy] = useState('id_asc');
  const [allDynamicTags, setAllDynamicTags] = useState([]);

  const refreshDynamicTags = useCallback(async (force = false) => {
    const list = await getAllTags(force);
    setAllDynamicTags(list || []);
  }, []);

  useEffect(() => {
    let active = true;
    getAllTags(false).then((list) => {
      if (active) setAllDynamicTags(list || []);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentTabConfig = useMemo(
    () => TAB_CONFIGS.find((t) => t.key === activeTab) || TAB_CONFIGS[0],
    [activeTab]
  );

  const isDynamicTab = currentTabConfig.mode === 'dynamic';
  const isManagementTab = currentTabConfig.mode === 'management';

  const currentDynamicTags = useMemo(() => {
    if (!isDynamicTab) return [];
    return allDynamicTags.filter((t) => t.dataType === activeTab);
  }, [allDynamicTags, activeTab, isDynamicTab]);

  const filteredDynamicTagsForSelect = useMemo(() => {
    if (!isDynamicTab) return [];
    if (
      !selectedGrade ||
      selectedGrade === 'none' ||
      selectedGrade === 'all' ||
      selectedGrade === '__unassigned__'
    ) {
      return currentDynamicTags;
    }
    return currentDynamicTags.filter((t) => !t.grade || t.grade === selectedGrade);
  }, [currentDynamicTags, selectedGrade, isDynamicTab]);

  const handleTabChange = (nextKey) => {
    setActiveTab(nextKey);
    const nextConfig = TAB_CONFIGS.find((t) => t.key === nextKey);

    if (nextConfig?.mode === 'dynamic') {
      setSelectedGrade('none');
      setSelectedTag('none');
      return;
    }

    if (nextConfig?.mode === 'management') {
      return;
    }

    if (!nextConfig?.tags) {
      setSelectedTag('all');
    } else if (
      selectedTag !== 'none' &&
      selectedTag !== 'all' &&
      !nextConfig.tags.some((t) => t.id === selectedTag)
    ) {
      setSelectedTag('none');
    } else if (selectedTag === 'all' && !currentTabConfig.tags) {
      setSelectedTag('none');
    }
  };

  const gradeOptions = useMemo(
    () => [
      { value: 'none', label: 'Chưa tải (Chọn khối)' },
      { value: 'all', label: 'Tất cả khối' },
      ...gradesData.map((g) => ({ value: g, label: g })),
      { value: '__unassigned__', label: 'Chưa gán khối' },
    ],
    []
  );

  const tagOptions = useMemo(() => {
    if (isDynamicTab) {
      return [
        { value: 'none', label: 'Tất cả tag (hoặc chưa chọn)' },
        ...filteredDynamicTagsForSelect.map((tag) => ({
          value: tag.id,
          label: tag.grade ? `${tag.name} (${tag.grade})` : tag.name,
        })),
      ];
    }
    if (!currentTabConfig.tags) {
      return [{ value: 'all', label: 'Tất cả (Không phân tag)' }];
    }
    return [
      { value: 'none', label: 'None (Chưa tải)' },
      { value: 'all', label: 'All (Tất cả)' },
      ...currentTabConfig.tags.map((tag) => ({ value: tag.id, label: tag.name })),
    ];
  }, [currentTabConfig, isDynamicTab, filteredDynamicTagsForSelect]);

  const renderActiveManager = () => {
    switch (activeTab) {
      case 'flashcard':
        return (
          <FlashcardManager
            icon={<FileJson color="#faad14" size={24} />}
            color="blue"
            uploadText="Import Từ vựng / Flashcards (JSON)"
            uploadColor="#1890ff"
            externalGrade={selectedGrade}
            externalTag={selectedTag}
            externalSort={sortBy}
            dynamicTags={currentDynamicTags}
          />
        );
      case 'quiz':
        return (
          <LearningManager
            icon={<FileQuestion color="#52c41a" size={24} />}
            color="green"
            uploadText="Import Bài Học (JSON — Học / Thực hành)"
            uploadColor="#52c41a"
            externalGrade={selectedGrade}
            externalTag={selectedTag}
            externalSort={sortBy}
            dynamicTags={currentDynamicTags}
          />
        );
      case 'exam':
        return (
          <ExamManager
            icon={<ClipboardCheck color="#d97706" size={24} />}
            color="gold"
            uploadText="Import Đề thi / Exams (JSON)"
            uploadColor="#d97706"
            externalGrade={selectedGrade}
            externalTag={selectedTag}
            externalSort={sortBy}
            dynamicTags={currentDynamicTags}
          />
        );
      case 'tag_cleanup':
        return <TagAndCleanupTab onTagsChanged={() => refreshDynamicTags(true)} />;
      case 'reading':
        return (
          <ReadingManager
            icon={<FileText color="#fa541c" size={24} />}
            color="volcano"
            uploadText="Import Đọc hiểu / Readings (JSON)"
            uploadColor="#fa541c"
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      case 'chem_quiz':
        return (
          <ChemistryManager
            icon={<FlaskConical color="#722ed1" />}
            color="#f9f0ff"
            uploadText="Upload Chem Quiz JSON"
            uploadColor="#722ed1"
            fetchFn={getAllChemistry}
            fetchByTagFn={getChemistryByTag}
            saveFn={saveChemistrySet}
            deleteFn={deleteChemistrySet}
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      case 'chem_reaction':
        return (
          <ChemReactionManager
            icon={<Beaker color="#eb2f96" />}
            color="#fff0f6"
            uploadText="Upload Chem Reaction JSON"
            uploadColor="#eb2f96"
            fetchFn={getAllChemReactions}
            fetchByTagFn={getChemReactionsByTag}
            saveFn={saveChemReactionSet}
            deleteFn={deleteChemReactionSet}
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="w-full min-h-screen bg-white px-3 pb-6 pt-14 sm:px-6 md:pt-5">
      {/* Header */}
      <div className="flex flex-wrap items-center mb-4 gap-3 md:ml-[108px]">
        <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
          Admin
        </Button>
        <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 'clamp(18px, 4.5vw, 24px)' }}>
          <Database size={22} color="#1890ff" className="shrink-0" /> Quản lý Dữ liệu
        </Title>
      </div>

      {/* Unified Category Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={TAB_CONFIGS.map((tab) => ({ key: tab.key, label: tab.label }))}
        style={{ marginBottom: 12 }}
      />

      {/* Shared Filter Bar (hidden on Tag & Cleanup management tab) */}
      {!isManagementTab && (
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 p-2.5 sm:px-3.5 mb-4 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
          {isDynamicTab && (
            <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-[1_1_200px] sm:max-w-[260px]">
              <GraduationCap size={16} style={{ color: '#1890ff', flexShrink: 0 }} />
              <Select
                value={selectedGrade}
                onChange={(val) => {
                  setSelectedGrade(val);
                  setSelectedTag('none');
                }}
                options={gradeOptions}
                style={{ width: '100%' }}
                placeholder="Chọn Khối"
              />
            </div>
          )}

          <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-[1_1_220px] sm:max-w-[300px]">
            <Filter size={15} style={{ color: '#595959', flexShrink: 0 }} />
            <Select
              value={isDynamicTab || currentTabConfig.tags ? selectedTag : 'all'}
              onChange={setSelectedTag}
              disabled={!isDynamicTab && !currentTabConfig.tags}
              options={tagOptions}
              style={{ width: '100%' }}
              placeholder="Chọn Tag"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-[1_1_200px] sm:max-w-[260px]">
            <ArrowUpDown size={15} style={{ color: '#595959', flexShrink: 0 }} />
            <Select
              value={sortBy}
              onChange={setSortBy}
              options={DATA_SORT_OPTIONS}
              style={{ width: '100%' }}
              placeholder="Sắp xếp"
            />
          </div>
        </div>
      )}

      {/* Active Data Manager */}
      <div>{renderActiveManager()}</div>
    </div>
  );
};

export default DataManager;
