'use strict';

const _5_MINUTES = 5 * 60 * 1000;
class CallbacksMap extends Map {
    /**
     * @param ttl Time to live in milliseconds. Default is 5 minutes.
     */
    set(key, value, ttl = _5_MINUTES) {
        setTimeout(() => {
            this.delete(key);
        }, ttl);
        return super.set(key, value);
    }
}
// Fallback values, used when the API type/version cannot be detected from Zalo Web
const DEFAULT_API_TYPE = 30;
const DEFAULT_API_VERSION = 695;
const createContext = (apiType = DEFAULT_API_TYPE, apiVersion = DEFAULT_API_VERSION) => ({
    API_TYPE: apiType,
    API_VERSION: apiVersion,
    uploadCallbacks: new CallbacksMap(),
    options: {
        selfListen: false,
        checkUpdate: true,
        logging: true,
        polyfill: global.fetch,
    },
    secretKey: null,
});
function isContextSession(ctx) {
    return !!ctx.secretKey;
}
const MAX_MESSAGES_PER_SEND = 50;

exports.DEFAULT_API_TYPE = DEFAULT_API_TYPE;
exports.DEFAULT_API_VERSION = DEFAULT_API_VERSION;
exports.MAX_MESSAGES_PER_SEND = MAX_MESSAGES_PER_SEND;
exports.createContext = createContext;
exports.isContextSession = isContextSession;
