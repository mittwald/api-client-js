# mittwald API JavaScript client

This package contains a (mostly auto-generated) JavaScript client for the
mittwald API.

## License

Copyright (c) 2023 Mittwald CM Service GmbH & Co. KG and contributors

This project (and all NPM packages) therein is licensed under the MIT License;
see the [LICENSE](../../LICENSE) file for details.

## Table of contents

- [Installing](#installing)
- [Usage](#usage)
  - [Using the v3-next client](#using-the-v3-next-client)
  - [Setting request parameters](#setting-request-parameters)
    - [Path parameters](#path-parameters)
    - [Headers, query parameters and request body](#headers-query-parameters-and-request-body)
    - [Date and time values](#date-and-time-values)
- [Example](#example)
- [Usage in React](#usage-in-react)
  - [Installation](#installation)
  - [Setup](#setup)
  - [Usage](#usage-1)
  - [Example](#example-1)
- [Deprecated operations](#deprecated-operations)
- [Experimental operations](#experimental-operations)
- [API documentation](#api-documentation)
- [Accessing the underlying Axios instance](#accessing-the-underlying-axios-instance)
  - [Adding custom HTTP headers](#adding-custom-http-headers)
  - [Intercepting requests or responses](#intercepting-requests-or-responses)
- [Usage with TypeScript](#usage-with-typescript)
  - [Importing types](#importing-types)
- [Migrating from package version V2 to V3](#migrating-from-package-version-v2-to-v3)

## Installing

You can install this package from the regular NPM registry:

```shell
yarn add @mittwald/api-client
```

## Usage

Import the client:

```typescript
import { MittwaldAPIV2Client } from "@mittwald/api-client";
```

To create a client instance you can use one of the following factory method for
different types of authentication:

1. `MittwaldAPIClient.newUnauthenticated()`
2. `MittwaldAPIClient.newWithToken(apiToken: string)` (recommended)
3. `MittwaldAPIClient.newWithCredentials(email: string, password: string)` (does
   actually perform a login in the background and thus returns a promise)

Have a look at our [API introduction][api-getting-started] for more information
on how to obtain an API token and how to get started with the API.

### Using the v3-next client

The default import path exposes the v2 client. To use the production `v3-next`
client, import it from the `@mittwald/api-client/v3-next` subpath:

```typescript
import { MittwaldAPIClient } from "@mittwald/api-client/v3-next";

const mittwaldApi = MittwaldAPIClient.newWithToken("your-access-token");
```

The React client is available from the matching React subpath:

```typescript
import { MittwaldAPIClientReact } from "@mittwald/api-client/v3-next/react";
```

TypeScript request and response types are exported through the
`MittwaldAPIV3Next` namespace:

```typescript
import { MittwaldAPIV3Next } from "@mittwald/api-client/v3-next";
```

This uses the published, non-development `v3-next` client. The package does not
expose a `@mittwald/api-client/v3-next-dev` import path; the `v3-next-dev`
OpenAPI spec is only used for generating development builds.

### Setting request parameters

API requests may require these type of parameters:

- path parameters
- headers
- query parameters
- request body

#### Path parameters

Path parameters are variable parts of a URL path. They are typically used to
point to a specific resource within a collection, such as a project identified
by ID. A URL can have several path parameters, each denoted with curly braces
`{ }`.

```
/v2/projects/{projectId}
```

Path parameters **are required** and must be directly defined inside the request
object.

```javascript
// Setting the projectId path parameters
const project = await mittwaldApi.project.getProject({
  projectId: "p-xxxxx",
});
```

#### Headers, query parameters and request body

Depending on the operation, you must configure additional parameters, such as
`queryParameters` (URL query parameters), `headers` (HTTP headers), and `data`
(request body).

The operations and their parameters are documented in the
[API documentation](https://developer.mittwald.de/reference/v2/).

When using TypeScript all parameter schemas are reflected by the request type,
so you will get compile errors, when a request does not match the schema.

```javascript
const response = await mittwaldApi.category.operation({
  // path parameters
  pathParameter1: "param1",
  pathParameter2: "param2",
  // parameters in header
  headers: {
    "x-header": "header",
  },
  // query parameters
  queryParameters: {
    queryParameter1: "queryParam1",
    queryParameter2: "queryParam2",
  },
  // JSON object in request body
  data: {
    data1: "data1",
    data2: "data2",
  },
});
```

#### Date and time values

Wherever the API expects a date and time (an ISO 8601 string in the API
documentation), you can either pass that string yourself or simply pass a
JavaScript `Date`. `Date` values are converted to ISO 8601 before the request is
sent – in the request body (at any nesting depth), in query parameters, path
parameters and headers.

```typescript
await mittwaldApi.contract.terminateContractItem({
  contractId: "contract-id",
  contractItemId: "contract-item-id",
  data: {
    terminationTargetDate: new Date("2024-12-10"),
  },
});
```

Note that this applies to `date-time` values only. Date-only values
(`YYYY-MM-DD`) still have to be passed as a string, and responses always contain
strings, never `Date` objects.

## Example

```typescript
import { MittwaldAPIV2Client } from "@mittwald/api-client";

const mittwaldApi = MittwaldAPIClient.newWithToken("your-access-token");

const projects = await mittwaldApi.project.listProjects();
```

## Usage in React

This package also provides a client aligned to be used in React components. It
uses
[`@mittwald/react-use-promise`](https://www.npmjs.com/package/@mittwald/react-use-promise)
to encapsulate the asynchronous API functions into AsyncResources. More details
about how to use AsyncResources see the
[package documentation](https://www.npmjs.com/package/@mittwald/react-use-promise#terminology).

### Installation

To use the React client you have to install the additional
`@mittwald/react-use-promise` package:

```shell
yarn add @mittwald/react-use-promise
```

### Setup

To create a React client instance, you first need an instance of the regular
(promise-based) client. Then you can use the `.fromBaseClient(api)` method to
build the React client.

```javascript
const api = MittwaldAPIV2Client.newUnauthenticated();
const apiReact = MittwaldAPIV2ClientReact.fromBaseClient(api);
```

### Usage

The React client has an equivalent for every GET method of the regular client.
The methods returning an AsyncResource that can be used to get the API
responses.

If the response is not OK (status 200), an `ApiClientError` will be thrown.
Errors can be handled by using error-boundaries. See the
[error handling section](https://www.npmjs.com/package/@mittwald/react-use-promise#error-handling)
for more details.

### Example

```javascript jsx
import { MittwaldAPIV2Client } from "@mittwald/api-client";
import { MittwaldAPIV2ClientReact } from "@mittwald/api-client/react";

const api = MittwaldAPIV2Client.newUnauthenticated();
const apiReact = MittwaldAPIV2ClientReact.fromBaseClient(api);

const ProjectsList = () => {
  // apiReact.project.listProjects() returns an AsyncResource that can be "used"
  const projects = apiReact.project.listProjects().use({
    autoRefresh: {
      seconds: 30,
    },
  });

  return (
    <ul>
      {projects.map((p) => (
        <li key={p.id}>{p.description}</li>
      ))}
    </ul>
  );
};
```

## Deprecated operations

Operations that are deprecated in the API are marked with `@deprecated`, so your
editor flags them. At runtime, the client warns once per operation when you call
one: in Node.js as a `DeprecationWarning` (silenced by `--no-deprecation`), in
browsers with `console.warn`. The client also picks up the `Deprecation`
([RFC 9745](https://www.rfc-editor.org/rfc/rfc9745)) and `Sunset`
([RFC 8594](https://www.rfc-editor.org/rfc/rfc8594)) response headers.

Pass `onDeprecation` to any factory method to handle this yourself. The handler
is called on every call of a deprecated operation; wrap it in
`Commons.oncePerOperation` to get one call per operation:

```typescript
import { Commons, MittwaldAPIClient } from "@mittwald/api-client";

const mittwaldApi = MittwaldAPIClient.newWithToken("your-access-token", {
  onDeprecation: Commons.oncePerOperation((event) => {
    logger.warn("Deprecated mittwald API operation", event);
  }),
});

// Or silence the warnings completely
const quietApi = MittwaldAPIClient.newWithToken("your-access-token", {
  onDeprecation: () => {},
});
```

The event contains `operationId`, `method`, `path`, `source` (`"spec"` or
`"response-header"`) and, when the API sends them, the `deprecation` and
`sunset` dates. Errors thrown by the handler never affect the request.

## Experimental operations

The v2 client also contains the API's experimental operations (paths under
`/experimental-v2/`). They are marked with `@experimental` and may change or be
removed without notice. At runtime, the client warns once per operation when you
call one: in Node.js as an `ExperimentalWarning`, in browsers with
`console.warn`.

Pass `onExperimental` to any factory method to handle this yourself. Like
`onDeprecation`, it is called on every call and can be wrapped in
`Commons.oncePerOperation`:

```typescript
const mittwaldApi = MittwaldAPIClient.newWithToken("your-access-token", {
  // I know these operations are experimental
  onExperimental: () => {},
});
```

The event contains `operationId`, `method` and `path`. Errors thrown by the
handler never affect the request.

## API documentation

The API documentation can be found at
[https://api.mittwald.de/v2/docs/](https://api.mittwald.de/v2/docs/). You can
find the operation ID on the right side of each operation.

## Accessing the underlying Axios instance

The client uses the popular [Axios HTTP client](https://axios-http.com) under
the hood. You may access the Axios instance with the clients `axios` property.

### Adding custom HTTP headers

To add custom HTTP headers to all requests you can use Axios' `defaults.headers`
property:

```typescript
client.axios.defaults.headers["User-Agent"] = `your-tool/v1.2.3`;
```

### Intercepting requests or responses

To intercept requests or responses you can use
[Axios' interceptors](https://axios-http.com/docs/interceptors).

[pkg-auth]:
  https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages
[api-getting-started]: https://developer.mittwald.de/docs/v2/api/intro

## Usage with TypeScript

All response and request types can be imported from the `MittwaldAPIV2`
namespace.

### Referencing request/response types

```typescript
import { MittwaldAPIV2 } from "@mittwald/api-client";

type ProjectData = MittwaldAPIV2.Operations.ProjectGetProject.ResponseData;

// Reference "non-200" response type
type ProjectNotFoundData =
  MittwaldAPIV2.Operations.ProjectGetProject.ResponseData<404>;

type CreateProjectData =
  MittwaldAPIV2.Operations.ProjectCreateProject.RequestData;
```

## Migrating from package version V2 to V3

**This instruction considers migrating from _package_ version V2 to V3, which
has a breaking change in the call signature of request calls. The API itself has
not changed and is still at version 2.**

Path parameters are a primary component of the request and thus should not be
"hidden" in the request config object. In V3 the API of the request
configuration object has changed, and you have to set the path parameters
directly in the root level of the request object.

```javascript
// V2
mittwaldApi.project.getProject({
  pathParameters: {
    projectId: "p-xxxxx",
  },
});

// V3
mittwaldApi.project.getProject({
  projectId: "p-xxxxx",
});
```
