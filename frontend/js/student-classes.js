import {
  apiRequest,
  sendJsonRequest,
  sendPatchRequest
} from "./api.js";
import { escapeHtml } from "./dom.js";
import { t } from "./i18n.js";
import { screens, showScreen } from "./screens.js";
import {
  getStudentClasses,
  setStudentClasses
} from "./state.js";

const studentClassesButton = document.querySelector("#student-classes-button");
const studentClassForm = document.querySelector("#student-class-form");
const studentClassMessage = document.querySelector("#student-class-message");
const studentClassList = document.querySelector("#student-class-list");
const backToEditorFromStudentButton = document.querySelector(
  "#back-to-editor-from-student-button"
);

function safe(value) {
  return escapeHtml(value);
}

function renderStudentClasses() {
  const classes = getStudentClasses();

  if (!classes.length) {
    studentClassList.innerHTML = `<p class="student-empty">${safe(t("studentClasses.empty.noClasses"))}</p>`;
    return;
  }

  studentClassList.innerHTML = classes
    .map(
      (classItem) => `
        <div class="student-class-card">
          <h3>${safe(classItem.class_name)}</h3>
          <p>${safe(classItem.school)}, ${safe(classItem.province)}</p>
          <p>${safe(t("studentClasses.card.teacher", {
            name: classItem.teacher_name || t("studentClasses.card.unassignedTeacher")
          }))}</p>
          <p>${safe(t("studentClasses.card.classCode"))}<span class="class-code">${safe(classItem.class_code)}</span></p>
          <div class="student-class-actions">
            <button class="danger-button" type="button" data-leave-class="${classItem.class_id}">${safe(t("studentClasses.actions.leave"))}</button>
          </div>
        </div>
      `
    )
    .join("");
}

async function loadStudentClasses() {
  const result = await apiRequest("/api/student/classes");
  setStudentClasses(result.data.classes);
  renderStudentClasses();
}

export function initStudentClasses() {
  document.addEventListener("ai:locale-changed", () => {
    renderStudentClasses();
  });

  studentClassesButton.addEventListener("click", async () => {
    studentClassMessage.textContent = "";
    showScreen(screens.studentClasses);

    try {
      await loadStudentClasses();
    } catch (error) {
      studentClassMessage.textContent = error.message;
    }
  });

  backToEditorFromStudentButton.addEventListener("click", () => {
    showScreen(screens.questMap);
  });

  studentClassForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    studentClassMessage.textContent = "";

    try {
      const formData = Object.fromEntries(new FormData(studentClassForm));
      const result = await sendJsonRequest("/api/student/classes/join", {
        class_code: formData.class_code
      });

      studentClassForm.reset();
      studentClassMessage.textContent = t("studentClasses.messages.joined", {
        className: result.data.class.class_name
      });
      await loadStudentClasses();
    } catch (error) {
      studentClassMessage.textContent = error.message;
    }
  });

  studentClassList.addEventListener("click", async (event) => {
    const classId = event.target.dataset.leaveClass;

    if (!classId || !window.confirm(t("studentClasses.messages.confirmLeave"))) {
      return;
    }

    try {
      await sendPatchRequest(`/api/student/classes/${classId}/leave`, {});
      studentClassMessage.textContent = t("studentClasses.messages.left");
      await loadStudentClasses();
    } catch (error) {
      studentClassMessage.textContent = error.message;
    }
  });
}
