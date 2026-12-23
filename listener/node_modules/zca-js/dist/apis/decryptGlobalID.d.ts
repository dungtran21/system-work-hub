export type DecryptGlobalIDResponse = {
    data: {
        [globalID: string]: string;
    };
};
export declare const decryptGlobalIDFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (globalID: string | string[]) => Promise<DecryptGlobalIDResponse>;
