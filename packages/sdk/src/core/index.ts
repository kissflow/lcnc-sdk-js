import { nanoid } from "nanoid";

import { LISTENER_CMDS } from "./constants";

export function generateId(prefix = "lcncsdk") {
	return `${prefix}-${nanoid()}`;
}
export const globalInstances = {};
// Ids _postMessageAsync registered, so cleanup only ever removes entries it made.
// Instances register themselves here too, under ids from the same generator
// (see window/NDEFReader), so the key alone cannot tell the two apart.
const pendingRequestIds = new Set<string>();

// Replies that are envelopes in their own right: a single key is still the whole answer.
const ENVELOPE_COMMANDS = new Set([
	LISTENER_CMDS.API,
	LISTENER_CMDS.CUSTOM_FUNCTION_RUN,
	LISTENER_CMDS.CUSTOM_FUNCTION_GET_RUN,
	LISTENER_CMDS.CUSTOM_AGENT_LIST_EXECUTIONS,
	LISTENER_CMDS.CUSTOM_AGENT_COUNT_EXECUTIONS,
	LISTENER_CMDS.INTEGRATION_LIST,
	LISTENER_CMDS.INTEGRATION_LIST_RUNS,
	LISTENER_CMDS.INTEGRATION_COUNT_RUNS
]);

function processResponse(req: object, resp: object) {
	if (
		resp &&
		Object.keys(resp).length === 1 &&
		!ENVELOPE_COMMANDS.has(req.command)
	) {
		let value = Object.values(resp)[0];
		if (value === "undefined") return undefined;
		return value;
	} else {
		return resp;
	}
}

function postMessage(args: any) {
	// console.log("SDK : @postMessage ", args);
	if (globalThis.parent && globalThis.parent !== globalThis) {
		globalThis.parent.postMessage(args, "*");
	} else {
		globalThis.postMessage(args);
	}
}

function onMessage(event) {
	if (event.origin !== globalThis.location.origin) {
		const data = event.data;
		if (data?.isEvent) {
			const { target, eventParams, eventName, eventConfig = {} } = data;
			let targetInstance = globalInstances[target];
			// A handle that stopped listening (or a late event after it settled) has no entry left.
			if (!targetInstance) return;
			targetInstance._dispatchEvent(eventName, eventParams);
			if (eventConfig.once) {
				targetInstance._removeEventListener(eventName);
			}
			return;
		}
		let { _req: req, resp } = data;
		if (req?._id) {
			let targetInstance = globalInstances[req._id];
			// Only _postMessageAsync registers an entry, and only the first reply finds it:
			// a late or duplicate reply, or any reply to a _postMessage command, has none.
			// Dispatching without this check turns those into a TypeError in the one message
			// listener every consumer shares.
			if (targetInstance) {
				targetInstance._dispatchMessageEvents(req, resp);
				if (pendingRequestIds.delete(req._id)) {
					Reflect.deleteProperty(globalInstances, req._id);
				}
			}
		}
	}
}

globalThis.addEventListener("message", onMessage);

export class EventBase {
	#listeners: {
		[key: string]: Function[];
	};

	constructor() {
		this.#listeners = {};
	}

	_addEventListener(eventName: string, callBack: Function) {
		this.#listeners[eventName] = this.#listeners?.[eventName] || [];
		this.#listeners[eventName].push(callBack);
	}

	_removeEventListener(eventName: string, callBack?: any) {
		if (callBack) {
			const listeners = this.#listeners[eventName] || [];
			const index = listeners.indexOf(callBack);
			index > -1 && listeners.splice(index, 1);
			return;
		}
		Reflect.deleteProperty(this.#listeners, eventName);
	}

	_dispatchEvent(eventName: string, eventParams: object) {
		if (Array.isArray(this.#listeners[eventName])) {
			this.#listeners[eventName].forEach((callBack) =>
				callBack(eventParams)
			);
			return true;
		}
		return false;
	}

	_dispatchMessageEvents(req, resp) {
		let target = req._id;
		if (Array.isArray(this.#listeners[target])) {
			this.#listeners[target].forEach((listener: any) => {
				try {
					let processedResp = processResponse(req, resp);
					listener(processedResp)
				} catch (err) {
					console.error("Message callback error: ", err);
				}
			});
			this._removeEventListener(target);
		}
	}
}

export class BaseSDK extends EventBase {
	_postMessageAsync(
		command: string,
		args: any,
		hasCallBack?: boolean,
		callBack?: (data: any) => {}
	): object | string | any {
		return new Promise((resolve, reject) => {
			const _id = generateId(command.toLowerCase());
			postMessage({ _id, command, ...args });

			globalInstances[_id] = this;
			pendingRequestIds.add(_id);

			this._addEventListener(_id, async (data: any) => {
				if (data?.errorMessage || data?.isError) {
					reject(data);
				} else {
					if (hasCallBack && callBack) {
						data = await callBack(data);
					}
					resolve(data);
				}
			});
		});
	}

	/**
	 * Like _postMessageAsync, but settles with `timeoutError` when the host does not reply within
	 * `timeoutMs` (a host that does not know the command fails loudly instead of hanging), with
	 * `sendError` when the message cannot be posted, and can be cancelled. Every path releases the
	 * timer and the reply registration; a reply that arrives afterwards finds no entry and is ignored.
	 * `cancel()` leaves the promise unsettled: the caller that cancels has stopped waiting for it.
	 */
	_postMessageBounded(
		command: string,
		args: object,
		options: { timeoutMs: number; timeoutError: object; sendError: object }
	): { promise: Promise<any>; cancel: () => void } {
		const _id = generateId(command.toLowerCase());
		let timer: ReturnType<typeof setTimeout> | undefined;
		let settled = false;
		const release = () => {
			settled = true;
			clearTimeout(timer);
			this._removeEventListener(_id);
			pendingRequestIds.delete(_id);
			Reflect.deleteProperty(globalInstances, _id);
		};
		const promise = new Promise((resolve, reject) => {
			timer = setTimeout(() => {
				release();
				reject(options.timeoutError);
			}, options.timeoutMs);
			globalInstances[_id] = this;
			pendingRequestIds.add(_id);
			this._addEventListener(_id, (data: any) => {
				release();
				if (data?.errorMessage || data?.isError) reject(data);
				else resolve(data);
			});
			try {
				postMessage({ _id, command, ...args });
			} catch (error) {
				release();
				reject(options.sendError);
			}
		});
		return {
			promise,
			cancel: () => {
				if (!settled) release();
			}
		};
	}

	_postMessage(command: string, args, callBack?) {
		const _id = generateId(command.toLowerCase());
		postMessage({ _id, command, ...args });
		if (callBack) {
			this._addEventListener(args.eventName, callBack);
		}
	}

	_postMessageSync(command: string, args) {
		let intialValue = 0;
		const _id = generateId(command.toLowerCase());

		let data = { _id, command, ...args }

		let atomics = new AtomicsHandler()
		atomics.reset();
		atomics.store(0, intialValue);
		atomics.encodeData(1, data);
		postMessage(atomics.sab);
		atomics.wait(0, intialValue, 10000)
		let decodedData = atomics.decodeData()

		let { _req: req, resp } = decodedData;
		let processedResp = processResponse(req, resp);

		if (processedResp?.isError) {
			throw new Error(`Error: ${JSON.stringify(processedResp, null, 2)}`);
		}

		return processedResp;
	}
}



// single shared array buffer instance for worker
let sharedArrayBufferInstance: SharedArrayBuffer;
class AtomicsHandler {
	sab: SharedArrayBuffer;
	int32Array: Int32Array;

	constructor() {
		sharedArrayBufferInstance = sharedArrayBufferInstance || new SharedArrayBuffer(1024 * 1024); //1mb;
		this.sab = sharedArrayBufferInstance;
		this.int32Array = new Int32Array(this.sab);
	}

	#textEncoder = new TextEncoder();
	#textDecoder = new TextDecoder();

	load(index: number = 0) {
		return Atomics.load(this.int32Array, index);
	}

	store(index: number = 0, data: any) {
		return Atomics.store(this.int32Array, index, data);
	}

	reset() {
		// set the zero in all bytes to reset the previously stored data
		return this.int32Array.fill(0);
	}

	notify(index: number = 0, count: number = 1) {
		// eslint-disable-next-line no-undef
		return Atomics.notify(this.int32Array, index, count);
	}

	wait(index: number, value: number, timeout: number) {
		return Atomics.wait(this.int32Array, index, value, timeout);
	}

	encodeData(index: number = 0, data: object) {
		const replacer = (key, value) => (value === undefined ? 'undefined' : value);
		let string = JSON.stringify(data, replacer);
		let encodedData = this.#textEncoder.encode(string);
		this.int32Array.set(encodedData, index);
		return this.int32Array;
	}

	decodeData() {
		//we can't decode shared typed array directly so we need to create a new view
		let uInt8Array = new Uint8Array(this.int32Array);
		let string = this.#textDecoder
			.decode(uInt8Array)
			.replaceAll(/\x00/g, ""); // to remove null bytes
		return JSON.parse(string);
	}
}

export * from "./constants";
