// ==========================================
// MAIN APP — Wires UI, Timeline, Resources
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    // ---- REFERENCES ----
    const datasetGrid = document.getElementById("dataset-grid");
    const paramsDropdown = document.getElementById("model-params");
    const optimalTargetDisplay = document.getElementById("optimal-target");
    const estimatedCostDisplay = document.getElementById("estimated-cost");
    const totalAllocatedDisplay = document.getElementById("total-allocated");
    const currentDateDisplay = document.getElementById("current-date");
    const datasetInputs = {};

    // ---- TRAINED MODELS HISTORY ----
    const trainedModels = [];

    // ==========================================
    // 1. TIMELINE CONTROLS
    // ==========================================
    document.getElementById("btn-next-week").addEventListener("click", () => {
        gameTimeline.advanceWeek();
    });

    document.getElementById("btn-next-month").addEventListener("click", () => {
        gameTimeline.advanceMonth();
    });

    // Listen for any time advancement
    document.addEventListener("timeAdvance", (e) => {
        currentDateDisplay.textContent = e.detail.dateString;
        // Give passive resources each week
        const weeksAdvanced = e.detail.type === "month" ? 4 : 1;
        for (let i = 0; i < weeksAdvanced; i++) {
            gameResources.weeklyTick();
        }
        // Animate the date change
        currentDateDisplay.classList.add("date-flash");
        setTimeout(() => currentDateDisplay.classList.remove("date-flash"), 600);
    });

    // ==========================================
    // 2. DYNAMICALLY GENERATE DATASET INPUTS
    // ==========================================
    for (let dataName in DATASETS) {
        const div = document.createElement("div");
        div.className = "dataset-item";

        const label = document.createElement("label");
        label.textContent = dataName;

        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.value = "0";
        input.addEventListener("input", updateTotals);

        div.appendChild(label);
        div.appendChild(input);
        datasetGrid.appendChild(div);

        datasetInputs[dataName] = input;
    }

    // ==========================================
    // 3. UPDATE TOTALS & COST PREVIEW
    // ==========================================
    function updateTotals() {
        let total = 0;
        for (let key in datasetInputs) {
            total += Number(datasetInputs[key].value);
        }
        totalAllocatedDisplay.textContent = total;

        // Live cost preview
        const params = Number(paramsDropdown.value);
        const totalTokens = total * 1_000_000_000;
        const cost = params * totalTokens;
        estimatedCostDisplay.textContent = cost > 0 ? formatBillions(cost) + " units" : "—";
    }

    paramsDropdown.addEventListener("change", () => {
        let params = Number(paramsDropdown.value);
        let optimalRaw = params * 20;
        optimalTargetDisplay.textContent = formatBillions(optimalRaw);
        updateTotals(); // Recalculate cost preview
    });

    // ==========================================
    // 4. TRAIN MODEL LOGIC
    // ==========================================
    document.getElementById("train-btn").addEventListener("click", () => {
        const modelName = document.getElementById("model-name").value.trim();
        if (!modelName) {
            alert("Please enter a model name!");
            return;
        }

        const parameters = Number(paramsDropdown.value);

        // Create model
        let newModel = new LLMModel(modelName, parameters);

        // Add allocated data
        for (let dataName in datasetInputs) {
            let billionsAllocated = Number(datasetInputs[dataName].value);
            if (billionsAllocated > 0) {
                newModel.addTrainingData(dataName, billionsAllocated * 1_000_000_000);
            }
        }

        // Validation
        if (newModel.getTotalTokens() === 0) {
            alert("Your model needs training data! Allocate tokens to at least one dataset.");
            return;
        }

        // Check if player can afford compute
        const computeCost = newModel.getComputeCost();
        const scaledCost = Math.floor(computeCost / 1e12); // Scale cost down for gameplay
        if (!gameResources.canAffordCompute(scaledCost)) {
            alert(`Not enough compute! Need ${formatResourceNumber(scaledCost)} but you only have ${formatResourceNumber(gameResources.getCompute())}.`);
            return;
        }

        // Deduct resources
        gameResources.spendCompute(scaledCost);

        // Generate results
        const report = newModel.generateReport();
        report.trainedDate = gameTimeline.getDateString();
        displayResults(report);

        // Save to model history
        trainedModels.push(report);
        updateModelsLog();
    });

    // ==========================================
    // 5. DISPLAY RESULTS
    // ==========================================
    function displayResults(report) {
        document.getElementById("results-panel").style.display = "block";

        document.getElementById("res-efficiency").textContent = (report.efficiency * 100).toFixed(0) + "%";
        document.getElementById("res-cost").textContent = formatBillions(report.computeCost) + " Units";
        document.getElementById("res-date").textContent = report.trainedDate || "—";

        const barsContainer = document.getElementById("capabilities-bars");
        barsContainer.innerHTML = "";

        for (let cap in report.capabilities) {
            let score = report.capabilities[cap];
            let barColor = score >= 70 ? "var(--accent-green)" :
                           score >= 40 ? "var(--accent-blue)" :
                           "var(--accent-purple)";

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

            // Animate bar fill
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    row.querySelector(".cap-bar-fill").style.width = score + "%";
                });
            });
        }

        // Smooth scroll to results
        document.getElementById("results-panel").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // ==========================================
    // 6. TRAINED MODELS LOG
    // ==========================================
    function updateModelsLog() {
        const panel = document.getElementById("models-panel");
        const log = document.getElementById("models-log");
        if (trainedModels.length === 0) {
            panel.style.display = "none";
            return;
        }
        panel.style.display = "block";
        log.innerHTML = "";

        // Show newest first
        [...trainedModels].reverse().forEach((m, i) => {
            const card = document.createElement("div");
            card.className = "model-card";

            // Average capability score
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

    // ==========================================
    // INIT
    // ==========================================
    currentDateDisplay.textContent = gameTimeline.getDateString();
    gameResources.updateUI();
    updateTotals();
    paramsDropdown.dispatchEvent(new Event("change"));
});