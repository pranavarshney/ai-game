// ==========================================
// GAME RESOURCE + COMPUTE INFRASTRUCTURE
// ==========================================

class GameResources {
    constructor() {
        this.compute = 1_000_000;
        this.funds = 50_000;
        this.computeRegenPerWeek = 50_000;
        this.fundIncomePerWeek = 2_000;
    }

    getCompute() { return this.compute; }

    spendCompute(amount) {
        if (amount > this.compute) return false;
        this.compute -= amount;
        this.updateUI();
        return true;
    }

    addCompute(amount) {
        this.compute += amount;
        this.updateUI();
    }

    getFunds() { return this.funds; }

    spendFunds(amount) {
        if (amount > this.funds) return false;
        this.funds -= amount;
        this.updateUI();
        return true;
    }

    earnFunds(amount) {
        this.funds += amount;
        this.updateUI();
    }

    weeklyTick() {
        this.compute += this.computeRegenPerWeek;
        this.funds += this.fundIncomePerWeek;
        this.updateUI();
    }

    canAffordCompute(amount) { return this.compute >= amount; }
    canAffordFunds(amount) { return this.funds >= amount; }

    updateUI() {
        const computeEl = document.getElementById("res-compute");
        const fundsEl = document.getElementById("res-funds");
        if (computeEl) computeEl.textContent = formatResourceNumber(this.compute);
        if (fundsEl) fundsEl.textContent = formatResourceNumber(this.funds);
    }
}

class ComputeManager {
    constructor() {
        this.baseYear = 2015;
        this.baseTflops = 7;
        this.serverCost = 15_000;
        this.gpusPerServer = 8;
        this.totalServers = 0;
        this.dataCentres = [];
        this.dataCentreCounter = 0;
    }

    getGpuTflopsForYear(year) {
        return this.baseTflops * (2 ** ((year - this.baseYear) / 2));
    }

    getLatestGpuReleaseYear(currentYear) {
        if (currentYear <= this.baseYear) return this.baseYear;
        return this.baseYear + Math.floor((currentYear - this.baseYear) / 2) * 2;
    }

    getCurrentGpuSpec(currentYear) {
        const releaseYear = this.getLatestGpuReleaseYear(currentYear);
        const tflops = this.getGpuTflopsForYear(releaseYear);
        const generation = Math.floor((releaseYear - this.baseYear) / 2) + 1;
        return {
            year: releaseYear,
            name: `Gen${generation} GPU`,
            tflops
        };
    }

    getGpuMarket(currentYear, entries = 8) {
        const latestYear = this.getLatestGpuReleaseYear(currentYear);
        const market = [];
        for (let year = this.baseYear; year <= latestYear + entries * 2; year += 2) {
            const generation = Math.floor((year - this.baseYear) / 2) + 1;
            market.push({ year, name: `Gen${generation} GPU`, tflops: this.getGpuTflopsForYear(year) });
        }
        return market;
    }

    getUnassignedServers() {
        const assigned = this.dataCentres.reduce((sum, dc) => sum + dc.servers, 0);
        return Math.max(0, this.totalServers - assigned);
    }

    buyServers(count) {
        const cleanCount = Math.floor(Number(count));
        if (cleanCount <= 0) return { ok: false, message: "Enter a valid server count." };
        const totalCost = cleanCount * this.serverCost;
        if (!gameResources.spendFunds(totalCost)) {
            return { ok: false, message: `Not enough funds. Need $${formatResourceNumber(totalCost)}.` };
        }
        this.totalServers += cleanCount;
        return { ok: true, message: `Purchased ${cleanCount} server(s) for $${formatResourceNumber(totalCost)}.` };
    }

    createDataCentre(name, servers) {
        const cleanServers = Math.floor(Number(servers));
        if (cleanServers <= 0) return { ok: false, message: "Servers must be at least 1." };
        if (cleanServers > this.getUnassignedServers()) {
            return { ok: false, message: `Only ${this.getUnassignedServers()} unassigned server(s) available.` };
        }

        this.dataCentreCounter += 1;
        this.dataCentres.push({
            id: this.dataCentreCounter,
            name: name || `Datacentre ${this.dataCentreCounter}`,
            servers: cleanServers,
            trainingServers: cleanServers,
            inferenceServers: 0,
            smallModelServers: 0
        });

        return { ok: true, message: "Datacentre created." };
    }

    updateAllocation(id, trainingServers, inferenceServers, smallModelServers) {
        const dc = this.dataCentres.find(item => item.id === id);
        if (!dc) return;
        const t = Math.max(0, Math.floor(Number(trainingServers)));
        const i = Math.max(0, Math.floor(Number(inferenceServers)));
        const s = Math.max(0, Math.floor(Number(smallModelServers)));
        const total = t + i + s;
        if (total <= dc.servers) {
            dc.trainingServers = t;
            dc.inferenceServers = i;
            dc.smallModelServers = s;
        }
    }

    getTrainingClusterTflops(currentYear) {
        const perServerTflops = this.getCurrentGpuSpec(currentYear).tflops * this.gpusPerServer;
        const trainingServers = this.dataCentres.reduce((sum, dc) => sum + dc.trainingServers, 0);
        return trainingServers * perServerTflops;
    }

    initUI() {
        const status = document.getElementById("dc-status");
        const buyInput = document.getElementById("buy-server-count");
        const buyBtn = document.getElementById("buy-servers-btn");
        const dcName = document.getElementById("dc-name");
        const dcServers = document.getElementById("dc-servers");
        const createBtn = document.getElementById("create-dc-btn");
        const list = document.getElementById("dc-list");

        const render = () => {
            const year = gameTimeline?.year || this.baseYear;
            const gpu = this.getCurrentGpuSpec(year);
            const perServer = gpu.tflops * this.gpusPerServer;

            document.getElementById("current-gpu-spec").textContent = `${gpu.name} (${gpu.year}) — ${gpu.tflops.toFixed(1)} TFLOPs`;
            document.getElementById("server-spec").textContent = `${perServer.toFixed(1)} TFLOPs/server (8 GPUs)`;
            document.getElementById("total-server-count").textContent = formatResourceNumber(this.totalServers);
            document.getElementById("unassigned-server-count").textContent = formatResourceNumber(this.getUnassignedServers());
            document.getElementById("training-cluster-tflops").textContent = formatResourceNumber(this.getTrainingClusterTflops(year));

            list.innerHTML = "";
            this.dataCentres.forEach(dc => {
                const card = document.createElement("div");
                card.className = "dc-card";
                card.innerHTML = `
                    <h4>${dc.name} <span>${dc.servers} servers</span></h4>
                    <div class="dc-grid">
                        <label>Training <input type="number" min="0" max="${dc.servers}" value="${dc.trainingServers}" data-field="trainingServers"></label>
                        <label>Inference <input type="number" min="0" max="${dc.servers}" value="${dc.inferenceServers}" data-field="inferenceServers"></label>
                        <label>Small Model <input type="number" min="0" max="${dc.servers}" value="${dc.smallModelServers}" data-field="smallModelServers"></label>
                    </div>
                    <small>Tip: Split 1000 servers into 4 datacentres of 250 and assign workloads independently.</small>
                `;
                const inputs = card.querySelectorAll("input");
                inputs.forEach(input => {
                    input.addEventListener("change", () => {
                        const next = {
                            trainingServers: Number(card.querySelector('[data-field="trainingServers"]').value),
                            inferenceServers: Number(card.querySelector('[data-field="inferenceServers"]').value),
                            smallModelServers: Number(card.querySelector('[data-field="smallModelServers"]').value)
                        };
                        if (next.trainingServers + next.inferenceServers + next.smallModelServers > dc.servers) {
                            status.textContent = `⚠️ ${dc.name}: allocation exceeds ${dc.servers} servers.`;
                            render();
                            return;
                        }
                        this.updateAllocation(dc.id, next.trainingServers, next.inferenceServers, next.smallModelServers);
                        status.textContent = `Updated ${dc.name} allocations.`;
                        render();
                    });
                });
                list.appendChild(card);
            });
        };

        buyBtn.addEventListener("click", () => {
            const result = this.buyServers(buyInput.value);
            status.textContent = result.message;
            render();
        });

        createBtn.addEventListener("click", () => {
            const result = this.createDataCentre(dcName.value.trim(), dcServers.value);
            status.textContent = result.message;
            if (result.ok) {
                dcName.value = "";
                dcServers.value = "";
            }
            render();
        });

        document.addEventListener("timeAdvance", render);
        render();
    }
}

function formatResourceNumber(num) {
    if (num >= 1_000_000_000_000) return (num / 1_000_000_000_000).toFixed(1) + "T";
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B";
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
    if (num >= 1_000) return Math.floor(num).toLocaleString();
    return Number(num).toFixed(1).replace(/\.0$/, "");
}

const gameResources = new GameResources();
const computeManager = new ComputeManager();
