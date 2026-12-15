export type StrategyId = 'conservative' | 'standard' | 'investigative';

export interface OrderRecord {
  rowIndex: number;
  order_id: string;
  customer_email: string;
  order_date: string;
  category: string;
  order_total: string;
  quantity: string;
  status: string;
  review_flag?: string;
  review_reason?: string;
}

export interface CellDiff {
  rowIndex: number;
  orderId: string;
  column: string;
  before: string;
  after: string;
  rule: string;
  certainty: 'certain' | 'approved' | 'flagged';
}

export interface RemovedRowInfo {
  rowIndex: number;
  orderId: string;
  reason: string;
}

export interface FlaggedRecordInfo {
  rowIndex: number;
  orderId: string;
  reasons: string[];
}

export interface DatasetMetrics {
  totalRows: number;
  rowsRetained: number;
  rowsRemovedCount: number;
  removedRows: RemovedRowInfo[];
  missingValueCount: number;
  invalidFormatCount: number;
  categoryConsistencyPct: number;
  ambiguousRecordCount: number;
  modificationCount: number;
  validationPassed: boolean;
  validationIssues: string[];
  originalHash: string;
  outputHash: string;
}

export interface StrategyResult {
  id: StrategyId;
  name: string;
  subtitle: string;
  description: string;
  records: OrderRecord[];
  csvOutput: string;
  metrics: DatasetMetrics;
  diffs: CellDiff[];
  flaggedRecords: FlaggedRecordInfo[];
}

export interface ProofPatchRunResult {
  datasetName: string;
  originalCsv: string;
  originalRecords: OrderRecord[];
  originalMetrics: DatasetMetrics;
  strategies: StrategyResult[];
  tradeoffSummary: string[];
  generatedAt: string;
}

export const CANONICAL_CATEGORIES = ['Electronics', 'Home Goods', 'Apparel', 'Office'] as const;

const APPROVED_CATEGORY_MAP: Record<string, (typeof CANONICAL_CATEGORIES)[number]> = {
  electronics: 'Electronics',
  elecronics: 'Electronics',
  electronic: 'Electronics',
  'consumer electronics': 'Electronics',
  'home goods': 'Home Goods',
  'home & living': 'Home Goods',
  homegoods: 'Home Goods',
  home: 'Home Goods',
  apparel: 'Apparel',
  aparel: 'Apparel',
  clothing: 'Apparel',
  office: 'Office',
  'office supplies': 'Office',
};

const VALID_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);

export const MESSY_CUSTOMER_ORDERS_CSV = [
  'order_id,customer_email,order_date,category,order_total,quantity,status',
  '  ORD-1001  ,  alice.chen@example.com ,2026-12-01,electronics,$249.50,2,shipped',
  'ORD-1002,bob.smith@example.com,2026/12/02,ELECTRONICS,"1,199.00",1,delivered',
  'ORD-1002,bob.smith@example.com,2026/12/02,ELECTRONICS,"1,199.00",1,delivered',
  'ORD-1003,carol.diaz@example.com,2026-12-03,elecronics,89.00,3,shipped',
  'ORD-1004,david.kim@example.com,2026-12-04,home goods,$64.00,1,processing',
  'ORD-1005,eva.patel@example.com,"Dec 5, 2026",Home & Living,142.5,2,delivered',
  'ORD-1006,  frank.wu@example.com,2026-12-06,Apparel,54.00,1,shipped',
  'ORD-1007,grace-invalid-email,2026-12-07,Apparel,75.00,1,processing',
  'ORD-1008,hector.ross@example.com,2026-12-08,electronics,,2,pending',
  'ORD-1009,irene.ng@example.com,2026-12-09,aparel,120.00,-1,cancelled',
  'ORD-1010,jack.miller@example.com,2026-12-10,Gadgets-Misc,310.00,1,delivered',
  'ORD-1011,karen.lopez@example.com,2026-12-11,Office,$88.00,1,shipped',
  'ORD-1011,karen.lopez@example.com,2026-12-11,Office,$188.00,1,shipped',
].join('\n');

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function parseCsvRows(csvText: string): string[][] {
  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function serializeRecordsToCsv(records: OrderRecord[], includeReviewCols = false): string {
  const headers = includeReviewCols
    ? [
        'order_id',
        'customer_email',
        'order_date',
        'category',
        'order_total',
        'quantity',
        'status',
        'review_flag',
        'review_reason',
      ]
    : ['order_id', 'customer_email', 'order_date', 'category', 'order_total', 'quantity', 'status'];

  const lines = [headers.join(',')];
  for (const rec of records) {
    const vals = includeReviewCols
      ? [
          rec.order_id,
          rec.customer_email,
          rec.order_date,
          rec.category,
          rec.order_total,
          rec.quantity,
          rec.status,
          rec.review_flag || '',
          rec.review_reason || '',
        ]
      : [
          rec.order_id,
          rec.customer_email,
          rec.order_date,
          rec.category,
          rec.order_total,
          rec.quantity,
          rec.status,
        ];
    lines.push(vals.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

export function parseOrderRecords(csvText: string): OrderRecord[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('CSV must contain a header row and at least one data row.');
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  const requiredCols = [
    'order_id',
    'customer_email',
    'order_date',
    'category',
    'order_total',
    'quantity',
    'status',
  ];
  for (const col of requiredCols) {
    if (idx(col) === -1) {
      throw new Error(`Missing required column "${col}" in CSV header.`);
    }
  }

  return rows.slice(1).map((cells, i) => ({
    rowIndex: i + 1,
    order_id: cells[idx('order_id')] ?? '',
    customer_email: cells[idx('customer_email')] ?? '',
    order_date: cells[idx('order_date')] ?? '',
    category: cells[idx('category')] ?? '',
    order_total: cells[idx('order_total')] ?? '',
    quantity: cells[idx('quantity')] ?? '',
    status: cells[idx('status')] ?? '',
  }));
}

function tryNormalizeUnambiguousDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  // YYYY/MM/DD
  const slashIso = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(trimmed);
  if (slashIso) {
    const m = slashIso[2].padStart(2, '0');
    const d = slashIso[3].padStart(2, '0');
    return `${slashIso[1]}-${m}-${d}`;
  }

  // Named month: "Dec 5, 2026"
  const namedMonth = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(trimmed);
  if (namedMonth) {
    const months: Record<string, string> = {
      jan: '01',
      january: '01',
      feb: '02',
      february: '02',
      mar: '03',
      march: '03',
      apr: '04',
      april: '04',
      may: '05',
      jun: '06',
      june: '06',
      jul: '07',
      july: '07',
      aug: '08',
      august: '08',
      sep: '09',
      september: '09',
      oct: '10',
      october: '10',
      nov: '11',
      november: '11',
      dec: '12',
      december: '12',
    };
    const m = months[namedMonth[1].toLowerCase()];
    if (m) {
      return `${namedMonth[3]}-${m}-${namedMonth[2].padStart(2, '0')}`;
    }
  }

  return null;
}

function tryNormalizeCurrency(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+\.\d{2}$/.test(trimmed)) return trimmed;

  const cleaned = trimmed.replace(/[$,\s]/g, '');
  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    return Number(cleaned).toFixed(2);
  }
  return null;
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
}

function isValidIsoDate(raw: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw);
}

function isValidCurrency(raw: string): boolean {
  return /^\d+\.\d{2}$/.test(raw);
}

function isPositiveInteger(raw: string): boolean {
  return /^[1-9]\d*$/.test(raw);
}

function analyzeDatasetMetrics(
  records: OrderRecord[],
  originalCount: number,
  removedRows: RemovedRowInfo[],
  modificationCount: number,
  originalHash: string,
  outputHash: string
): DatasetMetrics {
  let missingValueCount = 0;
  let invalidFormatCount = 0;
  let canonicalCategoryMatches = 0;
  const canonicalSet = new Set<string>(CANONICAL_CATEGORIES);

  const idCounts = new Map<string, OrderRecord[]>();
  for (const r of records) {
    const idKey = r.order_id.trim();
    const list = idCounts.get(idKey) || [];
    list.push(r);
    idCounts.set(idKey, list);
  }

  let exactDupCount = 0;
  let conflictingDupCount = 0;
  for (const [, group] of idCounts) {
    if (group.length > 1) {
      const signatures = new Set(
        group.map((g) =>
          [
            g.customer_email,
            g.order_date,
            g.category,
            g.order_total,
            g.quantity,
            g.status,
          ].join('|')
        )
      );
      if (signatures.size === 1) {
        exactDupCount += group.length - 1;
      } else {
        conflictingDupCount += group.length;
      }
    }
  }

  let ambiguousRecordCount = conflictingDupCount;
  const issues: string[] = [];

  for (const r of records) {
    const fields = [
      r.order_id,
      r.customer_email,
      r.order_date,
      r.category,
      r.order_total,
      r.quantity,
      r.status,
    ];
    for (const val of fields) {
      if (val.trim() === '') missingValueCount++;
    }

    if (r.customer_email.trim() !== '' && !isValidEmail(r.customer_email)) {
      invalidFormatCount++;
    }
    if (r.order_date.trim() !== '' && !isValidIsoDate(r.order_date)) {
      invalidFormatCount++;
    }
    if (r.order_total.trim() !== '' && !isValidCurrency(r.order_total)) {
      invalidFormatCount++;
    }
    if (r.quantity.trim() !== '' && !isPositiveInteger(r.quantity)) {
      invalidFormatCount++;
    }
    if (r.status.trim() !== '' && !VALID_STATUSES.has(r.status)) {
      invalidFormatCount++;
    }

    if (canonicalSet.has(r.category)) {
      canonicalCategoryMatches++;
    } else if (!APPROVED_CATEGORY_MAP[r.category.trim().toLowerCase()]) {
      ambiguousRecordCount++;
    }
  }

  if (missingValueCount > 0) issues.push(`${missingValueCount} missing field value(s)`);
  if (invalidFormatCount > 0) issues.push(`${invalidFormatCount} invalid format field(s)`);
  if (exactDupCount > 0) issues.push(`${exactDupCount} exact duplicate row(s)`);
  if (conflictingDupCount > 0)
    issues.push(`${conflictingDupCount} conflicting duplicate row(s) requiring human decision`);

  const categoryConsistencyPct =
    records.length === 0 ? 100 : Math.round((canonicalCategoryMatches / records.length) * 100);
  if (categoryConsistencyPct < 100) {
    issues.push(`Category consistency is ${categoryConsistencyPct}% (expected 100%)`);
  }

  return {
    totalRows: originalCount,
    rowsRetained: records.length,
    rowsRemovedCount: removedRows.length,
    removedRows,
    missingValueCount,
    invalidFormatCount,
    categoryConsistencyPct,
    ambiguousRecordCount,
    modificationCount,
    validationPassed: issues.length === 0,
    validationIssues: issues,
    originalHash,
    outputHash,
  };
}

function applyConservativeRepairs(records: OrderRecord[]): {
  repaired: OrderRecord[];
  diffs: CellDiff[];
} {
  const diffs: CellDiff[] = [];
  const repaired = records.map((orig) => {
    const rec: OrderRecord = { ...orig };

    const trimCol = (col: keyof Omit<OrderRecord, 'rowIndex' | 'review_flag' | 'review_reason'>) => {
      const next = rec[col].trim();
      if (next !== rec[col]) {
        diffs.push({
          rowIndex: rec.rowIndex,
          orderId: rec.order_id.trim(),
          column: col,
          before: rec[col],
          after: next,
          rule: 'Whitespace normalization',
          certainty: 'certain',
        });
        rec[col] = next;
      }
    };

    trimCol('order_id');
    trimCol('customer_email');
    trimCol('order_date');
    trimCol('category');
    trimCol('order_total');
    trimCol('quantity');
    trimCol('status');

    const normDate = tryNormalizeUnambiguousDate(rec.order_date);
    if (normDate && normDate !== rec.order_date) {
      diffs.push({
        rowIndex: rec.rowIndex,
        orderId: rec.order_id,
        column: 'order_date',
        before: rec.order_date,
        after: normDate,
        rule: 'Unambiguous ISO-8601 date standardization',
        certainty: 'certain',
      });
      rec.order_date = normDate;
    }

    const normTotal = tryNormalizeCurrency(rec.order_total);
    if (normTotal && normTotal !== rec.order_total) {
      diffs.push({
        rowIndex: rec.rowIndex,
        orderId: rec.order_id,
        column: 'order_total',
        before: rec.order_total,
        after: normTotal,
        rule: 'Currency format standardization',
        certainty: 'certain',
      });
      rec.order_total = normTotal;
    }

    return rec;
  });

  return { repaired, diffs };
}

function detectFlaggedRecords(records: OrderRecord[]): FlaggedRecordInfo[] {
  const canonicalSet = new Set<string>(CANONICAL_CATEGORIES);
  const byOrderId = new Map<string, OrderRecord[]>();
  for (const r of records) {
    const list = byOrderId.get(r.order_id) || [];
    list.push(r);
    byOrderId.set(r.order_id, list);
  }

  const flagged: FlaggedRecordInfo[] = [];
  for (const r of records) {
    const reasons: string[] = [];

    if (!r.order_total.trim()) reasons.push('Missing order_total');
    if (r.customer_email.trim() && !isValidEmail(r.customer_email)) {
      reasons.push(`Invalid email "${r.customer_email}"`);
    }
    if (r.quantity.trim() && !isPositiveInteger(r.quantity)) {
      reasons.push(`Non-positive quantity "${r.quantity}"`);
    }
    if (!canonicalSet.has(r.category)) {
      reasons.push(`Unstandardized category "${r.category}"`);
    }

    const group = byOrderId.get(r.order_id) || [];
    if (group.length > 1) {
      const sigs = new Set(
        group.map((g) =>
          [
            g.customer_email,
            g.order_date,
            g.category,
            g.order_total,
            g.quantity,
            g.status,
          ].join('|')
        )
      );
      if (sigs.size > 1) {
        reasons.push(`Conflicting duplicate order_id "${r.order_id}" with differing values`);
      } else {
        reasons.push(`Exact duplicate order_id "${r.order_id}"`);
      }
    }

    if (reasons.length > 0) {
      flagged.push({
        rowIndex: r.rowIndex,
        orderId: r.order_id,
        reasons,
      });
    }
  }

  return flagged;
}

export async function runProofPatchStrategies(
  originalCsv: string,
  datasetName = 'customer_orders.csv'
): Promise<ProofPatchRunResult> {
  const normalizedOriginal = originalCsv.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const originalRecords = parseOrderRecords(normalizedOriginal);
  const originalHash = await sha256Hex(normalizedOriginal);

  const originalMetrics = analyzeDatasetMetrics(
    originalRecords,
    originalRecords.length,
    [],
    0,
    originalHash,
    originalHash
  );

  // Strategy A: Conservative
  const consRun = applyConservativeRepairs(originalRecords);
  const consCsv = serializeRecordsToCsv(consRun.repaired, false);
  const consHash = await sha256Hex(consCsv);
  const consFlagged = detectFlaggedRecords(consRun.repaired);
  const consMetrics = analyzeDatasetMetrics(
    consRun.repaired,
    originalRecords.length,
    [],
    consRun.diffs.length,
    originalHash,
    consHash
  );

  // Strategy B: Standard (Conservative + approved category normalization + exact duplicate removal)
  const stdBase = applyConservativeRepairs(originalRecords);
  const stdDiffs: CellDiff[] = [...stdBase.diffs];
  const stdNormalized = stdBase.repaired.map((rec) => {
    const next = { ...rec };
    const mapped = APPROVED_CATEGORY_MAP[next.category.trim().toLowerCase()];
    if (mapped && mapped !== next.category) {
      stdDiffs.push({
        rowIndex: next.rowIndex,
        orderId: next.order_id,
        column: 'category',
        before: next.category,
        after: mapped,
        rule: 'Approved canonical category mapping',
        certainty: 'approved',
      });
      next.category = mapped;
    }
    return next;
  });

  const seenExact = new Set<string>();
  const stdRetained: OrderRecord[] = [];
  const stdRemoved: RemovedRowInfo[] = [];

  for (const rec of stdNormalized) {
    const sig = [
      rec.order_id,
      rec.customer_email,
      rec.order_date,
      rec.category,
      rec.order_total,
      rec.quantity,
      rec.status,
    ].join('|');
    if (seenExact.has(sig)) {
      stdRemoved.push({
        rowIndex: rec.rowIndex,
        orderId: rec.order_id,
        reason: 'Exact row duplicate after canonical normalization',
      });
    } else {
      seenExact.add(sig);
      stdRetained.push(rec);
    }
  }

  const stdCsv = serializeRecordsToCsv(stdRetained, false);
  const stdHash = await sha256Hex(stdCsv);
  const stdFlagged = detectFlaggedRecords(stdRetained);
  const stdMetrics = analyzeDatasetMetrics(
    stdRetained,
    originalRecords.length,
    stdRemoved,
    stdDiffs.length + stdRemoved.length,
    originalHash,
    stdHash
  );

  // Strategy C: Investigative (Conservative + annotate ambiguous/uncertain rows without applying uncertain fixes)
  const invBase = applyConservativeRepairs(originalRecords);
  const invFlagged = detectFlaggedRecords(invBase.repaired);
  const flaggedByRow = new Map(invFlagged.map((f) => [f.rowIndex, f.reasons]));
  const invDiffs: CellDiff[] = [...invBase.diffs];

  const invRecords = invBase.repaired.map((rec) => {
    const reasons = flaggedByRow.get(rec.rowIndex) || [];
    const review_flag = reasons.length > 0 ? 'NEEDS_REVIEW' : 'CLEAN';
    const review_reason = reasons.join('; ');
    if (reasons.length > 0) {
      invDiffs.push({
        rowIndex: rec.rowIndex,
        orderId: rec.order_id,
        column: 'review_flag',
        before: '(unreviewed)',
        after: `${review_flag}: ${review_reason}`,
        rule: 'Investigative uncertainty annotation (no silent edit)',
        certainty: 'flagged',
      });
    }
    return {
      ...rec,
      review_flag,
      review_reason,
    };
  });

  const invCsv = serializeRecordsToCsv(invRecords, true);
  const invHash = await sha256Hex(invCsv);
  const invMetrics = analyzeDatasetMetrics(
    invRecords,
    originalRecords.length,
    [],
    invDiffs.length,
    originalHash,
    invHash
  );

  const strategies: StrategyResult[] = [
    {
      id: 'conservative',
      name: 'A. Conservative',
      subtitle: 'Certain syntax & format fixes only',
      description:
        'Applies only unambiguous whitespace trimming, ISO-8601 date formatting, and numeric currency formatting. Never alters categories or drops duplicate rows.',
      records: consRun.repaired,
      csvOutput: consCsv,
      metrics: consMetrics,
      diffs: consRun.diffs,
      flaggedRecords: consFlagged,
    },
    {
      id: 'standard',
      name: 'B. Standard',
      subtitle: 'Approved categories + exact deduplication',
      description:
        'Includes Conservative fixes plus approved canonical category normalization and removal of exact byte-for-byte duplicate rows. Conflicting duplicates remain preserved for review.',
      records: stdRetained,
      csvOutput: stdCsv,
      metrics: stdMetrics,
      diffs: stdDiffs,
      flaggedRecords: stdFlagged,
    },
    {
      id: 'investigative',
      name: 'C. Investigative',
      subtitle: 'Surface ambiguous records without guessing',
      description:
        'Runs Conservative fixes while preserving 100% of rows and appending explicit review_flag and review_reason annotations for every conflicting, unmapped, or malformed record.',
      records: invRecords,
      csvOutput: invCsv,
      metrics: invMetrics,
      diffs: invDiffs,
      flaggedRecords: invFlagged,
    },
  ];

  const tradeoffSummary = [
    `Conservative preserves ${consMetrics.rowsRetained}/${originalRecords.length} rows with ${consMetrics.modificationCount} certain edits, leaving category drift (${consMetrics.categoryConsistencyPct}% consistency) and ${stdRemoved.length} exact duplicate(s) unresolved.`,
    `Standard raises category consistency to ${stdMetrics.categoryConsistencyPct}% and removes ${stdMetrics.rowsRemovedCount} exact duplicate row(s), while refusing to silently guess the ${stdFlagged.length} remaining ambiguous/malformed row(s).`,
    `Investigative preserves ${invMetrics.rowsRetained}/${originalRecords.length} rows and surfaces ${invFlagged.length} explicit human-review flags instead of mutating uncertain categories, missing totals, or conflicting order IDs.`,
  ];

  return {
    datasetName,
    originalCsv: normalizedOriginal,
    originalRecords,
    originalMetrics,
    strategies,
    tradeoffSummary,
    generatedAt: new Date().toISOString(),
  };
}

export function buildAuditReportMarkdown(
  run: ProofPatchRunResult,
  selected: StrategyResult,
  archilEvidence: {
    mode: 'live-archil' | 'local-only';
    diskId?: string;
    region?: string;
    branchSupport: string;
    events: Array<{ step: string; status: string; detail: string }>;
  }
): string {
  const m = selected.metrics;
  const lines: string[] = [
    '# ProofPatch Reproducible Audit Report',
    '',
    `- **Dataset:** ${run.datasetName}`,
    `- **Generated:** ${run.generatedAt}`,
    `- **Original SHA-256:** \`${m.originalHash}\``,
    `- **Selected Strategy:** ${selected.name} (${selected.subtitle})`,
    `- **Output SHA-256:** \`${m.outputHash}\``,
    `- **Execution Mode:** ${archilEvidence.mode === 'live-archil' ? `Live Archil Disk (${archilEvidence.diskId}, ${archilEvidence.region})` : 'Local deterministic repair engine (Archil credentials not configured)'}`,
    `- **Branching Status:** ${archilEvidence.branchSupport}`,
    '',
    '## Outcome Metrics',
    '',
    `| Metric | Original | ${selected.name} |`,
    '| --- | ---: | ---: |',
    `| Rows retained | ${run.originalMetrics.rowsRetained} | ${m.rowsRetained} |`,
    `| Rows removed | ${run.originalMetrics.rowsRemovedCount} | ${m.rowsRemovedCount} |`,
    `| Missing values | ${run.originalMetrics.missingValueCount} | ${m.missingValueCount} |`,
    `| Invalid formats | ${run.originalMetrics.invalidFormatCount} | ${m.invalidFormatCount} |`,
    `| Category consistency | ${run.originalMetrics.categoryConsistencyPct}% | ${m.categoryConsistencyPct}% |`,
    `| Ambiguous records | ${run.originalMetrics.ambiguousRecordCount} | ${m.ambiguousRecordCount} |`,
    `| Modifications | 0 | ${m.modificationCount} |`,
    `| Validation passed | ${run.originalMetrics.validationPassed ? 'PASS' : 'FAIL'} | ${m.validationPassed ? 'PASS' : 'FAIL'} |`,
    '',
    '## Modifications Applied',
    '',
  ];

  if (selected.diffs.length === 0) {
    lines.push('No modifications applied.');
  } else {
    for (const d of selected.diffs) {
      lines.push(
        `- Row ${d.rowIndex} (${d.orderId}) · \`${d.column}\`: \`${d.before}\` -> \`${d.after}\` _(${d.rule})_`
      );
    }
  }

  lines.push('', '## Rows Removed', '');
  if (m.removedRows.length === 0) {
    lines.push('No rows removed.');
  } else {
    for (const r of m.removedRows) {
      lines.push(`- Row ${r.rowIndex} (${r.orderId}): ${r.reason}`);
    }
  }

  lines.push('', '## Records Flagged for Human Review', '');
  if (selected.flaggedRecords.length === 0) {
    lines.push('No records flagged.');
  } else {
    for (const f of selected.flaggedRecords) {
      lines.push(`- Row ${f.rowIndex} (${f.orderId}): ${f.reasons.join('; ')}`);
    }
  }

  lines.push('', '## Archil Execution Evidence', '');
  for (const ev of archilEvidence.events) {
    lines.push(`- [${ev.status}] **${ev.step}**: ${ev.detail}`);
  }

  return lines.join('\n');
}
