export default {
  '*': 'prettier --write --ignore-unknown',
  '{src,specs}/**/*.ts': 'eslint --fix',
};
