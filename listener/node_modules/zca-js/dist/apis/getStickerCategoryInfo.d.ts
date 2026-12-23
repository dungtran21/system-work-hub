import type { StickerCategoryInfo } from "../models/index.js";
export type GetStickerCategoryInfoResponse = StickerCategoryInfo;
export declare const getStickerCategoryInfoFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => (categoryId: number) => Promise<StickerCategoryInfo>;
