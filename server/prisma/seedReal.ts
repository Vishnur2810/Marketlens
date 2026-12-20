import 'dotenv/config';
import { PrismaClient, OpportunityPriority, OpportunityStatus } from '@prisma/client';
import { analyzeRealCompanyWebsite } from '../src/services/companyAnalyzer';

const prisma = new PrismaClient();

async function main() {
  console.log('Loading verified real companies and running live public website analysis...');

  const industriesData = [
    { name: 'Digital Product Agencies', description: 'Agencies that build websites, UI/UX design systems, and custom web products.' },
    { name: 'AI & Automation Consultancies', description: 'Consultancies that build LLM workflows, AI agents, and applied ML systems.' },
    { name: 'Enterprise Software Engineering', description: 'Software firms that build cloud platforms, internal tools, and legacy migrations.' },
    { name: 'SaaS Design & Branding Studios', description: 'Design studios focused on SaaS interfaces, design systems, and marketing websites.' },
    { name: 'E-Commerce & Retail Tech', description: 'Engineering firms that build storefronts, checkout flows, and product search.' },
  ];

  const industries: Record<string, string> = {};
  for (const ind of industriesData) {
    const rec = await prisma.industry.upsert({
      where: { name: ind.name },
      update: { isSampleData: false },
      create: { ...ind, isSampleData: false },
    });
    industries[rec.name] = rec.id;
  }

  const servicesData = [
    { name: 'Website Development', description: 'Marketing websites, corporate sites, and headless CMS builds.' },
    { name: 'UI/UX Design', description: 'User research, wireframes, prototypes, and component design systems.' },
    { name: 'Software Development', description: 'Custom web applications, APIs, and full-stack product engineering.' },
    { name: 'AI Solutions', description: 'LLM integrations, RAG pipelines, AI assistants, and workflow automation.' },
    { name: 'Cloud & DevOps', description: 'Cloud architecture, CI/CD pipelines, monitoring, and infrastructure as code.' },
    { name: 'Mobile App Development', description: 'Native and cross-platform iOS and Android apps.' },
  ];

  const services: Record<string, string> = {};
  for (const svc of servicesData) {
    const rec = await prisma.serviceCategory.upsert({
      where: { name: svc.name },
      update: { isSampleData: false },
      create: { ...svc, isSampleData: false },
    });
    services[rec.name] = rec.id;
  }

  const techsData = [
    { name: 'React', category: 'Frontend' },
    { name: 'Next.js', category: 'Frontend' },
    { name: 'TypeScript', category: 'Language' },
    { name: 'Node.js', category: 'Backend' },
    { name: 'Python', category: 'Backend / AI' },
    { name: 'PostgreSQL', category: 'Database' },
    { name: 'OpenAI API', category: 'AI / ML' },
    { name: 'LangChain', category: 'AI / ML' },
    { name: 'AWS', category: 'Cloud' },
    { name: 'Figma', category: 'Design' },
    { name: 'Tailwind CSS', category: 'Frontend' },
    { name: 'Flutter', category: 'Mobile' },
  ];

  const technologies: Record<string, string> = {};
  for (const tech of techsData) {
    const rec = await prisma.technology.upsert({
      where: { name: tech.name },
      update: { isSampleData: false },
      create: { ...tech, isSampleData: false },
    });
    technologies[rec.name] = rec.id;
  }

  const trendsData = [
    { name: 'Generative AI Agents', description: 'Multi-step AI agents connected to internal enterprise tools.' },
    { name: 'Design Systems & Tokens', description: 'Tokenized UI libraries linking Figma components to frontend code.' },
    { name: 'Headless & Edge Web', description: 'Fast marketing and commerce websites built on modern frontend stacks.' },
    { name: 'AI-Assisted Legacy Modernization', description: 'Modernizing older enterprise software with AI tooling and cloud platforms.' },
  ];

  const trends: Record<string, string> = {};
  for (const tr of trendsData) {
    const rec = await prisma.trendTag.upsert({
      where: { name: tr.name },
      update: { isSampleData: false },
      create: { ...tr, isSampleData: false },
    });
    trends[rec.name] = rec.id;
  }

  // Remove old fake sample records so only real companies remain
  await prisma.opportunityResearchNote.deleteMany({ where: { opportunity: { isSampleData: true } } });
  await prisma.opportunity.deleteMany({ where: { isSampleData: true } });
  await prisma.researchNote.deleteMany({ where: { isSampleData: true } });
  await prisma.competitor.deleteMany({ where: { isSampleData: true } });

  const realCompanies = [
    {
      name: 'CONTUS Tech',
      websiteUrl: 'https://www.contus.com/',
      industryName: 'Enterprise Software Engineering',
      location: 'Chennai, Tamil Nadu, India',
      description:
        'Product design and software engineering firm based in Chennai. Builds custom software, AI projects, and digital products for startups and enterprises.',
      serviceNames: ['Software Development', 'UI/UX Design', 'AI Solutions', 'Cloud & DevOps'],
      techNames: ['React', 'Node.js', 'Python', 'AWS', 'Figma'],
      noteTitle: 'CONTUS Tech focuses on AI transformation in Chennai',
      noteFindings:
        'CONTUS Tech markets product design and AI transformation services from offices in Porur, Chennai and Santa Clara. Its target clients include startups and mid-market enterprises.',
      noteObservations:
        'CONTUS Tech competes directly in Chennai. BASIXERA TECH can differentiate with fixed-scope website, UI/UX, and AI packages aimed at smaller teams that want faster delivery.',
      noteSourceUrl: 'https://www.contus.com/',
      trendName: 'AI-Assisted Legacy Modernization',
      primaryService: 'AI Solutions',
    },
    {
      name: 'Simform',
      websiteUrl: 'https://www.simform.com/',
      industryName: 'AI & Automation Consultancies',
      location: 'Orlando, FL, USA & Ahmedabad, India',
      description:
        'Digital product engineering firm offering generative AI, agentic AI workflows, data engineering, cloud migration, and software modernization.',
      serviceNames: ['AI Solutions', 'Software Development', 'Cloud & DevOps', 'Mobile App Development'],
      techNames: ['Python', 'React', 'Node.js', 'AWS', 'OpenAI API', 'LangChain'],
      noteTitle: 'Simform targets production agentic AI and MLOps',
      noteFindings:
        'Simform sells production agentic AI, RAG pipelines, AgentOps governance, and feasibility workshops rather than small standalone prototypes.',
      noteObservations:
        'Simform puts heavy focus on enterprise backend and data engineering, with less emphasis on marketing websites. BASIXERA TECH can win mid-market buyers who want website development, UI/UX, and AI from one team.',
      noteSourceUrl: 'https://www.simform.com/services/gen-ai-ml-development/',
      trendName: 'Generative AI Agents',
      primaryService: 'AI Solutions',
    },
    {
      name: 'Netguru',
      websiteUrl: 'https://www.netguru.com/',
      industryName: 'Digital Product Agencies',
      location: 'Poznań, Poland (Global)',
      description:
        'Software and design consultancy building web apps, mobile apps, Figma design systems, e-commerce storefronts, and AI agents.',
      serviceNames: [
        'Website Development',
        'UI/UX Design',
        'Software Development',
        'AI Solutions',
        'Cloud & DevOps',
        'Mobile App Development',
      ],
      techNames: ['React', 'Next.js', 'Node.js', 'Python', 'Figma', 'AWS', 'Flutter'],
      noteTitle: 'Netguru pairs AI pods with Figma design systems',
      noteFindings:
        'Netguru sells dedicated AI Pods and Forward Deployed Engineers alongside WCAG-compliant Figma design systems, Next.js web builds, and commerce development.',
      noteObservations:
        'European agency rates leave room for BASIXERA TECH to offer React, Next.js, Figma, and AI delivery at a lower price point for growing startups and SMBs.',
      noteSourceUrl: 'https://www.netguru.com/services/ux-design',
      trendName: 'Design Systems & Tokens',
      primaryService: 'UI/UX Design',
    },
    {
      name: 'thoughtbot',
      websiteUrl: 'https://thoughtbot.com/',
      industryName: 'SaaS Design & Branding Studios',
      location: 'Remote / Global (Founded in Boston, USA)',
      description:
        'Design and development agency offering Shaping Sprints, UX/UI design systems, web and mobile engineering, and AI integration.',
      serviceNames: ['UI/UX Design', 'Website Development', 'Software Development', 'AI Solutions', 'Mobile App Development'],
      techNames: ['React', 'TypeScript', 'PostgreSQL', 'Figma', 'AWS'],
      noteTitle: 'thoughtbot uses five-phase Shaping Sprints before full builds',
      noteFindings:
        'thoughtbot starts client projects with Shaping Sprints and design research to test product assumptions and technical feasibility before building the full application.',
      noteObservations:
        'A fixed-fee two-week discovery, UX prototype, and AI feasibility sprint can help BASIXERA TECH convert cautious buyers into full software builds.',
      noteSourceUrl: 'https://thoughtbot.com/services',
      trendName: 'Design Systems & Tokens',
      primaryService: 'UI/UX Design',
    },
    {
      name: 'MindInventory',
      websiteUrl: 'https://www.mindinventory.com/',
      industryName: 'Enterprise Software Engineering',
      location: 'Ahmedabad, Gujarat, India',
      description:
        'Custom software engineering company building AI healthcare applications, digital twin platforms, UI/UX design, and web and mobile apps.',
      serviceNames: ['Software Development', 'AI Solutions', 'UI/UX Design', 'Mobile App Development'],
      techNames: ['React', 'Node.js', 'Python', 'Flutter', 'Figma', 'OpenAI API', 'AWS'],
      noteTitle: 'MindInventory focuses homepage messaging on healthcare AI',
      noteFindings:
        'MindInventory leads its homepage with vertical AI specialties, specifically healthcare software and enterprise digital twins, instead of generic agency copy.',
      noteObservations:
        'Vertical case studies make an agency easier to remember. BASIXERA TECH can publish focused landing pages for two or three target sectors such as B2B SaaS and retail.',
      noteSourceUrl: 'https://www.mindinventory.com/',
      trendName: 'Generative AI Agents',
      primaryService: 'Software Development',
    },
  ];

  const noteIdsByTitle: Record<string, string> = {};

  for (const company of realCompanies) {
    console.log(`Analyzing live website: ${company.name} (${company.websiteUrl})...`);
    const live = await analyzeRealCompanyWebsite(company.websiteUrl, { timeoutMs: 7000 });

    let pageTitle: string | null = null;
    let metaDescription: string | null = null;
    let lastExtractedAt: Date | null = null;
    const serviceIds = new Set(company.serviceNames.map((n) => services[n]).filter(Boolean));
    const techIds = new Set(company.techNames.map((n) => technologies[n]).filter(Boolean));

    if (live.ok) {
      pageTitle = live.data.pageTitle;
      metaDescription = live.data.metaDescription;
      lastExtractedAt = new Date(live.data.analyzedAt);
      for (const s of live.data.detectedServices) serviceIds.add(s.id);
      for (const t of live.data.detectedTechnologies) techIds.add(t.id);
      console.log(
        `  Live OK (HTTP ${live.data.statusCode}) | Title: "${pageTitle || 'N/A'}" | Overlap: ${live.data.basixeraComparison.overlapScorePercent}%`
      );
    } else {
      console.log(`  Live fetch skipped (${live.code}): saved verified profile.`);
    }

    const existing = await prisma.competitor.findFirst({ where: { name: company.name } });
    let compId: string;
    if (existing) {
      await prisma.competitorService.deleteMany({ where: { competitorId: existing.id } });
      await prisma.competitorTechnology.deleteMany({ where: { competitorId: existing.id } });
      const updated = await prisma.competitor.update({
        where: { id: existing.id },
        data: {
          websiteUrl: company.websiteUrl,
          industryId: industries[company.industryName],
          location: company.location,
          description: company.description,
          pageTitle,
          metaDescription,
          lastExtractedAt,
          isSampleData: false,
          services: { create: Array.from(serviceIds).map((serviceCategoryId) => ({ serviceCategoryId })) },
          technologies: { create: Array.from(techIds).map((technologyId) => ({ technologyId })) },
        },
      });
      compId = updated.id;
    } else {
      const created = await prisma.competitor.create({
        data: {
          name: company.name,
          websiteUrl: company.websiteUrl,
          industryId: industries[company.industryName],
          location: company.location,
          description: company.description,
          pageTitle,
          metaDescription,
          lastExtractedAt,
          isSampleData: false,
          services: { create: Array.from(serviceIds).map((serviceCategoryId) => ({ serviceCategoryId })) },
          technologies: { create: Array.from(techIds).map((technologyId) => ({ technologyId })) },
        },
      });
      compId = created.id;
    }

    const existingNote = await prisma.researchNote.findFirst({ where: { title: company.noteTitle } });
    if (!existingNote) {
      const note = await prisma.researchNote.create({
        data: {
          title: company.noteTitle,
          findings: company.noteFindings,
          observations: company.noteObservations,
          sourceUrl: company.noteSourceUrl,
          researchDate: new Date(),
          competitorId: compId,
          industryId: industries[company.industryName],
          serviceCategoryId: services[company.primaryService],
          trendTagId: trends[company.trendName],
          isSampleData: false,
        },
      });
      noteIdsByTitle[company.noteTitle] = note.id;
    } else {
      noteIdsByTitle[company.noteTitle] = existingNote.id;
    }
  }

  const realOpportunities = [
    {
      title: 'Fixed-scope discovery, UX, and AI feasibility sprint',
      marketGap:
        'Enterprise firms like Simform and CONTUS Tech focus on large multi-month contracts, while design consultancies like thoughtbot price at US and European rates that many SMBs cannot pay.',
      proposedService:
        'A two-week fixed-fee sprint delivering product discovery, a Figma prototype, and an AI technical architecture plan before full engineering starts.',
      priority: OpportunityPriority.HIGH,
      status: OpportunityStatus.PLANNED,
      industryName: 'Digital Product Agencies',
      noteTitles: [
        'thoughtbot uses five-phase Shaping Sprints before full builds',
        'CONTUS Tech focuses on AI transformation in Chennai',
      ],
    },
    {
      title: 'Website rebuild bundled with a custom AI assistant',
      marketGap:
        'AI-focused engineering firms prioritize backend MLOps and data pipelines while giving less attention to fast marketing websites and UI/UX design systems.',
      proposedService:
        'A Next.js website and Figma design system rebuild paired with a custom RAG lead-qualification or customer support assistant.',
      priority: OpportunityPriority.HIGH,
      status: OpportunityStatus.EVALUATING,
      industryName: 'AI & Automation Consultancies',
      noteTitles: [
        'Simform targets production agentic AI and MLOps',
        'Netguru pairs AI pods with Figma design systems',
      ],
    },
  ];

  for (const opp of realOpportunities) {
    const exists = await prisma.opportunity.findFirst({ where: { title: opp.title } });
    if (!exists) {
      await prisma.opportunity.create({
        data: {
          title: opp.title,
          marketGap: opp.marketGap,
          proposedService: opp.proposedService,
          priority: opp.priority,
          status: opp.status,
          industryId: industries[opp.industryName],
          isSampleData: false,
          supportingNotes: {
            create: opp.noteTitles
              .map((t) => noteIdsByTitle[t])
              .filter(Boolean)
              .map((researchNoteId) => ({ researchNoteId })),
          },
        },
      });
    }
  }

  console.log('Real company import and live website analysis completed.');
}

main()
  .catch((err) => {
    console.error('Real seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
