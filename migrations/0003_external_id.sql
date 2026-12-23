-- Stores external lead identifiers (for example "meta:<lead_id>") to avoid duplicates
-- when Make.com retries a webhook or when a Facebook CSV is imported more than once.
ALTER TABLE leads ADD COLUMN external_id TEXT;
CREATE UNIQUE INDEX idx_leads_external_id ON leads (external_id) WHERE external_id IS NOT NULL;
