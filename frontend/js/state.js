const state = {
  loggedInUser: null,
  studentClasses: [],
  teacherClasses: [],
  showingArchivedClasses: false
};

export function getLoggedInUser() {
  return state.loggedInUser;
}

export function setLoggedInUser(user) {
  state.loggedInUser = user;
}

export function clearState() {
  state.loggedInUser = null;
  state.studentClasses = [];
  state.teacherClasses = [];
  state.showingArchivedClasses = false;
}

export function getStudentClasses() {
  return state.studentClasses;
}

export function setStudentClasses(classes) {
  state.studentClasses = classes;
}

export function getTeacherClasses() {
  return state.teacherClasses;
}

export function setTeacherClasses(classes) {
  state.teacherClasses = classes;
}

export function isShowingArchivedClasses() {
  return state.showingArchivedClasses;
}

export function setShowingArchivedClasses(value) {
  state.showingArchivedClasses = value;
}

export function toggleShowingArchivedClasses() {
  state.showingArchivedClasses = !state.showingArchivedClasses;
  return state.showingArchivedClasses;
}
