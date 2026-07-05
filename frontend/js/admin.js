import {
  apiRequest,
  sendJsonRequest,
  sendPatchRequest
} from "./api.js";
import { applyTranslations, t } from "./i18n.js";
import { screens, showScreen } from "./screens.js";
import {
  formatLocalDateTime,
  formatLocalDateTimeInput,
  localDateTimeInputToUtcTimestamp
} from "./time.js";

const adminPanelButton = document.querySelector("#admin-panel-button");
const backToEditorButton = document.querySelector("#back-to-editor-from-admin-button");
const adminMessage = document.querySelector("#admin-message");
const refreshButton = document.querySelector("#admin-refresh-button");
const adminTabs = document.querySelectorAll("[data-admin-tab]");
const adminTabPanels = document.querySelectorAll("[data-admin-panel]");
const createUserForm = document.querySelector("#admin-create-user-form");
const invitationForm = document.querySelector("#admin-invitation-form");
const createClassForm = document.querySelector("#admin-create-class-form");
const assignMemberForm = document.querySelector("#admin-assign-member-form");
const moveStudentForm = document.querySelector("#admin-move-student-form");
const batchFileInput = document.querySelector("#admin-batch-file");
const batchPreviewButton = document.querySelector("#admin-batch-preview-button");
const batchConfirmButton = document.querySelector("#admin-batch-confirm-button");
const batchExpiry = document.querySelector("#admin-batch-expiry");
const batchSummary = document.querySelector("#admin-batch-summary");
const batchPreview = document.querySelector("#admin-batch-preview");
const userSearchInput = document.querySelector("#admin-user-search");
const userRoleFilter = document.querySelector("#admin-user-role-filter");
const userStatusFilter = document.querySelector("#admin-user-status-filter");
const userList = document.querySelector("#admin-user-list");
const userPagination = document.querySelector("#admin-user-pagination");
const classList = document.querySelector("#admin-class-list");
const invitationList = document.querySelector("#admin-invitation-list");

const USER_PAGE_SIZE = 20;
const USER_ROLES = ["student", "teacher", "admin"];
const INVITATION_ROLES = ["student", "teacher"];

let adminData = {
  users: [],
  classes: [],
  invitationCodes: []
};

let userPage = 1;
let batchRows = [];
let batchPreviewCheckedAt = null;
let batchPreviewExpiresAt = null;
let batchExpiryTimer = null;

function cloneTemplate(templateId) {
  const template = document.querySelector(`#${templateId}`);
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error(`Missing template: ${templateId}`);
  }

  const fragment = template.content.cloneNode(true);
  applyTranslations(fragment);
  return fragment;
}

function setAdminMessage(message = "") {
  adminMessage.textContent = message;
}

function statusPill(isActive) {
  return `<span class="status-pill ${isActive ? "status-active" : "status-inactive"}">${isActive ? "Active" : "Pending"}</span>`;
}

function checkboxValue(form, name) {
  return form.elements[name].checked;
}

function formObject(form) {
  return Object.fromEntries(new FormData(form));
}

function createOption(value, selectedValue) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = value;
  option.selected = value === selectedValue;
  return option;
}

function getFilteredUsers() {
  const query = userSearchInput.value.trim().toLowerCase();
  const role = userRoleFilter.value;
  const status = userStatusFilter.value;

  return adminData.users.filter((user) => {
    const matchesQuery = !query || [
      user.id,
      user.username,
      user.real_name,
      user.role,
      user.school_name,
      user.province,
      user.expired_at
    ]
      .filter((value) => value !== null && value !== undefined)
      .some((value) => String(value).toLowerCase().includes(query));
    const matchesRole = role === "all" || user.role === role;
    const matchesStatus =
      status === "all" ||
      (status === "active" && user.is_active) ||
      (status === "pending" && !user.is_active);

    return matchesQuery && matchesRole && matchesStatus;
  });
}

function renderUserPagination(filteredCount, pageCount) {
  const start = filteredCount ? (userPage - 1) * USER_PAGE_SIZE + 1 : 0;
  const end = Math.min(userPage * USER_PAGE_SIZE, filteredCount);
  const fragment = cloneTemplate("admin-user-pagination-template");

  fragment.querySelector('[data-user-pagination="summary"]').textContent =
    t("admin.users.pagination", { start, end, total: filteredCount });
  fragment.querySelector('[data-user-pagination="page"]').textContent =
    t("admin.users.page", { current: userPage, total: pageCount });
  fragment.querySelector('[data-user-page="prev"]').disabled = userPage <= 1;
  fragment.querySelector('[data-user-page="next"]').disabled = userPage >= pageCount;

  userPagination.replaceChildren(fragment);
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

function renderBatchSummary(summary) {
  if (!summary) {
    batchSummary.innerHTML = "";
    return;
  }

  batchSummary.innerHTML = `
    <span class="status-pill status-active">总数 ${summary.total_count || 0}</span>
    <span class="status-pill status-active">有效 ${summary.valid_count || 0}</span>
    <span class="status-pill ${summary.error_count ? "status-inactive" : "status-active"}">错误 ${summary.error_count || 0}</span>
  `;
}

function renderBatchRows(rows) {
  if (!rows.length) {
    batchPreview.replaceChildren(cloneTemplate("admin-batch-preview-empty-template"));
    return;
  }

  const fragment = cloneTemplate("admin-batch-preview-table-template");
  const tbody = fragment.querySelector("tbody");

  rows.forEach((row) => {
    const rowFragment = cloneTemplate("admin-batch-preview-row-template");
    const tr = rowFragment.querySelector("tr");

    tr.querySelector('[data-batch-row="row-number"]').textContent = String(row.row_number ?? "");
    tr.querySelector('[data-batch-row="username"]').textContent = row.username || "";
    tr.querySelector('[data-batch-row="real-name"]').textContent = row.real_name || "";
    tr.querySelector('[data-batch-row="role"]').textContent = row.role || "";
    tr.querySelector('[data-batch-row="school"]').textContent = row.school_name || "";
    tr.querySelector('[data-batch-row="province"]').textContent = row.province || "";
    tr.querySelector('[data-batch-row="invitation-code"]').textContent = row.invitation_code || "";

    const statusCell = tr.querySelector('[data-batch-row="status"]');
    statusCell.className = row.is_valid ? "valid-cell" : "error-cell";
    statusCell.textContent = row.is_valid ? "可创建" : (row.errors || []).join("；");
    tbody.appendChild(tr);
  });

  batchPreview.replaceChildren(fragment);
}

function setBatchConfirmEnabled(summary) {
  const isPreviewFresh = batchPreviewExpiresAt && Date.now() < batchPreviewExpiresAt;
  batchConfirmButton.disabled = !(
    summary &&
    summary.total_count > 0 &&
    summary.valid_count === summary.total_count &&
    summary.error_count === 0 &&
    isPreviewFresh
  );
}

function clearBatchPreviewState() {
  batchRows = [];
  batchPreviewCheckedAt = null;
  batchPreviewExpiresAt = null;

  if (batchExpiryTimer) {
    clearInterval(batchExpiryTimer);
    batchExpiryTimer = null;
  }

  batchExpiry.textContent = "";
  setBatchConfirmEnabled(null);
}

function updateBatchExpiryCountdown(summary) {
  if (!batchPreviewExpiresAt) {
    batchExpiry.textContent = "";
    setBatchConfirmEnabled(null);
    return;
  }

  const remainingSeconds = Math.max(0, Math.ceil((batchPreviewExpiresAt - Date.now()) / 1000));
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = String(remainingSeconds % 60).padStart(2, "0");

  if (remainingSeconds <= 0) {
    batchExpiry.textContent = "检查结果已过期，请重新点击预览检查。";
    setBatchConfirmEnabled(null);
    return;
  }

  batchExpiry.textContent = `检查结果有效期：${minutes}:${seconds}`;
  setBatchConfirmEnabled(summary);
}

function startBatchExpiryCountdown(summary, checkedAt, expiresInSeconds) {
  batchPreviewCheckedAt = checkedAt;
  batchPreviewExpiresAt = new Date(checkedAt).getTime() + expiresInSeconds * 1000;

  if (batchExpiryTimer) {
    clearInterval(batchExpiryTimer);
  }

  updateBatchExpiryCountdown(summary);
  batchExpiryTimer = setInterval(() => {
    updateBatchExpiryCountdown(summary);
  }, 1000);
}

function createUserRow(user) {
  const rowFragment = cloneTemplate("admin-user-row-template");
  const tr = rowFragment.querySelector("tr");

  tr.dataset.userRow = String(user.id);
  tr.querySelector('[data-user-field="id"]').textContent = String(user.id);
  tr.querySelector('input[name="username"]').value = user.username || "";
  tr.querySelector('input[name="real_name"]').value = user.real_name || "";
  tr.querySelector('input[name="school_name"]').value = user.school_name || "";
  tr.querySelector('input[name="province"]').value = user.province || "";
  tr.querySelector('input[name="expired_at"]').value = formatLocalDateTimeInput(user.expired_at);

  const roleSelect = tr.querySelector('select[name="role"]');
  USER_ROLES.forEach((role) => roleSelect.appendChild(createOption(role, user.role)));

  tr.querySelector('[data-user-field="status"]').innerHTML = statusPill(Boolean(user.is_active));

  const actions = tr.querySelector('[data-user-field="actions"] .actions');
  const saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.dataset.saveUser = String(user.id);
  saveButton.textContent = "Save";
  actions.appendChild(saveButton);

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  if (user.is_active) {
    toggleButton.className = "danger-button";
    toggleButton.dataset.deactivateUser = String(user.id);
    toggleButton.textContent = "Deactivate";
  } else {
    toggleButton.className = "secondary-button";
    toggleButton.dataset.activateUser = String(user.id);
    toggleButton.textContent = "Approve";
  }
  actions.appendChild(toggleButton);

  return tr;
}

function renderUsers() {
  const filteredUsers = getFilteredUsers();
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / USER_PAGE_SIZE));
  userPage = Math.min(userPage, pageCount);
  const pageUsers = filteredUsers.slice((userPage - 1) * USER_PAGE_SIZE, userPage * USER_PAGE_SIZE);

  renderUserPagination(filteredUsers.length, pageCount);

  if (!adminData.users.length) {
    userList.replaceChildren(cloneTemplate("admin-user-list-empty-template"));
    return;
  }

  if (!pageUsers.length) {
    userList.replaceChildren(cloneTemplate("admin-user-list-filter-empty-template"));
    return;
  }

  const fragment = cloneTemplate("admin-user-table-template");
  const tbody = fragment.querySelector("tbody");
  pageUsers.forEach((user) => tbody.appendChild(createUserRow(user)));
  userList.replaceChildren(fragment);
}

function createClassRow(classItem) {
  const rowFragment = cloneTemplate("admin-class-row-template");
  const tr = rowFragment.querySelector("tr");

  tr.dataset.classRow = String(classItem.class_id);
  tr.querySelector('[data-class-field="id"]').textContent = String(classItem.class_id);
  tr.querySelector('input[name="class_name"]').value = classItem.class_name || "";
  tr.querySelector('[data-class-field="code"]').textContent = classItem.class_code || "";
  tr.querySelector('input[name="school"]').value = classItem.school || "";
  tr.querySelector('input[name="province"]').value = classItem.province || "";
  tr.querySelector('input[name="teacher_user_id"]').value = classItem.teacher_user_id || "";
  tr.querySelector('[data-class-field="students"]').textContent = String(classItem.student_count ?? 0);
  tr.querySelector('[data-class-field="status"]').innerHTML = statusPill(Boolean(classItem.is_active));

  const actions = tr.querySelector('[data-class-field="actions"] .actions');
  const saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.dataset.saveClass = String(classItem.class_id);
  saveButton.textContent = "Save";
  actions.appendChild(saveButton);

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  if (classItem.is_active) {
    toggleButton.className = "danger-button";
    toggleButton.dataset.deactivateClass = String(classItem.class_id);
    toggleButton.textContent = "Deactivate";
  } else {
    toggleButton.className = "secondary-button";
    toggleButton.dataset.activateClass = String(classItem.class_id);
    toggleButton.textContent = "Activate";
  }
  actions.appendChild(toggleButton);

  return tr;
}

function renderClasses() {
  if (!adminData.classes.length) {
    classList.replaceChildren(cloneTemplate("admin-class-list-empty-template"));
    return;
  }

  const fragment = cloneTemplate("admin-class-table-template");
  const tbody = fragment.querySelector("tbody");
  adminData.classes.forEach((classItem) => tbody.appendChild(createClassRow(classItem)));
  classList.replaceChildren(fragment);
}

function createInvitationRow(code) {
  const rowFragment = cloneTemplate("admin-invitation-row-template");
  const tr = rowFragment.querySelector("tr");

  tr.dataset.invitationRow = String(code.invitation_code_id);
  tr.querySelector('[data-invitation-field="id"]').textContent = String(code.invitation_code_id);
  tr.querySelector('input[name="invitation_code"]').value = code.invitation_code || "";
  tr.querySelector('input[name="school"]').value = code.school || "";
  tr.querySelector('input[name="province"]').value = code.province || "";
  tr.querySelector('input[name="inviter"]').value = code.inviter || "";
  tr.querySelector('[data-invitation-field="created-at"]').textContent = formatLocalDateTime(code.created_at);

  const roleSelect = tr.querySelector('select[name="role_category"]');
  INVITATION_ROLES.forEach((role) => roleSelect.appendChild(createOption(role, code.role_category)));

  tr.querySelector('[data-invitation-field="actions"] button').dataset.saveInvitation =
    String(code.invitation_code_id);

  return tr;
}

function renderInvitationCodes() {
  if (!adminData.invitationCodes.length) {
    invitationList.replaceChildren(cloneTemplate("admin-invitation-list-empty-template"));
    return;
  }

  const fragment = cloneTemplate("admin-invitation-table-template");
  const tbody = fragment.querySelector("tbody");
  adminData.invitationCodes.forEach((code) => tbody.appendChild(createInvitationRow(code)));
  invitationList.replaceChildren(fragment);
}

function renderAdminData() {
  renderUsers();
  renderClasses();
  renderInvitationCodes();
}

function resetUserPage() {
  userPage = 1;
  renderUsers();
}

async function runAdminAction(action, successMessage = "") {
  try {
    await action();
    if (successMessage) {
      setAdminMessage(successMessage);
    }
    return true;
  } catch (error) {
    setAdminMessage(error.message);
    return false;
  }
}

async function reloadAdminDataWithMessage(action, successMessage) {
  const succeeded = await runAdminAction(action, successMessage);
  if (!succeeded) {
    return false;
  }

  try {
    await loadAdminData();
    return true;
  } catch (error) {
    setAdminMessage(error.message);
    return false;
  }
}

async function submitAdminForm({ event, form, endpoint, buildPayload, successMessage, afterSuccess }) {
  event.preventDefault();
  setAdminMessage("");

  await reloadAdminDataWithMessage(async () => {
    await sendJsonRequest(endpoint, buildPayload());
    form.reset();
    await afterSuccess?.();
  }, successMessage);
}

function switchAdminTab(tabName) {
  adminTabs.forEach((tab) => {
    const isActive = tab.dataset.adminTab === tabName;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  adminTabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.adminPanel === tabName);
  });
}

async function loadAdminData() {
  const [usersResult, classesResult, invitationResult] = await Promise.all([
    apiRequest("/api/admin/users"),
    apiRequest("/api/admin/classes"),
    apiRequest("/api/admin/invitation-codes")
  ]);

  adminData = {
    users: usersResult.data.users,
    classes: classesResult.data.classes,
    invitationCodes: invitationResult.data.invitation_codes
  };
  renderAdminData();
}

function getRowValues(row) {
  const values = {};
  row.querySelectorAll("input, select").forEach((field) => {
    values[field.name] = field.value;
  });
  if (values.expired_at) {
    values.expired_at = localDateTimeInputToUtcTimestamp(values.expired_at);
  }
  return values;
}

async function handleUserAction(event) {
  const target = event.target.closest("button");
  if (!target) return;

  const saveUserId = target.dataset.saveUser;
  const activateUserId = target.dataset.activateUser;
  const deactivateUserId = target.dataset.deactivateUser;
  if (!saveUserId && !activateUserId && !deactivateUserId) return;

  try {
    if (saveUserId) {
      const row = userList.querySelector(`[data-user-row="${saveUserId}"]`);
      await sendPatchRequest(`/api/admin/users/${saveUserId}`, {
        ...getRowValues(row),
        is_active: Boolean(adminData.users.find((user) => String(user.id) === saveUserId)?.is_active)
      });
      adminMessage.textContent = "User updated.";
    }

    if (activateUserId || deactivateUserId) {
      const userId = activateUserId || deactivateUserId;
      await sendPatchRequest(`/api/admin/users/${userId}/active`, {
        is_active: Boolean(activateUserId)
      });
      adminMessage.textContent = activateUserId ? "User approved." : "User deactivated.";
    }

    await loadAdminData();
  } catch (error) {
    adminMessage.textContent = error.message;
  }
}

async function handleClassAction(event) {
  const target = event.target.closest("button");
  if (!target) return;

  const saveClassId = target.dataset.saveClass;
  const activateClassId = target.dataset.activateClass;
  const deactivateClassId = target.dataset.deactivateClass;
  if (!saveClassId && !activateClassId && !deactivateClassId) return;

  try {
    if (saveClassId) {
      const row = classList.querySelector(`[data-class-row="${saveClassId}"]`);
      const currentClass = adminData.classes.find((classItem) => String(classItem.class_id) === saveClassId);
      await sendPatchRequest(`/api/admin/classes/${saveClassId}`, {
        ...getRowValues(row),
        is_active: Boolean(currentClass?.is_active)
      });
      adminMessage.textContent = "Class updated.";
    }

    if (activateClassId || deactivateClassId) {
      const classId = activateClassId || deactivateClassId;
      await sendPatchRequest(`/api/admin/classes/${classId}/active`, {
        is_active: Boolean(activateClassId)
      });
      adminMessage.textContent = activateClassId ? "Class activated." : "Class deactivated.";
    }

    await loadAdminData();
  } catch (error) {
    adminMessage.textContent = error.message;
  }
}

async function handleInvitationAction(event) {
  const target = event.target.closest("button");
  if (!target) return;

  const saveInvitationId = target.dataset.saveInvitation;
  if (!saveInvitationId) return;

  try {
    const row = invitationList.querySelector(`[data-invitation-row="${saveInvitationId}"]`);
    await sendPatchRequest(`/api/admin/invitation-codes/${saveInvitationId}`, getRowValues(row));
    adminMessage.textContent = "Invitation code updated.";
    await loadAdminData();
  } catch (error) {
    adminMessage.textContent = error.message;
  }
}

export function initAdmin() {
  adminPanelButton.addEventListener("click", async () => {
    setAdminMessage("");
    showScreen(screens.admin);

    try {
      await loadAdminData();
    } catch (error) {
      setAdminMessage(error.message);
    }
  });

  backToEditorButton.addEventListener("click", () => {
    showScreen(screens.questMap);
  });

  adminTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      switchAdminTab(tab.dataset.adminTab);
    });
  });

  refreshButton.addEventListener("click", async () => {
    setAdminMessage("");
    try {
      await loadAdminData();
    } catch (error) {
      setAdminMessage(error.message);
    }
  });

  userSearchInput.addEventListener("input", resetUserPage);
  userRoleFilter.addEventListener("change", resetUserPage);
  userStatusFilter.addEventListener("change", resetUserPage);

  document.addEventListener("ai:locale-changed", () => {
    if (
      adminData.users.length ||
      adminData.classes.length ||
      adminData.invitationCodes.length
    ) {
      renderAdminData();
    }
  });

  userPagination.addEventListener("click", (event) => {
    const direction = event.target.closest("button")?.dataset.userPage;
    if (!direction) return;

    const pageCount = Math.max(1, Math.ceil(getFilteredUsers().length / USER_PAGE_SIZE));
    userPage += direction === "next" ? 1 : -1;
    userPage = Math.min(Math.max(userPage, 1), pageCount);
    renderUsers();
  });

  batchFileInput.addEventListener("change", () => {
    clearBatchPreviewState();
    renderBatchSummary(null);
    renderBatchRows(batchRows);
    setAdminMessage("");
  });

  batchPreviewButton.addEventListener("click", async () => {
    setAdminMessage("");
    clearBatchPreviewState();

    const file = batchFileInput.files[0];
    if (!file) {
      setAdminMessage("Please choose an xlsx file first.");
      return;
    }

    try {
      batchPreviewButton.disabled = true;
      batchPreviewButton.textContent = "检查中...";
      const fileBase64 = await readFileAsBase64(file);
      const result = await sendJsonRequest("/api/admin/batch-users/preview", {
        file_name: file.name,
        file_base64: fileBase64
      });
      batchRows = result.data.rows;
      renderBatchSummary(result.data.summary);
      renderBatchRows(batchRows);
      startBatchExpiryCountdown(
        result.data.summary,
        result.data.preview_checked_at,
        result.data.preview_expires_in_seconds
      );
      setAdminMessage(
        result.data.summary.error_count > 0
          ? "Please fix the highlighted rows and upload again."
          : "Batch file is ready to create."
      );
    } catch (error) {
      clearBatchPreviewState();
      renderBatchSummary(null);
      renderBatchRows(batchRows);
      setAdminMessage(error.message);
    } finally {
      batchPreviewButton.disabled = false;
      batchPreviewButton.textContent = "预览检查";
    }
  });

  batchConfirmButton.addEventListener("click", async () => {
    setAdminMessage("");

    if (!batchRows.length) {
      setAdminMessage("Please preview a valid xlsx file first.");
      return;
    }

    try {
      batchConfirmButton.disabled = true;
      batchConfirmButton.textContent = "创建中...";
      const result = await sendJsonRequest("/api/admin/batch-users/confirm", {
        rows: batchRows,
        preview_checked_at: batchPreviewCheckedAt
      });
      clearBatchPreviewState();
      batchFileInput.value = "";
      renderBatchSummary({
        total_count: result.data.summary.created_count,
        valid_count: result.data.summary.created_count,
        error_count: result.data.summary.failed_count
      });
      batchPreview.replaceChildren(cloneTemplate("admin-batch-preview-complete-template"));
      setAdminMessage(`Created ${result.data.summary.created_count} accounts.`);
      await loadAdminData();
    } catch (error) {
      setAdminMessage(error.message);
      if (error.status === 409) {
        clearBatchPreviewState();
      } else {
        setBatchConfirmEnabled(null);
      }
    } finally {
      batchConfirmButton.textContent = "创建账号";
    }
  });

  createUserForm.addEventListener("submit", async (event) => {
    await submitAdminForm({
      event,
      form: createUserForm,
      endpoint: "/api/admin/users",
      buildPayload: () => ({
        ...formObject(createUserForm),
        expired_at: localDateTimeInputToUtcTimestamp(createUserForm.elements.expired_at.value),
        is_active: checkboxValue(createUserForm, "is_active")
      }),
      successMessage: "User created.",
      afterSuccess: async () => {
        createUserForm.elements.invitation_code.value = "ADMIN-CREATED";
        createUserForm.elements.is_active.checked = true;
      }
    });
  });

  invitationForm.addEventListener("submit", async (event) => {
    await submitAdminForm({
      event,
      form: invitationForm,
      endpoint: "/api/admin/invitation-codes",
      buildPayload: () => formObject(invitationForm),
      successMessage: "Invitation code created."
    });
  });

  createClassForm.addEventListener("submit", async (event) => {
    await submitAdminForm({
      event,
      form: createClassForm,
      endpoint: "/api/admin/classes",
      buildPayload: () => formObject(createClassForm),
      successMessage: "Class created."
    });
  });

  assignMemberForm.addEventListener("submit", async (event) => {
    await submitAdminForm({
      event,
      form: assignMemberForm,
      endpoint: `/api/admin/classes/${formObject(assignMemberForm).class_id}/members`,
      buildPayload: () => {
        const values = formObject(assignMemberForm);
        return {
          user_id: values.user_id,
          class_role: values.class_role
        };
      },
      successMessage: "Class member assigned."
    });
  });

  moveStudentForm.addEventListener("submit", async (event) => {
    await submitAdminForm({
      event,
      form: moveStudentForm,
      endpoint: "/api/admin/classes/move-student",
      buildPayload: () => formObject(moveStudentForm),
      successMessage: "Student moved."
    });
  });

  userList.addEventListener("click", handleUserAction);
  classList.addEventListener("click", handleClassAction);
  invitationList.addEventListener("click", handleInvitationAction);

  renderBatchRows([]);
}
