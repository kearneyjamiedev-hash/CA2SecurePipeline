const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

// Scrypt configuration based on OWASP Password Storage guidelines: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html.
// N = 32768 (2^15) controls the CPU and memory cost of hashing.
// r = 8 controls the block size, and p = 3 controls parallelization.
//These values match OWASP's recommended minimum scrypt configuration.
// maxmem sets a 64 MB memory limit for the operation.
const SCRYPT_SETTINGS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };



async function validateNewPassword(password) {

  // NIST recommends a minimum of 15 characters for password-only login.
  // Count Unicode characters rather than UTF-16 code units.
  // Reference: https://pages.nist.gov/800-63-4/sp800-63b.html
  if (typeof password !== 'string' || [...password].length < 15) {
    return {
      valid: false,
      message: 'Password must contain at least 15 characters.'
    };
  }

  // Allow long passwords and passphrases up to 128 characters.
  if ([...password].length > 128) {
    return {
      valid: false,
      message: 'Password must not exceed 128 characters.'
    };
  }

  // Create a SHA-1 hash only for the compromised-password lookup.
  // Actual password storage still uses salted scrypt.
  const hash = crypto.createHash('sha1')
    .update(password, 'utf8')
    .digest('hex')
    .toUpperCase();

  // Send only the first five characters of the SHA-1 hash.
  // The complete hash and password remain local.
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  try {
    // Query Have I Been Pwned using its k-anonymity range API.
    // Reference: https://haveibeenpwned.com/API/v3#PwnedPasswords
    const response = await fetch(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        headers: { 'Add-Padding': 'true' },
        signal: AbortSignal.timeout(5000)
      }
    );

    if (!response.ok) {
      throw new Error('Password breach check failed');
    }

    const results = await response.text();

    // Compare the locally calculated suffix with the returned hashes.
    // A positive count means the password appears in breach data.
    const compromised = results.split(/\r?\n/).some(line => {
      const [candidate, count] = line.trim().split(':');
      return candidate === suffix && Number(count) > 0;
    });

    if (compromised) {
      return {
        valid: false,
        message: 'This password has appeared in a known data breach. Choose another.'
      };
    }

    return { valid: true, message: null };

  } catch (error) {
    // Do not approve a password if the breach check could not run.
    return {
      valid: false,
      message: 'Unable to check password security. Please try again.'
    };
  }
}


async function passwordHash(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH, SCRYPT_SETTINGS);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}
function passwordHashSync(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH, SCRYPT_SETTINGS);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}
async function passwordVerification(password, stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length === 3 && parts[0] === 'scrypt' &&
      /^[a-f0-9]{32}$/i.test(parts[1]) && /^[a-f0-9]{128}$/i.test(parts[2])) {
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const actual = await scrypt(password, salt, KEY_LENGTH, SCRYPT_SETTINGS);
    return crypto.timingSafeEqual(actual, expected);
  }
  return false;
}
module.exports = {
  hashPassword: passwordHash,
  hashPasswordSync: passwordHashSync,
  verifyPassword: passwordVerification,
  validateNewPassword
};