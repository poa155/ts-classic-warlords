/**
 * TS Online Classic - Skill Engine & State Manager
 * Standalone ES6 Class with Zero External Dependencies.
 *
 * Implements:
 * - Mathematical formula parity matching canonical Excel model (TS skill calculation V2.xlsm)
 * - Bidirectional DAG dependency resolution (Forward auto-unlock & Cascading recursive downgrade)
 * - State persistence via URL Hash (#elem=...&sk=...) and LocalStorage (5 loadout slots)
 * - Reactive Publisher/Subscriber event notification pattern
 * - Universal UMD/ESM dual export (browser window.TSSkillEngine, CommonJS module.exports)
 */

(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = engine;
    module.exports.TSSkillEngine = engine;
    module.exports.default = engine;
  }
  if (typeof exports === 'object') {
    exports.TSSkillEngine = engine;
  }
  if (typeof root === 'object' && root) {
    root.TSSkillEngine = engine;
  }
  if (typeof window === 'object' && window) {
    window.TSSkillEngine = engine;
  }
  if (typeof globalThis === 'object' && globalThis) {
    globalThis.TSSkillEngine = engine;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this)), function () {
  'use strict';

  const ELEM_MAP = {
    'ดิน': 'earth',
    'น้ำ': 'water',
    'ไฟ': 'fire',
    'ลม': 'wind',
    'earth': 'earth',
    'water': 'water',
    'fire': 'fire',
    'wind': 'wind'
  };

  const sharedMemorySlots = {};

  const OPPOSING_ELEMENT = {
    earth: 'fire',
    fire: 'earth',
    water: 'wind',
    wind: 'water'
  };

  // Order strictly matches [TOP, RIGHT, BOTTOM, LEFT] on SkillTreeLine6.png
  // TOP -> Slots 1,2 | RIGHT -> Slots 3,4 | BOTTOM -> Slots 5,6 | LEFT -> Slots 7,8
  const REBORN2_TITLES = {
    'จอมทัพ': [14039, 14040, 14041, 14042],
    'จอมยุทธ': [14043, 14044, 14045, 14046],
    'กุนซือ': [14047, 14048, 14049, 14050],
    'เซียน': [14051, 14052, 14053, 14054]
  };

  const TITLE_DIR_TO_SLOTS = [
    [1, 2], // 0: TOP
    [3, 4], // 1: RIGHT
    [5, 6], // 2: BOTTOM
    [7, 8]  // 3: LEFT
  ];

  // RB1 starter skill -> eligible Pre-Reborn end-of-branch (leaf) skills of that element (OR requirement: at least 1)
  const RB1_STARTER_TO_LEAVES = {
    10020: [10009, 10011, 10012, 10013, 10014, 10015], // ดิน: คาถาแผ่นดินไหว
    11020: [11012, 11013, 11014, 11015],               // น้ำ: คาถาใจวารี
    12020: [12013, 12014, 12015],                      // ไฟ: เวทย์ตะวันเพลิง
    13019: [13009, 13012, 13013, 13014]                // ลม: เวทย์ลมทรนง
  };

  const ELEM_TO_RB1_STARTER = {
    earth: 10020,
    water: 11020,
    fire: 12020,
    wind: 13019
  };

  const RB1_STARTER_IDS = [10020, 11020, 12020, 13019];

  class TSSkillEngine {
    /**
     * @param {Object} skillsData - Raw skills dictionary or wrapped { skills: { ... }, tabs: { ... } }
     */
    constructor(skillsData = null) {
      this.skills = (skillsData && skillsData.skills) ? skillsData.skills : (skillsData || {});

      this.state = {
        element: 'earth',      // 'earth' | 'water' | 'fire' | 'wind'
        rebornTier: 0,         // Auto-derived from rb1Level & rb2Level: 0 | 1 | 2
        level: 180,
        rb1Level: 0,
        rb2Level: 0,
        questPoints: 0,        // 0..8 (Unreborn) or 0..1 (RB1/RB2)
        skillMedicine: 0,      // 0..10 (+1 skill point each)
        acupoints: 0,          // Kept as alias/legacy mirror of skillMedicine
        bluePearls: 0,         // 0..12 (+1 skill point each)
        allocations: {},       // skill_id -> level (1..maxLevel)
        rb2Slots: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null, 8: null }
      };

      this.ancestorMap = {};   // skill_id -> Array of prerequisite IDs
      this.descendantMap = {}; // skill_id -> Array of dependent child IDs
      this.subscribers = new Set();
      this.memorySlots = {};
      this.lastBlockReason = null;
      this.lastEventInfo = null;

      this.buildGraph();
    }

    /**
     * Builds bidirectional Directed Acyclic Graph (DAG) for all known skills.
     */
    buildGraph() {
      for (const [idStr, skill] of Object.entries(this.skills)) {
        const id = Number(idStr);
        let prereqs = [];
        if (Array.isArray(skill.prerequisites) && skill.prerequisites.length > 0) {
          prereqs = skill.prerequisites.map(Number);
        } else if (skill.prereqId && Number(skill.prereqId) > 0) {
          prereqs = [Number(skill.prereqId)];
        }

        this.ancestorMap[id] = prereqs;

        for (const pId of prereqs) {
          if (!this.descendantMap[pId]) {
            this.descendantMap[pId] = [];
          }
          if (!this.descendantMap[pId].includes(id)) {
            this.descendantMap[pId].push(id);
          }
        }
      }
    }

    // ==========================================
    // MATHEMATICAL FORMULAS (EXCEL PARITY)
    // ==========================================

    /**
     * Calculate Reborn Bonus points based on RB1 and RB2 levels.
     * Excel Formula (Main!B5):
     * =IF(B4=0,ROUNDDOWN(B3/5,0),ROUNDDOWN(B3/3,0)+ROUNDDOWN(B4/3,0))
     *
     * Rules:
     * - Minimum eligible level for Reborn is 120.
     * - If rb1 < 120 -> 0 bonus points.
     * - If rb2 < 120 (including 0) -> Math.floor(rb1 / 5).
     * - If rb2 >= 120 -> Math.floor(rb1 / 3) + Math.floor(rb2 / 3).
     */
    static calculateRebornBonus(rb1, rb2) {
      const r1 = parseInt(rb1, 10) || 0;
      const r2 = parseInt(rb2, 10) || 0;
      if (r1 < 120) return 0;
      if (r2 < 120) {
        return Math.floor(r1 / 5);
      }
      return Math.floor(r1 / 3) + Math.floor(r2 / 3);
    }

    calculateRebornBonus(rb1, rb2) {
      return TSSkillEngine.calculateRebornBonus(rb1, rb2);
    }

    getRebornBonus() {
      return TSSkillEngine.calculateRebornBonus(this.state.rb1Level, this.state.rb2Level);
    }

    /**
     * Total Available Skill Points.
     * Total = (Level - 1) + Reborn Bonus + Quest Points + Acupoints + Blue Pearls (0..12)
     */
    getTotalPoints() {
      const lv = this.state.level < 1 ? 0 : this.state.level;
      const basePoints = lv > 0 ? (lv - 1) : 0;
      return basePoints + this.getBonusPointsTotal();
    }

    getBonusPointsTotal() {
      return this.getRebornBonus()
        + (this.state.questPoints || 0)
        + (this.state.skillMedicine || 0)
        + (this.state.bluePearls || 0);
    }

    getMaxQuestPoints() {
      return this.state.rebornTier === 0 ? 8 : 1;
    }

    /**
     * Minimum Character Level required to afford currently allocated skills.
     */
    getRequiredLevel() {
      const used = this.getPointsUsed();
      const bonuses = this.getBonusPointsTotal();
      return 1 + Math.max(0, used - bonuses);
    }

    /**
     * Point Cost for a Skill at targetLevel.
     * Excel Formula (Skill!N):
     * =IF(M>0, (IF(CharElem = SkillElem, 1, 2) * BaseCost) + (TargetLevel - 1), 0)
     *
     * Rules:
     * - If targetLevel <= 0: cost is 0.
     * - Base multiplier is 2 for Cross-Element (when skill is elemental and CharElem != SkillElem).
     * - Multiplier is strictly 1 for Matching Element, Neutral, Spirit, and Reborn 2 Job skills.
     * - Level increment (TargetLevel - 1) is strictly linear and never multiplied by 2.
     */
    getSkillCost(skillId, targetLevel) {
      const lvl = parseInt(targetLevel, 10);
      if (isNaN(lvl) || lvl <= 0) return 0;
      const id = Number(skillId);
      const skill = this.skills[id];
      if (!skill) return 0;

      const baseCost = skill.baseCost || skill.cost || 1;
      const normChar = ELEM_MAP[this.state.element] || this.state.element;
      const normSkill = ELEM_MAP[skill.element] || skill.element;

      const isElemental = ['earth', 'water', 'fire', 'wind'].includes(normSkill);
      const isCross = isElemental && (normChar !== normSkill);
      const multiplier = isCross ? 2 : 1;

      return (multiplier * baseCost) + (lvl - 1);
    }

    /**
     * Total Skill Points Used across all allocated skills.
     */
    getPointsUsed() {
      let total = 0;
      for (const [idStr, lvl] of Object.entries(this.state.allocations)) {
        if (lvl > 0) {
          total += this.getSkillCost(Number(idStr), lvl);
        }
      }
      return total;
    }

    /**
     * Remaining Skill Points Available (Total - Used).
     * Can evaluate to negative numbers to indicate over-budget state.
     */
    getRemainingPoints() {
      return this.getTotalPoints() - this.getPointsUsed();
    }

    // ==========================================
    // STATE ACCESSORS & MUTATORS
    // ==========================================

    getState() {
      return JSON.parse(JSON.stringify(this.state));
    }

    getOpposingElement(element = this.state.element) {
      const norm = ELEM_MAP[element] || element;
      return OPPOSING_ELEMENT[norm] || null;
    }

    isElementBlocked(element) {
      if (!element) return false;
      const norm = ELEM_MAP[element] || element;
      return norm === this.getOpposingElement(this.state.element);
    }

    setCharacterElement(element) {
      if (!element) return;
      const norm = ELEM_MAP[element] || element;
      if (this.state.element !== norm) {
        this.state.element = norm;
        const opposing = OPPOSING_ELEMENT[norm];
        let removedCount = 0;

        if (opposing) {
          const allocatedIds = Object.keys(this.state.allocations).map(Number);
          for (const id of allocatedIds) {
            if (!this.state.allocations[id]) continue;
            const skill = this.skills[id];
            const skillElem = skill ? (ELEM_MAP[skill.element] || skill.element) : null;
            if (skillElem === opposing) {
              delete this.state.allocations[id];
              this._removeSkillFromRb2Slots(id);
              this._downgradeDescendantsSilent(id);
              removedCount++;
            }
          }
          this._enforceOrPrerequisites();
          this._pruneLockedRb2Slots();
        }

        this.lastEventInfo = removedCount > 0
          ? { type: 'OPPOSING_RESET', element: norm, opposing, removedCount }
          : null;
        this.notify();
      }
    }

    setRebornTier(tier) {
      const t = Math.max(0, Math.min(2, parseInt(tier, 10) || 0));
      if (this.state.rebornTier === t) return;
      this.state.rebornTier = t;

      // Clean up skills that require a higher reborn tier
      const allocatedIds = Object.keys(this.state.allocations).map(Number);
      for (const id of allocatedIds) {
        const skill = this.skills[id];
        if (!skill) continue;
        const reqTier = this.getSkillRebornRequirement(id);
        if (reqTier > t) {
          delete this.state.allocations[id];
          this._removeSkillFromRb2Slots(id);
        }
      }
      this._pruneLockedRb2Slots();
      this.notify();
    }

    setBluePearls(count) {
      const c = this.state.rebornTier < 2 ? 0 : Math.max(0, Math.min(12, parseInt(count, 10) || 0));
      if (this.state.bluePearls !== c) {
        this.state.bluePearls = c;
        this.notify();
      }
    }

    setCharacterLevel(level) {
      const parsed = parseInt(level, 10);
      const clamped = Math.max(1, Math.min(200, isNaN(parsed) ? 1 : parsed));
      if (this.state.level !== clamped) {
        this.state.level = clamped;
        this.notify();
      }
    }

    setRebornLevels(rb1, rb2, enforceMin = true) {
      let r1 = parseInt(rb1, 10);
      let r2 = parseInt(rb2, 10);
      r1 = isNaN(r1) || r1 <= 0 ? 0 : Math.min(200, r1);
      r2 = isNaN(r2) || r2 <= 0 ? 0 : Math.min(200, r2);

      // Game rule: RB1 requires >= 120, RB2 requires RB1 >= 120 & RB2 >= 120
      // Auto-bump previous tier to 120 when entering RB2 (or RB1)
      let autoBumped = false;
      if (r2 > 0) {
        if (enforceMin && r2 < 120) {
          r2 = 120;
          autoBumped = true;
        }
        if (r1 < 120) {
          r1 = 120;
          autoBumped = true;
        }
      } else if (r1 > 0) {
        if (enforceMin && r1 < 120) {
          r1 = 120;
          autoBumped = true;
        }
      }

      const newTier = r2 > 0 ? 2 : (r1 > 0 ? 1 : 0);
      const changed = (this.state.rb1Level !== r1 || this.state.rb2Level !== r2 || this.state.rebornTier !== newTier);
      if (!changed) return;

      this.state.rb1Level = r1;
      this.state.rb2Level = r2;
      this.state.rebornTier = newTier;

      // Clamp quest points to tier cap (8 for Unreborn, 1 for RB1/RB2)
      const maxQ = this.getMaxQuestPoints();
      if (this.state.questPoints > maxQ) {
        this.state.questPoints = maxQ;
      }

      // Blue Pearls only available at Reborn 2
      if (newTier < 2 && this.state.bluePearls !== 0) {
        this.state.bluePearls = 0;
      }

      // Prune skills that require a higher reborn tier
      const allocatedIds = Object.keys(this.state.allocations).map(Number);
      for (const id of allocatedIds) {
        const reqTier = this.getSkillRebornRequirement(id);
        if (reqTier > newTier) {
          delete this.state.allocations[id];
          this._removeSkillFromRb2Slots(id);
        }
      }
      this._enforceOrPrerequisites();
      this._pruneLockedRb2Slots();

      if (autoBumped) {
        this.lastEventInfo = { type: 'LEVEL_AUTO_BUMPED', rb1: r1, rb2: r2, tier: newTier };
      }
      this.notify();
    }

    setBonusPoints(quest, skillMedicine) {
      const maxQ = this.getMaxQuestPoints();
      const q = Math.max(0, Math.min(maxQ, parseInt(quest, 10) || 0));
      const med = Math.max(0, Math.min(10, parseInt(skillMedicine, 10) || 0));
      if (this.state.questPoints !== q || this.state.skillMedicine !== med) {
        this.state.questPoints = q;
        this.state.skillMedicine = med;
        this.state.acupoints = med;
        this.notify();
      }
    }

    // ==========================================
    // BIDIRECTIONAL DAG RESOLUTION
    // ==========================================

    /**
     * Sets a skill level with bidirectional DAG validation:
     * - Forward Auto-Unlock: Learning/increasing a child skill unlocks all ancestor prerequisites to minimum level 1.
     * - Cascading Downgrade: Decrementing a skill to 0 recursively downgrades dependent child skills to 0.
     */
    setSkillLevel(skillId, targetLevel) {
      const id = Number(skillId);
      const skill = this.skills[id];
      if (!skill) return false;

      const max = skill.maxLevel || 10;
      const parsed = parseInt(targetLevel, 10);
      const cleanTarget = Math.max(0, Math.min(max, isNaN(parsed) ? 0 : parsed));
      const cur = this.state.allocations[id] || 0;

      if (cur === cleanTarget) return true;

      this.lastBlockReason = null;
      this.lastEventInfo = null;

      if (cleanTarget > 0) {
        if (!this.canLearnSkill(id)) {
          return false;
        }
        // If RB2 elemental skill and not yet assigned to a slot, assign to lowest unlocked empty slot
        if (this.isRb2ElemSkill(id) && !this.getSlotForRb2Skill(id)) {
          const openSlot = this.getFirstEmptyUnlockedRb2Slot();
          if (!openSlot) {
            this.lastBlockReason = 'NO_RB2_SLOT';
            return false;
          }
          this.state.rb2Slots[openSlot] = id;
        }
        this.unlockAncestors(id);
        this.state.allocations[id] = cleanTarget;
      } else {
        delete this.state.allocations[id];
        this._removeSkillFromRb2Slots(id);
        this._downgradeDescendantsSilent(id);
        this._enforceOrPrerequisites();
        const pruned = this._pruneLockedRb2Slots();
        if (pruned > 0) {
          this.lastEventInfo = { type: 'RB2_SLOTS_PRUNED', count: pruned };
        }
      }

      this.notify();
      return true;
    }

    /**
     * Recursively unlocks all ancestor prerequisites up to at least level 1.
     * Preserves any existing higher level investments on ancestors.
     */
    unlockAncestors(skillId) {
      const skill = this.skills[skillId];
      const prereqs = this.ancestorMap[skillId] || [];
      if (prereqs.length === 0) return;

      if (skill && skill.prereqMode === 'or') {
        // OR prerequisite: if ANY prerequisite is already learned, do not auto-unlock others
        const alreadySatisfied = prereqs.some(pId => (this.state.allocations[pId] || 0) >= 1);
        if (!alreadySatisfied) {
          const defaultPrereq = prereqs[0];
          this.unlockAncestors(defaultPrereq);
          this.state.allocations[defaultPrereq] = 1;
        }
        return;
      }

      for (const pId of prereqs) {
        const curLvl = this.state.allocations[pId] || 0;
        if (curLvl < 1) {
          this.unlockAncestors(pId);
          this.state.allocations[pId] = 1;
        }
      }
    }

    /**
     * Recursively downgrades dependent child skills when a prerequisite is removed.
     * Respects prereqMode === 'or' (keeps child if another OR-prerequisite is still learned).
     */
    _downgradeDescendantsSilent(skillId) {
      const children = this.descendantMap[skillId] || [];
      for (const cId of children) {
        if (!this.state.allocations[cId]) continue;
        const childSkill = this.skills[cId];
        if (childSkill && childSkill.prereqMode === 'or') {
          const childPrereqs = this.ancestorMap[cId] || [];
          const stillSatisfied = childPrereqs.some(pId => (this.state.allocations[pId] || 0) >= 1);
          if (stillSatisfied) continue;
        }
        delete this.state.allocations[cId];
        this._removeSkillFromRb2Slots(cId);
        this._downgradeDescendantsSilent(cId);
      }
    }

    downgradeDescendants(skillId) {
      this._downgradeDescendantsSilent(skillId);
    }

    increaseSkill(skillId) {
      const id = Number(skillId);
      const skill = this.skills[id];
      if (!skill) return false;
      const cur = this.state.allocations[id] || 0;
      const max = skill.maxLevel || 10;
      if (cur >= max) return true;
      return this.setSkillLevel(id, cur + 1);
    }

    decreaseSkill(skillId) {
      const id = Number(skillId);
      const cur = this.state.allocations[id] || 0;
      if (cur <= 0) return true;
      return this.setSkillLevel(id, cur - 1);
    }

    maximizeSkill(skillId) {
      const id = Number(skillId);
      const skill = this.skills[id];
      if (skill) {
        return this.setSkillLevel(id, skill.maxLevel || 10);
      }
      return false;
    }

    resetSkill(skillId) {
      const id = Number(skillId);
      return this.setSkillLevel(id, 0);
    }

    resetTab(tabKey) {
      if (!tabKey) return;
      const normKey = String(tabKey).toLowerCase();
      const allocatedIds = Object.keys(this.state.allocations).map(Number);
      for (const id of allocatedIds) {
        if (!this.state.allocations[id]) continue;
        const skill = this.skills[id];
        if (!skill) continue;

        let match = false;
        if (normKey === 'reborn1') {
          match = (skill.treeLine === 5 || skill.extParentLine === 5 || skill.tier === 1 || skill.reborn === 1);
        } else if (normKey === 'reborn2') {
          match = (skill.treeLine === 6 || skill.tier === 3 || (skill.tab && skill.tab.toLowerCase() === 'reborn2'));
        } else if (normKey === 'earth') {
          match = ((skill.treeLine === 1 || skill.extParentLine === 1) && skill.element === 'earth');
        } else if (normKey === 'water') {
          match = ((skill.treeLine === 2 || skill.extParentLine === 2) && skill.element === 'water');
        } else if (normKey === 'fire') {
          match = ((skill.treeLine === 3 || skill.extParentLine === 3) && skill.element === 'fire');
        } else if (normKey === 'wind') {
          match = ((skill.treeLine === 4 || skill.extParentLine === 4) && skill.element === 'wind');
        } else {
          match = (skill.tab || skill.tree || '').toLowerCase() === normKey;
        }

        if (match) {
          this.resetSkill(id);
        }
      }
    }

    resetAll() {
      this.state.allocations = {};
      this.state.rb2Slots = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null, 8: null };
      this.notify();
    }

    // ==========================================
    // REBORN 2 TITLE & 8-SLOT BRANCH HELPERS
    // ==========================================

    isRb2ElemSkill(skillId) {
      const skill = this.skills[Number(skillId)];
      if (!skill) return false;
      return Boolean(skill.isRb2Elem || skill.tier === 2);
    }

    getSkillRebornRequirement(skillId) {
      const skill = this.skills[Number(skillId)];
      if (!skill) return 0;
      if (skill.tier === 3 || skill.treeLine === 6 || this.isRb2ElemSkill(skillId)) return 2;
      if (skill.treeLine === 5 || skill.tier === 1 || skill.reborn === 1) return 1;
      return 0;
    }

    getActiveTitle() {
      for (const [title, skillIds] of Object.entries(REBORN2_TITLES)) {
        for (const sid of skillIds) {
          if ((this.state.allocations[sid] || 0) > 0) {
            return title;
          }
        }
      }
      return null;
    }

    getTitleForSkill(skillId) {
      const id = Number(skillId);
      for (const [title, skillIds] of Object.entries(REBORN2_TITLES)) {
        if (skillIds.includes(id)) {
          return title;
        }
      }
      return null;
    }

    /**
     * Returns sorted list of unlocked RB2 slot numbers (1..8) based on learned Title skills:
     * TOP -> [1,2] | RIGHT -> [3,4] | BOTTOM -> [5,6] | LEFT -> [7,8]
     */
    getUnlockedRb2Slots() {
      const activeTitle = this.getActiveTitle();
      if (!activeTitle) return [];
      const dirSkills = REBORN2_TITLES[activeTitle] || [];
      const unlocked = [];
      dirSkills.forEach((sid, dirIdx) => {
        if ((this.state.allocations[sid] || 0) >= 1) {
          const pair = TITLE_DIR_TO_SLOTS[dirIdx];
          if (pair) unlocked.push(pair[0], pair[1]);
        }
      });
      return unlocked.sort((a, b) => a - b);
    }

    getSlotParentSkillId(slotNum, titleName) {
      const s = Number(slotNum);
      const dirSkills = REBORN2_TITLES[titleName];
      if (!dirSkills) return null;
      const dirIdx = Math.floor((s - 1) / 2);
      return dirSkills[dirIdx] || null;
    }

    getSlotForRb2Skill(skillId) {
      const id = Number(skillId);
      for (let i = 1; i <= 8; i++) {
        if (this.state.rb2Slots[i] === id) return i;
      }
      return null;
    }

    getFirstEmptyUnlockedRb2Slot() {
      const unlocked = this.getUnlockedRb2Slots();
      for (const slotNum of unlocked) {
        if (!this.state.rb2Slots[slotNum]) {
          return slotNum;
        }
      }
      return null;
    }

    /**
     * Moves or swaps an RB2 elemental skill from one unlocked slot to another unlocked slot.
     */
    moveOrSwapRb2Slot(fromSlot, toSlot) {
      const f = Number(fromSlot);
      const t = Number(toSlot);
      if (!f || !t || f === t) return false;
      const unlockedSet = new Set(this.getUnlockedRb2Slots());
      if (!unlockedSet.has(f) || !unlockedSet.has(t)) return false;
      if (!this.state.rb2Slots[f]) return false;

      const tmp = this.state.rb2Slots[t] || null;
      this.state.rb2Slots[t] = this.state.rb2Slots[f];
      this.state.rb2Slots[f] = tmp;
      this.notify();
      return true;
    }

    _removeSkillFromRb2Slots(skillId) {
      const id = Number(skillId);
      for (let i = 1; i <= 8; i++) {
        if (this.state.rb2Slots[i] === id) {
          this.state.rb2Slots[i] = null;
        }
      }
    }

    _pruneLockedRb2Slots() {
      const unlockedSet = new Set(this.getUnlockedRb2Slots());
      let pruned = 0;
      for (let i = 1; i <= 8; i++) {
        const sid = this.state.rb2Slots[i];
        if (sid && !unlockedSet.has(i)) {
          this.state.rb2Slots[i] = null;
          if (this.state.allocations[sid]) {
            delete this.state.allocations[sid];
            this._downgradeDescendantsSilent(sid);
          }
          pruned++;
        }
      }
      return pruned;
    }

    // ==========================================
    // OR-PREREQUISITE HELPERS (RB1 STARTERS & HERO 14038)
    // ==========================================

    hasPreRebornLeafForRb1(starterId) {
      const leaves = RB1_STARTER_TO_LEAVES[Number(starterId)];
      if (!leaves) return true;
      return leaves.some(lid => (this.state.allocations[lid] || 0) >= 1);
    }

    getPreRebornLeafIdsForElement(elem) {
      const starterId = ELEM_TO_RB1_STARTER[elem];
      return starterId ? (RB1_STARTER_TO_LEAVES[starterId] || []) : [];
    }

    hasAnyRb1Starter() {
      return RB1_STARTER_IDS.some(sid => (this.state.allocations[sid] || 0) >= 1);
    }

    _getRequiredRb1StarterForSkill(skillId) {
      const id = Number(skillId);
      if (RB1_STARTER_TO_LEAVES[id]) return id;
      const skill = this.skills[id];
      if (!skill) return null;
      if (skill.treeLine === 5 || skill.extParentLine === 5) {
        return ELEM_TO_RB1_STARTER[skill.element] || null;
      }
      return null;
    }

    _enforceOrPrerequisites() {
      let changed = true;
      while (changed) {
        changed = false;
        // 1. Check each RB1 starter still has >= 1 pre-reborn leaf skill of its element
        for (const sid of RB1_STARTER_IDS) {
          if ((this.state.allocations[sid] || 0) > 0 && !this.hasPreRebornLeafForRb1(sid)) {
            delete this.state.allocations[sid];
            this._removeSkillFromRb2Slots(sid);
            this._downgradeDescendantsSilent(sid);
            changed = true;
          }
        }
        // 2. Check 14038 (กำเนิดวีรบุรุษ) still has >= 1 RB1 starter
        if ((this.state.allocations[14038] || 0) > 0 && !this.hasAnyRb1Starter()) {
          delete this.state.allocations[14038];
          this._downgradeDescendantsSilent(14038);
          changed = true;
        }
      }
    }

    canLearnSkill(skillId) {
      const id = Number(skillId);
      const skill = this.skills[id];
      if (!skill) return false;

      // 1. Check Reborn Tier requirement
      const reqTier = this.getSkillRebornRequirement(id);
      if (reqTier > this.state.rebornTier) {
        this.lastBlockReason = reqTier === 2 ? 'NEED_RB2' : 'NEED_RB1';
        return false;
      }

      // 2. Check Opposing Element lock
      if (skill.element && this.isElementBlocked(skill.element)) {
        this.lastBlockReason = 'OPPOSING_ELEMENT';
        return false;
      }

      // 3. Check RB1 starter OR-prerequisite (must have >= 1 pre-reborn leaf skill of that element)
      const reqStarter = this._getRequiredRb1StarterForSkill(id);
      if (reqStarter && !this.hasPreRebornLeafForRb1(reqStarter)) {
        this.lastBlockReason = 'NEED_PRE_LEAF';
        return false;
      }

      // 4. Check 14038 (กำเนิดวีรบุรุษ) / Title skill OR-prerequisite (must have >= 1 RB1 starter)
      if (id === 14038 || this.getTitleForSkill(id)) {
        if (!this.hasAnyRb1Starter()) {
          this.lastBlockReason = 'NEED_RB1_STARTER';
          return false;
        }
      }

      // 5. Check Title Mutual Exclusivity
      const skillTitle = this.getTitleForSkill(id);
      if (skillTitle) {
        const activeTitle = this.getActiveTitle();
        if (activeTitle && activeTitle !== skillTitle) {
          this.lastBlockReason = 'TITLE_LOCKED';
          return false;
        }
      }

      // 6. Check RB2 8-slot capacity (if learning a new RB2 elemental skill)
      if (this.isRb2ElemSkill(id) && !this.getSlotForRb2Skill(id)) {
        if (!this.getFirstEmptyUnlockedRb2Slot()) {
          this.lastBlockReason = 'NO_RB2_SLOT';
          return false;
        }
      }

      return true;
    }

    // ==========================================
    // QUERY & UTILITY HELPERS FOR UI
    // ==========================================

    getSkill(skillId) {
      return this.skills[Number(skillId)] || null;
    }

    getSkillLevel(skillId) {
      return this.state.allocations[Number(skillId)] || 0;
    }

    isSkillLocked(skillId) {
      const id = Number(skillId);
      const skill = this.skills[id];
      const prereqs = this.ancestorMap[id] || [];
      if (prereqs.length > 0) {
        if (skill && skill.prereqMode === 'or') {
          const anyLearned = prereqs.some(pId => (this.state.allocations[pId] || 0) >= 1);
          if (!anyLearned) return true;
        } else {
          for (const pId of prereqs) {
            if (!this.state.allocations[pId] || this.state.allocations[pId] < 1) {
              return true;
            }
          }
        }
      }
      // Also show lock state for RB1 starters (need >= 1 pre-reborn leaf) & 14038 (need >= 1 RB1 starter)
      const reqStarter = this._getRequiredRb1StarterForSkill(id);
      if (reqStarter && !this.hasPreRebornLeafForRb1(reqStarter)) {
        return true;
      }
      if ((id === 14038 || this.getTitleForSkill(id)) && !this.hasAnyRb1Starter()) {
        return true;
      }
      return false;
    }

    isSkillMaxed(skillId) {
      const id = Number(skillId);
      const skill = this.skills[id];
      const max = skill ? (skill.maxLevel || 10) : 10;
      return (this.state.allocations[id] || 0) >= max;
    }

    getTreePointsUsed(tabKey) {
      const normKey = String(tabKey).toLowerCase();
      let total = 0;
      for (const [idStr, lvl] of Object.entries(this.state.allocations)) {
        if (!lvl || lvl <= 0) continue;
        const id = Number(idStr);
        const skill = this.skills[id];
        if (!skill) continue;

        let match = false;
        if (normKey === 'reborn1') {
          match = (skill.treeLine === 5 || skill.extParentLine === 5 || skill.tier === 1 || skill.reborn === 1);
        } else if (normKey === 'reborn2') {
          match = (skill.treeLine === 6 || skill.tier === 3 || (skill.tab && skill.tab.toLowerCase() === 'reborn2'));
        } else if (normKey === 'earth') {
          match = ((skill.treeLine === 1 || skill.extParentLine === 1) && skill.element === 'earth');
        } else if (normKey === 'water') {
          match = ((skill.treeLine === 2 || skill.extParentLine === 2) && skill.element === 'water');
        } else if (normKey === 'fire') {
          match = ((skill.treeLine === 3 || skill.extParentLine === 3) && skill.element === 'fire');
        } else if (normKey === 'wind') {
          match = ((skill.treeLine === 4 || skill.extParentLine === 4) && skill.element === 'wind');
        } else {
          match = (skill.tab || skill.tree || '').toLowerCase() === normKey;
        }

        if (match) {
          total += this.getSkillCost(id, lvl);
        }
      }
      return total;
    }

    // ==========================================
    // STATE PERSISTENCE (URL HASH & LOCALSTORAGE)
    // ==========================================

    /**
     * Serializes current state to a deterministic URL hash string.
     * Format: #elem=water&lv=180&rb1=180&rb2=180&q=5&ac=10&sk=10001:5,11001:10
     */
    exportHash() {
      const { element, level, rb1Level, rb2Level, questPoints, skillMedicine, bluePearls, allocations } = this.state;
      const params = new URLSearchParams();
      params.set('elem', element);
      params.set('lv', String(level));
      if (rb1Level > 0) params.set('rb1', String(rb1Level));
      if (rb2Level > 0) params.set('rb2', String(rb2Level));
      if (questPoints > 0) params.set('q', String(questPoints));
      if (skillMedicine > 0) params.set('med', String(skillMedicine));
      if (bluePearls > 0) params.set('bp', String(bluePearls));

      // Deterministic numeric sort for idempotent serialization
      const skillPairs = Object.entries(allocations)
        .filter(([_, lvl]) => lvl > 0)
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([id, lvl]) => `${id}:${lvl}`)
        .join(',');

      if (skillPairs) params.set('sk', skillPairs);
      return '#' + params.toString();
    }

    /**
     * Reconstructs state from a URL hash string.
     * Gracefully handles malformed or partially specified hash parameters.
     */
    importHash(hashStr) {
      if (!hashStr || typeof hashStr !== 'string' || hashStr.length <= 1) return;
      const clean = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;

      try {
        const params = new URLSearchParams(clean);
        if (params.has('elem')) {
          const el = params.get('elem');
          if (['earth', 'water', 'fire', 'wind'].includes(el)) {
            this.state.element = el;
          }
        }
        if (params.has('rt')) {
          const rt = parseInt(params.get('rt'), 10);
          if (!isNaN(rt)) this.state.rebornTier = Math.max(0, Math.min(2, rt));
        }
        if (params.has('lv')) {
          const lv = parseInt(params.get('lv'), 10);
          if (!isNaN(lv)) this.state.level = Math.max(1, Math.min(200, lv));
        }
        if (params.has('rb1')) {
          const rb1 = parseInt(params.get('rb1'), 10);
          if (!isNaN(rb1)) this.state.rb1Level = Math.max(0, Math.min(200, rb1));
        }
        if (params.has('rb2')) {
          const rb2 = parseInt(params.get('rb2'), 10);
          if (!isNaN(rb2)) this.state.rb2Level = Math.max(0, Math.min(200, rb2));
        }
        // Derive rebornTier automatically from rb1Level & rb2Level
        if (this.state.rb2Level > 0) {
          if (this.state.rb2Level < 120) this.state.rb2Level = 120;
          if (this.state.rb1Level < 120) this.state.rb1Level = 120;
          this.state.rebornTier = 2;
        } else if (this.state.rb1Level > 0) {
          if (this.state.rb1Level < 120) this.state.rb1Level = 120;
          this.state.rebornTier = 1;
        } else {
          this.state.rebornTier = 0;
        }
        if (params.has('q')) {
          const q = parseInt(params.get('q'), 10);
          if (!isNaN(q)) this.state.questPoints = Math.max(0, Math.min(this.getMaxQuestPoints(), q));
        }
        if (params.has('med') || params.has('ac')) {
          const med = parseInt(params.get('med') || params.get('ac'), 10);
          if (!isNaN(med)) {
            this.state.skillMedicine = Math.max(0, Math.min(10, med));
            this.state.acupoints = this.state.skillMedicine;
          }
        }
        if (params.has('bp')) {
          const bp = parseInt(params.get('bp'), 10);
          if (!isNaN(bp)) this.state.bluePearls = this.state.rebornTier < 2 ? 0 : Math.max(0, Math.min(12, bp));
        } else if (this.state.rebornTier < 2) {
          this.state.bluePearls = 0;
        }

        this.state.allocations = {};
        this.state.rb2Slots = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null, 8: null };
        if (params.has('sk')) {
          const skStr = params.get('sk');
          if (skStr) {
            const pendingRb2Elem = [];
            for (const pair of skStr.split(',')) {
              const parts = pair.split(':');
              if (parts.length >= 2) {
                const id = Number(parts[0]);
                const lvl = parseInt(parts[1], 10);
                if (id && !isNaN(lvl) && lvl > 0) {
                  const skill = this.skills[id];
                  const max = skill ? (skill.maxLevel || 10) : 10;
                  this.state.allocations[id] = Math.min(max, Math.max(1, lvl));
                  if (this.isRb2ElemSkill(id)) {
                    pendingRb2Elem.push(id);
                  }
                }
              }
            }
            // Re-assign RB2 elemental skills to unlocked slots in order
            for (const sid of pendingRb2Elem) {
              const openSlot = this.getFirstEmptyUnlockedRb2Slot();
              if (openSlot) {
                this.state.rb2Slots[openSlot] = sid;
              } else {
                delete this.state.allocations[sid];
              }
            }
          }
        }
      } catch (e) {
        // Graceful error suppression
      }

      this.notify();
    }

    /**
     * Saves build configuration to LocalStorage slot (1..5) with fallback to in-memory store.
     */
    saveSlot(slotIndex, name = '') {
      const idx = Number(slotIndex);
      const slotKey = `ts_skill_slot_${idx}`;
      const payload = {
        slotIndex: idx,
        name: name || `Build Slot ${idx}`,
        savedAt: new Date().toISOString(),
        state: JSON.parse(JSON.stringify(this.state))
      };

      this.memorySlots = this.memorySlots || {};
      this.memorySlots[idx] = payload;
      sharedMemorySlots[idx] = payload;

      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(slotKey, JSON.stringify(payload));
        } catch (e) {
          // ignore quota or access errors
        }
      }

      return payload;
    }

    /**
     * Loads build configuration from LocalStorage slot (1..5).
     */
    loadSlot(slotIndex) {
      const idx = Number(slotIndex);
      const slotKey = `ts_skill_slot_${idx}`;
      let payload = null;

      if (typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem(slotKey);
          if (raw) payload = JSON.parse(raw);
        } catch (e) {}
      }

      if (!payload && this.memorySlots && this.memorySlots[idx]) {
        payload = this.memorySlots[idx];
      }
      if (!payload && sharedMemorySlots[idx]) {
        payload = sharedMemorySlots[idx];
      }

      if (!payload || !payload.state) return false;

      this.state = JSON.parse(JSON.stringify(payload.state));
      this.notify();
      return true;
    }

    /**
     * Lists metadata for all 5 loadout slots.
     */
    listSlots() {
      const slots = [];
      for (let i = 1; i <= 5; i++) {
        const slotKey = `ts_skill_slot_${i}`;
        let payload = null;
        if (typeof localStorage !== 'undefined') {
          try {
            const raw = localStorage.getItem(slotKey);
            if (raw) payload = JSON.parse(raw);
          } catch (e) {}
        }
        if (!payload && this.memorySlots && this.memorySlots[i]) {
          payload = this.memorySlots[i];
        }
        if (!payload && sharedMemorySlots[i]) {
          payload = sharedMemorySlots[i];
        }
        slots.push({
          slotIndex: i,
          name: payload ? payload.name : `Slot ${i} (ว่าง)`,
          savedAt: payload ? payload.savedAt : null,
          hasData: !!payload
        });
      }
      return slots;
    }

    // ==========================================
    // REACTIVE EVENT PUB/SUB
    // ==========================================

    subscribe(callback) {
      if (typeof callback === 'function') {
        this.subscribers.add(callback);
      }
      return () => {
        if (typeof callback === 'function') {
          this.subscribers.delete(callback);
        }
      };
    }

    notify() {
      const stateSnapshot = this.getState();
      for (const cb of this.subscribers) {
        try {
          cb(stateSnapshot);
        } catch (e) {
          // Subscriber callback errors should not break engine execution
        }
      }
    }
  }

  return TSSkillEngine;
});
