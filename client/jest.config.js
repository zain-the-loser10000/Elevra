module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  // The preset only transforms .js/.ts/.tsx
  transform: { '^.+\\.jsx$': 'babel-jest' },
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?@?react-native|react-native-gesture-handler|react-native-linear-gradient|@react-navigation|@react-native-async-storage|@reduxjs/toolkit|immer|react-redux|redux|reselect)',
  ],
};
