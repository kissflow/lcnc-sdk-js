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

The app's Admins and editors (the people who may change the app) and the
Integration's own Admins (added on the Integration itself) have all four. Anyone
else, an account admin included, has only what the Integration gives their app
roles, which is nothing until an Admin or editor of the app sets it.

**Give app roles their access in Development, then deploy.** A deploy brings
Development's access along and replaces what Production had. Access given only in
Production is gone after the next deploy.

`Permissions` in an Integration's state holds the ones the signed-in person has.
Use it to decide which buttons and columns to show. Hiding a button protects
nothing by itself: Kissflow refuses a call the person may not make, with
`KISSFLOW_ERROR_00010`.

A field the person may not see is **left out**, not `null`: `LastRunAt` without
`ViewRuns`, and `Input`, `Output` and `Message` without `ViewRunData`. `null` means
that there is nothing to show.

### List Integrations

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

### Get Integration

Gets one Integration by its id. Getting it sends no request until you call one
of its methods.

##### Parameters

| Parameter     | type   | Description                                      |
| ------------- | ------ | ------------------------------------------------ |
| integrationId | String | `IntegrationId` from [List Integrations](#list-integrations) |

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

One entry of `Data` from [List Integrations](#list-integrations).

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

While one change is under way, another is refused with `KISSFLOW_ERROR_44029`, also
when the same person clicks twice, and the state is still the old one. Most changes
are over within a minute. If one breaks off part way, the next is refused for up to
5 minutes after a `turnOn`, and up to 1 minute after a `turnOff`. Read the state
again before you try once more.

Where you call from matters, because a script can be stopped before the answer
comes:

| Where your code runs                                                                                                | Turning on and off                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A [custom component](/build/custom-component/about/) or a [custom app](/build/custom-app/)                          | Works. Use one of these where you can                                                                                    |
| A page event script: code on an event of a page, such as a button's click                                           | Works, but the script stops when the next one starts on the same page or component, [without an answer](#when-a-script-stops) |
| A form, field, gallery or table script                                                                              | Refused (`INTEGRATION_SWITCH_NOT_SENT`), because these scripts are stopped after one minute                              |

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
page never repeats or hides a row.

- **The same filters means the same values.** Work out a time such as "7 days ago"
  once and keep it: worked out again for the next page it is another filter, and
  the cursor is refused. The page size may change from page to page.
- **A cursor does not expire**, so one saved today still reads on from the same
  place later. The runs behind it can be gone by then, as they are kept for 100
  days: an empty page with both cursors `null` means that, so start again without a
  cursor.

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
very many runs, Kissflow stops looking after 20 seconds (`KISSFLOW_ERROR_10290`). The
same read would only fail again, so add a `createdAfter`, or a later one.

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
| `Timeout`                   | The answer it waited for did not come in time. Not over yet: the run goes on once more to record that, and ends as `Failed` |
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
count and the pages you read can make the two differ. Like a list, a count can have
too many runs to look through (`KISSFLOW_ERROR_10290`): add a `createdAfter`, or a
later one.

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

`Input`, `Output` and `Message` are left out for a person without `ViewRunData`.
They can hold anything that went through the run, so think about who sees your page
before you show them.

`FailedStep` is a name, to show to a person. Names repeat, for example in every
round of a loop, so do not look the step up by its name. A loop or a branch with a
failed step in it is `Failed` too, so take the failed step that no other failed step
ran inside:

```js
const failed = run.Steps.filter((step) => step.Status === "Failed");
const failedStep = failed.find(
  (step) => !failed.some((other) => other.ParentStepId === step.StepId),
);
```

A trigger that failed says why in `Trigger.Error`, in the same form as a step's
`Error`.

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

Lists the app's Integrations, shows last week's failed runs of one, opens a run, and
turns an Integration on or off. `showList`, `updateRow`, `showRuns`, `showRun`,
`showNotice` and `askToConfirm` are your page's own.

```js
async function openPanel() {
  try {
    const { Data } = await kf.app.listIntegrations();
    showList(Data.map(toRow));
  } catch (error) {
    showNotice(error.error);
  }
}

function toRow({ IntegrationId, Name, IsActive, Permissions }) {
  return {
    id: IntegrationId,
    name: Name,
    isOn: IsActive,
    canSeeRuns: Permissions.includes("ViewRuns"),
    canTurnOn: !IsActive && Permissions.includes("TurnOn"),
    canTurnOff: IsActive && Permissions.includes("TurnOff"),
  };
}

function openFailedRuns(id) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  // Worked out once: every page has to be asked for with the same filters
  return openRunsPage(id, { status: "Failed", createdAfter: weekAgo });
}

// Without a cursor: the newest page
async function openRunsPage(id, filters, cursor) {
  try {
    const { Data, NextCursor } = await kf.app.getIntegration(id).listRuns({
      ...filters,
      ...(cursor && { cursor }),
    });
    // NextCursor is null on the last page, so only offer "Older" when there is one
    showRuns(Data, NextCursor ? () => openRunsPage(id, filters, NextCursor) : null);
  } catch (error) {
    showNotice(error.error);
  }
}

async function openRun(id, runId) {
  try {
    const run = await kf.app.getIntegration(id).getRun(runId);
    showRun({
      about: run.Record?.Name,
      failedStep: run.FailedStep,
      triggerReason: run.Trigger.Error?.Reason,
      steps: run.Steps.map((step) => ({
        name: step.Name,
        status: step.Status,
        reason: step.Error?.Reason,
      })),
    });
  } catch (error) {
    showNotice(error.error);
  }
}

async function turn(id, on) {
  const sure = await askToConfirm(
    on
      ? "Turn on this Integration? It starts with the next event. Anything that happened while it was off is not picked up."
      : "Turn off this Integration? Runs that already started go on. Anything that happens while it is off is not picked up later.",
  );
  if (!sure) return;
  const integration = kf.app.getIntegration(id);
  try {
    // Both return the new state, so there is no need to read the list again
    updateRow(toRow(on ? await integration.turnOn() : await integration.turnOff()));
  } catch (error) {
    showNotice(error.error);
    try {
      // The change may have happened all the same: show what is true now
      updateRow(toRow(await integration.getState()));
    } catch {
      showNotice("Could not read whether it is on. Open this panel again.");
    }
  }
}
```

### Errors

Methods reject with a plain object, `{ isError: true, error, errorCode }`. It is not
an `Error`: there is no `message` and no stack, and `instanceof Error` is false, so a
general error handler that shows `error.message` shows "undefined". Read `error` for
the text and `errorCode` to decide what to do. Show the `error` text for a code you
do not handle. Other `KISSFLOW_ERROR_…` codes come from Kissflow as they are.

**Change the request: the same one fails again**

| errorCode                     | Meaning                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `KISSFLOW_ERROR_00060`        | Kissflow refused a filter, page size or cursor                                        |
| `KISSFLOW_ERROR_10290`        | Too many runs to look through in 20 seconds. Add a `createdAfter`, or a later one     |
| `INTEGRATION_INVALID_REQUEST` | An id that is not an id, or a value that cannot be sent                                |
| `INTEGRATION_NOT_IN_APP`      | Called outside an app                                                                 |

**Not allowed, or not there**

| errorCode              | Meaning                                                             |
| ---------------------- | ------------------------------------------------------------------- |
| `KISSFLOW_ERROR_00010` | The person may not do this, or the app has no such Integration      |
| `KISSFLOW_ERROR_10288` | The Integration has no such run                                     |
| `KISSFLOW_ERROR_10289` | The run is still in the list, but its details are gone              |

**Read again on your own, three times at most, with a pause between them**

| errorCode                  | Meaning                                                   |
| -------------------------- | --------------------------------------------------------- |
| `KISSFLOW_ERROR_30081`     | Kissflow was too slow                                     |
| `INTEGRATION_READ_TIMEOUT` | No answer from Kissflow reached the page around your code |

**Read again when the person asks for it**

| errorCode                         | Meaning                                              |
| --------------------------------- | ---------------------------------------------------- |
| `INTEGRATION_OFFLINE`             | The user is offline                                  |
| `INTEGRATION_REQUEST_FAILED`      | A network failure, or one with no code of its own    |
| `INTEGRATION_UNEXPECTED_RESPONSE` | Kissflow answered with something that cannot be used |

**Do not read again**

| errorCode                      | Meaning                                                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `INTEGRATION_HOST_TIMEOUT`     | The page around your code did not answer. On a Kissflow without these methods it never will                |
| `INTEGRATION_REQUEST_NOT_SENT` | The request could not be handed to the page around your code                                               |

**`turnOn` and `turnOff`: read the state before trying again**

| errorCode                            | Meaning                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `INTEGRATION_SWITCH_OUTCOME_UNKNOWN` | Not confirmed: the Integration may be on or off                                                              |
| `KISSFLOW_ERROR_44029`               | Another change of it is still under way, perhaps this person's own second click. Mostly over within a minute |

**`turnOn` and `turnOff`: nothing changed**

| errorCode                     | Meaning                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `INTEGRATION_SWITCH_NOT_SENT` | Not sent, for example because the user is offline or a form script asked for it                                                |
| `KISSFLOW_ERROR_04445`        | It could not be switched. A person without `ViewRunData` gets only this. With it, the person gets the reason's own text **and its own code**, which is not listed here, because it can come from an outside service |

On a Kissflow that does not have these methods yet, a read waits 75 seconds and
then rejects with `INTEGRATION_HOST_TIMEOUT`, and `turnOn` and `turnOff` wait 95
seconds and then reject with `INTEGRATION_SWITCH_OUTCOME_UNKNOWN`.

##### When a script stops

A script stops when the next one starts on the same form, component or page. The
call it is waiting for then neither resolves nor rejects, and nothing after its
`await` runs, not even `catch` or `finally`. So a script that shows a spinner cannot
count on hiding it again: let the next script hide it, or call from a custom
component. A `turnOn` or `turnOff` that a page event script already sent still
happens.
