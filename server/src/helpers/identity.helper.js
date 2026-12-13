/**
 * @file identity.helper.js
 * @module helpers/identityHelper
 * @description Pure rules of a recovery appeal: is the upload what it claims to be, and does what
 * the AI saw prove that this is the account's owner.
 */

const PROBLEMS = {
  blurry_document: 'Your ID photo is blurry. Hold the phone steady and try again.',
  blurry_face: 'Your video is blurry. Hold the phone steady and try again.',
  too_dark: 'It is too dark. Move to a well lit place and try again.',
  glare: 'There is glare on your ID. Tilt it away from the light and try again.',
  document_cropped: 'Fit the whole ID inside the frame and try again.',
  face_not_visible: 'We could not see your face. Look straight at the camera.',
  more_than_one_face: 'Only you should be in the video.',
  face_covered: 'Remove your mask, sunglasses or anything covering your face.',
};

const words = (name) =>
  String(name ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);

// One letter apart, for spellings such as Mohammad and Muhammad.
const near = (a, b) => {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) {
    return false;
  }
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (word, skip) => word.slice(i + skip);
  return (
    rest(a, 1) === rest(b, 1) ||
    rest(a, 1) === rest(b, 0) ||
    rest(a, 0) === rest(b, 1)
  );
};

/** Every word of the account's name must be on the ID, in any order. */
const namesMatch = (accountName, idName) => {
  const onId = words(idName);
  const wanted = words(accountName);
  return (
    wanted.length > 0 &&
    wanted.every((word) => onId.some((other) => near(word, other)))
  );
};

/** The reason to show the user, or null when the appeal passes. */
const rejectionReason = (seen, accountName) => {
  const problem = seen.problems?.find((code) => PROBLEMS[code]);
  if (problem) return PROBLEMS[problem];
  if (!seen.isGovernmentId) {
    return 'Use your CNIC, passport or another government photo ID.';
  }
  if (!seen.isOriginalDocument) {
    return 'Photograph the original ID, not a copy or a screen.';
  }
  if (!seen.isLivePerson) {
    return 'Record a live video of yourself and turn your head slowly.';
  }
  if (seen.faceMatch !== 'match') {
    return 'We could not match your face with the photo on the ID.';
  }
  if (!namesMatch(accountName, seen.nameOnDocument)) {
    return 'The name on the ID does not match the name on this account.';
  }
  return null;
};

const startsWith = (buffer, bytes, at = 0) =>
  bytes.every((byte, i) => buffer[at + i] === byte);

const FILE_TYPES = {
  'image/jpeg': (buffer) => startsWith(buffer, [0xff, 0xd8, 0xff]),
  'image/png': (buffer) => startsWith(buffer, [0x89, 0x50, 0x4e, 0x47]),
  'video/mp4': (buffer) => startsWith(buffer, [0x66, 0x74, 0x79, 0x70], 4),
};

/** The file type of a base64 upload, or null when it is none of `allowed` or is too big. */
const mediaType = (value, allowed, maxBytes) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  if ((value.length * 3) / 4 > maxBytes + 2) return null;
  const head = Buffer.from(value.slice(0, 32), 'base64');
  return allowed.find((type) => FILE_TYPES[type](head)) ?? null;
};

module.exports = { namesMatch, rejectionReason, mediaType };
