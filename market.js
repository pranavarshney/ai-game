// ==========================================
// MARKET WINDOW — USERS, LOAD, REVENUE
// ==========================================

class MarketSimulation {
    constructor() {
        this.baseUsers = 50_000;
        this.userCap = 1_000_000_000;
        this.avgRequestsPerUser = 6;
        this.inputTokens = 400;
        this.outputTokens = 200;
        this.baseCostPerToken = 0.0000002;

        this.currentModelParams = 7_000_000_000;

        this.plans = {
            free: { name: "Free", price: 0, share: 60, requestLimit: 4 },
            plus: { name: "Plus", price: 20, share: 25, requestLimit: 15 },
            pro: { name: "Pro", price: 80, share: 12, requestLimit: 60 },
            ultra: { name: "Ultra", price: 200, share: 3, requestLimit: 150 }
        };
    }

    getPotentialUsers(year) {
        return Math.min(this.userCap, this.baseUsers * (1.8 ** (year - 2015)));
    }

    calculate(year) {
        const users = this.getPotentialUsers(year);
        const tokensPerRequest = this.inputTokens + this.outputTokens;

        const totalPlanShare = Object.values(this.plans).reduce((s, p) => s + p.share, 0) || 1;
        const normalizedPlans = Object.values(this.plans).map(plan => ({
            ...plan,
            normalizedShare: plan.share / totalPlanShare
        }));

        const dailyRequests = normalizedPlans.reduce((sum, plan) => {
            const planUsers = users * plan.normalizedShare;
            const perUserRequests = Math.min(this.avgRequestsPerUser, plan.requestLimit);
            return sum + planUsers * perUserRequests;
        }, 0);

        const dailyTokens = dailyRequests * tokensPerRequest;
        const requiredTokensPerSec = dailyTokens / 86400;

        const inferenceFlopsPerToken = 2 * this.currentModelParams;
        const totalInferenceFlops = dailyTokens * inferenceFlopsPerToken;

        const gpuTflops = computeManager.getCurrentGpuSpec(year).tflops;
        const tokensPerSecondPerGpu = (gpuTflops * 1e12) / inferenceFlopsPerToken;
        const inferenceServers = computeManager.dataCentres.reduce((sum, dc) => sum + dc.inferenceServers, 0);
        const gpuCount = inferenceServers * computeManager.gpusPerServer;
        const clusterTokensPerSec = tokensPerSecondPerGpu * gpuCount;
        const load = clusterTokensPerSec > 0 ? requiredTokensPerSec / clusterTokensPerSec : Infinity;

        const costPerToken = (this.currentModelParams / 1e9) * this.baseCostPerToken;
        const dailyCost = dailyTokens * costPerToken;

        const monthlyRevenue = normalizedPlans.reduce((sum, plan) => {
            const planUsers = users * plan.normalizedShare;
            return sum + planUsers * plan.price;
        }, 0);

        return {
            users,
            dailyRequests,
            tokensPerRequest,
            dailyTokens,
            requiredTokensPerSec,
            inferenceFlopsPerToken,
            totalInferenceFlops,
            tokensPerSecondPerGpu,
            gpuCount,
            clusterTokensPerSec,
            load,
            dailyCost,
            monthlyRevenue,
            dailyRevenue: monthlyRevenue / 30
        };
    }

    initUI() {
        const bindNum = (id, onChange) => {
            const el = document.getElementById(id);
            el.addEventListener("input", () => onChange(Number(el.value)));
            return el;
        };

        bindNum("avg-requests", value => { this.avgRequestsPerUser = Math.max(0, value || 0); this.render(); });
        bindNum("input-tokens", value => { this.inputTokens = Math.max(1, value || 1); this.render(); });
        bindNum("output-tokens", value => { this.outputTokens = Math.max(1, value || 1); this.render(); });

        Object.keys(this.plans).forEach(key => {
            bindNum(`${key}-share`, value => { this.plans[key].share = Math.max(0, value || 0); this.render(); });
            bindNum(`${key}-price`, value => { this.plans[key].price = Math.max(0, value || 0); this.render(); });
            bindNum(`${key}-limit`, value => { this.plans[key].requestLimit = Math.max(0, value || 0); this.render(); });
        });

        document.addEventListener("timeAdvance", () => this.render());
        document.addEventListener("modelTrained", (e) => {
            this.currentModelParams = e.detail.parameters;
            this.render();
        });

        this.render();
    }

    render() {
        const year = gameTimeline.year;
        const stats = this.calculate(year);

        const set = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };

        set("market-potential-users", formatResourceNumber(stats.users));
        set("market-daily-requests", formatResourceNumber(stats.dailyRequests));
        set("market-daily-tokens", formatResourceNumber(stats.dailyTokens));
        set("market-required-tps", formatResourceNumber(stats.requiredTokensPerSec));
        set("market-cluster-tps", stats.clusterTokensPerSec === 0 ? "0" : formatResourceNumber(stats.clusterTokensPerSec));
        set("market-daily-cost", `$${formatResourceNumber(stats.dailyCost)}`);
        set("market-monthly-revenue", `$${formatResourceNumber(stats.monthlyRevenue)}`);
        set("market-daily-profit", `$${formatResourceNumber(stats.dailyRevenue - stats.dailyCost)}`);
        set("market-gpu-throughput", `${stats.tokensPerSecondPerGpu.toFixed(2)} tok/s per GPU`);
        set("market-load", Number.isFinite(stats.load) ? `${(stats.load * 100).toFixed(1)}%` : "∞ (no inference servers)");

        const loadEl = document.getElementById("market-load");
        if (loadEl) {
            loadEl.classList.toggle("warning-text", stats.load > 1);
        }
    }
}

window.marketSimulation = new MarketSimulation();
