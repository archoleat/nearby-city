export default {
  '*': 'prettier --write --ignore-unknown',
  '{src/**/*.ts,specs/**/*.ts,rollup.config.ts}': 'eslint --fix',
};
