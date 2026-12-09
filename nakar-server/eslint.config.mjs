import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores([
    './types/generated',
    './dist',
    './docs',
    './config',
    './.strapi',
    './test',
    './src-gen',
    '*.js',
  ]),
  {
    extends: [eslint.configs.recommended, tseslint.configs.all],
    languageOptions: {
      parserOptions: {
        project: [
          'tsconfig.eslint.json',
          'tsconfig.configs.json',
          'src/plugins/tsconfig.json',
        ],
      },
    },
    rules: {
      '@typescript-eslint/no-unsafe-type-assertion': ['error'],
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: false,
          allowTypedFunctionExpressions: false,
          allowHigherOrderFunctions: false,
          allowDirectConstAssertionInArrowFunctions: false,
          allowConciseArrowFunctionExpressionsStartingWithVoid: false,
        },
      ],
      '@typescript-eslint/explicit-module-boundary-types': ['error'],
      '@typescript-eslint/strict-boolean-expressions': ['error'],
      '@typescript-eslint/no-empty-function': ['error'],
      '@typescript-eslint/explicit-member-accessibility': ['error'],
      '@typescript-eslint/member-ordering': ['error'],
      '@typescript-eslint/adjacent-overload-signatures': 'off',
      '@typescript-eslint/no-shadow': ['error'],
      '@typescript-eslint/typedef': [
        'error',
        {
          arrayDestructuring: true,
          arrowParameter: true,
          memberVariableDeclaration: true,
          objectDestructuring: true,
          parameter: true,
          propertyDeclaration: true,
          variableDeclaration: true,
          variableDeclarationIgnoreFunction: true,
        },
      ],
      '@typescript-eslint/no-inferrable-types': 'off',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error'],
      'no-restricted-syntax': [
        'error',
        { selector: 'SwitchStatement', message: 'Use TS-Pattern' },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'variableLike', format: ['camelCase'] },
        {
          selector: 'memberLike',
          modifiers: ['private'],
          format: ['camelCase'],
          leadingUnderscore: 'require',
        },
        {
          selector: 'memberLike',
          modifiers: ['protected'],
          format: ['camelCase'],
          leadingUnderscore: 'require',
        },
        {
          selector: 'memberLike',
          modifiers: ['public'],
          format: ['camelCase'],
          leadingUnderscore: 'forbid',
        },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: {
            regex: '^I[A-Z]',
            match: false,
          },
        },
        {
          selector: 'function',
          format: ['camelCase'],
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          name: 'Map',
          message: 'Use SMap.',
        },
        {
          name: 'Set',
          message: 'Use SSet.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          name: '@nestjs/common',
          importNames: ['OnApplicationBootstrap', 'OnApplicationShutdown'],
          message: 'Use OnModuleInit / OnModuleDestroy instead.',
        },
      ],

      'no-restricted-properties': [
        'error',
        {
          property: 'intersection',
          message: 'Use toIntersection instead.',
        },
      ],
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/prefer-nullish-coalescing': 'off',
      'no-unexpected-multiline': 'off',
      '@typescript-eslint/no-magic-numbers': 'off',
      '@typescript-eslint/prefer-readonly-parameter-types': 'off',
      '@typescript-eslint/class-methods-use-this': 'off',
      '@typescript-eslint/max-params': 'off',
      '@typescript-eslint/parameter-properties': 'off',
      '@typescript-eslint/method-signature-style': ['error', 'method'],
      '@typescript-eslint/return-await': ['error', 'always'],
      '@typescript-eslint/consistent-type-imports': ['error'],
      '@typescript-eslint/prefer-destructuring': 'off',
      curly: ['error', 'all'],
      '@typescript-eslint/promise-function-async': 'off',
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          allowForKnownSafeCalls: [
            {
              from: 'package',
              package: 'node:test',
              name: ['describe', 'test'],
            },
          ],
        },
      ],
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off', // activate later
    },
  },
  {
    files: ['eslint.config.mjs'],
    rules: {
      '@typescript-eslint/naming-convention': 'off',
    },
  },
  {
    files: ['**/*.tsx'],
    rules: {
      '@typescript-eslint/naming-convention': 'off',
    },
  },
]);
