# Nakar Server

## Summary

- `nakar-server` runs Strapi and NestJS in the same Node.js process. Strapi starts the NestJS server on a separate port.
- **Strapi** manages data models, database access, user accounts, and authentication.
- **NestJS** implements the application logic and exposes the REST API for the NAKAR client.
- **Socket.IO** handles WebSocket connections and synchronizes changes in real time for users collaborating on the same live canvas.

## Data model

```mermaid
flowchart TB
    Role["Role"]
    User["User"]
    Project["Project"]
    Room["Room"]
    Canvas["Canvas"]
    UploadFile["Upload File"]
    Note["Note"]
    NodeReference["Node Reference"]
    DatabaseConnection["Database Connection"]
    CommonProperty["Common Property"]
    NodeConfiguration["Node Configuration"]
    ScenarioGroup["Scenario Group"]
    Scenario["Scenario"]
    Query["Query"]
    QueryParameter["Query Parameter"]
    PostScenarioAction["Post Scenario Action"]
    Redirect["Redirect"]

    Role ---|1| RoleAssignment{"references"} ---|n| User
    User ---|1| Ownership{"Owner"} ---|n| Project
    User ---|n| Collaboration{"Collaborator"} ---|m| Project
    User ---|1| Authorship{"Author"} ---|n| Note

    Project ---|1| ProjectRooms{"contains"} ---|n| Room
    Room ---|1| RoomCanvases{"contains"} ---|n| Canvas
    UploadFile ---|1| CanvasData{"references"} ---|1| Canvas
    Project ---|1| ProjectNotes{"contains"} ---|n| Note
    Note ---|1| NoteNodes{"contains"} ---|n| NodeReference

    Project ---|1| ProjectDatabases{"contains"} ---|n| DatabaseConnection
    Project ---|1| ProjectProperties{"contains"} ---|n| CommonProperty
    DatabaseConnection ---|1| LeftDatabase{"references (left)"} ---|n| CommonProperty
    DatabaseConnection ---|1| RightDatabase{"references (right)"} ---|n| CommonProperty
    DatabaseConnection ---|1| DatabaseNodes{"contains"} ---|n| NodeConfiguration

    Project ---|1| ProjectGroups{"contains"} ---|n| ScenarioGroup
    ScenarioGroup ---|1| GroupScenarios{"contains"} ---|n| Scenario
    Scenario ---|1| ScenarioQueries{"contains"} ---|n| Query
    DatabaseConnection ---|1| DatabaseQueries{"references"} ---|n| Query
    Scenario ---|1| ScenarioParameters{"contains"} ---|n| QueryParameter
    Scenario ---|1| ScenarioActions{"contains"} ---|n| PostScenarioAction
```

## Local setup

### 1. Setup dependencies

Setup and build [nakar-core](../nakar-core/README.md).

### 2. Install dependencies

```shell
npm ci
```

### 3. Create a local environment file

The example files configure the server to run locally.

```shell
cp .env.example .env
cp encryption_keys.example.json encryption_keys.json
```

### 4. Start the server

For local development with hot reloading and the Content-Type Builder:

```shell
npm run develop
```

For a production-style startup without hot reloading:

```shell
npm run build
npm run start
```

### 5. Create a local admin account

Open http://localhost:1337 and create a local admin account for your development environment.

> Tip: Use the following login data for the admin account:
>
> | Email          | Password             |
> | -------------- | -------------------- |
> | admin@nakar.de | seuzgfesuz3672tUZGZU |

### 6. Strapi permissions

No action needed. On startup, NAKAR sets the Strapi Users & Permissions roles to prevent certain access.

### 7. Import data (optional)

1. Stop the server.
1. Copy `./examples/export.tar` to `./export.tar`
1. Run `npm run import`.
1. Start the server.
1. Check the imported data at http://localhost:1337/admin/content-manager.
1. Create a user (if the demo data did not include one) at http://localhost:1337/admin/content-manager/collection-types/plugin::users-permissions.user.

### 8. API documentation

The OpenAPI documentation is served by the Nest application on `API_PORT`.
With the local `.env.example` setup, it is available at:

http://localhost:1338/api/docs

## Contribution Guide

### Before committing

Run the pre-commit checks before committing changes:

```shell
npm run pre-commit
```

### Test Structure

#### File Placement

Place each test file next to the class it tests. Use the class name followed by `.test.ts`: for example, `AuthController.ts` is tested in `AuthController.test.ts`.

#### File Contents

For E2E tests, nest `describe` suites by **path → HTTP method → status code**. Split nested paths into separate suites where appropriate. Use UPPERCASE HTTP method names and the status code alone as the status suite title. The individual test title describes the behavior without a status-code prefix:

```ts
describe('/system', (): void => {
  describe('/version', (): void => {
    describe('GET', (): void => {
      describe('200', (): void => {
        test('version without authentication', async (): Promise<void> => {
          // when
          const result = await fetch();

          // then
          assert.equal(result, { message: 'okay' });
        });
      });
    });
  });
});
```

For unit tests, nest `describe` suites by **class → method → aspect**. The individual test title describes a specific case within that aspect:

```ts
describe('ExampleService', (): void => {
  describe('parse', (): void => {
    test('rejects an empty string', (): void => {
      // given
      await database.addDocument();

      // when
      const result = await fetch();

      // then
      assert.equal(result, { message: 'okay' });
    });
  });
});
```

Each test covers one aspect and is declared explicitly. Do not generate tests using loops. Use descriptive test names without repeating information already provided by the surrounding suites.

Divide each test into these phases: `// given`, `// when` and `// then`. Separate consecutive phases with exactly one blank line before the next phase comment. Do not add a blank line between a phase comment and its code.

##### `// given`

Prepare the input and required test data. E2E tests may use public `E2ETestManager` helpers here, including registration, login, and project or room creation. Assertions may verify that the preparation succeeded. Omit this comment when no preparation is needed.

E2E tests must create their own required data in the `given` phase. Tests do not need to clean up application data; do not add data cleanup hooks.

##### `// when`

Perform the operation being tested. In E2E tests, call the API directly with `fetch`; do not hide the tested request behind a manager helper.

##### `// then`

Inspect and assert the results. Reading the response body and validating its schema belong here. Additional read-only API requests or database reads are allowed to verify the effects of the `when` phase, including persisted changes or the absence of changes after a rejected operation. Do not create data or change application state in this phase.

Every test must assume that arbitrary unrelated data already exists in the application, including data left by other tests. Use unique identifiers and scope assertions to the data, users, or resources relevant to the test. Do not assume that global lists are empty or contain only the records created by the current test. Do not depend on data created by another test or on test execution order. The manager registers only the administrator when starting an instance. Shutting down the test instance and removing its temporary directory remain part of suite teardown.

##### Rules for all phases

- Prefer the implementation's DTO classes for typing test data and request bodies so that incompatible DTO changes produce compiler errors in the tests.
- Write request bodies as literals directly in the `fetch` call and use `satisfies`, for example `body: JSON.stringify({ title: 'Updated Project' } satisfies UpdateProjectRequestBodyDto)`.
- For negative tests, use `Omit` for intentionally missing fields and intersections (`&`) for additional fields or, together with `Omit`, deliberately invalid field types.
- Avoid broad types such as `Record<string, unknown>` or type assertions that bypass these checks. Response bodies still require runtime validation, for example with Zod; DTO types alone do not validate JSON.
