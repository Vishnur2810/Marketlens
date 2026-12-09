-- CreateEnum
CREATE TYPE "OpportunityPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "OpportunityStatus" AS ENUM ('IDENTIFIED', 'EVALUATING', 'PLANNED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "Industry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Industry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Technology" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Technology_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrendTag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrendTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Competitor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "websiteUrl" TEXT NOT NULL,
    "industryId" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "pageTitle" TEXT,
    "metaDescription" TEXT,
    "lastExtractedAt" TIMESTAMP(3),
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Competitor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitorService" (
    "competitorId" TEXT NOT NULL,
    "serviceCategoryId" TEXT NOT NULL,
    "notes" TEXT,
    "tier" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitorService_pkey" PRIMARY KEY ("competitorId","serviceCategoryId")
);

-- CreateTable
CREATE TABLE "CompetitorTechnology" (
    "competitorId" TEXT NOT NULL,
    "technologyId" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitorTechnology_pkey" PRIMARY KEY ("competitorId","technologyId")
);

-- CreateTable
CREATE TABLE "ResearchNote" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "findings" TEXT NOT NULL,
    "observations" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "researchDate" TIMESTAMP(3) NOT NULL,
    "competitorId" TEXT,
    "industryId" TEXT,
    "serviceCategoryId" TEXT,
    "trendTagId" TEXT,
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResearchNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Opportunity" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "marketGap" TEXT NOT NULL,
    "proposedService" TEXT NOT NULL,
    "priority" "OpportunityPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "OpportunityStatus" NOT NULL DEFAULT 'IDENTIFIED',
    "industryId" TEXT,
    "isSampleData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpportunityResearchNote" (
    "opportunityId" TEXT NOT NULL,
    "researchNoteId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpportunityResearchNote_pkey" PRIMARY KEY ("opportunityId","researchNoteId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Industry_name_key" ON "Industry"("name");

-- CreateIndex
CREATE INDEX "Industry_isSampleData_idx" ON "Industry"("isSampleData");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceCategory_name_key" ON "ServiceCategory"("name");

-- CreateIndex
CREATE INDEX "ServiceCategory_isSampleData_idx" ON "ServiceCategory"("isSampleData");

-- CreateIndex
CREATE UNIQUE INDEX "Technology_name_key" ON "Technology"("name");

-- CreateIndex
CREATE INDEX "Technology_isSampleData_idx" ON "Technology"("isSampleData");

-- CreateIndex
CREATE UNIQUE INDEX "TrendTag_name_key" ON "TrendTag"("name");

-- CreateIndex
CREATE INDEX "TrendTag_isSampleData_idx" ON "TrendTag"("isSampleData");

-- CreateIndex
CREATE INDEX "Competitor_name_idx" ON "Competitor"("name");

-- CreateIndex
CREATE INDEX "Competitor_industryId_idx" ON "Competitor"("industryId");

-- CreateIndex
CREATE INDEX "Competitor_isSampleData_idx" ON "Competitor"("isSampleData");

-- CreateIndex
CREATE INDEX "CompetitorService_serviceCategoryId_idx" ON "CompetitorService"("serviceCategoryId");

-- CreateIndex
CREATE INDEX "CompetitorTechnology_technologyId_idx" ON "CompetitorTechnology"("technologyId");

-- CreateIndex
CREATE INDEX "ResearchNote_researchDate_idx" ON "ResearchNote"("researchDate");

-- CreateIndex
CREATE INDEX "ResearchNote_competitorId_idx" ON "ResearchNote"("competitorId");

-- CreateIndex
CREATE INDEX "ResearchNote_industryId_idx" ON "ResearchNote"("industryId");

-- CreateIndex
CREATE INDEX "ResearchNote_serviceCategoryId_idx" ON "ResearchNote"("serviceCategoryId");

-- CreateIndex
CREATE INDEX "ResearchNote_trendTagId_idx" ON "ResearchNote"("trendTagId");

-- CreateIndex
CREATE INDEX "ResearchNote_isSampleData_idx" ON "ResearchNote"("isSampleData");

-- CreateIndex
CREATE INDEX "Opportunity_priority_idx" ON "Opportunity"("priority");

-- CreateIndex
CREATE INDEX "Opportunity_status_idx" ON "Opportunity"("status");

-- CreateIndex
CREATE INDEX "Opportunity_industryId_idx" ON "Opportunity"("industryId");

-- CreateIndex
CREATE INDEX "Opportunity_isSampleData_idx" ON "Opportunity"("isSampleData");

-- CreateIndex
CREATE INDEX "OpportunityResearchNote_researchNoteId_idx" ON "OpportunityResearchNote"("researchNoteId");

-- AddForeignKey
ALTER TABLE "Competitor" ADD CONSTRAINT "Competitor_industryId_fkey" FOREIGN KEY ("industryId") REFERENCES "Industry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorService" ADD CONSTRAINT "CompetitorService_competitorId_fkey" FOREIGN KEY ("competitorId") REFERENCES "Competitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorService" ADD CONSTRAINT "CompetitorService_serviceCategoryId_fkey" FOREIGN KEY ("serviceCategoryId") REFERENCES "ServiceCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorTechnology" ADD CONSTRAINT "CompetitorTechnology_competitorId_fkey" FOREIGN KEY ("competitorId") REFERENCES "Competitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorTechnology" ADD CONSTRAINT "CompetitorTechnology_technologyId_fkey" FOREIGN KEY ("technologyId") REFERENCES "Technology"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchNote" ADD CONSTRAINT "ResearchNote_competitorId_fkey" FOREIGN KEY ("competitorId") REFERENCES "Competitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchNote" ADD CONSTRAINT "ResearchNote_industryId_fkey" FOREIGN KEY ("industryId") REFERENCES "Industry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchNote" ADD CONSTRAINT "ResearchNote_serviceCategoryId_fkey" FOREIGN KEY ("serviceCategoryId") REFERENCES "ServiceCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchNote" ADD CONSTRAINT "ResearchNote_trendTagId_fkey" FOREIGN KEY ("trendTagId") REFERENCES "TrendTag"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_industryId_fkey" FOREIGN KEY ("industryId") REFERENCES "Industry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpportunityResearchNote" ADD CONSTRAINT "OpportunityResearchNote_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpportunityResearchNote" ADD CONSTRAINT "OpportunityResearchNote_researchNoteId_fkey" FOREIGN KEY ("researchNoteId") REFERENCES "ResearchNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
