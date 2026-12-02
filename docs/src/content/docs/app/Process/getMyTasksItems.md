---
title: Get my tasks
description: Retrieve the pending tasks assigned to the current user
sidebar:
  order: 52
---

Retrieves the pending tasks assigned to the current user.

### Parameters

| Parameters | Type   | Description                                                                          |
| ---------- | ------ | ---------------------------------------------------------------------------------------- |
| options    | Object | Optional. `activityId` (String) - scope to a specific step; `searchValue`, `pageNumber`, `pageSize`, `payload`. |

### Payload

`payload` is sent as the request body. Every key is optional.

| Key     | Type   | Description                                                                                          |
| ------- | ------ | ---------------------------------------------------------------------------------------------------- |
| Columns | Array  | The columns to request.                                                                              |
| Filter  | Object | The filter to apply, in the same shape the view builder sends. The key is `Filter`, singular. |
| Sort    | Array  | Sort order, one `{ Id, SortType }` entry per field. `Id` is the field ID and `SortType` is `"ASC"` or `"DESC"`. |

```js
const { items } = await processInstance.getMyTasksItems({ payload: { Sort: [{ Id: "Due_Date", SortType: "DESC" }] } });
```

### Syntax

```js
const { items } = await processInstance.getMyTasksItems({ activityId: "Approval_Step" });
```
