import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/shared/services/firebase-config';
import { createCollectionService } from '@/shared/services/createCollectionService';
import { itemMatchesDynamicTag } from '@/shared/services/tagService';

const COLLECTION_NAME = 'quizzes';

const service = createCollectionService({
  collectionName: COLLECTION_NAME,
  type: 'quiz',
  label: 'quizzes',
});

export const MODE_LABELS = {
  learn: 'Học',
  practice: 'Thực hành',
};

export const hasLearnData = (record) => {
  const learn = record?.learn ?? record?.modes?.learn;
  if (!learn || typeof learn !== 'object') return false;
  const hasSections = Array.isArray(learn?.theory?.sections) && learn.theory.sections.length > 0;
  const hasStages = Array.isArray(learn?.stages) && learn.stages.length > 0;
  return hasSections || hasStages;
};

export const hasPracticeData = (record) => {
  const practice = record?.practice ?? record?.modes?.practice;
  if (!practice || typeof practice !== 'object') return false;
  if (Array.isArray(practice)) return practice.length > 0;
  if (Array.isArray(practice.questions)) return practice.questions.length > 0;
  return Object.keys(practice).length > 0;
};

export const detectLearningModes = (record) => {
  const hasLearn = hasLearnData(record);
  const hasPractice = hasPracticeData(record);
  const modes = [];
  const missingModes = [];

  if (hasLearn) modes.push('learn');
  else missingModes.push('learn');

  if (hasPractice) modes.push('practice');
  else missingModes.push('practice');

  return { hasLearn, hasPractice, modes, missingModes };
};

export const normalizeLearningPayload = (rawJson) => {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    throw new Error('Dữ liệu JSON phải là một object hợp lệ.');
  }

  const id = typeof rawJson.id === 'string' ? rawJson.id.trim() : '';
  if (!id) {
    throw new Error('File JSON thiếu trường "id" (định danh duy nhất của bài học).');
  }

  const learn = rawJson.learn ?? rawJson.modes?.learn;
  const practice = rawJson.practice ?? rawJson.modes?.practice;
  const learnPresent = hasLearnData({ learn });
  const practicePresent = hasPracticeData({ practice });

  if (!learnPresent && !practicePresent) {
    throw new Error(
      'File JSON phải chứa dữ liệu hợp lệ cho ít nhất một chế độ: "learn" (Học) hoặc "practice" (Thực hành).'
    );
  }

  const metadata = {};
  if (typeof rawJson.title === 'string' && rawJson.title.trim()) {
    metadata.title = rawJson.title.trim();
  }
  if (typeof rawJson.shortTitle === 'string' && rawJson.shortTitle.trim()) {
    metadata.shortTitle = rawJson.shortTitle.trim();
  }
  if (typeof rawJson.description === 'string' && rawJson.description.trim()) {
    metadata.description = rawJson.description.trim();
  }
  if (typeof rawJson.subject === 'string' && rawJson.subject.trim()) {
    metadata.subject = rawJson.subject.trim();
  }
  if (typeof rawJson.subjectKey === 'string' && rawJson.subjectKey.trim()) {
    metadata.subjectKey = rawJson.subjectKey.trim();
  }
  if (typeof rawJson.grade === 'string' && rawJson.grade.trim()) {
    metadata.grade = rawJson.grade.trim();
  }
  if (typeof rawJson.author === 'string' && rawJson.author.trim()) {
    metadata.author = rawJson.author.trim();
  }
  if (typeof rawJson.authorId === 'string' && rawJson.authorId.trim()) {
    metadata.authorId = rawJson.authorId.trim();
  }
  if (Array.isArray(rawJson.tags)) {
    metadata.tags = rawJson.tags.map((t) => String(t).trim()).filter(Boolean);
  }

  const incomingModes = [];
  if (learnPresent) incomingModes.push('learn');
  if (practicePresent) incomingModes.push('practice');

  return {
    id,
    metadata,
    learn: learnPresent ? learn : undefined,
    practice: practicePresent ? practice : undefined,
    hasLearn: learnPresent,
    hasPractice: practicePresent,
    incomingModes,
  };
};

const formatModeNames = (modes) => modes.map((m) => MODE_LABELS[m] || m).join(' & ');

/**
 * Firestore rejects nested arrays (Array<Array<...>>) and `undefined` values.
 * Recursively converts nested arrays into `{ cells: [...] }` objects and strips `undefined`.
 */
const sanitizeForFirestore = (value) => {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (Array.isArray(item)) {
          return { cells: sanitizeForFirestore(item) };
        }
        return sanitizeForFirestore(item);
      })
      .filter((item) => item !== undefined);
  }

  const cleanedObj = {};
  Object.entries(value).forEach(([key, val]) => {
    const cleanedVal = sanitizeForFirestore(val);
    if (cleanedVal !== undefined) {
      cleanedObj[key] = cleanedVal;
    }
  });
  return cleanedObj;
};

/**
 * Smart import for learning lessons supporting dual modes ("learn" & "practice"):
 * - Recognizes whether the file contains both modes or a single mode.
 * - If ID does not exist -> creates a new learning lesson with the provided mode(s).
 * - If ID exists and is missing the mode(s) in the file -> merges ONLY the missing mode(s) without touching existing mode data.
 * - If overwriteExistingModes is true -> updates ONLY the mode(s) present in the file while preserving the untouched mode.
 */
export const importLearningSet = async (rawJson, { overwriteExistingModes = false } = {}) => {
  const normalized = normalizeLearningPayload(rawJson);
  const { id, metadata, learn, practice, incomingModes } = normalized;

  const docRef = doc(db, COLLECTION_NAME, id);
  const docSnap = await getDoc(docRef);
  const now = new Date().toISOString();

  if (!docSnap.exists()) {
    const newDoc = {
      id,
      title: metadata.title || id,
      ...(metadata.shortTitle ? { shortTitle: metadata.shortTitle } : {}),
      ...(metadata.description ? { description: metadata.description } : {}),
      ...(metadata.subject ? { subject: metadata.subject } : {}),
      ...(metadata.subjectKey ? { subjectKey: metadata.subjectKey } : {}),
      ...(metadata.grade ? { grade: metadata.grade } : {}),
      ...(metadata.author ? { author: metadata.author } : {}),
      ...(metadata.authorId ? { authorId: metadata.authorId } : {}),
      tags: metadata.tags || [],
      type: 'quiz',
      ...(learn !== undefined ? { learn } : {}),
      ...(practice !== undefined ? { practice } : {}),
      availableModes: incomingModes,
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(docRef, sanitizeForFirestore(newDoc));
    service.clearCache();

    return {
      success: true,
      action: 'created',
      addedModes: incomingModes,
      updatedModes: [],
      skippedModes: [],
      message: `Tạo mới bài học "${newDoc.title}" (Chế độ: ${formatModeNames(incomingModes)}).`,
    };
  }

  const existing = docSnap.data();
  const existingInfo = detectLearningModes(existing);

  const modesToAdd = incomingModes.filter((m) => !existingInfo.modes.includes(m));
  const modesAlreadyPresent = incomingModes.filter((m) => existingInfo.modes.includes(m));

  if (!overwriteExistingModes && modesToAdd.length === 0) {
    return {
      success: false,
      status: 'already_exists',
      existingModes: existingInfo.modes,
      incomingModes,
      message: `Bài học "${existing.title || id}" đã có sẵn chế độ ${formatModeNames(
        modesAlreadyPresent
      )}. Bật "Ghi đè chế độ đã có" nếu bạn muốn cập nhật lại.`,
    };
  }

  const merged = {
    ...existing,
    id,
    type: 'quiz',
    updatedAt: now,
  };

  // Preserve existing metadata; fill missing fields or update when overwriting
  if (metadata.title && (!existing.title || overwriteExistingModes)) {
    merged.title = metadata.title;
  }
  if (metadata.shortTitle && (!existing.shortTitle || overwriteExistingModes)) {
    merged.shortTitle = metadata.shortTitle;
  }
  if (metadata.description && (!existing.description || overwriteExistingModes)) {
    merged.description = metadata.description;
  }
  if (metadata.subject && (!existing.subject || overwriteExistingModes)) {
    merged.subject = metadata.subject;
  }
  if (metadata.subjectKey && (!existing.subjectKey || overwriteExistingModes)) {
    merged.subjectKey = metadata.subjectKey;
  }
  if (metadata.grade && (!existing.grade || overwriteExistingModes)) {
    merged.grade = metadata.grade;
  }
  if (metadata.author && (!existing.author || overwriteExistingModes)) {
    merged.author = metadata.author;
  }
  if (metadata.authorId && (!existing.authorId || overwriteExistingModes)) {
    merged.authorId = metadata.authorId;
  }
  if (metadata.tags?.length && (!Array.isArray(existing.tags) || existing.tags.length === 0 || overwriteExistingModes)) {
    merged.tags = metadata.tags;
  }

  const appliedModes = overwriteExistingModes ? incomingModes : modesToAdd;
  if (appliedModes.includes('learn') && learn !== undefined) {
    merged.learn = learn;
  }
  if (appliedModes.includes('practice') && practice !== undefined) {
    merged.practice = practice;
  }

  const finalInfo = detectLearningModes(merged);
  merged.availableModes = finalInfo.modes;

  await setDoc(docRef, sanitizeForFirestore(merged));
  service.clearCache();

  if (!overwriteExistingModes) {
    const skippedNote =
      modesAlreadyPresent.length > 0
        ? ` (giữ nguyên ${formatModeNames(modesAlreadyPresent)} đã có)`
        : '';
    return {
      success: true,
      action: 'merged',
      addedModes: modesToAdd,
      updatedModes: [],
      skippedModes: modesAlreadyPresent,
      message: `Đã bổ sung chế độ ${formatModeNames(modesToAdd)} cho "${merged.title || id}"${skippedNote}.`,
    };
  }

  const parts = [];
  if (modesToAdd.length > 0) parts.push(`bổ sung ${formatModeNames(modesToAdd)}`);
  if (modesAlreadyPresent.length > 0) parts.push(`cập nhật ${formatModeNames(modesAlreadyPresent)}`);

  return {
    success: true,
    action: 'updated',
    addedModes: modesToAdd,
    updatedModes: modesAlreadyPresent,
    skippedModes: [],
    message: `Đã ${parts.join(' và ')} cho "${merged.title || id}".`,
  };
};

export const clearLearningCache = service.clearCache;
export const getAllLearnings = service.getAll;
export const getLearningCatalog = service.getCatalog;
export const getLearningsByTag = async (tag, forceRefresh = false) => {
  if (!tag || tag === 'all') {
    return await getAllLearnings(forceRefresh);
  }
  const all = await getAllLearnings(forceRefresh);
  return all.filter((item) => itemMatchesDynamicTag(item, tag));
};
export const getLearningById = service.getById;
export const saveLearningSet = importLearningSet;
export const updateLearningSet = async (id, data) => {
  const modeInfo = detectLearningModes(data);
  return service.update(
    id,
    sanitizeForFirestore({
      ...data,
      availableModes: modeInfo.modes,
      updatedAt: new Date().toISOString(),
    })
  );
};
export const deleteLearningSet = service.remove;
