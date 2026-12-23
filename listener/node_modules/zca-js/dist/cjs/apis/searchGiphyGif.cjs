'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');

const searchGiphyGifFactory = utils.apiFactory()((api, _, utils) => {
    const serviceURL = utils.makeURL(`${api.zpwServiceMap.sticker[0]}/api/message/giphy/search`);
    /**
     * Search giphy gifs
     *
     * @param keyword The keyword to search for
     * @param offset The offset of the gifs to search
     * @param limit The limit of the gifs to search (I don't see any change when limit)
     *
     * @throws {ZaloApiError}
     */
    return async function searchGiphyGif(keyword, offset = 0, limit = 10) {
        const params = {
            keyword: keyword,
            offset: offset,
            limit: limit,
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

exports.searchGiphyGifFactory = searchGiphyGifFactory;
