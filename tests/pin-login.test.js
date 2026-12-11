import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLogin } from '../middleware.js';

const origin = 'https://twodolist.example';
const env = { DEMO_PIN: '0246', DEMO_SESSION_SECRET: 'only-for-this-test' };
const submit = (pin, from = origin) => new Request(origin + '/demo-login', {
  method: 'POST', headers: { origin: from }, body: new URLSearchParams({ pin }),
});

test('PIN alone opens a signed session without a GitHub allowlist', async () => {
  const res = await checkLogin(submit('0246'), env);
  assert.equal(res.status, 303);
  const cookie = res.headers.get('Set-Cookie').split(';')[0];
  assert.equal(await checkLogin(new Request(origin, { headers: { cookie } }), env), undefined);
});

test('an incorrect PIN shows the retry form and does not grant a session', async () => {
  const res = await checkLogin(submit('1234'), env);
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('Set-Cookie'), null);
  assert.match(await res.text(), /role="alert"/);
  assert.equal((await checkLogin(submit('0246', 'https://another.example'), env)).status, 403);
  assert.equal((await checkLogin(new Request(origin + '/api/qnet'), env)).status, 401);
  assert.equal((await checkLogin(submit('0246'), {})).status, 503);
});
