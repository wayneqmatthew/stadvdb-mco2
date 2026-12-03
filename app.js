const express = require('express');

const {pool0, pool1, pool2, pools} = require('./db');

const { getTargets, writeLog, pickFragment, applyEntry, sendPending } = require('./replication');

const app = express();
const port = 80;

// Moved to db.js:
// let pool0 = mysql.createPool({
//     host: '10.20.200.103',
//     user: "mco2",
//     password: "admin",
//     database: "mco2",
//     dateStrings: true,
//     ssl: {
//         rejectUnauthorized: false
//     }
// });
// let pool1 = mysql.createPool({
//     host: '10.20.200.104',
//     user: "mco2",
//     password: "admin",
//     database: "mco2",
//     dateStrings: true,
//     ssl: {
//         rejectUnauthorized: false
//     }
// });
// let pool2 = mysql.createPool({
//     host: '10.20.200.105',
//     user: "mco2",
//     password: "admin",
//     database: "mco2",
//     dateStrings: true,
//     ssl: {
//         rejectUnauthorized: false
//     }
// });
// const pools = [pool0, pool1, pool2];

app.use(express.static('public'));

app.get('/rows', async (req, res) => {
    let con;
    try {
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        let isoLvl;

        switch (isolation) {
            case "read-committed":
                isoLvl = "READ COMMITTED";
                break;
            case "read-uncommitted":
                isoLvl = "READ UNCOMMITTED";
                break;
            case "repeatable-read":
                isoLvl = "REPEATABLE READ";
                break;
            case "serializable":
                isoLvl = "SERIALIZABLE";
                break;
            default:
                isoLvl = "READ COMMITTED";
                break;
        }

        switch (currentServer) {
            case "server0":
                con = await pool0.getConnection();
                break;
            case "server1":
                con = await pool1.getConnection();
                break;

            case "server2":
                con = await pool2.getConnection();
                break;

            default:
                con = await pool0.getConnection();
                break;
        }
        await con.query("SET TRANSACTION ISOLATION LEVEL " + isoLvl);
        await con.beginTransaction();
        const [rows] = await con.query("SELECT * FROM dutch_railway WHERE is_deleted = 0 LIMIT 100");

        await con.commit();
        con.release();
        res.json(rows);
    } catch (err) {
        if (con) {
            await con.rollback();
            con.release();
        }
        res.status(400).json({ error: err.message })
    }
});

app.get('/search', async (req, res) => {
    let con;
    try {
        const searchInput = req.query.input;
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        let delay = req.query.delay;

        if (delay == "") {
            delay = "0";
        }

        let isoLvl;
        switch (isolation) {
            case "read-committed":
                isoLvl = "READ COMMITTED";
                break;
            case "read-uncommitted":
                isoLvl = "READ UNCOMMITTED";
                break;
            case "repeatable-read":
                isoLvl = "REPEATABLE READ";
                break;
            case "serializable":
                isoLvl = "SERIALIZABLE";
                break;
            default:
                isoLvl = "READ COMMITTED";
                break;
        }
        switch (currentServer) {
            case "server0":
                con = await pool0.getConnection();
                break;
            case "server1":
                con = await pool1.getConnection();
                break;

            case "server2":
                con = await pool2.getConnection();
                break;

            default:
                con = await pool0.getConnection();
                break;
        }
        await con.query("SET TRANSACTION ISOLATION LEVEL " + isoLvl);
        await con.beginTransaction();
        const [rows] = await con.query("SELECT * FROM dutch_railway WHERE stop_rdt_id = ? AND is_deleted = 0", [searchInput]);
        await con.query("DO SLEEP(?)", [delay]);
        await con.commit();
        con.release();
        res.json(rows);

    } catch (err) {
        if (con) {
            await con.rollback();
            con.release();
        }
        res.status(400).json({ error: err.message })
    }
});

app.get('/addrows', async (req, res) => {
    let con;
    try {
        const id = req.query.id;
        const trainNumber = req.query.trainNumber;
        const stationName = req.query.stationName;
        const arrivalDelay = req.query.arrivalDelay === "" ? null : req.query.arrivalDelay;
        const arrivalDate = req.query.arrivalDate;
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        const originNode = currentServer === "server1" ? 1 : currentServer === "server2" ? 2 : 0;
        if (originNode !== 0 && pickFragment(arrivalDate) !== originNode) throw new Error("This date belongs to another server");
        let delay = req.query.delay;
        if (delay == "") {
            delay = "0";
        }
        let isoLvl;
        switch (isolation) {
            case "read-committed":
                isoLvl = "READ COMMITTED";
                break;
            case "read-uncommitted":
                isoLvl = "READ UNCOMMITTED";
                break;
            case "repeatable-read":
                isoLvl = "REPEATABLE READ";
                break;
            case "serializable":
                isoLvl = "SERIALIZABLE";
                break;
            default:
                isoLvl = "READ COMMITTED";
                break;
        }
        switch (currentServer) {
            case "server0":
                con = await pool0.getConnection();
                break;
            case "server1":
                con = await pool1.getConnection();
                break;

            case "server2":
                con = await pool2.getConnection();
                break;

            default:
                con = await pool0.getConnection();
                break;
        }
        await con.query("SET TRANSACTION ISOLATION LEVEL " + isoLvl);
        await con.beginTransaction();

        const [timeRows] = await con.query("SELECT NOW(3) AS now");
        const now = timeRows[0].now;

        const [rows] = await con.query(
            "INSERT INTO dutch_railway (stop_rdt_id, service_date, stop_arrival_delay, service_train_number, stop_station_name, date_updated_at, train_updated_at, station_updated_at) VALUES (?,?,?,?,?,?,?,?)",
            [id, arrivalDate, arrivalDelay, trainNumber, stationName, now, now, now]
        );

        const insertPayload = {
            stop_rdt_id: id,
            service_date: arrivalDate,
            stop_arrival_delay: arrivalDelay,
            service_train_number: trainNumber,
            stop_station_name: stationName,
            ts: now
        };

        for (const t of getTargets(originNode, { service_date: arrivalDate })) {
            await writeLog(con, originNode, t, "insert", id, insertPayload, now);
        }

        await con.query("DO SLEEP(?)", [delay]);
        await con.commit();
        con.release();
        sendPending(pools, originNode);
        res.json(rows);
    } catch (err) {
        if (con) {
            await con.rollback();
            con.release();
        }
        res.status(400).json({ error: err.message })
    }
});

app.get('/editrows', async (req, res) => {
    let con;
    try {
        const toTrainNumber = req.query.trainNumber;
        const toStationName = req.query.stationName;
        const toArrivalDelay = req.query.arrivalDelay;
        const toArrivalDate = req.query.arrivalDate;

        const fromId = req.query.selectedId;
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        const originNode = currentServer === "server1" ? 1 : currentServer === "server2" ? 2 : 0;
        let delay = req.query.delay;
        if (delay == "") {
            delay = "0";
        }
        let isoLvl;
        switch (isolation) {
            case "read-committed":
                isoLvl = "READ COMMITTED";
                break;
            case "read-uncommitted":
                isoLvl = "READ UNCOMMITTED";
                break;
            case "repeatable-read":
                isoLvl = "REPEATABLE READ";
                break;
            case "serializable":
                isoLvl = "SERIALIZABLE";
                break;
            default:
                isoLvl = "READ COMMITTED";
                break;
        }
        switch (currentServer) {
            case "server0":
                con = await pool0.getConnection();
                break;
            case "server1":
                con = await pool1.getConnection();
                break;

            case "server2":
                con = await pool2.getConnection();
                break;

            default:
                con = await pool0.getConnection();
                break;
        }
        await con.query("SET TRANSACTION ISOLATION LEVEL " + isoLvl);
        await con.beginTransaction();

        const [oldRows] = await con.query(
            "SELECT service_date, stop_arrival_delay, service_train_number, stop_station_name, is_deleted FROM dutch_railway WHERE stop_rdt_id = ? FOR UPDATE",
            [fromId]
        );
        const old = oldRows[0];
        if (!old || old.is_deleted === 1) throw new Error("Row not found");

        const [timeRows] = await con.query("SELECT NOW(3) AS now");
        const now = timeRows[0].now;

        const delayDelta = toArrivalDelay === "" ? 0 : Number(toArrivalDelay) - Number(old.stop_arrival_delay);
        const dateChanged = toArrivalDate !== old.service_date;
        const trainChanged = Number(toTrainNumber) !== Number(old.service_train_number);
        const stationChanged = toStationName !== old.stop_station_name;

        const [rows] = await con.query(
            `UPDATE dutch_railway SET
             service_date = ?,
             stop_arrival_delay = COALESCE(stop_arrival_delay, 0) + ?,
             service_train_number = ?,
             stop_station_name = ?,
             date_updated_at = IF(?, ?, date_updated_at),
             train_updated_at = IF(?, ?, train_updated_at),
             station_updated_at = IF(?, ?, station_updated_at)
           WHERE stop_rdt_id = ?`,
            [toArrivalDate, delayDelta, toTrainNumber, toStationName,
                dateChanged, now, trainChanged, now, stationChanged, now,
                fromId]
        );

        const isMove = pickFragment(old.service_date) !== pickFragment(toArrivalDate);

        const setPayload = { ts: now };
        if (dateChanged) setPayload.service_date = toArrivalDate;
        if (trainChanged) setPayload.service_train_number = toTrainNumber;
        if (stationChanged) setPayload.stop_station_name = toStationName;

        const hasSet = dateChanged || trainChanged || stationChanged;

        if (!(isMove && originNode === 0)) {
            for (const t of getTargets(originNode, { service_date: toArrivalDate })) {
                if (delayDelta !== 0) await writeLog(con, originNode, t, "delta", fromId, { delay: delayDelta }, now);
                if (hasSet) await writeLog(con, originNode, t, "set", fromId, setPayload, now);
            }
        }

        if (isMove) {
            const [fullRows] = await con.query("SELECT * FROM dutch_railway WHERE stop_rdt_id = ?", [fromId]);
            const fullRow = fullRows[0];
            const oldFrag = pickFragment(old.service_date);
            const newFrag = pickFragment(toArrivalDate);
            if (originNode === 0) {
                await writeLog(con, originNode, oldFrag, "soft_delete", fromId, { ts: now }, now);
                await writeLog(con, originNode, newFrag, "move_in", fromId, fullRow, now);
            } else {
                await con.query(
                    "UPDATE dutch_railway SET is_deleted = 1, deleted_at = ?, date_updated_at = ? WHERE stop_rdt_id = ?",
                    [now, now, fromId]
                );
                await writeLog(con, originNode, newFrag, "move_in", fromId, fullRow, now);
            }
        }
        await con.query("DO SLEEP(?)", [delay]);
        await con.commit();
        con.release();
        sendPending(pools, originNode);
        res.json(rows);
    } catch (err) {
        if (con) {
            await con.rollback();
            con.release();
        }
        res.status(400).json({ error: err.message })
    }
});

app.get('/deleterows', async (req, res) => {
    let con;
    try {
        const id = req.query.id;
        const isolation = req.query.isolation;
        let delay = req.query.delay;
        const currentServer = req.query.currentServer;
        const originNode = currentServer === "server1" ? 1 : currentServer === "server2" ? 2 : 0;
        if (delay == "") {
            delay = "0";
        }
        let isoLvl;
        switch (isolation) {
            case "read-committed":
                isoLvl = "READ COMMITTED";
                break;
            case "read-uncommitted":
                isoLvl = "READ UNCOMMITTED";
                break;
            case "repeatable-read":
                isoLvl = "REPEATABLE READ";
                break;
            case "serializable":
                isoLvl = "SERIALIZABLE";
                break;
            default:
                isoLvl = "READ COMMITTED";
                break;
        }
        switch (currentServer) {
            case "server0":
                con = await pool0.getConnection();
                break;
            case "server1":
                con = await pool1.getConnection();
                break;

            case "server2":
                con = await pool2.getConnection();
                break;

            default:
                con = await pool0.getConnection();
                break;
        }
        await con.query("SET TRANSACTION ISOLATION LEVEL " + isoLvl);
        await con.beginTransaction();

        const [oldRows] = await con.query("SELECT service_date, is_deleted FROM dutch_railway WHERE stop_rdt_id = ? FOR UPDATE", [id]);
        const old = oldRows[0];
        if (!old || old.is_deleted === 1) throw new Error("Row not found");

        const [timeRows] = await con.query("SELECT NOW(3) AS now");
        const now = timeRows[0].now;

        const [rows] = await con.query("UPDATE dutch_railway SET is_deleted = 1, deleted_at = ?, date_updated_at = ? WHERE stop_rdt_id = ?", [now, now, id]);

        for (const t of getTargets(originNode, { service_date: old.service_date })) {
            await writeLog(con, originNode, t, "soft_delete", id, { ts: now }, now);
        }
        await con.query("DO SLEEP(?)", [delay]);
        await con.commit();
        con.release();
        sendPending(pools, originNode);
        res.json(rows);
    } catch (err) {
        if (con) {
            await con.rollback();
            con.release();
        }
        res.status(400).json({ error: err.message })
    }
});

setInterval(() => {
  for (const n of [0, 1, 2]) sendPending(pools, n);
}, 5000);

async function testConnections() {
    for (let i = 0; i < pools.length; i++) {
        try {
            const [rows] = await pools[i].query('SELECT 1 AS connected');
            console.log(`Server ${i}: Connected`);
        } catch (error) {
            console.error(`Server ${i}: Connection failed -`, error.message);
        }
    }
}

testConnections();

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
});
