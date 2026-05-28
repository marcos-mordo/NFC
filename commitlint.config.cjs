/**
 * Convention Commits — formato esperado:
 *
 *   <type>(<scope>): <subject>
 *
 * Ejemplos:
 *   feat(auth): add OAuth Apple sign-in
 *   fix(balances): correct optimistic lock conflict message
 *   docs(deploy): add AWS Secrets Manager section
 *   chore(deps): bump prisma to 6.2.1
 *
 * Permite romper la regla con `[skip-ci]` o commits de merge.
 */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'subject-max-length': [2, 'always', 100],
    'subject-case': [0],
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'docs',
        'style',
        'refactor',
        'perf',
        'test',
        'chore',
        'ci',
        'build',
        'revert',
      ],
    ],
    'scope-enum': [
      1,
      'always',
      [
        'backend',
        'admin',
        'mobile',
        'validator',
        'infra',
        'docs',
        'deps',
        'auth',
        'cards',
        'balances',
        'recharges',
        'trips',
        'validators',
        'alerts',
        'incidents',
        'bonuses',
        'rgpd',
        'security',
        'ci',
        'release',
      ],
    ],
  },
  ignores: [(msg) => msg.includes('[skip-ci]') || msg.startsWith('Merge ')],
};
