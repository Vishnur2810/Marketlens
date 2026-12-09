import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractWebsiteMetadata,
  isBlockedIp,
  parseHtmlMetadata,
} from '../src/services/metadataExtractor';

test('isBlockedIp blocks loopback, private, link-local, CGNAT, and IPv6 local addresses', () => {
  const blocked = [
    '127.0.0.1',
    '127.255.255.254',
    '10.0.0.1',
    '10.255.12.3',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456:789a::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
  ];

  for (const ip of blocked) {
    assert.equal(isBlockedIp(ip), true, `Expected ${ip} to be blocked`);
  }

  const allowed = ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946'];
  for (const ip of allowed) {
    assert.equal(isBlockedIp(ip), false, `Expected public IP ${ip} to be allowed`);
  }
});

test('parseHtmlMetadata extracts title, description, OG fallbacks, and canonical URL', () => {
  const html = `
    <html>
      <head>
        <title>  Acme   Agency  </title>
        <meta name="description" content="Custom web &amp; AI engineering." />
        <meta property="og:title" content="Acme OG Title" />
        <meta property="og:description" content="Acme OG Desc" />
        <link rel="canonical" href="/about" />
      </head>
      <body>Hello</body>
    </html>
  `;
  const parsed = parseHtmlMetadata(html, 'https://acme.example.com/home');
  assert.equal(parsed.pageTitle, 'Acme Agency');
  assert.equal(parsed.metaDescription, 'Custom web & AI engineering.');
  assert.equal(parsed.ogTitle, 'Acme OG Title');
  assert.equal(parsed.canonicalUrl, 'https://acme.example.com/about');

  // OG fallback when <title> and <meta name="description"> are missing
  const ogOnly = `
    <html><head>
      <meta property="og:title" content="OG Fallback Title" />
      <meta property="og:description" content="OG Fallback Description" />
    </head></html>
  `;
  const fallbackParsed = parseHtmlMetadata(ogOnly, 'https://acme.example.com');
  assert.equal(fallbackParsed.pageTitle, 'OG Fallback Title');
  assert.equal(fallbackParsed.metaDescription, 'OG Fallback Description');
});

test('extractWebsiteMetadata rejects invalid URLs, non-HTTP protocols, and SSRF targets', async () => {
  const invalid = await extractWebsiteMetadata('not a valid url');
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, 'INVALID_URL');

  const ftp = await extractWebsiteMetadata('ftp://example.com/file');
  assert.equal(ftp.ok, false);
  if (!ftp.ok) assert.equal(ftp.code, 'UNSUPPORTED_PROTOCOL');

  const creds = await extractWebsiteMetadata('https://user:pass@example.com');
  assert.equal(creds.ok, false);
  if (!creds.ok) assert.equal(creds.code, 'INVALID_URL');

  const local = await extractWebsiteMetadata('http://localhost:4000');
  assert.equal(local.ok, false);
  if (!local.ok) assert.equal(local.code, 'SSRF_BLOCKED');

  const metadataIp = await extractWebsiteMetadata('http://169.254.169.254/latest/meta-data/');
  assert.equal(metadataIp.ok, false);
  if (!metadataIp.ok) assert.equal(metadataIp.code, 'SSRF_BLOCKED');
});

test('extractWebsiteMetadata blocks DNS resolving to private IP and SSRF redirects', async () => {
  const privateDns = await extractWebsiteMetadata('https://internal.example.com', {
    lookupFn: async () => [{ address: '10.0.0.5', family: 4 }],
  });
  assert.equal(privateDns.ok, false);
  if (!privateDns.ok) assert.equal(privateDns.code, 'SSRF_BLOCKED');

  const redirectToLoopback = await extractWebsiteMetadata('https://public.example.com', {
    lookupFn: async (host) =>
      host === 'public.example.com'
        ? [{ address: '93.184.216.34', family: 4 }]
        : [{ address: '127.0.0.1', family: 4 }],
    fetchFn: (async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1/secret' },
      })) as typeof fetch,
  });
  assert.equal(redirectToLoopback.ok, false);
  if (!redirectToLoopback.ok) assert.equal(redirectToLoopback.code, 'SSRF_BLOCKED');
});

test('extractWebsiteMetadata handles HTTP 403/404/429, non-HTML, size limit, and happy path', async () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];

  for (const status of [401, 403, 404, 429]) {
    const res = await extractWebsiteMetadata('https://public.example.com', {
      lookupFn: publicLookup,
      fetchFn: (async () => new Response('Blocked', { status })) as typeof fetch,
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, 'HTTP_ERROR');
      assert.equal(res.upstreamStatus, status);
    }
  }

  const nonHtml = await extractWebsiteMetadata('https://public.example.com/doc.pdf', {
    lookupFn: publicLookup,
    fetchFn: (async () =>
      new Response('%PDF-1.4', {
        status: 200,
        headers: { 'content-type': 'application/pdf' },
      })) as typeof fetch,
  });
  assert.equal(nonHtml.ok, false);
  if (!nonHtml.ok) assert.equal(nonHtml.code, 'UNSUPPORTED_CONTENT_TYPE');

  const tooLarge = await extractWebsiteMetadata('https://public.example.com/huge', {
    lookupFn: publicLookup,
    maxBytes: 100,
    fetchFn: (async () =>
      new Response('x'.repeat(250), {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch,
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.code, 'RESPONSE_TOO_LARGE');

  const ok = await extractWebsiteMetadata('https://public.example.com', {
    lookupFn: publicLookup,
    fetchFn: (async () =>
      new Response(
        '<html><head><title>BASIXERA Peer</title><meta name="description" content="AI & Web Studio"></head></html>',
        { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }
      )) as typeof fetch,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.pageTitle, 'BASIXERA Peer');
    assert.equal(ok.data.metaDescription, 'AI & Web Studio');
  }
});
