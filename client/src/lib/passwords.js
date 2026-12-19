export function passwordError(value, meeting = false) {
  if (meeting && value === '') return '';
  if (new TextEncoder().encode(value).length > 72) {
    return 'Use at most 72 bytes. Some characters take more than one byte.';
  }
  const count = Array.from(value).length;
  if (meeting) {
    if (value.trim() !== value) return 'Remove spaces at the beginning or end of the passcode.';
    if (count < 6) return 'Use at least 6 characters or leave the passcode empty.';
  } else if (!value.trim() || count < 15) {
    return 'Use at least 15 characters. A phrase of several words works well.';
  }
  return '';
}
