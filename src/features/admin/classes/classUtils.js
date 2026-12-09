import gradesData from '@/shared/data/grades.json';

export const CLASS_STATUS_CONFIG = {
  upcoming: { label: 'Chưa mở', color: 'default' },
  teaching: { label: 'Đang dạy', color: 'success' },
  completed: { label: 'Kết thúc', color: 'purple' },
  cancelled: { label: 'Đã hủy', color: 'error' },
};

export const CLASS_STATUS_OPTIONS = [
  { value: 'upcoming', label: 'Chưa mở' },
  { value: 'teaching', label: 'Đang dạy' },
  { value: 'completed', label: 'Kết thúc' },
  { value: 'cancelled', label: 'Đã hủy' },
];

export const CLASS_GRADE_OPTIONS = [
  ...Array.from({ length: 12 }, (_, i) => `Khối ${i + 1}`),
  'Tự do',
];

export const mapClassGradeToStudentGrade = (classGrade) => {
  if (!classGrade || classGrade === 'Tự do') return gradesData[0];
  const match = classGrade.match(/^Khối\s+(\d+)$/i);
  if (match) {
    const candidate = `Lớp ${match[1]}`;
    if (gradesData.includes(candidate)) return candidate;
  }
  return gradesData[0];
};

export const doesStudentMatchClassGrade = (studentGrade, classGrade) => {
  if (!classGrade || classGrade === 'Tự do') return true;
  if (!studentGrade) return false;
  if (studentGrade === classGrade) return true;
  const classNum = classGrade.match(/\d+/)?.[0];
  const studentNum = studentGrade.match(/\d+/)?.[0];
  return Boolean(classNum && studentNum && classNum === studentNum);
};
