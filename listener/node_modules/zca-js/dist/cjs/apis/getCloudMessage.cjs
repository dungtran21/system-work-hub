'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');
require('../models/AutoReply.cjs');
require('../models/Bank.cjs');
require('../models/Board.cjs');
require('../models/Enum.cjs');
require('../models/FriendEvent.cjs');
require('../models/Group.cjs');
require('../models/GroupEvent.cjs');
var Message = require('../models/Message.cjs');
require('../models/Reaction.cjs');
require('../models/Reminder.cjs');
require('../models/ZBusiness.cjs');

/**
 * Value of the `src` param, tells the server why the request is made.
 * Zalo Web also has `RETRY = 2` and `RETRY_API = 4`, unused here since this API does not retry.
 */
const CloudMessageSource = {
    /** first load of the newest messages */
    OVERFLOW: 1,
    /** load older messages from a cursor */
    LOADMORE: 3,
};
const getCloudMessageFactory = utils.apiFactory()((api, ctx, utils) => {
    const recentURL = utils.makeURL(`${api.zpwServiceMap.group_cloud_message[0]}/api/cm/getrecentv2`);
    const oldURL = utils.makeURL(`${api.zpwServiceMap.group_cloud_message[0]}/api/cm/getoldv2`);
    /**
     * Get group messages from Zalo's cloud message service.
     *
     * Each call sends one request and returns one page (up to 50 messages).
     * To get older messages, pass the previous response's `lastMsgId` and `isOld` back in.
     *
     * @example
     * let page = await api.getCloudMessage(groupId);
     * while (page.hasMore) {
     *     const next = await api.getCloudMessage(groupId, page.lastMsgId, { isOld: page.isOld });
     *     if (!next.groupMsgs.length && (next.isFiltered || next.lastMsgId === page.lastMsgId)) break;
     *     page = next;
     * }
     *
     * @param groupId group id
     * @param lastMsgId fetch messages older than this message id (`lastMsgId` from the previous response). Omit to get the latest messages.
     * @param options additional options
     *
     * @throws {ZaloApiError} When something went wrong, with `error.code`
     * - `-69` - Stop retry: the server has nothing more to load for this request, stop paging
     */
    return async function getCloudMessage(groupId, lastMsgId, options) {
        var _a, _b;
        if (!groupId)
            throw new ZaloApiError.ZaloApiError("Missing groupId");
        if (groupId.startsWith("g"))
            groupId = groupId.slice(1);
        const isOld = (_a = options === null || options === void 0 ? void 0 : options.isOld) !== null && _a !== void 0 ? _a : false;
        const params = {
            groupId: groupId,
            globalMsgId: lastMsgId || "0",
            count: 50,
            msgIds: (_b = options === null || options === void 0 ? void 0 : options.localMsgIds) !== null && _b !== void 0 ? _b : [],
            imei: ctx.imei,
        };
        if (options === null || options === void 0 ? void 0 : options.isOA)
            params.isOA = 1;
        params.src = lastMsgId ? CloudMessageSource.LOADMORE : CloudMessageSource.OVERFLOW;
        const encryptedParams = utils.encodeAES(JSON.stringify(params));
        if (!encryptedParams)
            throw new ZaloApiError.ZaloApiError("Failed to encrypt params");
        const response = await utils.request(utils.makeURL(isOld ? oldURL : recentURL, { params: encryptedParams, nretry: 0 }), {
            method: "GET",
        });
        return utils.resolve(response, (result) => {
            var _a;
            let data = result.data;
            if (typeof data === "string") {
                data = JSON.parse(data);
            }
            return Object.assign(Object.assign({}, data), { groupMsgs: ((_a = data.groupMsgs) !== null && _a !== void 0 ? _a : []).map((msg) => new Message.GroupMessage(ctx.uid, msg)) });
        });
    };
});

exports.getCloudMessageFactory = getCloudMessageFactory;
