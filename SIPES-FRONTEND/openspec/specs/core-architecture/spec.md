# core-architecture Specification

## Purpose

Define the non-negotiable architectural standard for the `sipes-next` frontend: the technology stack, the rendering model, the feature-driven folder structure, the dependency boundaries between features, and the quality gates that every change must pass. This capability is transversal and every domain capability (`pedidos`, `participantes`, `catalogos`, `clientes`, `auth`, `usuarios`, `nesting`) depends on it.

## Requirements

### Requirement: Technology Stack
The application SHALL be built on Next.js App Router with React 19 and TypeScript in strict mode. Styling SHALL use isolated CSS Modules (`*.module.css`) backed by responsive design tokens. Iconography SHALL use `lucide-react`. No alternative styling, routing or icon library SHALL be introduced without an explicit change to this capability.

#### Scenario: New component added
- **WHEN** a developer adds a new UI component
- **THEN** the component uses a colocated `*.module.css` file and imports icons from `lucide-react`

#### Scenario: Alternative styling library proposed
- **WHEN** a change proposes CSS-in-JS, Tailwind or another icon set
- **THEN** the change is rejected unless it also modifies this capability

### Requirement: Rendering Model
Components SHALL default to Server Components. The `"use client"` directive SHALL be used only for components that require interactivity: forms, modals, DOM manipulation, browser events or local state hooks. The `"use server"` directive SHALL mark the mutation boundary and act as the Backend-for-Frontend layer orchestrating calls between the client and the external APIs.

#### Scenario: Data-only view
- **WHEN** a view only reads initial data
- **THEN** it is implemented as a Server Component with no `"use client"` directive and ships no unnecessary client JavaScript

#### Scenario: Interactive modal
- **WHEN** a component owns local state or browser events
- **THEN** it declares `"use client"` at the top of the file

#### Scenario: Mutation from the client
- **WHEN** the client needs to mutate backend state
- **THEN** the mutation is delegated to a Server Action in `actions/`, never to a direct client-side HTTP call

### Requirement: Feature Folder Structure
Business code SHALL live under `src/features/<modulo>/` with this separation: `actions/` (Server Actions, orchestration, validation and mutations), `api/` (HTTP adapters consuming REST endpoints), `components/` (feature presentation and containers), `types/` (domain models and DTO contracts) and `utils/` (pure calculation, transformation and formatting functions). Domain types and DTOs SHALL be declared in `types/`, never inline inside `api/` or `components/`.

#### Scenario: New feature created
- **WHEN** a new domain module is added
- **THEN** it is created as `src/features/<modulo>/` using the five canonical folders, creating only the folders the feature actually needs

#### Scenario: DTO declaration
- **WHEN** a feature needs a data contract
- **THEN** the interface is exported from `types/` and imported by the `api/` adapter, not redeclared inline in the adapter

### Requirement: Feature Isolation
A feature SHALL NOT import files from the internals of a sibling feature. Code required by more than one feature SHALL be promoted: visual components to `src/components/` (or `src/components/shared/`) and transversal data models to `src/types/` or an explicit shared contract. Features MAY freely consume transversal modules under `src/lib/` and base components under `src/components/`.

#### Scenario: Component needed by two features
- **WHEN** a visual component is required by more than one feature
- **THEN** it is promoted to `src/components/` instead of being duplicated or cross-imported

#### Scenario: Cross-feature import detected
- **WHEN** a change introduces an import from `features/<other>/components` or `features/<other>/api`
- **THEN** the change is rejected and the shared code must be promoted first

#### Scenario: Transversal data model needed
- **WHEN** a data model is used by several domains
- **THEN** it is placed in `src/types/` or in an explicit shared contract rather than imported across features

### Requirement: No Direct Fetch in Components
React components SHALL NOT call `fetch()` directly. Every HTTP call SHALL go through the `api/` folder of the owning feature or through a Server Action in `actions/`. The only permitted use of raw `fetch()` is inside the central HTTP client and inside Next.js Route Handlers, where it SHALL be documented.

#### Scenario: Component needs remote data
- **WHEN** a component needs data from the backend
- **THEN** it calls a function from the feature's `api/` folder or a Server Action, never `fetch()` inline

#### Scenario: Route Handler performs a request
- **WHEN** a Route Handler under `src/app/api/` calls the backend
- **THEN** the reason for bypassing the shared client is documented in the file

### Requirement: Pure Calculation Utilities
All calculation logic (prices, balances, BOM matrices, production summaries, dates) SHALL be implemented as pure functions isolated in `utils/`. Utility functions SHALL NOT perform I/O and SHALL NOT mutate their inputs.

#### Scenario: Price calculation
- **WHEN** a proforma, BOM or balance must be computed
- **THEN** the computation is a pure function in `utils/` that is independently testable without network or React

#### Scenario: Utility needs data
- **WHEN** a utility requires remote data
- **THEN** the caller fetches the data and passes it as an argument; the utility itself performs no I/O

### Requirement: Pre-Submission Validation
Forms SHALL validate types, required fields and formats on the client before invoking a Server Action or API. Server Actions SHALL re-validate the same constraints server-side and SHALL NOT trust client validation.

#### Scenario: Invalid form submission
- **WHEN** a user submits a form with a missing or malformed field
- **THEN** the client blocks the submission and shows an actionable message
- **AND** the Server Action independently rejects the same input

### Requirement: Backend Rules Are Reflected, Not Re-implemented
The frontend SHALL reflect the business constraints enforced by the backend and the database (for example pedido state transitions, `#RRGGBB` hex validation, `LIBRE`/`UNICA` numbering policies) and SHALL validate and capture rejections gracefully instead of attempting to duplicate or bypass server authority.

#### Scenario: Backend rejects a state transition
- **WHEN** the backend refuses a pedido state transition
- **THEN** the frontend surfaces the normalized error message to the user and leaves the UI in a safe state

#### Scenario: Client-side pre-check mirrors a server rule
- **WHEN** a client-side validation duplicates a backend rule
- **THEN** it exists only to improve feedback speed and the server remains the authority

### Requirement: Quality Gates
A change or feature SHALL only be considered valid in the frontend after passing `npm run typecheck`, `npm run lint` and `npm run build` without errors.

#### Scenario: Change ready for review
- **WHEN** a change is submitted for review
- **THEN** typecheck, lint and build have all been executed and pass

#### Scenario: Build breaks
- **WHEN** any of the three quality gates fails
- **THEN** the change is not considered complete
