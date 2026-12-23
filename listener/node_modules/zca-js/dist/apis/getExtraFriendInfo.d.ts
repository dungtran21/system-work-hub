export type GetExtraFriendInfoResponse = {
    [friendID: string]: {
        purpose: string;
        role: string[];
    };
};
export declare const getExtraFriendInfoFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (friendID: string | string[]) => Promise<GetExtraFriendInfoResponse>;
