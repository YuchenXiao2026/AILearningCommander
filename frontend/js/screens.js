export const screens = {
  auth: document.querySelector("#auth-screen"),
  register: document.querySelector("#register-screen"),
  questMap: document.querySelector("#quest-map-screen"),
  lesson: document.querySelector("#lesson-screen"),
  admin: document.querySelector("#admin-screen"),
  studentClasses: document.querySelector("#student-classes-screen"),
  teacherClasses: document.querySelector("#class-overview-screen")
};

export function showScreen(screen) {
  Object.values(screens).forEach((item) => {
    item.classList.toggle("hidden", item !== screen);
  });
}
