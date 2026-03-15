// ==========================================
// 1️⃣ & 2️⃣ DATASETS & CAPABILITY SCORES
// ==========================================
const DATASETS = {
    "Wikipedia":            { weight: 2.0, capabilities: { math: 2, coding: 0, knowledge: 4, conversation: 1, creative: 0, instruction: 1, brainstorm: 0, reasoning: 2, realWorld: 1, safety: 1 } },
    "Academic Papers":      { weight: 2.0, capabilities: { math: 4, coding: 1, knowledge: 3, conversation: 0, creative: 0, instruction: 1, brainstorm: 0, reasoning: 4, realWorld: 0, safety: 1 } },
    "Textbooks":            { weight: 2.0, capabilities: { math: 4, coding: 1, knowledge: 3, conversation: 0, creative: 0, instruction: 2, brainstorm: 0, reasoning: 3, realWorld: 0, safety: 1 } },
    "Programming Code":     { weight: 1.5, capabilities: { math: 1, coding: 5, knowledge: 1, conversation: 0, creative: 0, instruction: 1, brainstorm: 0, reasoning: 2, realWorld: 0, safety: 0 } },
    "Technical Docs":       { weight: 2.0, capabilities: { math: 1, coding: 4, knowledge: 2, conversation: 0, creative: 0, instruction: 3, brainstorm: 0, reasoning: 1, realWorld: 0, safety: 0 } },
    "Educational Websites": { weight: 1.5, capabilities: { math: 2, coding: 1, knowledge: 3, conversation: 1, creative: 0, instruction: 3, brainstorm: 0, reasoning: 2, realWorld: 0, safety: 1 } },
    "News Articles":        { weight: 1.2, capabilities: { math: 0, coding: 0, knowledge: 3, conversation: 1, creative: 0, instruction: 0, brainstorm: 0, reasoning: 0, realWorld: 4, safety: 0 } },
    "Blogs":                { weight: 1.0, capabilities: { math: 0, coding: 0, knowledge: 1, conversation: 2, creative: 1, instruction: 0, brainstorm: 2, reasoning: 0, realWorld: 1, safety: 0 } },
    "Forums":               { weight: 1.0, capabilities: { math: 0, coding: 1, knowledge: 1, conversation: 3, creative: 0, instruction: 1, brainstorm: 1, reasoning: 0, realWorld: 1, safety: 0 } },
    "Reddit / Social":      { weight: 0.8, capabilities: { math: 0, coding: 0, knowledge: 1, conversation: 4, creative: 1, instruction: 0, brainstorm: 2, reasoning: 0, realWorld: 1, safety: 0 } },
    "Books / Literature":   { weight: 1.5, capabilities: { math: 0, coding: 0, knowledge: 2, conversation: 1, creative: 4, instruction: 0, brainstorm: 2, reasoning: 1, realWorld: 0, safety: 0 } },
    "Scientific Datasets":  { weight: 2.0, capabilities: { math: 3, coding: 1, knowledge: 3, conversation: 0, creative: 0, instruction: 1, brainstorm: 0, reasoning: 4, realWorld: 0, safety: 1 } },
    "Gov Publications":     { weight: 2.0, capabilities: { math: 1, coding: 0, knowledge: 4, conversation: 0, creative: 0, instruction: 1, brainstorm: 0, reasoning: 1, realWorld: 2, safety: 1 } },
    "Legal Documents":      { weight: 2.0, capabilities: { math: 1, coding: 0, knowledge: 3, conversation: 0, creative: 0, instruction: 2, brainstorm: 0, reasoning: 2, realWorld: 1, safety: 2 } },
    "Q&A Datasets":         { weight: 1.8, capabilities: { math: 1, coding: 1, knowledge: 1, conversation: 2, creative: 0, instruction: 4, brainstorm: 1, reasoning: 1, realWorld: 0, safety: 1 } },
    "Lecture Transcripts":  { weight: 1.2, capabilities: { math: 1, coding: 0, knowledge: 2, conversation: 2, creative: 0, instruction: 2, brainstorm: 1, reasoning: 1, realWorld: 0, safety: 0 } },
    "Product Reviews":      { weight: 0.8, capabilities: { math: 0, coding: 0, knowledge: 1, conversation: 2, creative: 0, instruction: 0, brainstorm: 1, reasoning: 0, realWorld: 1, safety: 0 } },
    "Chat Conversations":   { weight: 0.7, capabilities: { math: 0, coding: 0, knowledge: 0, conversation: 5, creative: 1, instruction: 2, brainstorm: 1, reasoning: 0, realWorld: 0, safety: 1 } },
    "OCR Documents":        { weight: 0.6, capabilities: { math: 1, coding: 0, knowledge: 2, conversation: 0, creative: 0, instruction: 0, brainstorm: 0, reasoning: 1, realWorld: 0, safety: 0 } },
    "Raw Web Crawl":        { weight: 0.5, capabilities: { math: 1, coding: 1, knowledge: 1, conversation: 1, creative: 1, instruction: 1, brainstorm: 1, reasoning: 1, realWorld: 1, safety: 0 } }
};

const CAPABILITIES_LIST = [
    "math", "coding", "knowledge", "conversation", "creative", 
    "instruction", "brainstorm", "reasoning", "realWorld", "safety"
];

// ==========================================
// CORE MODEL CLASS
// ==========================================
class LLMModel {
    constructor(name, parameters) {
        this.name = name;
        this.parameters = parameters; // Absolute number (e.g., 7,000,000,000 for 7B)
        this.trainingData = {}; // Stores tokens allocated to this model (in absolute numbers)
    }

    // Add tokens to a specific dataset for this model
    addTrainingData(datasetName, tokenAmount) {
        if (!DATASETS[datasetName]) {
            console.error(`Dataset ${datasetName} does not exist.`);
            return;
        }
        if (!this.trainingData[datasetName]) {
            this.trainingData[datasetName] = 0;
        }
        this.trainingData[datasetName] += tokenAmount;
    }

    // 4️⃣ & 5️⃣ Optimal Tokens
    getOptimalTokens() {
        return this.parameters * 20;
    }

    // Get strictly the raw amount of tokens added
    getTotalTokens() {
        return Object.values(this.trainingData).reduce((sum, tokens) => sum + tokens, 0);
    }

    // 6️⃣ Effective Token Formula
    getEffectiveTokens() {
        let effective = 0;
        for (const [dataset, tokens] of Object.entries(this.trainingData)) {
            effective += tokens * DATASETS[dataset].weight;
        }
        return effective;
    }

    // 7️⃣ Training Efficiency (Clamped 0.3 to 1.2)
    getEfficiency() {
        const optimal = this.getOptimalTokens();
        if (optimal === 0) return 0;
        const efficiency = this.getEffectiveTokens() / optimal;
        return Math.max(0.3, Math.min(1.2, efficiency));
    }

    // 8️⃣ Compute Cost
    getComputeCost() {
        return this.parameters * this.getTotalTokens();
    }

    // 9️⃣ & 🔟 Final Capability Scores Calculation
    calculateCapabilities() {
        let scores = {};
        const efficiency = this.getEfficiency();
        const paramLog = Math.log10(this.parameters); // e.g. ~9.84 for 7B

        // Initialize scores at 0
        CAPABILITIES_LIST.forEach(cap => scores[cap] = 0);

        // Calculate Capability Contribution
        for (const [dataset, tokens] of Object.entries(this.trainingData)) {
            const dataStats = DATASETS[dataset];
            
            // Convert tokens to Billions to prevent astronomical math explosions
            const tokensInBillions = tokens / 1_000_000_000;

            CAPABILITIES_LIST.forEach(cap => {
                const capabilityMultiplier = dataStats.capabilities[cap];
                // Tokens * TokenEffect
                scores[cap] += (tokensInBillions * capabilityMultiplier); 
            });
        }

        // Apply Efficiency, Formula, and Clamp
        CAPABILITIES_LIST.forEach(cap => {
            const baseGain = scores[cap];
            const adjustedGain = baseGain * efficiency;
            
            // Score = sqrt(AdjustedGain) * log10(Parameters)
            let finalScore = Math.sqrt(adjustedGain) * paramLog;

            // Clamp between 0 and 100
            scores[cap] = Math.max(0, Math.min(100, Math.round(finalScore * 10) / 10)); // Rounded to 1 decimal
        });

        return scores;
    }

    // Helper to generate a summary report of the model
    generateReport() {
        return {
            name: this.name,
            parameters: this.parameters,
            totalTokens: this.getTotalTokens(),
            optimalTokens: this.getOptimalTokens(),
            effectiveTokens: this.getEffectiveTokens(),
            efficiency: this.getEfficiency(),
            computeCost: this.getComputeCost(),
            capabilities: this.calculateCapabilities()
        };
    }
}

// Global utility functions for UI formatting
const formatBillions = (num) => {
    if (num >= 1e12) return (num / 1e12).toFixed(2) + "T";
    if (num >= 1e9) return (num / 1e9).toFixed(2) + "B";
    if (num >= 1e6) return (num / 1e6).toFixed(2) + "M";
    return num.toString();
};