# Migration inventory (step G4): zustand stores and TanStack Query

Scope: client code in `src/` (tests excluded). Paths are short: `c/` = `src/components/`, `(main)/` = `src/app/(main)/`, `W/` = `websites/[websiteId]/`; mutation locations without a prefix are under `(main)/`.

**This describes `master` (71b7be542), before the port.** The port is finished: on `re-runes` the stores are rune files
and there is no TanStack Query, `useApi` or QueryClient (`MIGRATION.md`, "Replacements in numbers"). The hooks kept their
names, and `touch` and `useModified` are still there. What is under "Found on the way" was not changed by the port.

## Counts

- Zustand stores: 6 in `src/store` + 2 outside it = 8.
- Queries: 104 definitions: 58 single-result hooks, 17 wrappers over `useAnalyticsQuery`, 22 `usePagedQuery` hooks, 2 saved-definition hooks, 5 defined outside `components/hooks` (+ 3 base wrappers: `useApi().useQuery`, `usePagedQuery`, `useAnalyticsQuery`).
- Mutations: 55 mutation-hook instances (33 useUpdateQuery, 18 useDeleteQuery, 3 useMutation, 1 useTwoFactorVerifyMutation) + 5 mutating requests made with a bare `post`.
- Infinite queries: 0. useQueries: 0. Suspense queries: 0. Optimistic updates (onMutate/setQueryData): 0. prefetch/fetchQuery: 0.

## QueryClient and base wrappers

- `src/app/Providers.tsx`: one QueryClient, defaults **retry: false, refetchOnWindowFocus: false, staleTime: 60 s** (gcTime default 5 min). Every row below inherits these unless it says otherwise. `src/test/render.tsx` builds a test client.
- `useApi()` returns get/post/put/patch/del plus TanStack's `useQuery` and `useMutation` unchanged.
- `usePagedQuery` appends `page, search, orderBy, sortDescending` (from the URL) to the key and passes them to queryFn; spreads caller options. The whole result object goes to `c/common/DataGrid` (data, error, isLoading, isFetching).
- `useAnalyticsQuery(path, params, options)`: key `['websites:'+path, {websiteId, ...serialized query, modified('websites:'+path.split('/')[0])}]`, enabled !!websiteId, then `...options` (a caller `enabled` replaces the guard). Date range, timezone and filters come from the URL.
- `useUpdateQuery(path, params)`: useMutation POST {...data, ...params}; returns mutation + touch + toast. `useDeleteQuery(path, params)`: useMutation DELETE; returns mutation + touch. Neither invalidates by itself.
- `c/common/LoadingPanel` consumes data/isLoading/isFetching/error.

## 1. Zustand stores

| Store | State keys | localStorage | Exports | Read/written by |
|---|---|---|---|---|
| src/store/app.ts `useApp` | locale, theme, timezone, timeFormat, dateRangeValue, share, shareToken, user | On module load, from localStorage (lib/storage getItem): LOCALE_CONFIG, THEME_CONFIG, TIMEZONE_CONFIG, TIME_FORMAT_CONFIG, DATE_RANGE_CONFIG. Also calls setHour12() on load. Fallbacks: env defaultLocale, browser timezone | useApp, setTimezone, setLocale, setTimeFormat (also setHour12), setShareData(share, shareToken), setUser, setDateRangeValue (no callers) | useApp: (main)/settings/preferences/TimeFormatSetting (timeFormat), (main)/W/sessions/SessionModal (share.parameters), share/ShareProvider (shareToken), hooks: useApi (share.shareId, shareToken.token), useLocale (locale, timeFormat), useTimezone (timezone), useSubscription (user.id), useLoginQuery (user), useShareTokenQuery.<br>Writers: setUser: LoginForm, LoginTwoFactorPage, LogoutPage, useLoginQuery (also returns setUser; used by PasswordChangeRequiredModal). setShareData: useShareTokenQuery, ShareProvider (cleanup). setLocale: useLocale. setTimezone: useTimezone. setTimeFormat: TimeFormatSetting.<br>No reader found for `theme` or `dateRangeValue` |
| src/store/cache.ts `useCache` | dynamic keys | none | useCache, setValue(key, value) | none (dead code; the `setValue` calls in forms are react-hook-form) |
| src/store/dashboard.ts `useDashboard` | showCharts, limit, websiteOrder, websiteActive, editing, isEdited; exports initialState | DASHBOARD_CONFIG merged over initialState on load; saveDashboard writes the whole state back | useDashboard, saveDashboard, initialState | none outside src/store (dead code) |
| src/store/replays.ts `useReplays` | websiteId, source (replays/saved), replays[] | none | useReplays, setReplays(websiteId, source, list), clearReplays(websiteId, source) (clears only if both match); type ReplaySource | read: W/replays/[replayId]/ReplayPlayback (replays, websiteId, source). write: W/replays/ReplaysTable, SavedReplaysTable (set in effect, clear on unmount) |
| src/store/version.ts `useVersion` | current, latest, hasUpdate, checked, releaseUrl | VERSION_CHECK, read inside checkVersion (written by UpdateNotice) | useVersion, checkVersion() (raw fetch to UPDATES_URL?v=current; immer) | (main)/UpdateNotice |
| src/store/websites.ts `useWebsites` | [websiteId]: { dateRange: {..., modified}, dateCompare } | none | useWebsites, setWebsiteDateRange, setWebsiteDateCompare (no callers) | write: c/input/RefreshButton (setWebsiteDateRange). `useWebsites` has NO reader |
| src/components/hooks/useModified.ts | dynamic keys -> Date.now() | none | useModified(key) -> {modified, touch}; touch(key) (also a plain export) | see the invalidation section |
| src/components/hooks/useGlobalState.ts | dynamic keys; only `sidenav-collapsed` | none (not persisted) | useGlobalState(key, initial) -> [value, set]; seeds the store during render if the key is undefined | (main)/SideNav (two places, initial false), c/input/PanelButton |

Tests that mock or import stores, useModified, useApi or QueryClient will need changes (about 9 test files match).

### Browser storage used by client code

| Key | Where |
|---|---|
| AUTH_TOKEN | lib/client (get/set/removeClientAuthToken); read per request by useApi; written by LoginForm, LoginTwoFactorPage, LogoutPage, PasswordEditForm, sso/SSOPage |
| DATE_RANGE_CONFIG | store/app, hooks/useDateRange (read on each compute), DateRangeSetting (writes storage only, not the store), UnitFilter |
| LOCALE / TIMEZONE / TIME_FORMAT | store/app (load); useLocale, useTimezone, TimeFormatSetting (write) |
| DASHBOARD_CONFIG, VERSION_CHECK | store/dashboard; store/version + UpdateNotice |
| LAST_TEAM_CONFIG, CURRENCY_CONFIG, RETURN_URL (sessionStorage) | (main)/App, page.tsx, TeamsButton; Revenue, useBoardRevenueCurrency; lib/return-url |
| view preferences | DataGrid display mode, EventsPage, SessionsPage, ReplaysPage, share SharePage `share:navCollapsed` (raw localStorage) |
| umami.partial-token (sessionStorage) | LoginForm writes, LoginTwoFactorPage reads and removes |

## 2. Queries

"range" = the date parameters from `useDateParameters`; "filters" = URL filters from `useFilterParameters`. "Flags" `invalidated` = a queryClient.invalidateQueries prefix hits it. Flag `caller` marks hooks whose caller options are actually used.

### 2a. Single-result hooks

| Hook | URL (GET) | Query key | Options | Flags | Readers |
|---|---|---|---|---|---|
| `useActiveUsersQuery` | /websites/{id}/active | ['websites:active', id] | enabled !!id; ...caller (refetchInterval) | poll, caller | (main)/W/realtime/BoardRealtimeActiveUsers<br>c/metrics/ActiveUsers |
| `useAdsConnectionsQuery` | GET {cloudUrl or origin}/api/integrations/ads/connections?websiteId (raw httpGet, no auth header) | ['ads-connections',{websiteId}] | enabled !!id && caller.enabled; retry false; staleTime 5m | invalidated | (main)/W/google-ads/AdsConnectionSelect |
| `useApiKeysQuery` | /me/api-keys | ['api-keys',{modified}] | - |  | (main)/settings/api-keys/ApiKeysTable |
| `useBoardQuery` | /boards/{boardId} | ['boards',{boardId,modified(board:id)}] | enabled !!boardId && !='create'; keepPrevious; ...caller | dependent, caller | (main)/boards/BoardCloneForm<br>(main)/boards/BoardEditForm<br>(main)/boards/BoardProvider<br>(main)/boards/[boardId]/edit/BoardEditPage<br>c/input/BoardSelect |
| `useDashboardQuery` | /dashboard | ['dashboard',{modified}] | keepPrevious; ...caller | caller | (main)/dashboard/DashboardProvider |
| `useDateRangeQuery` | /websites/{id}/daterange | ['date-range', id] | enabled !!id; ...caller. Returns {startDate,endDate} as Date or null, not a query object | caller | c/input/WebsiteDateFilter |
| `useEventDataPivotQuery` | /websites/{id}/event-data-pivot | ['websites:event-data-pivot',{websiteId,eventName,eventFilters,websiteId, startAt, endAt, unit, timezone,...filters}] | enabled id && eventName; ...caller; maxResults | dependent, caller | (main)/W/event-data/EventDataPivotTable |
| `useEventDataPropertiesQuery` | /websites/{id}/event-data/properties | ['websites:event-data:properties',{websiteId, startAt, endAt, unit, timezone,...filters}] | enabled !!id; ...caller (enabled) | dependent, caller | (main)/boards/[boardId]/BoardComponentSelect<br>(main)/W/event-data/EventDataPivotTable<br>(main)/W/events/EventProperties |
| `useEventDataQuery` | /websites/{id}/event-data/{eventId} | ['websites:event-data',{websiteId,eventId,websiteId, startAt, endAt, unit, timezone,...filters}] | enabled id && eventId; ...caller | caller | c/metrics/EventData |
| `useEventStatsQuery` | /websites/{id}/events/stats | ['websites:events:stats',{websiteId,startAt,endAt,...filters}] | enabled !!id; select r=>r.data; ...caller | select, invalidated | (main)/W/events/EventsMetricsBar |
| `useGoogleAdsQuery` | {cloudUrl or origin}/api/integrations/google-ads/query (raw httpGet) | ['google-ads',{websiteId,connectionId,start,end,dimension,limit,campaignId,adGroupId}] | enabled id && caller.enabled; keepPrevious; retry false; staleTime 5m; connectionId from URL | caller | (main)/W/google-ads/GoogleAdsConversionsTable<br>(main)/W/google-ads/GoogleAdsPage<br>(main)/W/google-ads/GoogleAdsTable |
| `useLinkListChartsQuery` | /links/charts | ['links:list:charts',{ids,timezone}] | same |  | (main)/links/LinksTable |
| `useLinkQuery` | /links/{linkId} | ['link',{linkId,modified(link:id)}] | enabled !!linkId |  | (main)/boards/useBoardEntityAvailability<br>(main)/boards/useBoardEntityBadgeProps<br>(main)/links/LinkEditForm<br>(main)/links/LinkProvider<br>c/input/LinkSelect |
| `useLoginQuery` | POST /auth/verify (a POST used as a query) | ['login'] | enabled !user (from app store); queryFn calls setUser. Returns {user,setUser,...query} | dependent, store | (main)/App<br>(main)/admin/AdminLayout<br>(main)/admin/users/UserDeleteButton<br>(main)/admin/users/[userId]/UserEditForm<br>(main)/boards/BoardCloneButton<br>(main)/boards/BoardsPage<br>(main)/links/LinksPage<br>(main)/pixels/PixelsPage<br>(main)/settings/preferences/PreferenceSettings<br>(main)/settings/profile/ProfileSettings<br>(main)/teams/TeamLeaveButton<br>(main)/teams/TeamsDataTable<br>(main)/teams/TeamsHeader<br>(main)/teams/[teamId]/TeamSettings<br>(main)/websites/WebsitesDataTable<br>(main)/websites/WebsitesPage<br>(main)/W/settings/WebsiteData<br>(main)/W/settings/WebsiteTransferForm<br>app/login/LoginPage<br>c/input/ProfileButton<br>c/input/SettingsButton<br>c/input/TeamsButton<br>c/input/UserButton<br>c/input/WebsiteSelect<br>c/modals/PasswordChangeRequiredModal |
| `usePixelListChartsQuery` | /pixels/charts | ['pixels:list:charts',{ids,timezone}] | same |  | (main)/pixels/PixelsTable |
| `usePixelQuery` | /pixels/{pixelId} | ['pixel',{pixelId,modified(pixel:id)}] | enabled !!pixelId |  | (main)/boards/useBoardEntityAvailability<br>(main)/boards/useBoardEntityBadgeProps<br>(main)/pixels/PixelEditForm<br>(main)/pixels/PixelProvider<br>c/input/PixelSelect |
| `usePropertyArraySeriesQuery` | /websites/{id}/(event-data-pivot\|session-data)/array-series | ['websites:{source}-data:array-series',{websiteId,propertyName,eventName,propertyFilters,range,...filters}] | enabled id && property && (session or eventName); ...caller (enabled) | caller | c/property-data/PropertyChart |
| `usePropertyDateSeriesQuery` | /websites/{id}/(event-data-pivot\|session-data)/date-series | ['websites:{source}-data:date-series',{websiteId,propertyName,eventName,propertyFilters,range,...filters}] | enabled id && property && (session or eventName); ...caller (enabled) | caller | c/property-data/PropertyDateChart |
| `usePropertyFieldsQuery` | /websites/{id}/event-data/fields or /session-data/properties | ['websites:{source}-data:fields',{websiteId,eventName,range,...filters}] | enabled !!id; ...caller (enabled) | dependent, caller | (main)/W/sessions/SessionProperties<br>c/property-data/PropertyFilters |
| `usePropertyNumericSeriesQuery` | /websites/{id}/(event-data-pivot\|session-data)/numeric-series | ['websites:{source}-data:numeric-series',{websiteId,propertyName,eventName,propertyFilters,range,...filters}] | enabled id && property && (session or eventName); ...caller (enabled) | caller | c/property-data/PropertyNumericChart |
| `usePropertyNumericStatsQuery` | /websites/{id}/(event-data-pivot\|session-data)/numeric-stats | ['websites:{source}-data:numeric-stats',{websiteId,propertyName,eventName,propertyFilters,range,...filters}] | enabled id && property && (session or eventName); ...caller (enabled) | caller | c/property-data/PropertyNumericChart |
| `usePropertySeriesQuery` | /websites/{id}/(event-data-pivot\|session-data)/property-series | ['websites:{source}-data:property-series',{websiteId,propertyName,eventName,propertyFilters,range,...filters}] | enabled id && property && (session or eventName); ...caller (enabled) | caller | c/property-data/PropertyChart |
| `usePropertyValuesQuery` | /websites/{id}/(event-data\|session-data)/values | ['websites:{source}-data:values',{websiteId,propertyName,eventName,propertyFilters,range,...filters}] | enabled id && property; ...caller (enabled) | caller | (main)/W/events/BoardEventProperties<br>c/property-data/PropertyFilterRecord |
| `useRealtimeQuery` | /realtime/{websiteId} | ['realtime',{websiteId}] | enabled !!id; refetchInterval REALTIME_INTERVAL. Returns only data,isLoading,error | poll, invalidated | (main)/W/realtime/BoardRealtimeChart<br>(main)/W/realtime/BoardRealtimeMetricsBar<br>(main)/W/realtime/RealtimePage |
| `useReplayQuery` | /websites/{id}/replays/{replayId} | ['replay',{websiteId,replayId,until,chunkIndex,eventIndex}] | enabled both |  | (main)/W/replays/[replayId]/ReplayPlayback |
| `useReplaySavedQuery` | /websites/{id}/replays/saved/{replayId} | ['replay:saved',{websiteId,replayId,modified(replays)}] | enabled both |  | (main)/W/replays/[replayId]/ReplayPlayback |
| `useRevenueChartQuery` | /websites/{id}/revenue/chart | ['websites:revenue:chart',{websiteId,currency,range,...filters}] | enabled id && currency; keepPrevious; ...caller | caller, invalidated | (main)/W/(reports)/revenue/BoardRevenueChart<br>(main)/W/(reports)/revenue/Revenue |
| `useRevenueMetricsQuery` | /websites/{id}/revenue/metrics | ['websites:revenue:metrics',{websiteId,startAt,endAt,...filters,type,currency}] | enabled id && currency && type; keepPrevious; ...caller (enabled REPLACES the guard) | caller, invalidated | (main)/W/(reports)/revenue/RevenueMetricsTable |
| `useRevenueStatsQuery` | /websites/{id}/revenue/stats | ['websites:revenue:stats',{websiteId,currency,compare,startAt,endAt,...filters}] | enabled id && currency; keepPrevious; ...caller | caller | (main)/W/(reports)/revenue/BoardRevenueMetricsBar<br>(main)/W/(reports)/revenue/BoardRevenueMetricsTable<br>(main)/W/(reports)/revenue/Revenue |
| `useSearchConsoleQuery` | {cloudUrl or origin}/api/integrations/google-search-console/query (raw httpGet) | ['search-console',{websiteId,start,end,dimension,limit}] | enabled id && caller.enabled; keepPrevious; retry false; staleTime 5m | caller | (main)/W/search-console/SearchConsolePage<br>(main)/W/search-console/SearchConsoleTable |
| `useSessionActivityQuery` | /websites/{id}/sessions/{sessionId}/activity | ['session:activity',{websiteId,sessionId,startDate,endDate,distinctId}] | enabled all set |  | (main)/W/sessions/SessionActivity |
| `useSessionDataActivityStatsQuery` | /websites/{id}/session-data/stats | ['websites:session-data:activity-stats',{websiteId,propertyName,propertyFilters,range,...filters}] | enabled id && property; ...caller | caller | (main)/W/session-data/SessionPropertyChart |
| `useSessionDataPivotQuery` | /websites/{id}/session-data-pivot | ['websites:session-data-pivot',{...,range,...filters}] | enabled id && property; ...caller; maxResults | caller | (main)/W/session-data/SessionDataPivotTable |
| `useSessionDataPropertiesQuery` | /websites/{id}/session-data/properties | ['websites:session-data:properties',{websiteId,propertyName,propertyFilters,range,...filters}] | enabled !!id; ...caller (enabled REPLACES the guard) | dependent, caller | (main)/W/sessions/SessionProperties |
| `useSessionDataQuery` | /websites/{id}/sessions/{sessionId}/properties | ['session:data',{websiteId,sessionId}] | no enabled guard |  | (main)/W/sessions/SessionData |
| `useSessionDataValuesQuery` | /websites/{id}/session-data/values | ['websites:session-data:values',{websiteId,propertyName,range,...filters}] | enabled id && property; ...caller. NO readers |  | none |
| `useShareTokenQuery` | /share/{slug} | ['share', slug] | effect writes data into app store (setShareData). Returns {share,...query} | store | app/share/ShareProvider |
| `useSubscription` | /auth/subscription?teamId | ['subscription',{teamId}] | enabled cloudMode && userId; refetchOnMount false; refetchOnWindowFocus always; default data DEFAULT_SUBSCRIPTION; does not read isFetching | dependent | (main)/App<br>(main)/links/LinksPage<br>(main)/W/(reports)/heatmaps/HeatmapsPage<br>(main)/W/google-ads/GoogleAdsPage<br>(main)/W/replays/ReplaysPage<br>(main)/W/search-console/SearchConsolePage<br>(main)/W/settings/WebsiteReplaySettings |
| `useTeamQuery` | /teams/{teamId} | ['teams',{teamId,modified(teams:id)}] | enabled !!teamId; keepPrevious; ...caller (App: waits for subscription) | dependent, caller, invalidated | (main)/App<br>(main)/teams/TeamProvider<br>(main)/teams/[teamId]/TeamTwoFactorSettings |
| `useTwoFactorStatusQuery` | /2fa/status | ['2fa-status'] | enabled = argument (App: user && !cloudMode); refetchOnWindowFocus, refetchOnReconnect | dependent, invalidated | (main)/App<br>(main)/admin/security/AdminSecurityPage<br>(main)/admin/users/[userId]/UserTwoFactorSettings<br>(main)/settings/security/UserSecurityPage<br>(main)/teams/[teamId]/TeamTwoFactorSettings |
| `useTwoFactorUserStatusQuery` | /admin/users/{userId}/2fa | ['user-2fa-status', userId] | refetchOnWindowFocus, refetchOnReconnect | invalidated | (main)/admin/users/[userId]/UserTwoFactorSettings |
| `useUserQuery` | /users/{userId} | ['users',{userId,modified(user:id)}] | enabled !!userId; keepPrevious; ...caller | invalidated | (main)/admin/users/[userId]/UserProvider<br>(main)/admin/users/[userId]/UserTwoFactorSettings |
| `useWebsiteAnnotationsQuery` | /websites/{id}/annotations | ['website:annotations',{websiteId,modified(annotations),...params}] | enabled !!id; keepPrevious; ...caller (enabled) | caller | (main)/W/WebsiteChart<br>(main)/W/annotations/AnnotationsModal |
| `useWebsiteCohortQuery` | /websites/{id}/segments/{cohortId} | ['website:cohorts',{websiteId,cohortId,modified(cohorts)}] | enabled both; keepPrevious; ...caller |  | (main)/W/cohorts/CohortEditForm |
| `useWebsiteCohortsQuery` | /websites/{id}/segments (+page filters, params) | ['website:cohorts',{websiteId,modified,...filters,...params}] | enabled !!id; keepPrevious; ...caller. queryFn spreads the query context into the URL params (pageParams) |  | (main)/W/cohorts/CohortsDataTable |
| `useWebsiteEventsSeriesQuery` | /websites/{id}/events/series | ['websites:events:series',{websiteId,range,...filters,...params}] | enabled !!id; ...caller |  | c/metrics/EventsChart |
| `useWebsiteExpandedMetricsQuery` | /websites/{id}/metrics/expanded | ['websites:metrics:expanded',{websiteId,startAt,endAt,...filters,...params}] | enabled !!id; keepPrevious; ...caller | caller | c/metrics/MetricsExpandedTable |
| `useWebsiteListChartsQuery` | /websites/charts?ids&timezone | ['websites:list:charts',{ids,timezone}] | enabled ids.length; staleTime 5m |  | (main)/websites/WebsitesTable |
| `useWebsiteMetricsQuery` | /websites/{id}/metrics | ['websites:metrics',{websiteId,startAt,endAt,...filters,...params}] | enabled !!id; keepPrevious; ...caller | caller | c/metrics/MetricsTable<br>c/metrics/WorldMap |
| `useWebsitePageviewsQuery` | /websites/{id}/pageviews | ['websites:pageviews',{websiteId,compare,range,...filters}] | enabled !!id; ...caller |  | (main)/W/WebsiteChart |
| `useWebsiteQuery` | /websites/{websiteId} | ['website',{websiteId,modified(website:id)}] | enabled !!id; keepPrevious; ...caller | dependent | (main)/boards/useBoardEntityAvailability<br>(main)/boards/useBoardEntityBadgeProps<br>(main)/console/[websiteId]/TestConsolePage<br>(main)/websites/WebsiteProvider<br>c/input/WebsiteSelect |
| `useWebsiteSegmentQuery` | /websites/{id}/segments/{segmentId} | ['website:segments',{websiteId,segmentId,modified(segments)}] | enabled both; keepPrevious; ...caller |  | (main)/W/segments/SegmentEditForm<br>c/input/FilterBar |
| `useWebsiteSegmentsQuery` | /websites/{id}/segments | ['website:segments',{websiteId,modified,...filters,...params}] | enabled !!id; keepPrevious; ...caller. queryFn spreads the query context into the URL params |  | (main)/W/segments/SegmentsDataTable<br>c/input/SegmentFilters |
| `useWebsiteSessionQuery` | /websites/{id}/sessions/{sessionId} | ['session',{websiteId,sessionId}] | enabled both (ReplayPlayback: sessionId comes from the replay answer) | dependent | (main)/W/replays/[replayId]/ReplayPlayback<br>(main)/W/sessions/SessionProfile |
| `useWebsiteSessionStatsQuery` | /websites/{id}/sessions/stats | ['sessions:stats',{websiteId,range,...filters}] | enabled !!id; ...caller | invalidated | (main)/W/sessions/SessionsMetricsBar |
| `useWebsiteStatsQuery` | /websites/{id}/stats | ['websites:stats',{websiteId,compare,startAt,endAt,...filters}] | enabled !!id; ...caller. Also used with linkId/pixelId as websiteId | invalidated | (main)/links/[linkId]/LinkMetricsBar<br>(main)/pixels/[pixelId]/PixelMetricsBar<br>(main)/W/WebsiteMetricsBar |
| `useWebsiteValuesQuery` | /websites/{id}/values | ['websites:values',{websiteId,type,startDate,endDate,search}] | enabled all set. search mapped from country/region names |  | c/common/FilterRecord<br>c/input/LookupField<br>c/input/WebsiteValueComboBox |
| `useWeeklyTrafficQuery` | /websites/{id}/sessions/weekly | ['sessions',{websiteId,modified(sessions),range,...params,...filters}] | no enabled guard |  | c/metrics/WeeklyTraffic |

### 2b. Analytics wrappers (all via useAnalyticsQuery; all enabled !!websiteId unless noted)

| Hook | URL (GET) | Query key | Options | Flags | Readers |
|---|---|---|---|---|---|
| `useAttributionQuery` | /websites/{id}/attribution | ['websites:attribution',{websiteId,...query,modified(websites:attribution)}] | caller: enabled !!step (REPLACES guard) | dependent, caller | (main)/W/(reports)/attribution/Attribution |
| `useBreakdownQuery` | /websites/{id}/breakdown | ['websites:breakdown',{websiteId,...query,modified(websites:breakdown)}] | caller: enabled fields.length | caller | (main)/W/(reports)/breakdown/Breakdown<br>(main)/W/(reports)/breakdown/BreakdownPage |
| `useFunnelQuery` | /websites/{id}/funnels[/{id}]/stats | ['websites:funnels[/{id}]/stats',{websiteId,...query,modified(websites:funnels)}] | ...caller |  | (main)/W/(reports)/funnels/Funnel |
| `useFunnelChartQuery` | /websites/{id}/funnels/{id}/chart | ['websites:funnels/{id}/chart',{websiteId,...query,modified(websites:funnels)}] | ...caller |  | (main)/W/(reports)/funnels/FunnelChart |
| `useFunnelTimesQuery` | /websites/{id}/funnels/{id}/times | ['websites:funnels/{id}/times',{websiteId,...query,modified(websites:funnels)}] | ...caller |  | (main)/W/(reports)/funnels/FunnelExpandedView |
| `useFunnelBreakdownQuery` | /websites/{id}/funnels/{id}/breakdown | ['websites:funnels/{id}/breakdown',{websiteId,...query,modified(websites:funnels)}] | ...caller |  | (main)/W/(reports)/funnels/FunnelBreakdown |
| `useGoalQuery` | /websites/{id}/goals[/{id}]/stats | ['websites:goals[/{id}]/stats',{websiteId,...query,modified(websites:goals)}] | ...caller |  | (main)/W/(reports)/goals/Goal |
| `useGoalChartQuery` | /websites/{id}/goals/{id}/chart | ['websites:goals/{id}/chart',{websiteId,...query,modified(websites:goals)}] | ...caller |  | (main)/W/(reports)/goals/GoalExpandedView |
| `useGoalSummaryQuery` | /websites/{id}/goals/{id}/summary | ['websites:goals/{id}/summary',{websiteId,...query,modified(websites:goals)}] | ...caller |  | (main)/W/(reports)/goals/GoalExpandedView |
| `useGoalBreakdownQuery` | /websites/{id}/goals/{id}/breakdown | ['websites:goals/{id}/breakdown',{websiteId,...query,modified(websites:goals)}] | ...caller |  | (main)/W/(reports)/goals/GoalBreakdown |
| `useHeatmapQuery` | /websites/{id}/heatmaps | ['websites:heatmaps',{websiteId,...query,modified(websites:heatmaps)}] | caller: enabled !!urlPath | dependent, caller | (main)/W/(reports)/heatmaps/Heatmap |
| `useJourneyQuery` | /websites/{id}/journeys | ['websites:journeys',{websiteId,...query,modified(websites:journeys)}] | - |  | (main)/W/(reports)/journeys/Journey |
| `usePerformanceChartQuery` | /websites/{id}/performance/chart | ['websites:performance/chart',{websiteId,...query,modified(websites:performance)}] | keepPrevious (isPlaceholderData read) |  | (main)/W/(reports)/performance/Performance |
| `usePerformanceMetricsQuery` | /websites/{id}/performance/metrics | ['websites:performance/metrics',{websiteId,...query,modified(websites:performance)}] | keepPrevious (isPlaceholderData read) |  | (main)/W/(reports)/performance/Performance |
| `usePerformanceStatsQuery` | /websites/{id}/performance/stats | ['websites:performance/stats',{websiteId,...query,modified(websites:performance)}] | - |  | (main)/W/(reports)/performance/Performance |
| `useRetentionQuery` | /websites/{id}/retention | ['websites:retention',{websiteId,...query,modified(websites:retention)}] | - |  | (main)/W/(reports)/retention/Retention |
| `useUTMMetricsQuery` | /websites/{id}/utm/metrics | ['websites:utm/metrics',{websiteId,...query,modified(websites:utm)}] | - |  | (main)/W/(reports)/utm/BoardUTM<br>(main)/W/(reports)/utm/UTM |

### 2c. Paged (all via usePagedQuery)

| Hook | URL (GET) | Query key | Options | Flags | Readers |
|---|---|---|---|---|---|
| `useBoardSharesQuery` | /boards/{id}/shares | ['boardShares',{boardId,modified(shares)}] | ...caller |  | (main)/boards/[boardId]/BoardShareDialog |
| `useBoardsQuery` | /boards or /teams/{id}/boards | ['boards',{teamId,modified,...params}] | ...caller |  | (main)/boards/BoardsDataTable<br>c/input/BoardSelect |
| `useLinkSharesQuery` | /links/{id}/shares | ['linkShares',{linkId,modified(shares)}] | ...caller |  | (main)/links/[linkId]/LinkShareForm |
| `useLinksQuery` | /links or /teams/{id}/links | ['links',{teamId,modified,...params}] | ...caller |  | (main)/links/LinksDataTable<br>(main)/links/LinksPage<br>c/input/LinkSelect |
| `usePixelSharesQuery` | /pixels/{id}/shares | ['pixelShares',{pixelId,modified(shares)}] | ...caller |  | (main)/pixels/[pixelId]/PixelShareForm |
| `usePixelsQuery` | /pixels or /teams/{id}/pixels | ['pixels',{teamId,modified,...params}] | ...caller |  | (main)/pixels/PixelsDataTable<br>c/input/PixelSelect |
| `useReplaysQuery` | /websites/{id}/replays | ['replays',{websiteId,modified,range,...filters,...params}] | maxResults |  | (main)/W/replays/ReplaysDataTable |
| `useRevenueSessionsQuery` | /websites/{id}/revenue/sessions | ['revenue-sessions',{websiteId,currency,modified,range,...}] | maxResults | invalidated | (main)/W/(reports)/revenue/RevenueSessionsDataTable |
| `useFunnelsQuery` | /websites/{id}/funnels | ['websites:funnels',{websiteId,modified}] | enabled !!id; ...caller |  | (main)/W/(reports)/funnels/FunnelsPage |
| `useGoalsQuery` | /websites/{id}/goals | ['websites:goals',{websiteId,modified}] | enabled !!id; ...caller |  | (main)/W/(reports)/goals/GoalsPage |
| `useSavedReplaysQuery` | /websites/{id}/replays/saved | ['replays:saved',{websiteId,modified(replays)}] | - |  | (main)/W/replays/SavedReplaysDataTable |
| `useSessionReplaysQuery` | /websites/{id}/sessions/{sid}/replays | ['session-replays',{websiteId,sessionId,range}] | - |  | (main)/W/sessions/SessionReplaysDataTable |
| `useTeamMembersQuery` | /teams/{id}/users | ['teams:members',{teamId,modified}] | enabled !!teamId |  | (main)/boards/BoardsPage<br>(main)/links/LinksPage<br>(main)/pixels/PixelsPage<br>(main)/teams/[teamId]/TeamMembersDataTable<br>(main)/websites/WebsitesPage<br>c/input/UserSelect |
| `useTeamWebsitesQuery` | /teams/{id}/websites | ['teams:websites',{teamId,modified(websites)}] | - |  | (main)/teams/[teamId]/TeamWebsitesDataTable |
| `useTeamsQuery` | /admin/teams | ['teams:admin',{modified(teams),...params}] | ...caller |  | (main)/admin/teams/AdminTeamsDataTable |
| `useUserTeamsQuery` | /users/{id}/teams | ['teams',{userId,modified(teams)}] | enabled !!userId |  | (main)/teams/TeamsDataTable<br>(main)/W/settings/WebsiteData<br>(main)/W/settings/WebsiteTransferForm |
| `useUserWebsitesQuery` | /me/websites, /users/{id}/websites or /teams/{id}/websites | ['websites',{userId,teamId,modified,...params}] | ...caller |  | (main)/admin/users/[userId]/UserWebsites<br>(main)/websites/WebsitesDataTable<br>c/input/WebsiteSelect |
| `useUsersQuery` | /admin/users | ['users:admin',{modified(users)}] | - |  | (main)/admin/users/UsersDataTable<br>c/input/UserSelect |
| `useWebsiteEventsQuery` | /websites/{id}/events | ['websites:events',{websiteId,range,...filters,...params}] | enabled !!id; ...caller; eventType from params.view | invalidated | (main)/W/events/EventsDataTable |
| `useWebsiteSessionsQuery` | /websites/{id}/sessions | ['sessions',{websiteId,modified(sessions),range,...}] | - |  | (main)/W/sessions/SessionsDataTable |
| `useWebsiteSharesQuery` | /websites/{id}/shares | ['websiteShares',{websiteId,modified(shares)}] | ...caller |  | (main)/W/settings/WebsiteShareForm |
| `useWebsitesQuery` | /admin/websites | ['websites:admin',{modified(websites),...params}] | ...caller |  | (main)/admin/websites/AdminWebsitesDataTable |

### 2d. Saved definitions

| Hook | URL (GET) | Query key | Options | Flags | Readers |
|---|---|---|---|---|---|
| `useFunnelDefinitionQuery` | /websites/{id}/funnels/{id} | ['websites:funnels:definition',{websiteId,id,modified}] | enabled both |  | (main)/W/(reports)/funnels/BoardFunnel<br>(main)/W/(reports)/funnels/FunnelEditForm |
| `useGoalDefinitionQuery` | /websites/{id}/goals/{id} | ['websites:goals:definition',{websiteId,id,modified}] | enabled both |  | (main)/W/(reports)/goals/BoardGoal<br>(main)/W/(reports)/goals/GoalEditForm |

### 2e. Defined outside components/hooks

| Where | URL (GET) | Query key | Options | Flags | Readers |
|---|---|---|---|---|---|
| useErrorQuery (errors/ErrorShared.tsx) | /websites/{id}/errors{path} | ['errors',websiteId,path,params] | enabled = 4th arg (occurrence: !!eventId) | invalidated, dependent | (main)/W/errors/ErrorsPage<br>(main)/W/errors/[issueId]/ErrorIssuePage |
| BoardComponentSelect (inline) | /websites/{id}/{funnels\|goals}?pageSize=1000 (Promise.all) | ['board-component-report-options',modified funnels,modified goals,{websiteId,reportTypes}] | enabled id && reportFields | dependent | itself |
| EventDataFilterRow: property (inline) | /websites/{id}/event-data/properties | ['event-data:properties',{websiteId,eventName,searchValue,startAt,endAt}] | enabled !!id | shared key | itself |
| EventDataFilterRow: value (inline) | /websites/{id}/event-data/values | ['event-data:values',{websiteId,eventName,propertyName,startAt,endAt}] | enabled all set | dependent | itself |
| FunnelEditForm (inline) | /websites/{id}/event-data/properties | ['event-data:properties',{websiteId,eventName,searchValue:'',startAt,endAt}] | enabled id && eventName | shared key, dependent | itself |

### 2f. Mutations

A name in parentheses is the component whose onSave callback does the touch.

| Location | Via | Request | touch() keys | invalidateQueries / other |
|---|---|---|---|---|
| admin/security/AdminSecurityPage | useUpdateQuery | POST /admin/2fa/global | - | invalidate ['2fa-status'] |
| admin/users/UserAddForm | useUpdateQuery | POST /users | users (touched in UserAddButton via onSave) | - |
| admin/users/UserDeleteForm | useDeleteQuery | DELETE /users/{id} | users, users:{id} (no reader of users:{id}) | - |
| admin/users/[userId]/UserEditForm | useUpdateQuery | POST /users/{id} | users, user:{id} | toast |
| admin/users/[userId]/UserTwoFactorSettings | useUpdateQuery | POST /admin/users/{id}/2fa | - | invalidate ['users',{userId}] |
| admin/users/[userId]/UserTwoFactorSettings | useDeleteQuery | DELETE /admin/users/{id}/2fa | - | await invalidate ['user-2fa-status',userId] |
| boards/BoardCloneForm | useUpdateQuery | POST /boards/{id}/clone | boards, board:{newId} | - |
| boards/BoardDeleteButton | useDeleteQuery | DELETE /boards/{id} | boards | - |
| boards/BoardEditForm | useUpdateQuery | POST /boards or /boards/{id} (+id, teamId) | boards, board:{id} | - |
| boards/BoardProvider | useMutation | POST /boards or /boards/{id} | boards, board:{id} (only when updating) | toast; redirect on create |
| boards/[boardId]/BoardShareCreateForm | post (no mutation hook) | POST /boards/{id}/shares | shares | own pending/error state |
| dashboard/DashboardProvider | useMutation | POST /dashboard | dashboard, boards | toast |
| links/LinkEditForm | useUpdateQuery | POST /links or /links/{id} | links, link:{id} | toast |
| links/LinkDeleteButton | useDeleteQuery | DELETE /links/{id} | links | - |
| pixels/PixelEditForm | useUpdateQuery | POST /pixels or /pixels/{id} | pixels, pixel:{id} | toast |
| pixels/PixelDeleteButton | useDeleteQuery | DELETE /pixels/{id} | pixels | - |
| settings/api-keys/ApiKeyAddForm | useUpdateQuery | POST /me/api-keys | api-keys (ApiKeyAddButton) | reads result.key |
| settings/api-keys/ApiKeyDeleteButton | useDeleteQuery | DELETE /me/api-keys/{id} | api-keys | - |
| settings/security/PasswordEditForm | useUpdateQuery | POST /me/password | - | stores returned token |
| teams/TeamAddForm | useUpdateQuery | POST /teams | teams (TeamsAddButton) | - |
| teams/TeamJoinForm | useUpdateQuery | POST /teams/join | teams:members; teams (TeamsJoinButton) | - |
| teams/TeamLeaveForm | useDeleteQuery | DELETE /teams/{t}/users/{u} | teams:members; teams (TeamLeaveButton) | - |
| teams/TeamMemberAddForm | useUpdateQuery | POST /teams/{t}/users | teams:members (TeamsMemberAddButton) | - |
| teams/[teamId]/TeamDeleteForm | useDeleteQuery | DELETE /teams/{t} | teams, teams:{t}; teams (TeamManage) | - |
| teams/[teamId]/TeamEditForm | useUpdateQuery | POST /teams/{t} | teams, teams:{t} | toast |
| teams/[teamId]/TeamMemberEditForm | useUpdateQuery | POST /teams/{t}/users/{u} | teams:members (TeamMemberEditButton) | - |
| teams/[teamId]/TeamMemberRemoveButton | useDeleteQuery | DELETE /teams/{t}/users/{u} | teams:members | - |
| teams/[teamId]/TeamTwoFactorSettings | useUpdateQuery | POST /admin/teams/{t}/2fa | - | invalidate ['teams',{teamId}] |
| teams/[teamId]/TeamWebsiteRemoveButton | useDeleteQuery | DELETE /teams/{t}/websites/{w} | none here | onSave prop; no in-app caller |
| websites/WebsiteAddForm | useUpdateQuery | POST /websites (+teamId) | websites (WebsiteAddButton) | - |
| W/settings/WebsiteEditForm | useUpdateQuery | POST /websites/{id} | websites, website:{id} | toast |
| W/settings/WebsiteReplaySettings | useUpdateQuery | POST /websites/{id} | websites, website:{id} | toast |
| W/settings/WebsiteDeleteForm | useDeleteQuery | DELETE /websites/{id} | websites, websites:{id} (no reader of websites:{id}) | - |
| W/settings/WebsiteResetForm | useUpdateQuery | POST /websites/{id}/reset | none here | nothing is touched |
| W/settings/WebsiteTransferForm | useUpdateQuery | POST /websites/{id}/transfer | none here | WebsiteData touches websites |
| W/settings/ShareEditForm | post (no mutation hook) | POST /share/id/{id} or /websites/{w}/shares | shares | own pending state |
| W/settings/ShareDeleteButton | useDeleteQuery | DELETE /share/id/{id} | shares | - |
| W/settings/SharesTable | useDeleteQuery | DELETE /share/id/{id} | shares | - |
| c/share/SimpleShareCreateForm | post (no mutation hook) | POST {createPath} (link/pixel shares) | shares | own pending state |
| c/share/SimpleShareEditForm | post (no mutation hook) | POST /share/id/{id} | shares | own pending state |
| W/(reports)/funnels/FunnelEditForm | useUpdateQuery | POST /websites/{w}/funnels[/{id}] | websites:funnels | - |
| W/(reports)/goals/GoalEditForm | useUpdateQuery | POST /websites/{w}/goals[/{id}] | websites:goals | - |
| c/input/SavedDefinitionEditButton | useDeleteQuery | DELETE /websites/{w}/{funnels\|goals}/{id} | websites:{type}s | - |
| W/annotations/AnnotationEditForm | useUpdateQuery | POST /websites/{w}/annotations[/{id}] | annotations | toast |
| W/annotations/AnnotationDeleteButton | useDeleteQuery | DELETE /websites/{w}/annotations/{id} | annotations | - |
| W/cohorts/CohortEditForm | useUpdateQuery | POST /websites/{w}/segments[/{id}] type cohort | cohorts | toast |
| W/cohorts/CohortDeleteButton | useDeleteQuery | DELETE /websites/{w}/segments/{id} | cohorts | - |
| W/segments/SegmentEditForm | useUpdateQuery | POST /websites/{w}/segments[/{id}] type segment | segments | toast |
| W/segments/SegmentDeleteButton | useDeleteQuery | DELETE /websites/{w}/segments/{id} | segments | - |
| W/errors/[issueId]/ErrorIssuePage | useMutation | PATCH /websites/{w}/errors/{issue} {status} | - | invalidate ['errors',websiteId] |
| W/replays/[replayId]/ReplaySaveForm | useUpdateQuery | POST /websites/{w}/replays/saved/{r} {isSaved:true,name} | replays | - |
| W/replays/[replayId]/ReplayPlayback | useUpdateQuery | POST same {isSaved:false} | replays | mutate (not async) |
| W/sessions/SessionDeleteButton | useDeleteQuery | DELETE /websites/{w}/sessions/{s} | sessions, replays, revenue-sessions | await invalidate ['sessions:stats'], ['websites:stats'], ['websites:events'], ['websites:events:stats'], ['websites:revenue:chart'], ['websites:revenue:metrics'], ['realtime'] |
| c/modals/TwoFactorSetupModal | useUpdateQuery x3 | POST /2fa/setup/initiate (on mount), /confirm, /cancel | - | invalidate ['2fa-status'] after confirm |
| c/modals/TwoFactorDisableModal | useUpdateQuery | POST /2fa/disable | - | UserSecurityPage invalidates ['2fa-status'] on success |
| settings/security/UserSecurityPage | - | - | - | invalidate ['2fa-status'] (two handlers) |
| login/LoginForm | useUpdateQuery | POST /auth/login | - | setClientAuthToken + setUser, or partial token |
| login/two-factor/LoginTwoFactorPage | useTwoFactorVerifyMutation | raw httpPost {basePath}/api/2fa/verify with partial-token Bearer | - | setClientAuthToken + setUser; reads status, code, lockedUntil |
| logout/LogoutPage | post (in effect) | POST /auth/logout | - | removeClientAuthToken, setUser(null) |

### 2g. Direct fetch / API calls outside query and mutation hooks

| Where | What |
|---|---|
| components/hooks/useApi.ts | get/post/put/patch/del via lib/fetch.ts (fetch, cache: no-cache). Adds Bearer token and share headers (x share token + context); rejects with Error{code,status}. get/post/... are useCallback-stable only per http fn: share headers are captured at first render |
| lib/fetch.ts | the only generic fetch wrapper; returns {ok,status,data} |
| c/input/ExportButton | imperative get /websites/{w}/export on click |
| settings ShareEditForm, c/share/SimpleShareEditForm | imperative get /share/id/{id} in useEffect, re-run on modified(shares): a hand-written query |
| hooks/useLocale, useCountryNames, useLanguageNames | httpGet {basePath}/intl/{messages\|country\|language}/{locale}.json, cached in module objects |
| store/version checkVersion | fetch UPDATES_URL?v= (external) |
| c/metrics/WorldMap | map JSON fetched by the map library (geography URL) |
| useGoogleAdsQuery, useSearchConsoleQuery, useAdsConnectionsQuery, useTwoFactorVerifyMutation | raw httpGet/httpPost, bypass useApi |
| tracker/, recorder/ | standalone scripts with own fetch; not part of the React app, out of scope |

## Invalidation through useModified

`useModified.ts` is a zustand store of `key -> timestamp`. `touch(key)` sets `Date.now()`. `useModified(key)` subscribes to that key and returns it as `modified`, which hooks put inside the query key (usePagedQuery ones too). A touch therefore changes the key and causes a **new fetch under a new cache entry** (old entries linger until gc). Matching is exact-string, no prefixes. Hooks with keepPreviousData keep showing old data meanwhile; others show loading.

| Key | Read by |
|---|---|
| api-keys | useApiKeysQuery |
| annotations | useWebsiteAnnotationsQuery |
| boards | useBoardsQuery |
| board:{id} | useBoardQuery |
| cohorts | useWebsiteCohortQuery, useWebsiteCohortsQuery |
| dashboard | useDashboardQuery |
| link:{id} | useLinkQuery |
| links | useLinksQuery |
| pixel:{id} | usePixelQuery |
| pixels | usePixelsQuery |
| replays | useReplaysQuery, useSavedReplaysQuery, useReplaySavedQuery |
| revenue-sessions | useRevenueSessionsQuery |
| segments | useWebsiteSegmentQuery, useWebsiteSegmentsQuery |
| sessions | useWebsiteSessionsQuery, useWeeklyTrafficQuery |
| shares | 4 share list hooks; ShareEditForm and SimpleShareEditForm effects |
| teams | useTeamsQuery, useUserTeamsQuery |
| teams:{id} | useTeamQuery |
| teams:members | useTeamMembersQuery |
| user:{id} | useUserQuery |
| users | useUsersQuery |
| website:{id} | useWebsiteQuery |
| websites | useUserWebsitesQuery, useWebsitesQuery, useTeamWebsitesQuery |
| websites:funnels | useFunnelsQuery, funnel definition, all funnel analytics, BoardComponentSelect |
| websites:goals | useGoalsQuery, goal definition, all goal analytics, BoardComponentSelect |
| websites:{attribution,breakdown,heatmaps,journeys,performance,retention,utm} | analytics hooks; never touched |
| users:{id} | NO reader (touched by UserDeleteForm) |
| websites:{id} | NO reader (touched by WebsiteDeleteForm) |

## 3. Unusual cases

- **Polling:** useRealtimeQuery (REALTIME_INTERVAL; readers RealtimePage, BoardRealtimeChart, BoardRealtimeMetricsBar); useActiveUsersQuery with caller refetchInterval (BoardRealtimeActiveUsers: REALTIME_INTERVAL; c/metrics/ActiveUsers: 60000 default, a prop). The setInterval in LoginTwoFactorPage is a countdown, not data.
- **Focus/reconnect refetch:** useTwoFactorStatusQuery, useTwoFactorUserStatusQuery; useSubscription ('always', plus refetchOnMount false).
- **staleTime overrides:** 3 list-chart hooks, useGoogleAdsQuery, useSearchConsoleQuery, useAdsConnectionsQuery (5 min). Global 60 s.
- **select:** only useEventStatsQuery.
- **keepPreviousData:** many (see tables). Performance.tsx reads `isPlaceholderData` (useShownMetric) to keep labels matching the shown data.
- **Dependent on another answer:** App.tsx useTeamQuery waits for useSubscription; useTwoFactorStatusQuery waits for the logged-in user; useSubscription waits for user; ReplayPlayback: replay -> useWebsiteSessionQuery(replay.sessionId); ShareProvider: share token -> app store -> useApi headers -> every other request (it renders a spinner until store token equals answer token); useLoginQuery is disabled once the store has a user.
- **Query result copied into a store:** useLoginQuery (setUser in queryFn), useShareTokenQuery (effect). Also BoardProvider and DashboardProvider copy the answer into local editable state in an effect on `data`; ReplaysTable/SavedReplaysTable copy rows into the replays store.
- **queryClient used directly** (invalidateQueries only): AdminSecurityPage, UserTwoFactorSettings, TeamTwoFactorSettings, UserSecurityPage, TwoFactorSetupModal, ErrorIssuePage, GoogleAdsPage (`['ads-connections',{websiteId}]`), SessionDeleteButton. Prefix matching is per array element: `['websites:events']` does not cover `['websites:events:series']`; `['users',{userId}]` partial-matches the object.
- **Caller-passed options:** hooks spread `...options` after defaults, so caller `enabled` REPLACES the built-in guard (Attribution, Heatmap, RevenueMetricsTable, SessionProperties and others). Callers only pass `enabled` and `refetchInterval`.
- **Shared key names** (must stay compatible or be split): 'boards' (useBoardQuery/useBoardsQuery), 'teams' (useTeamQuery/useUserTeamsQuery), 'sessions' (useWebsiteSessionsQuery/useWeeklyTrafficQuery), 'website:segments', 'website:cohorts', 'event-data:properties' (FunnelEditForm and EventDataFilterRow share entries).
- **Cache-sharing by many components:** e.g. useWebsiteQuery, useLoginQuery (many readers), useSubscription; the replacement must dedupe identical requests.
- **Used outside React:** `touch`, all store setters and `checkVersion` are plain functions (called from callbacks/effects). No QueryClient use outside React.
- **Suspense:** none for data; the `<Suspense>` in layouts and sso/page are for Next search params.
- **Infinite, optimistic:** none.
- **Imperative refetch():** no query `refetch` call was seen in non-test code.

## Found on the way (not changed)

- `RefreshButton` only calls `setWebsiteDateRange`, and nothing reads `useWebsites`; by reading the code the Refresh button refetches nothing. Not tested in a browser.
- `useCache`, `useDashboard`/`saveDashboard`, `setWebsiteDateCompare`, `setDateRangeValue`, `useSessionDataValuesQuery` have no callers.
- WebsiteResetForm, WebsiteTransferForm and TeamWebsiteRemoveButton touch nothing themselves. WebsiteData.handleSave (transfer, delete) touches 'websites'; handleReset only calls onSave, so a reset invalidates nothing. TeamWebsiteRemoveButton is only re-exported from src/index.ts (no in-app caller).
