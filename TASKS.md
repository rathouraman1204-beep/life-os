# Delivery status

## Implemented

- **Foundation** — React and TypeScript shell, responsive navigation, command palette, themes, profile setup, removable demo records, dashboard customization, and IndexedDB schema upgrades.
- **Finance** — Accounts and balances, transaction CRUD and transfers, search and filters, CSV workflows, overall and category budgets, monthly analytics, recurring cash-flow expectations, savings projections, monthly installment estimates, payment histories, and a simulator.
- **Growth** — Subjects and topics, revision dates, coding records, study-time summaries and heatmap, persisted Stopwatch and Pomodoro, manual sessions, and a project board that supports dragging and keyboard-friendly editing.
- **Productivity** — Daily, weekly, and custom habit schedules with rest days and streaks. Goals sorted by target date with linked tasks, subjects, and savings. Local journal with basic formatting, tags, optional moods, and prompts. Calendar views with recurring tasks, drag-to-reschedule, overnight time blocks, and conflict checks.
- **Review and administration** — Printable weekly and monthly summaries, prior-period comparisons, configurable profile and study target, backup export and validated restore, and confirmed data deletion.
- **Verification** — Vitest coverage for finance calculations, recurrence, timer math, timezone dates, overlap detection, CSV parsing, validation, and IndexedDB integrity. Chromium smoke checks cover navigation and selected end-to-end workflows.

## Partial

- Financial analytics currently show cash flow and spending categories. The workbook lacks account-balance history, a dedicated annual report, emergency-fund coverage, essential/discretionary classification, and side-by-side budget comparison.
- Installment estimates assume one payment per month and a fixed annual rate. Lender-specific interest and fee rules, separate extra-principal transactions, and full amortization simulation remain open.
- The learning hierarchy has subjects, chapter labels, and topics. First-class subtopics, resources, difficulty, understanding scores, milestone objects, and interactive learning roadmaps remain open.
- Life goals store progress and linked steps on a dated roadmap. Dated goal-progress history remains open.
- Journal formatting supports emphasis and list markers. Broader rich-text formatting, structured gratitude and achievement fields, and specialized reflection entry types remain open.
- Printable reviews aggregate the available data. Dated project movement and goal completion histories are needed to report those events accurately.
- Dashboard widgets can be ordered and hidden. Individual card settings and draggable reordering remain open.
- Detailed mobile and accessibility coverage is limited to the documented smoke checks. Performance on an older Windows laptop and large datasets needs measurement.

## Next milestones

1. Add first-class record histories and richer learning, milestone, and journal models.
2. Implement the remaining finance reports and test amortization against documented lender examples.
3. Add opt-in, local reminder delivery and notification settings.
4. Extend the rule-based insights across all modules with evidence links to specific source records.
5. Benchmark long transaction histories, then move more filtering and aggregation to indexed repository queries.
6. Extend automated coverage across forms, keyboard workflows, imports, and multiple viewports and browsers.
7. If needed, build optional account authentication and sync atop the persistence boundary.
