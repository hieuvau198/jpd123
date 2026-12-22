import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Select, Typography, Space, Checkbox, Tag as AntTag, Alert, Row, Col, Input } from 'antd';
import { GraduationCap, Tag as TagIcon, FileJson, BookOpen, UserPen, FolderKanban } from 'lucide-react';
import gradesData from '@/shared/data/grades.json';
import fallbackSubjectsData from '@/shared/data/subjects.json';
import { getTagsByType } from '@/shared/services/tagService';
import { getAllSubjects, normalizeSubjectName } from '@/shared/services/subjectService';
import { getAllTeachers } from '@/shared/services/userService';

const { Text } = Typography;
const EMPTY_ARRAY = [];

const readJsonSubject = (file) =>
  new Promise((resolve) => {
    if (!file || typeof FileReader === 'undefined') {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        resolve(normalizeSubjectName(parsed?.subject || ''));
      } catch {
        resolve('');
      }
    };
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });

const ImportGradeTagModal = ({
  open,
  files = EMPTY_ARRAY,
  dataType,
  dataTypeLabel = 'dữ liệu',
  defaultGrade = '',
  defaultTags = EMPTY_ARRAY,
  confirmLoading = false,
  onConfirm,
  onCancel,
}) => {
  const requireSubject = dataType === 'quiz';
  const [grade, setGrade] = useState(defaultGrade || undefined);
  const [subject, setSubject] = useState(undefined);
  const [authorId, setAuthorId] = useState(undefined);
  const [selectedTags, setSelectedTags] = useState(EMPTY_ARRAY);
  const [keepJsonTags, setKeepJsonTags] = useState(false);
  const [groupId, setGroupId] = useState('');
  const [groupTitle, setGroupTitle] = useState('');

  const [availableTags, setAvailableTags] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(false);

  useEffect(() => {
    if (!open) return;
    setGrade(defaultGrade || undefined);
    setSubject(undefined);
    setAuthorId(undefined);
    setSelectedTags(Array.isArray(defaultTags) ? [...defaultTags] : []);
    setKeepJsonTags(false);
    setGroupId('');
    setGroupTitle('');

    let active = true;
    const loadMetadata = async () => {
      setLoadingMeta(true);
      try {
        const [tagList, subjectList, teacherList, detectedSubject] = await Promise.all([
          dataType ? getTagsByType(dataType) : Promise.resolve([]),
          getAllSubjects(),
          getAllTeachers(),
          files?.[0] ? readJsonSubject(files[0]) : Promise.resolve(''),
        ]);
        if (!active) return;
        setAvailableTags(tagList || []);
        const resolvedSubjects =
          Array.isArray(subjectList) && subjectList.length > 0
            ? subjectList
            : fallbackSubjectsData;
        setSubjects(resolvedSubjects);
        if (detectedSubject) {
          setSubject(detectedSubject);
        }
        setTeachers(teacherList || []);
      } finally {
        if (active) setLoadingMeta(false);
      }
    };
    loadMetadata();
    return () => {
      active = false;
    };
    // Only reset/fetch when modal opens or dataType/defaultGrade changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dataType, defaultGrade]);

  const filteredTags = useMemo(() => {
    if (!grade) return availableTags;
    return availableTags.filter((t) => !t.grade || t.grade === grade);
  }, [availableTags, grade]);

  const selectedTeacher = useMemo(
    () => teachers.find((t) => t.id === authorId) || null,
    [teachers, authorId]
  );

  const handleOk = () => {
    if (!grade) return;
    if (requireSubject && !subject) return;
    onConfirm?.({
      files,
      grade,
      subject: subject || '',
      author: selectedTeacher ? selectedTeacher.name || selectedTeacher.username || '' : '',
      authorId: selectedTeacher ? selectedTeacher.id : '',
      tags: selectedTags,
      keepJsonTags,
      ...(dataType === 'exam'
        ? {
            groupId: groupId.trim(),
            groupTitle: groupTitle.trim(),
          }
        : {}),
    });
  };

  return (
    <Modal
      title={`Thông tin phân loại cho ${dataTypeLabel} sắp thêm (${files.length} file)`}
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      okText={`Import ${files.length} file`}
      cancelText="Hủy"
      okButtonProps={{
        disabled: !grade || (requireSubject && !subject) || files.length === 0,
      }}
      confirmLoading={confirmLoading}
      width={600}
      destroyOnHidden
    >
      <Space direction="vertical" size="middle" style={{ width: '100%', marginTop: 8 }}>
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            background: '#fafafa',
            border: '1px solid #f0f0f0',
            maxHeight: 110,
            overflowY: 'auto',
          }}
        >
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
            Danh sách file sẽ import:
          </Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {files.map((f, idx) => (
              <AntTag
                key={`${f.name}-${idx}`}
                icon={<FileJson size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />}
              >
                {f.name}
              </AntTag>
            ))}
          </div>
        </div>

        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12}>
            <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <GraduationCap size={16} color="#1890ff" />
              Khối lớp <Text type="danger">*</Text>
            </Text>
            <Select
              placeholder="Chọn khối lớp (Lớp 1, 2...)"
              value={grade}
              onChange={(nextGrade) => {
                setGrade(nextGrade);
                setSelectedTags((prev) =>
                  prev.filter((tagId) => {
                    const found = availableTags.find(
                      (t) => t.id === tagId || t.tagKey === tagId
                    );
                    return !found || !found.grade || found.grade === nextGrade;
                  })
                );
              }}
              style={{ width: '100%' }}
              options={gradesData.map((g) => ({ value: g, label: g }))}
            />
          </Col>

          <Col xs={24} sm={12}>
            <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <BookOpen size={15} color="#722ed1" />
              Môn học {requireSubject && <Text type="danger">*</Text>}
            </Text>
            <Select
              allowClear={!requireSubject}
              showSearch
              optionFilterProp="label"
              loading={loadingMeta}
              placeholder="Chọn môn học..."
              value={subject}
              onChange={setSubject}
              style={{ width: '100%' }}
              options={subjects.map((s) => ({
                value: s.name || s.id,
                label: s.name || s.id,
              }))}
            />
          </Col>
        </Row>

        <div>
          <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <UserPen size={15} color="#fa8c16" />
            Tác giả (Giáo viên)
          </Text>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            loading={loadingMeta}
            placeholder={
              teachers.length > 0
                ? 'Chọn giáo viên biên soạn...'
                : 'Chưa có giáo viên nào trên hệ thống'
            }
            value={authorId}
            onChange={setAuthorId}
            style={{ width: '100%' }}
            options={teachers.map((t) => {
              const displayName = t.name || t.username || t.id;
              return {
                value: t.id,
                label:
                  t.name && t.username ? `${t.name} (@${t.username})` : displayName,
              };
            })}
          />
        </div>

        <div>
          <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <TagIcon size={15} color="#52c41a" />
            Tag phân loại (tùy chọn)
          </Text>
          <Select
            mode="multiple"
            allowClear
            loading={loadingMeta}
            placeholder={
              filteredTags.length > 0
                ? 'Chọn một hoặc nhiều tag...'
                : 'Chưa có tag nào — tạo mới trong tab "Quản lý Tag & Dọn dẹp"'
            }
            value={selectedTags}
            onChange={setSelectedTags}
            style={{ width: '100%' }}
            options={filteredTags.map((t) => ({
              value: t.id,
              label: t.grade ? `${t.name} (${t.grade})` : t.name,
            }))}
          />
        </div>

        {dataType === 'exam' && (
          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12}>
              <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <FolderKanban size={15} color="#722ed1" />
                Mã nhóm đề (groupId, tùy chọn)
              </Text>
              <Input
                placeholder="VD: exam-en9-gk1 (để trống nếu giữ theo JSON)"
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                allowClear
              />
            </Col>
            <Col xs={24} sm={12}>
              <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <FolderKanban size={15} color="#722ed1" />
                Tên nhóm hiển thị (groupTitle, tùy chọn)
              </Text>
              <Input
                placeholder="VD: Đề thi giữa kì 1 - Tiếng Anh 9"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                allowClear
              />
            </Col>
          </Row>
        )}

        <Checkbox checked={keepJsonTags} onChange={(e) => setKeepJsonTags(e.target.checked)}>
          Giữ thêm các tag có sẵn trong file JSON (nếu có)
        </Checkbox>

        {!grade && (
          <Alert
            type="info"
            showIcon
            message="Vui lòng chọn khối lớp trước khi import để hệ thống phân loại chính xác."
          />
        )}
      </Space>
    </Modal>
  );
};

export default ImportGradeTagModal;
