import React, { useState, useMemo } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Tag,
  Tooltip,
  Empty,
} from 'antd';
import {
  Plus,
  FolderPlus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronRight,
  ListPlus,
} from 'lucide-react';
import {
  ROADMAP_NODE_TYPES,
  ROADMAP_NODE_TYPE_MAP,
  ROADMAP_TASK_TYPES,
  ROADMAP_TASK_TYPE_MAP,
  TASK_MODE_LABELS,
  generateRoadmapItemId,
  insertChildNode,
  updateNodeInTree,
  deleteNodeFromTree,
  moveNodeInTree,
  upsertTaskInTree,
  deleteTaskInTree,
  moveTaskInTree,
} from '@/features/roadmaps/utils/roadmapUtils';

const MODE_OPTIONS = Object.entries(TASK_MODE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const EditorBranch = ({
  node,
  depth = 0,
  siblingsCount = 1,
  index = 0,
  expandedIds,
  onToggleExpand,
  onAddChildNode,
  onEditNode,
  onDeleteNode,
  onMoveNode,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onMoveTask,
}) => {
  const isExpanded = expandedIds.has(node.id);
  const typeCfg = ROADMAP_NODE_TYPE_MAP[node.nodeType] || ROADMAP_NODE_TYPE_MAP.module;
  const tasks = node.tasks || [];
  const children = node.children || [];

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      style={{ marginLeft: depth > 0 ? 12 : 0 }}
    >
      {/* Node Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50/90 border-b border-slate-100">
        <div
          className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
          onClick={() => onToggleExpand(node.id)}
        >
          <span className="text-slate-400 shrink-0">
            {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </span>
          <Tag
            style={{
              margin: 0,
              color: typeCfg.color,
              backgroundColor: typeCfg.bg,
              borderColor: 'transparent',
              fontWeight: 600,
              fontSize: 11,
            }}
          >
            {node.code || typeCfg.label.split(' ')[0]}
          </Tag>
          <span className="font-semibold text-slate-800 text-sm truncate">{node.title}</span>
          {node.badge && (
            <Tag color="gold" style={{ margin: 0, fontSize: 11 }}>
              {node.badge}
            </Tag>
          )}
          <span className="text-[11px] text-slate-400 shrink-0">
            ({children.length} mục con · {tasks.length} nhiệm vụ)
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Tooltip title="Thêm nhiệm vụ vào mục này">
            <Button
              size="small"
              type="text"
              icon={<ListPlus size={14} className="text-emerald-600" />}
              onClick={() => onAddTask(node.id)}
            />
          </Tooltip>
          <Tooltip title="Thêm mục con bên trong (hỗ trợ đa cấp)">
            <Button
              size="small"
              type="text"
              icon={<FolderPlus size={14} className="text-indigo-600" />}
              onClick={() => onAddChildNode(node.id)}
            />
          </Tooltip>
          <Tooltip title="Sửa mục này">
            <Button
              size="small"
              type="text"
              icon={<Edit2 size={13} />}
              onClick={() => onEditNode(node)}
            />
          </Tooltip>
          <Button
            size="small"
            type="text"
            disabled={index === 0}
            icon={<ArrowUp size={13} />}
            onClick={() => onMoveNode(node.id, -1)}
          />
          <Button
            size="small"
            type="text"
            disabled={index >= siblingsCount - 1}
            icon={<ArrowDown size={13} />}
            onClick={() => onMoveNode(node.id, 1)}
          />
          <Popconfirm
            title="Xóa mục này và toàn bộ phần con bên trong?"
            onConfirm={() => onDeleteNode(node.id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" type="text" danger icon={<Trash2 size={13} />} />
          </Popconfirm>
        </div>
      </div>

      {/* Node Body */}
      {isExpanded && (
        <div className="p-2.5 flex flex-col gap-2">
          {tasks.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {tasks.map((task, tIdx) => {
                const tCfg = ROADMAP_TASK_TYPE_MAP[task.type] || ROADMAP_TASK_TYPE_MAP.flashcard;
                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                      <span className="font-bold text-slate-400">#{tIdx + 1}</span>
                      <Tag
                        style={{
                          margin: 0,
                          color: tCfg.color,
                          backgroundColor: tCfg.bg,
                          borderColor: 'transparent',
                          fontWeight: 600,
                          fontSize: 11,
                        }}
                      >
                        {tCfg.shortLabel}
                      </Tag>
                      <span className="font-semibold text-slate-800">{task.title || task.targetId}</span>
                      {task.targetId && (
                        <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-[11px] text-slate-600">
                          {task.targetId}
                        </code>
                      )}
                      {task.minScore !== null && task.minScore !== undefined && (
                        <Tag color="green" style={{ margin: 0, fontSize: 10 }}>
                          ≥ {task.minScore}%
                        </Tag>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        size="small"
                        type="text"
                        icon={<Edit2 size={12} />}
                        onClick={() => onEditTask(node.id, task)}
                      />
                      <Button
                        size="small"
                        type="text"
                        disabled={tIdx === 0}
                        icon={<ArrowUp size={12} />}
                        onClick={() => onMoveTask(node.id, task.id, -1)}
                      />
                      <Button
                        size="small"
                        type="text"
                        disabled={tIdx >= tasks.length - 1}
                        icon={<ArrowDown size={12} />}
                        onClick={() => onMoveTask(node.id, task.id, 1)}
                      />
                      <Button
                        size="small"
                        type="text"
                        danger
                        icon={<Trash2 size={12} />}
                        onClick={() => onDeleteTask(node.id, task.id)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {children.length > 0 && (
            <div className="flex flex-col gap-2">
              {children.map((child, cIdx) => (
                <EditorBranch
                  key={child.id}
                  node={child}
                  depth={depth + 1}
                  siblingsCount={children.length}
                  index={cIdx}
                  expandedIds={expandedIds}
                  onToggleExpand={onToggleExpand}
                  onAddChildNode={onAddChildNode}
                  onEditNode={onEditNode}
                  onDeleteNode={onDeleteNode}
                  onMoveNode={onMoveNode}
                  onAddTask={onAddTask}
                  onEditTask={onEditTask}
                  onDeleteTask={onDeleteTask}
                  onMoveTask={onMoveTask}
                />
              ))}
            </div>
          )}

          {tasks.length === 0 && children.length === 0 && (
            <div className="text-[11px] text-slate-400 italic px-2 py-1">
              Mục trống — bấm <FolderPlus size={11} className="inline" /> để thêm phần con hoặc{' '}
              <ListPlus size={11} className="inline" /> để thêm nhiệm vụ.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const RoadmapTreeEditor = ({ nodes = [], onChange, catalogOptionsByType = {} }) => {
  const [expandedIds, setExpandedIds] = useState(() => new Set((nodes || []).map((n) => n.id)));

  // Node modal state
  const [nodeModalOpen, setNodeModalOpen] = useState(false);
  const [nodeParentId, setNodeParentId] = useState(null);
  const [editingNode, setEditingNode] = useState(null);
  const [nodeForm] = Form.useForm();

  // Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskNodeId, setTaskNodeId] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm] = Form.useForm();

  const watchedTaskType = Form.useWatch('type', taskForm);

  const availableTargetOptions = useMemo(() => {
    const cfg = ROADMAP_TASK_TYPE_MAP[watchedTaskType];
    if (!cfg?.catalogType) return [];
    const items = catalogOptionsByType[cfg.catalogType] || [];
    return items.map((it) => ({
      value: it.id,
      label: `${it.title || it.id} (${it.id})`,
      title: it.title || it.id,
    }));
  }, [watchedTaskType, catalogOptionsByType]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openAddNode = (parentId = null) => {
    setNodeParentId(parentId);
    setEditingNode(null);
    nodeForm.resetFields();
    nodeForm.setFieldsValue({
      nodeType: parentId ? 'week' : 'phase',
      code: '',
      title: '',
      subtitle: '',
      badge: '',
      description: '',
    });
    setNodeModalOpen(true);
  };

  const openEditNode = (node) => {
    setNodeParentId(null);
    setEditingNode(node);
    nodeForm.setFieldsValue({
      nodeType: node.nodeType || 'module',
      code: node.code || '',
      title: node.title || '',
      subtitle: node.subtitle || '',
      badge: node.badge || '',
      description: node.description || '',
    });
    setNodeModalOpen(true);
  };

  const handleSaveNode = async () => {
    const values = await nodeForm.validateFields();
    if (editingNode) {
      onChange(
        updateNodeInTree(nodes, editingNode.id, {
          ...values,
        })
      );
    } else {
      const newNode = {
        id: generateRoadmapItemId('node'),
        code: (values.code || '').trim(),
        title: values.title.trim(),
        subtitle: (values.subtitle || '').trim(),
        badge: (values.badge || '').trim(),
        description: (values.description || '').trim(),
        nodeType: values.nodeType || 'module',
        tasks: [],
        children: [],
      };
      onChange(insertChildNode(nodes, nodeParentId, newNode));
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (nodeParentId) next.add(nodeParentId);
        next.add(newNode.id);
        return next;
      });
    }
    setNodeModalOpen(false);
  };

  const openAddTask = (nodeId) => {
    setTaskNodeId(nodeId);
    setEditingTask(null);
    taskForm.resetFields();
    taskForm.setFieldsValue({
      type: 'flashcard',
      targetId: '',
      title: '',
      description: '',
      mode: '',
      required: true,
      minScore: 60,
      estimatedMinutes: 15,
    });
    setTaskModalOpen(true);
  };

  const openEditTask = (nodeId, task) => {
    setTaskNodeId(nodeId);
    setEditingTask(task);
    taskForm.setFieldsValue({
      type: task.type || 'flashcard',
      targetId: task.targetId || '',
      title: task.title || '',
      description: task.description || '',
      mode: task.mode || '',
      required: task.required !== false,
      minScore: task.minScore ?? undefined,
      estimatedMinutes: task.estimatedMinutes ?? undefined,
    });
    setTaskModalOpen(true);
  };

  const handleSaveTask = async () => {
    const values = await taskForm.validateFields();
    const taskPayload = {
      id: editingTask?.id || generateRoadmapItemId('task'),
      type: values.type,
      targetId: (values.targetId || '').trim(),
      title: (values.title || '').trim(),
      description: (values.description || '').trim(),
      mode: values.mode || '',
      required: values.required !== false,
      minScore: values.minScore !== undefined && values.minScore !== null ? Number(values.minScore) : null,
      estimatedMinutes:
        values.estimatedMinutes !== undefined && values.estimatedMinutes !== null
          ? Number(values.estimatedMinutes)
          : null,
    };
    onChange(upsertTaskInTree(nodes, taskNodeId, taskPayload));
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(taskNodeId);
      return next;
    });
    setTaskModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-500">
          Cấu trúc cây đa cấp không giới hạn độ sâu — mỗi phần có thể chứa cả nhiệm vụ trực tiếp lẫn các phần con lồng nhau.
        </div>
        <Button type="primary" size="small" icon={<Plus size={14} />} onClick={() => openAddNode(null)}>
          Thêm phần / giai đoạn gốc
        </Button>
      </div>

      {nodes.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Chưa có phần nào trong lộ trình. Bấm 'Thêm phần / giai đoạn gốc' để bắt đầu."
        />
      ) : (
        <div className="flex flex-col gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
          {nodes.map((node, idx) => (
            <EditorBranch
              key={node.id}
              node={node}
              depth={0}
              siblingsCount={nodes.length}
              index={idx}
              expandedIds={expandedIds}
              onToggleExpand={toggleExpand}
              onAddChildNode={openAddNode}
              onEditNode={openEditNode}
              onDeleteNode={(id) => onChange(deleteNodeFromTree(nodes, id))}
              onMoveNode={(id, dir) => onChange(moveNodeInTree(nodes, id, dir))}
              onAddTask={openAddTask}
              onEditTask={openEditTask}
              onDeleteTask={(nId, tId) => onChange(deleteTaskInTree(nodes, nId, tId))}
              onMoveTask={(nId, tId, dir) => onChange(moveTaskInTree(nodes, nId, tId, dir))}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Node Modal */}
      <Modal
        title={editingNode ? 'Chỉnh sửa mục / giai đoạn' : nodeParentId ? 'Thêm mục con' : 'Thêm giai đoạn / phần gốc'}
        open={nodeModalOpen}
        onOk={handleSaveNode}
        onCancel={() => setNodeModalOpen(false)}
        okText="Lưu mục"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={nodeForm} layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item name="nodeType" label="Loại mục" rules={[{ required: true }]}>
              <Select options={ROADMAP_NODE_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
            </Form.Item>
            <Form.Item name="code" label="Mã ngắn (tùy chọn)">
              <Input placeholder="VD: GĐ 1, T1, Buổi 1, Gate 1" />
            </Form.Item>
          </div>
          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[{ required: true, message: 'Vui lòng nhập tiêu đề' }]}
          >
            <Input placeholder="VD: Giai đoạn 1: Hồi phục Nền tảng Sinh tồn" />
          </Form.Item>
          <Form.Item name="subtitle" label="Mô tả ngắn (dòng phụ)">
            <Input placeholder="VD: Tuần 1–4 (16 buổi) • ~480 từ vựng cốt lõi" />
          </Form.Item>
          <Form.Item name="badge" label="Nhãn nổi bật (badge mục tiêu)">
            <Input placeholder="VD: Gate 1: ≥ 4.75 điểm" />
          </Form.Item>
          <Form.Item name="description" label="Ghi chú / hướng dẫn chi tiết">
            <Input.TextArea rows={2} placeholder="Hướng dẫn cho học sinh khi học phần này..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add / Edit Task Modal */}
      <Modal
        title={editingTask ? 'Chỉnh sửa nhiệm vụ' : 'Thêm nhiệm vụ vào mục'}
        open={taskModalOpen}
        onOk={handleSaveTask}
        onCancel={() => setTaskModalOpen(false)}
        okText="Lưu nhiệm vụ"
        cancelText="Hủy"
        width={580}
        destroyOnHidden
      >
        <Form form={taskForm} layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item name="type" label="Loại bài học / nhiệm vụ" rules={[{ required: true }]}>
              <Select options={ROADMAP_TASK_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
            </Form.Item>
            <Form.Item name="mode" label="Chế độ gợi ý (tùy chọn)">
              <Select allowClear placeholder="Chọn chế độ gợi ý" options={MODE_OPTIONS} />
            </Form.Item>
          </div>

          {watchedTaskType !== 'note' && (
            <>
              {availableTargetOptions.length > 0 && (
                <Form.Item label="Chọn nhanh từ kho học liệu hiện có">
                  <Select
                    showSearch
                    allowClear
                    placeholder="Tìm học liệu đã có trên hệ thống..."
                    optionFilterProp="label"
                    options={availableTargetOptions}
                    onChange={(val, opt) => {
                      if (val) {
                        taskForm.setFieldValue('targetId', val);
                        if (!taskForm.getFieldValue('title') && opt?.title) {
                          taskForm.setFieldValue('title', opt.title);
                        }
                      }
                    }}
                  />
                </Form.Item>
              )}
              <Form.Item
                name="targetId"
                label="Mã tài liệu đích (targetId)"
                extra="Có thể nhập sẵn mã file dự kiến chưa xuất bản (hệ thống sẽ hiển thị 'Sắp ra mắt' và tự mở khi có dữ liệu)."
              >
                <Input placeholder="VD: word-thpt-t1-26, practice-thpt-t1-g01, exam-thpt-t1-drill-01" />
              </Form.Item>
            </>
          )}

          <Form.Item
            name="title"
            label="Tên nhiệm vụ hiển thị"
            rules={[{ required: true, message: 'Vui lòng nhập tên nhiệm vụ' }]}
          >
            <Input placeholder="VD: TA THPT T1 - Word Form (Học lý thuyết & Thực hành)" />
          </Form.Item>

          <Form.Item name="description" label="Mô tả / hướng dẫn làm bài">
            <Input.TextArea rows={2} placeholder="VD: Học 20 từ chia nhóm 4 từ + làm kiểm tra ngữ cảnh" />
          </Form.Item>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3">
            <Form.Item name="minScore" label="Điểm đạt (%)">
              <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder="VD: 60" />
            </Form.Item>
            <Form.Item name="estimatedMinutes" label="Thời lượng (phút)">
              <InputNumber min={0} max={300} style={{ width: '100%' }} placeholder="VD: 15" />
            </Form.Item>
            <Form.Item name="required" label="Bắt buộc" valuePropName="checked">
              <Switch checkedChildren="Bắt buộc" unCheckedChildren="Tùy chọn" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default RoadmapTreeEditor;
