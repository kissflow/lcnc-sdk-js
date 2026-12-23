import { BaseSDK, LISTENER_CMDS } from "../core";

import {
	IntegrationError,
	IntegrationRunCount,
	IntegrationRunDetail,
	IntegrationRunFilters,
	IntegrationRunList,
	IntegrationRunListOptions,
	IntegrationState
} from "../types/external";

// A read that the host never answers fails instead of hanging (an older host ignores these commands).
const READ_TIMEOUT_MS = 75_000;
// Turning an Integration on or off can mean a call to an outside service; the host waits up to 80 s for it.
const SWITCH_TIMEOUT_MS = 95_000;
// The services' own defaults, sent explicitly so every host asks for the same page.
const DEFAULT_PAGE_SIZE = 20;
export const LIST_PAGE_SIZE = 200;
export const LIST_PAGE_NUMBER = 1;

function sdkError(errorCode: string, error: string): IntegrationError {
	return { isError: true, error, errorCode };
}

/** How long a read waits for the host, and how it fails. */
export function readOptions(what: string) {
	return {
		timeoutMs: READ_TIMEOUT_MS,
		timeoutError: sdkError("INTEGRATION_HOST_TIMEOUT", `The host did not answer the ${what} request.`),
		sendError: sdkError("INTEGRATION_REQUEST_NOT_SENT", "The request could not be sent to the host.")
	};
}

const SWITCH_OPTIONS = {
	timeoutMs: SWITCH_TIMEOUT_MS,
	timeoutError: sdkError(
		"INTEGRATION_SWITCH_OUTCOME_UNKNOWN",
		"The host did not confirm the change; the Integration may have been turned on or off."
	),
	sendError: sdkError("INTEGRATION_SWITCH_NOT_SENT", "The change could not be sent to the host.")
};

// Only the filters the caller named travel to the host; the host and the platform check their values.
function runFilters(filters?: IntegrationRunFilters): IntegrationRunFilters {
	const named: IntegrationRunFilters = {};
	for (const key of ["status", "createdAfter", "createdBefore"] as const) {
		if (filters?.[key] !== undefined) (named as Record<string, unknown>)[key] = filters[key];
	}
	return named;
}

/**
 * An Integration of the current app: whether it is on, its run history, and turning it on or off.
 *
 * Get one with `kf.app.getIntegration(integrationId)`. Calls run as the signed-in user, and Kissflow
 * checks on every call what that person may do with this Integration (`Permissions` in
 * {@link getState}).
 */
export class Integration extends BaseSDK {
	private integrationId: string;

	constructor(integrationId: string) {
		super();
		this.integrationId = integrationId;
	}

	/**
	 * Read whether the Integration is on, when it last ran, and what the signed-in person may do with
	 * it. Someone who may do nothing with it is refused (`KISSFLOW_ERROR_00010`).
	 * `KISSFLOW_ERROR_30081` means that Kissflow did not answer in time: try again.
	 *
	 * @example
	 * const { IsActive, Permissions } = await kf.app.getIntegration("Notify_Finance_A00").getState();
	 * const canTurnOff = IsActive && Permissions.includes("TurnOff");
	 */
	getState(): Promise<IntegrationState> {
		return this._postMessageBounded(
			LISTENER_CMDS.INTEGRATION_GET_STATE,
			{ integrationId: this.integrationId },
			readOptions("Integration state")
		).promise;
	}

	/**
	 * Read one page of the Integration's runs, newest first: the run history. Needs `ViewRuns`, which
	 * shows every run of the Integration, whoever or whatever started it. Runs are kept for 100 days.
	 *
	 * Turn pages with the cursors a page returns: pass `NextCursor` for older runs or `PreviousCursor`
	 * for newer ones, with the same filters (a cursor used with other filters is refused, so work out a
	 * time such as "7 days ago" once). Each is `null` at its end. A run that arrives while you page never
	 * repeats or hides a row.
	 * `KISSFLOW_ERROR_30081` means that Kissflow did not answer in time: try again.
	 * `KISSFLOW_ERROR_10290` means that there are too many runs to look through, so the same call fails
	 * again: add `createdAfter`, or a later one.
	 *
	 * @param options - pageSize (a whole number from 1 to 200, default 20), cursor, and the filters:
	 * status (one or several), createdAfter, createdBefore
	 *
	 * @example
	 * const failed = await integration.listRuns({ status: "Failed" });
	 * const older = failed.NextCursor
	 * 	? await integration.listRuns({ status: "Failed", cursor: failed.NextCursor })
	 * 	: null;
	 */
	listRuns(options?: IntegrationRunListOptions): Promise<IntegrationRunList> {
		return this._postMessageBounded(
			LISTENER_CMDS.INTEGRATION_LIST_RUNS,
			{
				integrationId: this.integrationId,
				pageSize: options?.pageSize ?? DEFAULT_PAGE_SIZE,
				...(options?.cursor !== undefined && { cursor: options.cursor }),
				...runFilters(options)
			},
			readOptions("Integration runs")
		).promise;
	}

	/**
	 * Count the runs the filters match. Needs `ViewRuns`, like {@link listRuns}.
	 * `KISSFLOW_ERROR_30081` means that Kissflow did not answer in time: try again.
	 * `KISSFLOW_ERROR_10290` means that there are too many runs to look through, so the same call fails
	 * again: add `createdAfter`, or a later one.
	 *
	 * @example
	 * const { Count } = await integration.countRuns({ status: "Failed", createdAfter: startOfToday });
	 */
	countRuns(filters?: IntegrationRunFilters): Promise<IntegrationRunCount> {
		return this._postMessageBounded(
			LISTENER_CMDS.INTEGRATION_COUNT_RUNS,
			{ integrationId: this.integrationId, ...runFilters(filters) },
			readOptions("Integration run count")
		).promise;
	}

	/**
	 * Read one run with what started it, the record it was about and its steps. Needs `ViewRuns`. The
	 * data that went through the run (`Input`, `Output` and the error's `Message`) is left out for someone
	 * without `ViewRunData`.
	 *
	 * `KISSFLOW_ERROR_10288` means that the Integration has no such run, and `KISSFLOW_ERROR_10289` that
	 * the run is still in the list but its details are gone. `KISSFLOW_ERROR_30081` means that Kissflow
	 * did not answer in time: try again.
	 *
	 * @example
	 * const run = await integration.getRun(runId);
	 * const failed = run.Steps.filter((step) => step.Status === "Failed");
	 * // A loop or branch around the failed step is Failed too: take the one no other failed step ran inside
	 * const failedStep = failed.find((step) => !failed.some((other) => other.ParentStepId === step.StepId));
	 * const reason = (failedStep ?? run.Trigger).Error?.Reason;
	 */
	getRun(runId: string): Promise<IntegrationRunDetail> {
		return this._postMessageBounded(
			LISTENER_CMDS.INTEGRATION_GET_RUN,
			{ integrationId: this.integrationId, runId },
			readOptions("Integration run")
		).promise;
	}

	/**
	 * Turn the Integration on, and get its state after that. Needs `TurnOn`. Events that arrived while
	 * it was off are lost: it starts with the next one.
	 *
	 * This takes effect at once and asks the person nothing, so confirm with them first. Never retried:
	 * after `INTEGRATION_SWITCH_OUTCOME_UNKNOWN` it may be on or off, so read {@link getState} before
	 * trying again. `INTEGRATION_SWITCH_NOT_SENT` means nothing changed (for example, the user is
	 * offline, or a form, field, gallery or table script asked, which is stopped after a minute). It can
	 * take close to a minute, because the trigger may live in an outside service; until it is done,
	 * another change is refused with `KISSFLOW_ERROR_44029`, also a second click of the same person.
	 * `KISSFLOW_ERROR_04445` means that it could not be switched; someone with `ViewRunData` gets the
	 * reason instead, with its own code.
	 *
	 * @example
	 * const { IsActive } = await integration.turnOn();
	 */
	turnOn(): Promise<IntegrationState> {
		return this._postMessageBounded(
			LISTENER_CMDS.INTEGRATION_TURN_ON,
			{ integrationId: this.integrationId },
			SWITCH_OPTIONS
		).promise;
	}

	/**
	 * Turn the Integration off, and get its state after that. Needs `TurnOff`.
	 *
	 * Off stops only new runs. Runs that already started, wait or are queued go on. Events that arrive
	 * while it is off are lost, not kept for later. A later deploy of the app does not turn it back on.
	 *
	 * This takes effect at once and asks the person nothing, so confirm with them first. It fails the
	 * same way as {@link turnOn}.
	 *
	 * @example
	 * const { IsActive } = await integration.turnOff();
	 */
	turnOff(): Promise<IntegrationState> {
		return this._postMessageBounded(
			LISTENER_CMDS.INTEGRATION_TURN_OFF,
			{ integrationId: this.integrationId },
			SWITCH_OPTIONS
		).promise;
	}
}
