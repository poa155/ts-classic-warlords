/**
 * TS Online Classic - Skill Tree UI & Interaction Controller
 * Standalone Client-Side Controller.
 *
 * Implements:
 * - Tab and Tree rendering for Earth, Water, Fire, Wind, Reborn 2 & Jobs
 * - Dynamic SVG connector lines with active glowing animations
 * - Interactive node controls (Click +1, Right-Click -1, Shift-Click Max, Ctrl-Click Reset, Mousewheel, Touch)
 * - Pinned hovering tooltip with smart boundary collision detection and cross-element 2x warning
 * - Real-time Stats & Budget HUD console
 * - Summary & Loadout Drawer (Learned skills list, Discord export, 5 LocalStorage slots, URL sharing)
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TSSkillUI = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  // Constants & Element Mappings
  const TAB_NAMES = {
    earth: 'ธาตุดิน (Earth)',
    water: 'ธาตุน้ำ (Water)',
    fire: 'ธาตุไฟ (Fire)',
    wind: 'ธาตุลม (Wind)',
    reborn1: 'จุติ 1 (Reborn 1)',
    reborn2: 'จุติ 2 / สมญานาม (Reborn 2)'
  };

  const REBORN2_TITLES = {
    'จอมทัพ': [14038, 14039, 14040, 14041, 14042],
    'จอมยุทธ': [14038, 14043, 14044, 14045, 14046],
    'กุนซือ': [14038, 14047, 14048, 14049, 14050],
    'เซียน': [14038, 14051, 14052, 14053, 14054]
  };

  const REBORN2_EMPTY_SLOTS = [
    {
        "slot": 1,
        "name": "ช่องว่าง 1 (บน-ซ้าย)",
        "dx": 163,
        "dy": 52
    },
    {
        "slot": 2,
        "name": "ช่องว่าง 2 (บน-ขวา)",
        "dx": 338,
        "dy": 52
    },
    {
        "slot": 3,
        "name": "ช่องว่าง 3 (ขวาบน)",
        "dx": 507,
        "dy": 87
    },
    {
        "slot": 4,
        "name": "ช่องว่าง 4 (ขวาล่าง)",
        "dx": 507,
        "dy": 166
    },
    {
        "slot": 5,
        "name": "ช่องว่าง 5 (ล่าง-ขวา)",
        "dx": 338,
        "dy": 204
    },
    {
        "slot": 6,
        "name": "ช่องว่าง 6 (ล่าง-ซ้าย)",
        "dx": 163,
        "dy": 205
    },
    {
        "slot": 7,
        "name": "ช่องว่าง 7 (ซ้ายล่าง)",
        "dx": -8,
        "dy": 166
    },
    {
        "slot": 8,
        "name": "ช่องว่าง 8 (ซ้ายบน)",
        "dx": -8,
        "dy": 87
    }
];

  const ELEM_NAMES_TH = {
    earth: 'ดิน',
    water: 'น้ำ',
    fire: 'ไฟ',
    wind: 'ลม',
    spirit: 'จิต/อาชีพ',
    neutral: 'ทั่วไป'
  };

  const ELEM_COLORS = {
    earth: '#b8860b',
    water: '#1e90ff',
    fire: '#d9381e',
    wind: '#2e8b57',
    spirit: '#9932cc',
    neutral: '#d4af37'
  };

  const ELEM_GLOWS = {
    earth: 'rgba(230, 180, 34, 0.75)',
    water: 'rgba(30, 144, 255, 0.75)',
    fire: 'rgba(217, 56, 30, 0.75)',
    wind: 'rgba(46, 139, 87, 0.75)',
    spirit: 'rgba(153, 50, 204, 0.75)',
    neutral: 'rgba(255, 215, 0, 0.75)'
  };

  const LINE_IMAGES = {
    earth: {
      pre_reborn: 'assets/skills/lines/SkillTreeLine1.png',
      reborn1: 'assets/skills/lines/SkillTreeLine5.png',
      reborn2_elem: 'assets/skills/lines/SkillTreeLine6.png'
    },
    water: {
      pre_reborn: 'assets/skills/lines/SkillTreeLine2.png',
      reborn1: 'assets/skills/lines/SkillTreeLine5.png',
      reborn2_elem: 'assets/skills/lines/SkillTreeLine6.png'
    },
    fire: {
      pre_reborn: 'assets/skills/lines/SkillTreeLine3.png',
      reborn1: 'assets/skills/lines/SkillTreeLine5.png',
      reborn2_elem: 'assets/skills/lines/SkillTreeLine6.png'
    },
    wind: {
      pre_reborn: 'assets/skills/lines/SkillTreeLine4.png',
      reborn1: 'assets/skills/lines/SkillTreeLine5.png',
      reborn2_elem: 'assets/skills/lines/SkillTreeLine6.png'
    },
    reborn2: {
      all: 'assets/skills/lines/SkillTreeLine6.png'
    }
  };

  const RB1_ELEMENT_CONFIG = [
    { elem: 'earth', name: '🪨 ธาตุดิน (จุติ 1)', slice: 'assets/skills/lines/SkillTreeLine5_earth.png', sliceX: 0,   sliceW: 125, offsetX: 125,  offsetY: 12 },
    { elem: 'water', name: '💧 ธาตุน้ำ (จุติ 1)', slice: 'assets/skills/lines/SkillTreeLine5_water.png', sliceX: 125, sliceW: 160, offsetX: -34,  offsetY: 12 },
    { elem: 'fire',  name: '🔥 ธาตุไฟ (จุติ 1)',  slice: 'assets/skills/lines/SkillTreeLine5_fire.png',  sliceX: 285, sliceW: 160, offsetX: -192, offsetY: 12 },
    { elem: 'wind',  name: '🌪️ ธาตุลม (จุติ 1)',  slice: 'assets/skills/lines/SkillTreeLine5_wind.png',  sliceX: 445, sliceW: 120, offsetX: -352, offsetY: 12 }
  ];

  const BLOCK_REASON_MESSAGES = {
    NEED_RB1: 'ต้องกรอก "เลเวลจุติ 1" (ขั้นต่ำ 120) ก่อนจึงจะเรียนสกิลจุติ 1 ได้',
    NEED_RB2: 'ต้องกรอก "เลเวลจุติ 2" (ขั้นต่ำ 120) ก่อนจึงจะเรียนสกิลจุติ 2 ได้',
    OPPOSING_ELEMENT: 'ไม่สามารถเรียนสกิลของธาตุตรงข้ามได้ (ดิน↔ไฟ, น้ำ↔ลม)',
    NEED_PRE_LEAF: 'ต้องเรียนสกิลสุดสายก่อนจุติของธาตุนี้อย่างน้อย 1 สกิลก่อน จึงจะเรียนสกิลจุติ 1 ได้',
    NEED_RB1_STARTER: 'ต้องเรียนสกิลเริ่มต้นของจุติ 1 อย่างน้อย 1 ธาตุก่อน (คาถาแผ่นดินไหว / คาถาใจวารี / เวทย์ตะวันเพลิง / เวทย์ลมทรนง)',
    TITLE_LOCKED: 'สายสมญานามถูกล็อคอยู่ กรุณารีเซ็ตหน้าจุติ 2 ก่อนเปลี่ยนสมญานาม',
    NO_RB2_SLOT: 'ยังไม่มีช่องสกิลจุติ 2 ที่เปิดว่าง! กรุณาอัพสกิลสมญานามในหน้า "จุติ 2" ก่อน (1 สกิลเปิดได้ 2 ช่อง)'
  };

  class TSSkillUIController {
    constructor() {
      this.data = null;
      this.engine = null;
      this.currentTab = 'earth';
      this.currentTitle = 'จอมทัพ';
      this.selectedSkillId = null;
      this.activeTooltipSkill = null;
      this.isUpdatingHash = false;
      this.dom = {};
    }

    /**
     * Initializes the UI Controller, attaches events, and loads initial state.
     */
    init(data = null, engine = null) {
      this.data = data || (typeof window !== 'undefined' ? window.TS_SKILLS_DATA : null);
      if (!this.data) {
        console.warn('TSSkillUI: TS_SKILLS_DATA not loaded.');
        return;
      }

      if (engine) {
        this.engine = engine;
      } else if (typeof window !== 'undefined' && window.TSSkillEngine) {
        this.engine = new window.TSSkillEngine(this.data);
      }

      if (!this.engine) {
        console.warn('TSSkillUI: TSSkillEngine not loaded.');
        return;
      }

      this.cacheDomElements();
      this.bindInputs();
      this.bindNavigationTabs();
      this.bindToolbarButtons();
      this.bindSummaryDrawer();
      this.bindKeyboardShortcuts();

      // Read initial URL Hash
      if (typeof window !== 'undefined' && window.location.hash) {
        this.engine.importHash(window.location.hash);
      }

      // Sync character element to initial active button
      const state = this.engine.getState();
      if (state && state.element) {
        this.currentTab = state.element;
      }

      // Subscribe to engine state mutations for pure reactive view synchronization
      this.engine.subscribe((newState) => this.onEngineStateChanged(newState));

      // Window Hash Change listener
      if (typeof window !== 'undefined') {
        window.addEventListener('hashchange', () => {
          if (!this.isUpdatingHash && window.location.hash) {
            this.engine.importHash(window.location.hash);
          }
        });
      }

      // Initial Render
      this.updateHudConsole();
      this.renderTabsState();
      this.renderSubTierBar();
      this.renderTreeCanvas();
      this.renderSlots();
    }

    /**
     * Cache DOM references for rapid lookups.
     */
    cacheDomElements() {
      if (typeof document === 'undefined') return;

      this.dom = {
        // Element Buttons
        btnElemEarth: document.getElementById('elemEarth'),
        btnElemWater: document.getElementById('elemWater'),
        btnElemFire: document.getElementById('elemFire'),
        btnElemWind: document.getElementById('elemWind'),
        elemButtons: document.querySelectorAll('.btn-elem'),

        // Inputs
        inputLevel: document.getElementById('inputLevel'),
        inputRb1: document.getElementById('inputRb1'),
        inputRb2: document.getElementById('inputRb2'),
        inputQuest: document.getElementById('inputQuest'),
        labelQuestPoints: document.getElementById('labelQuestPoints'),
        inputSkillMedicine: document.getElementById('inputSkillMedicine'),
        rebornStatusBadge: document.getElementById('rebornStatusBadge'),

        // HUD Elements
        hudTotalPoints: document.getElementById('hudTotalPoints'),
        hudPointsUsed: document.getElementById('hudPointsUsed'),
        hudRemainingPoints: document.getElementById('hudRemainingPoints'),
        hudRemainingBox: document.getElementById('hudRemainingBox'),
        rebornBonusText: document.getElementById('rebornBonusText'),

        // Action Toolbar
        btnResetTab: document.getElementById('btnResetTab'),
        btnResetAll: document.getElementById('btnResetAll'),
        btnShareUrl: document.getElementById('btnShareUrl'),
        btnToggleSummary: document.getElementById('btnToggleSummary'),

        // Navigation Tabs & Sub Tier
        navTabs: document.querySelectorAll('.nav-tab'),
        badgePointsEarth: document.getElementById('badgePointsEarth'),
        badgePointsWater: document.getElementById('badgePointsWater'),
        badgePointsFire: document.getElementById('badgePointsFire'),
        badgePointsWind: document.getElementById('badgePointsWind'),
        badgePointsRb1: document.getElementById('badgePointsRb1'),
        badgePointsRb2: document.getElementById('badgePointsRb2'),
        tierSelectorGroup: document.getElementById('tierSelectorGroup'),
        subTierBar: document.getElementById('subTierBar'),
        subTierDescription: document.getElementById('subTierDescription'),

        // Canvas Elements
        treeCanvas: document.getElementById('skillTreeCanvas'),
        treeBgImage: document.getElementById('treeBgImage'),
        svgConnectors: document.getElementById('svgConnectors'),
        treeNodes: document.getElementById('treeNodes'),

        // Tooltip Elements
        tooltip: document.getElementById('skillTooltip'),
        ttIcon: document.getElementById('ttIcon'),
        ttName: document.getElementById('ttName'),
        ttBadgeElem: document.getElementById('ttBadgeElem'),
        ttBadgeTier: document.getElementById('ttBadgeTier'),
        ttBadgeType: document.getElementById('ttBadgeType'),
        ttCrossWarning: document.getElementById('ttCrossWarning'),
        ttLevel: document.getElementById('ttLevel'),
        ttSp: document.getElementById('ttSp'),
        ttScope: document.getElementById('ttScope'),
        ttCost: document.getElementById('ttCost'),
        ttDesc: document.getElementById('ttDesc'),
        ttPrereqsContainer: document.getElementById('ttPrereqsContainer'),
        ttPrereqsList: document.getElementById('ttPrereqsList'),

        // Summary Drawer Elements
        summaryDrawer: document.getElementById('summaryDrawer'),
        drawerBackdrop: document.getElementById('drawerBackdrop'),
        btnCloseDrawer: document.getElementById('btnCloseDrawer'),
        sumEarthPoints: document.getElementById('sumEarthPoints'),
        sumWaterPoints: document.getElementById('sumWaterPoints'),
        sumFirePoints: document.getElementById('sumFirePoints'),
        sumWindPoints: document.getElementById('sumWindPoints'),
        sumRb1Points: document.getElementById('sumRb1Points'),
        sumRb2Points: document.getElementById('sumRb2Points'),
        learnedSkillsCount: document.getElementById('learnedSkillsCount'),
        learnedSkillsContainer: document.getElementById('learnedSkillsContainer'),
        textExportArea: document.getElementById('textExportArea'),
        btnCopyExportText: document.getElementById('btnCopyExportText'),
        slotsContainer: document.getElementById('slotsContainer'),
        toastNotification: document.getElementById('toastNotification'),

        // Reborn Tier, Blue Pearls & Extra HUD
        rbTierButtons: document.querySelectorAll('.btn-rb-tier'),
        inputBluePearls: document.getElementById('inputBluePearls'),
        hudRb2SlotCount: document.getElementById('hudRb2SlotCount'),
        hudReqLevelText: document.getElementById('hudReqLevelText'),
        rb1GridContainer: document.getElementById('rb1GridContainer'),

        // Smart Control Bar
        scbEmptyHint: document.getElementById('scbEmptyHint'),
        scbContent: document.getElementById('scbContent'),
        scbIcon: document.getElementById('scbIcon'),
        scbName: document.getElementById('scbName'),
        scbBadges: document.getElementById('scbBadges'),
        scbDesc: document.getElementById('scbDesc'),
        scbMeta: document.getElementById('scbMeta'),
        scbBtnMinus: document.getElementById('scbBtnMinus'),
        scbLevelDisplay: document.getElementById('scbLevelDisplay'),
        scbBtnPlus: document.getElementById('scbBtnPlus'),
        scbBtnMax: document.getElementById('scbBtnMax'),
        scbBtnReset: document.getElementById('scbBtnReset')
      };
    }

    /**
     * Binds input console change and blur events.
     */
    bindInputs() {
      if (!this.dom.elemButtons) return;

      // Element Selection Buttons
      this.dom.elemButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          const elem = btn.getAttribute('data-elem');
          if (elem) {
            this.engine.setCharacterElement(elem);
            this.dom.elemButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
          }
        });
      });

      // Level & Bonus Inputs
      const handleInputChange = (enforceMin = false) => {
        const lv = parseInt(this.dom.inputLevel ? this.dom.inputLevel.value : 180, 10);
        const rb1 = parseInt(this.dom.inputRb1 ? this.dom.inputRb1.value : 0, 10);
        const rb2 = parseInt(this.dom.inputRb2 ? this.dom.inputRb2.value : 0, 10);
        const q = parseInt(this.dom.inputQuest ? this.dom.inputQuest.value : 0, 10);
        const med = parseInt(this.dom.inputSkillMedicine ? this.dom.inputSkillMedicine.value : 0, 10);

        this.engine.setCharacterLevel(isNaN(lv) ? 1 : lv);
        this.engine.setRebornLevels(isNaN(rb1) ? 0 : rb1, isNaN(rb2) ? 0 : rb2, enforceMin);
        this.engine.setBonusPoints(isNaN(q) ? 0 : q, isNaN(med) ? 0 : med);
      };

      // Blue Pearls Input (0..12, only available at Reborn 2)
      if (this.dom.inputBluePearls) {
        const handlePearls = (forceSync = false) => {
          const raw = this.dom.inputBluePearls.value;
          const val = parseInt(raw, 10);
          this.engine.setBluePearls(isNaN(val) ? 0 : val);
          const clamped = this.engine.getState().bluePearls;
          if (forceSync || (raw !== '' && val !== clamped)) {
            this.dom.inputBluePearls.value = clamped;
          }
        };
        this.dom.inputBluePearls.addEventListener('input', () => handlePearls(false));
        this.dom.inputBluePearls.addEventListener('change', () => handlePearls(true));
      }

      // Immediately bounce back out-of-range values for Level, Quest, and Skill Medicine
      const bindClampedInput = (inputEl, getClampedVal, allowEmptyWhileTyping = true) => {
        if (!inputEl) return;
        inputEl.addEventListener('input', () => {
          const raw = inputEl.value;
          handleInputChange(false);
          const clamped = getClampedVal();
          const parsed = parseInt(raw, 10);
          if (raw !== '' && !isNaN(parsed) && parsed !== clamped) {
            inputEl.value = clamped;
          } else if (!allowEmptyWhileTyping && raw === '') {
            inputEl.value = clamped;
          }
        });
        inputEl.addEventListener('change', () => {
          handleInputChange(true);
          inputEl.value = getClampedVal();
        });
      };

      bindClampedInput(this.dom.inputLevel, () => this.engine.getState().level);
      bindClampedInput(this.dom.inputQuest, () => this.engine.getState().questPoints);
      bindClampedInput(this.dom.inputSkillMedicine, () => this.engine.getState().skillMedicine);

      [this.dom.inputRb1, this.dom.inputRb2].forEach(input => {
        if (input) {
          input.addEventListener('input', () => {
            const raw = input.value;
            const parsed = parseInt(raw, 10);
            if (!isNaN(parsed) && parsed > 200) {
              input.value = 200;
            } else if (!isNaN(parsed) && parsed < 0) {
              input.value = 0;
            }
            handleInputChange(false);
          });
          input.addEventListener('change', () => {
            handleInputChange(true);
            // Force sync displayed values after auto-bump to 120
            const st = this.engine.getState();
            if (this.dom.inputRb1) this.dom.inputRb1.value = st.rb1Level;
            if (this.dom.inputRb2) this.dom.inputRb2.value = st.rb2Level;
          });
        }
      });

      // Smart Control Bar Buttons
      if (this.dom.scbBtnMinus) {
        this.dom.scbBtnMinus.addEventListener('click', () => {
          if (this.selectedSkillId) this.engine.decreaseSkill(this.selectedSkillId);
        });
      }
      if (this.dom.scbBtnPlus) {
        this.dom.scbBtnPlus.addEventListener('click', () => {
          if (this.selectedSkillId) this.tryUpgradeSkill(this.selectedSkillId, 'inc');
        });
      }
      if (this.dom.scbBtnMax) {
        this.dom.scbBtnMax.addEventListener('click', () => {
          if (this.selectedSkillId) this.tryUpgradeSkill(this.selectedSkillId, 'max');
        });
      }
      if (this.dom.scbBtnReset) {
        this.dom.scbBtnReset.addEventListener('click', () => {
          if (this.selectedSkillId) this.engine.resetSkill(this.selectedSkillId);
        });
      }
    }

    /**
     * Binds navigation tabs (Earth, Water, Fire, Wind, Reborn 2).
     */
    bindNavigationTabs() {
      if (!this.dom.navTabs) return;

      this.dom.navTabs.forEach(tabBtn => {
        tabBtn.addEventListener('click', () => {
          const tabKey = tabBtn.getAttribute('data-tab');
          if (tabKey) {
            this.switchTab(tabKey);
          }
        });
      });
    }

    /**
     * Binds toolbar buttons (Reset Tab, Reset All, Share URL, Summary Toggle).
     */
    bindToolbarButtons() {
      if (this.dom.btnResetTab) {
        this.dom.btnResetTab.addEventListener('click', () => {
          this.engine.resetTab(this.currentTab);
          this.showToast(`รีเซ็ตแท็บ ${TAB_NAMES[this.currentTab] || ''} เรียบร้อยแล้ว`);
        });
      }

      if (this.dom.btnResetAll) {
        this.dom.btnResetAll.addEventListener('click', () => {
          if (confirm('ต้องการรีเซ็ตสกิลทั้งหมดในบิลด์หรือไม่?')) {
            this.engine.resetAll();
            this.showToast('รีเซ็ตสกิลทั้งหมดเรียบร้อยแล้ว');
          }
        });
      }

      if (this.dom.btnShareUrl) {
        this.dom.btnShareUrl.addEventListener('click', () => {
          this.copyShareUrl();
        });
      }

      if (this.dom.btnToggleSummary) {
        this.dom.btnToggleSummary.addEventListener('click', () => {
          this.openSummaryDrawer();
        });
      }
    }

    /**
     * Binds summary drawer open/close and text export.
     */
    bindSummaryDrawer() {
      if (this.dom.btnCloseDrawer) {
        this.dom.btnCloseDrawer.addEventListener('click', () => {
          this.closeSummaryDrawer();
        });
      }

      if (this.dom.drawerBackdrop) {
        this.dom.drawerBackdrop.addEventListener('click', () => {
          this.closeSummaryDrawer();
        });
      }

      if (this.dom.btnCopyExportText) {
        this.dom.btnCopyExportText.addEventListener('click', () => {
          if (this.dom.textExportArea) {
            this.dom.textExportArea.select();
            this.copyToClipboard(this.dom.textExportArea.value);
            this.showToast('คัดลอกข้อความสรุปบิลด์เรียบร้อยแล้ว!');
          }
        });
      }
    }

    /**
     * Binds global keyboard shortcuts (1-5 for tabs, Esc for modals).
     */
    bindKeyboardShortcuts() {
      if (typeof document === 'undefined') return;

      document.addEventListener('keydown', (e) => {
        // Ignore when typing inside input elements
        if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

        if (e.key === 'Escape') {
          this.closeSummaryDrawer();
          this.hideTooltip();
        } else if (e.key === '1') {
          this.switchTab('earth');
        } else if (e.key === '2') {
          this.switchTab('water');
        } else if (e.key === '3') {
          this.switchTab('fire');
        } else if (e.key === '4') {
          this.switchTab('wind');
        } else if (e.key === '5') {
          this.switchTab('reborn1');
        } else if (e.key === '6') {
          this.switchTab('reborn2');
        }
      });
    }

    /**
     * Reactive handler for all engine state modifications.
     */
    onEngineStateChanged(state) {
      // Handle engine notifications (opposing element reset / pruned RB2 slots)
      if (this.engine.lastEventInfo) {
        const info = this.engine.lastEventInfo;
        this.engine.lastEventInfo = null;
        if (info.type === 'OPPOSING_RESET') {
          this.showToast(`เปลี่ยนเป็นธาตุ${ELEM_NAMES_TH[info.element]}: ล้างสกิลธาตุ${ELEM_NAMES_TH[info.opposing]}ออก ${info.removedCount} สกิลอัตโนมัติ`);
        } else if (info.type === 'RB2_SLOTS_PRUNED') {
          this.showToast(`ลดสกิลสมญานาม: ปิดช่องและนำสกิลจุติ 2 ออก ${info.count} สกิล`);
        }
      }

      // If current tab became blocked (opposing element or higher reborn tier), switch back to main element
      const isOppTab = ['earth', 'water', 'fire', 'wind'].includes(this.currentTab) && this.engine.isElementBlocked(this.currentTab);
      const isTierLocked = (this.currentTab === 'reborn1' && state.rebornTier < 1) || (this.currentTab === 'reborn2' && state.rebornTier < 2);
      if (isOppTab || isTierLocked) {
        this.currentTab = state.element;
      }

      this.updateHudConsole();
      this.renderTabsState();
      this.renderSubTierBar();
      this.renderTreeCanvas();
      this.updateSmartControlBar();
      this.updateTabBadges();
      this.updateSummaryDrawer();

      // Synchronize URL Hash without polluting history
      this.syncUrlHash();
    }

    /**
     * Helper to attempt skill upgrade and show clear feedback if blocked.
     */
    tryUpgradeSkill(skillId, mode = 'inc') {
      const ok = mode === 'max'
        ? this.engine.maximizeSkill(skillId)
        : this.engine.increaseSkill(skillId);
      if (ok === false && this.engine.lastBlockReason) {
        const msg = BLOCK_REASON_MESSAGES[this.engine.lastBlockReason] || 'ไม่สามารถอัพสกิลนี้ได้';
        this.showToast(msg);
      }
    }

    /**
     * Updates the HUD budget boxes and input fields.
     */
    updateHudConsole() {
      const state = this.engine.getState();
      const totalPoints = this.engine.getTotalPoints();
      const usedPoints = this.engine.getPointsUsed();
      const remainingPoints = this.engine.getRemainingPoints();
      const rebornBonus = this.engine.getRebornBonus();
      const reqLevel = this.engine.getRequiredLevel();

      if (this.dom.hudTotalPoints) {
        this.dom.hudTotalPoints.textContent = totalPoints;
      }
      if (this.dom.hudPointsUsed) {
        this.dom.hudPointsUsed.textContent = usedPoints;
      }
      if (this.dom.hudRemainingPoints) {
        this.dom.hudRemainingPoints.textContent = remainingPoints;
      }
      if (this.dom.rebornBonusText) {
        const bpNote = state.bluePearls > 0 ? ` · ไข่มุก +${state.bluePearls}` : '';
        this.dom.rebornBonusText.textContent = `(โบนัสจุติ: +${rebornBonus}${bpNote})`;
      }
      if (this.dom.hudReqLevelText) {
        this.dom.hudReqLevelText.textContent = `ต้องใช้ Lv.${reqLevel}`;
      }
      if (this.dom.hudRb2SlotCount) {
        const unlocked = this.engine.getUnlockedRb2Slots().length;
        const usedSlots = Object.values(state.rb2Slots || {}).filter(Boolean).length;
        this.dom.hudRb2SlotCount.textContent = `ช่องจุติ 2: ${usedSlots}/${unlocked} (สูงสุด 8)`;
      }

      // Over-budget or positive styling
      if (this.dom.hudRemainingBox) {
        if (remainingPoints < 0) {
          this.dom.hudRemainingBox.classList.remove('positive');
          this.dom.hudRemainingBox.classList.add('over-budget');
        } else {
          this.dom.hudRemainingBox.classList.remove('over-budget');
          this.dom.hudRemainingBox.classList.add('positive');
        }
      }

      // Sync character element button active class
      if (this.dom.elemButtons) {
        this.dom.elemButtons.forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-elem') === state.element);
        });
      }

      // Sync Reborn Status Badge & Dynamic Quest Cap (0-8 Unreborn, 0-1 RB1/RB2)
      if (this.dom.rebornStatusBadge) {
        this.dom.rebornStatusBadge.textContent = state.rebornTier === 2 ? 'จุติ 2' : (state.rebornTier === 1 ? 'จุติ 1' : 'ยังไม่จุติ');
      }
      const maxQ = this.engine.getMaxQuestPoints();
      if (this.dom.labelQuestPoints) {
        this.dom.labelQuestPoints.textContent = `แต้มเควส (0-${maxQ})`;
      }
      if (this.dom.inputQuest) {
        this.dom.inputQuest.max = String(maxQ);
      }

      // Sync inputs if not currently focused
      if (this.dom.inputLevel && document.activeElement !== this.dom.inputLevel) {
        this.dom.inputLevel.value = state.level;
      }
      if (this.dom.inputRb1 && document.activeElement !== this.dom.inputRb1) {
        this.dom.inputRb1.value = state.rb1Level;
      }
      if (this.dom.inputRb2 && document.activeElement !== this.dom.inputRb2) {
        this.dom.inputRb2.value = state.rb2Level;
      }
      if (this.dom.inputQuest && document.activeElement !== this.dom.inputQuest) {
        this.dom.inputQuest.value = state.questPoints;
      }
      if (this.dom.inputSkillMedicine && document.activeElement !== this.dom.inputSkillMedicine) {
        this.dom.inputSkillMedicine.value = state.skillMedicine || 0;
      }
      if (this.dom.inputBluePearls) {
        const isRb2 = state.rebornTier >= 2;
        this.dom.inputBluePearls.disabled = !isRb2;
        this.dom.inputBluePearls.title = isRb2
          ? 'ไข่มุกฟ้า +1 แต้มสกิลต่อเม็ด (สูงสุด 12 เม็ด)'
          : 'ใช้ได้เฉพาะตอนจุติ 2 เท่านั้น (กรอกเลเวลก่อนจุติ 2 ≥ 120)';
        if (!isRb2 || document.activeElement !== this.dom.inputBluePearls) {
          this.dom.inputBluePearls.value = isRb2 ? (state.bluePearls || 0) : 0;
        }
      }
    }

    /**
     * Updates points badges on all 6 navigation tabs.
     */
    updateTabBadges() {
      const getPoints = (tabKey) => this.engine.getTreePointsUsed(tabKey);
      if (this.dom.badgePointsEarth) this.dom.badgePointsEarth.textContent = getPoints('earth');
      if (this.dom.badgePointsWater) this.dom.badgePointsWater.textContent = getPoints('water');
      if (this.dom.badgePointsFire) this.dom.badgePointsFire.textContent = getPoints('fire');
      if (this.dom.badgePointsWind) this.dom.badgePointsWind.textContent = getPoints('wind');
      if (this.dom.badgePointsRb1) this.dom.badgePointsRb1.textContent = getPoints('reborn1');
      if (this.dom.badgePointsRb2) this.dom.badgePointsRb2.textContent = getPoints('reborn2');
    }

    /**
     * Switches the primary navigation tab (respecting opposing element & reborn tier locks).
     */
    switchTab(tabKey) {
      if (!tabKey) return;
      const state = this.engine.getState();

      if (['earth', 'water', 'fire', 'wind'].includes(tabKey) && this.engine.isElementBlocked(tabKey)) {
        this.showToast(`ธาตุ${ELEM_NAMES_TH[tabKey]}เป็นธาตุตรงข้ามกับธาตุ${ELEM_NAMES_TH[state.element]} (ถูกล็อคตามกฎเกม)`);
        return;
      }
      if (tabKey === 'reborn1' && state.rebornTier < 1) {
        this.showToast('กรุณากรอก "เลเวลก่อนจุติ 1" (ขั้นต่ำ 120) เพื่อเปิดผังสกิลจุติ 1');
        return;
      }
      if (tabKey === 'reborn2' && state.rebornTier < 2) {
        this.showToast('กรุณากรอก "เลเวลก่อนจุติ 2" (ขั้นต่ำ 120) เพื่อเปิดผังสมญานามจุติ 2');
        return;
      }

      this.currentTab = tabKey;
      this.renderTabsState();
      this.renderSubTierBar();
      this.renderTreeCanvas();
    }

    /**
     * Renders active & locked styling for navigation tabs.
     */
    renderTabsState() {
      if (!this.dom.navTabs) return;
      const state = this.engine.getState();

      this.dom.navTabs.forEach(tabBtn => {
        const tabKey = tabBtn.getAttribute('data-tab');
        const isCurrent = tabKey === this.currentTab;
        const isOppLocked = ['earth', 'water', 'fire', 'wind'].includes(tabKey) && this.engine.isElementBlocked(tabKey);
        const isTierLocked = (tabKey === 'reborn1' && state.rebornTier < 1) || (tabKey === 'reborn2' && state.rebornTier < 2);

        tabBtn.classList.toggle('active', isCurrent);
        tabBtn.classList.toggle('opposing-locked', isOppLocked);
        tabBtn.classList.toggle('tier-locked', isTierLocked);
        tabBtn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });
    }

    /**
     * Renders sub-tier bar (Reborn 2 Title selector or tree description).
     */
    renderSubTierBar() {
      if (!this.dom.tierSelectorGroup) return;
      this.dom.tierSelectorGroup.innerHTML = '';

      if (this.currentTab === 'reborn2') {
        if (this.dom.subTierBar) this.dom.subTierBar.style.display = 'flex';
        const activeTitle = this.engine ? this.engine.getActiveTitle() : null;
        if (activeTitle) {
          this.currentTitle = activeTitle;
        }

        const titles = [
          { id: 'จอมทัพ', name: '⚔️ จอมทัพ' },
          { id: 'จอมยุทธ', name: '🛡️ จอมยุทธ' },
          { id: 'กุนซือ', name: '📜 กุนซือ' },
          { id: 'เซียน', name: '☯️ เซียน' }
        ];

        titles.forEach(t => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isSelected = this.currentTitle === t.id;
          const isLocked = activeTitle && activeTitle !== t.id;
          btn.className = `title-pill ${isSelected ? 'active' : ''} ${isLocked ? 'locked' : ''}`;
          btn.innerHTML = `<span>${t.name}</span>${isLocked ? ' 🔒' : ''}`;
          if (isLocked) {
            btn.title = `ล็อคอยู่: มีการอัพแต้มในสาย "${activeTitle}" อยู่แล้ว กรุณารีเซ็ตหน้าจุติ 2 ก่อนเปลี่ยนสาย`;
          }

          btn.addEventListener('click', () => {
            if (isLocked) {
              this.showToast(`ล็อคสาย "${activeTitle}" อยู่ — กด "↺ รีเซ็ตหน้านี้" ก่อนเปลี่ยนสมญานาม`);
              return;
            }
            this.currentTitle = t.id;
            this.renderSubTierBar();
            this.renderTreeCanvas();
          });
          this.dom.tierSelectorGroup.appendChild(btn);
        });

        if (this.dom.subTierDescription) {
          this.dom.subTierDescription.textContent = '';
        }
      } else {
        if (this.dom.subTierBar) this.dom.subTierBar.style.display = 'none';
        if (this.dom.subTierDescription) {
          this.dom.subTierDescription.textContent = '';
        }
      }
    }

    /**
     * Draws a seamless 4px #73b1b8 SVG extension line between parent skill edge and RB2 skill edge.
     */
    appendExtensionLineSvg(svgEl, parentSkill, rb2Skill, offsetX, offsetY) {
      const svgNs = 'http://www.w3.org/2000/svg';
      const px = offsetX + parentSkill.dx;
      const py = offsetY + parentSkill.dy;
      const cx = offsetX + rb2Skill.dx;
      const cy = offsetY + rb2Skill.dy;
      const dir = rb2Skill.extDir;

      const isParentLearned = this.engine.getSkillLevel(parentSkill.id) >= 1;
      const isTierLocked = this.engine.getState().rebornTier < 2;
      const cls = `svg-rb2-ext ${isParentLearned ? 'active' : ''} ${isTierLocked ? 'locked' : ''}`;

      // Orthogonal L-shape (ยึกยัก) for top-left & top-right
      if (dir === 'top-left' || dir === 'top-right') {
        const startX = dir === 'top-left' ? px : px + 64;
        const startY = py + 32;
        const cornerX = cx + 32;
        const cornerY = startY;
        const endX = cornerX;
        const endY = cy + 64;

        const path = document.createElementNS(svgNs, 'polyline');
        path.setAttribute('points', `${startX},${startY} ${cornerX},${cornerY} ${endX},${endY}`);
        path.setAttribute('stroke-linejoin', 'miter');
        path.setAttribute('data-parent', parentSkill.id);
        path.setAttribute('data-child', rb2Skill.id);
        path.setAttribute('class', cls);
        svgEl.appendChild(path);
        return;
      }

      let x1, y1, x2, y2;
      if (dir === 'top') {
        x1 = px + 32; y1 = py;
        x2 = cx + 32; y2 = cy + 64;
      } else if (dir === 'bottom') {
        x1 = px + 32; y1 = py + 64;
        x2 = cx + 32; y2 = cy;
      } else if (dir === 'left') {
        x1 = px;      y1 = py + 32;
        x2 = cx + 64; y2 = cy + 32;
      } else { // right
        x1 = px + 64; y1 = py + 32;
        x2 = cx;      y2 = cy + 32;
      }

      const line = document.createElementNS(svgNs, 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', x2);
      line.setAttribute('y2', y2);
      line.setAttribute('data-parent', parentSkill.id);
      line.setAttribute('data-child', rb2Skill.id);
      line.setAttribute('class', cls);
      svgEl.appendChild(line);
    }

    /**
     * Renders tree canvas: Pre-Reborn (820x450 w/ RB2 ext), Reborn 1 (2x2 split grid w/ RB2 ext), or Reborn 2 (665x380 w/ 8 clockwise slots).
     */
    renderTreeCanvas() {
      if (!this.dom.treeNodes) return;

      if (this.currentTab === 'reborn1') {
        if (this.dom.treeCanvas) this.dom.treeCanvas.style.display = 'none';
        if (this.dom.rb1GridContainer) {
          this.dom.rb1GridContainer.style.display = 'grid';
          this.renderReborn1SplitGrid();
        }
        return;
      }

      // Show main canvas, hide RB1 split grid
      if (this.dom.treeCanvas) this.dom.treeCanvas.style.display = 'block';
      if (this.dom.rb1GridContainer) this.dom.rb1GridContainer.style.display = 'none';

      this.dom.treeNodes.innerHTML = '';
      if (this.dom.svgConnectors) this.dom.svgConnectors.innerHTML = '';

      if (this.currentTab === 'reborn2') {
        this.renderReborn2Canvas();
        return;
      }

      // Pre-Reborn Elemental Tab (820x450 viewport, BG_OFFSET = 130, 66)
      const lineNum = { earth: 1, water: 2, fire: 3, wind: 4 }[this.currentTab] || 1;
      const bgImage = `assets/skills/lines/SkillTreeLine${lineNum}.png`;
      const baseIds = this.data.lines[String(lineNum)] ? this.data.lines[String(lineNum)].skillIds : [];
      const rb2ElemIds = ((this.data.reborn2Independent && this.data.reborn2Independent[this.currentTab]) || [])
        .filter(id => {
          const s = this.data.skills[id];
          return s && s.extParentLine === lineNum;
        });

      const allIds = [...baseIds, ...rb2ElemIds];

      if (this.dom.treeCanvas) {
        this.dom.treeCanvas.classList.remove('mode-rb2');
        this.dom.treeCanvas.classList.add('mode-pre');
      }
      if (this.dom.treeBgImage) this.dom.treeBgImage.src = bgImage;
      if (this.dom.svgConnectors) this.dom.svgConnectors.setAttribute('viewBox', '0 0 820 450');

      const skillsInViewMap = {};
      allIds.forEach(id => {
        const s = this.data.skills[id];
        if (s) skillsInViewMap[id] = s;
      });

      // Draw seamless 4px cyan SVG extension lines for RB2 skills
      if (this.dom.svgConnectors) {
        rb2ElemIds.forEach(id => {
          const s = this.data.skills[id];
          const pid = s && s.prerequisites && s.prerequisites[0];
          const ps = pid ? this.data.skills[pid] : null;
          if (s && ps) {
            this.appendExtensionLineSvg(this.dom.svgConnectors, ps, s, 130, 66);
          }
        });
      }

      // Render all nodes
      allIds.forEach(id => {
        const skill = this.data.skills[id];
        if (skill) {
          this.renderSkillNode(skill, skillsInViewMap, this.dom.treeNodes, 820, 450, 130, 66);
        }
      });
    }

    /**
     * Renders Reborn 1 tab as 4 authentic element slices in a 2x2 grid with seamless 4px RB2 extensions.
     */
    renderReborn1SplitGrid() {
      const container = this.dom.rb1GridContainer;
      if (!container) return;
      container.innerHTML = '';

      const state = this.engine.getState();
      const line5Ids = this.data.lines['5'] ? this.data.lines['5'].skillIds : [];

      RB1_ELEMENT_CONFIG.forEach(cfg => {
        const isOpp = this.engine.isElementBlocked(cfg.elem);
        const isMain = state.element === cfg.elem;

        const card = document.createElement('div');
        card.className = `rb1-elem-card ${isOpp ? 'opposing-locked' : ''}`;

        const header = document.createElement('div');
        header.className = 'rb1-elem-header';
        header.innerHTML = `
          <span>${cfg.name}</span>
          <span class="rb1-cost-tag">${isOpp ? '🔒 ธาตุตรงข้าม' : (isMain ? 'ธาตุหลัก ×1' : 'ธาตุรอง ×2')}</span>
        `;
        card.appendChild(header);

        const viewport = document.createElement('div');
        viewport.className = 'rb1-elem-viewport';

        // Cropped authentic SkillTreeLine5 slice
        const bgImg = document.createElement('img');
        bgImg.className = 'rb1-bg-slice';
        bgImg.src = cfg.slice;
        bgImg.alt = cfg.name;
        bgImg.style.left = `calc(${cfg.offsetX + cfg.sliceX} / 340 * 100%)`;
        bgImg.style.top = `calc(${cfg.offsetY} / 400 * 100%)`;
        bgImg.style.width = `calc(${cfg.sliceW} / 340 * 100%)`;
        bgImg.style.height = `calc(300 / 400 * 100%)`;
        viewport.appendChild(bgImg);

        // SVG layer for seamless 4px cyan RB2 extensions
        const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svgEl.setAttribute('class', 'rb1-svg-layer');
        svgEl.setAttribute('viewBox', '0 0 340 400');
        svgEl.setAttribute('preserveAspectRatio', 'none');
        viewport.appendChild(svgEl);

        // Nodes layer
        const nodesLayer = document.createElement('div');
        nodesLayer.className = 'rb1-nodes-layer';
        viewport.appendChild(nodesLayer);

        // Filter RB1 skills + RB2 extensions belonging to this element
        const rb1Ids = line5Ids.filter(id => {
          const s = this.data.skills[id];
          return s && s.element === cfg.elem;
        });
        const rb2Ids = ((this.data.reborn2Independent && this.data.reborn2Independent[cfg.elem]) || [])
          .filter(id => {
            const s = this.data.skills[id];
            return s && s.extParentLine === 5;
          });

        const allIds = [...rb1Ids, ...rb2Ids];
        const map = {};
        allIds.forEach(id => { if (this.data.skills[id]) map[id] = this.data.skills[id]; });

        rb2Ids.forEach(id => {
          const s = this.data.skills[id];
          const pid = s && s.prerequisites && s.prerequisites[0];
          const ps = pid ? this.data.skills[pid] : null;
          if (s && ps) {
            this.appendExtensionLineSvg(svgEl, ps, s, cfg.offsetX, cfg.offsetY);
          }
        });

        allIds.forEach(id => {
          const skill = this.data.skills[id];
          if (skill) {
            this.renderSkillNode(skill, map, nodesLayer, 340, 400, cfg.offsetX, cfg.offsetY);
          }
        });

        card.appendChild(viewport);
        container.appendChild(card);
      });
    }

    /**
     * Renders Reborn 2 tab (665x380 viewport, 5 Title skills + 8 clockwise slots).
     */
    renderReborn2Canvas() {
      if (this.dom.treeCanvas) {
        this.dom.treeCanvas.classList.remove('mode-pre');
        this.dom.treeCanvas.classList.add('mode-rb2');
      }
      if (this.dom.treeBgImage) this.dom.treeBgImage.src = 'assets/skills/lines/SkillTreeLine6.png';
      if (this.dom.svgConnectors) this.dom.svgConnectors.setAttribute('viewBox', '0 0 665 380');

      const state = this.engine.getState();
      const titleSkillIds = REBORN2_TITLES[this.currentTitle] || REBORN2_TITLES['จอมทัพ'];
      const unlockedSet = new Set(this.engine.getUnlockedRb2Slots());

      const map = {};
      titleSkillIds.forEach(id => { if (this.data.skills[id]) map[id] = this.data.skills[id]; });

      // 1. Render 8 Clockwise Slots (clean game boxes: dim when locked, bright when unlocked, drag-and-drop rearrangeable)
      const bindSlotDropTarget = (el, targetSlot) => {
        el.addEventListener('dragover', (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          el.classList.add('drag-over');
        });
        el.addEventListener('dragleave', () => {
          el.classList.remove('drag-over');
        });
        el.addEventListener('drop', (e) => {
          e.preventDefault();
          el.classList.remove('drag-over');
          const fromSlot = Number(e.dataTransfer ? e.dataTransfer.getData('text/plain') : 0);
          if (fromSlot && fromSlot !== targetSlot) {
            this.engine.moveOrSwapRb2Slot(fromSlot, targetSlot);
          }
        });
      };

      REBORN2_EMPTY_SLOTS.forEach(s => {
        const assignedSkillId = state.rb2Slots ? state.rb2Slots[s.slot] : null;
        const isUnlocked = unlockedSet.has(s.slot);

        if (assignedSkillId && this.data.skills[assignedSkillId]) {
          // Render the learned RB2 elemental skill right inside this slot (draggable to other unlocked slots!)
          const rb2Skill = this.data.skills[assignedSkillId];
          const slotNode = this.renderSkillNode(
            Object.assign({}, rb2Skill, { dx: s.dx, dy: s.dy }),
            map,
            this.dom.treeNodes,
            665, 380, 50, 40,
            { hideRb2Tag: true }
          );
          slotNode.classList.add('rb2-slot-node');
          slotNode.setAttribute('draggable', 'true');
          slotNode.setAttribute('data-rb2-slot', String(s.slot));
          slotNode.title = `${rb2Skill.name} (ลากเพื่อย้ายหรือสลับตำแหน่งช่องได้)`;
          slotNode.addEventListener('dragstart', (e) => {
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(s.slot));
            }
          });
          bindSlotDropTarget(slotNode, s.slot);
          return slotNode;
        }

        const el = document.createElement('div');
        el.className = `empty-slot ${isUnlocked ? 'slot-unlocked' : 'slot-locked'}`;
        el.setAttribute('data-rb2-slot', String(s.slot));
        el.style.left = `calc(${(50 + s.dx)} / 665 * 100%)`;
        el.style.top = `calc(${(40 + s.dy)} / 380 * 100%)`;

        if (isUnlocked) {
          el.title = 'ช่องเปิดแล้ว — กดเรียนสกิลจุติ 2 ในแท็บธาตุ/จุติ 1 หรือลากสกิลมาวางที่นี่ได้';
          bindSlotDropTarget(el, s.slot);
        } else {
          const parentTitleId = this.engine.getSlotParentSkillId(s.slot, this.currentTitle);
          const parentTitleSkill = parentTitleId ? this.data.skills[parentTitleId] : null;
          const pName = parentTitleSkill ? parentTitleSkill.name : 'สกิลสมญานาม';
          el.title = `ช่องยังไม่เปิด — ต้องอัพ "${pName}" อย่างน้อย Lv.1 ก่อน`;
        }

        this.dom.treeNodes.appendChild(el);
      });

      // 2. Render 5 Title Skills
      titleSkillIds.forEach(id => {
        const skill = this.data.skills[id];
        if (skill) {
          this.renderSkillNode(skill, map, this.dom.treeNodes, 665, 380, 50, 40);
        }
      });
    }

    drawSvgConnectors() {
      // Extension lines are rendered inline in renderTreeCanvas / renderReborn1SplitGrid
    }

    /**
     * Renders an individual authentic game-style skill node onto a container.
     */
    renderSkillNode(skill, skillsInViewMap, containerEl, vw = 665, vh = 380, offX = 50, offY = 40, opts = {}) {
      const node = document.createElement('div');
      const isRb2Ext = this.engine.isRb2ElemSkill(skill.id);
      node.className = `skill-node ${isRb2Ext ? 'rb2-ext-node' : ''} ${this.selectedSkillId === skill.id ? 'selected' : ''}`;
      node.id = `skillNode_${skill.id}`;
      node.setAttribute('data-skill-id', skill.id);

      const dx = (skill.dx !== undefined) ? skill.dx : (skill.x - 32);
      const dy = (skill.dy !== undefined) ? skill.dy : (skill.y - 32);

      node.style.left = `calc(${(offX + dx)} / ${vw} * 100%)`;
      node.style.top = `calc(${(offY + dy)} / ${vh} * 100%)`;

      // Icon image
      const iconImg = document.createElement('img');
      iconImg.className = 'node-icon';
      iconImg.src = skill.iconPath || `assets/skills/icons/${skill.icon}`;
      iconImg.alt = skill.name;
      iconImg.loading = 'lazy';
      node.appendChild(iconImg);

      // Authentic Top-Right Orange Circle Badge (Current Level)
      const levelBadge = document.createElement('span');
      levelBadge.className = 'node-level-badge';
      levelBadge.id = `levelBadge_${skill.id}`;
      node.appendChild(levelBadge);

      // Authentic Bottom-Right Max Level Number
      const maxBadge = document.createElement('span');
      maxBadge.className = 'node-max-badge';
      maxBadge.textContent = skill.maxLevel || 10;
      node.appendChild(maxBadge);

      // Top-Left Tag for RB2 extension skills (hidden inside RB2 slots for clean game look)
      if (!opts.hideRb2Tag && isRb2Ext) {
        const tag = document.createElement('span');
        tag.className = 'node-rb2-tag';
        tag.textContent = 'จุติ 2';
        node.appendChild(tag);
      }

      // Node Event Listeners
      this.bindNodeInteractions(node, skill);

      containerEl.appendChild(node);
      this.updateNodeVisualState(node, skill);
      return node;
    }

    /**
     * Selects a skill and displays it in the Smart Control Bar.
     */
    selectSkill(skillId) {
      this.selectedSkillId = Number(skillId);
      document.querySelectorAll('.skill-node').forEach(n => {
        n.classList.toggle('selected', Number(n.getAttribute('data-skill-id')) === this.selectedSkillId);
      });
      this.updateSmartControlBar();
    }

    /**
     * Updates the Smart Control Bar below the canvas for the selected skill.
     */
    updateSmartControlBar() {
      if (!this.dom.scbContent || !this.dom.scbEmptyHint) return;
      const skill = this.selectedSkillId ? this.data.skills[this.selectedSkillId] : null;
      if (!skill) {
        this.dom.scbEmptyHint.style.display = 'block';
        this.dom.scbContent.style.display = 'none';
        return;
      }

      this.dom.scbEmptyHint.style.display = 'none';
      this.dom.scbContent.style.display = 'flex';

      const state = this.engine.getState();
      const lvl = this.engine.getSkillLevel(skill.id);
      const max = skill.maxLevel || 10;
      const costNow = this.engine.getSkillCost(skill.id, lvl);
      const costMax = this.engine.getSkillCost(skill.id, max);
      const isCross = ['earth', 'water', 'fire', 'wind'].includes(skill.element) && state.element !== skill.element;

      if (this.dom.scbIcon) this.dom.scbIcon.src = skill.iconPath || `assets/skills/icons/${skill.icon}`;
      if (this.dom.scbName) this.dom.scbName.textContent = skill.name;
      if (this.dom.scbDesc) this.dom.scbDesc.textContent = skill.desc || 'ไม่มีคำอธิบาย';
      if (this.dom.scbLevelDisplay) this.dom.scbLevelDisplay.textContent = `${lvl} / ${max}`;

      if (this.dom.scbBadges) {
        const tierLabel = skill.tier === 0 ? 'ก่อนจุติ' : (skill.tier === 1 ? 'จุติ 1' : (skill.tier === 2 ? 'จุติ 2 (เฉพาะธาตุ)' : 'สมญานามจุติ 2'));
        let html = `<span class="scb-badge">${ELEM_NAMES_TH[skill.element] || 'ทั่วไป'}</span>`;
        html += `<span class="scb-badge ${skill.tier >= 2 ? 'badge-rb2' : ''}">${tierLabel}</span>`;
        if (isCross) html += `<span class="scb-badge badge-cross">ข้ามธาตุ ×2</span>`;
        const assignedSlot = this.engine.getSlotForRb2Skill(skill.id);
        if (assignedSlot) html += `<span class="scb-badge badge-rb2">ช่องจุติ 2 #${assignedSlot}</span>`;
        this.dom.scbBadges.innerHTML = html;
      }

      if (this.dom.scbMeta) {
        const sep = skill.prereqMode === 'or' ? ' หรือ ' : ', ';
        const prereqNames = (skill.prerequisites || [])
          .map(pid => (this.data.skills[pid] ? this.data.skills[pid].name : `#${pid}`))
          .join(sep);
        this.dom.scbMeta.innerHTML = `
          <span>⚡ SP: <strong>${skill.spCost || 0}</strong></span>
          <span>🎯 ${skill.targetScope || '-'}</span>
          <span>💎 ใช้แต้ม: <strong>${costNow}</strong> (Max: ${costMax})</span>
          ${prereqNames ? `<span>🔗 ต้องมี: <strong>${prereqNames}</strong></span>` : ''}
        `;
      }
    }

    /**
     * Binds mouse, context menu, wheel, and touch interactions on a node.
     */
    bindNodeInteractions(node, skill) {
      node.addEventListener('click', (e) => {
        e.preventDefault();
        this.selectSkill(skill.id);
        if (e.shiftKey) {
          this.tryUpgradeSkill(skill.id, 'max');
        } else if (e.ctrlKey || e.altKey) {
          this.engine.resetSkill(skill.id);
        } else {
          this.tryUpgradeSkill(skill.id, 'inc');
        }
      });

      node.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.selectSkill(skill.id);
        this.engine.decreaseSkill(skill.id);
      });

      node.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.selectSkill(skill.id);
        if (e.deltaY < 0) {
          this.tryUpgradeSkill(skill.id, 'inc');
        } else if (e.deltaY > 0) {
          this.engine.decreaseSkill(skill.id);
        }
      }, { passive: false });

      node.addEventListener('mouseenter', (e) => {
        this.showTooltip(skill, e.clientX, e.clientY);
      });
      node.addEventListener('mousemove', (e) => {
        this.positionTooltip(e.clientX, e.clientY);
      });
      node.addEventListener('mouseleave', () => {
        this.hideTooltip();
      });
    }

    /**
     * Updates visual state classes on all rendered nodes.
     */
    updateNodeStates() {
      const nodes = document.querySelectorAll('.skill-node');
      nodes.forEach(node => {
        const sid = Number(node.getAttribute('data-skill-id'));
        const skill = this.data.skills[sid];
        if (skill) {
          this.updateNodeVisualState(node, skill);
        }
      });
    }

    /**
     * Updates the authentic game classes and badges of a single skill node.
     */
    updateNodeVisualState(node, skill) {
      const level = this.engine.getSkillLevel(skill.id);
      const isLocked = this.engine.isSkillLocked(skill.id);
      const isMaxed = this.engine.isSkillMaxed(skill.id);
      const reqTier = this.engine.getSkillRebornRequirement(skill.id);
      const isHardBlocked = reqTier > this.engine.getState().rebornTier || (skill.element && this.engine.isElementBlocked(skill.element));

      node.classList.remove('locked', 'hard-blocked', 'available', 'learned', 'maxed');

      if (isHardBlocked) {
        node.classList.add('hard-blocked');
      } else if (isLocked && level === 0) {
        node.classList.add('locked');
      } else if (level === 0) {
        node.classList.add('available');
      } else if (isMaxed) {
        node.classList.add('maxed');
      } else {
        node.classList.add('learned');
      }

      // Authentic Orange Circle Current Level Badge (Top-Right)
      const badge = node.querySelector('.node-level-badge');
      if (badge) {
        if (level > 0) {
          badge.classList.remove('is-zero');
          badge.textContent = String(level);
        } else {
          badge.classList.add('is-zero');
          badge.textContent = '';
        }
      }

      if (this.activeTooltipSkill && this.activeTooltipSkill.id === skill.id) {
        this.populateTooltipContent(skill);
      }
    }

    updateSvgConnectors() {
      // Handled dynamically during renderTreeCanvas
    }

    // ==========================================
    // FLOATING TOOLTIP CONTROLLER
    // ==========================================

    showTooltip(skill, clientX, clientY) {
      if (!this.dom.tooltip) return;
      // Do not show floating hover popup on touch/mobile screens (Smart Control Bar handles details cleanly)
      if (typeof window !== 'undefined' && (window.innerWidth <= 820 || (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches))) {
        return;
      }
      this.activeTooltipSkill = skill;
      this.populateTooltipContent(skill);
      this.dom.tooltip.style.display = 'flex';
      this.dom.tooltip.setAttribute('aria-hidden', 'false');
      this.positionTooltip(clientX, clientY);
    }

    hideTooltip() {
      if (!this.dom.tooltip) return;
      this.activeTooltipSkill = null;
      this.dom.tooltip.style.display = 'none';
      this.dom.tooltip.setAttribute('aria-hidden', 'true');
    }

    populateTooltipContent(skill) {
      if (!this.dom.tooltip) return;

      const state = this.engine.getState();
      const currentLevel = this.engine.getSkillLevel(skill.id);
      const maxLevel = skill.maxLevel || 10;
      const pointsUsed = this.engine.getSkillCost(skill.id, currentLevel);
      const nextLevelCost = this.engine.getSkillCost(skill.id, currentLevel + 1);

      // Icon & Name
      if (this.dom.ttIcon) {
        this.dom.ttIcon.src = skill.iconPath || `assets/skills/icons/${skill.icon}`;
      }
      if (this.dom.ttName) {
        this.dom.ttName.textContent = skill.name;
      }

      // Element & Tier Badges
      if (this.dom.ttBadgeElem) {
        this.dom.ttBadgeElem.textContent = ELEM_NAMES_TH[skill.element] || skill.elementTh || 'ทั่วไป';
        this.dom.ttBadgeElem.className = `tooltip-badge elem-${skill.element}`;
      }
      if (this.dom.ttBadgeTier) {
        const tierName = skill.tier === 0 ? 'ก่อนจุติ' : (skill.tier === 1 ? 'จุติ 1' : (skill.tier === 2 ? 'จุติ 2' : 'สายอาชีพ'));
        this.dom.ttBadgeTier.textContent = tierName;
      }
      if (this.dom.ttBadgeType) {
        this.dom.ttBadgeType.textContent = skill.actionType || 'เวทมนตร์';
      }

      // Cross-Element 2x Penalty Indicator
      const isElemental = ['earth', 'water', 'fire', 'wind'].includes(skill.element);
      const isCrossElement = isElemental && (skill.element !== state.element);
      if (this.dom.ttCrossWarning) {
        this.dom.ttCrossWarning.style.display = isCrossElement ? 'flex' : 'none';
      }

      // Attributes Grid
      if (this.dom.ttLevel) {
        this.dom.ttLevel.textContent = `${currentLevel} / ${maxLevel}`;
      }
      if (this.dom.ttSp) {
        this.dom.ttSp.textContent = skill.spCost || skill.sp || 0;
      }
      if (this.dom.ttScope) {
        this.dom.ttScope.textContent = skill.targetScope || '1 เป้าหมาย';
      }
      if (this.dom.ttCost) {
        this.dom.ttCost.textContent = `${pointsUsed} แต้ม` + (currentLevel < maxLevel ? ` (ถัดไป: ${nextLevelCost} แต้ม)` : ' (เต็ม)');
      }

      // Description / Lore
      if (this.dom.ttDesc) {
        this.dom.ttDesc.textContent = skill.desc || 'ไม่มีคำอธิบาย';
      }

      // Prerequisites Checklist
      if (this.dom.ttPrereqsList && typeof document !== 'undefined') {
        this.dom.ttPrereqsList.innerHTML = '';
        const prereqs = skill.prerequisites || (skill.prereqId ? [skill.prereqId] : []);

        if (prereqs.length === 0) {
          const item = document.createElement('div');
          item.className = 'tooltip-prereq-item unlocked';
          item.innerHTML = '<span>✓ ไม่มีเงื่อนไข (เรียนได้ทันที)</span>';
          this.dom.ttPrereqsList.appendChild(item);
        } else {
          prereqs.forEach(pId => {
            const parentSkill = this.data.skills[pId];
            const parentName = parentSkill ? parentSkill.name : `สกิล #${pId}`;
            const parentLevel = this.engine.getSkillLevel(pId);
            const isParentMet = parentLevel >= 1;

            const item = document.createElement('div');
            item.className = `tooltip-prereq-item ${isParentMet ? 'unlocked' : 'locked'}`;
            item.innerHTML = `<span>${isParentMet ? '✓' : '✗'} ${parentName} (ต้องมี Lv.1) - ปัจจุบัน Lv.${parentLevel}</span>`;
            this.dom.ttPrereqsList.appendChild(item);
          });
        }
      }
    }

    /**
     * Positions floating tooltip with smart boundary collision detection.
     */
    positionTooltip(clientX, clientY) {
      if (!this.dom.tooltip || this.dom.tooltip.style.display === 'none') return;

      const padding = 12;
      const tooltipRect = this.dom.tooltip.getBoundingClientRect();
      const width = tooltipRect.width || 320;
      const height = tooltipRect.height || 260;

      let left = clientX + 16;
      let top = clientY + 16;

      // Flip left if extending past right edge
      if (left + width > window.innerWidth - padding) {
        left = clientX - width - 16;
      }
      if (left < padding) left = padding;

      // Flip up if extending past bottom edge
      if (top + height > window.innerHeight - padding) {
        top = clientY - height - 16;
      }
      if (top < padding) top = padding;

      this.dom.tooltip.style.left = `${left}px`;
      this.dom.tooltip.style.top = `${top}px`;
    }

    // ==========================================
    // SUMMARY DRAWER & LOADOUT SLOTS
    // ==========================================

    openSummaryDrawer() {
      if (!this.dom.summaryDrawer) return;
      this.updateSummaryDrawer();
      this.dom.summaryDrawer.classList.add('open');
      this.dom.summaryDrawer.setAttribute('aria-hidden', 'false');
      if (this.dom.drawerBackdrop) {
        this.dom.drawerBackdrop.classList.add('open');
        this.dom.drawerBackdrop.setAttribute('aria-hidden', 'false');
      }
    }

    closeSummaryDrawer() {
      if (!this.dom.summaryDrawer) return;
      this.dom.summaryDrawer.classList.remove('open');
      this.dom.summaryDrawer.setAttribute('aria-hidden', 'true');
      if (this.dom.drawerBackdrop) {
        this.dom.drawerBackdrop.classList.remove('open');
        this.dom.drawerBackdrop.setAttribute('aria-hidden', 'true');
      }
    }

    updateSummaryDrawer() {
      if (!this.dom.summaryDrawer) return;

      // Tree points breakdown
      if (this.dom.sumEarthPoints) this.dom.sumEarthPoints.textContent = `${this.engine.getTreePointsUsed('earth')} แต้ม`;
      if (this.dom.sumWaterPoints) this.dom.sumWaterPoints.textContent = `${this.engine.getTreePointsUsed('water')} แต้ม`;
      if (this.dom.sumFirePoints) this.dom.sumFirePoints.textContent = `${this.engine.getTreePointsUsed('fire')} แต้ม`;
      if (this.dom.sumWindPoints) this.dom.sumWindPoints.textContent = `${this.engine.getTreePointsUsed('wind')} แต้ม`;
      if (this.dom.sumRb1Points) this.dom.sumRb1Points.textContent = `${this.engine.getTreePointsUsed('reborn1')} แต้ม`;
      if (this.dom.sumRb2Points) this.dom.sumRb2Points.textContent = `${this.engine.getTreePointsUsed('reborn2')} แต้ม`;

      // Learned skills list
      const state = this.engine.getState();
      const allocatedPairs = Object.entries(state.allocations)
        .filter(([_, lvl]) => lvl > 0)
        .sort((a, b) => Number(a[0]) - Number(b[0]));

      if (this.dom.learnedSkillsCount) {
        this.dom.learnedSkillsCount.textContent = allocatedPairs.length;
      }

      if (this.dom.learnedSkillsContainer) {
        this.dom.learnedSkillsContainer.innerHTML = '';

        if (allocatedPairs.length === 0) {
          const emptyMsg = document.createElement('div');
          emptyMsg.style.padding = '12px';
          emptyMsg.style.textAlign = 'center';
          emptyMsg.style.color = 'var(--ts-parchment-text-muted)';
          emptyMsg.style.fontSize = '12px';
          emptyMsg.textContent = 'ยังไม่มีการอัพแต้มสกิลใดๆ';
          this.dom.learnedSkillsContainer.appendChild(emptyMsg);
        } else {
          allocatedPairs.forEach(([idStr, lvl]) => {
            const sid = Number(idStr);
            const skill = this.data.skills[sid];
            if (!skill) return;

            const cost = this.engine.getSkillCost(sid, lvl);
            const maxLvl = skill.maxLevel || 10;

            const card = document.createElement('div');
            card.className = 'learned-skill-card';

            card.innerHTML = `
              <div class="learned-skill-info">
                <img src="${skill.iconPath || `assets/skills/icons/${skill.icon}`}" class="learned-skill-icon" alt="">
                <div>
                  <div class="learned-skill-name">${skill.name}</div>
                  <div class="learned-skill-badge">Lv.${lvl}/${maxLvl} (${cost} แต้ม)</div>
                </div>
              </div>
              <div class="learned-skill-controls">
                <button type="button" class="node-btn-ctrl btn-skill-minus" title="ลด 1 ระดับ">-</button>
                <button type="button" class="node-btn-ctrl btn-skill-plus" title="เพิ่ม 1 ระดับ">+</button>
                <button type="button" class="node-btn-ctrl btn-skill-del" style="background:#991b1b;" title="รีเซ็ต">✕</button>
              </div>
            `;

            card.querySelector('.btn-skill-minus').addEventListener('click', () => this.engine.decreaseSkill(sid));
            card.querySelector('.btn-skill-plus').addEventListener('click', () => this.engine.increaseSkill(sid));
            card.querySelector('.btn-skill-del').addEventListener('click', () => this.engine.resetSkill(sid));

            this.dom.learnedSkillsContainer.appendChild(card);
          });
        }
      }

      // Generate text export for Discord / Forums
      if (this.dom.textExportArea) {
        this.dom.textExportArea.value = this.generateExportText();
      }

      this.renderSlots();
    }

    /**
     * Formats build summary into a clean Discord/Forum Markdown post.
     */
    generateExportText() {
      const state = this.engine.getState();
      const totalPoints = this.engine.getTotalPoints();
      const usedPoints = this.engine.getPointsUsed();
      const remaining = this.engine.getRemainingPoints();
      const shareUrl = this.getShareUrl();

      let text = `[TS Online Classic - ผังสกิลที่จำลอง]\n`;
      const elemName = (ELEM_NAMES_TH[state.element] || state.element);
      text += `ธาตุตัวละคร: ธาตุ${elemName} | เลเวล: ${state.level}\n`;
      text += `จุติ 1: ${state.rb1Level} | จุติ 2: ${state.rb2Level} | เควส: ${state.questPoints} | เปิดจุด: ${state.acupoints}\n`;
      text += `แต้มทั้งหมด: ${totalPoints} | ใช้ไปแล้ว: ${usedPoints} | คงเหลือ: ${remaining}\n\n`;
      text += `--- ทักษะที่อัพแต้ม ---\n`;

      const allocatedPairs = Object.entries(state.allocations)
        .filter(([_, lvl]) => lvl > 0)
        .sort((a, b) => Number(a[0]) - Number(b[0]));

      if (allocatedPairs.length === 0) {
        text += `(ยังไม่ได้อัพสกิล)\n`;
      } else {
        allocatedPairs.forEach(([idStr, lvl]) => {
          const sid = Number(idStr);
          const skill = this.data.skills[sid];
          if (skill) {
            const cost = this.engine.getSkillCost(sid, lvl);
            text += `• ${skill.name} (Lv. ${lvl}/${skill.maxLevel || 10}) [${cost} แต้ม]\n`;
          }
        });
      }

      text += `\n🔗 ลิงก์บิลด์: ${shareUrl}`;
      return text;
    }

    /**
     * Renders 5 LocalStorage build slots.
     */
    renderSlots() {
      if (!this.dom.slotsContainer) return;
      this.dom.slotsContainer.innerHTML = '';

      const slots = this.engine.listSlots();

      slots.forEach(slot => {
        const row = document.createElement('div');
        row.className = 'slot-row';

        const dateStr = slot.savedAt ? new Date(slot.savedAt).toLocaleDateString('th-TH', { hour: '2-digit', minute: '2-digit' }) : 'ยังไม่มีข้อมูล';

        row.innerHTML = `
          <div class="slot-meta">
            <span class="slot-title">ช่องที่ ${slot.slotIndex}: ${slot.name}</span>
            <span class="slot-time">${dateStr}</span>
          </div>
          <div class="slot-actions">
            <button type="button" class="ts-btn btn-slot-save" style="padding: 4px 8px; font-size: 11px;">💾 บันทึก</button>
            <button type="button" class="ts-btn btn-gold btn-slot-load" style="padding: 4px 8px; font-size: 11px;" ${!slot.hasData ? 'disabled style="opacity:0.5;"' : ''}>📂 โหลด</button>
          </div>
        `;

        row.querySelector('.btn-slot-save').addEventListener('click', () => {
          const customName = prompt(`ระบุชื่อสำหรับช่องเซฟที่ ${slot.slotIndex}:`, slot.hasData ? slot.name : `บิลด์ช่อง ${slot.slotIndex}`);
          if (customName !== null) {
            this.engine.saveSlot(slot.slotIndex, customName.trim());
            this.renderSlots();
            this.showToast(`บันทึกข้อมูลช่องที่ ${slot.slotIndex} สำเร็จ!`);
          }
        });

        row.querySelector('.btn-slot-load').addEventListener('click', () => {
          if (slot.hasData) {
            if (this.engine.loadSlot(slot.slotIndex)) {
              this.showToast(`โหลดข้อมูลช่องที่ ${slot.slotIndex} สำเร็จ!`);
            }
          }
        });

        this.dom.slotsContainer.appendChild(row);
      });
    }

    // ==========================================
    // URL HASH & SHARE CONTROLLER
    // ==========================================

    getShareUrl() {
      const hash = this.engine ? this.engine.exportHash() : '';
      if (typeof window !== 'undefined' && window.location && window.location.origin) {
        return window.location.origin + (window.location.pathname || '') + hash;
      }
      return hash;
    }

    syncUrlHash() {
      if (typeof window === 'undefined') return;
      this.isUpdatingHash = true;
      const hash = this.engine.exportHash();
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', hash);
      } else {
        window.location.hash = hash;
      }
      this.isUpdatingHash = false;
    }

    copyShareUrl() {
      const fullUrl = this.getShareUrl();
      this.copyToClipboard(fullUrl);
      this.showToast('คัดลอกลิงก์บิลด์เรียบร้อยแล้ว พร้อมแชร์!');
    }

    copyToClipboard(text) {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {
          this.fallbackCopy(text);
        });
      } else {
        this.fallbackCopy(text);
      }
    }

    fallbackCopy(text) {
      if (typeof document === 'undefined') return;
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
      } catch (e) {}
      document.body.removeChild(ta);
    }

    showToast(message) {
      if (!this.dom.toastNotification) return;
      this.dom.toastNotification.textContent = message;
      this.dom.toastNotification.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        if (this.dom.toastNotification) {
          this.dom.toastNotification.classList.remove('show');
        }
      }, 2500);
    }
  }

  // Export Singleton UI instance
  const ui = new TSSkillUIController();
  return ui;
});
