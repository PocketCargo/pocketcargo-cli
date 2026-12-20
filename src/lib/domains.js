import { readTextFile } from './input.js';

export const DOMAIN_CERT_MODES = ['auto', 'http01', 'dns01', 'origin'];

export function normalizeDomainName(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function normalizeDomainCertMode(value) {
  const mode = String(value ?? '').trim().toLowerCase();
  if (!mode) {
    return '';
  }
  if (!DOMAIN_CERT_MODES.includes(mode)) {
    throw new Error('Certificate mode must be auto, http01, dns01, or origin');
  }
  return mode;
}

export async function loadOriginCertificate(certPath, keyPath) {
  const hasCert = Boolean(String(certPath ?? '').trim());
  const hasKey = Boolean(String(keyPath ?? '').trim());
  if (hasCert !== hasKey) {
    throw new Error('Provide both --origin-cert-file and --origin-key-file');
  }
  if (!hasCert) {
    return { cert: '', key: '' };
  }
  const [cert, key] = await Promise.all([
    readTextFile(certPath, 'origin certificate'),
    readTextFile(keyPath, 'origin key')
  ]);
  const trimmedCert = cert.trim();
  const trimmedKey = key.trim();
  if (!trimmedCert || !trimmedKey) {
    throw new Error('Origin certificate and key files must not be empty');
  }
  return { cert: trimmedCert, key: trimmedKey };
}

export function validateCreateDomainOptions({ domain, certMode, hasOriginCert }) {
  const normalizedDomain = normalizeDomainName(domain);
  const normalizedMode = normalizeDomainCertMode(certMode);
  if (!normalizedDomain) {
    if (hasOriginCert) {
      throw new Error('Origin certificate files require --domain');
    }
    if (normalizedMode && normalizedMode !== 'auto') {
      throw new Error('--domain-cert-mode requires --domain');
    }
  } else if (normalizedMode === 'origin' && !hasOriginCert) {
    throw new Error('--domain-cert-mode origin requires --origin-cert-file and --origin-key-file');
  }
  return { domain: normalizedDomain, certMode: normalizedMode };
}
