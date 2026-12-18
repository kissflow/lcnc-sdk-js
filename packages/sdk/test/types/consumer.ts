// Compiled by types.test.mjs: importing the package by name must give real types, not `any`.
import KFSDK from "@kissflow/lowcode-client-sdk";

const initialize: () => any = KFSDK.initialize;
// @ts-expect-error initialize is a method, so this must not type-check
const wrong: number = KFSDK.initialize;

export { initialize, wrong };
