module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/src/tests/**/*.test.js'],
  verbose: true,
  clearMocks: true,
  testTimeout: 30000,
  setupFiles: ['dotenv/config'],
};

