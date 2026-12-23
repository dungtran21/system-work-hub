import type { ContextBase } from "./context.js";
export type ApiVersionInfo = {
    apiType: number;
    apiVersion: number;
};
/**
 * Detect the API type and version currently used by Zalo Web,
 * by loading the web page (using the cookie jar of `ctx`) and reading its app config.
 *
 * @returns `null` if it cannot be detected, this function never throws
 */
export declare function fetchApiVersion(ctx: ContextBase): Promise<ApiVersionInfo | null>;
