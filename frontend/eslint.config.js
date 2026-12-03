export default [
  { ignores: ['dist/**'] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-const-assign': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-imports': 'error',
      'no-redeclare': 'error',
      'no-undef': 'error',
      'no-unreachable': 'error',
      'valid-typeof': 'error',
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      globals: {
        AbortController: 'readonly',
        CustomEvent: 'readonly',
        Event: 'readonly',
        FileReader: 'readonly',
        Headers: 'readonly',
        URLSearchParams: 'readonly',
        alert: 'readonly',
        document: 'readonly',
        fetch: 'readonly',
        localStorage: 'readonly',
        location: 'readonly',
        window: 'readonly',
      },
    },
  },
];
