# ui-lifecycle Specification

## Purpose

Define the mandatory lifecycle states for every view and asynchronous container in the frontend, so that no screen is ever blank, frozen or ambiguous while data is in flight or has failed. It also defines the shared component inventory that renders these states consistently.

## Requirements

### Requirement: Four Canonical Async States
Every view or asynchronous container SHALL handle four states explicitly: Loading, Error, Empty and Success. A state SHALL NOT be left implicit.

#### Scenario: Data is loading
- **WHEN** an asynchronous view is fetching data
- **THEN** immediate visual feedback is rendered (skeleton or non-blocking indicator) and the screen is never frozen without a visual state

#### Scenario: Data failed to load
- **WHEN** the request fails
- **THEN** a readable, actionable message is shown with the ability to retry or return to a safe state

#### Scenario: Query returns no records
- **WHEN** a successful query returns an empty collection
- **THEN** a clear explanation with a call to action is rendered instead of an empty table shell

#### Scenario: Data is ready
- **WHEN** data is available
- **THEN** the structured content is rendered with pagination, filters or operational actions as applicable

### Requirement: Route-Level Loading Boundaries
Every route segment that awaits remote data SHALL provide a loading boundary (`loading.tsx` or a `Suspense` boundary with a skeleton fallback) that covers the awaited work. Routes that fetch in parallel SHALL aggregate their loading state so that one pending section does not blank the whole page.

#### Scenario: Route awaits data without a boundary
- **WHEN** a page component awaits remote data
- **THEN** a `loading.tsx` or `Suspense` fallback exists for that segment

#### Scenario: Multi-section page
- **WHEN** a page loads several independent sections
- **THEN** each section has its own boundary or the errors are aggregated so partial data still renders

### Requirement: Route-Level Error Containment
Every route segment SHALL provide an `error.tsx` boundary, and the root of the authenticated application SHALL provide one as well. The error boundary SHALL present a readable message and a retry affordance, and SHALL NOT expose stack traces or raw backend payloads.

#### Scenario: Unhandled error in a segment
- **WHEN** a segment throws during rendering or data loading
- **THEN** the nearest error boundary renders a user-facing message with a retry action

#### Scenario: User retries
- **WHEN** the user activates retry from the error boundary
- **THEN** the segment re-renders and re-fetches

### Requirement: Empty State Reuse
The empty state SHALL be rendered through the shared `src/components/ui/EmptyState` component so that presentation and copy are consistent across features. Features SHALL NOT reimplement ad-hoc empty markup with local CSS when the shared component fits.

#### Scenario: Feature list is empty
- **WHEN** a feature renders a collection with zero records
- **THEN** it renders the shared `EmptyState` component with a title, explanation and call to action

### Requirement: Shared UI Inventory
Reusable primitives SHALL live under `src/components/ui/` and SHALL include at least: `Button`, `Card`, `StatCard`, `EmptyState` and the `table/` group (`Pagination`, `SortableTh`). Table views SHALL reuse the shared table styles and the shared `useTableState` hook instead of reimplementing sorting and pagination state.

#### Scenario: New table view
- **WHEN** a feature needs a sortable, paginated table
- **THEN** it composes `src/components/ui/table/` and `useTableState` rather than duplicating that logic

### Requirement: Modal Accessibility and Lifecycle
Modals SHALL be rendered through a portal to `document.body`, SHALL expose `role="dialog"` and `aria-modal="true"`, SHALL be guarded against server-side rendering of browser-only APIs, SHALL display an inline error banner on failure, and SHALL disable its submit action while the mutation is pending.

#### Scenario: Modal opened
- **WHEN** a modal becomes visible
- **THEN** it is portaled to `document.body` and exposes dialog semantics to assistive technology

#### Scenario: Submission in flight
- **WHEN** a modal form is submitting
- **THEN** the submit control is disabled and communicates the pending state to the user

#### Scenario: Server action fails
- **WHEN** a modal's action returns an error
- **THEN** the error is shown in the modal's inline alert region and the modal stays open with the user's input preserved

### Requirement: Path Revalidation After Mutation
Every Server Action that mutates backend state SHALL call `revalidatePath` for each route whose rendered output depends on the mutated data, including list routes and detail routes affected by the change.

#### Scenario: Pedido state changes
- **WHEN** a pedido transitions to a new state
- **THEN** the pedidos list route and the affected pedido detail routes are revalidated

### Requirement: Search Input Debouncing
Filter inputs that trigger navigation SHALL debounce router navigation, and filters that the backend does not support SHALL NOT be applied by fetching the full collection and filtering in memory.

#### Scenario: Typing in a search field
- **WHEN** a user types in a search input bound to router navigation
- **THEN** navigation is debounced instead of firing on every keystroke

#### Scenario: Unsupported server filter
- **WHEN** a filter is not supported by the backend endpoint
- **THEN** it is sent to the backend as a query parameter or the design is changed; the full collection is never fetched to filter locally
