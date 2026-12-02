import type { Difficulty, Level, Question } from '../types'

const HI = 'https://www.hellointerview.com/learn'

/** Hello Interview core concepts: quick to review, good spaced-repetition material for everyone. */
const CORE_CONCEPTS: [string, string][] = [
  ['networking-essentials', 'Networking Essentials'],
  ['api-design', 'API Design'],
  ['data-modeling', 'Data Modeling'],
  ['caching', 'Caching'],
  ['sharding', 'Sharding'],
  ['consistent-hashing', 'Consistent Hashing'],
  ['cap-theorem', 'CAP Theorem'],
  ['db-indexing', 'Database Indexing'],
  ['numbers-to-know', 'Numbers to Know'],
]

/** Hello Interview system design problem breakdowns, captured 2026-12-02, in site order. */
const BREAKDOWNS: [string, string, 'e' | 'm' | 'h'][] = [
  ['bitly', 'URL Shortener (Bitly)', 'e'],
  ['dropbox', 'Dropbox', 'e'],
  ['yelp', 'Yelp', 'e'],
  ['gopuff', 'Local Delivery Service (Gopuff)', 'e'],
  ['ticketmaster', 'Ticketmaster', 'm'],
  ['instagram', 'Instagram', 'm'],
  ['fb-news-feed', 'FB News Feed', 'm'],
  ['tinder', 'Tinder', 'm'],
  ['leetcode', 'LeetCode', 'm'],
  ['whatsapp', 'WhatsApp', 'm'],
  ['strava', 'Strava', 'm'],
  ['distributed-cache', 'Distributed Cache', 'm'],
  ['distributed-rate-limiter', 'Rate Limiter', 'm'],
  ['online-auction', 'Online Auction', 'm'],
  ['youtube', 'YouTube', 'm'],
  ['job-scheduler', 'Job Scheduler', 'm'],
  ['fb-live-comments', 'FB Live Comments', 'm'],
  ['google-news', 'News Aggregator (Google News)', 'm'],
  ['camelcamelcamel', 'Price Tracking Service (CamelCamelCamel)', 'm'],
  ['notification-system', 'Notification System', 'm'],
  ['top-k', 'YouTube Top K', 'h'],
  ['uber', 'Uber', 'h'],
  ['robinhood', 'Robinhood', 'h'],
  ['google-docs', 'Google Docs', 'h'],
  ['web-crawler', 'Web Crawler', 'h'],
  ['ad-click-aggregator', 'Ad Click Aggregator', 'h'],
  ['fb-post-search', 'FB Post Search', 'h'],
  ['payment-system', 'Payment System', 'h'],
  ['metrics-monitoring', 'Metrics Monitoring', 'h'],
  ['online-chess', 'Online Chess', 'h'],
  ['chatgpt', 'ChatGPT', 'h'],
  ['flash-sale', 'Flash Sale', 'h'],
]

const DIFF: Record<string, Difficulty> = { e: 'easy', m: 'medium', h: 'hard' }
const hldLevel = (d: string): Level => (d === 'e' ? 'junior' : d === 'm' ? 'senior' : 'staff')

export const SYSTEM_DESIGN_QUESTIONS: Question[] = [
  ...CORE_CONCEPTS.map(([slug, title], i): Question => ({
    id: `hi-concept-${slug}`,
    track: 'system-design',
    title: `Concept: ${title}`,
    url: `${HI}/system-design/core-concepts/${slug}`,
    source: 'hellointerview',
    level: 'junior',
    lists: ['hi-core-concepts'],
    tags: ['concept'],
    order: i * 3, // interleave concepts with the first breakdowns
  })),
  ...BREAKDOWNS.map(([slug, title, d], i): Question => ({
    id: `hi-${slug}`,
    track: 'system-design',
    title,
    url: `${HI}/system-design/problem-breakdowns/${slug}`,
    source: 'hellointerview',
    difficulty: DIFF[d],
    level: hldLevel(d),
    lists: ['hi-breakdowns'],
    tags: ['breakdown'],
    order: i * 3 + 1,
  })),
]

// ---------------- Low-level design ----------------

const AWESOME_LLD = 'https://github.com/ashishps1/awesome-low-level-design/blob/main/problems'

/** Hello Interview LLD breakdowns. [slug, title, level] */
const HI_LLD: [string, string, Level][] = [
  ['connect-four', 'Connect Four', 'junior'],
  ['parking-lot', 'Parking Lot', 'junior'],
  ['elevator', 'Elevator Controller', 'junior'],
  ['amazon-locker', 'Amazon Locker', 'senior'],
  ['file-system', 'In-memory File System', 'senior'],
  ['bookmyshow', 'Movie Ticket Booking (BookMyShow)', 'senior'],
  ['logging-service', 'Logging Service', 'senior'],
  ['rate-limiter', 'Rate Limiter', 'senior'],
  ['inventory-management', 'Inventory Management', 'senior'],
]

/** ashishps1/awesome-low-level-design problems (skipping ones Hello Interview already covers). */
const REPO_LLD: [string, string, Level][] = [
  ['tic-tac-toe', 'Tic-Tac-Toe', 'junior'],
  ['vending-machine', 'Vending Machine', 'junior'],
  ['lru-cache', 'LRU Cache', 'junior'],
  ['snake-and-ladder', 'Snake and Ladder', 'junior'],
  ['traffic-signal', 'Traffic Signal Controller', 'junior'],
  ['atm', 'ATM', 'junior'],
  ['coffee-vending-machine', 'Coffee Vending Machine', 'junior'],
  ['library-management-system', 'Library Management System', 'junior'],
  ['splitwise', 'Splitwise', 'senior'],
  ['task-management-system', 'Task Management System', 'senior'],
  ['stack-overflow', 'Stack Overflow', 'senior'],
  ['hotel-management-system', 'Hotel Management System', 'senior'],
  ['car-rental-system', 'Car Rental System', 'senior'],
  ['chess-game', 'Chess', 'senior'],
  ['pub-sub-system', 'Pub/Sub System', 'senior'],
  ['digital-wallet-service', 'Digital Wallet', 'senior'],
  ['online-auction-system', 'Online Auction System', 'senior'],
  ['restaurant-management-system', 'Restaurant Management System', 'senior'],
  ['course-registration-system', 'Course Registration System', 'senior'],
  ['concert-ticket-booking-system', 'Concert Ticket Booking', 'senior'],
  ['ride-sharing-service', 'Ride Sharing (Uber)', 'staff'],
  ['food-delivery-service', 'Food Delivery Service', 'staff'],
  ['airline-management-system', 'Airline Management System', 'staff'],
  ['online-stock-brokerage-system', 'Online Stock Brokerage', 'staff'],
  ['online-shopping-service', 'Online Shopping (Amazon)', 'staff'],
  ['social-networking-service', 'Social Network (Facebook)', 'staff'],
  ['linkedin', 'LinkedIn', 'staff'],
  ['music-streaming-service', 'Music Streaming (Spotify)', 'staff'],
  ['cricinfo', 'Cricinfo (live scores)', 'staff'],
]

/** Our own prompts for concurrency-heavy designs that staff loops like to ask. */
const OWN_LLD: [string, string, string][] = [
  ['thread-safe-lru-cache', 'Thread-safe LRU Cache', 'Design an LRU cache that is safe under concurrent get/put. Discuss lock granularity, striping, and read-heavy optimisations.'],
  ['concurrent-task-scheduler', 'Task Scheduler with Worker Pool', 'Design a scheduler that runs delayed and recurring tasks on N workers, with cancellation, retries and graceful shutdown.'],
  ['bounded-blocking-queue', 'Bounded Blocking Queue', 'Implement a producer/consumer queue with capacity, blocking put/take and timeouts. Then extend to multiple priorities.'],
  ['in-memory-kv-with-transactions', 'In-memory KV Store with Transactions', 'Design a key-value store supporting BEGIN / COMMIT / ROLLBACK (nested), TTLs, and snapshot reads.'],
  ['pub-sub-backpressure', 'Pub/Sub with Backpressure', 'Design an in-process pub/sub with topics, ordered delivery per subscriber, slow-consumer handling and at-least-once semantics.'],
]

export const LLD_QUESTIONS: Question[] = [
  ...HI_LLD.map(([slug, title, level], i): Question => ({
    id: `hi-lld-${slug}`,
    track: 'lld',
    title,
    url: `${HI}/low-level-design/problem-breakdowns/${slug}`,
    source: 'hellointerview',
    level,
    lists: ['hi-lld'],
    tags: ['ood'],
    order: i * 2,
  })),
  ...REPO_LLD.map(([slug, title, level], i): Question => ({
    id: `lld-${slug}`,
    track: 'lld',
    title,
    url: `${AWESOME_LLD}/${slug}.md`,
    source: 'github',
    level,
    lists: ['awesome-lld'],
    tags: ['ood'],
    order: i * 2 + 1,
  })),
  ...OWN_LLD.map(([slug, title, prompt], i): Question => ({
    id: `lld-own-${slug}`,
    track: 'lld',
    title,
    prompt,
    source: 'custom',
    level: 'staff',
    lists: [],
    tags: ['concurrency'],
    order: 100 + i,
  })),
]
