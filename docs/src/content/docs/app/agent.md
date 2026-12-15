---
title: Custom Agent
description: Run an app's Custom Agents and read their results
sidebar:
  order: 99
---

A Custom Agent is an AI agent that belongs to an app. It takes the inputs you
declare (text, numbers, true/false values, one file) and returns structured
output items. Calls run as the signed-in user, against the Agent's published
definition.

Get an Agent instance using `getAgent` from the app's interface. Getting the
instance sends no request.

##### Parameters

| Parameter | type   |
| --------- | ------ |
| agentId   | String |

##### Syntax

```js
const agent = kf.app.getAgent(agentId);
```

### Get contract

Reads the Agent's published inputs, outputs and readiness.

##### Syntax

```js
const contract = await agent.getContract();
```

##### Return

```js
{
  AgentId: "AgXXXXXXXXXX",
  Definition: {
    Name: "Request summariser",
    Inputs: [
      { Key: "request", Name: "Request", DataType: "Text", Required: true },
      { Key: "amount", Name: "Amount", DataType: "Number", Required: true }
    ],
    Outputs: [
      { Key: "summary", Name: "Summary", DataType: "string" },
      { Key: "needs_review", Name: "Needs review", DataType: "boolean" }
    ],
    MaxOutputItems: 1
  },
  Readiness: { Ready: true, Issues: [] }
}
```

### Execute

Starts a run. It resolves as soon as the run is accepted, not when it
finishes: use `onExecutionComplete` or `getExecution` for the result.

##### Parameters

| Parameter         | type   | Description                                        |
| ----------------- | ------ | -------------------------------------------------- |
| options.inputData | Object | Values keyed by the input `Key`s in the contract.  |

An `Attachment` input takes one file: `{ Key, FileName, Size? }` for a Kissflow
attachment, or `{ Url, FileName }` for an `https` URL. A file from
`kf.client.openFilePicker` or `uploadFile` has lowercase keys, so map it; passing
it as it is fails with a validation error.

```js
const file = await kf.client.uploadFile(fileInput.files[0]);
await agent.execute({
  inputData: { invoice: { Key: file.key, FileName: file.name, Size: file.size } },
});
```

##### Syntax

```js
const { ExecutionId, Status } = await agent.execute({
  inputData: { request: "Two standing desks for the design team", amount: 54000 },
});
```

`execute` is never retried. If it fails with `AGENT_EXECUTE_OUTCOME_UNKNOWN`,
the run may still have started; `AGENT_EXECUTE_NOT_SENT` means it did not. After
`AGENT_EXECUTE_OUTCOME_UNKNOWN`, tell the user the request may still be in
progress instead of starting another run; it shows up in `listExecutions` once
the Agent service has it:

```js
// A few minutes early, because this device's clock may be ahead of the server's
const since = new Date(Date.now() - 5 * 60 * 1000); // captured just before execute()
// …execute() failed with AGENT_EXECUTE_OUTCOME_UNKNOWN: did the run start?
const { Data } = await agent.listExecutions({ createdBy: kf.user._id, createdAfter: since, pageSize: 5 });
```

The list can include runs you started a little earlier, so check `CreatedAt`. An
empty list does not prove that the run never started, so don't start another one
automatically.

### Get execution

Reads a run's current state. `Output.items` is present once the run is
`Completed`, `Error` once it is `Failed`. More statuses may be added, so treat
any status other than `Completed` or `Failed` as still in progress. People who
are not the app's developers can read only their own runs.

##### Syntax

```js
const execution = await agent.getExecution(executionId);
```

##### Return

```js
{
  ExecutionId: "…",
  Status: "Completed", // Queued | NotStarted | Running | Completed | Failed
  Stage: "Live", // Live | Draft (a test run from the Agent editor)
  Output: { items: [{ summary: "Two standing desks for the design team.", needs_review: true }] },
  CreatedAt: "…", StartedAt: "…", CompletedAt: "…",
  CreatedBy: { _id: "…", Name: "…", Kind: "User" } // who started it; Kind is the kind of account (User for a person)
}
```

### List executions

Reads one page of the Agent's runs, newest first: its run history. The app's
developers (Admin or Edit) see every person's runs, including test runs from
the Agent editor (`Stage: "Draft"`); anyone else sees only their own runs. Runs
are kept for 100 days. Each run has the fields `getExecution` returns,
`Stage` and `CreatedBy` (who started it) included; inputs and a step-by-step
trace are not.

Turn pages with the cursors each page returns: pass `NextCursor` back as
`cursor` for older runs, or `PreviousCursor` for newer ones, with the same
filters. Each is `null` at its end of the history. A run that arrives while you
page never repeats or hides a row. A cursor used with other filters, an unknown
status, a repeated status, a `createdAfter` not earlier than `createdBefore`, a
date without a time, or a page size over 200 is refused with
`KISSFLOW_ERROR_00060`. An empty `status` list, an invalid `Date`, a
page size that is not a whole number of at least 1, and `cursor: null` are
refused before they are sent (`AGENT_INVALID_REQUEST`). Check `NextCursor` before
asking for the next page. A cursor
does not expire, so one saved today still reads on from the same place later,
though a run older than 100 days is gone by then. On a Kissflow host too old for
run history, `listExecutions` and `countExecutions` wait 75 seconds and then
reject with `AGENT_HOST_TIMEOUT`.

##### Parameters

| Parameter             | type             | Description                                                                                     |
| --------------------- | ---------------- | ----------------------------------------------------------------------------------------------- |
| options.pageSize      | Number           | A whole number from 1 to 200. Default 20.                                                       |
| options.cursor        | String           | `NextCursor` or `PreviousCursor` from an earlier page. Leave it out (not `null`) for the newest page. |
| options.status        | String \| String[] | One status or several: `Queued`, `NotStarted`, `Running`, `Completed`, `Failed`.             |
| options.stage         | String           | `"Live"` for the app's own runs, `"Draft"` for test runs from the Agent editor. Default: both.  |
| options.createdAfter  | String \| Date  | Runs created at or after this time: a Date, or an ISO date-time (UTC when no offset is given). A date alone (`2026-12-01`) is refused. |
| options.createdBefore | String \| Date  | Runs created before this time, in the same form as `createdAfter`. A date alone is refused.    |
| options.createdBy     | String           | The user id of the person who started the run. Anyone but a developer only sees their own runs; asking for someone else's returns an empty page, not an error. |

##### Syntax

```js
const filters = { status: "Failed", stage: "Live" };
let page = await agent.listExecutions(filters);
const runs = [...page.Data];
while (page.NextCursor) {
  page = await agent.listExecutions({ ...filters, cursor: page.NextCursor });
  runs.push(...page.Data);
}
```

##### Return

```js
{
  Data: [
    { ExecutionId: "…", Status: "Failed", Stage: "Live", Error: { Code: "KISSFLOW_ERROR_20608", Retryable: true }, CreatedAt: "…", CreatedBy: { _id: "…", Name: "…", Kind: "User" } },
    { ExecutionId: "…", Status: "Failed", Stage: "Live", Error: { Code: "KISSFLOW_ERROR_20608", Retryable: false }, CreatedAt: "…", CreatedBy: { _id: "…", Name: "…", Kind: "User" } }
  ],
  NextCursor: "…",
  PreviousCursor: null
}
```

### Count executions

Counts the runs the filters match, under the same rules as `listExecutions`:
the app's developers count every person's runs, anyone else only their own.
Runs that arrive between a count and the pages you read can make the two differ.

##### Parameters

The same filters as [List executions](#list-executions) (`status`, `stage`,
`createdAfter`, `createdBefore`, `createdBy`), without `pageSize` or `cursor`.

##### Syntax

```js
const startOfToday = new Date();
startOfToday.setHours(0, 0, 0, 0); // midnight where the person is
const { Count } = await agent.countExecutions({ status: "Failed", createdAfter: startOfToday });
```

##### Return

```js
{ Count: 12 }
```

### On execution complete

Calls `onComplete` once when the run finishes, with the same object
`getExecution` returns. A `Failed` run is a result, so read `Status`.
`onWatchError` is called instead if observation stops: the host does not
support it, access was refused, or about six minutes passed
(`AGENT_OBSERVATION_STOPPED`; the run may still finish, so read it again
later). Returns a function that stops observing; it never cancels the run.

##### Syntax

```js
const stop = agent.onExecutionComplete(
  ExecutionId,
  (execution) => {
    if (execution.Status === "Completed") show(execution.Output.items);
    else showFailure(execution.Error);
  },
  (error) => warn(error.errorCode),
);

// later, for example when the page unmounts
stop();
```

### Errors

Methods reject (and `onWatchError` receives) `{ isError: true, error, errorCode }`.
There is no `message`: read `error` for the text and `errorCode` to decide what to do.
`errorCode` is a platform code (`KISSFLOW_ERROR_…`) or an `AGENT_…` code, including:
`AGENT_HOST_TIMEOUT`, `AGENT_REQUEST_NOT_SENT`, `AGENT_EXECUTE_OUTCOME_UNKNOWN`,
`AGENT_EXECUTE_NOT_SENT`, `AGENT_HOST_UNSUPPORTED`, `AGENT_WATCH_INVALID_EVENT`,
`AGENT_OBSERVATION_STOPPED`, `AGENT_READ_TIMEOUT` (Kissflow did not answer a read in
time; try again), `AGENT_OFFLINE` (a read while the user is offline),
`AGENT_INVALID_REQUEST` (an Agent or run id that is not an id, or a run-history value
that cannot be sent), `KISSFLOW_ERROR_00060` (the Agent service refused a run-history
filter, page size or cursor), `AGENT_NOT_IN_APP`
(called outside an app), `AGENT_WATCH_ID_IN_USE`, `AGENT_UNEXPECTED_RESPONSE` and
`AGENT_REQUEST_FAILED` (a network or unclassified failure). Show the `error` text for
a code you do not handle.

##### Example

The callbacks live as long as the page, component or script that registered
them; stop observing when it goes away.

Form, field, gallery and table scripts are stopped after one minute, and they
and page event scripts also stop when the next script starts on the same form,
component or page. A pending call or observation ends with the script, and
neither callback is called. In those scripts, don't wait for the result: keep
the `ExecutionId` (for example, on the item) and read it later with
`getExecution`, or run the Agent from a custom component or custom page.

```js
const agent = kf.app.getAgent("AgXXXXXXXXXX");
const { ExecutionId } = await agent.execute({
  inputData: { request: "Two standing desks for the design team", amount: 54000 },
});
const stop = agent.onExecutionComplete(
  ExecutionId,
  (execution) => {
    if (execution.Status === "Failed") return showFailure(execution.Error);
    const [result] = execution.Output.items;
    showSummary(result.summary, result.needs_review);
  },
  (error) => showNotice(`Still waiting? Check again later (${error.errorCode}).`),
);
```
