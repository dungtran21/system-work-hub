'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');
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

exports.MiniProfileType = void 0;
(function (MiniProfileType) {
    /** Normal user */
    MiniProfileType[MiniProfileType["User"] = 0] = "User";
    /** Official Account */
    MiniProfileType[MiniProfileType["OA"] = 5] = "OA";
    /** Official Account owned by Zalo, for example: Zalo To-Do, zCloud */
    MiniProfileType[MiniProfileType["ZOA"] = 7] = "ZOA";
})(exports.MiniProfileType || (exports.MiniProfileType = {}));
const getMiniProfilesFactory = utils.apiFactory()((api, _, utils) => {
    const serviceURL = utils.makeURL(`${api.zpwServiceMap.profile[0]}/api/social/friend/getminiprofiles`);
    /**
     * Get mini profiles for users
     *
     * @param userId User ID or list of user IDs
     * @param avatarSize Size of the avatar to retrieve
     *
     * @throws {ZaloApiError}
     */
    return async function getMiniProfiles(userId, avatarSize = Enum.AvatarSize.Medium) {
        if (!userId)
            throw new ZaloApiError.ZaloApiError("Missing user id");
        if (!Array.isArray(userId))
            userId = [userId];
        const params = {
            friend_ids: userId,
            avatar_size: avatarSize,
            incInvalid: 1,
            srcReq: 5,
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

exports.getMiniProfilesFactory = getMiniProfilesFactory;
