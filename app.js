const express = require('express');
let mysql = require('mysql2/promise');

const app = express();
const port = 80;

let pool0 = mysql.createPool({
    host: '10.20.200.103',
    user: "mco2",
    password:"admin",
    database: "mco2",
    dateStrings: true,
    ssl: {
        rejectUnauthorized: false
    }
});
let pool1 = mysql.createPool({
    host: '10.20.200.104',
    user: "mco2",
    password:"admin",
    database: "mco2",
    dateStrings: true,
    ssl: {
        rejectUnauthorized: false
    }
});
let pool2 = mysql.createPool({
    host: '10.20.200.105',
    user: "mco2",
    password:"admin",
    database: "mco2",
    dateStrings: true,
    ssl: {
        rejectUnauthorized: false
    }
});

app.use(express.static('public'));

app.get('/rows', async (req, res) =>{
    let con;
    try{
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        let isoLvl;

        switch (isolation){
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

        switch(currentServer){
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
        const [rows] = await con.query("SELECT * FROM dutch_railway LIMIT 100");
        
        await con.commit();
        con.release();
        res.json(rows);
    }catch (err){
        if (con){
            await con.rollback();
            con.release();
        }
        res.status(400).json({error: err.message})
    }
});

app.get('/search', async (req, res) =>{
    let con;
    try{
        const searchInput = req.query.input;
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        let delay = req.query.delay;

        if (delay == ""){
            delay = "0";
        }

        let isoLvl;
        switch (isolation){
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
        switch(currentServer){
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
        const [rows] = await con.query("SELECT * FROM dutch_railway WHERE stop_rdt_id = ?", [searchInput]);
        await con.query("DO SLEEP(" + delay + ")");
        await con.commit();
        con.release();
        res.json(rows);

    }catch (err){
        if (con){
            await con.rollback();
            con.release();
        }
        res.status(400).json({error: err.message})
    }
});

app.get('/addrows', async (req, res) =>{
    let con;
    try{
        const id = req.query.id;
        const trainNumber = req.query.trainNumber;
        const stationName = req.query.stationName;
        const arrivalDelay = req.query.arrivalDelay;
        const arrivalDate = req.query.arrivalDate;
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        let delay = req.query.delay;
        if (delay == ""){
            delay = "0";
        }
        let isoLvl;
        switch (isolation){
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
        switch(currentServer){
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

        const [rows] = await con.query("INSERT INTO dutch_railway (stop_rdt_id,service_date,stop_arrival_delay,service_train_number,stop_station_name) VALUES (?,?,?,?,?)", [id, arrivalDate, arrivalDelay, trainNumber, stationName]);
        await con.query("DO SLEEP(" + delay + ")");
        await con.commit();
        con.release();
        res.json(rows);
    }catch (err){
        if (con){
            await con.rollback();
            con.release();
        }
        res.status(400).json({error: err.message})
    }
});

app.get('/editrows', async (req, res) =>{
    let con;
    try{
        const toTrainNumber = req.query.trainNumber;
        const toStationName = req.query.stationName;
        const toArrivalDelay = req.query.arrivalDelay;
        const toArrivalDate = req.query.arrivalDate;

        const fromId = req.query.selectedId;
        const isolation = req.query.isolation;
        const currentServer = req.query.currentServer;
        let delay = req.query.delay;
        if (delay == ""){
            delay = "0";
        }
        let isoLvl;
        switch (isolation){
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
        switch(currentServer){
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

        const [rows] = await con.query("UPDATE dutch_railway SET service_date=?,stop_arrival_delay=?,service_train_number=?,stop_station_name=? WHERE stop_rdt_id=?;", [toArrivalDate, toArrivalDelay, toTrainNumber, toStationName, fromId]);
        await con.query("DO SLEEP(" + delay + ")");
        await con.commit();
        con.release();
        res.json(rows);
    }catch (err){
        if (con){
            await con.rollback();
            con.release();
        }
        res.status(400).json({error: err.message})
    }
});

app.get('/deleterows', async (req, res) =>{
    let con;
    try{
        const id = req.query.id;
        const isolation = req.query.isolation;
        let delay = req.query.delay;
        const currentServer = req.query.currentServer;
        if (delay == ""){
            delay = "0";
        }
        let isoLvl;
        switch (isolation){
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
        switch(currentServer){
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

        const [rows] = await con.query("DELETE FROM dutch_railway WHERE stop_rdt_id=?;", [id]);
        await con.query("DO SLEEP(" + delay + ")");
        await con.commit();
        con.release();
        res.json(rows);
    }catch (err){
        if (con){
            await con.rollback();
            con.release();
        }
        res.status(400).json({error: err.message})
    }
});

app.listen(port, () => {
  console.log("Example app listening on port ${port}")
});
