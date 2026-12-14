// src/components/admin/UserManager/MissionFormModal.jsx
import React, { useState, useEffect } from 'react';
import { Modal, Form, Select, DatePicker, InputNumber, Input, Button } from 'antd';
import dayjs from 'dayjs';

import { getAllFlashcards } from '@/features/practice/flashcards/services/flashcardService';
import { getAllQuizzes } from '@/features/practice/quizzes/services/quizService';
import { getAllPhonetics } from '@/features/practice/phonetics/services/phoneticService';
import { getAllRepairs } from '@/features/practice/repairs/services/repairService';
import { getAllSpeaks } from '@/features/practice/speaking/services/speakService';
import { getAllDefenses } from '@/features/practice/defense/services/defenseService';
import { getAllChemistry } from '@/features/practice/chemistry/quiz/services/chemistryService';
import { getAllChemReactions } from '@/features/practice/chemistry/reactions/services/chemReactionService';

// 1. Map services to dynamically call them
const services = { Flashcard: getAllFlashcards, Quiz: getAllQuizzes, 'Chem Quiz': getAllChemistry, Phonetic: getAllPhonetics, Repair: getAllRepairs, Speak: getAllSpeaks, Defense: getAllDefenses, 'Chem Reaction': getAllChemReactions };
const removeAccents = (str) => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Added `existingMissions` prop to filter out already assigned practices
export default function MissionFormModal({ visible, onCancel, onSave, editingRecord, loading, existingMissions = [] }) {
  const [form] = Form.useForm();
  const [{ data: fetchedData, loading: loadingPractices }, setPractices] = useState({ data: [], loading: false });
  const type = Form.useWatch('type', form);

  // 2. Handle Initialization & Reset
  useEffect(() => {
    if (!visible) return form.resetFields();
    form.setFieldsValue(editingRecord 
      ? { ...editingRecord, startDate: dayjs(editingRecord.startDate), endDate: dayjs(editingRecord.endDate) } 
      : { status: 'Chưa làm', percentage: 0, startDate: dayjs(), endDate: dayjs().add(2, 'day'), targetQuestions: 1, max_coins: 10, earning_coins: 0 });
  }, [visible, editingRecord, form]);

  // 3. Handle Dynamic Fetching
  useEffect(() => {
    if (!visible || !type) return setPractices({ data: [], loading: false });
    setPractices(p => ({ ...p, loading: true }));
    
    // Only reset fields if we are creating a new record or switching types
    if (!editingRecord || editingRecord.type !== type) {
      form.setFieldsValue({ practiceId: null, name: null, totalQuestions: null, targetQuestions: 1, max_coins: 10, earning_coins: 0 });
    }
    
    services[type]?.().then(data => setPractices({ data, loading: false })).catch(() => setPractices({ data: [], loading: false }));
  }, [type, visible, form, editingRecord]);

  // 4. Handle Logic Updates (Target -> Max Coins -> Earning Coins -> Status)
  const handleValuesChange = (changed, all) => {
    const updates = {};

    // 1. If Target Questions changed
    if (changed.targetQuestions !== undefined) {
      const newTarget = changed.targetQuestions;
      const newMaxCoins = newTarget * 10;
      updates.max_coins = newMaxCoins;

      if (editingRecord) {
        // Earning coins remain the same, but capped at the new max_coins just in case target is decreased
        const currentEarned = all.earning_coins || 0;
        const boundedEarned = Math.min(currentEarned, newMaxCoins);
        updates.earning_coins = boundedEarned;
        
        // Calculate the new percentage based on the unchanged earning_coins and the new max_coins
        let newPct = newMaxCoins > 0 ? Math.round((boundedEarned / newMaxCoins) * 100) : 0;
        
        // Ensure percentage stays strictly between 0 and 100
        newPct = Math.max(0, Math.min(100, newPct));
        updates.percentage = newPct;
        
        // Auto-update status based on the new percentage
        if (newPct >= 100) {
          updates.status = 'Đã chinh phục';
        } else if (newPct > 0) {
          updates.status = 'Đang làm';
        } else {
          updates.status = 'Chưa làm';
        }
      } else {
        // For entirely new missions, update earnings based on current percentage
        const currentPct = all.percentage || 0;
        updates.earning_coins = Math.floor((currentPct / 100) * newMaxCoins);
      }
    }

    // 2. If Percentage changed manually
    if (changed.percentage !== undefined) {
      const currentPct = changed.percentage;
      const currentMaxCoins = all.max_coins || 0;
      
      // Calculate earnings based on the manually typed percentage
      updates.earning_coins = Math.floor((currentPct / 100) * currentMaxCoins);

      // Auto-update status when percentage changes
      if (currentPct >= 100) {
        updates.status = 'Đã chinh phục';
      } else if (currentPct > 0) {
        updates.status = 'Đang làm';
      } else {
        updates.status = 'Chưa làm';
      }
    }

    // Apply the dynamically calculated updates to the form fields
    if (Object.keys(updates).length > 0) {
      form.setFieldsValue(updates);
    }
  };

  // Filter fetched data so assigned practices don't show up (unless it's the currently edited one)
  const assignedPracticeIds = existingMissions.map(m => m.practiceId);
  const availablePractices = fetchedData.filter(item => 
    !assignedPracticeIds.includes(item.id) || item.id === editingRecord?.practiceId
  );

  const handlePracticeChange = (val) => {
    const item = availablePractices.find(i => i.id === val);
    if (!item) return;
    const wordStudyingTotal =
      item.type === 'word-studying-mode' && Array.isArray(item.words)
        ? item.words.reduce((sum, g) => sum + (g?.items?.length || g?.words?.length || (Array.isArray(g) ? g.length : 0)), 0)
        : null;
    const total = wordStudyingTotal || item.questions?.length || item.flashcards?.length || item.items?.length || item.words?.length || item.data?.length || item.reactions?.length || 10;
    const defaultTarget = Math.min(10, total);
    
    form.setFieldsValue({ 
      name: item.name || item.title || item.id, 
      totalQuestions: total, 
      targetQuestions: defaultTarget,
      max_coins: defaultTarget * 10,
      earning_coins: 0 // Reset earnings on new practice selection
    });
  };

  // Reusable flex wrapper
  const FlexRow = ({ children }) => <div className="flex flex-col sm:flex-row gap-2.5">{children}</div>;

  return (
    <Modal title={editingRecord ? "Edit Mission" : "Assign Mission"} open={visible} onCancel={onCancel} footer={null}>
      <Form form={form} layout="vertical" onValuesChange={handleValuesChange} onFinish={onSave}>
        <Form.Item name="name" hidden><Input /></Form.Item>

        <FlexRow>
          <Form.Item name="type" label="Mission Type" style={{ flex: 1 }} rules={[{ required: true }]}>
            <Select options={Object.keys(services).map(v => ({ value: v, label: v }))} placeholder="Select type" />
          </Form.Item>
          <Form.Item name="practiceId" label="Practice Source" style={{ flex: 2 }} rules={[{ required: true }]}>
            <Select showSearch placeholder="Select a practice source..." loading={loadingPractices} disabled={!type} onChange={handlePracticeChange}
              options={availablePractices.map(i => ({ label: i.name || i.title || i.id, value: i.id }))}
              filterOption={(inp, opt) => removeAccents(opt?.label).includes(removeAccents(inp))} />
          </Form.Item>
        </FlexRow>

        <FlexRow>
          <Form.Item name="targetQuestions" label="Target Questions" style={{ flex: 1 }} rules={[{ required: true }]}><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="totalQuestions" label="Total (Auto)" style={{ flex: 1 }}><InputNumber disabled style={{ width: '100%' }} /></Form.Item>
        </FlexRow>

        <FlexRow>
          <Form.Item name="max_coins" label="Max Coins Reward" style={{ flex: 1 }}><InputNumber min={0} style={{ width: '100%' }} disabled/></Form.Item>
          <Form.Item name="earning_coins" label="Earned Coins" style={{ flex: 1 }}><InputNumber disabled style={{ width: '100%' }} /></Form.Item>
        </FlexRow>

        <FlexRow>
          <Form.Item name="startDate" label="Start Date" style={{ flex: 1 }}><DatePicker style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="endDate" label="End Date" style={{ flex: 1 }}><DatePicker style={{ width: '100%' }} /></Form.Item>
        </FlexRow>

        <FlexRow>
          <Form.Item name="status" label="Status" style={{ flex: 2 }} rules={[{ required: true }]}>
            <Select options={[{ value: 'Chưa làm' }, { value: 'Đang làm' }, { value: 'Đã chinh phục' }]} />
          </Form.Item>
          <Form.Item name="percentage" label="Progress (%)" style={{ flex: 1 }}><InputNumber min={0} max={100} style={{ width: '100%' }} /></Form.Item>
        </FlexRow>

        <Form.Item name="notes" label="Extra Notes" initialValue="Default instructions...">
          <Input.TextArea rows={2} placeholder="Optional instructions..." />
        </Form.Item>

        <Button type="primary" htmlType="submit" loading={loading} block>
          {editingRecord ? "Update Mission" : "Assign Mission"}
        </Button>
      </Form>
    </Modal>
  );
}