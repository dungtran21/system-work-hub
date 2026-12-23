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
export const DEFAULT_API_TYPE = 30;
export const DEFAULT_API_VERSION = 695;
export const createContext = (apiType = DEFAULT_API_TYPE, apiVersion = DEFAULT_API_VERSION) => ({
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
export function isContextSession(ctx) {
    return !!ctx.secretKey;
}
export const MAX_MESSAGES_PER_SEND = 50;
