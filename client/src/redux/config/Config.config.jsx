/**
 * @file Config.config.jsx
 * @module redux/config/Config
 * @description Backend connection settings used by the API request helper.
 */

const CONFIG = {
  // 10.0.2.2 is the host machine as seen from the Android emulator.
  // On a real device use the computer's LAN address (e.g. http://192.168.1.10:8000/api/v1).
  // BACKEND_API_URL: 'http://10.0.2.2:8000/api/v1',
  BACKEND_API_URL: 'https://elevra-backend.vercel.app/api/v1',

  // Milliseconds before a request is abandoned.
  REQUEST_TIMEOUT: 15000,

  // The AI endpoints write a whole plan before they answer.
  AI_TIMEOUT: 90000,

  APPEAL_TIMEOUT: 180000,
};

export default CONFIG;
