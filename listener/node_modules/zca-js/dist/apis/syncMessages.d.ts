import { ThreadType } from "../models/index.js";
import { type SyncMessageStatus, type SyncProtoMeta } from "../sync/proto.js";
import { SyncDeviceStatus } from "../sync/session.js";
export { SyncDeviceStatus };
export type SyncProgress = {
    type: "device_status";
    status: SyncDeviceStatus;
} | {
    type: "conversations";
    total: number;
} | {
    type: "messages";
    conversations: number;
    totalConversations: number;
    messages: number;
};
export type SyncMessagesOptions = {
    /**
     * Only sync data newer than this timestamp (milliseconds).
     *
     * @default 14 days ago, at midnight
     */
    from?: number;
    /**
     * Device name shown on the phone
     *
     * @default "Chrome - Windows"
     */
    deviceName?: string;
    /**
     * Set to `false` to only get the conversation list
     *
     * @default true
     */
    messages?: boolean;
    /**
     * How long to wait for the user to confirm the sync on their phone, in milliseconds
     *
     * @default 120000
     */
    confirmTimeout?: number;
    /**
     * How long to wait for the next piece of data once the phone has started sending, in milliseconds
     *
     * @default 30000
     */
    batchTimeout?: number;
    onProgress?: (progress: SyncProgress) => unknown;
};
export type SyncedMessage = {
    /** global message id, `"0"` when the phone does not have one (use `cliMsgId` then) */
    msgId: string;
    cliMsgId: string;
    /** sender id, `null` if Zalo could not resolve it */
    uidFrom: string | null;
    ts: number;
    msgType: number;
    status: SyncMessageStatus;
    /** text of the message, or a JSON string for other message types */
    content: string;
    /** attachments, mentions (`uid` is `"-1"` for @All), quote, ... */
    meta?: SyncProtoMeta;
};
export type SyncedConversation = {
    /** user id or group id, `null` if Zalo could not resolve it */
    threadId: string | null;
    type: ThreadType;
    /** timestamp of the last message */
    lastTs: number;
    /** `"0"` when the phone does not have a global id for the last message */
    lastMsgId: string;
    lastCliMsgId: string;
    respondedByMe: boolean;
    /** id of this conversation in the sync protocol, e.g. `oneone/SI3CK9AF63A7AJAI2BO5GLABA8IAQQ80` */
    partition: string;
    messages: SyncedMessage[];
};
export type SyncMessagesResponse = {
    conversations: SyncedConversation[];
    /** pieces of data that the phone failed to send, the rest of the result is still usable */
    errors: {
        partition: string;
        code: number;
    }[];
};
export declare const syncMessagesFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (options?: SyncMessagesOptions) => Promise<SyncMessagesResponse>;
