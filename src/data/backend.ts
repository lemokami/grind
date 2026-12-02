import type { Difficulty, Question } from '../types'

const HI = 'https://www.hellointerview.com/learn/system-design'

/** Hello Interview technology deep dives (verified 2026-12-02). Know how each one works and when to reach for it. */
const TECH: [string, string][] = [
  ['postgres', 'PostgreSQL'],
  ['redis', 'Redis'],
  ['kafka', 'Kafka'],
  ['dynamodb', 'DynamoDB'],
  ['cassandra', 'Cassandra'],
  ['elasticsearch', 'Elasticsearch'],
  ['api-gateway', 'API Gateway'],
  ['zookeeper', 'ZooKeeper'],
  ['flink', 'Flink'],
  ['change-data-capture', 'Change Data Capture'],
  ['temporal', 'Temporal (durable workflows)'],
  ['time-series-databases', 'Time-series Databases'],
  ['vector-databases', 'Vector Databases'],
  ['proximity-search', 'Proximity Search (geo indexes)'],
  ['data-structures-for-big-data', 'Data Structures for Big Data'],
]

/** Hello Interview backend patterns: the recurring problems behind most designs. */
const PATTERNS: [string, string][] = [
  ['scaling-reads', 'Scaling Reads'],
  ['scaling-writes', 'Scaling Writes'],
  ['dealing-with-contention', 'Dealing with Contention'],
  ['realtime-updates', 'Real-time Updates'],
  ['long-running-tasks', 'Managing Long-running Tasks'],
  ['multi-step-processes', 'Multi-step Processes'],
  ['large-blobs', 'Handling Large Blobs'],
]

/** LeetCode concurrency problems. [slug, title, difficulty, premium] */
const CONCURRENCY: [string, string, Difficulty, boolean?][] = [
  ['print-in-order', 'Print in Order', 'easy'],
  ['print-foobar-alternately', 'Print FooBar Alternately', 'medium'],
  ['print-zero-even-odd', 'Print Zero Even Odd', 'medium'],
  ['building-h2o', 'Building H2O', 'medium'],
  ['fizz-buzz-multithreaded', 'Fizz Buzz Multithreaded', 'medium'],
  ['the-dining-philosophers', 'The Dining Philosophers', 'medium'],
  ['design-bounded-blocking-queue', 'Design Bounded Blocking Queue', 'medium', true],
  ['web-crawler-multithreaded', 'Web Crawler Multithreaded', 'medium', true],
]

/** CodeCrafters build-your-own projects: the deepest way to learn backend internals. Multi-day, mostly paid. */
const PROJECTS: [string, string, string][] = [
  ['http-server', 'Build your own HTTP server', 'TCP, HTTP/1.1 parsing, concurrency'],
  ['redis', 'Build your own Redis', 'TCP servers, the RESP protocol, replication'],
  ['sqlite', 'Build your own SQLite', 'B-trees, file formats, SQL parsing'],
  ['kafka', 'Build your own Kafka', 'Log storage, the Kafka wire protocol'],
  ['git', 'Build your own Git', 'Content-addressed storage, packfiles'],
  ['dns-server', 'Build your own DNS server', 'UDP, the DNS protocol, forwarding'],
  ['shell', 'Build your own Shell', 'Processes, parsing, builtins'],
]

export const BACKEND_QUESTIONS: Question[] = [
  ...TECH.map(([slug, title], i): Question => ({
    id: `hi-tech-${slug}`,
    track: 'backend',
    title,
    url: `${HI}/deep-dives/${slug}`,
    prompt: `Without notes: what is ${title.split(' (')[0]} good at, how does it work underneath, how does it scale and fail, and when would you not use it? Then read the deep dive.`,
    source: 'hellointerview',
    level: i < 6 ? 'junior' : 'senior',
    lists: ['hi-tech'],
    tags: ['technology'],
    order: i * 2,
  })),
  ...PATTERNS.map(([slug, title], i): Question => ({
    id: `hi-pattern-${slug}`,
    track: 'backend',
    title: `Pattern: ${title}`,
    url: `${HI}/patterns/${slug}`,
    prompt: 'Sketch the problem, two or three ways to solve it and their trade-offs, then compare with the write-up.',
    source: 'hellointerview',
    level: 'senior',
    lists: ['hi-patterns'],
    tags: ['pattern'],
    order: i * 2 + 1,
  })),
  ...CONCURRENCY.map(([slug, title, d, premium], i): Question => ({
    id: `lc-${slug}`,
    track: 'backend',
    title,
    url: `https://leetcode.com/problems/${slug}/`,
    source: 'leetcode',
    difficulty: d,
    level: 'junior',
    lists: ['lc-concurrency'],
    tags: ['concurrency'],
    order: 3 + i * 2,
    premium: premium || undefined,
  })),
  ...PROJECTS.map(([slug, title, what], i): Question => ({
    id: `cc-${slug}`,
    track: 'backend',
    title,
    url: `https://app.codecrafters.io/courses/${slug}/overview`,
    prompt: `A multi-day project (${what}). Do one stage per session and rate how that stage went.`,
    source: 'codecrafters',
    level: 'staff',
    lists: ['codecrafters'],
    tags: ['project'],
    order: 200 + i,
    premium: true,
  })),
]
