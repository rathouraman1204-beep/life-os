# Data model

IndexedDB uses two tables.

| Table | Primary key | Purpose |
| --- | --- | --- |
| `entries` | UUID | Financial records, learning records, planner tasks, check-ins, goals, and journals |
| `preferences` | `profile` | Theme, accent, display name, currency, timezone, dashboard widgets, and current timer |

Each entry has a kind, name, and ISO calendar date. Monetary kinds store amounts in integer minor units. Study session amounts store seconds. Goal amounts represent whole percentages. For debts, the target is the number of installments remaining at the start of tracking.

A transaction references the source account. A transfer also references the destination account. Topics link to subjects. Sessions can link to subjects. Payments, savings contributions, and habit check-ins reference their parent record. Linked-goal fields and recurring series references are checked independently.

Schema version 2 indexes the pair of series ID and occurrence date and removes an unused demo index. The demo flag still identifies sample data and is included in backups. Backup version 1 stores the validated preferences and records as a separate file format and supports older records without optional fields. Restore validates IDs, references, date values and duplicates before replacing local tables in one transaction.
