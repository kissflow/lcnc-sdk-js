// ============================================
// Shared Base Types
// ============================================

export type QueryResponse = {
    items: any[];
    total: number;
    page?: number;
    pageSize?: number;
};

export type BaseQueryOptions = {
    searchValue?: string;
    pageNumber?: number;
    pageSize?: number;
};

export type PayloadSortItem = {
    Id: string;
    SortType: "ASC" | "DESC";
};

export type PayloadOptions = {
    Columns?: any[];
    Filter?: any;
    Sort?: PayloadSortItem[];
    FilterParam?: any;
};

export type ProcessPayloadOptions = {
    Columns?: any[];
    Filter?: any;
    Sort?: PayloadSortItem[];
};

// ============================================
// Core Types
// ============================================

export type userObject = {
    _id: string;
    Name: string;
    Email: string;
    /** @deprecated Use AppRoles instead. */
    Role: string;
    AppRoles: rolesObject[];
};

export type rolesObject = {
    _id: string;
    Name: string;
};

export type accountObject = {
    _id: string;
};

export type environmentObject = {
    isMobile: boolean;
};

export type BoardItem = {
    _id: string;
    _view_id: string;
};

export type DataformItem = {
    _id: string;
    _view_id?: string;
};

export type ProcessItem = {
    _id: string;
    _activity_instance_id: string;
};

// ============================================
// Form Field Value Types
// ============================================

// The value shape a Geolocation field is stored/read as across the platform
// (native forms and custom forms alike) — Latitude/Longitude are stringified
// on save, matching the native Geolocation field's saved representation.
export type GeolocationValue = {
    Address?: string;
    Latitude: string;
    Longitude: string;
    City?: string;
    State?: string;
    Country?: string;
    ZipCode?: string;
    Area?: string;
    PlaceId?: string;
};

// ============================================
// Process Types
// ============================================

export type ProcessMyItemsOptions = BaseQueryOptions & {
    status?:
        | "draft"
        | "inprogress"
        | "completed"
        | "withdrawn"
        | "rejected"
        | "all";
    payload?: ProcessPayloadOptions;
};

export type ProcessMyTasksOptions = BaseQueryOptions & {
    activityId?: string;
    payload?: ProcessPayloadOptions;
};

export type ProcessParticipatedOptions = BaseQueryOptions & {
    activityId?: string;
    payload?: ProcessPayloadOptions;
};

export type ProcessAdminOptions = BaseQueryOptions & {
    payload?: ProcessPayloadOptions;
};

export type ProcessQueryResponse = QueryResponse;

export type ProcessGetItemOptions = {
    instanceId: string;
    activityInstanceId: string;
};

export type ProcessCreateItemOptions = {
    data?: object;
};

export type ProcessUpdateItemOptions = {
    instanceId: string;
    activityInstanceId: string;
    data: object;
};

export type ProcessDeleteItemOptions = {
    instanceId: string;
};

export type ProcessGetAdminItemOptions = {
    instanceId: string;
};

export type ProcessUpdateAdminItemOptions = {
    instanceId: string;
    data: object;
};

export type ProcessSubmitItemOptions = {
    instanceId: string;
    activityInstanceId: string;
    comment?: string;
};

export type ProcessRejectItemOptions = {
    instanceId: string;
    activityInstanceId: string;
    comment: string;
};

export type ProcessWithdrawItemOptions = {
    instanceId: string;
    comment?: string;
};

export type ProcessSendbackItemOptions = {
    instanceId: string;
    activityInstanceId: string;
    stepId: string;
    comment: string;
};

export type ProcessReassignItemOptions = {
    instanceId: string;
    activityInstanceId: string;
    reassignTo: object;
    comment: string;
    reassignType?: "initiator" | "approver" | "admin";
    reassignedFrom?: object[];
};

export type ProcessGetReassigneesOptions = {
    instanceId: string;
    activityInstanceId: string;
    pageNumber?: number;
    pageSize?: number;
    query?: string;
};

export type ProcessRestartItemOptions = {
    instanceId: string;
    activityInstanceId: string;
};

export type ProcessDiscardItemOptions = {
    instanceId: string;
};

export type ProcessFieldOptions = BaseQueryOptions & {
    instanceId: string;
    activityInstanceId: string;
    fieldId: string;
    /** Skip the server-side model lookup by supplying the field's type directly. */
    fieldType?: string;
    tableId?: string;
    tableRowId?: string;
};

export type ProcessAttachmentFile = {
    id: string;
    name: string;
    key: string;
    size?: number;
    fileExtension?: string;
};

export type ProcessParseAttachmentOptions = {
    instanceId: string; // form.instanceId (process record id)
    activityInstanceId: string;
    fieldId: string;
    file: ProcessAttachmentFile;
};

export type ProcessAttachmentParseResult = {
    appliedFields: string[]; // field IDs auto-filled into the form store
    suggestedBy: string; // name of the parsed file
};

export type FetchOptions = {
    method?: string;
    body?: string | object;
    headers?: object;
};

// ============================================
// Dataform Types
// ============================================

export type DataformQueryOptions = BaseQueryOptions & {
    viewId?: string;
    payload?: PayloadOptions;
};

export type DataformQueryResponse = QueryResponse;

// ============================================
// Report Types
// ============================================

export type ReportFlowType = "Form" | "Process" | "Case";

// The request body of a report read. Only FilterParam is read: it sets the report's open parameters, each named with
// a leading $ and sent as text ({ "$status": "Completed" }). Any other key is ignored.
export type ReportPayload = {
    FilterParam?: Record<string, string | string[] | object>;
};

export type ReportQueryOptions = {
    pageNumber?: number;
    pageSize?: number;
    payload?: ReportPayload;
};

export type ReportCountOptions = {
    payload?: ReportPayload;
};

// A field of a tabular report. The report service may add keys such as Type.
export type ReportField = {
    Id: string;
    Name: string;
    [key: string]: any;
};

// Which of these keys come back depends on the report's type: a chart has Columns and Values (and Rows with a
// series), a card has FieldMapping and Values (its Data is empty when nothing matches), a tabular report has
// Columns, Id and Name, a pivot has Columns, Rows, Values and Formatting. Each Data row is keyed by the Id of its
// Columns, Rows or Values entry.
export type ReportDataResponse = {
    Data: any[];
    Columns?: any[];
    Rows?: any[];
    Values?: any[];
    FieldMapping?: any[];
    Formatting?: any[];
    Id?: string;
    Name?: string;
    [key: string]: any;
};

export type DataformCreateItemOptions = {
    data?: object;
    viewId?: string;
};

export type DataformUpdateItemOptions = {
    itemId: string; // Required: the _id of the item to update
    data: object; // Required: the updated field values
    viewId?: string; // Optional: view ID for view-specific update
};

export type DataformGetItemOptions = {
    itemId: string;
    viewId?: string;
};

export type DataformDeleteItemOptions = {
    itemId: string;
    viewId?: string;
};

export type DataformDiscardItemOptions = {
    viewId?: string;
};

export type DataformSubmitItemOptions = {
    itemId: string;
    data?: object;
    viewId?: string;
};

export type DataformFieldOptions = BaseQueryOptions & {
    instanceId: string;
    fieldId: string;
    /** Skip the server-side model lookup by supplying the field's type directly. */
    fieldType?: string;
    tableId?: string;
    tableRowId?: string;
};

// ============================================
// Board Types
// ============================================

export type BoardGetItemsOptions = BaseQueryOptions & {
    viewId?: string;
    payload?: PayloadOptions;
};

export type BoardQueryResponse = QueryResponse;

export type BoardGetItemOptions = {
    instanceId: string;
    viewId?: string;
};

export type BoardCreateItemOptions = {
    data?: object;
};

export type BoardUpdateItemOptions = {
    instanceId: string; // Required: the _id of the item to update
    data: object; // Required: the updated field values
};

export type BoardDeleteItemOptions = {
    instanceId: string; // Required: the _id of the item to delete
};

export type BoardSubmitItemOptions = {
    instanceId: string;
    comment?: string;
};

export type BoardDiscardItemOptions = {
    instanceId: string;
};

export type BoardFieldOptions = BaseQueryOptions & {
    instanceId: string;
    fieldId: string;
    /** Skip the server-side model lookup by supplying the field's type directly. */
    fieldType?: string;
    tableId?: string;
    tableRowId?: string;
};

/** The terminal states a Custom Function run ends in, plus the two it passes through. */
export type RunStatus = "Queued" | "Running" | "Success" | "Failed" | "TimedOut";

/**
 * What a Custom Function run looks like from the SDK.
 *
 * An Interactive function resolves with the terminal envelope directly. A
 * Background function resolves with `Queued` and only `RunId`; fetch the rest
 * with `getFunctionRun`, or wait for it with `onFunctionRunComplete`.
 */
export type RunEnvelope = {
	RunId: string;
	Status: RunStatus;
	/** Whatever the function returned. Only constrained when its output contract names properties. */
	Result?: unknown;
	Error?: { Code?: string; Message: string };
};

/**
 * How a Custom Function call fails: `error` is the message text and `errorCode` either the platform
 * code (`KISSFLOW_ERROR_…`) or a `FUNCTION_…` code, including `FUNCTION_HOST_TIMEOUT`,
 * `FUNCTION_REQUEST_NOT_SENT`, `FUNCTION_RUN_OUTCOME_UNKNOWN` (a run may have started),
 * `FUNCTION_RUN_NOT_SENT` (no run started), `FUNCTION_HOST_UNSUPPORTED`, `FUNCTION_WATCH_INVALID_EVENT`
 * and `FUNCTION_OBSERVATION_STOPPED`. The list may grow; fall back to `error` for an unknown code.
 */
export type RunWatchError = { isError: true; error?: string; errorCode?: string };

// ============================================
// Custom Agent Types
// ============================================

export type AgentInputDataType = "Text" | "Number" | "Boolean" | "Attachment";

export type AgentOutputDataType = "string" | "number" | "boolean";

export type AgentInputField = {
    Key: string;
    Name: string;
    DataType: AgentInputDataType;
    Required: boolean;
    Description?: string;
};

export type AgentOutputField = {
    Key: string;
    Name: string;
    DataType: AgentOutputDataType;
    Description?: string;
};

/**
 * A file for an `Attachment` input: exactly one of `Key` (a Kissflow attachment) or `Url` (https).
 * A file from `openFilePicker` or `uploadFile` has lowercase keys: pass
 * `{ Key: file.key, FileName: file.name, Size: file.size }`.
 */
export type AgentAttachmentValue =
    | { Key: string; Url?: never; FileName: string; Size?: number; ContentType?: string }
    | { Url: string; Key?: never; FileName: string; Size?: number; ContentType?: string };

export type AgentInputValue = string | number | boolean | AgentAttachmentValue;

/** The Agent's published invocation contract. */
export type AgentContract = {
    AgentId: string;
    Definition: {
        Name: string;
        Description?: string;
        Icon?: Record<string, unknown>;
        Inputs: AgentInputField[];
        Outputs: AgentOutputField[];
        MaxOutputItems: number;
    };
    Readiness: {
        Ready: boolean;
        Issues: Array<{ Code: string; Path: string; Message: string }>;
    };
};

export type AgentExecuteOptions = {
    /** Values keyed by input `Key`, as declared in the contract. */
    inputData: Record<string, AgentInputValue>;
};

/** More statuses may be added; treat any status other than `Completed` or `Failed` as still in progress. */
export type AgentExecutionStatus = "Queued" | "NotStarted" | "Running" | "Completed" | "Failed" | (string & {});

/** What `execute` resolves with once the run is accepted, before it has finished. */
export type AgentExecutionAccepted = {
    ExecutionId: string;
    Status: AgentExecutionStatus;
};

export type AgentExecution = {
    ExecutionId: string;
    Status: AgentExecutionStatus;
    /** `"Draft"` for a test run from the Agent editor; more stages may be added. */
    Stage?: "Live" | "Draft" | (string & {});
    /** Present on `Completed`: one row per item, keyed by output `Key`. */
    Output?: { items: Array<Record<string, string | number | boolean>> };
    /** Present on `Failed`. */
    Error?: { Code: string; Retryable: boolean; Details?: unknown };
    Warnings?: Array<Record<string, unknown>>;
    CreatedAt?: string;
    StartedAt?: string;
    CompletedAt?: string;
    /** Who started the run. */
    CreatedBy?: { _id: string; Name?: string; Kind?: string };
};

/**
 * What an Agent's run history may be narrowed by. Every filter is optional; with none, every run the
 * caller may read is included, test runs from the Agent editor (`Stage: "Draft"`) among them.
 */
export type AgentRunFilters = {
    /** One status, or several: `["Queued", "NotStarted", "Running"]` is every run still in progress. An empty list is refused. */
    status?: AgentExecutionStatus | AgentExecutionStatus[];
    /** `"Live"` for the app's own runs only, `"Draft"` for test runs from the Agent editor only. */
    stage?: "Live" | "Draft";
    /** Runs created at or after this time (an ISO date-time; UTC when no offset is given, or a Date). */
    createdAfter?: string | Date;
    /** Runs created before this time (an ISO date-time; UTC when no offset is given, or a Date). */
    createdBefore?: string | Date;
    /** The user id of the person who started the run. People who are not the App's developers only ever see their own. */
    createdBy?: string;
};

export type AgentExecutionListOptions = AgentRunFilters & {
    /** A whole number from 1 to 200; default 20. */
    pageSize?: number;
    /** `NextCursor` or `PreviousCursor` of an earlier page, with the same filters; leave it out for the newest page. */
    cursor?: string;
};

/**
 * One page of an Agent's runs, newest first. `NextCursor` reads older runs and `PreviousCursor` newer ones; each is
 * `null` at its end of the history.
 */
export type AgentExecutionList = {
    Data: AgentExecution[];
    NextCursor: string | null;
    PreviousCursor: string | null;
};

/** How many runs the filters match. */
export type AgentExecutionCount = {
    Count: number;
};

/**
 * How an Agent call fails: `error` is the message text and `errorCode` either the platform code
 * (`KISSFLOW_ERROR_…`) or an `AGENT_…` code, including `AGENT_HOST_TIMEOUT`, `AGENT_REQUEST_NOT_SENT`,
 * `AGENT_EXECUTE_OUTCOME_UNKNOWN` (a run may have started), `AGENT_EXECUTE_NOT_SENT` (no run started),
 * `AGENT_HOST_UNSUPPORTED`, `AGENT_WATCH_INVALID_EVENT`, `AGENT_OBSERVATION_STOPPED`, and from the host
 * `AGENT_READ_TIMEOUT` and `AGENT_OFFLINE`. The list may grow; fall back to `error` for an unknown code.
 * There is no `message`: read `error` for the text.
 */
export type AgentError = {
    isError: true;
    error?: string;
    errorCode?: string;
};

// ============================================
// Integration Types
// ============================================

/**
 * What a person may do with an Integration:
 * - `ViewRuns`: list, count and open its runs: when, how long, the status, the record a run was about, each step's
 *   name and status, and a plain reason for a failure.
 * - `ViewRunData`: also see what went through a run: the trigger's data, each step's input and output, and the
 *   error's own text.
 * - `TurnOn` and `TurnOff`: turn it on, turn it off.
 *
 * The App's Admins and editors and the Integration's own Admins have all four. Anyone else, an account admin included,
 * has only what the Integration gives their App roles, which is nothing until an App Admin or editor sets it. Set it in
 * Development: a deploy replaces what Production had. More may be added; ignore one you do not know.
 */
export type IntegrationPermission = "ViewRuns" | "ViewRunData" | "TurnOn" | "TurnOff" | (string & {});

/** Whether an Integration is on, and what the signed-in person may do with it. */
export type IntegrationState = {
    IntegrationId: string;
    Name: string;
    /** `false` means that no new run starts. Runs that already started, wait or are queued still go on. */
    IsActive: boolean;
    /** Only the ones this person has. */
    Permissions: IntegrationPermission[];
    /** When it last ran, `null` if it never did. Left out for a person without `ViewRuns`. */
    LastRunAt?: string | null;
};

export type IntegrationListOptions = {
    /** A whole number from 1 to 200; default 200. */
    pageSize?: number;
    /** A whole number from 1; default 1. */
    pageNumber?: number;
};

/**
 * One page of the app's Integrations that the signed-in person may do something with. A page shorter than `pageSize`
 * is the last one.
 */
export type IntegrationList = {
    Data: IntegrationState[];
};

/**
 * Where a run, or one step of it, is. Only `Success`, `Failed` and `Skipped` are over; treat every other status, and
 * one you do not know, as still in progress. None says "running": a run keeps the status it had until it ends or waits.
 * - `Skipped`: not run, because its condition was not met. Mostly a step's status.
 * - `Queued`, `NotStarted`: created, and not over yet.
 * - `Delayed`: waits in a Delay step. `Scheduled`: that wait is over and the run goes on.
 * - `Awaiting`: waits for an answer to come back. `Resumed`: the answer came and the run goes on. `Timeout`: it did
 *   not come in time; the run goes on once more to record that, and ends as `Failed`.
 * - `Paused`: stopped between two steps, to go on later.
 */
export type IntegrationRunStatus =
    | "Queued"
    | "NotStarted"
    | "Scheduled"
    | "Delayed"
    | "Awaiting"
    | "Resumed"
    | "Paused"
    | "Success"
    | "Skipped"
    | "Failed"
    | "Timeout"
    | (string & {});

/** One run in the run history. */
export type IntegrationRun = {
    RunId: string;
    Status: IntegrationRunStatus;
    CreatedAt: string;
    StartedAt: string | null;
    /** `null` until the run is over: `Success`, `Failed` or `Skipped`. */
    CompletedAt: string | null;
    /**
     * The name of the step that failed, to show to a person: names repeat, for example in a loop. `null` unless the run
     * is `Failed`, and it can be `null` then too. For a step inside a loop or a branch, `listRuns` names the loop or
     * branch and `getRun` the step itself.
     */
    FailedStep: string | null;
};

/** What an Integration's run history may be narrowed by. Every filter is optional. */
export type IntegrationRunFilters = {
    /** One status, or several: `["Failed", "Timeout"]`. An empty list is refused. */
    status?: IntegrationRunStatus | IntegrationRunStatus[];
    /** Runs created at or after this time (an ISO date-time; UTC when no offset is given, or a Date). */
    createdAfter?: string | Date;
    /** Runs created before this time (an ISO date-time; UTC when no offset is given, or a Date). */
    createdBefore?: string | Date;
};

export type IntegrationRunListOptions = IntegrationRunFilters & {
    /** A whole number from 1 to 200; default 20. */
    pageSize?: number;
    /** `NextCursor` or `PreviousCursor` of an earlier page, with the same filters; leave it out for the newest page. */
    cursor?: string;
};

/**
 * One page of an Integration's runs, newest first. `NextCursor` reads older runs and `PreviousCursor` newer ones; each
 * is `null` at its end of the history.
 */
export type IntegrationRunList = {
    Data: IntegrationRun[];
    NextCursor: string | null;
    PreviousCursor: string | null;
};

/** How many runs the filters match. */
export type IntegrationRunCount = {
    Count: number;
};

/**
 * Why a step or the trigger failed, in words that are safe to show:
 * - `AccessRefused`: the other side did not accept the connection or its rights (HTTP 401 or 403).
 * - `NotFound`: what the step asked for is not there (404).
 * - `TooManyRequests`: the other side asked to slow down (429).
 * - `RequestRefused`: it did not accept the request (any other 4xx).
 * - `ServiceUnavailable`: it failed (5xx).
 * - `Unexpected`: anything else.
 *
 * More may be added; show one you do not know as `Unexpected`.
 */
export type IntegrationFailureReason =
    | "AccessRefused"
    | "NotFound"
    | "TooManyRequests"
    | "RequestRefused"
    | "ServiceUnavailable"
    | "Unexpected"
    | (string & {});

export type IntegrationRunFailure = {
    Reason: IntegrationFailureReason;
    /** The HTTP status that came back, `null` when there was none. */
    HttpStatus: number | null;
    /** The error's own text, which can repeat what an outside service sent. Only with `ViewRunData`. */
    Message?: string | null;
};

/** What started a run. */
export type IntegrationRunTrigger = {
    Name: string | null;
    Status: IntegrationRunStatus | null;
    /** `null` when it did not fail. */
    Error: IntegrationRunFailure | null;
    /** The data the run started with. Only with `ViewRunData`. */
    Output?: unknown;
};

/** One step of a run. */
export type IntegrationRunStep = {
    StepId: string;
    /** The step this one ran inside, such as a loop; `null` for a step of the Integration itself. */
    ParentStepId: string | null;
    Name: string | null;
    Type: string | null;
    Status: IntegrationRunStatus | null;
    /** Which round of a loop this was; `null` outside a loop. */
    Iteration: number | null;
    StartedAt: string | null;
    CompletedAt: string | null;
    /** `null` when it did not fail. */
    Error: IntegrationRunFailure | null;
    /** What the step was given. Only with `ViewRunData`. */
    Input?: unknown;
    /** What the step gave back. Only with `ViewRunData`. */
    Output?: unknown;
};

/** One run with what started it and its steps. */
export type IntegrationRunDetail = IntegrationRun & {
    Trigger: IntegrationRunTrigger;
    /**
     * The Kissflow record the run was about; `null` when it was about something else. `Name` is the record's title. An
     * app can build a title from any of the record's fields, so it can show a value from one of them.
     */
    Record: { RecordId: string; Name: string | null } | null;
    Steps: IntegrationRunStep[];
};

/**
 * How an Integration call fails: a plain object, not an `Error` (no `message`, no stack). `error` is the message text and
 * `errorCode` either the platform code (`KISSFLOW_ERROR_…`, such as `KISSFLOW_ERROR_00010`: not allowed,
 * `KISSFLOW_ERROR_30081`: no answer in time, try again, `KISSFLOW_ERROR_10290`: too many runs to look through, add
 * `createdAfter`, `KISSFLOW_ERROR_44029`: another change is under way, or `KISSFLOW_ERROR_04445`: it could not be
 * switched) or an `INTEGRATION_…` code, including `INTEGRATION_HOST_TIMEOUT`, `INTEGRATION_REQUEST_NOT_SENT`,
 * `INTEGRATION_SWITCH_OUTCOME_UNKNOWN` (it may have been turned on or off), `INTEGRATION_SWITCH_NOT_SENT` (nothing
 * changed), and from the host `INTEGRATION_READ_TIMEOUT` and `INTEGRATION_OFFLINE`. The list may grow; fall back to
 * `error` for an unknown code.
 */
export type IntegrationError = {
    isError: true;
    error?: string;
    errorCode?: string;
};
