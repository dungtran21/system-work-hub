/**
 * Minimal protobuf decoder for the two `SyncChunk` messages used by Zalo's sync v2
 * (`proto.Sync2.Conversation.SyncChunk` and `proto.Sync2.Message.SyncChunk`).
 *
 * 64 bit integers (ids, timestamps bigger than 2^53) are returned as strings.
 */
export declare enum SyncPlatform {
    Unspecified = 0,
    Mobile = 1,
    Web = 2,
    PC = 3,
    System = 4
}
export declare enum SyncConversationType {
    Unspecified = 0,
    OneOne = 1,
    Group = 2
}
export declare enum SyncMessageStatus {
    Unspecified = 0,
    Fail = 1,
    Sending = 2,
    Sent = 3,
    Received = 4,
    Seen = 5
}
export type SyncProtoConversation = {
    /** noised (global) id of the conversation, not the user/group id */
    convId: string;
    convType: SyncConversationType;
    respondedByMe: boolean;
    lastTs: number;
    lastGlobalId: string;
    lastClientId: string;
};
export type SyncProtoConversationChunk = {
    platform: SyncPlatform;
    conversations: SyncProtoConversation[];
};
export type SyncProtoAttach = {
    type?: string;
    extInfo?: string;
    action?: string;
    params?: string;
    title?: string;
    href?: string;
    thumb?: string;
    description?: string;
    catId?: number;
    id?: number;
    childNumber?: number;
    remains?: string;
    zinstantData?: string;
    zinstantMsg?: string;
};
export type SyncProtoMention = {
    uid: string;
    pos: number;
    len: number;
    type: number;
};
export type SyncProtoQuote = {
    attach: string;
    ownerId: string;
    ts: number;
    fromD: string;
    cliMsgId: string;
    globalMsgId: string;
    msg: string;
    cliMsgType: number;
    ttl?: number;
    partialQuote?: string;
};
export type SyncProtoProperties = {
    size?: number;
    color?: number;
    type?: number;
    subType?: number;
    ext?: string;
};
export type SyncProtoMeta = {
    attachs: SyncProtoAttach[];
    mentions: SyncProtoMention[];
    reference?: {
        type: number;
        data: string;
    };
    quote?: SyncProtoQuote;
    property?: SyncProtoProperties;
    ttl?: number;
};
export type SyncProtoMessage = {
    /** noised (global) id of the sender */
    senderId: string;
    clientId: string;
    msgStatus: SyncMessageStatus;
    msgType: number;
    timestamp: number;
    globalId: string;
    content: string;
    meta?: SyncProtoMeta;
};
export type SyncProtoPartition = {
    /** `group/<noisedId>` or `oneone/<noisedId>` */
    id: string;
    messages: SyncProtoMessage[];
};
export type SyncProtoMessageChunk = {
    platform: SyncPlatform;
    partitions: SyncProtoPartition[];
};
export declare function decodeConversationChunk(data: Uint8Array): SyncProtoConversationChunk;
export declare function decodeMessageChunk(data: Uint8Array): SyncProtoMessageChunk;
