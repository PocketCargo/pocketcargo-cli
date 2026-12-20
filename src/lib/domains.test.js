import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadOriginCertificate,
  normalizeDomainCertMode,
  normalizeDomainName,
  validateCreateDomainOptions
} from './domains.js';

test('normalizeDomainName lowercases and trims', () => {
  assert.equal(normalizeDomainName(' App.Example.COM '), 'app.example.com');
});

test('normalizeDomainCertMode validates supported modes', () => {
  assert.equal(normalizeDomainCertMode(' AUTO '), 'auto');
  assert.equal(normalizeDomainCertMode('dns01'), 'dns01');
  assert.equal(normalizeDomainCertMode(''), '');
  assert.throws(() => normalizeDomainCertMode('bogus'), /Certificate mode must be/);
});

test('validateCreateDomainOptions enforces origin certificate rules', () => {
  assert.deepEqual(
    validateCreateDomainOptions({ domain: 'App.Example.com', certMode: 'auto', hasOriginCert: false }),
    { domain: 'app.example.com', certMode: 'auto' }
  );
  assert.throws(
    () => validateCreateDomainOptions({ domain: '', certMode: 'dns01', hasOriginCert: false }),
    /--domain-cert-mode requires --domain/
  );
  assert.throws(
    () => validateCreateDomainOptions({ domain: '', certMode: 'auto', hasOriginCert: true }),
    /Origin certificate files require --domain/
  );
  assert.throws(
    () => validateCreateDomainOptions({ domain: 'app.example.com', certMode: 'origin', hasOriginCert: false }),
    /--domain-cert-mode origin requires/
  );
  assert.deepEqual(
    validateCreateDomainOptions({ domain: 'app.example.com', certMode: 'origin', hasOriginCert: true }),
    { domain: 'app.example.com', certMode: 'origin' }
  );
});

test('loadOriginCertificate requires both files', async () => {
  await assert.rejects(
    () => loadOriginCertificate('/tmp/cert.pem', ''),
    /Provide both --origin-cert-file and --origin-key-file/
  );
  assert.deepEqual(await loadOriginCertificate('', ''), { cert: '', key: '' });
});
