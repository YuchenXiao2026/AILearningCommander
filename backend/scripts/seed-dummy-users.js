require("../config/env");

const {
  createInvitationCode,
  createUser,
  get,
  initializeDatabase
} = require("../database");

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

async function ensureInvitationCode(code) {
  const existingCode = await get(
    "SELECT invitation_code FROM invitation_codes WHERE invitation_code = ?",
    [code]
  );

  if (existingCode) {
    return code;
  }

  await createInvitationCode({
    invitation_code: code,
    role_category: code.startsWith("TCH") ? "teacher" : "student",
    school: "Dummy School",
    province: "Dummy Province",
    inviter: "Seed Script"
  });

  return code;
}

async function ensureUser(username, role, invitationCodes) {
  const existingUser = await get("SELECT id FROM users WHERE username = ?", [
    username
  ]);

  if (existingUser) {
    return false;
  }

  await createUser({
    username,
    password: username,
    school_name: "Dummy School",
    province: "Dummy Province",
    real_name: username,
    role,
    invitation_code: pickRandom(invitationCodes)
  });

  return true;
}

async function seedDummyUsers() {
  await initializeDatabase();

  const studentInvitationCodes = [];
  for (let index = 1; index <= 10; index += 1) {
    studentInvitationCodes.push(await ensureInvitationCode(`STD${String(index).padStart(2, "0")}`));
  }

  const teacherInvitationCodes = [];
  for (let index = 1; index <= 5; index += 1) {
    teacherInvitationCodes.push(await ensureInvitationCode(`TCH${String(index).padStart(2, "0")}`));
  }

  let createdStudents = 0;
  for (let index = 1; index <= 50; index += 1) {
    if (await ensureUser(`student${index}`, "student", studentInvitationCodes)) {
      createdStudents += 1;
    }
  }

  let createdTeachers = 0;
  for (let index = 1; index <= 5; index += 1) {
    if (await ensureUser(`teacher${index}`, "teacher", teacherInvitationCodes)) {
      createdTeachers += 1;
    }
  }

  console.log(`Student invitation codes ready: ${studentInvitationCodes.length}`);
  console.log(`Teacher invitation codes ready: ${teacherInvitationCodes.length}`);
  console.log(`Dummy students created: ${createdStudents}`);
  console.log(`Dummy teachers created: ${createdTeachers}`);
}

seedDummyUsers().catch((error) => {
  console.error("Unable to seed dummy users:", error.message);
  process.exitCode = 1;
});

