---
title: Integration runs and switches
description: See the runs of an app's Integrations and turn an Integration on or off
sidebar:
  order: 100
---

An Integration of an app runs its steps when something happens, such as a
request being approved or a time of day. These methods let a page of the app
show whether an Integration is on, show its run history, and turn it on or off.

To write code that runs inside an Integration, see [Integration](/integration/).

### How a call travels

```
Your code  ->  the Kissflow page around it  ->  Kissflow
```

Your code asks the Kissflow page it runs in, and that page asks Kissflow. Each of
the three stops waiting at its own time, so the code of an error tells you where
a read got stuck:

| Who stopped waiting         | After | `errorCode`                                                  |
| --------------------------- | ----- | ------------------------------------------------------------ |
| Your code                   | 75 s  | `INTEGRATION_HOST_TIMEOUT`: the page around it never answered |
| The page around it          | 60 s  | `INTEGRATION_READ_TIMEOUT`: Kissflow never answered the page  |
| Kissflow                    | 30 s  | `KISSFLOW_ERROR_30081`: one of its own services was too slow  |

The page around your code also refuses a value that cannot be right, before it
reaches Kissflow (`INTEGRATION_INVALID_REQUEST`). The SDK passes values on as you
give them, so a mistake is refused instead of quietly showing more runs than you
asked for.

### Permissions

Calls run as the signed-in user, and Kissflow checks on every call what that
person may do with the Integration:

| Permission    | What it lets the person do                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `ViewRuns`    | List, count and open its runs: when, how long, the status, the record a run was about, each step's name and status, and a plain reason for a failure |
| `ViewRunData` | Also see what went through a run: the trigger's data, each step's input and output, and the error's own text                  |
| `TurnOn`      | Turn it on                                                                                                                   |
| `TurnOff`     | Turn it off                                                                                                                  |

The app's Admins and editors and the Integration's own Admins have all four.
Anyone else, an account admin included, has only what the Integration gives
their app roles, which is nothing until someone sets it.

`Permissions` in an Integration's state holds the ones the signed-in person has.
Use it to decide which buttons and columns to show. Hiding a button protects
nothing by itself: Kissflow refuses a call the person may not make, with
`KISSFLOW_ERROR_00010`.

### List integrations

Lists the app's Integrations that the signed-in person may do something with.
`Data` is empty when there are none.

One call returns up to 200. For more, ask for the next page number until a page
is shorter than `pageSize`: that one is the last. An app has few Integrations, so
page numbers are enough here; its [runs](#list-runs) keep arriving, so those are
paged by cursor.

- A page size over 200 is refused with `KISSFLOW_ERROR_00060`.
- A page size or page number that is not a whole number of at least 1 is refused
  with `INTEGRATION_INVALID_REQUEST`.

##### Parameters

| Parameter          | type   | Description                                |
| ------------------ | ------ | ------------------------------------------ |
| options.pageSize   | Number | A whole number from 1 to 200. Default 200. |
| options.pageNumber | Number | A whole number from 1. Default 1.          |

##### Syntax

```js
const { Data } = await kf.app.listIntegrations();
```

```js
// Every Integration, however many the app has
const pageSize = 200;
const integrations = [];
let pageNumber = 1;
let page;
do {
  page = await kf.app.listIntegrations({ pageSize, pageNumber });
  integrations.push(...page.Data);
  pageNumber += 1;
} while (page.Data.length === pageSize);
```

##### Return

```js
{
  Data: [
    {
      IntegrationId: "Notify_Finance_A00",
      Name: "Notify finance",
      IsActive: true, // false when it is off
      Permissions: ["ViewRuns", "ViewRunData", "TurnOn", "TurnOff"], // only the ones this person has
      LastRunAt: "2026-12-21T08:40:17Z" // null if it never ran; left out for a person without ViewRuns
    }
  ]
}
```

### Get integration

Gets one Integration by its id. Getting it sends no request until you call one
of its methods.

##### Parameters

| Parameter     | type   | Description                                      |
| ------------- | ------ | ------------------------------------------------ |
| integrationId | String | `IntegrationId` from [List integrations](#list-integrations) |

##### Syntax

```js
const integration = kf.app.getIntegration(integrationId);
```

### Get state

Reads whether the Integration is on, when it last ran, and what the signed-in
person may do with it. Someone who may do nothing with it is refused, and so is
an id that is not an Integration of this app (`KISSFLOW_ERROR_00010`).

##### Syntax

```js
const { IsActive, Permissions } = await integration.getState();
```

##### Return

One entry of `Data` from [List integrations](#list-integrations).

### Turn on and turn off

`turnOn` needs the `TurnOn` permission and `turnOff` needs `TurnOff`. Both return
the Integration's state after the change, and asking for the state it is already
in changes nothing.

Off stops only **new** runs:

- Runs that already started, wait or are queued go on.
- Events that arrive while it is off are lost. They are not kept for later.
- A later deploy of the app does not turn it back on.

Both methods take effect at once and **ask the person nothing**. Confirm with them
first, and say what off means.

##### Syntax

```js
const state = await integration.turnOff();
```

##### Return

```js
{ IntegrationId: "Notify_Finance_A00", Name: "Notify finance", IsActive: false, Permissions: ["ViewRuns", "TurnOn", "TurnOff"], LastRunAt: "2026-12-21T08:40:17Z" }
```

A change can take close to a minute, because the Integration's trigger may live in
an outside service. It is never sent twice. If it fails with
`INTEGRATION_SWITCH_OUTCOME_UNKNOWN`, the Integration may be on or off, so read its
state before trying again. `INTEGRATION_SWITCH_NOT_SENT` means that nothing changed.

While one change is under way, another is refused with `KISSFLOW_ERROR_44029`, and
the state is still the old one. Wait a little, then read the state again.

Form, field, gallery and table scripts cannot turn an Integration on or off
(`INTEGRATION_SWITCH_NOT_SENT`): they are stopped after one minute, which can be
before the answer comes. Use a custom page or a custom component.

```js
// askToConfirm is your page's own dialog
async function turnOffAfterAsking(integration) {
  const sure = await askToConfirm(
    "Turn off this Integration? Runs that already started go on. Anything that happens while it is off is not picked up later.",
  );
  if (!sure) return integration.getState();
  try {
    return await integration.turnOff();
  } catch (error) {
    if (error.errorCode !== "INTEGRATION_SWITCH_OUTCOME_UNKNOWN") throw error;
    return integration.getState(); // did it happen?
  }
}
```

### List runs

Reads one page of the Integration's runs, newest first: its run history. Needs
`ViewRuns`, which shows every run of the Integration, whoever or whatever started
it. Runs are kept for 100 days.

Turn pages with the cursors each page returns: pass `NextCursor` back as
`cursor` for older runs, or `PreviousCursor` for newer ones, with the same
filters. Each is `null` at its end of the history. A run that arrives while you
page never repeats or hides a row. A cursor does not expire, so one saved today
still reads on from the same place later, though a run older than 100 days is
gone by then.

Check `NextCursor` before asking for the next page: `cursor: null` is refused, so a
loop cannot start over from the newest page by mistake.

Refused by Kissflow (`KISSFLOW_ERROR_00060`):

- a cursor used with other filters
- an unknown status, or one named twice
- a `createdAfter` that is not earlier than `createdBefore`, or a date without a time
- a page size over 200

Refused by the page around your code (`INTEGRATION_INVALID_REQUEST`):

- an empty `status` list, or an invalid `Date`
- `cursor: null`
- a page size that is not a whole number of at least 1

A status that few runs have is looked for in all of them. When an Integration has
very many runs, that can take too long (`KISSFLOW_ERROR_10290`): add a
`createdAfter`.

##### Parameters

| Parameter             | type               | Description                                                                                           |
| --------------------- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| options.pageSize      | Number             | A whole number from 1 to 200. Default 20.                                                             |
| options.cursor        | String             | `NextCursor` or `PreviousCursor` from an earlier page. Leave it out (not `null`) for the newest page. |
| options.status        | String \| String[] | One status or several, from the table below.                                                          |
| options.createdAfter  | String \| Date     | Runs created at or after this time: a Date, or an ISO date-time (UTC when no offset is given). A date alone (`2026-12-01`) is refused. |
| options.createdBefore | String \| Date     | Runs created before this time, in the same form as `createdAfter`. A date alone is refused.           |

A run, and each step of it, has one of these statuses. Only `Success`, `Failed`
and `Skipped` are over. More may be added, so treat any other status as still in
progress. There is no status for "running": a run keeps the status it had until
it ends or waits.

| Status                      | Meaning                                                                          |
| --------------------------- | -------------------------------------------------------------------------------- |
| `Success`                   | Finished                                                                         |
| `Failed`                    | Stopped at a step that failed                                                    |
| `Skipped`                   | Not run, because its condition was not met. Mostly a step's status                |
| `Queued`, `NotStarted`      | Created, and not over yet                                                        |
| `Delayed`, `Scheduled`      | Waits in a Delay step; then that wait is over and it goes on                     |
| `Awaiting`, `Resumed`       | Waits for an answer to come back; then the answer came and it goes on            |
| `Timeout`                   | The answer it waited for did not come in time                                    |
| `Paused`                    | Stopped between two steps, to go on later                                        |

##### Syntax

```js
const filters = { status: ["Failed", "Timeout"] };
let page = await integration.listRuns(filters);
const runs = [...page.Data];
while (page.NextCursor) {
  page = await integration.listRuns({ ...filters, cursor: page.NextCursor });
  runs.push(...page.Data);
}
```

##### Return

```js
{
  Data: [
    {
      RunId: "Th…",
      Status: "Failed",
      CreatedAt: "2026-12-21T08:40:15Z",
      StartedAt: "2026-12-21T08:40:16Z",
      CompletedAt: "2026-12-21T08:40:17Z", // null until the run is over
      // null unless Status is Failed, and it can be null then too. For a step inside a
      // loop or a branch this names the loop or branch; getRun names the step itself.
      FailedStep: "Send email"
    }
  ],
  NextCursor: "…",
  PreviousCursor: null
}
```

### Count runs

Counts the runs the filters match. Needs `ViewRuns`. Runs that arrive between a
count and the pages you read can make the two differ.

##### Parameters

The same filters as [List runs](#list-runs) (`status`, `createdAfter`,
`createdBefore`), without `pageSize` or `cursor`.

##### Syntax

```js
const startOfToday = new Date();
startOfToday.setHours(0, 0, 0, 0); // midnight where the person is
const { Count } = await integration.countRuns({ status: "Failed", createdAfter: startOfToday });
```

##### Return

```js
{ Count: 42 }
```

### Get run

Reads one run with what started it, the Kissflow record it was about and its
steps. Needs `ViewRuns`. A run this Integration does not have is refused with
`KISSFLOW_ERROR_10288`. `KISSFLOW_ERROR_10289` means that the run is still in the
list but its details are gone, so show what the list says about it.

`Record.Name` is the record's title. An app can build a title from any of the
record's fields, so everyone with `ViewRuns` can see a value the title shows.

`Input`, `Output` and `Message` are there only for a person who also has
`ViewRunData`. They can hold anything that went through the run, so think about
who sees your page before you show them.

##### Parameters

| Parameter | type   | Description                              |
| --------- | ------ | ---------------------------------------- |
| runId     | String | `RunId` from [List runs](#list-runs)     |

##### Syntax

```js
const run = await integration.getRun(runId);
```

##### Return

```js
{
  RunId: "Th…",
  Status: "Failed",
  CreatedAt: "2026-12-21T08:40:15Z",
  StartedAt: "2026-12-21T08:40:16Z",
  CompletedAt: "2026-12-21T08:40:17Z",
  FailedStep: "Send email", // the step itself, also inside a loop or a branch
  Trigger: {
    Name: "Request approved",
    Status: "Success",
    Error: null,
    Output: { … } // only with ViewRunData
  },
  Record: { RecordId: "Pk…", Name: "Laptop for Priya" }, // null when the run was not about a Kissflow record
  Steps: [
    {
      StepId: "Action…",
      ParentStepId: null, // the step this one ran inside, such as a loop
      Name: "Send email",
      Type: "Create",
      Status: "Failed",
      Iteration: null, // which round of a loop this was
      StartedAt: "2026-12-21T08:40:16Z",
      CompletedAt: "2026-12-21T08:40:17Z",
      Error: { // null when it did not fail
        Reason: "AccessRefused",
        HttpStatus: 403, // null when no HTTP status came back
        Message: "…" // only with ViewRunData
      },
      Input: { … }, // only with ViewRunData
      Output: { … } // only with ViewRunData
    }
  ]
}
```

`Reason` says why a step or the trigger failed, without repeating what an outside
service sent. More may be added, so show one you do not know as `Unexpected`.

| Reason               | Meaning                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| `AccessRefused`      | The other side did not accept the connection or its rights (HTTP 401 or 403)  |
| `NotFound`           | What the step asked for is not there (404)                                    |
| `TooManyRequests`    | The other side asked to slow down (429)                                       |
| `RequestRefused`     | It did not accept the request (any other 4xx)                                 |
| `ServiceUnavailable` | It failed (5xx)                                                               |
| `Unexpected`         | Anything else                                                                 |

### Example: a run-history panel

Lists the app's Integrations, shows the failed runs of one, opens a run, and
turns an Integration off. `showList`, `showRuns`, `showRun`, `showNotice` and
`askToConfirm` are your page's own.

```js
async function openPanel() {
  const { Data } = await kf.app.listIntegrations();
  showList(
    Data.map(({ IntegrationId, Name, IsActive, Permissions }) => ({
      id: IntegrationId,
      name: Name,
      isOn: IsActive,
      canSeeRuns: Permissions.includes("ViewRuns"),
      canTurnOff: IsActive && Permissions.includes("TurnOff"),
    })),
  );
}

// Without a cursor: the newest page
async function openFailedRuns(id, cursor) {
  const { Data, NextCursor } = await kf.app.getIntegration(id).listRuns({
    status: "Failed",
    ...(cursor && { cursor }),
  });
  // NextCursor is null on the last page, so only offer "Older" when there is one
  showRuns(Data, NextCursor ? () => openFailedRuns(id, NextCursor) : null);
}

async function openRun(id, runId) {
  const run = await kf.app.getIntegration(id).getRun(runId);
  showRun({
    about: run.Record?.Name,
    failedStep: run.FailedStep,
    steps: run.Steps.map((step) => ({
      name: step.Name,
      status: step.Status,
      reason: step.Error?.Reason,
    })),
  });
}

async function turnOff(id) {
  const sure = await askToConfirm(
    "Turn off this Integration? Runs that already started go on. Anything that happens while it is off is not picked up later.",
  );
  if (!sure) return;
  try {
    await kf.app.getIntegration(id).turnOff();
  } catch (error) {
    showNotice(error.error);
  }
  // Read again, also after an error: the change may have happened
  await openPanel();
}
```

### Errors

Methods reject with `{ isError: true, error, errorCode }`. There is no `message`:
read `error` for the text and `errorCode` to decide what to do. Show the `error`
text for a code you do not handle. Other `KISSFLOW_ERROR_…` codes come from
Kissflow as they are.

**Fix your code**

| errorCode                     | Meaning                                                              |
| ----------------------------- | -------------------------------------------------------------------- |
| `KISSFLOW_ERROR_00060`        | Kissflow refused a filter, page size or cursor                       |
| `INTEGRATION_INVALID_REQUEST` | An id that is not an id, or a value that cannot be sent               |
| `INTEGRATION_NOT_IN_APP`      | Called outside an app                                                |

**Not allowed, or not there**

| errorCode              | Meaning                                                             |
| ---------------------- | ------------------------------------------------------------------- |
| `KISSFLOW_ERROR_00010` | The person may not do this, or the app has no such Integration      |
| `KISSFLOW_ERROR_10288` | The Integration has no such run                                     |
| `KISSFLOW_ERROR_10289` | The run is still in the list, but its details are gone              |

**Try the read again**

| errorCode                         | Meaning                                                                    |
| --------------------------------- | -------------------------------------------------------------------------- |
| `KISSFLOW_ERROR_30081`            | Kissflow was too slow                                                      |
| `KISSFLOW_ERROR_10290`            | Too many runs to look through. Choose a shorter time range first           |
| `INTEGRATION_READ_TIMEOUT`        | No answer from Kissflow reached the page around your code                  |
| `INTEGRATION_HOST_TIMEOUT`        | The page around your code did not answer                                   |
| `INTEGRATION_REQUEST_NOT_SENT`    | The request could not be handed to the page around your code               |
| `INTEGRATION_OFFLINE`             | The user is offline                                                        |
| `INTEGRATION_REQUEST_FAILED`      | A network failure, or one with no code of its own                          |
| `INTEGRATION_UNEXPECTED_RESPONSE` | Kissflow answered with something that cannot be used                       |

**`turnOn` and `turnOff`: read the state before trying again**

| errorCode                            | Meaning                                                             |
| ------------------------------------ | ------------------------------------------------------------------- |
| `INTEGRATION_SWITCH_OUTCOME_UNKNOWN` | Not confirmed: the Integration may be on or off                     |
| `KISSFLOW_ERROR_44029`               | Another change of it is still under way. Wait a little first        |

**`turnOn` and `turnOff`: nothing changed**

| errorCode                     | Meaning                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `INTEGRATION_SWITCH_NOT_SENT` | Not sent, for example because the user is offline or a form script asked for it                            |
| `KISSFLOW_ERROR_04445`        | It could not be switched. Someone with `ViewRunData` gets the reason instead, as it can hold an outside service's own text |

On a Kissflow that does not have these methods yet, a read waits 75 seconds and
then rejects with `INTEGRATION_HOST_TIMEOUT`, and `turnOn` and `turnOff` wait 95
seconds and then reject with `INTEGRATION_SWITCH_OUTCOME_UNKNOWN`.

A script stops when the next one starts on the same form, component or page, and
a call it is waiting for then ends without an answer. A `turnOn` or `turnOff`
that a page event script already sent still happens.
