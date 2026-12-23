export type EncryptGlobalIDResponse = {
    data: {
        [userID: string]: string;
    };
};
export declare const encryptGlobalIDFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (globalID: string | string[]) => Promise<EncryptGlobalIDResponse>;
