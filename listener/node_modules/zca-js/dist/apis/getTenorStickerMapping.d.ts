import type { TenorSticker } from "../models/index.js";
export type GetTenorStickerMappingResponse = {
    tenor_sticker_map: Record<string, TenorSticker>;
    expired_time: number;
};
export declare const getTenorStickerMappingFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => () => Promise<GetTenorStickerMappingResponse>;
