export default {
  '{src/**/*.ts,specs/**/*.ts,rollup.config.ts}': 'eslint --fix',
  '*': 'prettier --write --ignore-unknown',
};
