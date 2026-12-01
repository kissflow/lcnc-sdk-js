// A table row's getParent() gives back the form its table came from, over the built ES module.
// Run after `pnpm run build`: node --test test/
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const HOST_ORIGIN = "https://host.example";
const bus = new EventTarget();
const posted = [];

globalThis.location = { origin: "https://app.example" };
globalThis.parent = { postMessage: (message) => posted.push(message) };
globalThis.addEventListener = (type, listener) => bus.addEventListener(type, listener);

const { default: kf } = await import("../dist/kfsdk.es.js");

const reply = (message, resp) =>
	bus.dispatchEvent(new MessageEvent("message", { data: { _req: { ...message }, resp }, origin: HOST_ORIGIN }));
const lastPosted = (command) => posted.filter((m) => m.command === command).at(-1);

const initializing = kf.initialize();
reply(posted.find((m) => m.command === "CC_INITIALIZE"), {
	appId: "App_A00", componentId: "CC1", user: { _id: "Us1" }, account: { _id: "Ac1" }, envDetails: {}
});
await initializing;

beforeEach(() => { posted.length = 0; });

const initDataform = async () => {
	const pending = kf.app.getDataform("Emp_A00").initForm("Pk1");
	reply(lastPosted("DATAFORM_INIT_FORM"), { storeId: "Store1", itemId: "Pk1" });
	return pending;
};

test("getRow(...).getParent() of an initForm() form keeps the form-state readers", async () => {
	const form = await initDataform();
	const parent = form.getTable("T1").getRow("R1").getParent();

	assert.equal(parent, form);
	assert.equal(typeof parent.getValidationErrors, "function");
	assert.equal(typeof parent.getFormConfiguration, "function");
	assert.equal(typeof parent.getFieldState, "function");

	const pending = parent.getValidationErrors();
	const sent = lastPosted("GET_FORM_VALIDATION_ERRORS");
	assert.deepEqual([sent.storeId, sent.instanceId], ["Store1", "Pk1"]);
	// Two keys, so the SDK's one-key reply unwrapping leaves the answer as sent.
	reply(sent, { Name: "Required", Age: "Must be a number" });
	assert.deepEqual(await pending, { Name: "Required", Age: "Must be a number" });
});

test("rows from getRows() also give back the initForm() form", async () => {
	const form = await initDataform();
	const pending = form.getTable("T1").getRows();
	reply(lastPosted("GET_TABLE_ROWS"), [{ id: "R1" }, { id: "R2" }]);
	const rows = await pending;

	assert.equal(rows.length, 2);
	for (const row of rows) assert.equal(row.getParent(), form);
});
