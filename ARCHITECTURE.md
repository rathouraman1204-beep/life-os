# Architecture

React Router maps workspace URLs to lazy-loaded dashboard, finance, and record views. Shared forms use typed field definitions from `src/records.ts`. The editor converts submitted values into records and calls the same persistence function used by quick-add and recurring occurrence workflows. Native dialogs provide modal focus management and Escape handling.

`src/data.ts` defines the Dexie tables, schema versions, and write and restore boundaries. Components use Dexie live queries so saved changes flow back into the UI without a second persistent store. Operations that inspect and then replace related records run inside one IndexedDB transaction. A future sync adapter would need to preserve record IDs, validate relationships, and define conflict resolution for edited and deleted records.

Calculate money in minor units. For example, ₹12.34 is stored as 1234. The account calculation includes transfers in both affected accounts. The income and spending calculation skips transfers. Currency preferences are locked while financial records exist so changing the currency cannot reinterpret stored amounts.

Dates on calendar records represent wall-clock calendar dates in the workspace. Time blocks compare local calendar labels and treat an end time before the start time as occurring on the following day. Focus timers store an epoch timestamp and previously accumulated milliseconds so a restore after a browser reload can reconstruct elapsed time.

`src/insights.ts` contains pure functions for budgets, savings, debt, habits, and recurrence. Callers pass source records explicitly. Recurring occurrences remain expected until recorded, and a composite index prevents the same occurrence from being saved twice.

The app makes no product API calls or telemetry requests. The frontend and all assets can be hosted together. Personal records stay in IndexedDB on the current origin. Exported backups are readable JSON and include journal content.
