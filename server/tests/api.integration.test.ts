import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/index';
import { prisma } from '../src/lib/prisma';
import { escapeCsvCell } from '../src/services/reportGenerator';

let server: http.Server;
let baseUrl: string;

test.before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

test('RFC 4180 CSV escaping handles commas, quotes, and newlines', () => {
  assert.equal(escapeCsvCell('Simple'), 'Simple');
  assert.equal(escapeCsvCell('Web, UI/UX'), '"Web, UI/UX"');
  assert.equal(escapeCsvCell('He said "AI"'), '"He said ""AI"""');
  assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell(null), '');
});

test('Dashboard KPIs dynamically reflect live PostgreSQL mutations (zero hard-coded metrics)', async () => {
  const beforeDash = await (await fetch(`${baseUrl}/dashboard`)).json();
  const initialCount: number = beforeDash.kpis.totalCompetitors;

  const cats = await (await fetch(`${baseUrl}/categories/summary`)).json();
  const industryId = cats.industries[0].id;
  const serviceId = cats.serviceCategories[0].id;
  const techId = cats.technologies[0].id;

  const createRes = await fetch(`${baseUrl}/competitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Integration Test Competitor',
      websiteUrl: 'https://integration-test.example.com',
      industryId,
      location: 'Chennai, India',
      description: 'Created by automated integration test to verify live DB counts.',
      serviceIds: [serviceId],
      technologyIds: [techId],
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.isSampleData, false);

  const afterCreateDash = await (await fetch(`${baseUrl}/dashboard`)).json();
  assert.equal(afterCreateDash.kpis.totalCompetitors, initialCount + 1);
  assert.equal(afterCreateDash.kpis.realCompetitorsCount, beforeDash.kpis.realCompetitorsCount + 1);

  // Filter by isSampleData=false should return the newly created competitor
  const filterRes = await (
    await fetch(`${baseUrl}/competitors?isSampleData=false&search=Integration`)
  ).json();
  assert.equal(filterRes.data.length, 1);
  assert.equal(filterRes.data[0].id, created.id);

  // Delete and verify dashboard count returns to baseline
  const delRes = await fetch(`${baseUrl}/competitors/${created.id}`, { method: 'DELETE' });
  assert.equal(delRes.status, 204);

  const afterDelDash = await (await fetch(`${baseUrl}/dashboard`)).json();
  assert.equal(afterDelDash.kpis.totalCompetitors, initialCount);
});

test('Compare endpoint enforces 2-5 competitors and computes live overlaps', async () => {
  const comps = await (await fetch(`${baseUrl}/competitors?limit=5`)).json();
  assert.ok(comps.data.length >= 2, 'Expected at least 2 seeded competitors');

  // < 2 should return 400
  const oneRes = await fetch(`${baseUrl}/compare?ids=${comps.data[0].id}`);
  assert.equal(oneRes.status, 400);

  // 2 competitors should succeed
  const ids = comps.data.slice(0, 2).map((c: { id: string }) => c.id);
  const twoRes = await fetch(`${baseUrl}/compare?ids=${ids.join(',')}`);
  assert.equal(twoRes.status, 200);
  const payload = await twoRes.json();
  assert.equal(payload.competitors.length, 2);
  assert.ok(Array.isArray(payload.allServices));
  assert.ok(Array.isArray(payload.allTechnologies));
});

test('Report preview, CSV export, and PDF export strictly reflect selected DB records', async () => {
  const comps = await (await fetch(`${baseUrl}/competitors?limit=2`)).json();
  const notes = await (await fetch(`${baseUrl}/research?limit=2`)).json();
  const opps = await (await fetch(`${baseUrl}/opportunities?limit=1`)).json();

  // Empty selection returns 400
  const emptyRes = await fetch(`${baseUrl}/reports/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ competitorIds: [], researchNoteIds: [], opportunityIds: [] }),
  });
  assert.equal(emptyRes.status, 400);

  const selection = {
    title: 'Automated Test Export',
    competitorIds: comps.data.map((c: { id: string }) => c.id),
    researchNoteIds: notes.data.map((n: { id: string }) => n.id),
    opportunityIds: opps.data.map((o: { id: string }) => o.id),
    includeComparison: true,
  };

  const csvRes = await fetch(`${baseUrl}/reports/export/csv`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(selection),
  });
  assert.equal(csvRes.status, 200);
  const csv = await csvRes.text();
  assert.ok(csv.includes('Automated Test Export'));
  assert.ok(csv.includes(comps.data[0].name));

  const pdfRes = await fetch(`${baseUrl}/reports/export/pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(selection),
  });
  assert.equal(pdfRes.status, 200);
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  assert.ok(pdfBuf.subarray(0, 5).toString('ascii').startsWith('%PDF-'));
});

test('an opportunity retains its supporting research after reload', async () => {
  const note = await prisma.researchNote.findFirstOrThrow();
  const url = baseUrl + '/opportunities';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Accessibility audit',
      marketGap: 'Small retailers lack checkout accessibility testing.',
      proposedService: 'Offer a checkout accessibility review.',
      supportingNoteIds: [note.id],
    }),
  });
  assert.equal(response.status, 201);
  const { id } = await response.json();
  try {
    const saved = await (await fetch(url + '/' + id)).json();
    assert.equal(saved.supportingNotes[0].researchNote.id, note.id);
  } finally {
    await prisma.opportunity.delete({ where: { id } });
  }
});
