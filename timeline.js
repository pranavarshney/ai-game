// ==========================================
// GAME TIMELINE SYSTEM
// ==========================================

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

const WEEKS_PER_MONTH = 4;

class GameTimeline {
    constructor(startYear = 2015, startMonth = 0) {
        this.year = startYear;
        this.month = startMonth;   // 0-indexed (0 = January)
        this.week = 1;             // 1-4
        this.totalWeeksElapsed = 0;
        this.listeners = [];
    }

    // Register a callback for time changes
    onAdvance(callback) {
        this.listeners.push(callback);
    }

    _notify(type) {
        const detail = {
            type,  // "week" or "month"
            year: this.year,
            month: this.month,
            week: this.week,
            totalWeeks: this.totalWeeksElapsed,
            dateString: this.getDateString()
        };
        this.listeners.forEach(fn => fn(detail));
        document.dispatchEvent(new CustomEvent("timeAdvance", { detail }));
    }

    advanceWeek() {
        this.week++;
        this.totalWeeksElapsed++;
        if (this.week > WEEKS_PER_MONTH) {
            this.week = 1;
            this._advanceMonthInternal();
        }
        this._notify("week");
    }

    advanceMonth() {
        // Fast-forward remaining weeks in this month, then advance
        const weeksToSkip = WEEKS_PER_MONTH - this.week + 1;
        this.totalWeeksElapsed += weeksToSkip;
        this.week = 1;
        this._advanceMonthInternal();
        this._notify("month");
    }

    _advanceMonthInternal() {
        this.month++;
        if (this.month > 11) {
            this.month = 0;
            this.year++;
        }
    }

    getMonthName() {
        return MONTH_NAMES[this.month];
    }

    getDateString() {
        return `${this.getMonthName()} ${this.year} — Week ${this.week}`;
    }

    getShortDate() {
        return `${this.getMonthName().substring(0, 3)} ${this.year}`;
    }

    // How many total months have passed since start
    getTotalMonths() {
        return Math.floor(this.totalWeeksElapsed / WEEKS_PER_MONTH);
    }
}

// Global singleton
const gameTimeline = new GameTimeline(2015, 0);
