/**
 * @file account.constant.js
 * @module constants/accountConstant
 * @description The rules for deleting an account and taking it back.
 */

const RECOVERY_DAYS = 30;
const RECOVERY_MS = RECOVERY_DAYS * 24 * 60 * 60 * 1000;

// An approved appeal waits this long, so the real owner has time to stop it.
const RESTORE_WAIT_HOURS = 24;
const RESTORE_WAIT_MS = RESTORE_WAIT_HOURS * 60 * 60 * 1000;
const APPEALS_PER_DAY = 5;
// Decoded sizes. The request as a whole must stay under the host's 4.5 MB.
const ID_IMAGE_MAX_BYTES = 1_200_000;
const SELFIE_VIDEO_MAX_BYTES = 2_000_000;

module.exports = Object.freeze({
  RECOVERY_DAYS,
  RECOVERY_MS,
  RESTORE_WAIT_HOURS,
  RESTORE_WAIT_MS,
  APPEALS_PER_DAY,
  ID_IMAGE_MAX_BYTES,
  SELFIE_VIDEO_MAX_BYTES,
});
