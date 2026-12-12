// src/components/admin/DataManager/DataManager.jsx
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Button, Tabs, Select } from 'antd';
import {
  ArrowLeft,
  FileJson,
  FileQuestion,
  Wrench,
  Mic,
  Shield,
  Volume2,
  FlaskConical,
  Beaker,
  HelpCircle,
  FileText,
  Database,
  Filter,
  ArrowUpDown,
  ClipboardCheck,
  GraduationCap,
} from 'lucide-react';

import GenericManager from './GenericManager';
import QuizManager from './QuizManager';
import FlashcardManager from './FlashcardManager';
import DefenseManager from './DefenseManager';
import PhoneticManager from './PhoneticManager';
import ChemistryManager from './ChemistryManager';
import ChemReactionManager from './ChemReactionManager';
import ReadingManager from './ReadingManager';
import ExamManager from './ExamManager';
import TagAndCleanupTab from './TagAndCleanupTab';
import { DATA_SORT_OPTIONS } from './dataSortUtils';

import gradesData from '@/shared/data/grades.json';
import readingTagsData from '@/shared/data/reading_tags.json';
import chemTagsData from '@/shared/data/chem_tags.json';
import otherTagsData from '@/shared/data/other_tags.json';
import { getAllTags } from '@/shared/services/tagService';

import {
  getAllChemistry,
  getChemistryByTag,
  saveChemistrySet,
  deleteChemistrySet,
} from '@/features/practice/chemistry/quiz/services/chemistryService';
import {
  getAllRepairs,
  saveRepairSet,
  deleteRepairSet,
} from '@/features/practice/repairs/services/repairService';
import {
  getAllSpeaks,
  saveSpeakSet,
  deleteSpeakSet,
} from '@/features/practice/speaking/services/speakService';
import {
  getAllChemReactions,
  getChemReactionsByTag,
  saveChemReactionSet,
  deleteChemReactionSet,
} from '@/features/practice/chemistry/reactions/services/chemReactionService';
import {
  getAllDocuments,
  getDocumentsByTag,
  saveDocumentSet,
  deleteDocumentSet,
} from '@/features/practice/documents/services/documentService';
import {
  getAllOtherQuizzes,
  getOtherQuizzesByTag,
  saveOtherQuizSet,
  deleteOtherQuizSet,
} from '@/features/practice/other-quizzes/services/otherQuizService';

const { Title } = Typography;

const TAB_CONFIGS = [
  { key: 'flashcard', label: 'Từ vựng', mode: 'dynamic' },
  { key: 'quiz', label: 'Ngữ pháp', mode: 'dynamic' },
  { key: 'exam', label: 'Đề thi', mode: 'dynamic' },
  { key: 'tag_cleanup', label: 'Quản lý Tag & Dọn dẹp', mode: 'management' },
  { key: 'reading', label: 'Đọc hiểu', tags: readingTagsData },
  { key: 'phonetic', label: 'Phát âm', tags: null },
  { key: 'repair', label: 'Sửa lỗi', tags: null },
  { key: 'speak', label: 'Luyện nói', tags: null },
  { key: 'defense', label: 'Defense', tags: null },
  { key: 'chem_quiz', label: 'Hóa học (Quiz)', tags: chemTagsData },
  { key: 'chem_reaction', label: 'Phản ứng hóa học', tags: chemTagsData },
  { key: 'document', label: 'Tài liệu', tags: null },
  { key: 'other_quiz', label: 'Quiz khác', tags: otherTagsData },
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
          <QuizManager
            icon={<FileQuestion color="#52c41a" size={24} />}
            color="green"
            uploadText="Import Bài tập (JSON — Học / Thực hành)"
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
      case 'phonetic':
        return (
          <PhoneticManager
            icon={<Volume2 color="#fa541c" size={24} />}
            color="volcano"
            uploadText="Import Phát âm / Phonetics (JSON)"
            uploadColor="#fa541c"
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      case 'repair':
        return (
          <GenericManager
            type="repair"
            icon={<Wrench color="#722ed1" size={24} />}
            color="purple"
            uploadText="Import Repair Sets (JSON)"
            uploadColor="#722ed1"
            fetchFn={getAllRepairs}
            saveFn={saveRepairSet}
            deleteFn={deleteRepairSet}
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      case 'speak':
        return (
          <GenericManager
            type="speak"
            icon={<Mic color="#eb2f96" size={24} />}
            color="magenta"
            uploadText="Import Speak Sets (JSON)"
            uploadColor="#eb2f96"
            fetchFn={getAllSpeaks}
            saveFn={saveSpeakSet}
            deleteFn={deleteSpeakSet}
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      case 'defense':
        return (
          <DefenseManager
            icon={<Shield color="#f5222d" size={24} />}
            color="red"
            uploadText="Import Defense Config (JSON)"
            uploadColor="#f5222d"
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
      case 'document':
        return (
          <GenericManager
            type="document"
            icon={<FileText color="#1890ff" size={24} />}
            color="blue"
            uploadText="Upload Document JSON"
            uploadColor="#1890ff"
            fetchFn={getAllDocuments}
            fetchByTagFn={getDocumentsByTag}
            saveFn={saveDocumentSet}
            deleteFn={deleteDocumentSet}
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      case 'other_quiz':
        return (
          <GenericManager
            type="quiz"
            icon={<HelpCircle color="#fa8c16" size={24} />}
            color="orange"
            uploadText="Upload Other Quiz JSON"
            uploadColor="#fa8c16"
            fetchFn={getAllOtherQuizzes}
            fetchByTagFn={getOtherQuizzesByTag}
            saveFn={saveOtherQuizSet}
            deleteFn={deleteOtherQuizSet}
            externalTag={selectedTag}
            externalSort={sortBy}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ width: '100%', padding: '20px 24px', background: '#fff', minHeight: '100vh' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          marginBottom: 16,
          marginLeft: 108,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
          Admin
        </Button>
        <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Database size={22} color="#1890ff" /> Quản lý Dữ liệu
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
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            padding: '10px 14px',
            marginBottom: 16,
            background: '#fafafa',
            border: '1px solid #f0f0f0',
            borderRadius: 8,
          }}
        >
          {isDynamicTab && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flex: '1 1 200px',
                maxWidth: 260,
              }}
            >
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

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flex: '1 1 220px',
              maxWidth: 300,
            }}
          >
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

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flex: '1 1 200px',
              maxWidth: 260,
            }}
          >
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
