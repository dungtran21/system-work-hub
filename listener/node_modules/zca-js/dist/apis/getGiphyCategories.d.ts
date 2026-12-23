import type { GiphyCategory } from "../models/index.js";
export type GetGiphyCategoriesResponse = {
    data_list: GiphyCategory[];
    has_more: number;
};
export declare const getGiphyCategoriesFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (offset?: number, limit?: number) => Promise<GetGiphyCategoriesResponse>;
