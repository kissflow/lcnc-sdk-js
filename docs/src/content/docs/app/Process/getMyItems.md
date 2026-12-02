---
title: Get my items
description: Retrieve the process items initiated by the current user
sidebar:
  order: 51
---

Retrieves the process items initiated by the current user.

### Parameters

| Parameters | Type   | Description                                                                       |
| ---------- | ------ | ------------------------------------------------------------------------------------ |
| options    | Object | Optional. `status` (String, default `"all"`), `searchValue`, `pageNumber`, `pageSize`, `payload`. |

### Payload

`payload` is sent as the request body. Every key is optional.

| Key     | Type   | Description                                                                                          |
| ------- | ------ | ---------------------------------------------------------------------------------------------------- |
| Columns | Array  | The columns to request.                                                                              |
| Filter  | Object | The filter to apply, in the same shape the view builder sends. The key is `Filter`, singular. |
| Sort    | Array  | Sort order, one `{ Id, SortType }` entry per field. `Id` is the field ID and `SortType` is `"ASC"` or `"DESC"`. |

```js
const { items } = await processInstance.getMyItems({ payload: { Sort: [{ Id: "Due_Date", SortType: "DESC" }] } });
```

### Syntax

```js
const { items } = await processInstance.getMyItems({ status: "draft" });
```

### Returns

Returns an object containing an `items` array and the `total` item count.
