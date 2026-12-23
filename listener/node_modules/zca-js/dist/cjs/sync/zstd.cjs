'use strict';

var zlib = require('node:zlib');
var ZaloApiError = require('../Errors/ZaloApiError.cjs');

/**
 * Sync payloads are zstd compressed. `node:zlib` supports zstd from Node.js 22.15 / 23.8 (and in Bun),
 * older runtimes need the optional `fzstd` package.
 */
async function zstdDecompress(data) {
    const native = zlib.zstdDecompressSync;
    if (typeof native === "function")
        return native(data);
    try {
        const moduleName = "fzstd";
        const fzstd = (await import(moduleName));
        return fzstd.decompress(data);
    }
    catch (_a) {
        throw new ZaloApiError.ZaloApiError("This runtime cannot decompress zstd data. Use Node.js >= 22.15 or install the `fzstd` package.");
    }
}

exports.zstdDecompress = zstdDecompress;
