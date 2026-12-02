const searchBtn = document.getElementById("controls-btn-search");
const addBtn = document.getElementById("actions-btn-add");
const editBtn = document.getElementById("actions-btn-edit");
const deleteBtn = document.getElementById("actions-btn-delete");
const cancelBtn = document.getElementById("form-actions-btn-cancel");
const saveBtn = document.getElementById("form-actions-btn-save");
const server0Btn = document.getElementById("servers-btn-server0");
const server1Btn = document.getElementById("servers-btn-server1");
const server2Btn = document.getElementById("servers-btn-server2");

let currentServer = "server0";

let mode;

let selectedId, selectedDate, selectedArrivalDelay, selectedTrainNumber, selectedStationName;

async function loadRows(url){
    const isolation = document.getElementById("controls-select-isolation").value;
    const delay = document.getElementById("controls-input-delay").value;
    if (Number(delay) < 0){
        alert("ERROR: Invalid time delay.");
    }
    else{
        let urlCheck;
        if (url.includes("?")){
            urlCheck = url + "&isolation=" + isolation + "&delay=" + delay + "&currentServer=" + currentServer;
        }
        else{
            urlCheck = url + "?isolation=" + isolation+ "&delay=" + delay + "&currentServer=" + currentServer;
        }
        const res = await fetch(urlCheck);
        const data = await res.json();

        if (res.ok == false){
            const err = data;
            alert("ERROR: " + err.error);
        }
        else{
            document.getElementById("rows").innerHTML = "";

            for (let i = 0; i < data.length; i++){
                var table = document.getElementById("rows");
                let row = table.insertRow(-1);

                row.addEventListener("click", ()=>{
                    selectedId = data[i].stop_rdt_id;
                    selectedDate = data[i].service_date;
                    selectedArrivalDelay = data[i].stop_arrival_delay;
                    selectedTrainNumber = data[i].service_train_number;
                    selectedStationName = data[i].stop_station_name; 
                    const selectedRow = document.querySelector("#rows .selected");
                    if(selectedRow){
                        selectedRow.classList.remove("selected");
                    }
                    row.classList.add("selected");
                });

                var cell1 = row.insertCell(0);
                var cell2 = row.insertCell(1);
                var cell3 = row.insertCell(2);
                var cell4 = row.insertCell(3);
                var cell5 = row.insertCell(4);

                cell1.innerHTML = data[i].stop_rdt_id;
                cell2.innerHTML = data[i].service_date;
                cell3.innerHTML = data[i].stop_arrival_delay;
                cell4.innerHTML = data[i].service_train_number;
                cell5.innerHTML = data[i].stop_station_name;
            }            
        }

    }
}

document.getElementById("title-block-text-3").textContent = "Server 0";
loadRows("/rows");

searchBtn.addEventListener("click", async ()=> {
    const searchInput = document.getElementById("controls-input-search").value;
    
    if (searchInput == ""){
        loadRows("/rows");
    }
    else{
        loadRows("/search?input=" + searchInput);
    }
});

addBtn.addEventListener("click", async () => {
    document.getElementById("crud-card").classList.remove("is-hidden");
    const idInput = document.getElementById("crud-card-id");
    idInput.disabled= false;
    mode = 0;
});

editBtn.addEventListener("click", async () => {
    if (selectedId == null){
        alert("ERROR: No selected row.");
    }
    else{
        document.getElementById("crud-card").classList.remove("is-hidden");
        const idInput = document.getElementById("crud-card-id");
        idInput.value = selectedId;
        idInput.disabled= true;
        mode = 1;
    }
});

deleteBtn.addEventListener("click", async () => {
    const delay = document.getElementById("controls-input-delay").value;
    
    if (selectedId == null){
        alert("ERROR: No selected row.");
    }
    else if (Number(delay) < 0){
        alert("ERROR: Invalid time delay.");
    }
    else{
        const isolation = document.getElementById("controls-select-isolation").value;
        const res = await fetch("/deleterows?id=" + selectedId + "&isolation=" + isolation + "&delay=" + delay + "&currentServer=" + currentServer);

        if (res.ok == false){
            const err = await res.json();
            alert("ERROR: " + err.error);
        }
        else{
            selectedId = null;
            loadRows("/rows");
        }
    }
});

cancelBtn.addEventListener("click", async () => {
    document.getElementById("crud-card").classList.add("is-hidden");
});

saveBtn.addEventListener("click", async () => {
    const id = document.getElementById("crud-card-id").value;
    const trainNumber = document.getElementById("crud-card-train-number").value;
    const stationName = document.getElementById("crud-card-station-name").value;
    const arrivalDelay = document.getElementById("crud-card-arrival-delay").value;
    const arrivalDate = document.getElementById("crud-card-arrival-date").value;
    const isolation = document.getElementById("controls-select-isolation").value;
    const delay = document.getElementById("controls-input-delay").value;

    if (Number(id) < 0){
        alert("ERROR: Invalid ID.");
        document.getElementById("crud-card").classList.add("is-hidden");
    }

    else if (Number(trainNumber) < 0){
        alert("ERROR: Invalid train number.");
        document.getElementById("crud-card").classList.add("is-hidden");
    }

    else if (Number(arrivalDelay) < 0){
        alert("ERROR: Invalid arrival delay.");
        document.getElementById("crud-card").classList.add("is-hidden");
    }
    else if (Number(delay) < 0){
        alert("ERROR: Invalid time delay.");
        document.getElementById("crud-card").classList.add("is-hidden");
    }
    else{
        if (mode == 0){
            const res = await fetch("/addrows?id=" + id + "&trainNumber=" + trainNumber + "&stationName=" + stationName + "&arrivalDelay=" + arrivalDelay + "&arrivalDate=" + arrivalDate + "&isolation=" +isolation  + "&delay=" + delay  + "&currentServer=" + currentServer);

            if (res.ok == false){
                const err = await res.json();
                alert("ERROR: " + err.error);
            }
            else{
                document.getElementById("crud-card").classList.add("is-hidden");
                loadRows("/rows");
            }
        }
        else if (mode == 1){
            const res = await fetch("/editrows?trainNumber=" + trainNumber + "&stationName=" + stationName + "&arrivalDelay=" + arrivalDelay + "&arrivalDate=" + arrivalDate + "&selectedId=" + selectedId + "&isolation=" + isolation  + "&delay=" + delay  + "&currentServer=" + currentServer);
            
            if (res.ok == false){
                const err = await res.json();
                alert("ERROR: " + err.error);
            }
            else{
                document.getElementById("crud-card").classList.add("is-hidden");
                loadRows("/rows");
            }
        }
    }
});

server0Btn.addEventListener("click", async () => {
    currentServer = document.getElementById("servers-btn-server0").value;
    document.getElementById("title-block-text-3").textContent = "Server 0";
    loadRows("/rows");
});

server1Btn.addEventListener("click", async () => {
    currentServer = document.getElementById("servers-btn-server1").value;
    document.getElementById("title-block-text-3").textContent = "Server 1";
    loadRows("/rows");
});

server2Btn.addEventListener("click", async () => {
    currentServer = document.getElementById("servers-btn-server2").value;
    document.getElementById("title-block-text-3").textContent = "Server 2";
    loadRows("/rows");
});

