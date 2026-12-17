import type { LabCase } from '@voyager/shared-schemas';

/**
 * Representative mock fixtures for the Support & Certification Lab when running
 * the web UI standalone with MSW (`npm run dev`). In Docker/live mode, the full
 * 18-case catalog is served by `api-gateway` from `tools/scenarios/labs.json`.
 */
export const LAB_SEEDS: LabCase[] = [
  {
    id: 'CASE-101',
    difficulty: 'easy',
    priority: 'P2',
    certification: 'Log Management',
    products: ['Log Management', 'Error Tracking', 'Monitors', 'Dashboards'],
    title: 'Intermittent 500s across Search, Checkout, and Account',
    reporter: 'Maya Lin — On-Call SRE, Voyager Travel',
    ticket:
      'Customers started reporting HTTP 500 errors across multiple pages about 3 minutes ago. Downstream teams say their services look clean. Pinpoint where these 500s originate in Datadog.',
    expectedSignalWindow: 'Error logs and traces appear within 1–2 minutes.',
    flags: { service_error_rate: { 'voyager-gateway': 0.25 } },
    hints: [
      {
        level: 1,
        title: 'Start at the edge of the request path',
        body: 'Open Log Explorer and group `status:error` logs by `service`.',
      },
      {
        level: 2,
        title: 'Inspect the error attributes in Log Explorer',
        body: 'Filter `service:voyager-gateway status:error` and inspect `error.kind` and the correlated Trace.',
      },
      {
        level: 3,
        title: 'Confirm in Error Tracking and APM',
        body: 'Error Tracking shows `ChaosInjectedError` on `voyager-gateway` with no red child spans.',
      },
    ],
    diagnosisQuestions: [
      {
        id: 'q1',
        prompt: 'Which service is the root cause of the 500 errors?',
        options: [
          { id: 'a', label: 'voyager-gateway (failing at the edge without downstream failure)' },
          { id: 'b', label: 'voyager-search' },
          { id: 'c', label: 'voyager-booking' },
          { id: 'd', label: 'Postgres database' },
        ],
        correctOptionId: 'a',
        explanation: 'Errors start and end on `voyager-gateway` with no failing downstream spans.',
      },
      {
        id: 'q2',
        prompt: 'What Datadog feature links a log line directly to its distributed trace?',
        options: [
          { id: 'a', label: 'Trace-Log Correlation via `dd.trace_id` and `dd.span_id`' },
          { id: 'b', label: 'Synthetic Browser Tests' },
          { id: 'c', label: 'Host Map' },
          { id: 'd', label: 'DBM Explain Plans' },
        ],
        correctOptionId: 'a',
        explanation: 'Injecting `dd.trace_id` and `dd.span_id` connects Log Explorer to APM.',
      },
      {
        id: 'q3',
        prompt: 'Cert Concept: Why create a Facet on attributes like `error.kind`?',
        options: [
          { id: 'a', label: 'Fast filtering, grouping, and analytics in Log Explorer & Dashboards' },
          { id: 'b', label: 'Required before the Agent can collect container logs' },
          { id: 'c', label: 'Automatically redacts PII' },
          { id: 'd', label: 'Prevents S3 archiving' },
        ],
        correctOptionId: 'a',
        explanation: 'Facets index qualitative attributes for filtering and log analytics.',
      },
    ],
    solution: {
      summary: '`voyager-gateway` failed 25% of requests with HTTP 500 (`ChaosInjectedError`).',
      remediation: 'Roll back the bad gateway config and confirm error-rate monitor recovery.',
      walkthrough: [
        {
          place: 'Log Explorer',
          look: 'Filter `service:voyager-gateway status:error`',
          kind: 'logs',
          query: 'service:voyager-gateway status:error',
        },
        {
          place: 'Error Tracking',
          look: 'Grouped `ChaosInjectedError` issue on `voyager-gateway`',
          kind: 'errors',
          query: 'service:voyager-gateway',
        },
      ],
      certObjectives: [
        'Log Explorer search syntax',
        'Trace-Log correlation',
        'Unified Service Tagging',
      ],
    },
  },
  {
    id: 'CASE-203',
    difficulty: 'medium',
    priority: 'P2',
    certification: 'Database Monitoring',
    products: ['Database Monitoring', 'APM'],
    title: "Power users report 'My Bookings' page timing out while Search stays fast",
    reporter: 'Aisha Patel — Account Experience Team',
    ticket:
      "Frequent travelers say their 'My Bookings' page suddenly times out while flight search looks normal. Use APM and DBM to diagnose Postgres.",
    expectedSignalWindow: 'Visible within 2 minutes on `GET /bookings/mine`.',
    flags: { db_drop_index: true, db_n_plus_one: true },
    hints: [
      {
        level: 1,
        title: 'Check APM Traces for GET /bookings/mine',
        body: 'Filter APM Traces to `service:voyager-booking resource_name:*mine*`.',
      },
      {
        level: 2,
        title: 'Look at query count and query plan',
        body: 'Notice the N+1 staircase of SQL spans and open Database Monitoring.',
      },
      {
        level: 3,
        title: 'Inspect the Postgres Explain Plan in DBM',
        body: 'DBM shows a Sequential Scan across 400k rows because `idx_bookings_user_id_created_at` was dropped.',
      },
    ],
    diagnosisQuestions: [
      {
        id: 'q1',
        prompt: 'What two database pathologies are slowing down `GET /bookings/mine`?',
        options: [
          { id: 'a', label: 'Missing index (Sequential Scans) + N+1 query loop' },
          { id: 'b', label: 'Advisory lock contention' },
          { id: 'c', label: 'Redis evictions' },
          { id: 'd', label: 'Kafka consumer pause' },
        ],
        correctOptionId: 'a',
        explanation: 'Both `db_drop_index` and `db_n_plus_one` are active.',
      },
      {
        id: 'q2',
        prompt: 'Which DBM view shows Postgres switching from Index Scan to Sequential Scan?',
        options: [
          { id: 'a', label: 'Query Samples / Explain Plans' },
          { id: 'b', label: 'RUM Session Replay' },
          { id: 'c', label: 'Synthetics SSL' },
          { id: 'd', label: 'Log Archiving' },
        ],
        correctOptionId: 'a',
        explanation: 'DBM collects sampled Explain Plans showing Seq Scan vs. Index Scan.',
      },
      {
        id: 'q3',
        prompt: 'Cert Concept: Which Postgres extension is required for Datadog DBM query metrics?',
        options: [
          { id: 'a', label: '`pg_stat_statements`' },
          { id: 'b', label: '`postgis`' },
          { id: 'c', label: '`pgcrypto`' },
          { id: 'd', label: '`uuid-ossp`' },
        ],
        correctOptionId: 'a',
        explanation: 'DBM requires `pg_stat_statements` in `shared_preload_libraries`.',
      },
    ],
    solution: {
      summary: 'Dropped `idx_bookings_user_id_created_at` + N+1 loop in `voyager-booking`.',
      remediation: 'Recreate the index concurrently and replace the N+1 loop with a JOIN.',
      walkthrough: [
        {
          place: 'APM Traces',
          look: 'Slow `GET /bookings/mine` traces',
          kind: 'traces',
          query: 'service:voyager-booking resource_name:*mine*',
        },
        {
          place: 'Database Monitoring',
          look: 'Explain Plan showing `Seq Scan` on `voyager.bookings`',
          kind: 'dbm',
        },
      ],
      certObjectives: [
        'DBM Query Metrics & Explain Plans',
        'Correlating APM DB spans with DBM',
        'Identifying N+1 and Sequential Scans',
      ],
    },
  },
  {
    id: 'CASE-301',
    difficulty: 'hard',
    priority: 'P1',
    certification: 'APM & Distributed Tracing',
    products: ['APM', 'Infrastructure', 'Monitors', 'Incident Management'],
    title: 'Platform-wide cascade: 429s, 503s, and checkout failures under 2x load',
    reporter: 'Elena Rostova — Incident Commander',
    ticket:
      'Sev-1! Under 2x traffic, search is throwing 429 Too Many Requests and 503 errors, and checkout holds are failing. Reconstruct the causal chain.',
    expectedSignalWindow: 'API load doubles; search 429/503 errors appear within 1–2 minutes.',
    loadMultiplier: 2,
    flags: {
      redis_disabled: true,
      cache_ttl_seconds: 1,
      gds_rate_limit_aggressive: true,
      gds_latency_ms: 800,
      gds_error_rate: 0.1,
    },
    hints: [
      {
        level: 1,
        title: 'Check Redis cache hit ratio',
        body: 'Look at `Voyager — Data Layer` for Redis hit ratio alongside `mock-gds` throughput.',
      },
      {
        level: 2,
        title: 'Inspect search error traces',
        body: 'Filter `service:voyager-search status:error` and inspect 429/503 `mock-gds` spans.',
      },
      {
        level: 3,
        title: 'Connect the cascade',
        body: 'Disabled Redis drove 20x fan-out to `mock-gds`, tripping 429 rate limits.',
      },
    ],
    diagnosisQuestions: [
      {
        id: 'q1',
        prompt: 'What triggered the fan-out causing `mock-gds` HTTP 429 rate limits?',
        options: [
          { id: 'a', label: 'Redis caching disabled (0% hit ratio), sending every search to GDS' },
          { id: 'b', label: 'Dropped Postgres index' },
          { id: 'c', label: 'AI support bot' },
          { id: 'd', label: 'Kafka consumer lag' },
        ],
        correctOptionId: 'a',
        explanation: 'Bypassing Redis sent 100% of search traffic to `mock-gds`, triggering 429s.',
      },
      {
        id: 'q2',
        prompt: 'Which combination of Datadog views best proves this multi-layer cascade?',
        options: [
          { id: 'a', label: 'Redis integration metrics + APM Traces + Incident Timeline / Notebook' },
          { id: 'b', label: 'Only RUM Core Web Vitals' },
          { id: 'c', label: 'Only Postgres Explain Plans' },
          { id: 'd', label: 'Only memory flame graphs' },
        ],
        correctOptionId: 'a',
        explanation: 'Correlating cache metrics with APM traces in a Notebook/Incident tells the full story.',
      },
      {
        id: 'q3',
        prompt: 'Cert Concept: What is a Composite Monitor best used for?',
        options: [
          { id: 'a', label: 'Combining multiple monitors with boolean logic to reduce alert noise' },
          { id: 'b', label: 'Collecting StatsD metrics' },
          { id: 'c', label: 'Uploading JS source maps' },
          { id: 'd', label: 'Re-indexing S3 logs' },
        ],
        correctOptionId: 'a',
        explanation: 'Composite monitors combine sub-monitors with boolean logic (`&&`, `||`, `!`).',
      },
    ],
    solution: {
      summary: 'Redis bypass + TTL=1s under 2x load caused GDS 429 rate limits and 503 cascades.',
      remediation: 'Restore Redis caching with request coalescing and backoff on 429s.',
      walkthrough: [
        {
          place: 'APM Traces',
          look: 'Search error traces with 429 `mock-gds` spans',
          kind: 'traces',
          query: 'service:voyager-search status:error',
        },
        {
          place: 'Voyager — Data Layer',
          look: 'Redis cache hit ratio drop',
          kind: 'dashboards',
          query: 'Voyager',
        },
      ],
      certObjectives: [
        'Correlating cache metrics with APM traces',
        'Composite Monitors',
        'Incident Management & Notebooks',
      ],
    },
  },
];
