'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');

const getStickerCategoryInfoFactory = utils.apiFactory()((api, _, utils) => {
    const serviceURL = utils.makeURL(`${api.zpwServiceMap.sticker[0]}/api/message/sticker/category/detail`);
    /**
     * Get sticker category info
     *
     * @param categoryId Category ID
     *
     * @throws {ZaloApiError}
     */
    return async function getStickerCategoryInfo(categoryId) {
        const params = {
            cid: categoryId,
        };
        const encryptedParams = utils.encodeAES(JSON.stringify(params));
        if (!encryptedParams)
            throw new ZaloApiError.ZaloApiError("Failed to encrypt params");
        const response = await utils.request(utils.makeURL(serviceURL, { params: encryptedParams }), {
            method: "GET",
        });
        return utils.resolve(response);
    };
});

exports.getStickerCategoryInfoFactory = getStickerCategoryInfoFactory;
