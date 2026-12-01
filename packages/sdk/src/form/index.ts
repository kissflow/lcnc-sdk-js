import { BaseSDK, LISTENER_CMDS } from "../core";

export class Form extends BaseSDK {
    // The Zustand form store's lookup key — internal only, used to route the
    // store-bound commands below. Never expose this as `instanceId`: that
    // name is reserved for the real record id (see below).
    protected storeId: string;
    private flowId: string;
    type: string;
    // The real record id and (process-only) activity instance id — what a
    // caller means by "instanceId" for REST-style calls like getFieldOptions
    // or parseAttachment, which have nothing to do with the form store.
    instanceId: string;
    activityInstanceId?: string;
    constructor(
        storeId: string,
        flowId: string,
        instanceId: string,
        activityInstanceId?: string
    ) {
        super();
        this.type = "Form";
        this.storeId = storeId;
        this.flowId = flowId;
        this.instanceId = instanceId;
        this.activityInstanceId = activityInstanceId;
    }
    toJSON() {
        return this._postMessageAsync(LISTENER_CMDS.TO_JSON, {
            storeId: this.storeId,
            instanceId: this.instanceId
        });
    }
    getField(fieldId: string) {
        return this._postMessageAsync(LISTENER_CMDS.GET_FORM_FIELD, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            fieldId
        });
    }
    updateField(args: object) {
        return this._postMessageAsync(LISTENER_CMDS.UPDATE_FORM, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            data: args
        });
    }
    getTable(tableId: string): Table<this> {
        return new Table(
            this.storeId,
            this.flowId,
            this.instanceId,
            tableId,
            this.activityInstanceId,
            this
        );
    }
}

/**
 * Form with custom-component-only capabilities.
 *
 * Returned by `initForm()` on the custom-component Board/Dataform/Process
 * accessors. Adds the form-state readers (`getValidationErrors`,
 * `getFormConfiguration`, `getFieldState`), which are not available on the
 * base `Form` exposed via `kf.context` in the Low/No-code (Run Script) SDKs.
 */
export class CustomComponentForm extends Form {
    getValidationErrors() {
        return this._postMessageAsync(
            LISTENER_CMDS.GET_FORM_VALIDATION_ERRORS,
            {
                storeId: this.storeId,
                instanceId: this.instanceId
            }
        );
    }
    getFormConfiguration() {
        return this._postMessageAsync(LISTENER_CMDS.GET_FORM_CONFIGURATION, {
            storeId: this.storeId,
            instanceId: this.instanceId
        });
    }
    getFieldState() {
        return this._postMessageAsync(LISTENER_CMDS.GET_FORM_FIELD_STATE, {
            storeId: this.storeId,
            instanceId: this.instanceId
        });
    }
}

class Table<F extends Form = Form> extends BaseSDK {
    private storeId: string;
    private flowId: string;
    private instanceId: string;
    private tableId: string;
    private activityInstanceId?: string;
    // The form this table came from, handed on to its rows for getParent().
    private parent?: F;

    constructor(
        storeId: string,
        flowId: string,
        instanceId: string,
        tableId: string,
        activityInstanceId?: string,
        parent?: F
    ) {
        super();
        this.tableId = tableId;
        this.storeId = storeId;
        this.flowId = flowId;
        this.instanceId = instanceId;
        this.activityInstanceId = activityInstanceId;
        this.parent = parent;
    }

    // list of obj of rows
    toJSON() {
        return this._postMessageAsync(LISTENER_CMDS.TO_JSON, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId
        });
    }

    getSelectedRows() {
        return this._postMessageAsync(LISTENER_CMDS.GET_SELECTED_TABLE_ROWS, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId
        });
    }

    getRows(): Promise<TableForm<F>[]> {
        // list of TableForm class
        return this._postMessageAsync(
            LISTENER_CMDS.GET_TABLE_ROWS,
            {
                storeId: this.storeId,
                instanceId: this.instanceId,
                tableId: this.tableId
            },
            true, // has callBack
            (data) => {
                return data.map(
                    (row: { id: string }) =>
                        new TableForm(
                            this.storeId,
                            this.flowId,
                            this.instanceId,
                            this.tableId,
                            row.id,
                            this.activityInstanceId,
                            this.parent
                        )
                );
            }
        );
    }

    getRow(rowId: string): TableForm<F> {
        return new TableForm(
            this.storeId,
            this.flowId,
            this.instanceId,
            this.tableId,
            rowId,
            this.activityInstanceId,
            this.parent
        );
    }

    addRow(rowObject: object) {
        return this._postMessageAsync(LISTENER_CMDS.ADD_TABLE_ROW, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rowObject
        });
    }

    addRows(rows: object[]) {
        return this._postMessageAsync(LISTENER_CMDS.ADD_TABLE_ROWS, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rows
        });
    }

    deleteRow(rowId: string) {
        return this._postMessageAsync(LISTENER_CMDS.DELETE_TABLE_ROW, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rows: [rowId]
        });
    }

    deleteRows(rows: string[]) {
        return this._postMessageAsync(LISTENER_CMDS.DELETE_TABLE_ROW, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rows
        });
    }
}

export class TableForm<F extends Form = Form> extends BaseSDK {
    private storeId: string;
    private flowId: string;
    private instanceId: string;
    private tableId: string;
    private rowId: string;
    private activityInstanceId?: string;
    // The form this row's table came from. Absent when the row is the Run Script
    // context itself (lowcode.ts / nocode.ts), which has no form object to hand on.
    private parent?: F;
    type: string;

    constructor(
        storeId: string,
        flowId: string,
        instanceId: string,
        tableId: string,
        rowId: string,
        activityInstanceId?: string,
        parent?: F
    ) {
        super();
        this.storeId = storeId;
        this.flowId = flowId;
        this.instanceId = instanceId;
        this.type = "TabelForm";
        this.tableId = tableId;
        this.rowId = rowId;
        this.activityInstanceId = activityInstanceId;
        this.parent = parent;
    }

    getParent(): F {
        if (this.parent) return this.parent;
        return new Form(
            this.storeId,
            this.flowId,
            this.instanceId,
            this.activityInstanceId
        ) as F;
    }

    toJSON() {
        return this._postMessageAsync(LISTENER_CMDS.TO_JSON, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rowId: this.rowId
        });
    }

    getField(fieldId: string) {
        return this._postMessageAsync(LISTENER_CMDS.GET_FORM_FIELD, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rowId: this.rowId,
            fieldId
        });
    }

    updateField(args: object) {
        return this._postMessageAsync(LISTENER_CMDS.UPDATE_FORM, {
            storeId: this.storeId,
            instanceId: this.instanceId,
            tableId: this.tableId,
            rowId: this.rowId,
            data: args
        });
    }
}
