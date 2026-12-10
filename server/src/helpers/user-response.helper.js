/**
 * @file user-response.helper.js
 * @module helpers/userResponseHelper
 * @description The one user shape the app receives (login, sign-up, profile).
 */

/** Fields formatUser reads; select exactly these when fetching a user for a response. */
const USER_RESPONSE_FIELDS =
  'fullName email profilePicture isEmailVerified isTermCondition subscriptionPlan subscriptionStatus trialExpiresAt';

const formatUser = (user) => ({
  userId: String(user._id),
  fullName: user.fullName,
  email: user.email,
  profilePicture: user.profilePicture ?? null,
  isEmailVerified: Boolean(user.isEmailVerified),
  isTermCondition: Boolean(user.isTermCondition),
  subscriptionPlan: user.subscriptionPlan,
  subscriptionStatus: user.subscriptionStatus,
  trialExpiration: user.trialExpiresAt ?? null,
});

module.exports = { USER_RESPONSE_FIELDS, formatUser };
