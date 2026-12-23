'use strict';

var ZaloApiError = require('../Errors/ZaloApiError.cjs');
var utils = require('../utils.cjs');
var zstd = require('./zstd.cjs');

/** Status of the device that answers the sync request (the phone) */
exports.SyncDeviceStatus = void 0;
(function (SyncDeviceStatus) {
    SyncDeviceStatus[SyncDeviceStatus["Active"] = 1] = "Active";
    SyncDeviceStatus[SyncDeviceStatus["Idle"] = 2] = "Idle";
    /** The phone is showing a confirmation prompt to the user */
    SyncDeviceStatus[SyncDeviceStatus["WaitingConfirm"] = 3] = "WaitingConfirm";
    SyncDeviceStatus[SyncDeviceStatus["Confirmed"] = 4] = "Confirmed";
    SyncDeviceStatus[SyncDeviceStatus["BypassConfirmed"] = 5] = "BypassConfirmed";
    SyncDeviceStatus[SyncDeviceStatus["UserReject"] = 6] = "UserReject";
    SyncDeviceStatus[SyncDeviceStatus["UserCancel"] = 7] = "UserCancel";
    SyncDeviceStatus[SyncDeviceStatus["Busy"] = 8] = "Busy";
    SyncDeviceStatus[SyncDeviceStatus["LowStorage"] = 9] = "LowStorage";
    SyncDeviceStatus[SyncDeviceStatus["Logout"] = 10] = "Logout";
})(exports.SyncDeviceStatus || (exports.SyncDeviceStatus = {}));
exports.SyncTaskPriority = void 0;
(function (SyncTaskPriority) {
    SyncTaskPriority[SyncTaskPriority["High"] = 0] = "High";
    SyncTaskPriority[SyncTaskPriority["Low"] = 2] = "Low";
})(exports.SyncTaskPriority || (exports.SyncTaskPriority = {}));
var BatchType;
(function (BatchType) {
    BatchType[BatchType["Message"] = 1] = "Message";
    /** carries the session keys needed to decrypt the `Message` batches of the same request */
    BatchType[BatchType["MetadataEmbedded"] = 2] = "MetadataEmbedded";
})(BatchType || (BatchType = {}));
var SyncType;
(function (SyncType) {
    SyncType[SyncType["Full"] = 0] = "Full";
})(SyncType || (SyncType = {}));
var TargetDevice;
(function (TargetDevice) {
    TargetDevice[TargetDevice["Mobile"] = 0] = "Mobile";
})(TargetDevice || (TargetDevice = {}));
var DisposeReason;
(function (DisposeReason) {
    DisposeReason[DisposeReason["UserCancel"] = 0] = "UserCancel";
    DisposeReason[DisposeReason["Success"] = 1] = "Success";
    DisposeReason[DisposeReason["Error"] = 2] = "Error";
})(DisposeReason || (DisposeReason = {}));
const CMD_REQUEST_SYNC = 590;
const CMD_DISPOSE_SESSION = 591;
const CMD_WAKE_UP = 592;
const BATCH_SIZE = 2000;
const DEVICE_ERRORS = {
    [exports.SyncDeviceStatus.UserReject]: "The sync request was rejected on the phone",
    [exports.SyncDeviceStatus.UserCancel]: "The sync was cancelled on the phone",
    [exports.SyncDeviceStatus.Busy]: "The phone is busy syncing with another device",
    [exports.SyncDeviceStatus.LowStorage]: "The phone does not have enough storage to sync",
    [exports.SyncDeviceStatus.Logout]: "The phone is logged out",
};
/** A sync file is a list of `[uint32 little endian length][encrypted chunk]` */
function splitChunks(file) {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
    const chunks = [];
    let offset = 0;
    while (offset + 4 <= file.byteLength) {
        const length = view.getUint32(offset, true);
        offset += 4;
        if (offset + length > file.byteLength)
            throw new ZaloApiError.ZaloApiError("Malformed sync data: truncated chunk");
        chunks.push(file.subarray(offset, offset + length));
        offset += length;
    }
    return chunks;
}
async function download(ctx, url) {
    const response = await utils.request(ctx, url, { method: "GET" }, true);
    if (!response.ok)
        throw new ZaloApiError.ZaloApiError(`Failed to download sync data: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
}
/**
 * One request to the phone: send it, collect every batch it uploads, then decrypt them.
 *
 * @param ctx session context, used to download the uploaded batches
 * @param listener a started listener, the request and its events go through the websocket
 * @param zproto Zalo's crypto module
 * @param identityKey key pair shared by every request of the same sync
 * @param settings what to ask for, and how long to wait
 *
 * @throws {ZaloApiError} When the request is refused, rejected on the phone, times out or cannot be decrypted
 */
async function runSyncSession(ctx, listener, zproto, identityKey, settings) {
    var _a, _b;
    const syncId = utils.randomAlphanumeric(32);
    const ephemeralKey = zproto.generateKeyPair();
    const batches = new Map();
    let totalBatches = -1;
    let settle;
    const finished = new Promise((resolve, reject) => (settle = { resolve, reject }));
    finished.catch(() => { }); // rejections are handled by the `await` below
    let timer;
    const arm = (ms, message) => {
        clearTimeout(timer);
        timer = setTimeout(() => settle.reject(new ZaloApiError.ZaloApiError(message)), ms);
    };
    let wakeUpSent = false;
    const onEvent = (event) => {
        var _a, _b, _c;
        const data = event.data;
        if (data.syncId != syncId)
            return;
        if (event.act == "transfer_status") {
            const status = Number(data.status);
            (_a = settings.onDeviceStatus) === null || _a === void 0 ? void 0 : _a.call(settings, status);
            const deviceError = DEVICE_ERRORS[status];
            if (deviceError)
                return settle.reject(new ZaloApiError.ZaloApiError(deviceError, status));
            if (status == exports.SyncDeviceStatus.WaitingConfirm) {
                arm(settings.confirmTimeout, "The sync request was not confirmed on the phone in time");
            }
            else if (status == exports.SyncDeviceStatus.Idle) {
                // the app is in background, ask Zalo to wake it up
                arm(settings.confirmTimeout, "The phone did not come back online in time");
                if (!wakeUpSent) {
                    wakeUpSent = true;
                    listener
                        .sendRequest(CMD_WAKE_UP, 0, { syncId, toDevice: TargetDevice.Mobile }, 3000)
                        .catch(() => { });
                }
            }
            else {
                arm(settings.batchTimeout, "The phone stopped sending sync data");
            }
            return;
        }
        if (event.act != "upload_batch" && event.act != "transfer_error")
            return;
        const batch = data;
        if (typeof batch.idx != "number")
            return;
        if (event.act == "transfer_error")
            batch.err = Number((_c = (_b = batch.errorCode) !== null && _b !== void 0 ? _b : batch.err) !== null && _c !== void 0 ? _c : -1);
        batches.set(batch.idx, batch);
        if (batch.isLast)
            totalBatches = batch.idx + 1;
        if (batches.size == totalBatches)
            settle.resolve();
        else
            arm(settings.batchTimeout, "The phone stopped sending sync data");
    };
    listener.on("sync_event", onEvent);
    let reason = DisposeReason.Error;
    try {
        const ack = await listener.sendRequest(CMD_REQUEST_SYNC, 0, {
            syncId,
            syncType: SyncType.Full,
            ek: utils.encodeBase64(ephemeralKey.publicKey),
            ik: utils.encodeBase64(identityKey.publicKey),
            toDevice: TargetDevice.Mobile,
            tempKey: "",
            deviceName: settings.deviceName,
            req: {
                type: settings.type,
                priority: settings.priority,
                queries: settings.queries,
                batchSize: BATCH_SIZE,
            },
            ver: 1,
            ussidx: settings.index,
        });
        const ackCode = ack.code || Number((_b = (_a = ack.data) === null || _a === void 0 ? void 0 : _a.err) !== null && _b !== void 0 ? _b : 0);
        if (ackCode != 0)
            throw new ZaloApiError.ZaloApiError(`Zalo refused the sync request: ${ack.message || ackCode}`, ackCode);
        // the phone answers with its status first; if it stays silent it is most likely offline
        arm(settings.confirmTimeout, "The phone did not answer the sync request, make sure it is online");
        await finished;
        reason = DisposeReason.Success;
    }
    finally {
        clearTimeout(timer);
        listener.off("sync_event", onEvent);
        // always release the session on the phone, the result of this request does not matter
        listener
            .sendRequest(CMD_DISPOSE_SESSION, 0, { syncId, toDevice: TargetDevice.Mobile, reason }, 3000)
            .catch(() => { });
    }
    const ordered = [...batches.values()].sort((a, b) => a.idx - b.idx);
    const errors = [];
    const usable = ordered.filter((batch) => {
        var _a;
        if (batch.err == 0 && batch.msgUrl)
            return true;
        for (const scope of (_a = batch.scopes) !== null && _a !== void 0 ? _a : [])
            errors.push({ partition: scope.partition, code: batch.err });
        return false;
    });
    const files = await Promise.all(usable.map((batch) => download(ctx, batch.msgUrl)));
    const plaintexts = [];
    // metadata batches first, they establish the session used by the others
    let sessionRecord = null;
    usable.forEach((batch, i) => {
        if (batch.batchType != BatchType.MetadataEmbedded)
            return;
        for (const chunk of splitChunks(files[i])) {
            const decrypted = zproto.decryptMetadata(chunk, identityKey, ephemeralKey.privateKey);
            sessionRecord = decrypted.sessionRecord;
            if (decrypted.plaintext.length > 0)
                plaintexts.push(decrypted.plaintext);
        }
    });
    usable.forEach((batch, i) => {
        if (batch.batchType == BatchType.MetadataEmbedded)
            return;
        if (!sessionRecord)
            throw new ZaloApiError.ZaloApiError("The phone did not send the keys to decrypt the sync data");
        for (const chunk of splitChunks(files[i])) {
            plaintexts.push(zproto.decryptMessage(chunk, sessionRecord).plaintext);
        }
    });
    const chunks = await Promise.all(plaintexts.map((plaintext) => zstd.zstdDecompress(plaintext)));
    return { chunks, errors };
}

exports.runSyncSession = runSyncSession;
