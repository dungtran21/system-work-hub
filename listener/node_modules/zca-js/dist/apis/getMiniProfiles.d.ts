import { AvatarSize, type ZBusinessPackage } from "../models/index.js";
export declare enum MiniProfileType {
    /** Normal user */
    User = 0,
    /** Official Account */
    OA = 5,
    /** Official Account owned by Zalo, for example: Zalo To-Do, zCloud */
    ZOA = 7
}
export type GetMiniProfilesResponse = {
    [userId: string]: {
        userId: string;
        avatar: string;
        globalId: string;
        type: MiniProfileType;
        bizPkg: ZBusinessPackage;
        oaInfo: null;
        zaloName: string;
    };
};
export declare const getMiniProfilesFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (userId: string | string[], avatarSize?: AvatarSize) => Promise<GetMiniProfilesResponse>;
