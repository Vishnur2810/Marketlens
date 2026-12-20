import 'dotenv/config';
import { PrismaClient, OpportunityPriority, OpportunityStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding MarketLens database with labeled sample data (isSampleData: true)...');

  // 1. Industries
  const industriesData = [
    {
      name: 'Digital Product Agencies',
      description: 'Full-service agencies offering web engineering, UI/UX design, and custom digital products.',
    },
    {
      name: 'AI & Automation Consultancies',
      description: 'Specialized studios building LLM workflows, autonomous agents, and applied ML systems.',
    },
    {
      name: 'Enterprise Software Engineering',
      description: 'Custom software development firms delivering cloud-native platforms and modernization.',
    },
    {
      name: 'SaaS Design & Branding Studios',
      description: 'Design-first partners focused on SaaS interfaces, design systems, and conversion websites.',
    },
    {
      name: 'E-Commerce & Retail Tech',
      description: 'Engineering partners building headless commerce, storefronts, and personalization tools.',
    },
  ];

  const industries: Record<string, { id: string; name: string }> = {};
  for (const ind of industriesData) {
    const record = await prisma.industry.upsert({
      where: { name: ind.name },
      update: { description: ind.description, isSampleData: true },
      create: { ...ind, isSampleData: true },
    });
    industries[record.name] = record;
  }

  // 2. Service Categories
  const serviceCategoriesData = [
    { name: 'Website Development', description: 'Marketing websites, corporate portals, and headless CMS builds.' },
    { name: 'UI/UX Design', description: 'User research, wireframing, prototyping, and component design systems.' },
    { name: 'Software Development', description: 'Custom web applications, APIs, and full-stack product engineering.' },
    { name: 'AI Solutions', description: 'LLM integrations, RAG pipelines, AI copilots, and workflow automation.' },
    { name: 'Cloud & DevOps', description: 'Cloud architecture, CI/CD pipelines, observability, and infrastructure as code.' },
    { name: 'Mobile App Development', description: 'Cross-platform and native iOS/Android application engineering.' },
  ];

  const services: Record<string, { id: string; name: string }> = {};
  for (const svc of serviceCategoriesData) {
    const record = await prisma.serviceCategory.upsert({
      where: { name: svc.name },
      update: { description: svc.description, isSampleData: true },
      create: { ...svc, isSampleData: true },
    });
    services[record.name] = record;
  }

  // 3. Technologies
  const technologiesData = [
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

  const technologies: Record<string, { id: string; name: string }> = {};
  for (const tech of technologiesData) {
    const record = await prisma.technology.upsert({
      where: { name: tech.name },
      update: { category: tech.category, isSampleData: true },
      create: { ...tech, isSampleData: true },
    });
    technologies[record.name] = record;
  }

  // 4. Trend Tags
  const trendTagsData = [
    {
      name: 'Generative AI Agents',
      description: 'Multi-step autonomous agents integrated with CRM, ERP, and internal knowledge bases.',
    },
    {
      name: 'Design Systems & Tokens',
      description: 'Cross-platform tokenized UI libraries bridging Figma and production React codebases.',
    },
    {
      name: 'Headless & Edge Web',
      description: 'Sub-second marketing and commerce sites built with Next.js, edge caching, and headless CMS.',
    },
    {
      name: 'AI-Assisted Legacy Modernization',
      description: 'Using LLM tooling to audit, refactor, and migrate legacy enterprise software stacks.',
    },
    {
      name: 'Productized Retainers',
      description: 'Fixed-scope monthly engineering and design subscriptions replacing hourly billing.',
    },
  ];

  const trends: Record<string, { id: string; name: string }> = {};
  for (const trend of trendTagsData) {
    const record = await prisma.trendTag.upsert({
      where: { name: trend.name },
      update: { description: trend.description, isSampleData: true },
      create: { ...trend, isSampleData: true },
    });
    trends[record.name] = record;
  }

  // Clear previously seeded sample competitors/notes/opportunities so re-running seed is idempotent
  await prisma.opportunityResearchNote.deleteMany({
    where: { opportunity: { isSampleData: true } },
  });
  await prisma.opportunity.deleteMany({ where: { isSampleData: true } });
  await prisma.researchNote.deleteMany({ where: { isSampleData: true } });
  await prisma.competitor.deleteMany({ where: { isSampleData: true } });

  // 5. Competitors (Sample Data)
  const competitorsData = [
    {
      name: 'Northstar Digital Labs',
      websiteUrl: 'https://northstardigitallabs.example.com',
      industryName: 'Digital Product Agencies',
      location: 'Bengaluru, India',
      description: 'Mid-market digital product studio specializing in SaaS web apps, UX revamps, and Next.js sites.',
      pageTitle: 'Northstar Digital Labs | Web and Product Engineering Studio',
      metaDescription: 'We design and engineer scalable web platforms and high-converting digital products for startups.',
      lastExtractedAt: new Date('2026-11-18T09:30:00Z'),
      serviceNames: [
        { name: 'Website Development', tier: 'Core', notes: 'Next.js + headless CMS focus' },
        { name: 'UI/UX Design', tier: 'Core', notes: 'Figma design systems' },
        { name: 'Software Development', tier: 'Core', notes: 'Full-stack TypeScript teams' },
      ],
      techNames: ['React', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL', 'Figma', 'Tailwind CSS'],
    },
    {
      name: 'SynthWave AI Systems',
      websiteUrl: 'https://synthwaveai.example.com',
      industryName: 'AI & Automation Consultancies',
      location: 'Austin, TX, USA',
      description: 'Applied AI consultancy focused on enterprise RAG assistants, document processing, and workflow agents.',
      pageTitle: 'SynthWave AI | Enterprise AI Agents and Automation',
      metaDescription: 'Production-ready LLM applications, retrieval pipelines, and custom AI integrations for operations teams.',
      lastExtractedAt: new Date('2026-11-22T14:15:00Z'),
      serviceNames: [
        { name: 'AI Solutions', tier: 'Core', notes: 'RAG, evaluation pipelines, and agent orchestration' },
        { name: 'Software Development', tier: 'Secondary', notes: 'Python microservices & internal portals' },
        { name: 'Cloud & DevOps', tier: 'Secondary', notes: 'AWS Bedrock & containerized inference' },
      ],
      techNames: ['Python', 'OpenAI API', 'LangChain', 'PostgreSQL', 'AWS', 'React'],
    },
    {
      name: 'PixelCraft UX Studio',
      websiteUrl: 'https://pixelcraftux.example.com',
      industryName: 'SaaS Design & Branding Studios',
      location: 'London, UK',
      description: 'Boutique UI/UX studio helping B2B SaaS teams modernize dashboards, onboarding flows, and marketing sites.',
      pageTitle: 'PixelCraft UX | B2B SaaS Product Design and Web',
      metaDescription: 'Conversion-focused websites, scalable Figma design systems, and UX audits for high-growth SaaS.',
      lastExtractedAt: new Date('2026-11-25T11:00:00Z'),
      serviceNames: [
        { name: 'UI/UX Design', tier: 'Core', notes: 'UX audits, prototyping, design systems' },
        { name: 'Website Development', tier: 'Core', notes: 'Interactive marketing sites' },
      ],
      techNames: ['Figma', 'React', 'Next.js', 'Tailwind CSS'],
    },
    {
      name: 'ApexCore Engineering',
      websiteUrl: 'https://apexcore.example.com',
      industryName: 'Enterprise Software Engineering',
      location: 'Chennai, India',
      description: 'Custom software engineering firm building ERP extensions, cloud backends, and cross-platform mobile apps.',
      pageTitle: 'ApexCore Engineering | Cloud and Enterprise Software Partners',
      metaDescription: 'End-to-end custom software development, cloud migration, and mobile engineering for mid-market firms.',
      lastExtractedAt: new Date('2026-11-28T08:45:00Z'),
      serviceNames: [
        { name: 'Software Development', tier: 'Core', notes: 'Enterprise web portals & APIs' },
        { name: 'Cloud & DevOps', tier: 'Core', notes: 'AWS infrastructure and CI/CD' },
        { name: 'Mobile App Development', tier: 'Core', notes: 'Flutter apps for field operations' },
        { name: 'AI Solutions', tier: 'Emerging', notes: 'Early pilot offerings for chatbot support' },
      ],
      techNames: ['Node.js', 'TypeScript', 'Python', 'PostgreSQL', 'AWS', 'Flutter', 'React'],
    },
    {
      name: 'CartFlow Commerce Tech',
      websiteUrl: 'https://cartflowtech.example.com',
      industryName: 'E-Commerce & Retail Tech',
      location: 'Toronto, Canada',
      description: 'Headless e-commerce engineering studio integrating AI product search and custom storefront UX.',
      pageTitle: 'CartFlow | Headless Commerce and AI Merchandising',
      metaDescription: 'High-speed storefronts, custom checkout flows, and AI recommendation engines for modern retail.',
      lastExtractedAt: new Date('2026-12-01T16:20:00Z'),
      serviceNames: [
        { name: 'Website Development', tier: 'Core', notes: 'Headless storefronts & landing pages' },
        { name: 'UI/UX Design', tier: 'Secondary', notes: 'Checkout CRO & mobile-first UX' },
        { name: 'AI Solutions', tier: 'Secondary', notes: 'Semantic product search & recommendations' },
      ],
      techNames: ['Next.js', 'React', 'TypeScript', 'Node.js', 'OpenAI API', 'Tailwind CSS', 'Figma'],
    },
  ];

  const competitors: Record<string, { id: string; name: string }> = {};
  for (const comp of competitorsData) {
    const created = await prisma.competitor.create({
      data: {
        name: comp.name,
        websiteUrl: comp.websiteUrl,
        industryId: industries[comp.industryName].id,
        location: comp.location,
        description: comp.description,
        pageTitle: comp.pageTitle,
        metaDescription: comp.metaDescription,
        lastExtractedAt: comp.lastExtractedAt,
        isSampleData: true,
        services: {
          create: comp.serviceNames.map((s) => ({
            serviceCategoryId: services[s.name].id,
            tier: s.tier,
            notes: s.notes,
          })),
        },
        technologies: {
          create: comp.techNames.map((t) => ({
            technologyId: technologies[t].id,
          })),
        },
      },
    });
    competitors[created.name] = created;
  }

  // 6. Research Notes (Sample Data)
  const notesData = [
    {
      title: 'Northstar Pricing Shift Toward Fixed-Scope Design+Dev Sprints',
      findings:
        'Northstar Digital Labs introduced a 4-week fixed-price MVP sprint combining Figma prototyping and Next.js implementation, targeting seed-stage startups.',
      observations:
        'Their package does not include AI workflow integration; BASIXERA TECH can differentiate by bundling an AI-ready architecture module into initial builds.',
      sourceUrl: 'https://northstardigitallabs.example.com/pricing',
      researchDate: new Date('2026-11-19T00:00:00Z'),
      competitorId: competitors['Northstar Digital Labs'].id,
      industryId: industries['Digital Product Agencies'].id,
      serviceCategoryId: services['Website Development'].id,
      trendTagId: trends['Productized Retainers'].id,
    },
    {
      title: 'SynthWave AI Lacks In-House UI/UX Design Capability',
      findings:
        'Case studies on SynthWave AI show strong backend Python/LangChain pipelines, but client-facing dashboards rely on basic unstyled templates.',
      observations:
        'Mid-market buyers struggle with internal adoption when AI tools have poor UX. Combining BASIXERA TECH UI/UX design with AI engineering addresses this directly.',
      sourceUrl: 'https://synthwaveai.example.com/case-studies',
      researchDate: new Date('2026-11-23T00:00:00Z'),
      competitorId: competitors['SynthWave AI Systems'].id,
      industryId: industries['AI & Automation Consultancies'].id,
      serviceCategoryId: services['AI Solutions'].id,
      trendTagId: trends['Generative AI Agents'].id,
    },
    {
      title: 'Tokenized Design Systems Becoming Baseline for B2B SaaS RFPs',
      findings:
        'PixelCraft UX highlights Figma-to-Tailwind token pipelines in 4 of their last 5 published client engagements, reducing design-to-dev handoff friction.',
      observations:
        'BASIXERA TECH should standardize a reusable Figma + Tailwind token starter kit to accelerate UI/UX and frontend delivery timelines.',
      sourceUrl: 'https://pixelcraftux.example.com/work',
      researchDate: new Date('2026-11-26T00:00:00Z'),
      competitorId: competitors['PixelCraft UX Studio'].id,
      industryId: industries['SaaS Design & Branding Studios'].id,
      serviceCategoryId: services['UI/UX Design'].id,
      trendTagId: trends['Design Systems & Tokens'].id,
    },
    {
      title: 'Regional Enterprise Firms Seeking AI Audits Before Full Migration',
      findings:
        'ApexCore Engineering recently added an AI chatbot pilot page, but focuses heavily on traditional ERP and cloud maintenance rather than structured AI readiness assessments.',
      observations:
        'A two-week AI Readiness and UX Audit can help BASIXERA TECH win initial engagements with Chennai and Bengaluru SMB and mid-market accounts.',
      sourceUrl: 'https://apexcore.example.com/services/ai',
      researchDate: new Date('2026-12-01T00:00:00Z'),
      competitorId: competitors['ApexCore Engineering'].id,
      industryId: industries['Enterprise Software Engineering'].id,
      serviceCategoryId: services['Software Development'].id,
      trendTagId: trends['AI-Assisted Legacy Modernization'].id,
    },
    {
      title: 'Headless Storefronts Pairing Next.js with Semantic Search',
      findings:
        'CartFlow Commerce Tech reports faster bounce-rate reductions when pairing edge-rendered Next.js pages with natural-language product discovery.',
      observations:
        'Opportunity to pitch combined website redesign + AI search upgrades to D2C retail brands currently stuck on slow legacy templates.',
      sourceUrl: 'https://cartflowtech.example.com/insights/ai-search',
      researchDate: new Date('2026-12-04T00:00:00Z'),
      competitorId: competitors['CartFlow Commerce Tech'].id,
      industryId: industries['E-Commerce & Retail Tech'].id,
      serviceCategoryId: services['Website Development'].id,
      trendTagId: trends['Headless & Edge Web'].id,
    },
  ];

  const createdNotes: Record<string, { id: string; title: string }> = {};
  for (const note of notesData) {
    const created = await prisma.researchNote.create({
      data: {
        ...note,
        isSampleData: true,
      },
    });
    createdNotes[created.title] = created;
  }

  // 7. Opportunities (Sample Data, linked to supporting ResearchNotes)
  const opportunitiesData = [
    {
      title: 'UX-First Enterprise AI Copilot Package',
      marketGap:
        'Pure-play AI consultancies ship functional RAG backends with weak user interfaces, causing low employee adoption after pilot launch.',
      proposedService:
        'End-to-end AI Copilot Delivery combining custom UI/UX design, React frontends, and production LLM orchestration.',
      priority: OpportunityPriority.HIGH,
      status: OpportunityStatus.EVALUATING,
      industryId: industries['AI & Automation Consultancies'].id,
      supportingNoteTitles: [
        'SynthWave AI Lacks In-House UI/UX Design Capability',
        'Tokenized Design Systems Becoming Baseline for B2B SaaS RFPs',
      ],
    },
    {
      title: '2-Week AI Readiness & Modernization Blueprint',
      marketGap:
        'Mid-market software buyers want practical AI adoption paths without committing immediately to 6-month enterprise consulting contracts.',
      proposedService:
        'Fixed-fee technical & UX audit delivering a prioritized automation roadmap, prototype, and ROI estimate.',
      priority: OpportunityPriority.HIGH,
      status: OpportunityStatus.PLANNED,
      industryId: industries['Enterprise Software Engineering'].id,
      supportingNoteTitles: [
        'Regional Enterprise Firms Seeking AI Audits Before Full Migration',
        'Northstar Pricing Shift Toward Fixed-Scope Design+Dev Sprints',
      ],
    },
    {
      title: 'Headless Web + Semantic Search Accelerator for D2C Brands',
      marketGap:
        'Growing D2C brands struggle with slow storefront templates and keyword-only search that misses high-intent shoppers.',
      proposedService:
        'Next.js performance storefront rebuild bundled with an OpenAI-powered natural-language product discovery widget.',
      priority: OpportunityPriority.MEDIUM,
      status: OpportunityStatus.IDENTIFIED,
      industryId: industries['E-Commerce & Retail Tech'].id,
      supportingNoteTitles: ['Headless Storefronts Pairing Next.js with Semantic Search'],
    },
  ];

  for (const opp of opportunitiesData) {
    await prisma.opportunity.create({
      data: {
        title: opp.title,
        marketGap: opp.marketGap,
        proposedService: opp.proposedService,
        priority: opp.priority,
        status: opp.status,
        industryId: opp.industryId,
        isSampleData: true,
        supportingNotes: {
          create: opp.supportingNoteTitles.map((title) => ({
            researchNoteId: createdNotes[title].id,
          })),
        },
      },
    });
  }

  const counts = await Promise.all([
    prisma.industry.count(),
    prisma.serviceCategory.count(),
    prisma.technology.count(),
    prisma.trendTag.count(),
    prisma.competitor.count(),
    prisma.researchNote.count(),
    prisma.opportunity.count(),
  ]);

  console.log('Seed completed successfully:', {
    industries: counts[0],
    serviceCategories: counts[1],
    technologies: counts[2],
    trendTags: counts[3],
    competitors: counts[4],
    researchNotes: counts[5],
    opportunities: counts[6],
  });
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
