import type { Difficulty, Level, Question, Track } from '../types'

/**
 * GreatFrontEnd catalog, captured 2026-12-02 from greatfrontend.com question listings.
 * Row format: format|slug|title|difficulty(e/m/h)|access(f=free, s=standard/free-with-account, p=premium)|importance(h/m/l)
 */
const CATALOG = `
javascript|api-client|API Client|m|p|l
javascript|array-at|Array.prototype.at|e|p|m
javascript|array-concat|Array.prototype.concat|m|p|m
javascript|array-filter|Array.prototype.filter|e|p|m
javascript|array-map|Array.prototype.map|e|p|m
javascript|array-reduce|Array.prototype.reduce|e|s|m
javascript|array-with|Array.prototype.with|e|p|m
javascript|backbone-model|Backbone Model|h|p|m
javascript|camel-case-keys|Camel Case Keys|m|p|m
javascript|class-variance-authority|Class Variance Authority|m|p|m
javascript|class-variance-authority-ii|Class Variance Authority II|h|p|m
javascript|classnames|Classnames|m|f|m
javascript|classnames-ii|Classnames II|h|p|m
javascript|count-by|Count By|m|s|l
javascript|curry|Curry|m|s|m
javascript|curry-iii|Curry III|h|p|l
javascript|cycle|Cycle|e|s|l
javascript|data-merging|Data Merging|m|p|h
javascript|data-selection|Data Selection|h|p|h
javascript|debounce|Debounce|m|f|h
javascript|debounce-ii|Debounce II|m|p|h
javascript|deep-clone|Deep Clone|m|f|h
javascript|deep-clone-ii|Deep Clone II|h|p|m
javascript|deep-equal|Deep Equal|m|s|m
javascript|deep-omit|Deep Omit|m|s|l
javascript|deep-set|Deep Set|m|s|l
javascript|drizzle-query-builder|Drizzle Query Builder|h|p|l
javascript|event-delegation|Event Delegation|m|p|m
javascript|event-emitter|Event Emitter|m|f|m
javascript|event-emitter-ii|Event Emitter II|m|p|m
javascript|extract-anchor-elements|Extract Anchor Elements|m|s|l
javascript|fetch-with-retries|Fetch With Retries|m|p|m
javascript|flatten|Flatten|m|f|h
javascript|function-apply|Function.prototype.apply|e|p|m
javascript|function-bind|Function.prototype.bind|e|p|m
javascript|function-call|Function.prototype.call|e|s|m
javascript|get-elements-by-class-name|getElementsByClassName|m|s|m
javascript|get-elements-by-style|getElementsByStyle|m|p|m
javascript|get-elements-by-tag-name-hierarchy|getElementsByTagNameHierarchy|h|p|l
javascript|html-serializer|HTML Serializer|m|p|l
javascript|immer|Immer|h|p|m
javascript|immutability-utilities|Immutability Utilities|m|p|m
javascript|immutable-array|Immutable Array|m|p|m
javascript|jquery-css|jQuery.css|e|p|m
javascript|json-patch|JSON Patch|m|s|l
javascript|json-stringify|JSON.stringify|m|p|l
javascript|json-stringify-ii|JSON.stringify II|h|p|l
javascript|list-format|List Format|m|s|m
javascript|lowest-hiding-element|Lowest Hiding Element|m|s|l
javascript|make-counter|Make Counter|e|s|l
javascript|map-async-limit|Map Async Limit|m|s|l
javascript|mean|Mean|e|s|l
javascript|memoize|Memoize|m|s|l
javascript|middlewares|Middlewares|m|p|h
javascript|min-by|Min By|e|s|l
javascript|mini-orm-iii|Mini Object-relational Mapper III|h|p|l
javascript|mobx|MobX|h|p|m
javascript|object-update|Object Update|m|s|m
javascript|object-update-ii|Object Update II|h|p|m
javascript|observable|Observable|m|p|m
javascript|promise|Promise|m|p|h
javascript|promise-all|Promise.all|m|f|h
javascript|promise-all-settled|Promise.allSettled|m|p|m
javascript|promise-any|Promise.any|m|s|l
javascript|promise-ii|Promise II|h|p|h
javascript|promise-iii|Promise III|h|p|m
javascript|promise-race|Promise.race|e|p|m
javascript|promisify|Promisify|m|s|l
javascript|reading-order|Reading Order|e|s|l
javascript|redux-store|Redux Store|m|p|m
javascript|redux-store-ii|Redux Store II|m|p|m
javascript|rich-text-to-html|Rich Text to HTML|h|p|l
javascript|schema-validator-iii|Schema Validator III|h|p|l
javascript|spreadsheet-iii|Spreadsheet III|h|p|l
javascript|squash-object|Squash Object|m|s|l
javascript|styled-text-ranges-iii|Styled Text Ranges III|h|p|l
javascript|styled-text-ranges-iv|Styled Text Ranges IV|h|p|l
javascript|superjson-ii|Superjson II|h|p|l
javascript|table-of-contents|Table of Contents|h|p|m
javascript|test-runner-iv|Test Runner IV|h|p|l
javascript|text-search|Text Search|m|p|m
javascript|throttle|Throttle|m|p|h
javascript|throttle-ii|Throttle II|m|p|m
javascript|toasts-manager|Toasts Manager|h|p|m
javascript|two-way-binding|Two-way Binding|e|p|m
javascript|type-utilities|Type Utilities|e|s|l
javascript|type-utilities-ii|Type Utilities II|e|s|l
javascript|undo-redo-manager-ii|Undo / Redo Manager II|h|p|l
javascript|undoable-database-ii|Undoable Database II|h|p|l
javascript|url-search-params|URLSearchParams|m|s|l
javascript|use-array|useArray|m|s|l
javascript|use-boolean|useBoolean|e|s|m
javascript|use-click-anywhere|useClickAnywhere|e|s|l
javascript|use-click-outside|useClickOutside|m|p|m
javascript|use-counter|useCounter|e|f|m
javascript|use-counter-ii|useCounter II|e|s|l
javascript|use-cycle|useCycle|e|s|l
javascript|use-debounce|useDebounce|m|s|l
javascript|use-event-listener|useEventListener|m|p|m
javascript|use-input-control|useInputControl|m|s|m
javascript|use-media-query|useMediaQuery|m|s|m
javascript|use-mediated-state|useMediatedState|m|s|l
javascript|use-query|useQuery|m|f|h
javascript|use-query-ii|useQuery II|m|s|h
javascript|use-set|useSet|m|s|l
javascript|use-timeout|useTimeout|m|s|l
javascript|use-window-size|useWindowSize|m|s|l
user-interface|accordion|Accordion|e|s|l
user-interface|auth-code-input|Auth Code Input|h|p|l
user-interface|contact-form|Contact Form|e|f|h
user-interface|counter|Counter|e|f|l
user-interface|data-table|Data Table|m|f|l
user-interface|data-table-iii|Data Table III|h|p|l
user-interface|data-table-iv|Data Table IV|h|p|l
user-interface|dice-roller|Dice Roller|m|s|l
user-interface|digital-clock|Digital Clock|m|s|m
user-interface|file-explorer|File Explorer|m|p|m
user-interface|file-explorer-ii|File Explorer II|m|p|m
user-interface|file-explorer-iii|File Explorer III|m|p|m
user-interface|holy-grail|Holy Grail|e|f|h
user-interface|image-carousel|Image Carousel|m|s|l
user-interface|image-carousel-iii|Image Carousel III|h|p|l
user-interface|job-board|Job Board|m|p|l
user-interface|like-button|Like Button|m|s|l
user-interface|modal-dialog|Modal Dialog|m|p|l
user-interface|modal-dialog-iv|Modal Dialog IV|h|p|l
user-interface|mortgage-calculator|Mortgage Calculator|e|s|l
user-interface|nested-checkboxes|Nested Checkboxes|h|p|l
user-interface|progress-bar|Progress Bar|e|p|m
user-interface|progress-bars|Progress Bars|e|s|l
user-interface|progress-bars-iv|Progress Bars IV|h|p|l
user-interface|selectable-cells|Selectable Cells|h|p|l
user-interface|signup-form|Signup Form|m|p|h
user-interface|star-rating|Star Rating|m|s|h
user-interface|stopwatch|Stopwatch|m|s|l
user-interface|tabs|Tabs|m|f|l
user-interface|temperature-converter|Temperature Converter|e|p|m
user-interface|tic-tac-toe|Tic-tac-toe|m|s|l
user-interface|tic-tac-toe-ii|Tic-tac-toe II|h|p|l
user-interface|todo-list|Todo List|m|f|h
user-interface|traffic-light|Traffic Light|m|f|l
user-interface|transfer-list|Transfer List|m|s|l
user-interface|transfer-list-ii|Transfer List II|h|p|l
user-interface|tweet|Tweet|e|p|m
user-interface|undoable-counter|Undoable Counter|m|p|l
user-interface|wordle|Wordle|h|p|l
system-design|autocomplete|Autocomplete|m|f|h
system-design|chat-application-messenger|Chat App (e.g. Messenger)|h|p|m
system-design|collaborative-editor-google-docs|Google Docs|h|p|m
system-design|collaborative-spreadsheet-google-sheets|Google Sheets|h|p|l
system-design|data-table|Data Table|m|p|m
system-design|design-drawing-tool-figma-canva|Design / Drawing Tool (e.g. Figma, Canva, Excalidraw)|h|p|m
system-design|dropdown-menu|Dropdown Menu|m|p|l
system-design|e-commerce-amazon|E-commerce Marketplace (e.g. Amazon)|m|p|m
system-design|email-client-outlook|Email Client (e.g. Microsoft Outlook)|m|p|l
system-design|image-carousel|Image Carousel|m|p|l
system-design|modal-dialog|Modal Dialog|m|p|l
system-design|music-streaming-spotify|Music Streaming (e.g. Spotify)|h|p|m
system-design|news-feed-facebook|News Feed (e.g. Facebook)|m|f|h
system-design|photo-sharing-instagram|Photo Sharing (e.g. Instagram)|m|p|l
system-design|pinterest|Pinterest|h|p|m
system-design|poll-widget|Poll Widget|m|p|l
system-design|rich-text-editor|Rich Text Editor|h|p|m
system-design|travel-booking-airbnb|Travel Booking (e.g. Airbnb)|m|p|m
system-design|video-conferencing-zoom|Video Conferencing (e.g. Zoom)|h|p|l
system-design|video-streaming-netflix|Video Streaming (e.g. Netflix)|h|p|m
quiz|describe-the-difference-between-a-cookie-sessionstorage-and-localstorage|Cookie vs sessionStorage vs localStorage|m|f|h
quiz|describe-the-difference-between-script-async-and-script-defer|<script> vs <script async> vs <script defer>|m|f|h
quiz|explain-hoisting|Explain hoisting|h|f|h
quiz|what-are-the-differences-between-variables-created-using-let-var-or-const|let vs var vs const|m|f|h
quiz|what-is-a-closure-and-how-why-would-you-use-one|What is a closure and why use one?|m|f|h
quiz|describe-event-bubbling|Event bubbling|m|f|h
quiz|explain-event-delegation|Event delegation|m|f|h
quiz|whats-the-difference-between-a-variable-that-is-null-undefined-or-undeclared-how-would-you-go-about-checking-for-any-of-these-states|null vs undefined vs undeclared|e|f|h
quiz|explain-the-differences-between-commonjs-modules-and-es-modules|CommonJS vs ES modules|h|f|h
quiz|what-is-event-loop-what-is-the-difference-between-call-stack-and-task-queue|The event loop|h|f|h
quiz|what-are-the-pros-and-cons-of-using-promises-instead-of-callbacks|Promises vs callbacks|m|f|h
quiz|describe-block-formatting-context-bfc-and-how-it-works|Block Formatting Context (BFC)|h|f|h
quiz|describe-z-index-and-how-stacking-context-is-formed|z-index and stacking context|h|f|h
quiz|explain-how-a-browser-determines-what-elements-match-a-css-selector|How browsers match CSS selectors|h|f|h
quiz|explain-your-understanding-of-the-box-model-and-how-you-would-tell-the-browser-in-css-to-render-your-layout-in-different-box-models|The CSS box model|m|f|h
quiz|is-there-any-reason-youd-want-to-use-translate-instead-of-absolute-positioning-or-vice-versa-and-why|translate() vs absolute positioning|h|f|h
quiz|what-does-box-sizing-border-box-do-what-are-its-advantages|box-sizing: border-box|m|f|h
quiz|what-is-the-css-display-property-and-can-you-give-a-few-examples-of-its-use|The CSS display property|m|f|h
quiz|whats-the-difference-between-a-relative-fixed-absolute-and-statically-positioned-element|relative / fixed / absolute / sticky / static|m|f|h
quiz|designing-or-developing-for-multilingual-sites|Building multilingual sites|h|f|h
quiz|whats-the-difference-between-inline-and-inline-block|block vs inline vs inline-block|e|f|h
`

/** GFE 75 study plan, in the order GreatFrontEnd lists it. */
const GFE75 = `javascript/debounce javascript/array-reduce javascript/classnames javascript/flatten javascript/throttle
user-interface/todo-list user-interface/contact-form user-interface/holy-grail user-interface/tabs user-interface/job-board
user-interface/accordion system-design/news-feed-facebook system-design/autocomplete javascript/type-utilities-ii
javascript/promise-all javascript/data-merging javascript/deep-clone javascript/event-emitter javascript/get-elements-by-style
javascript/function-call javascript/list-format javascript/map-async-limit javascript/deep-equal javascript/promise-any
javascript/deep-omit javascript/promisify javascript/memoize javascript/squash-object javascript/get-elements-by-class-name
quiz/describe-the-difference-between-a-cookie-sessionstorage-and-localstorage quiz/describe-the-difference-between-script-async-and-script-defer
quiz/explain-hoisting quiz/what-are-the-differences-between-variables-created-using-let-var-or-const
quiz/what-is-a-closure-and-how-why-would-you-use-one quiz/describe-event-bubbling quiz/explain-event-delegation
quiz/whats-the-difference-between-a-variable-that-is-null-undefined-or-undeclared-how-would-you-go-about-checking-for-any-of-these-states
quiz/explain-the-differences-between-commonjs-modules-and-es-modules quiz/what-is-event-loop-what-is-the-difference-between-call-stack-and-task-queue
quiz/what-are-the-pros-and-cons-of-using-promises-instead-of-callbacks quiz/describe-block-formatting-context-bfc-and-how-it-works
quiz/describe-z-index-and-how-stacking-context-is-formed quiz/explain-how-a-browser-determines-what-elements-match-a-css-selector
quiz/explain-your-understanding-of-the-box-model-and-how-you-would-tell-the-browser-in-css-to-render-your-layout-in-different-box-models
quiz/is-there-any-reason-youd-want-to-use-translate-instead-of-absolute-positioning-or-vice-versa-and-why
quiz/what-does-box-sizing-border-box-do-what-are-its-advantages quiz/what-is-the-css-display-property-and-can-you-give-a-few-examples-of-its-use
quiz/whats-the-difference-between-a-relative-fixed-absolute-and-statically-positioned-element quiz/designing-or-developing-for-multilingual-sites
quiz/whats-the-difference-between-inline-and-inline-block javascript/curry javascript/html-serializer javascript/json-stringify
user-interface/star-rating user-interface/image-carousel user-interface/progress-bars user-interface/like-button user-interface/traffic-light
user-interface/digital-clock user-interface/stopwatch user-interface/file-explorer user-interface/tic-tac-toe user-interface/transfer-list
user-interface/nested-checkboxes user-interface/modal-dialog user-interface/data-table user-interface/undoable-counter
system-design/image-carousel system-design/modal-dialog system-design/travel-booking-airbnb system-design/chat-application-messenger
system-design/video-streaming-netflix system-design/collaborative-editor-google-docs`
  .split(/\s+/)
  .filter(Boolean)

/** Quiz slugs that are about JavaScript itself (the rest are HTML/CSS/browser → frontend track). */
const JS_QUIZ = new Set([
  'explain-hoisting',
  'what-are-the-differences-between-variables-created-using-let-var-or-const',
  'what-is-a-closure-and-how-why-would-you-use-one',
  'describe-event-bubbling',
  'explain-event-delegation',
  'whats-the-difference-between-a-variable-that-is-null-undefined-or-undeclared-how-would-you-go-about-checking-for-any-of-these-states',
  'explain-the-differences-between-commonjs-modules-and-es-modules',
  'what-is-event-loop-what-is-the-difference-between-call-stack-and-task-queue',
  'what-are-the-pros-and-cons-of-using-promises-instead-of-callbacks',
])

const DIFF: Record<string, Difficulty> = { e: 'easy', m: 'medium', h: 'hard' }
const IMPORTANCE_RANK: Record<string, number> = { h: 0, m: 1, l: 2 }
const DIFF_RANK: Record<string, number> = { e: 0, m: 1, h: 2 }

const gfe75Index = new Map(GFE75.map((k, i) => [k, i]))

function trackFor(format: string, slug: string): Track {
  if (format === 'user-interface' || format === 'system-design') return 'frontend'
  if (format === 'quiz') return JS_QUIZ.has(slug) ? 'javascript' : 'frontend'
  // React hooks live under "javascript" on GFE, but they're frontend skills.
  if (slug.startsWith('use-')) return 'frontend'
  return 'javascript'
}

function levelFor(format: string, d: string, inGfe75: boolean): Level {
  if (format === 'system-design') return d === 'h' ? 'staff' : 'senior'
  if (inGfe75) return d === 'h' ? 'senior' : 'junior'
  return d === 'e' ? 'junior' : d === 'm' ? 'senior' : 'staff'
}

export const GFE_QUESTIONS: Question[] = CATALOG.trim()
  .split('\n')
  .map((line) => {
    const [format, slug, title, d, access, importance] = line.split('|')
    const key = `${format}/${slug}`
    const inGfe75 = gfe75Index.has(key)
    const sortKey = inGfe75
      ? gfe75Index.get(key)!
      : 100 + IMPORTANCE_RANK[importance] * 100 + DIFF_RANK[d] * 10
    const tags = [format === 'user-interface' ? 'ui-coding' : format === 'system-design' ? 'fe-system-design' : format]
    if (slug.startsWith('use-')) tags.push('react-hooks')
    return {
      id: `gfe-${format}-${slug}`,
      track: trackFor(format, slug),
      title: format === 'system-design' ? `FE System Design: ${title}` : title,
      url: `https://www.greatfrontend.com/questions/${format}/${slug}`,
      source: 'greatfrontend' as const,
      difficulty: DIFF[d],
      level: levelFor(format, d, inGfe75),
      lists: inGfe75 ? ['gfe75'] : [],
      tags,
      order: sortKey,
      premium: access === 'p' || undefined,
    } satisfies Question
  })
  .sort((a, b) => a.order - b.order)
  .map((q, i) => ({ ...q, order: i }))
