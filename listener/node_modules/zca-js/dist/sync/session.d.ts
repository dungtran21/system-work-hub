import type { Listener } from "../apis/listen.js";
import type { ContextSession } from "../context.js";
import type { ZProto, ZProtoKeyPair } from "./zproto.js";
/** Status of the device that answers the sync request (the phone) */
export declare enum SyncDeviceStatus {
    Active = 1,
    Idle = 2,
    /** The phone is showing a confirmation prompt to the user */
    WaitingConfirm = 3,
    Confirmed = 4,
    BypassConfirmed = 5,
    UserReject = 6,
    UserCancel = 7,
    Busy = 8,
    LowStorage = 9,
    Logout = 10
}
export declare enum SyncTaskPriority {
    High = 0,
    Low = 2
}
export type SyncRequestType = "conversation" | "message";
export type SyncQuery = {
    partition: string;
    from: number;
    to: number;
    limit: number;
};
/** A piece of data that the phone failed to send */
export type SyncSessionError = {
    partition: string;
    code: number;
};
export type SyncSessionSettings = {
    type: SyncRequestType;
    priority: SyncTaskPriority;
    queries: SyncQuery[];
    /** position of this request in the whole sync, starting from 0 */
    index: number;
    deviceName: string;
    confirmTimeout: number;
    batchTimeout: number;
    onDeviceStatus?: (status: SyncDeviceStatus) => unknown;
};
export type SyncSessionResult = {
    /** decrypted and decompressed (but not yet parsed) chunks */
    chunks: Uint8Array[];
    errors: SyncSessionError[];
};
/**
 * One request to the phone: send it, collect every batch it uploads, then decrypt them.
 *
 * @param ctx session context, used to download the uploaded batches
 * @param listener a started listener, the request and its events go through the websocket
 * @param zproto Zalo's crypto module
 * @param identityKey key pair shared by every request of the same sync
 * @param settings what to ask for, and how long to wait
 *
 * @throws {ZaloApiError} When the request is refused, rejected on the phone, times out or cannot be decrypted
 */
export declare function runSyncSession(ctx: ContextSession, listener: Listener, zproto: ZProto, identityKey: ZProtoKeyPair, settings: SyncSessionSettings): Promise<SyncSessionResult>;
