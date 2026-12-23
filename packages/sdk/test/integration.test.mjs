// Behaviour of kf.app.listIntegrations() and kf.app.getIntegration(...) against a fake host, over the built ES module.
// Run after `pnpm run build`: node --test test/
import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";

const HOST_ORIGIN = "https://host.example";
const bus = new EventTarget();
const posted = [];
// Anything the SDK's shared message listener throws, captured so a test can assert there was none.
const listenerErrors = [];

// The SDK reads these when the module loads: a parent window to post to, its own origin, and the
// global message listener it registers.
globalThis.location = { origin: "https://app.example" };
// Commands listed here fail to post, the way an uncloneable payload does.
const unsendable = new Set();
globalThis.parent = {
	postMessage: (message) => {
		if (unsendable.has(message.command)) throw new Error("DataCloneError");
		posted.push(message);
	}
};
globalThis.addEventListener = (type, listener) =>
	bus.addEventListener(type, (message) => {
		try {
			listener(message);
		} catch (error) {
			listenerErrors.push(error);
		}
	});

const { default: kf } = await import("../dist/kfsdk.es.js");

function reply(message, resp) {
	bus.dispatchEvent(new MessageEvent("message", { data: { _req: { ...message }, resp }, origin: HOST_ORIGIN }));
}
// Real timers still pending in this process — how a test proves a finished wait left nothing behind.
const pendingTimers = () => process.getActiveResourcesInfo().filter((kind) => kind === "Timeout").length;

const initializing = kf.initialize();
reply(posted.find((m) => m.command === "CC_INITIALIZE"), {
	appId: "App_A00", componentId: "CC1", user: { _id: "Us1" }, account: { _id: "Ac1" }, envDetails: {}
});
await initializing;

beforeEach(() => {
	posted.length = 0;
	listenerErrors.length = 0;
	unsendable.clear();
});
afterEach(() => {
	mock.timers.reset();
	assert.deepEqual(listenerErrors, [], "the shared message listener must never throw");
});

const INTEGRATION_ID = "Notify_Finance_A00";
const integration = kf.app.getIntegration(INTEGRATION_ID);
const STATE = {
	IntegrationId: INTEGRATION_ID,
	Name: "Notify finance",
	IsActive: true,
	Permissions: ["ViewRuns", "TurnOff"],
	LastRunAt: "2026-12-21T08:40:17Z"
};
const RUN = {
	RunId: "Th1",
	Status: "Failed",
	CreatedAt: "2026-12-21T08:40:15Z",
	StartedAt: "2026-12-21T08:40:16Z",
	CompletedAt: "2026-12-21T08:40:17Z",
	FailedStep: "Send email"
};
const RUN_DETAIL = {
	...RUN,
	Trigger: { Name: "Request approved", Status: "Success", Error: null, Output: { Amount: 10 } },
	Record: null,
	Steps: [
		{
			StepId: "Action1", ParentStepId: null, Name: "Send email", Type: "Create", Status: "Failed", Iteration: null,
			StartedAt: null, CompletedAt: null,
			Error: { Reason: "AccessRefused", HttpStatus: 403, Message: "Mailbox is full" },
			Input: { To: "finance@example.com" }, Output: null
		}
	]
};

const READS = [
	[
		"listIntegrations", "INTEGRATION_LIST", () => kf.app.listIntegrations(),
		{ pageSize: 200, pageNumber: 1 }, { Data: [STATE] }
	],
	["getState", "INTEGRATION_GET_STATE", () => integration.getState(), { integrationId: INTEGRATION_ID }, STATE],
	[
		"listRuns", "INTEGRATION_LIST_RUNS", () => integration.listRuns(),
		{ integrationId: INTEGRATION_ID, pageSize: 20 }, { Data: [RUN], NextCursor: "older", PreviousCursor: null }
	],
	[
		"countRuns", "INTEGRATION_COUNT_RUNS", () => integration.countRuns(),
		{ integrationId: INTEGRATION_ID }, { Count: 42 }
	],
	[
		"getRun", "INTEGRATION_GET_RUN", () => integration.getRun("Th1"),
		{ integrationId: INTEGRATION_ID, runId: "Th1" }, RUN_DETAIL
	]
];
const SWITCHES = [
	[
		"turnOn", "INTEGRATION_TURN_ON", () => integration.turnOn(),
		{ integrationId: INTEGRATION_ID }, { ...STATE, IsActive: true }
	],
	[
		"turnOff", "INTEGRATION_TURN_OFF", () => integration.turnOff(),
		{ integrationId: INTEGRATION_ID }, { ...STATE, IsActive: false }
	]
];

test("getIntegration sends nothing until a method is called", () => {
	kf.app.getIntegration(INTEGRATION_ID);
	assert.equal(posted.length, 0);
});

for (const [name, command, call, args, answer] of [...READS, ...SWITCHES]) {
	test(`${name} sends one ${command} and resolves with the host's answer as it is`, async () => {
		const before = pendingTimers();
		const pending = call();
		assert.equal(posted.length, 1);
		const { _id, ...sent } = posted[0];
		assert.ok(_id);
		// The exact message: no app or account id travels with it, because the host uses its own.
		assert.deepEqual(sent, { command, ...args });
		reply(posted[0], answer);
		assert.deepEqual(await pending, answer);
		assert.equal(pendingTimers(), before, "the wait was released with the answer");
	});

	test(`${name} rejects with the host's error and code`, async () => {
		const refused = { isError: true, error: "You do not have permission", errorCode: "KISSFLOW_ERROR_00010" };
		const pending = call();
		reply(posted[0], refused);
		await assert.rejects(pending, refused);
		assert.equal(posted.length, 1, "never sent again");
	});
}

test("a one-key answer stays whole: an empty list, and a count of nothing", async () => {
	const list = kf.app.listIntegrations();
	reply(posted[0], { Data: [] });
	assert.deepEqual(await list, { Data: [] });

	const count = integration.countRuns();
	reply(posted[1], { Count: 0 });
	assert.deepEqual(await count, { Count: 0 });
});

test("fields Kissflow adds later reach the caller", async () => {
	const state = { ...STATE, Permissions: ["Rerun"], Folder: { _id: "F1" } };
	const pending = integration.getState();
	reply(posted[0], state);
	assert.deepEqual(await pending, state);
});

test("listIntegrations sends the page it is given, and nothing else", async () => {
	const pending = kf.app.listIntegrations({ pageSize: 50, pageNumber: 3, status: "On" });
	const { _id, ...sent } = posted[0];
	assert.deepEqual(sent, { command: "INTEGRATION_LIST", pageSize: 50, pageNumber: 3 });
	reply(posted[0], { Data: [] });
	assert.deepEqual(await pending, { Data: [] });

	const partial = kf.app.listIntegrations({ pageNumber: 2 });
	assert.equal(posted[1].pageSize, 200);
	assert.equal(posted[1].pageNumber, 2);
	reply(posted[1], { Data: [STATE] });
	assert.deepEqual(await partial, { Data: [STATE] });
});

test("a page the host refuses reaches it as given", async () => {
	const refused = { isError: true, error: "Invalid page size or page number", errorCode: "INTEGRATION_INVALID_REQUEST" };
	const pending = kf.app.listIntegrations({ pageSize: 0, pageNumber: 1.5 });
	assert.equal(posted[0].pageSize, 0);
	assert.equal(posted[0].pageNumber, 1.5);
	reply(posted[0], refused);
	await assert.rejects(pending, refused);
});

test("a run whose details are gone, and a read Kissflow did not answer in time, keep their codes", async () => {
	for (const errorCode of ["KISSFLOW_ERROR_10289", "KISSFLOW_ERROR_30081"]) {
		posted.length = 0;
		const refused = { isError: true, error: "Not available", errorCode };
		const pending = integration.getRun("Th1");
		reply(posted[0], refused);
		await assert.rejects(pending, refused);
		assert.equal(posted.length, 1);
	}
});

test("listRuns sends the page size, cursor and only the filters it is given", async () => {
	const after = new Date("2026-12-01T00:00:00Z");
	const pending = integration.listRuns({
		pageSize: 200,
		cursor: "older",
		status: ["Failed", "Timeout"],
		createdAfter: after,
		stage: "Live",
		createdBy: "Us1"
	});
	const { _id, ...sent } = posted[0];
	assert.deepEqual(sent, {
		command: "INTEGRATION_LIST_RUNS",
		integrationId: INTEGRATION_ID,
		pageSize: 200,
		cursor: "older",
		status: ["Failed", "Timeout"],
		createdAfter: after
	});
	reply(posted[0], { Data: [], NextCursor: null, PreviousCursor: "newer" });
	assert.deepEqual(await pending, { Data: [], NextCursor: null, PreviousCursor: "newer" });
});

test("countRuns sends only the filters", async () => {
	const pending = integration.countRuns({ status: "Failed", createdBefore: "2026-12-03T00:00:00Z", pageSize: 5, cursor: "c1" });
	const { _id, ...sent } = posted[0];
	assert.deepEqual(sent, {
		command: "INTEGRATION_COUNT_RUNS",
		integrationId: INTEGRATION_ID,
		status: "Failed",
		createdBefore: "2026-12-03T00:00:00Z"
	});
	reply(posted[0], { Count: 3 });
	assert.deepEqual(await pending, { Count: 3 });
});

test("values the host refuses reach it as given, so the SDK never widens the request", async () => {
	const invalidDate = new Date("not a date");
	const refused = { isError: true, error: "Invalid run history request", errorCode: "INTEGRATION_INVALID_REQUEST" };
	const list = integration.listRuns({ pageSize: 0, cursor: null, status: [], createdBefore: invalidDate });
	assert.equal(posted[0].pageSize, 0);
	assert.equal(posted[0].cursor, null);
	assert.deepEqual(posted[0].status, []);
	assert.equal(posted[0].createdBefore, invalidDate);
	reply(posted[0], refused);
	await assert.rejects(list, refused);

	const count = integration.countRuns({ status: null });
	assert.equal(posted[1].status, null);
	reply(posted[1], refused);
	await assert.rejects(count, refused);
});

test("a read the host never answers fails at 75 s, and its late reply is ignored", async () => {
	mock.timers.enable({ apis: ["setTimeout"] });
	for (const [, , call, , answer] of READS) {
		posted.length = 0;
		let settled = false;
		const pending = call().finally(() => {
			settled = true;
		});
		mock.timers.tick(74_999);
		await Promise.resolve();
		assert.equal(settled, false);
		mock.timers.tick(1);
		await assert.rejects(pending, { isError: true, errorCode: "INTEGRATION_HOST_TIMEOUT" });
		reply(posted[0], answer);
		assert.equal(posted.length, 1);
	}
});

test("a switch waits 95 s, longer than a read, then says the outcome is unknown and is never sent again", async () => {
	mock.timers.enable({ apis: ["setTimeout"] });
	for (const [, , call, , answer] of SWITCHES) {
		posted.length = 0;
		let settled = false;
		const pending = call().finally(() => {
			settled = true;
		});
		mock.timers.tick(94_999);
		await Promise.resolve();
		assert.equal(settled, false);
		mock.timers.tick(1);
		await assert.rejects(pending, { isError: true, errorCode: "INTEGRATION_SWITCH_OUTCOME_UNKNOWN" });
		reply(posted[0], answer);
		mock.timers.tick(300_000);
		assert.equal(posted.length, 1);
	}
});

test("a request that cannot be posted reports not sent, and nothing is left waiting", async () => {
	const before = pendingTimers();
	for (const [, command] of [...READS, ...SWITCHES]) unsendable.add(command);
	for (const [, , call] of READS) await assert.rejects(call(), { errorCode: "INTEGRATION_REQUEST_NOT_SENT" });
	for (const [, , call] of SWITCHES) await assert.rejects(call(), { errorCode: "INTEGRATION_SWITCH_NOT_SENT" });
	assert.equal(pendingTimers(), before);
});

test("two switches asked for at once each get their own answer", async () => {
	const on = integration.turnOn();
	const off = kf.app.getIntegration("Other_A00").turnOff();
	const [first, second] = posted;
	assert.equal(second.integrationId, "Other_A00");
	reply(second, { ...STATE, IntegrationId: "Other_A00", IsActive: false });
	reply(first, { ...STATE, IsActive: true });
	assert.equal((await on).IsActive, true);
	assert.equal((await off).IntegrationId, "Other_A00");
});
