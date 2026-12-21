// src/components/admin/ClassManager/ClassStudentsPanel.jsx
import React, { useState, useMemo } from 'react';
import {
  Select,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  Empty,
  Typography,
  message} from 'antd';
import { Plus, Trash2, UserPlus, Save } from 'lucide-react';
import { saveClass } from '@/shared/services/classService';
import { updateUser } from '@/shared/services/userService';
import gradesData from '@/shared/data/grades.json';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const doesStudentMatchClassGrade = (studentGrade, classGrade) => {
  if (!classGrade || classGrade === 'Tự do') return true;
  if (!studentGrade) return false;
  if (studentGrade === classGrade) return true;
  const classNum = classGrade.match(/\d+/)?.[0];
  const studentNum = studentGrade.match(/\d+/)?.[0];
  return Boolean(classNum && studentNum && classNum === studentNum);
};

const ClassStudentsPanel = ({
  selectedClass,
  students = [],
  onRefresh,
  onQuickCreateStudent,
}) => {
  const [studentIdsToAdd, setStudentIdsToAdd] = useState([]);
  const [actionLoading, setActionLoading] = useState(false);

  // Detail & edit modal for clicked student row
  const [viewingStudent, setViewingStudent] = useState(null);
  const [studentEditForm] = Form.useForm();

  const classStudentIds = useMemo(
    () => selectedClass?.studentIds || [],
    [selectedClass]
  );

  const classStudentSet = useMemo(
    () => new Set(classStudentIds),
    [classStudentIds]
  );

  const classStudents = useMemo(
    () => students.filter((s) => classStudentSet.has(s.id)),
    [students, classStudentSet]
  );

  const addableStudentOptions = useMemo(() => {
    return students
      .filter(
        (s) =>
          s.status !== 'inactive' &&
          !classStudentSet.has(s.id) &&
          doesStudentMatchClassGrade(s.grade, selectedClass?.grade)
      )
      .map((s) => ({
        value: s.id,
        label: `${s.name || s.username} (${s.grade || 'N/A'})`,
      }));
  }, [students, classStudentSet, selectedClass?.grade]);

  const handleAddStudentsToClass = async () => {
    if (!selectedClass || studentIdsToAdd.length === 0) return;
    setActionLoading(true);
    try {
      const mergedIds = [...new Set([...classStudentIds, ...studentIdsToAdd])];
      await saveClass({
        ...selectedClass,
        studentIds: mergedIds,
      });
      message.success(`Đã thêm ${studentIdsToAdd.length} học sinh vào lớp`);
      setStudentIdsToAdd([]);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể thêm học sinh vào lớp');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveStudent = async (studentId) => {
    if (!selectedClass) return;
    setActionLoading(true);
    try {
      const nextIds = classStudentIds.filter((id) => id !== studentId);
      await saveClass({
        ...selectedClass,
        studentIds: nextIds,
      });
      message.success('Đã xóa học sinh khỏi lớp');
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể xóa học sinh khỏi lớp');
    } finally {
      setActionLoading(false);
    }
  };

  const openStudentDetail = (record) => {
    setViewingStudent(record);
    studentEditForm.setFieldsValue({
      name: record.name || '',
      username: record.username || '',
      password: record.password || '',
      grade: record.grade || gradesData[0],
      phone: record.phone === 'Chưa rõ' ? '' : (record.phone || ''),
      parentPhone: record.parentPhone === 'Chưa rõ' ? '' : (record.parentPhone || ''),
      school: record.school === 'Chưa rõ' ? '' : (record.school || ''),
      address: record.address === 'Chưa rõ' ? '' : (record.address || ''),
    });
  };

  const handleSaveStudentDetail = async () => {
    if (!viewingStudent) return;
    try {
      const values = await studentEditForm.validateFields();
      setActionLoading(true);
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
      setActionLoading(false);
    }
  };

  const columns = [
    {
      title: 'Học sinh',
      key: 'name',
      render: (_, s) => (
        <div>
          <Text strong>{s.name || s.username}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>@{s.username}</div>
        </div>
      ),
    },
    {
      title: 'Lớp (Grade)',
      dataIndex: 'grade',
      key: 'grade',
      render: (grade) => <Tag color="purple">{grade || 'Chưa rõ'}</Tag>,
    },
    {
      title: 'SĐT cá nhân',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone) => phone || 'Chưa rõ',
    },
    {
      title: 'Xóa',
      key: 'remove',
      width: 64,
      align: 'center',
      render: (_, record) => (
        <Button
          type="text"
          danger
          size="small"
          icon={<Trash2 size={15} />}
          onClick={(e) => {
            e.stopPropagation();
            handleRemoveStudent(record.id);
          }}
          loading={actionLoading}
        />
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Add Students Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
          padding: '10px 12px',
          background: '#fafafa',
          borderRadius: 8,
          border: '1px solid #f0f0f0',
        }}
      >
        <Select
          mode="multiple"
          allowClear
          showSearch
          maxTagCount="responsive"
          placeholder={
            selectedClass?.grade && selectedClass.grade !== 'Tự do'
              ? `Chọn học sinh (${selectedClass.grade})...`
              : 'Chọn học sinh thêm vào lớp...'
          }
          value={studentIdsToAdd}
          onChange={setStudentIdsToAdd}
          optionFilterProp="label"
          options={addableStudentOptions}
          style={{ flex: '1 1 220px' }}
        />
        <Button
          type="primary"
          icon={<Plus size={14} />}
          onClick={handleAddStudentsToClass}
          disabled={studentIdsToAdd.length === 0}
          loading={actionLoading}
        >
          Thêm vào lớp
        </Button>
        <Button icon={<UserPlus size={14} />} onClick={onQuickCreateStudent}>
          Học sinh mới
        </Button>
      </div>

      {classStudents.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Lớp chưa có học sinh nào."
        />
      ) : (
        <AdminResponsiveTable
          dataSource={classStudents}
          columns={columns}
          rowKey="id"
          loading={actionLoading}
          pagination={{ pageSize: 8, size: 'small' }}
          size="small"
          scroll={{ x: 'max-content' }}
          onRow={(record) => ({
            onClick: () => openStudentDetail(record),
            style: { cursor: 'pointer' },
          })}
        />
      )}

      {/* Student Detail & Edit Modal */}
      <Modal
        title={`Thông tin học sinh: ${viewingStudent?.name || viewingStudent?.username || ''}`}
        open={Boolean(viewingStudent)}
        onOk={handleSaveStudentDetail}
        onCancel={() => setViewingStudent(null)}
        confirmLoading={actionLoading}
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

export default ClassStudentsPanel;
