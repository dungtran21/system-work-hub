export type GetExtraGroupInfoResponse = {
    [groupID: string]: {
        purpose: string;
        role: string[];
    };
};
export declare const getExtraGroupInfoFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (groupID: string | string[]) => Promise<GetExtraGroupInfoResponse>;
