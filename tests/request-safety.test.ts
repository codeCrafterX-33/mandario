import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSameOrigin, readBoundedJson, RequestValidationError } from '../lib/request-safety';

test('browser mutations reject foreign and opaque origins', () => {
  for (const origin of ['https://evil.example', 'null']) {
    assert.throws(() => assertSameOrigin(new Request('https://mandario.example/api/learn/progress', {headers: {origin}})), RequestValidationError);
  }
  assert.doesNotThrow(() => assertSameOrigin(new Request('https://mandario.example/api/learn/progress', {headers: {origin: 'https://mandario.example'}})));
  assert.throws(() => assertSameOrigin(new Request('https://mandario.example/api/learn/progress', {headers: {'sec-fetch-site': 'cross-site'}})), RequestValidationError);
});

test('JSON reader bounds actual bytes even without Content-Length', async () => {
  const request = (body: string) => new Request('https://mandario.example', {method: 'POST', body});
  assert.deepEqual(await readBoundedJson(request('{"step":"hello"}')), {step: 'hello'});
  await assert.rejects(readBoundedJson(request('"你好"'), 6), (e: unknown) => e instanceof RequestValidationError && e.status === 413);
  await assert.rejects(readBoundedJson(request('{')), (e: unknown) => e instanceof RequestValidationError && e.status === 400);
});
