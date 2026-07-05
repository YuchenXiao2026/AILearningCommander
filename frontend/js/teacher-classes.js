import {
  apiRequest,
  sendDeleteRequest,
  sendJsonRequest,
  sendPatchRequest
} from "./api.js";
import { applyTranslations, t } from "./i18n.js";
import { screens, showScreen } from "./screens.js";
import {
  getTeacherClasses,
  isShowingArchivedClasses,
  setShowingArchivedClasses,
  setTeacherClasses,
  toggleShowingArchivedClasses
} from "./state.js";
import { formatLocalDateTime } from "./time.js";

const classForm = document.querySelector("#class-form");
const classMessage = document.querySelector("#class-message");
const classList = document.querySelector("#class-list");
const classDetail = document.querySelector("#class-detail");
const classListTitle = document.querySelector("#class-list-title");
const teacherClassesButton = document.querySelector("#class-overview-button");
const toggleArchivedClassesButton = document.querySelector("#toggle-archived-classes-button");
const teacherTabs = document.querySelectorAll("[data-teacher-tab]");
const teacherTabPanels = document.querySelectorAll("[data-teacher-panel]");

let teacherBatchRows = [];
let teacherBatchPreviewCheckedAt = null;
let teacherBatchPreviewExpiresAt = null;
let teacherBatchExpiryTimer = null;
let currentClassOverview = null;

function cloneTemplate(templateId) {
  const template = document.querySelector(`#${templateId}`);
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error(`Missing template: ${templateId}`);
  }

  const fragment = template.content.cloneNode(true);
  applyTranslations(fragment);
  return fragment;
}

function setClassMessage(message = "") {
  classMessage.textContent = message;
}

function safeLocalDateTime(value, fallback = "") {
  return value ? formatLocalDateTime(value) : fallback;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    });
    reader.addEventListener("error", () => {
      reject(new Error("Unable to read the selected file."));
    });
    reader.readAsDataURL(file);
  });
}

function teacherBatchElements() {
  return {
    fileInput: document.querySelector("#teacher-batch-file"),
    previewButton: document.querySelector("#teacher-batch-preview-button"),
    confirmButton: document.querySelector("#teacher-batch-confirm-button"),
    expiry: document.querySelector("#teacher-batch-expiry"),
    summary: document.querySelector("#teacher-batch-summary"),
    preview: document.querySelector("#teacher-batch-preview")
  };
}

function setTeacherBatchConfirmEnabled(summary) {
  const { confirmButton } = teacherBatchElements();
  const isPreviewFresh = teacherBatchPreviewExpiresAt && Date.now() < teacherBatchPreviewExpiresAt;

  if (!confirmButton) return;

  confirmButton.disabled = !(
    summary &&
    summary.total_count > 0 &&
    summary.valid_count === summary.total_count &&
    summary.error_count === 0 &&
    isPreviewFresh
  );
}

function clearTeacherBatchState() {
  teacherBatchRows = [];
  teacherBatchPreviewCheckedAt = null;
  teacherBatchPreviewExpiresAt = null;

  if (teacherBatchExpiryTimer) {
    clearInterval(teacherBatchExpiryTimer);
    teacherBatchExpiryTimer = null;
  }

  const { expiry } = teacherBatchElements();
  if (expiry) {
    expiry.textContent = "";
  }

  setTeacherBatchConfirmEnabled(null);
}

function renderTeacherBatchSummary(summary) {
  const { summary: summaryElement } = teacherBatchElements();
  if (!summaryElement) return;

  if (!summary) {
    summaryElement.innerHTML = "";
    return;
  }

  summaryElement.innerHTML = `
    <span class="status-pill status-active">${t("teacherClasses.batch.total", { count: summary.total_count || 0 })}</span>
    <span class="status-pill status-active">${t("teacherClasses.batch.validCount", { count: summary.valid_count || 0 })}</span>
    <span class="status-pill ${summary.error_count ? "status-inactive" : "status-active"}">${t("teacherClasses.batch.errorCount", { count: summary.error_count || 0 })}</span>
  `;
}

function renderTeacherBatchRows(rows) {
  const { preview } = teacherBatchElements();
  if (!preview) return;

  if (!rows.length) {
    preview.replaceChildren(cloneTemplate("teacher-batch-preview-empty-template"));
    return;
  }

  const fragment = cloneTemplate("teacher-batch-preview-table-template");
  const tbody = fragment.querySelector("tbody");

  rows.forEach((row) => {
    const rowFragment = cloneTemplate("teacher-batch-preview-row-template");
    const tr = rowFragment.querySelector("tr");

    tr.querySelector('[data-batch-row="row-number"]').textContent = String(row.row_number ?? "");
    tr.querySelector('[data-batch-row="username"]').textContent = row.username || "";
    tr.querySelector('[data-batch-row="real-name"]').textContent = row.real_name || "";
    tr.querySelector('[data-batch-row="school"]').textContent = row.school_name || "";
    tr.querySelector('[data-batch-row="province"]').textContent = row.province || "";

    const statusCell = tr.querySelector('[data-batch-row="status"]');
    statusCell.className = row.is_valid ? "valid-cell" : "error-cell";
    statusCell.textContent = row.is_valid
      ? t("teacherClasses.batch.valid")
      : (row.errors || []).join("; ");

    tbody.appendChild(tr);
  });

  preview.replaceChildren(fragment);
}

function updateTeacherBatchExpiryCountdown(summary) {
  const { expiry } = teacherBatchElements();

  if (!expiry || !teacherBatchPreviewExpiresAt) {
    setTeacherBatchConfirmEnabled(null);
    return;
  }

  const remainingSeconds = Math.max(0, Math.ceil((teacherBatchPreviewExpiresAt - Date.now()) / 1000));
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = String(remainingSeconds % 60).padStart(2, "0");

  if (remainingSeconds <= 0) {
    expiry.textContent = t("teacherClasses.batch.expired");
    setTeacherBatchConfirmEnabled(null);
    return;
  }

  expiry.textContent = t("teacherClasses.batch.countdown", { minutes, seconds });
  setTeacherBatchConfirmEnabled(summary);
}

function startTeacherBatchExpiryCountdown(summary, checkedAt, expiresInSeconds) {
  teacherBatchPreviewCheckedAt = checkedAt;
  teacherBatchPreviewExpiresAt = new Date(checkedAt).getTime() + expiresInSeconds * 1000;

  if (teacherBatchExpiryTimer) {
    clearInterval(teacherBatchExpiryTimer);
  }

  updateTeacherBatchExpiryCountdown(summary);
  teacherBatchExpiryTimer = setInterval(() => {
    updateTeacherBatchExpiryCountdown(summary);
  }, 1000);
}

function resetClassDetail() {
  currentClassOverview = null;
  classDetail.replaceChildren(cloneTemplate("teacher-class-detail-empty-template"));
}

async function runTeacherAction(action, successMessage = "") {
  try {
    await action();
    if (successMessage) {
      setClassMessage(successMessage);
    }
    return true;
  } catch (error) {
    setClassMessage(error.message);
    return false;
  }
}

async function reloadTeacherClassesWithMessage(action, successMessage, { resetDetail = false } = {}) {
  const succeeded = await runTeacherAction(action, successMessage);
  if (!succeeded) return false;

  if (resetDetail) {
    resetClassDetail();
  }

  try {
    await loadTeacherClasses();
    return true;
  } catch (error) {
    setClassMessage(error.message);
    return false;
  }
}

function switchTeacherTab(tabName) {
  teacherTabs.forEach((tab) => {
    const isActive = tab.dataset.teacherTab === tabName;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  teacherTabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.teacherPanel === tabName);
  });
}

function createClassCard(classItem, { isArchived }) {
  const fragment = cloneTemplate("teacher-class-card-template");
  const card = fragment.querySelector(".class-card");

  card.classList.toggle("archived", isArchived);
  card.querySelector('[data-class-card="name"]').textContent = classItem.class_name || "";
  card.querySelector('[data-class-card="location"]').textContent = `${classItem.school || ""}, ${classItem.province || ""}`;
  card.querySelector('[data-class-card="code"]').textContent =
    classItem.class_code || t("teacherClasses.classes.generated");
  card.querySelector('[data-class-card="student-count"]').textContent = String(classItem.student_count ?? 0);

  card.querySelector('[data-view-class]').dataset.viewClass = String(classItem.class_id);

  const archiveButton = card.querySelector('[data-action="archive"]');
  const restoreButton = card.querySelector('[data-action="restore"]');
  const deleteButton = card.querySelector('[data-action="delete"]');

  if (isArchived) {
    archiveButton.remove();
    restoreButton.dataset.restoreClass = String(classItem.class_id);
    deleteButton.dataset.deleteClass = String(classItem.class_id);
  } else {
    restoreButton.remove();
    deleteButton.remove();
    archiveButton.dataset.archiveClass = String(classItem.class_id);
  }

  return fragment;
}

function renderClassList() {
  const visibleClasses = getTeacherClasses().filter((classItem) =>
    isShowingArchivedClasses() ? !classItem.is_active : classItem.is_active
  );

  classListTitle.textContent = isShowingArchivedClasses()
    ? t("teacherClasses.classes.archived")
    : t("teacherClasses.classes.mine");
  toggleArchivedClassesButton.textContent = isShowingArchivedClasses()
    ? t("teacherClasses.actions.viewCurrent")
    : t("teacherClasses.actions.viewArchived");

  if (!visibleClasses.length) {
    const emptyFragment = cloneTemplate("teacher-class-list-empty-template");
    emptyFragment.querySelector('[data-class-list-empty="text"]').textContent = isShowingArchivedClasses()
      ? t("teacherClasses.empty.archivedClasses")
      : t("teacherClasses.empty.activeClasses");
    classList.replaceChildren(emptyFragment);
    return;
  }

  const fragment = document.createDocumentFragment();
  visibleClasses.forEach((classItem) => {
    fragment.appendChild(
      createClassCard(classItem, {
        isArchived: isShowingArchivedClasses()
      })
    );
  });
  classList.replaceChildren(fragment);
}

function renderClassDetail(overview) {
  currentClassOverview = overview;
  const fragment = cloneTemplate("teacher-class-detail-template");
  fragment.querySelector('[data-class-detail="name"]').textContent = overview.class.class_name || "";
  fragment.querySelector('[data-class-detail="code"]').textContent = overview.class.class_code || "";

  const tbody = fragment.querySelector("tbody");
  if ((overview.students || []).length) {
    overview.students.forEach((student) => {
      const rowFragment = cloneTemplate("teacher-class-student-row-template");
      const tr = rowFragment.querySelector("tr");

      tr.querySelector('[data-student-row="username"]').textContent = student.username || "";
      tr.querySelector('[data-student-row="real-name"]').textContent = student.real_name || "";
      tr.querySelector('[data-student-row="touched-count"]').textContent = String(student.touched_lesson_count ?? 0);
      tr.querySelector('[data-student-row="average-progress"]').textContent =
        `${Math.round(student.average_progress_percent || 0)}%`;
      tr.querySelector('[data-student-row="last-opened"]').textContent =
        safeLocalDateTime(student.last_opened_at, t("teacherClasses.detail.notStarted"));

      tbody.appendChild(tr);
    });
  } else {
    tbody.appendChild(cloneTemplate("teacher-class-detail-empty-row-template"));
  }

  classDetail.replaceChildren(fragment);
}

async function loadTeacherClasses() {
  const result = await apiRequest("/api/teacher/classes");
  setTeacherClasses(result.data.classes);
  renderClassList();
}

async function loadClassOverview(classId) {
  const result = await apiRequest(`/api/teacher/classes/${classId}/overview`);
  renderClassDetail(result.data);
}

async function handleClassAction(event) {
  const target = event.target.closest("button");
  if (!target) return;

  const viewClassId = target.dataset.viewClass;
  const archiveClassId = target.dataset.archiveClass;
  const restoreClassId = target.dataset.restoreClass;
  const deleteClassId = target.dataset.deleteClass;

  if (viewClassId) {
    try {
      await loadClassOverview(viewClassId);
    } catch (error) {
      setClassMessage(error.message);
    }
    return;
  }

  if (archiveClassId) {
    if (!window.confirm(t("teacherClasses.classes.confirmArchive"))) return;
    await reloadTeacherClassesWithMessage(
      () => sendPatchRequest(`/api/teacher/classes/${archiveClassId}/archive`, {}),
      t("teacherClasses.classes.archivedMessage"),
      { resetDetail: true }
    );
    return;
  }

  if (restoreClassId) {
    await reloadTeacherClassesWithMessage(
      () => sendPatchRequest(`/api/teacher/classes/${restoreClassId}/restore`, {}),
      t("teacherClasses.classes.restoredMessage")
    );
    return;
  }

  if (deleteClassId) {
    if (!window.confirm(t("teacherClasses.classes.confirmDelete"))) return;
    await reloadTeacherClassesWithMessage(
      () => sendDeleteRequest(`/api/teacher/classes/${deleteClassId}`),
      t("teacherClasses.classes.deletedMessage"),
      { resetDetail: true }
    );
  }
}

async function handleTeacherBatchAction(event) {
  const { fileInput, previewButton, confirmButton } = teacherBatchElements();

  if (event.target === previewButton) {
    setClassMessage("");
    clearTeacherBatchState();

    const file = fileInput.files[0];
    if (!file) {
      setClassMessage(t("teacherClasses.batch.needFile"));
      return;
    }

    try {
      previewButton.disabled = true;
      previewButton.textContent = t("lesson.assistant.thinking");
      const fileBase64 = await readFileAsBase64(file);
      const result = await sendJsonRequest("/api/teacher/batch-students/preview", {
        file_name: file.name,
        file_base64: fileBase64
      });

      teacherBatchRows = result.data.rows;
      renderTeacherBatchSummary(result.data.summary);
      renderTeacherBatchRows(teacherBatchRows);
      startTeacherBatchExpiryCountdown(
        result.data.summary,
        result.data.preview_checked_at,
        result.data.preview_expires_in_seconds
      );

      setClassMessage(
        result.data.summary.error_count > 0
          ? t("teacherClasses.batch.fixAndRetry")
          : t("teacherClasses.batch.ready")
      );
    } catch (error) {
      clearTeacherBatchState();
      renderTeacherBatchSummary(null);
      renderTeacherBatchRows(teacherBatchRows);
      setClassMessage(error.message);
    } finally {
      previewButton.disabled = false;
      previewButton.textContent = t("teacherClasses.actions.preview");
    }
    return;
  }

  if (event.target === confirmButton) {
    setClassMessage("");

    if (!teacherBatchRows.length) {
      setClassMessage(t("teacherClasses.batch.needPreview"));
      return;
    }

    try {
      confirmButton.disabled = true;
      confirmButton.textContent = t("teacherClasses.batch.submitting");
      const result = await sendJsonRequest("/api/teacher/batch-students/confirm", {
        rows: teacherBatchRows,
        preview_checked_at: teacherBatchPreviewCheckedAt
      });

      clearTeacherBatchState();
      fileInput.value = "";
      renderTeacherBatchSummary({
        total_count: result.data.summary.created_count,
        valid_count: result.data.summary.created_count,
        error_count: result.data.summary.failed_count
      });
      renderTeacherBatchRows([]);
      setClassMessage(
        t("teacherClasses.batch.submitted", { count: result.data.summary.created_count })
      );
      await loadTeacherClasses();
    } catch (error) {
      if (error.status === 409) {
        clearTeacherBatchState();
      } else {
        setTeacherBatchConfirmEnabled(null);
      }
      setClassMessage(error.message);
    } finally {
      confirmButton.textContent = t("teacherClasses.actions.submitCreate");
    }
  }
}

export function initTeacherClasses() {
  document.addEventListener("ai:locale-changed", () => {
    renderClassList();
    if (currentClassOverview) {
      renderClassDetail(currentClassOverview);
    } else {
      resetClassDetail();
    }
    renderTeacherBatchSummary(null);
    renderTeacherBatchRows(teacherBatchRows);
  });

  teacherClassesButton.addEventListener("click", async () => {
    setClassMessage("");
    setShowingArchivedClasses(false);
    showScreen(screens.teacherClasses);

    try {
      await loadTeacherClasses();
      resetClassDetail();
    } catch (error) {
      setClassMessage(error.message);
    }
  });

  toggleArchivedClassesButton.addEventListener("click", () => {
    toggleShowingArchivedClasses();
    setClassMessage("");
    resetClassDetail();
    renderClassList();
  });

  teacherTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      switchTeacherTab(tab.dataset.teacherTab);
    });
  });

  classForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setClassMessage("");

    const succeeded = await reloadTeacherClassesWithMessage(
      async () => {
        const result = await sendJsonRequest("/api/teacher/classes", {
          ...Object.fromEntries(new FormData(classForm))
        });
        classForm.reset();
        setClassMessage(t("teacherClasses.classes.createdMessage", {
          code: result.data.class.class_code
        }));
      },
      ""
    );

    if (!succeeded) return;
  });

  classList.addEventListener("click", async (event) => {
    await handleClassAction(event);
  });

  document.querySelector("#teacher-batch-file").addEventListener("change", () => {
    clearTeacherBatchState();
    renderTeacherBatchSummary(null);
    renderTeacherBatchRows(teacherBatchRows);
    setClassMessage("");
  });

  document.querySelector("#teacher-batch-preview-button").addEventListener("click", async (event) => {
    await handleTeacherBatchAction(event);
  });

  document.querySelector("#teacher-batch-confirm-button").addEventListener("click", async (event) => {
    await handleTeacherBatchAction(event);
  });

  resetClassDetail();
  renderTeacherBatchRows([]);
}
