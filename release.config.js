import { defineConfig } from '@archoleat/semantic-release-define-config';

export default defineConfig({
  branches: ['main'],
  plugins: [
    [
      '@semantic-release/commit-analyzer',
      {
        parserOpts: {
          noteKeywords: ['BREAKING CHANGE', 'BREAKING CHANGES'],
        },
        releaseRules: [
          { breaking: true, release: 'major' },
          { release: 'patch', type: 'docs' },
          { release: 'patch', type: 'refactor' },
          { release: 'patch', type: 'revert' },
        ],
      },
    ],
    [
      '@semantic-release/release-notes-generator',
      {
        presetConfig: {
          types: [
            { section: 'Features', type: 'feat' },
            { section: 'Bug Fixes', type: 'fix' },
            { section: 'Code Refactoring', type: 'refactor' },
            { section: 'Performance Improvements', type: 'perf' },
            { section: 'Reverts', type: 'revert' },
            { section: 'Documentation', type: 'docs' },
          ],
        },
        writerOpts: {
          commitsSort: ['subject', 'scope'],
        },
      },
    ],
    '@semantic-release/changelog',
    '@semantic-release/npm',
    ['@semantic-release/git', { assets: ['CHANGELOG.md', 'package.json'] }],
    '@semantic-release/github',
  ],
  preset: 'conventionalcommits',
});
