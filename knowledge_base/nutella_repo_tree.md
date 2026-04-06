# Nutella Monorepo — Tree Structure (highspot/nutella)

## Root
```
nutella/
├── .buildkite/              # CI/CD pipeline configs
├── .cursor/                 # Cursor IDE rules
├── .github/                 # GitHub workflows, templates
├── launchdarkly/            # Feature flag configs
├── mongo/                   # MongoDB configs/scripts
├── opensearch/              # OpenSearch configs
├── redis/                   # Redis configs
├── solr-config              # Solr submodule
├── package.json             # Root workspace
├── tsconfig.json
└── web/                     # ★ Main application
```

## web/ — Full-Stack Application (Ruby on Rails + React)
```
web/
├── Gemfile / Gemfile.lock   # Ruby dependencies
├── package.json / yarn.lock # JS/TS dependencies
├── Dockerfile               # Container build
├── features.yaml            # Feature flag definitions (large)
│
├── app/                     # ★ Rails server-side (Ruby)
│   ├── controllers/
│   ├── models/
│   ├── views/
│   ├── graphql/             # GraphQL API layer
│   └── services/
│
├── api/                     # REST API endpoints
├── admin_api/               # Admin API
├── internalapi/             # Internal API
├── auth/                    # Authentication
├── scim/                    # SCIM provisioning
│
├── config/                  # Rails configuration
├── db/                      # Database migrations/seeds
├── lib/                     # Shared Ruby libraries
├── spec/                    # Ruby/RSpec tests
├── locales/                 # Server-side i18n translations
│
├── packages/                # Monorepo packages (turborepo)
├── build/                   # Build scripts
├── scripts/                 # Utility scripts
│
└── client/                  # ★ Frontend (React/TypeScript)
```

## web/client/ — Frontend Application
```
web/client/
├── package.json             # Frontend dependencies
├── webpack.config.js        # Build config
├── tsconfig.json            # TypeScript config
├── jest.config.js           # Test config
│
├── analytics/               # ★★★ ANALYTICS & SCORECARDS (our primary bug area)
├── analyticsWorkbench/      # Analytics workbench UI
├── features/                # ★★ Feature modules
├── components/              # Shared UI components
├── elements/                # Base UI elements
├── entities/                # Data entity definitions
├── enums/                   # Shared enumerations
├── helpers/                 # Shared helper functions
├── hooks/                   # Shared React hooks
├── libs/                    # Client-side libraries
├── localization/            # ★ Client-side i18n (languages.js, pitch.js)
├── services/                # API service layer
├── styles/                  # Global styles/SCSS
├── theming/                 # Theme system
├── types/                   # TypeScript type definitions
│
├── actionMenu/              # Action menu component
├── autodocbuilder/          # Autodoc builder
├── contentviewers/          # Content viewer components
├── crm/                     # CRM integration
├── digitalroombuilder/      # Digital room builder
├── docusign/                # DocuSign integration
├── hosts/                   # Host configurations
├── initiativebuilder/       # Initiative builder
├── modals/ & modals_v2/     # Modal system
├── pagebuilder/             # Page builder
├── pagedesigner/            # Page designer
├── pitchviewer/             # Pitch viewer
├── playbuilder/             # Play builder
├── reader/                  # Content reader
├── remixer/                 # Content remixer
├── resultspage/             # Search results
├── settings/                # Settings UI
├── signin/                  # Sign-in flow
├── texteditor/              # Rich text editor
├── videobuilder/            # Video builder
└── feharness/               # Frontend harness (dev tool)
```

## web/client/analytics/ — Analytics Module (★ PRIMARY FOCUS)
```
analytics/
├── AnalyticsPageHandler.js  # Main analytics page router
├── index.js                 # Analytics entry point
├── README.md                # Analytics architecture docs
├── config.scss              # Analytics SCSS config
│
├── Scorecard/               # ★★★ SCORECARD SYSTEM
├── EmbeddedAnalytics/       # Embedded analytics (CIC features)
├── QueryBuilder/            # Query builder for analytics
├── ReportConfigs/           # Report configuration definitions
├── ReportEQL/               # EQL (Event Query Language) reports
├── ReportV2/                # Report V2 system
├── blueprints/              # Blueprint definitions
├── components/              # Shared analytics components
├── helpers/                 # Analytics helper functions
└── providers/               # Analytics context providers
```

## web/client/analytics/Scorecard/ — Scorecard System (★★★ BUG FIX TARGET)
```
Scorecard/
├── Scorecard.constants.ts   # Scorecard constants & enums
├── Scorecard.strings.ts     # Scorecard UI strings
├── ScorecardPageHandler.js  # Scorecard page routing
├── ScorecardPageModel.js    # Scorecard page model (Backbone)
│
├── scorecards/              # ★ Individual scorecard implementations
│   ├── index.ts             # Scorecard registry
│   ├── api.ts               # Scorecard API layer
│   ├── helpers/             # Shared scorecard helpers
│   ├── selectors/           # Redux selectors
│   ├── contentScorecard/    # Content scorecard
│   ├── initiativeScorecard/ # Initiative scorecard (HS-159001, HS-156082, HS-153565)
│   ├── itemScorecard/       # Item scorecard (HS-155220)
│   ├── learningPathScorecard/ # Learning path scorecard (HS-137340)
│   ├── playScorecard/       # Play scorecard (HS-90244)
│   └── solutionScorecard/   # Solution scorecard (HS-151324)
│
├── components/              # ★ Scorecard UI components
│   ├── AdvancedFilter/
│   ├── Charts/              # Chart components (Highcharts)
│   ├── DateFilter/          # Date filter (HS-149746)
│   ├── DrilldownLink/       # Drilldown navigation
│   ├── DrilldownV2Settings/ # Drilldown settings
│   ├── EntityFilterWrapper/ # Entity filter wrapper
│   ├── FilterBar/           # Filter bar
│   ├── FilterWrapper/       # Filter wrapper
│   ├── GridLayout/          # Grid layout for cards
│   ├── HeaderFilter/        # Header filter
│   ├── InsightTiles/        # Insight tile cards
│   ├── MissingRequiredFilter/
│   ├── MultiItemFilterContainer/
│   ├── PeopleFilter/        # People filter
│   ├── PlayFilter/          # Play filter
│   ├── RatioScores/         # Ratio score display
│   ├── RelativeDateRangeFilter/
│   ├── RepFilter/           # Rep filter
│   ├── SaveScorecard/       # Save scorecard functionality
│   ├── Scorecard/           # Main scorecard component
│   ├── ScorecardAgent/      # Scorecard AI agent
│   ├── ScorecardError/      # Error display
│   ├── ScorecardHeader/     # Scorecard header
│   ├── ScorecardPage/       # Scorecard page wrapper
│   ├── ScorecardSidePanel/  # Side panel
│   ├── Spotfilter/          # Spot filter
│   ├── SubInitiatives/      # Sub-initiative components (HS-156082)
│   ├── TabControls/         # Tab navigation
│   ├── Tables/              # Table components
│   ├── TeamFilter/          # Team filter
│   ├── TeamSelect/          # Team select dropdown
│   ├── ToggleTipPolar/      # Toggle tooltip
│   └── helpers/             # Component helpers
│
├── helpers/                 # ★ Scorecard business logic helpers
├── hooks/                   # Scorecard React hooks
├── queries/                 # GraphQL queries
├── reducers/                # Redux reducers
├── selectors/               # Redux selectors
├── store/                   # Redux store config
└── types/                   # TypeScript types
```

## web/client/analytics/components/ — Shared Analytics Components
```
analytics/components/
├── Content/                 # Content analytics
├── RelativeDateRangePickerPolar/ # Date picker
├── SaveBlueprint/           # Save blueprint
├── filters/                 # ★ Filter components (HS-155271 - CRM filter scroll)
│   └── HeaderColumnFilter/
│       └── FilterWrapper/
│           └── FilterWrapper.module.scss  # CSS for filter dropdown
├── styles/                  # Shared styles
├── Error.tsx
├── Results.js
├── ResultsSpinner.js
└── Spinner.js
```

## web/client/features/ — Feature Modules
```
features/
├── a11y/                    # Accessibility
├── autodocs/                # Autodoc feature (HS-141118)
├── autogen/                 # Auto-generation
├── checklist/               # Checklists
├── cloudFilePicker/         # Cloud file picker
├── content/                 # Content management
├── copilot/                 # AI Copilot
├── dashboard/               # Dashboard
├── digitalRooms/            # Digital rooms
├── drilldown/               # ★ Drilldown reports (HS-112804, HS-126767, HS-145111)
├── engagement/              # Engagement features
├── external/                # External sharing
├── externalSubscriptions/   # External subscriptions
├── helpCenter/              # Help center
├── initiatives/             # Initiatives
├── layouts/                 # Layout system
├── lndAgent/                # L&D Agent
├── mobile/                  # Mobile features
├── modals/                  # Modal system
├── nudgeBulkActions/        # Nudge bulk actions
├── pitches/                 # Pitch features
├── reader/                  # ★ Item reader (HS-154803 - Similar Slides)
│   └── ItemViewer/
│       └── SlideIntelligenceMenuItem/ # Slide intelligence
│           └── CurrentSlideTab/
│               └── SimilarSlidesSection.tsx
├── roleplay/                # Roleplay features
├── selects/                 # Select components
├── settings/                # Settings
├── shared/                  # Shared utilities
├── sparkCommunity/          # Spark community
├── spotMirroring/           # Spot mirroring
├── spots/                   # Spots management
├── training/                # Training/courses (HS-137312)
├── versionHistory/          # Version history
├── videoRecording/          # Video recording
└── videoRecordingCX/        # Video recording CX
```

## Key File Mappings for Scorecard Bugs

| Ticket | Area | Key Files |
|--------|------|-----------|
| HS-159001 | Initiative Activity By delay | `scorecards/initiativeScorecard/useInitiativeV2Scorecard.ts` |
| HS-156082 | Sub Initiatives tab delay | `scorecards/initiativeScorecard/useFetchSubInitiativeData.ts`, `useInitiativeTabSync.ts` |
| HS-155271 | CRM Filter scroll | `analytics/components/filters/HeaderColumnFilter/FilterWrapper/FilterWrapper.module.scss` |
| HS-155220 | Content/Item CRM filter | `Scorecard/helpers/filterSyncHelpers.ts`, `filterHelpers.js` |
| HS-155216 | Business Outcomes drilldown | Backend SQL issue |
| HS-155121 | Preview FF Assessment | Unknown - insufficient info |
| HS-154803 | Similar Slides | `features/reader/ItemViewer/SlideIntelligenceMenuItem/CurrentSlideTab/SimilarSlidesSection.tsx` |
| HS-153565 | Unit abbreviation G→B | Highcharts config in `useHighcharts` |
| HS-152342 | Item scorecard undefined | `scorecards/itemScorecard/` |
| HS-149746 | Discard date filter | `Scorecard/components/DateFilter/`, `SaveScorecard/` |
| HS-144907 | Title text change | `scorecards/initiativeScorecard/` strings |
| HS-137340/137312 | UK English spelling | `localization/`, scorecard strings |
| HS-90244/85752/145857 | Tooltip conflicts | `Scorecard/components/Charts/`, Highcharts tooltip config |
| HS-126767 | Sort drilldown | `features/drilldown/` |
| HS-141118 | Autodoc sorting | `features/autodocs/`, scorecard config |
| HS-135240/138274 | Chart alignment/labels | Highcharts config |
| HS-145866 | Drilldown columns | Report config |
| HS-141470 | UUIDs in team scorecard | Team scorecard engagement drilldown |
| HS-141553 | Event scorecard error | Event scorecard drilldown |
| HS-105291 | Missing legends | Highcharts config |
