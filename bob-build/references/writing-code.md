# Writing Production Code per Layer

Read two or three existing files like the one you're about to write before writing it, and match them. These notes cover what each kind of file must contain to count as done.

## Backend code

Create or modify the files the task needs (`tasks.md` lists likely ones; confirm against the code). For each:

**Models:**
- Define the class with correct module nesting and base class
- Add field definitions / schema declarations, plus the migration the design calls for
- Add validations and associations from the design, including any the tests do not cover

**Services / Business Logic:**
- Implement the full behavior the design and acceptance criteria describe, not only the paths the tests exercise
- Handle every error case named in the design; return the data shapes in its API contracts

**API Endpoints:**
- Define routes / controller actions and register them wherever the project wires routes
- Parse and validate request parameters against the documented contract
- Return the documented response shapes and status codes

**Implementation standard:**
- Write the real logic. Do not leave stubs, hardcoded return values that only satisfy a test, or `TODO: implement` placeholders.
- Prefer the simplest design that meets the contracts — no speculative abstractions, options or features beyond what the task, its tests and the design call for.
- Write **plain** code per `templates/readable-code.md` in BoB: its limits, module shape, plain control flow, glossary names and why-comments.
- A `TODO` is allowed only for something you cannot verify or decide (an unconfirmed dependency or API, a secret that must be provisioned, a product decision the artifacts leave open). Every such TODO goes in the implementation report.

## Frontend code

**Components:**
- Implement the component with the props interface from the design and tests
- Render every element, state and copy string the design and user flows describe (loading, empty, error, success)
- Wire up event handlers and API calls end to end, not just the ones the tests simulate
- Meet the accessibility patterns in the KB (keyboard handlers, roles, focus management)

**Hooks:**
- Implement the hook with the return shape tests destructure
- Implement the state management and side effects the design describes

**Utilities:**
- Implement functions with the signatures tests call and the behavior the design specifies

