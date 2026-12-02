---
title: Get participated items
description: Retrieve items the current user has taken action on
sidebar:
  order: 53
---

Retrieves items the current user has already taken action on.

### Parameters

| Parameters | Type   | Description                                                                          |
| ---------- | ------ | ---------------------------------------------------------------------------------------- |
| options    | Object | Optional. `activityId`, `searchValue`, `pageNumber`, `pageSize`, `payload`.               |

### Payload

`payload` is sent as the request body. Every key is optional.

| Key     | Type   | Description                                                                                          |
| ------- | ------ | ---------------------------------------------------------------------------------------------------- |
| Columns | Array  | The columns to request.                                                                              |
| Filter  | Object | The filter to apply, in the same shape the view builder sends. The key is `Filter`, singular. |
| Sort    | Array  | Sort order, one `{ Id, SortType }` entry per field. `Id` is the field ID and `SortType` is `"ASC"` or `"DESC"`. |

```js
const { items } = await processInstance.getParticipatedItems({ payload: { Sort: [{ Id: "Due_Date", SortType: "DESC" }] } });
```

### Syntax

```js
const { items } = await processInstance.getParticipatedItems();
```
