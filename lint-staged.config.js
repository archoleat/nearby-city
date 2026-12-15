export default {
  '*': 'prettier --write --ignore-unknown',
  '{src,test}/**/*.ts': 'eslint --fix',
};
