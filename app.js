// ==========================================
// MAIN APP — Wires UI, Timeline, Resources
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    const datasetGrid = document.getElementById("dataset-grid");
    const paramsInput = document.getElementById("model-params");
    const paramsDisplay = document.getElementById("params-readable");
    const optimalTargetDisplay = document.getElementById("optimal-target");
    const estimatedCostDisplay = document.getElementById("estimated-cost");
    const totalAllocatedDisplay = document.getElementById("total-allocated");
    const currentDateDisplay = document.getElementById("current-date");
    const tokenCapNote = document.getElementById("token-cap-note");
    const datasetInputs = {};

    const trainedModels = [];

    document.getElementById("btn-next-week").addEventListener("click", () => gameTimeline.advanceWeek());
    document.getElementById("btn-next-month").addEventListener("click", () => gameTimeline.advanceMonth());

    document.addEventListener("timeAdvance", (e) => {
        currentDateDisplay.textContent = e.detail.dateString;
        const weeksAdvanced = e.detail.type === "month" ? 4 : 1;
        for (let i = 0; i < weeksAdvanced; i++) gameResources.weeklyTick();
        currentDateDisplay.classList.add("date-flash");
        setTimeout(() => currentDateDisplay.classList.remove("date-flash"), 600);
    });

    for (const dataName in DATASETS) {
        const div = document.createElement("div");
        div.className = "dataset-item";

        const label = document.createElement("label");
        label.textContent = dataName;

        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "0.001";
        input.value = "0";
        input.addEventListener("input", updateTotals);

        div.appendChild(label);
        div.appendChild(input);
        datasetGrid.appendChild(div);

        datasetInputs[dataName] = input;
    }

    function getValidatedParams() {
        const min = 1_000_000;
        const max = 1_000_000_000_000_000;
        let params = Math.floor(Number(paramsInput.value));
        if (!Number.isFinite(params)) params = 7_000_000_000;
        params = Math.max(min, Math.min(max, params));
        paramsInput.value = String(params);
        paramsDisplay.textContent = formatBillions(params);
        return params;
    }

    function updateTotals() {
        let totalBillions = 0;
        for (const key in datasetInputs) totalBillions += Number(datasetInputs[key].value);

        const params = getValidatedParams();
        const totalTokens = totalBillions * 1_000_000_000;
        const optimalRaw = params * 20;
        const cost = params * totalTokens;

        totalAllocatedDisplay.textContent = totalBillions.toFixed(3).replace(/\.0+$/, "");
        optimalTargetDisplay.textContent = formatBillions(optimalRaw);
        estimatedCostDisplay.textContent = cost > 0 ? `${formatBillions(cost)} units` : "—";

        if (totalTokens > optimalRaw) {
            tokenCapNote.textContent = `⚠️ Token cap exceeded. Max allowed for this model: ${formatBillions(optimalRaw)}.`;
            tokenCapNote.classList.add("warning-text");
        } else {
            tokenCapNote.textContent = "Token allocation is within the Chinchilla target (20x parameters).";
            tokenCapNote.classList.remove("warning-text");
        }
    }

    paramsInput.addEventListener("input", updateTotals);

    document.getElementById("train-btn").addEventListener("click", () => {
        const modelName = document.getElementById("model-name").value.trim();
        if (!modelName) {
            alert("Please enter a model name!");
            return;
        }

        const parameters = getValidatedParams();
        const newModel = new LLMModel(modelName, parameters);

        for (const dataName in datasetInputs) {
            const billionsAllocated = Number(datasetInputs[dataName].value);
            if (billionsAllocated > 0) newModel.addTrainingData(dataName, billionsAllocated * 1_000_000_000);
        }

        if (newModel.getTotalTokens() === 0) {
            alert("Your model needs training data! Allocate tokens to at least one dataset.");
            return;
        }

        if (newModel.getTotalTokens() > newModel.getOptimalTokens()) {
            alert(`Too many tokens allocated. This model supports up to ${formatBillions(newModel.getOptimalTokens())} tokens.`);
            return;
        }

        const computeCost = newModel.getComputeCost();
        const scaledCost = Math.floor(computeCost / 1e12);
        if (!gameResources.canAffordCompute(scaledCost)) {
            alert(`Not enough compute! Need ${formatResourceNumber(scaledCost)} but you only have ${formatResourceNumber(gameResources.getCompute())}.`);
            return;
        }

        gameResources.spendCompute(scaledCost);

        const report = newModel.generateReport();
        report.trainedDate = gameTimeline.getDateString();

        const clusterTflops = computeManager.getTrainingClusterTflops(gameTimeline.year);
        report.trainingClusterTflops = clusterTflops;
        report.trainingTimeSeconds = clusterTflops > 0 ? report.computeCost / (clusterTflops * 1e12) : null;

        displayResults(report);
        trainedModels.push(report);
        updateModelsLog();

        document.dispatchEvent(new CustomEvent("modelTrained", { detail: report }));
    });

    function displayResults(report) {
        document.getElementById("results-panel").style.display = "block";

        document.getElementById("res-efficiency").textContent = `${(report.efficiency * 100).toFixed(0)}%`;
        document.getElementById("res-cost").textContent = `${formatBillions(report.computeCost)} Units`;
        document.getElementById("res-date").textContent = report.trainedDate || "—";

        const trainingTimeEl = document.getElementById("res-training-time");
        if (trainingTimeEl) {
            trainingTimeEl.textContent = report.trainingTimeSeconds === null
                ? "No training servers assigned"
                : `${formatDuration(report.trainingTimeSeconds)} (${report.trainingTimeSeconds.toFixed(2)}s)`;
        }

        const barsContainer = document.getElementById("capabilities-bars");
        barsContainer.innerHTML = "";

        for (const cap in report.capabilities) {
            const score = report.capabilities[cap];
            const barColor = score >= 70 ? "var(--accent-green)" : score >= 40 ? "var(--accent-blue)" : "var(--accent-purple)";

            const row = document.createElement("div");
            row.className = "cap-row";
            row.innerHTML = `
                <div class="cap-label">${cap}</div>
                <div class="cap-bar-bg">
                    <div class="cap-bar-fill" style="width: 0%; background: linear-gradient(90deg, ${barColor}, ${barColor}dd);"></div>
                    <div class="cap-score">${score}</div>
                </div>
            `;
            barsContainer.appendChild(row);
            requestAnimationFrame(() => requestAnimationFrame(() => { row.querySelector(".cap-bar-fill").style.width = `${score}%`; }));
        }

        document.getElementById("results-panel").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function updateModelsLog() {
        const panel = document.getElementById("models-panel");
        const log = document.getElementById("models-log");
        if (trainedModels.length === 0) {
            panel.style.display = "none";
            return;
        }

        panel.style.display = "block";
        log.innerHTML = "";

        [...trainedModels].reverse().forEach((m) => {
            const card = document.createElement("div");
            card.className = "model-card";
            const caps = Object.values(m.capabilities);
            const avgScore = (caps.reduce((a, b) => a + b, 0) / caps.length).toFixed(1);

            card.innerHTML = `
                <div class="model-card-header">
                    <strong>${m.name}</strong>
                    <span class="model-params">${formatBillions(m.parameters)} params</span>
                </div>
                <div class="model-card-body">
                    <span>📅 ${m.trainedDate || "Unknown"}</span>
                    <span>⚡ Efficiency: ${(m.efficiency * 100).toFixed(0)}%</span>
                    <span>🎯 Avg Score: ${avgScore}</span>
                </div>
            `;
            log.appendChild(card);
        });
    }

    function formatDuration(seconds) {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        if (days > 0) return `${days}d ${hours}h ${mins}m`;
        if (hours > 0) return `${hours}h ${mins}m`;
        if (mins > 0) return `${mins}m`;
        return `${Math.round(seconds)}s`;
    }

    currentDateDisplay.textContent = gameTimeline.getDateString();
    gameResources.updateUI();
    computeManager.initUI();
    if (window.marketSimulation) window.marketSimulation.initUI();
    updateTotals();
});
