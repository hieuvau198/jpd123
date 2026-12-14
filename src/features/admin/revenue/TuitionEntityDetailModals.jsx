import React from 'react';
import { Button, Tag, Typography, Empty, Modal, Descriptions, Spin} from 'antd';
import { User, GraduationCap } from 'lucide-react';
import dayjs from 'dayjs';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { STATUS_TAG_CONFIG } from './tuitionConstants';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const TuitionEntityDetailModals = ({
  selectedStudentId,
  selectedStudent,
  studentDetailLoading,
  selectedStudentEntries,
  onCloseStudent,
  selectedTeacherId,
  selectedTeacher,
  teacherDetailLoading,
  selectedTeacherClasses,
  subjectsMap,
  onCloseTeacher,
}) => (
  <>
    <Modal
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <User size={18} color="#1677ff" />
          Thông tin học sinh
        </span>
      }
      open={Boolean(selectedStudentId)}
      onCancel={onCloseStudent}
      footer={[
        <Button key="close" type="primary" onClick={onCloseStudent}>
          Đóng
        </Button>,
      ]}
      width={640}
      destroyOnHidden
    >
      {studentDetailLoading && !selectedStudent ? (
        <div style={{ textAlign: 'center', padding: 32 }}>
          <Spin />
        </div>
      ) : selectedStudent ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Descriptions
            bordered
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              {
                key: 'name',
                label: 'Họ và tên',
                children: <Text strong>{selectedStudent.name || selectedStudent.username}</Text>,
              },
              {
                key: 'username',
                label: 'Tên đăng nhập',
                children: `@${selectedStudent.username || '-'}`,
              },
              {
                key: 'grade',
                label: 'Khối / Lớp',
                children: <Tag color="blue">{selectedStudent.grade || 'Chưa rõ'}</Tag>,
              },
              {
                key: 'phone',
                label: 'SĐT cá nhân',
                children: selectedStudent.phone || 'Chưa rõ',
              },
              {
                key: 'parentPhone',
                label: 'SĐT phụ huynh',
                children: selectedStudent.parentPhone || 'Chưa rõ',
              },
              {
                key: 'school',
                label: 'Trường đang học',
                children: selectedStudent.school || 'Chưa rõ',
              },
              {
                key: 'address',
                label: 'Địa chỉ',
                span: { xs: 1, sm: 2 },
                children: selectedStudent.address || 'Chưa rõ',
              },
            ]}
          />

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              Học phí các lớp ({selectedStudentEntries.length})
            </Text>
            <AdminResponsiveTable
              dataSource={selectedStudentEntries}
              rowKey="key"
              size="small"
              pagination={false}
              scroll={{ x: 'max-content' }}
              columns={[
                {
                  title: 'Lớp học',
                  dataIndex: 'className',
                  key: 'className',
                  render: (v) => <Tag color="blue">{v}</Tag>,
                },
                {
                  title: 'Môn học',
                  dataIndex: 'subjectName',
                  key: 'subjectName',
                  render: (v) => v || 'Chưa rõ',
                },
                {
                  title: 'Trạng thái',
                  dataIndex: 'status',
                  key: 'status',
                  render: (st) => {
                    const cfg = STATUS_TAG_CONFIG[st] || STATUS_TAG_CONFIG.unpaid;
                    return <Tag color={cfg.color}>{cfg.label}</Tag>;
                  },
                },
                {
                  title: 'Đã đóng',
                  dataIndex: 'paidAmount',
                  key: 'paidAmount',
                  align: 'right',
                  render: (val, rec) =>
                    rec.status === 'paid' || rec.status === 'discounted'
                      ? formatCurrency(val)
                      : '-',
                },
                {
                  title: 'Người nhận',
                  dataIndex: 'receiverName',
                  key: 'receiverName',
                  render: (val, rec) =>
                    (rec.status === 'paid' || rec.status === 'discounted') && val ? val : '-',
                },
                {
                  title: 'Hình thức',
                  dataIndex: 'paymentMethodName',
                  key: 'paymentMethodName',
                  render: (val, rec) =>
                    (rec.status === 'paid' || rec.status === 'discounted') && val ? val : '-',
                },
              ]}
            />
          </div>
        </div>
      ) : (
        <Empty description="Không tìm thấy thông tin học sinh" />
      )}
    </Modal>

    <Modal
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <GraduationCap size={18} color="#722ed1" />
          Thông tin giáo viên
        </span>
      }
      open={Boolean(selectedTeacherId)}
      onCancel={onCloseTeacher}
      footer={[
        <Button key="close" type="primary" onClick={onCloseTeacher}>
          Đóng
        </Button>,
      ]}
      width={600}
      destroyOnHidden
    >
      {teacherDetailLoading && !selectedTeacher ? (
        <div style={{ textAlign: 'center', padding: 32 }}>
          <Spin />
        </div>
      ) : selectedTeacher ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Descriptions
            bordered
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              {
                key: 'name',
                label: 'Họ và tên',
                children: <Text strong>{selectedTeacher.name || selectedTeacher.username}</Text>,
              },
              {
                key: 'username',
                label: 'Tên đăng nhập',
                children: `@${selectedTeacher.username || '-'}`,
              },
              {
                key: 'subject',
                label: 'Môn giảng dạy',
                children: (
                  <Tag color="cyan">
                    {subjectsMap[selectedTeacher.subjectId]?.name || 'Chưa rõ'}
                  </Tag>
                ),
              },
              {
                key: 'phone',
                label: 'SĐT',
                children: selectedTeacher.phone || 'Chưa rõ',
              },
              {
                key: 'school',
                label: 'Trường đang dạy',
                span: { xs: 1, sm: 2 },
                children: selectedTeacher.school || 'Chưa rõ',
              },
            ]}
          />

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              Các lớp đang phụ trách ({selectedTeacherClasses.length})
            </Text>
            {selectedTeacherClasses.length === 0 ? (
              <Text type="secondary">Chưa phụ trách lớp nào</Text>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {selectedTeacherClasses.map((cls) => (
                  <Tag key={cls.id} color="blue">
                    {cls.name}
                    {cls.startDate ? ` (${dayjs(cls.startDate).format('MM/YYYY')})` : ''}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <Empty description="Không tìm thấy thông tin giáo viên" />
      )}
    </Modal>
  </>
);

export default TuitionEntityDetailModals;
