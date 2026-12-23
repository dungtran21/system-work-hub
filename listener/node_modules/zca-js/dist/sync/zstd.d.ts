/**
 * Sync payloads are zstd compressed. `node:zlib` supports zstd from Node.js 22.15 / 23.8 (and in Bun),
 * older runtimes need the optional `fzstd` package.
 */
export declare function zstdDecompress(data: Uint8Array): Promise<Uint8Array>;
