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

module.exports = { pickFragment, getTargets, writeLog };