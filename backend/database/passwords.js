const crypto = require("crypto");

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");

    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

function verifyPassword(password, storedPassword) {
  return new Promise((resolve, reject) => {
    const [salt, storedKey] = storedPassword.split(":");

    if (!salt || !storedKey) {
      resolve(false);
      return;
    }

    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      const storedBuffer = Buffer.from(storedKey, "hex");
      resolve(
        storedBuffer.length === derivedKey.length &&
          crypto.timingSafeEqual(storedBuffer, derivedKey)
      );
    });
  });
}

module.exports = {
  hashPassword,
  verifyPassword
};
