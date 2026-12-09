import PDFDocument from 'pdfkit';
import { Prisma } from '@prisma/client';

export type ReportCompetitor = Prisma.CompetitorGetPayload<{
  include: {
    industry: true;
    services: { include: { serviceCategory: true } };
    technologies: { include: { technology: true } };
    _count: { select: { researchNotes: true } };
  };
}>;

export type ReportResearchNote = Prisma.ResearchNoteGetPayload<{
  include: {
    competitor: { select: { id: true, name: true } };
    industry: { select: { id: true, name: true } };
    serviceCategory: { select: { id: true, name: true } };
    trendTag: { select: { id: true, name: true } };
  };
}>;

export type ReportOpportunity = Prisma.OpportunityGetPayload<{
  include: {
    industry: { select: { id: true, name: true } };
    supportingNotes: {
      include: {
        researchNote: { select: { id: true, title: true } };
      };
    };
  };
}>;

export interface ReportBundle {
  title: string;
  generatedAt: string;
  competitors: ReportCompetitor[];
  researchNotes: ReportResearchNote[];
  opportunities: ReportOpportunity[];
  comparisonSummary?: {
    commonServices: string[];
    commonTechnologies: string[];
    unofferedCatalogServices: string[];
  } | null;
  containsSampleData: boolean;
}

/**
 * RFC 4180 compliant CSV cell escaping.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvRow(cells: unknown[]): string {
  return cells.map(escapeCsvCell).join(',');
}

export function generateReportCsv(bundle: ReportBundle): string {
  const lines: string[] = [];

  lines.push(buildCsvRow(['MarketLens Intelligence Export | BASIXERA TECH']));
  lines.push(buildCsvRow(['Report Title', bundle.title]));
  lines.push(buildCsvRow(['Exported At (UTC)', bundle.generatedAt]));
  lines.push(buildCsvRow(['Contains Sample Data', bundle.containsSampleData ? 'Yes' : 'No']));
  lines.push('');

  if (bundle.competitors.length > 0) {
    lines.push(buildCsvRow(['SECTION: COMPETITORS']));
    lines.push(
      buildCsvRow([
        'Name',
        'Industry',
        'Location',
        'Website URL',
        'Services',
        'Technologies',
        'Research Notes Count',
        'Page Title (Extracted)',
        'Meta Description (Extracted)',
        'Sample Data',
      ])
    );

    for (const c of bundle.competitors) {
      lines.push(
        buildCsvRow([
          c.name,
          c.industry.name,
          c.location,
          c.websiteUrl,
          c.services.map((s) => s.serviceCategory.name).join('; '),
          c.technologies.map((t) => t.technology.name).join('; '),
          c._count.researchNotes,
          c.pageTitle ?? '',
          c.metaDescription ?? '',
          c.isSampleData ? 'Sample Data' : 'Verified',
        ])
      );
    }
    lines.push('');
  }

  if (bundle.comparisonSummary) {
    lines.push(buildCsvRow(['SECTION: COMPARISON SUMMARY']));
    lines.push(
      buildCsvRow(['Common Services (Shared by All)', bundle.comparisonSummary.commonServices.join('; ') || 'None'])
    );
    lines.push(
      buildCsvRow([
        'Common Technologies (Shared by All)',
        bundle.comparisonSummary.commonTechnologies.join('; ') || 'None',
      ])
    );
    lines.push(
      buildCsvRow([
        'Service Gaps (Tracked Catalog Not Offered)',
        bundle.comparisonSummary.unofferedCatalogServices.join('; ') || 'None',
      ])
    );
    lines.push('');
  }

  if (bundle.researchNotes.length > 0) {
    lines.push(buildCsvRow(['SECTION: RESEARCH NOTES']));
    lines.push(
      buildCsvRow([
        'Title',
        'Research Date',
        'Competitor',
        'Industry',
        'Service Category',
        'Trend Tag',
        'Findings',
        'Observations',
        'Source URL',
        'Sample Data',
      ])
    );

    for (const n of bundle.researchNotes) {
      lines.push(
        buildCsvRow([
          n.title,
          n.researchDate.toISOString().slice(0, 10),
          n.competitor?.name ?? '',
          n.industry?.name ?? '',
          n.serviceCategory?.name ?? '',
          n.trendTag?.name ?? '',
          n.findings,
          n.observations,
          n.sourceUrl,
          n.isSampleData ? 'Sample Data' : 'Verified',
        ])
      );
    }
    lines.push('');
  }

  if (bundle.opportunities.length > 0) {
    lines.push(buildCsvRow(['SECTION: OPPORTUNITIES']));
    lines.push(
      buildCsvRow([
        'Title',
        'Priority',
        'Status',
        'Industry',
        'Market Gap',
        'Proposed Service',
        'Supporting Research Notes',
        'Sample Data',
      ])
    );

    for (const o of bundle.opportunities) {
      lines.push(
        buildCsvRow([
          o.title,
          o.priority,
          o.status,
          o.industry?.name ?? '',
          o.marketGap,
          o.proposedService,
          o.supportingNotes.map((sn) => sn.researchNote.title).join('; '),
          o.isSampleData ? 'Sample Data' : 'Verified',
        ])
      );
    }
    lines.push('');
  }

  return lines.join('\r\n');
}

export function generateReportPdfBuffer(bundle: ReportBundle): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header banner
    doc.rect(0, 0, doc.page.width, 86).fill('#0f172a');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('MarketLens Intelligence Report', 48, 24);
    doc
      .fillColor('#cbd5e1')
      .font('Helvetica')
      .fontSize(10)
      .text(`BASIXERA TECH  |  ${bundle.title}  |  Exported ${bundle.generatedAt.slice(0, 10)}`, 48, 52);

    doc.moveDown(3);
    doc.fillColor('#0f172a');

    if (bundle.containsSampleData) {
      const boxY = doc.y;
      doc.rect(48, boxY, doc.page.width - 96, 26).fill('#fef3c7');
      doc
        .fillColor('#92400e')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(
          'NOTICE: This report includes labeled Sample Data records (isSampleData = true).',
          58,
          boxY + 8
        );
      doc.y = boxY + 38;
      doc.fillColor('#0f172a');
    }

    // Executive Summary KPI strip
    doc.font('Helvetica-Bold').fontSize(13).text('Executive Summary', 48);
    doc.moveDown(0.4);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#334155')
      .text(
        `Selected Competitors: ${bundle.competitors.length}   |   Research Notes: ${bundle.researchNotes.length}   |   Opportunities: ${bundle.opportunities.length}`
      );
    doc.moveDown(1);

    // Comparison Summary (if applicable)
    if (bundle.comparisonSummary) {
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(13).text('Competitor Comparison Summary');
      doc.moveDown(0.3);
      doc.font('Helvetica').fontSize(10).fillColor('#334155');
      doc.text(`Common Services: ${bundle.comparisonSummary.commonServices.join(', ') || 'None shared by all'}`);
      doc.text(
        `Common Technologies: ${bundle.comparisonSummary.commonTechnologies.join(', ') || 'None shared by all'}`
      );
      doc.text(
        `Catalog Service Gaps: ${bundle.comparisonSummary.unofferedCatalogServices.join(', ') || 'All tracked services covered'}`
      );
      doc.moveDown(1);
    }

    // Competitors section
    if (bundle.competitors.length > 0) {
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(13).text('Competitor Profiles');
      doc.moveDown(0.4);

      for (const c of bundle.competitors) {
        if (doc.y > 700) doc.addPage();
        const badge = c.isSampleData ? ' [Sample Data]' : '';
        doc.fillColor('#1e40af').font('Helvetica-Bold').fontSize(11).text(`${c.name}${badge}`);
        doc
          .fillColor('#475569')
          .font('Helvetica')
          .fontSize(9.5)
          .text(`${c.industry.name}  •  ${c.location}  •  ${c.websiteUrl}`);
        doc.fillColor('#1e293b').fontSize(9.5).text(c.description);
        doc
          .fillColor('#334155')
          .fontSize(9)
          .text(`Services: ${c.services.map((s) => s.serviceCategory.name).join(', ') || 'None'}`);
        doc.text(`Technologies: ${c.technologies.map((t) => t.technology.name).join(', ') || 'None'}`);
        doc.text(`Linked Research Notes: ${c._count.researchNotes}`);
        doc.moveDown(0.7);
      }
    }

    // Research Notes section
    if (bundle.researchNotes.length > 0) {
      if (doc.y > 680) doc.addPage();
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(13).text('Research Findings');
      doc.moveDown(0.4);

      for (const n of bundle.researchNotes) {
        if (doc.y > 700) doc.addPage();
        const badge = n.isSampleData ? ' [Sample Data]' : '';
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10.5).text(`${n.title}${badge}`);
        const metaParts = [
          n.researchDate.toISOString().slice(0, 10),
          n.competitor?.name,
          n.industry?.name,
          n.trendTag?.name,
        ].filter(Boolean);
        doc.fillColor('#64748b').font('Helvetica').fontSize(9).text(metaParts.join('  •  '));
        doc.fillColor('#1e293b').fontSize(9.5).text(`Findings: ${n.findings}`);
        doc.fillColor('#334155').fontSize(9.5).text(`Observations: ${n.observations}`);
        doc.fillColor('#2563eb').fontSize(8.5).text(`Source: ${n.sourceUrl}`);
        doc.moveDown(0.7);
      }
    }

    // Opportunities section
    if (bundle.opportunities.length > 0) {
      if (doc.y > 680) doc.addPage();
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(13).text('Identified Market Opportunities');
      doc.moveDown(0.4);

      for (const o of bundle.opportunities) {
        if (doc.y > 700) doc.addPage();
        const badge = o.isSampleData ? ' [Sample Data]' : '';
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10.5).text(`${o.title}${badge}`);
        doc
          .fillColor('#475569')
          .font('Helvetica')
          .fontSize(9)
          .text(`Priority: ${o.priority}  •  Status: ${o.status}${o.industry ? `  •  ${o.industry.name}` : ''}`);
        doc.fillColor('#1e293b').fontSize(9.5).text(`Market Gap: ${o.marketGap}`);
        doc.fillColor('#334155').fontSize(9.5).text(`Proposed Service: ${o.proposedService}`);
        if (o.supportingNotes.length > 0) {
          doc
            .fillColor('#475569')
            .fontSize(9)
            .text(
              `Supporting Notes: ${o.supportingNotes.map((sn) => sn.researchNote.title).join('; ')}`
            );
        }
        doc.moveDown(0.7);
      }
    }

    doc.end();
  });
}
