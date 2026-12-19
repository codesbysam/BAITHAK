const { z } = require('zod');

// bcrypt only processes the first 72 UTF-8 bytes. Count Unicode code points for length.
const newPassword = z.string().refine((value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Use at most 72 bytes. Some characters take more than one byte.');

const accountPassword = newPassword.refine(
  (value) => Array.from(value).length >= 15 && value.trim().length > 0,
  'Use at least 15 characters. A phrase of several words works well.'
);

const meetingPasscode = newPassword.refine(
  (value) => value === '' || (value.trim() === value && Array.from(value).length >= 6),
  'Use at least 6 characters with no spaces at either end, or leave the passcode empty.'
);

module.exports = { accountPassword, meetingPasscode };
