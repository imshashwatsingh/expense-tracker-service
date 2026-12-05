export default {
  '*.{ts,js}': ['eslint --fix', 'prettier --write'],
  '*.{json,md,yml,yaml}': ['prettier --write'],
  'src/db/schema/**/*.ts': () => ['npm run db:docs'],
  'changelog/**/*.md': () => ['npm run readme:sync'],
};
