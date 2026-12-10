
const pluginSecurity = require('eslint-plugin-security');

module.exports = [
    pluginSecurity.configs.recommended,
    {
      rules: {
        'security/detect-child-process': 'error',
        'security/detect-non-literal-fs-filename': 'error',
        'security/detect-eval-with-expression': 'error',
        'security/detect-object-injection': 'warn',
      },
    },

    {
        files: ["seed.js"],
        rules: {
            'security/detect-non-literal-fs-filename': 'warn',
        },
    }
];
