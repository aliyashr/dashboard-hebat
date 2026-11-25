const { isPasswordLoginEnabled } = require('../backend/src/modules/auth/auth.controller');

describe('isPasswordLoginEnabled (login hanya Google di production)', () => {
  const saved = { NODE_ENV: process.env.NODE_ENV, PASSWORD_LOGIN_ENABLED: process.env.PASSWORD_LOGIN_ENABLED };
  afterEach(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  test.each([
    ['production tanpa flag', 'production', undefined, false],
    ['production, flag true', 'production', 'true', true],
    ['lokal tanpa flag', 'development', undefined, true],
    ['tes (NODE_ENV=test)', 'test', undefined, true],
    ['lokal, flag false', 'development', 'false', false],
  ])('%s', (_label, nodeEnv, flag, expected) => {
    process.env.NODE_ENV = nodeEnv;
    if (flag === undefined) delete process.env.PASSWORD_LOGIN_ENABLED;
    else process.env.PASSWORD_LOGIN_ENABLED = flag;
    expect(isPasswordLoginEnabled()).toBe(expected);
  });
});
