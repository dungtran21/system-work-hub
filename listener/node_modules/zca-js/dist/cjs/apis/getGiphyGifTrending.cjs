'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');

const getGiphyGifTrendingFactory = utils.apiFactory()((api, ctx, utils) => {
    const serviceURL = utils.makeURL(`${api.zpwServiceMap.sticker[0]}/api/message/giphy/trending`);
    /**
     * Get giphy trending gifs
     *
     * @param offset The offset of the gifs to get
     * @param limit The limit of the gifs to get (I don't see any change when limit)
     *
     * @throws {ZaloApiError}
     */
    return async function getGiphyGifTrending(offset = 0, limit = 10) {
        const params = {
            offset: offset,
            limit: limit,
            imei: ctx.imei,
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

exports.getGiphyGifTrendingFactory = getGiphyGifTrendingFactory;
