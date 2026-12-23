'use strict';

require('../models/AutoReply.cjs');
require('../models/Bank.cjs');
require('../models/Board.cjs');
var Enum = require('../models/Enum.cjs');
require('../models/FriendEvent.cjs');
require('../models/Group.cjs');
require('../models/GroupEvent.cjs');
require('../models/Reaction.cjs');
require('../models/Reminder.cjs');
require('../models/ZBusiness.cjs');
var proto = require('../sync/proto.cjs');
var session = require('../sync/session.cjs');
var zproto = require('../sync/zproto.cjs');
var utils = require('../utils.cjs');

const UNLIMITED = 2147483647;
/** Zalo Web never puts more than 30 conversations in one request */
const MAX_QUERIES_PER_REQUEST = 30;
const GID_DECRYPT_CHUNK = 50;
/** `uid` of a mention that targets everyone in the group (@All) */
const MENTION_ALL_UID = "-1";
const partitionOf = (conversation) => `${conversation.convType == proto.SyncConversationType.Group ? "group" : "oneone"}/${conversation.convId}`;
function defaultFrom() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 14);
    return date.getTime();
}
const syncMessagesFactory = utils.apiFactory()((api, ctx) => {
    /**
     * The sync protocol uses "noised" ids, ask Zalo for the real user/group ids
     */
    async function resolveIds(noisedIds) {
        const resolved = new Map();
        for (let i = 0; i < noisedIds.length; i += GID_DECRYPT_CHUNK) {
            const { data: ids } = await api.decryptGlobalID(noisedIds.slice(i, i + GID_DECRYPT_CHUNK));
            for (const [noisedId, id] of Object.entries(ids !== null && ids !== void 0 ? ids : {})) {
                if (id)
                    resolved.set(noisedId, id);
            }
        }
        return resolved;
    }
    /**
     * Sync conversations and messages from the phone, like the "Sync messages" feature of Zalo Web.
     *
     * The phone must be online, and the user may have to confirm the request in the Zalo app.
     * The listener must be started before calling this function.
     *
     * @example
     * api.listener.start();
     * api.listener.once("cipher_key", async () => {
     *     const { conversations } = await api.syncMessages({
     *         onProgress: (progress) => console.log(progress),
     *     });
     *     for (const conversation of conversations) {
     *         console.log(conversation.threadId, conversation.messages.length);
     *     }
     * });
     *
     * @param options sync options (time range, timeouts, progress callback)
     *
     * @throws {ZaloApiError} When the listener is not started, the phone is offline, the request is not
     * confirmed or is rejected on the phone, or the sync data cannot be decrypted
     */
    return async function syncMessages(options = {}) {
        var _a, _b, _c, _d, _e, _f, _g;
        const from = (_a = options.from) !== null && _a !== void 0 ? _a : defaultFrom();
        const zproto$1 = await zproto.loadZProto(ctx);
        // one identity key for the whole sync, one ephemeral key per request (same as Zalo Web)
        const identityKey = zproto$1.generateKeyPair();
        let index = 0;
        const runSession = (request) => {
            var _a, _b, _c;
            return session.runSyncSession(ctx, api.listener, zproto$1, identityKey, Object.assign(Object.assign({}, request), { index: index++, deviceName: (_a = options.deviceName) !== null && _a !== void 0 ? _a : "Chrome - Windows", confirmTimeout: (_b = options.confirmTimeout) !== null && _b !== void 0 ? _b : 120000, batchTimeout: (_c = options.batchTimeout) !== null && _c !== void 0 ? _c : 30000, onDeviceStatus: (status) => { var _a; return (_a = options.onProgress) === null || _a === void 0 ? void 0 : _a.call(options, { type: "device_status", status }); } }));
        };
        const errors = [];
        // ---- conversations ----
        const conversationResult = await runSession({
            type: "conversation",
            priority: session.SyncTaskPriority.High,
            queries: [{ partition: "", from, to: Number.MAX_SAFE_INTEGER, limit: UNLIMITED }],
        });
        errors.push(...conversationResult.errors);
        const protoConversations = new Map();
        for (const chunk of conversationResult.chunks) {
            for (const conversation of proto.decodeConversationChunk(chunk).conversations) {
                protoConversations.set(partitionOf(conversation), conversation);
            }
        }
        (_b = options.onProgress) === null || _b === void 0 ? void 0 : _b.call(options, { type: "conversations", total: protoConversations.size });
        // ---- messages ----
        const protoMessages = new Map();
        if (options.messages !== false) {
            const queries = [...protoConversations.entries()].map(([partition, conversation]) => ({
                partition,
                from,
                to: conversation.lastTs,
                limit: UNLIMITED,
            }));
            let messageCount = 0;
            for (let i = 0; i < queries.length; i += MAX_QUERIES_PER_REQUEST) {
                const messageResult = await runSession({
                    type: "message",
                    priority: session.SyncTaskPriority.Low,
                    queries: queries.slice(i, i + MAX_QUERIES_PER_REQUEST),
                });
                errors.push(...messageResult.errors);
                for (const chunk of messageResult.chunks) {
                    for (const partition of proto.decodeMessageChunk(chunk).partitions) {
                        let messages = protoMessages.get(partition.id);
                        if (!messages)
                            protoMessages.set(partition.id, (messages = new Map()));
                        for (const message of partition.messages) {
                            const key = message.globalId != "0" ? message.globalId : `c${message.clientId}`;
                            if (!messages.has(key))
                                messageCount++;
                            messages.set(key, message);
                        }
                    }
                }
                (_c = options.onProgress) === null || _c === void 0 ? void 0 : _c.call(options, {
                    type: "messages",
                    conversations: Math.min(i + MAX_QUERIES_PER_REQUEST, queries.length),
                    totalConversations: queries.length,
                    messages: messageCount,
                });
            }
        }
        // ---- real ids ----
        const noisedIds = new Set();
        for (const conversation of protoConversations.values())
            noisedIds.add(conversation.convId);
        for (const messages of protoMessages.values()) {
            for (const message of messages.values()) {
                if (message.senderId)
                    noisedIds.add(message.senderId);
                if ((_e = (_d = message.meta) === null || _d === void 0 ? void 0 : _d.quote) === null || _e === void 0 ? void 0 : _e.ownerId)
                    noisedIds.add(message.meta.quote.ownerId);
                for (const mention of (_g = (_f = message.meta) === null || _f === void 0 ? void 0 : _f.mentions) !== null && _g !== void 0 ? _g : []) {
                    if (mention.uid != MENTION_ALL_UID)
                        noisedIds.add(mention.uid);
                }
            }
        }
        const ids = await resolveIds([...noisedIds]);
        // ids inside `meta` are noised too, they keep their noised form when Zalo cannot resolve them
        const resolveMeta = (meta) => {
            var _a;
            return meta && Object.assign(Object.assign({}, meta), { mentions: meta.mentions.map((mention) => { var _a; return (Object.assign(Object.assign({}, mention), { uid: (_a = ids.get(mention.uid)) !== null && _a !== void 0 ? _a : mention.uid })); }), quote: meta.quote && Object.assign(Object.assign({}, meta.quote), { ownerId: (_a = ids.get(meta.quote.ownerId)) !== null && _a !== void 0 ? _a : meta.quote.ownerId }) });
        };
        const conversations = [...protoConversations.entries()].map(([partition, conversation]) => {
            var _a, _b, _c;
            return ({
                threadId: (_a = ids.get(conversation.convId)) !== null && _a !== void 0 ? _a : null,
                type: conversation.convType == proto.SyncConversationType.Group ? Enum.ThreadType.Group : Enum.ThreadType.User,
                lastTs: conversation.lastTs,
                lastMsgId: conversation.lastGlobalId,
                lastCliMsgId: conversation.lastClientId,
                respondedByMe: conversation.respondedByMe,
                partition,
                messages: [...((_c = (_b = protoMessages.get(partition)) === null || _b === void 0 ? void 0 : _b.values()) !== null && _c !== void 0 ? _c : [])]
                    .sort((a, b) => a.timestamp - b.timestamp)
                    .map((message) => {
                    var _a;
                    return ({
                        msgId: message.globalId,
                        cliMsgId: message.clientId,
                        uidFrom: (_a = ids.get(message.senderId)) !== null && _a !== void 0 ? _a : null,
                        ts: message.timestamp,
                        msgType: message.msgType,
                        status: message.msgStatus,
                        content: message.content,
                        meta: resolveMeta(message.meta),
                    });
                }),
            });
        });
        conversations.sort((a, b) => b.lastTs - a.lastTs);
        return { conversations, errors };
    };
});

Object.defineProperty(exports, "SyncDeviceStatus", {
    enumerable: true,
    get: function () { return session.SyncDeviceStatus; }
});
exports.syncMessagesFactory = syncMessagesFactory;
