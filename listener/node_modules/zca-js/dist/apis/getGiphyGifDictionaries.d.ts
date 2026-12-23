import type { GiphyDictionary } from "../models/index.js";
export type GetGiphyGifDictionariesResponse = {
    data_list: GiphyDictionary[];
    has_more: number;
};
export declare const getGiphyGifDictionariesFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (offset?: number, limit?: number) => Promise<GetGiphyGifDictionariesResponse>;
