import type { GiphyGif } from "../models/index.js";
export type SearchGiphyGifResponse = {
    data_list: GiphyGif[];
    has_more: number;
};
export declare const searchGiphyGifFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (keyword: string, offset?: number, limit?: number) => Promise<SearchGiphyGifResponse>;
