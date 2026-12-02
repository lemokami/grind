import type { Difficulty, Level, Question } from '../types'

const DIFF: Record<string, Difficulty> = { e: 'easy', m: 'medium', h: 'hard' }

/** LeetCode "Top SQL 50" study plan, in plan order. [slug, title, difficulty, topic] */
const SQL50: [string, string, 'e' | 'm' | 'h', string][] = [
  ['recyclable-and-low-fat-products', 'Recyclable and Low Fat Products', 'e', 'select'],
  ['find-customer-referee', 'Find Customer Referee', 'e', 'select'],
  ['big-countries', 'Big Countries', 'e', 'select'],
  ['article-views-i', 'Article Views I', 'e', 'select'],
  ['invalid-tweets', 'Invalid Tweets', 'e', 'select'],
  ['replace-employee-id-with-the-unique-identifier', 'Replace Employee ID With The Unique Identifier', 'e', 'joins'],
  ['product-sales-analysis-i', 'Product Sales Analysis I', 'e', 'joins'],
  ['customer-who-visited-but-did-not-make-any-transactions', 'Customer Who Visited but Did Not Make Any Transactions', 'e', 'joins'],
  ['rising-temperature', 'Rising Temperature', 'e', 'joins'],
  ['average-time-of-process-per-machine', 'Average Time of Process per Machine', 'e', 'joins'],
  ['employee-bonus', 'Employee Bonus', 'e', 'joins'],
  ['students-and-examinations', 'Students and Examinations', 'e', 'joins'],
  ['managers-with-at-least-5-direct-reports', 'Managers with at Least 5 Direct Reports', 'm', 'joins'],
  ['confirmation-rate', 'Confirmation Rate', 'm', 'joins'],
  ['not-boring-movies', 'Not Boring Movies', 'e', 'aggregation'],
  ['average-selling-price', 'Average Selling Price', 'e', 'aggregation'],
  ['project-employees-i', 'Project Employees I', 'e', 'aggregation'],
  ['percentage-of-users-attended-a-contest', 'Percentage of Users Attended a Contest', 'e', 'aggregation'],
  ['queries-quality-and-percentage', 'Queries Quality and Percentage', 'e', 'aggregation'],
  ['monthly-transactions-i', 'Monthly Transactions I', 'm', 'aggregation'],
  ['immediate-food-delivery-ii', 'Immediate Food Delivery II', 'm', 'aggregation'],
  ['game-play-analysis-iv', 'Game Play Analysis IV', 'm', 'aggregation'],
  ['number-of-unique-subjects-taught-by-each-teacher', 'Number of Unique Subjects Taught by Each Teacher', 'e', 'group-by'],
  ['user-activity-for-the-past-30-days-i', 'User Activity for the Past 30 Days I', 'e', 'group-by'],
  ['product-sales-analysis-iii', 'Product Sales Analysis III', 'm', 'group-by'],
  ['classes-with-at-least-5-students', 'Classes With at Least 5 Students', 'e', 'group-by'],
  ['find-followers-count', 'Find Followers Count', 'e', 'group-by'],
  ['biggest-single-number', 'Biggest Single Number', 'e', 'group-by'],
  ['customers-who-bought-all-products', 'Customers Who Bought All Products', 'm', 'group-by'],
  ['the-number-of-employees-which-report-to-each-employee', 'The Number of Employees Which Report to Each Employee', 'e', 'advanced-joins'],
  ['primary-department-for-each-employee', 'Primary Department for Each Employee', 'e', 'advanced-joins'],
  ['triangle-judgement', 'Triangle Judgement', 'e', 'advanced-joins'],
  ['consecutive-numbers', 'Consecutive Numbers', 'm', 'advanced-joins'],
  ['product-price-at-a-given-date', 'Product Price at a Given Date', 'm', 'advanced-joins'],
  ['last-person-to-fit-in-the-bus', 'Last Person to Fit in the Bus', 'm', 'advanced-joins'],
  ['count-salary-categories', 'Count Salary Categories', 'm', 'advanced-joins'],
  ['employees-whose-manager-left-the-company', 'Employees Whose Manager Left the Company', 'e', 'subqueries'],
  ['exchange-seats', 'Exchange Seats', 'm', 'subqueries'],
  ['movie-rating', 'Movie Rating', 'm', 'subqueries'],
  ['restaurant-growth', 'Restaurant Growth', 'm', 'window-functions'],
  ['friend-requests-ii-who-has-the-most-friends', 'Friend Requests II: Who Has the Most Friends', 'm', 'subqueries'],
  ['investments-in-2016', 'Investments in 2016', 'm', 'subqueries'],
  ['department-top-three-salaries', 'Department Top Three Salaries', 'h', 'window-functions'],
  ['fix-names-in-a-table', 'Fix Names in a Table', 'e', 'strings'],
  ['patients-with-a-condition', 'Patients With a Condition', 'e', 'strings'],
  ['delete-duplicate-emails', 'Delete Duplicate Emails', 'e', 'strings'],
  ['second-highest-salary', 'Second Highest Salary', 'm', 'subqueries'],
  ['group-sold-products-by-the-date', 'Group Sold Products By The Date', 'e', 'strings'],
  ['list-the-products-ordered-in-a-period', 'List the Products Ordered in a Period', 'e', 'strings'],
  ['find-users-with-valid-e-mails', 'Find Users With Valid E-Mails', 'e', 'strings'],
]

/** DataLemur free SQL questions, captured 2026-12-02 from datalemur.com/questions?category=SQL. */
const DATALEMUR = `
sql-histogram-tweets|Histogram of Tweets|e
matching-skills|Data Science Skills|e
sql-page-with-no-likes|Page With No Likes|e
tesla-unfinished-parts|Unfinished Parts|e
laptop-mobile-viewership|Laptop vs. Mobile Viewership|e
sql-average-post-hiatus-1|Average Post Hiatus (Part 1)|e
teams-power-users|Teams Power Users|e
duplicate-job-listings|Duplicate Job Listings|e
completed-trades|Cities With Completed Trades|e
sql-avg-review-ratings|Average Review Ratings|e
sql-well-paid-employees|Well Paid Employees|e
final-account-balance|Final Account Balance|e
click-through-rate|App Click-through Rate (CTR)|e
second-day-confirmation|Second Day Confirmation|e
cards-issued-difference|Cards Issued Difference|e
sql-ibm-db2-product-analytics|IBM db2 Product Analytics|e
alibaba-compressed-mean|Compressed Mean|e
top-profitable-drugs|Pharmacy Analytics (Part 1)|e
non-profitable-drugs|Pharmacy Analytics (Part 2)|e
total-drugs-sales|Pharmacy Analytics (Part 3)|e
frequent-callers|Patient Support Analysis (Part 1)|e
sql-third-transaction|User's Third Transaction|m
sql-second-highest-salary|Second Highest Salary|m
time-spent-snaps|Sending vs. Opening Snaps|m
rolling-average-tweets|Tweets' Rolling Averages|m
sql-highest-grossing|Highest-Grossing Items|m
sql-top-three-salaries|Top Three Salaries|m
signup-confirmation-rate|Signup Activation Rate|m
supercloud-customer|Supercloud Customer|m
odd-even-measurements|Odd and Even Measurements|m
histogram-users-purchases|Histogram of Users and Purchases|m
sql-swapped-food-delivery|Swapped Food Delivery|m
card-launch-success|Card Launch Success|m
international-call-percentage|International Call Percentage|m
uncategorized-calls-percentage|Patient Support Analysis (Part 2)|m
sql-bloomberg-stock-min-max-1|FAANG Stock Min-Max (Part 1)|m
amazon-shopping-spree|User Shopping Sprees|m
alibaba-compressed-mode|Compressed Mode|m
best-selling-products|Best-Selling Product|m
spotify-streaming-history|Spotify Streaming History|m
user-retention|Active User Retention|h
yoy-growth-rate|Y-on-Y Growth Rate|h
median-search-freq|Median Google Search Frequency|h
updated-status|Advertiser Status|h
pizzas-topping-cost|3-Topping Pizzas|h
total-utilization-time|Server Utilization Time|h
prime-warehouse-storage|Maximize Prime Item Inventory|h
patient-call-history|Patient Support Analysis (Part 3)|h
long-calls-growth|Patient Support Analysis (Part 4)|h
consecutive-filing-years|Consecutive Filing Years|h
marketing-touch-streak|Marketing Touch Streak|h
reactivated-users|Reactivated Users|h
repeated-payments|Repeated Payments|h
senior-managers-reportees|Senior Managers|h
`

const dlLevel = (d: string): Level => (d === 'e' ? 'junior' : d === 'm' ? 'senior' : 'staff')

export const SQL_QUESTIONS: Question[] = [
  ...SQL50.map(([slug, title, d, topic], i): Question => ({
    id: `lc-${slug}`,
    track: 'sql',
    title,
    url: `https://leetcode.com/problems/${slug}/`,
    source: 'leetcode',
    difficulty: DIFF[d],
    level: d === 'h' ? 'senior' : 'junior',
    lists: ['sql50'],
    tags: [topic],
    order: i,
  })),
  ...DATALEMUR.trim()
    .split('\n')
    .map((line, i): Question => {
      const [slug, title, d] = line.split('|')
      return {
        id: `dl-${slug}`,
        track: 'sql',
        title,
        url: `https://datalemur.com/questions/${slug}`,
        source: 'datalemur',
        difficulty: DIFF[d],
        level: dlLevel(d),
        lists: ['datalemur'],
        tags: [],
        order: 100 + i,
      }
    }),
]
