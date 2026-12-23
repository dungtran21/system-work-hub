import { GroupMessage } from "../models/index.js";
export type GetCloudMessageOptions = {
    /**
     * `isOld` from the previous response. When `true` the request goes to the old-message
     * storage (`getoldv2`) instead of the recent one (`getrecentv2`) (default: false)
     */
    isOld?: boolean | number;
    /**
     * Ids of the messages you already have for the range being loaded, sent as `msgIds` (default: [])
     */
    localMsgIds?: string[];
    /**
     * Set to `true` for the "send to me" (My Cloud) conversation (default: false)
     */
    isOA?: boolean;
};
export type GetCloudMessageResponse = {
    error: number;
    groupMsgs: GroupMessage[];
    /**
     * Message id to use as the cursor for the next (older) page
     */
    lastMsgId: string;
    minMsgId: string;
    maxMsgId: string;
    msgJumpId: string;
    /**
     * `1` when there are older messages to load, `0` otherwise. Keep paginating only while this is `1`.
     */
    hasMore: number;
    /**
     * `1` when the next (older) page must be requested from the old-message storage, `0` otherwise.
     * Pass it back as `options.isOld` in the next call. It does not tell whether more messages exist.
     */
    isOld: number;
    /**
     * When `1` and `groupMsgs` is empty, stop paginating.
     */
    isFiltered: number;
    isFilteredByPhase: number;
    isFilteredByTimeJoin: number;
    rootMsgId: string | null;
    isRootDel: number;
    tsJoinGroup: number | null;
};
export declare const getCloudMessageFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (groupId: string, lastMsgId?: string, options?: GetCloudMessageOptions) => Promise<GetCloudMessageResponse>;
