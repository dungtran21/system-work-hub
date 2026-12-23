'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');

const getExtraFriendInfoFactory = utils.apiFactory()((api, ctx, utils) => {
    const serviceURL = utils.makeURL(`${api.zpwServiceMap.friend[0]}/api/friend/context/multiget`);
    /**
     * Get extra friend info
     *
     * @param friendID Friend ID or list of friend IDs
     *
     * @throws {ZaloApiError}
     */
    return async function getExtraFriendInfo(friendID) {
        if (!friendID)
            throw new ZaloApiError.ZaloApiError("Missing friend id");
        if (!Array.isArray(friendID))
            friendID = [friendID];
        const params = {
            fids: friendID,
            imei: ctx.imei,
        };
        const encryptedParams = utils.encodeAES(JSON.stringify(params));
        if (!encryptedParams)
            throw new ZaloApiError.ZaloApiError("Failed to encrypt params");
        const response = await utils.request(serviceURL, {
            method: "POST",
            body: new URLSearchParams({
                params: encryptedParams,
            }),
        });
        return utils.resolve(response);
    };
});

exports.getExtraFriendInfoFactory = getExtraFriendInfoFactory;
