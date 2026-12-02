function pickFragment(serviceDate){
    const day = Number(serviceDate.split("-")[2]);
    return day <= 15 ? 1 : 2;
}

function getTargets(originNode, row){
    if (originNode === 0) {
        return [pickFragment(row.service_date)];
    }
    return [0];
}

async function writeLog(con, originNode, targetNode, opType, rowId, payload, createdAt){
    const [res] = await con.query(
        "INSERT INTO replication_log (origin_node, target_node, op_type, row_id, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        [originNode, targetNode, opType, rowId, JSON.stringify(payload), createdAt]
    );
    return res.insertId;
}

async function applyEntry(con, entry) {
    try {
        await con.query(
            "INSERT INTO applied_log_ids (origin_node, log_id, applied_at) VALUES (?, ?, NOW(3))",
            [entry.origin_node, entry.log_id]
        );
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") return; 
        throw err;
    }

    const payload = typeof entry.payload === "string" ? JSON.parse(entry.payload) : entry.payload;

    if (entry.op_type === "delta") {
        await con.query(
            "UPDATE dutch_railway SET stop_arrival_delay = COALESCE(stop_arrival_delay, 0) + ? WHERE stop_rdt_id = ?",
            [payload.delay, entry.row_id]
        );
    } else if (entry.op_type === "set") {
        const ts = payload.ts;
        if (payload.service_date !== undefined) {
            await con.query(
                "UPDATE dutch_railway SET service_date = ?, date_updated_at = ? WHERE stop_rdt_id = ? AND date_updated_at < ?",
                [payload.service_date, ts, entry.row_id, ts]
            );
        }
        if (payload.service_train_number !== undefined) {
            await con.query(
                "UPDATE dutch_railway SET service_train_number = ?, train_updated_at = ? WHERE stop_rdt_id = ? AND train_updated_at < ?",
                [payload.service_train_number, ts, entry.row_id, ts]
            );
        }
        if (payload.stop_station_name !== undefined) {
            await con.query(
                "UPDATE dutch_railway SET stop_station_name = ?, station_updated_at = ? WHERE stop_rdt_id = ? AND station_updated_at < ?",
                [payload.stop_station_name, ts, entry.row_id, ts]
            );
        }
    } else if (entry.op_type === "soft_delete") {
        await con.query(
            "UPDATE dutch_railway SET is_deleted = 1, deleted_at = ?, date_updated_at = ? WHERE stop_rdt_id = ? AND (deleted_at IS NULL OR deleted_at < ?)",
            [payload.ts, payload.ts, entry.row_id, payload.ts]
        );
    } else if (entry.op_type === "insert") {
        try {
            await con.query(
                "INSERT INTO dutch_railway (stop_rdt_id, service_date, stop_arrival_delay, service_train_number, stop_station_name, date_updated_at, train_updated_at, station_updated_at) VALUES (?,?,?,?,?,?,?,?)",
                [entry.row_id, payload.service_date, payload.stop_arrival_delay, payload.service_train_number, payload.stop_station_name, payload.ts, payload.ts, payload.ts]
            );
        } catch (err) {
            if (err.code !== "ER_DUP_ENTRY") throw err;
        }
    } else if (entry.op_type === "move_in") {
        const [upd] = await con.query(
            "UPDATE dutch_railway SET service_date = ?, stop_arrival_delay = ?, service_train_number = ?, stop_station_name = ?, is_deleted = 0, deleted_at = NULL, date_updated_at = ?, train_updated_at = ?, station_updated_at = ? WHERE stop_rdt_id = ? AND date_updated_at < ?",
            [payload.service_date, payload.stop_arrival_delay, payload.service_train_number, payload.stop_station_name,
             payload.date_updated_at, payload.train_updated_at, payload.station_updated_at, entry.row_id, payload.date_updated_at]
        );
        if (upd.affectedRows === 0) {
            try {
                await con.query(
                    "INSERT INTO dutch_railway (stop_rdt_id, service_date, stop_arrival_delay, service_train_number, stop_station_name, is_deleted, deleted_at, date_updated_at, train_updated_at, station_updated_at) VALUES (?,?,?,?,?,0,NULL,?,?,?)",
                    [entry.row_id, payload.service_date, payload.stop_arrival_delay, payload.service_train_number, payload.stop_station_name,
                     payload.date_updated_at, payload.train_updated_at, payload.station_updated_at]
                );
            } catch (err) {
                if (err.code !== "ER_DUP_ENTRY") throw err;
            }
        }
    }
}

const TEMPORARY_ERRORS = new Set([
    "ECONNREFUSED", "ETIMEDOUT", "PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EHOSTUNREACH",
    "ER_LOCK_WAIT_TIMEOUT", "ER_LOCK_DEADLOCK"
]);

const sendingOrigins = new Set();

async function sendPending(pools, originNode) {
    if (sendingOrigins.has(originNode)) return;
    sendingOrigins.add(originNode);
    const blocked = new Set();
    let originCon;
    try {
        originCon = await pools[originNode].getConnection();
        const [pending] = await originCon.query(
            "SELECT log_id, origin_node, target_node, op_type, row_id, payload, created_at FROM replication_log WHERE origin_node = ? AND status = 'pending' ORDER BY log_id",
            [originNode]
        );

        for (const entry of pending) {
            if (blocked.has(entry.target_node)) continue;

            let tCon;
            try {
                tCon = await pools[entry.target_node].getConnection();
                await tCon.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
                await tCon.beginTransaction();
                await applyEntry(tCon, entry);
                await tCon.commit();
            } catch (err) {
                if (tCon) await tCon.rollback().catch(() => {});
                if (TEMPORARY_ERRORS.has(err.code) || err.fatal) {
                    blocked.add(entry.target_node);
                    console.error(`replication: origin ${originNode} -> target ${entry.target_node} temporarily failed on log ${entry.log_id}: ${err.message}`);
                } else {
                    console.error(`replication: log ${entry.log_id} marked failed: ${err.message}`);
                    await originCon.query("UPDATE replication_log SET status = 'failed' WHERE log_id = ?", [entry.log_id]);
                }
                continue;
            } finally {
                if (tCon) tCon.release();
            }

            await originCon.query("UPDATE replication_log SET status = 'done' WHERE log_id = ?", [entry.log_id]);
        }
    } catch (err) {
        console.error(`replication: origin ${originNode} failed: ${err.message}`);
    } finally {
        if (originCon) originCon.release();
        sendingOrigins.delete(originNode);
    }
}

module.exports = { pickFragment, getTargets, writeLog, applyEntry, sendPending };