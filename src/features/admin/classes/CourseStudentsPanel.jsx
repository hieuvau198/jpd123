import React, { useState, useMemo } from 'react';
import {
  Button,
  Tag,
  Input,
  Empty,
  Typography,
  Modal,
  Form,
  Select,
  Tooltip,
  message,
} from 'antd';
import { Search, Save } from 'lucide-react';
import { updateUser } from '@/shared/services/userService';
import gradesData from '@/shared/data/grades.json';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';
import {
  COURSE_STUDENT_STATUS_CONFIG,
  TUITION_STATUS_SHORT_CONFIG,
} from './courseUtils';

const { Text } = Typography;

const CourseStudentsPanel = ({
  analytics,
  onSelectClass,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'new' | 'continuing' | 'left'
  const [searchText, setSearchText] = useState('');
  const [viewingStudent, setViewingStudent] = useState(null);
  const [savingStudent, setSavingStudent] = useState(false);
  const [studentEditForm] = Form.useForm();

  const roster = useMemo(() => analytics?.studentRoster || [], [analytics]);
  const totalClasses = analytics?.totals?.totalClasses || 0;

  const counts = useMemo(() => {
    let newCount = 0;
    let continuingCount = 0;
    let leftCount = 0;
    roster.forEach((s) => {
      if (s.courseStatus === 'new') newCount += 1;
      else if (s.courseStatus === 'left') leftCount += 1;
      else continuingCount += 1;
    });
    return {
      all: roster.length,
      active: newCount + continuingCount,
      new: newCount,
      continuing: continuingCount,
      left: leftCount,
    };
  }, [roster]);

  const filteredRoster = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return roster.filter((entry) => {
      if (statusFilter === 'active' && entry.courseStatus === 'left') return false;
      if (
        (statusFilter === 'new' || statusFilter === 'continuing' || statusFilter === 'left') &&
        entry.courseStatus !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const nameMatch = (entry.name || '').toLowerCase().includes(q);
        const userMatch = (entry.username || '').toLowerCase().includes(q);
        const phoneMatch = (entry.phone || '').toLowerCase().includes(q);
        if (!nameMatch && !userMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [roster, statusFilter, searchText]);

  const openStudentModal = (entry) => {
    if (!entry?.student) return;
    const record = entry.student;
    setViewingStudent(record);
    studentEditForm.setFieldsValue({
      name: record.name || '',
      username: record.username || '',
      password: record.password || '',
      grade: record.grade || gradesData[0],
      phone: record.phone === 'Chưa rõ' ? '' : record.phone || '',
      parentPhone: record.parentPhone === 'Chưa rõ' ? '' : record.parentPhone || '',
      school: record.school === 'Chưa rõ' ? '' : record.school || '',
      address: record.address === 'Chưa rõ' ? '' : record.address || '',
    });
  };

  const handleSaveStudent = async () => {
    if (!viewingStudent) return;
    try {
      const values = await studentEditForm.validateFields();
      setSavingStudent(true);
      await updateUser(viewingStudent.id, {
        ...values,
        role: viewingStudent.role || 'Student',
      });
      message.success('Đã cập nhật thông tin học sinh');
      setViewingStudent(null);
      if (onRefresh) await onRefresh();
    } catch (error) {
      if (!error?.errorFields) {
        message.error(error?.message || 'Không thể cập nhật thông tin học sinh');
      }
    } finally {
      setSavingStudent(false);
    }
  };

  const columns = [
    {
      title: 'Học sinh',
      key: 'student',
      render: (_, record) => (
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Text strong>{record.name}</Text>
            {record.userStatus === 'inactive' && (
              <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                Tài khoản đã nghỉ
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
            {record.username ? `@${record.username}` : record.studentId}
            {record.grade ? ` • ${record.grade}` : ''}
            {record.phone && record.phone !== 'Chưa rõ' ? ` • ${record.phone}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái khóa',
      dataIndex: 'courseStatus',
      key: 'courseStatus',
      width: 135,
      render: (status) => {
        const cfg = COURSE_STUDENT_STATUS_CONFIG[status] || COURSE_STUDENT_STATUS_CONFIG.continuing;
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: 'Các đợt / lớp đã tham gia',
      key: 'participations',
      render: (_, record) => (
        <div className="flex flex-wrap gap-1 items-center">
          <Tag color="blue" style={{ margin: 0 }}>
            {record.classCount}/{totalClasses} lớp
          </Tag>
          {record.participations.map((p) => {
            const tCfg =
              TUITION_STATUS_SHORT_CONFIG[p.tuitionStatus] || TUITION_STATUS_SHORT_CONFIG.unpaid;
            return (
              <Tooltip
                key={p.classId}
                title={`${p.className} — ${tCfg.label}${
                  p.paidAmount > 0 ? ` (${formatCurrency(p.paidAmount)})` : ''
                }`}
              >
                <Tag
                  color={tCfg.color}
                  style={{ margin: 0, cursor: onSelectClass ? 'pointer' : 'default' }}
                  onClick={(e) => {
                    if (!onSelectClass) return;
                    e.stopPropagation();
                    onSelectClass(p.classId, 'tuition');
                  }}
                >
                  {p.periodLabel}
                </Tag>
              </Tooltip>
            );
          })}
        </div>
      ),
    },
    {
      title: 'Tổng đã đóng',
      dataIndex: 'totalPaid',
      key: 'totalPaid',
      align: 'right',
      width: 135,
      render: (val) => (
        <Text strong style={{ color: val > 0 ? '#389e0d' : '#8c8c8c' }}>
          {formatCurrency(val)}
        </Text>
      ),
    },
  ];

  if (roster.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Khóa học chưa có học sinh nào. Hãy tạo lớp học hoặc gắn lớp có sẵn để tổng hợp danh sách học sinh."
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="small"
            type={statusFilter === 'all' ? 'primary' : 'default'}
            onClick={() => setStatusFilter('all')}
          >
            Tất cả ({counts.all})
          </Button>
          <Button
            size="small"
            type={statusFilter === 'active' ? 'primary' : 'default'}
            style={
              statusFilter !== 'active'
                ? { borderColor: '#b7eb8f', color: '#389e0d', background: '#f6ffed' }
                : undefined
            }
            onClick={() => setStatusFilter('active')}
          >
            Đang theo học ({counts.active})
          </Button>
          <Button
            size="small"
            type={statusFilter === 'new' ? 'primary' : 'default'}
            style={
              statusFilter !== 'new'
                ? { borderColor: '#91caff', color: '#1677ff', background: '#e6f4ff' }
                : undefined
            }
            onClick={() => setStatusFilter('new')}
          >
            Mới tham gia ({counts.new})
          </Button>
          <Button
            size="small"
            type={statusFilter === 'left' ? 'primary' : 'default'}
            style={
              statusFilter !== 'left'
                ? { borderColor: '#ffa39e', color: '#cf1322', background: '#fff1f0' }
                : undefined
            }
            onClick={() => setStatusFilter('left')}
          >
            Đã nghỉ ({counts.left})
          </Button>
        </div>

        <Input
          allowClear
          size="small"
          prefix={<Search size={13} color="#8c8c8c" />}
          placeholder="Tìm tên, username, SĐT..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="w-full sm:w-[220px]"
        />
      </div>

      <Text type="secondary" style={{ fontSize: 12 }}>
        Màu sắc thẻ đợt học thể hiện trạng thái học phí của học sinh trong lớp đó (Xanh lá: Đã đóng • Xanh dương: Miễn giảm • Vàng: Chưa đóng • Xám: Ngưng học). Bấm vào thẻ đợt học để mở nhanh tab học phí của lớp.
      </Text>

      <AdminResponsiveTable
        dataSource={filteredRoster}
        columns={columns}
        rowKey="studentId"
        pagination={{ pageSize: 12, size: 'small' }}
        size="small"
        scroll={{ x: 'max-content' }}
        onRow={(record) => ({
          onClick: () => openStudentModal(record),
          style: { cursor: record.student ? 'pointer' : 'default' },
        })}
      />

      <Modal
        title={`Thông tin học sinh: ${viewingStudent?.name || viewingStudent?.username || ''}`}
        open={Boolean(viewingStudent)}
        onOk={handleSaveStudent}
        onCancel={() => setViewingStudent(null)}
        confirmLoading={savingStudent}
        okText="Lưu"
        cancelText="Đóng"
        okButtonProps={{ icon: <Save size={14} /> }}
        width={560}
        destroyOnHidden
      >
        <Form form={studentEditForm} layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item
              name="name"
              label="Họ và tên"
              rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="grade" label="Lớp (Grade)">
              <Select
                showSearch
                options={gradesData.map((g) => ({ value: g, label: g }))}
              />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item
              name="username"
              label="Tên đăng nhập"
              rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên đăng nhập' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="password"
              label="Mật khẩu"
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
            >
              <Input.Password />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item name="phone" label="SĐT cá nhân">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="parentPhone" label="SĐT phụ huynh">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item name="school" label="Trường đang học">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="address" label="Địa chỉ">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default CourseStudentsPanel;
