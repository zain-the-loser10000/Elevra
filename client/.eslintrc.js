module.exports = {
  root: true,
  extends: '@react-native',
  // Codegen specs are Flow, which the Babel parser here cannot read.
  ignorePatterns: ['src/native-modules/'],
};
