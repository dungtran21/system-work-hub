export type GetStickerCategoryiesResponse = {
    dataUrl: string;
    cs: string;
    exCateIds: number[];
    data: unknown[];
};
export declare const getStickerCategoriesFactory: (ctx: import("../context.js").ContextBase, api: import("../apis.js").API) => () => Promise<GetStickerCategoryiesResponse>;
