import React, { useState, useMemo } from 'react';
import { Modal, Select, Switch, Typography, Tag, Empty } from 'antd';
import dayjs from 'dayjs';
import { doesClassMatchCourseGrade } from './courseUtils';

const { Text } = Typography;

const AssignClassesToCourseModal = ({
  open,
  course,
  allClasses = [],
  coursesMap = {},
  loading = false,
  onOk,
  onCancel,
}) => {
  const [selectedClassIds, setSelectedClassIds] = useState([]);
  const [includeAssignedToOther, setIncludeAssignedToOther] = useState(false);

  const resetLocalState = () => {
    setSelectedClassIds([]);
    setIncludeAssignedToOther(false);
  };

  const courseGrade = course?.grade || 'Tự do';
  const isGradeFiltered = Boolean(courseGrade && courseGrade !== 'Tự do');

  const candidateClasses = useMemo(() => {
    if (!course) return [];
    return allClasses
      .filter((cls) => {
        if (cls.courseId === course.id) return false;
        if (!doesClassMatchCourseGrade(cls.grade, course.grade)) return false;
        const hasValidCourse = Boolean(cls.courseId && coursesMap[cls.courseId]);
        if (!includeAssignedToOther && hasValidCourse) return false;
        return true;
      })
      .sort((a, b) => {
        const scoreA = course.subjectId && a.subjectId === course.subjectId ? 2 : 0;
        const scoreB = course.subjectId && b.subjectId === course.subjectId ? 2 : 0;
        if (scoreA !== scoreB) return scoreB - scoreA;
        return (b.startDate || '').localeCompare(a.startDate || '');
      });
  }, [allClasses, course, coursesMap, includeAssignedToOther]);

  const options = useMemo(
    () =>
      candidateClasses.map((cls) => {
        const otherCourse = cls.courseId ? coursesMap[cls.courseId] : null;
        const monthText = cls.startDate ? dayjs(cls.startDate).format('MM/YYYY') : 'Chưa đặt ngày';
        return {
          value: cls.id,
          label: `${cls.name} (${cls.grade || 'Tự do'} • ${monthText} • ${(cls.studentIds || []).length} HS${
            otherCourse ? ` • đang thuộc: ${otherCourse.name}` : ''
          })`,
        };
      }),
    [candidateClasses, coursesMap]
  );

  const handleOk = async () => {
    await onOk(selectedClassIds);
    resetLocalState();
  };

  const handleCancel = () => {
    resetLocalState();
    if (onCancel) onCancel();
  };

  return (
    <Modal
      title={`Gắn lớp học có sẵn vào khóa: ${course?.name || ''}`}
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      afterClose={resetLocalState}
      confirmLoading={loading}
      okText={`Gắn ${selectedClassIds.length > 0 ? `(${selectedClassIds.length} lớp)` : 'lớp'}`}
      cancelText="Hủy"
      okButtonProps={{ disabled: selectedClassIds.length === 0 }}
      width={600}
      destroyOnHidden
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
          <div className="flex flex-wrap items-center gap-2">
            {isGradeFiltered && (
              <Tag color="geekblue" style={{ margin: 0 }}>
                Tự động lọc: {courseGrade}
              </Tag>
            )}
            <Text type="secondary" style={{ fontSize: 13 }}>
              Hiển thị cả lớp đang thuộc khóa khác
            </Text>
          </div>
          <Switch
            size="small"
            checked={includeAssignedToOther}
            onChange={setIncludeAssignedToOther}
          />
        </div>

        {candidateClasses.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              includeAssignedToOther
                ? isGradeFiltered
                  ? `Không có lớp học nào thuộc ${courseGrade} để gắn.`
                  : 'Không còn lớp học nào khác để gắn.'
                : isGradeFiltered
                  ? `Không có lớp chưa gắn khóa nào thuộc ${courseGrade}. Bật tùy chọn phía trên nếu muốn chuyển lớp từ khóa khác.`
                  : 'Không có lớp học chưa gắn khóa nào. Bật tùy chọn phía trên nếu muốn chuyển lớp từ khóa khác.'
            }
          />
        ) : (
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Chọn lớp học cần gắn ({candidateClasses.length} lớp
              {isGradeFiltered ? ` thuộc ${courseGrade}` : ''} khả dụng)
            </Text>
            <Select
              mode="multiple"
              allowClear
              showSearch
              placeholder={
                isGradeFiltered
                  ? `Tìm và chọn lớp thuộc ${courseGrade}...`
                  : 'Tìm và chọn một hoặc nhiều lớp học...'
              }
              value={selectedClassIds}
              onChange={setSelectedClassIds}
              optionFilterProp="label"
              options={options}
              style={{ width: '100%' }}
            />
            <div style={{ marginTop: 8 }}>
              <Tag color="blue" style={{ margin: 0 }}>
                Dữ liệu học sinh, học phí và lịch học của các lớp được gắn sẽ giữ nguyên 100%.
              </Tag>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default AssignClassesToCourseModal;
