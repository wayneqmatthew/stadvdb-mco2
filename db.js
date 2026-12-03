const mysql = require('mysql2/promise');

const pool0 = mysql.createPool({
    host: '10.20.200.103',
    user: "mco2",
    password:"admin",
    database: "mco2",
    dateStrings: true,
    ssl: {
        rejectUnauthorized: false
    },
    connectTimeout: 3000
});
const pool1 = mysql.createPool({
    host: '10.20.200.104',
    user: "mco2",
    password:"admin",
    database: "mco2",
    dateStrings: true,
    ssl: {
        rejectUnauthorized: false
    },
    connectTimeout: 3000
});
const pool2 = mysql.createPool({
    host: '10.20.200.105',
    user: "mco2",
    password:"admin",
    database: "mco2",
    dateStrings: true,
    ssl: {
        rejectUnauthorized: false
    },
    connectTimeout: 3000
});

const pools = [pool0, pool1, pool2];

module.exports = { pool0, pool1, pool2, pools };