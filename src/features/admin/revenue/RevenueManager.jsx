// src/components/admin/Revenue/RevenueManager.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Tabs, Typography, message } from 'antd';
import { ArrowLeft, TrendingUp, RefreshCw } from 'lucide-react';
import dayjs from 'dayjs';
import { getAllClasses } from '@/shared/services/classService';
import { getAllSubjects } from '@/shared/services/subjectService';
import { getAllUsers } from '@/shared/services/userService';
import { getAllPaymentMethods } from '@/shared/services/paymentMethodService';
import RevenueOverviewTab from './RevenueOverviewTab';
import RevenueTuitionTab from './RevenueTuitionTab';
import RevenuePaymentMethodsTab from './RevenuePaymentMethodsTab';

const { Title } = Typography;

const parseFirestoreDate = (val) => {
  if (!val) return null;
  if (typeof val?.toDate === 'function') return dayjs(val.toDate());
  const d = dayjs(val);
  return d.isValid() ? d : null;
};

const RevenueManager = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [classesList, subjectsList, usersList, methodsList] = await Promise.all([
        getAllClasses(),
        getAllSubjects(),
        getAllUsers(),
        getAllPaymentMethods(),
      ]);
      setClasses(classesList);
      setSubjects(subjectsList);
      setUsers(usersList);
      setPaymentMethods(methodsList);
    } catch (error) {
      console.error(error);
      message.error('Không thể tải dữ liệu doanh thu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const teachers = useMemo(() => users.filter((u) => u.role === 'Teacher'), [users]);
  const receivers = useMemo(
    () => users.filter((u) => u.role === 'Admin' || u.role === 'Teacher'),
    [users]
  );

  const usersMap = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      if (u.id) map[u.id] = u;
      if (u.username && !map[u.username]) map[u.username] = u;
    });
    return map;
  }, [users]);

  const subjectsMap = useMemo(() => {
    const map = {};
    subjects.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [subjects]);

  const paymentMethodsMap = useMemo(() => {
    const map = {};
    paymentMethods.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [paymentMethods]);

  // Flatten all student tuition entries across all classes
  const tuitionEntries = useMemo(() => {
    const entries = [];
    classes.forEach((cls) => {
      const records = cls.tuitionRecords || {};
      const studentIdSet = new Set([
        ...(Array.isArray(cls.studentIds) ? cls.studentIds : []),
        ...Object.keys(records),
      ]);
      const subject = subjectsMap[cls.subjectId];
      const teacher = usersMap[cls.teacherId];
      const defaultTuition = Number(cls.defaultTuition) || 0;

      studentIdSet.forEach((studentId) => {
        const student = usersMap[studentId];
        const rec = records[studentId];
        const status = rec?.status || 'unpaid';
        const paidAmount = Number(
          rec?.paidAmount ?? (status === 'paid' ? defaultTuition : 0)
        );
        const paidAt = rec?.paidAt || null;
        const paymentDate =
          parseFirestoreDate(paidAt) ||
          parseFirestoreDate(cls.updatedAt) ||
          parseFirestoreDate(cls.startDate);
        const receiverId = rec?.receiverId || '';
        const receiverUser = receiverId ? usersMap[receiverId] : null;
        const receiverName = receiverUser
          ? receiverUser.name || receiverUser.username || ''
          : rec?.receiverName || '';
        const paymentMethodId = rec?.paymentMethodId || '';
        const paymentMethodObj = paymentMethodId ? paymentMethodsMap[paymentMethodId] : null;
        const paymentMethodName = paymentMethodObj
          ? paymentMethodObj.name || ''
          : rec?.paymentMethodName || '';

        entries.push({
          key: `${cls.id}__${studentId}`,
          classId: cls.id,
          className: cls.name || 'Chưa rõ',
          classStartDate: cls.startDate || '',
          classEndDate: cls.endDate || '',
          defaultTuition,
          subjectId: cls.subjectId || '',
          subjectName: subject?.name || '',
          teacherId: cls.teacherId || '',
          teacherName: teacher ? teacher.name || teacher.username : '',
          studentId,
          studentName: student ? student.name || student.username : studentId,
          studentUsername: student?.username || '',
          studentGrade: student?.grade || '',
          studentData: student || null,
          teacherData: teacher || null,
          status,
          paidAmount,
          paidAt,
          paymentDate,
          receiverId,
          receiverName,
          paymentMethodId,
          paymentMethodName,
          note: rec?.note || '',
        });
      });
    });

    return entries;
  }, [classes, subjectsMap, usersMap, paymentMethodsMap]);

  const tabItems = [
    { key: 'overview', label: 'Tổng quan' },
    { key: 'tuition', label: 'Học phí' },
    { key: 'paymentMethods', label: 'Hình thức thanh toán' },
  ];

  return (
    <div style={{ width: '100%', padding: '20px 24px', background: '#fff', minHeight: '100vh' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
          marginLeft: 108,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
            Admin
          </Button>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={22} color="#13c2c2" /> Doanh thu
          </Title>
        </div>

        <Button
          icon={<RefreshCw size={15} />}
          onClick={fetchData}
          loading={loading}
        >
          Làm mới
        </Button>
      </div>

      {/* Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
        style={{ marginBottom: 16 }}
      />

      {activeTab === 'overview' && (
        <RevenueOverviewTab tuitionEntries={tuitionEntries} loading={loading} />
      )}

      {activeTab === 'tuition' && (
        <RevenueTuitionTab
          tuitionEntries={tuitionEntries}
          classes={classes}
          subjects={subjects}
          teachers={teachers}
          receivers={receivers}
          paymentMethods={paymentMethods}
          users={users}
          usersMap={usersMap}
          subjectsMap={subjectsMap}
          loading={loading}
          onRefresh={fetchData}
        />
      )}

      {activeTab === 'paymentMethods' && (
        <RevenuePaymentMethodsTab
          paymentMethods={paymentMethods}
          loading={loading}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
};

export default RevenueManager;
