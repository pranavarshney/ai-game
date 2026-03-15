// ==========================================
// GAME RESOURCE MANAGEMENT
// ==========================================

class GameResources {
    constructor() {
        this.compute = 1_000_000;          // Starting compute units
        this.funds = 50_000;               // Starting funds ($)
        this.computeRegenPerWeek = 50_000;  // Passive compute gain per week
        this.fundIncomePerWeek = 2_000;     // Passive income per week
    }

    // --- Compute ---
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

    // --- Funds ---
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

    // --- Weekly Tick (called on each week advance) ---
    weeklyTick() {
        this.compute += this.computeRegenPerWeek;
        this.funds += this.fundIncomePerWeek;
        this.updateUI();
    }

    // --- Can afford check ---
    canAffordCompute(amount) { return this.compute >= amount; }
    canAffordFunds(amount) { return this.funds >= amount; }

    // --- Update the header display ---
    updateUI() {
        const computeEl = document.getElementById("res-compute");
        const fundsEl = document.getElementById("res-funds");
        if (computeEl) computeEl.textContent = formatResourceNumber(this.compute);
        if (fundsEl) fundsEl.textContent = formatResourceNumber(this.funds);
    }
}

// Utility: format large numbers nicely
function formatResourceNumber(num) {
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B";
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
    if (num >= 1_000) return Math.floor(num).toLocaleString();
    return num.toString();
}

// Global singleton
const gameResources = new GameResources();
