/**
 * 식담(Sikdam) - 학교 급식 및 알레르기 안심 알리미
 * Vanilla JS Application Code
 */

// NEIS API Configuration
const API_KEY = 'b337fff3f7a344579f45e8a21409f58f';
const BASE_URL_SCHOOL = 'https://open.neis.go.kr/hub/schoolInfo';
const BASE_URL_MEAL = 'https://open.neis.go.kr/hub/mealServiceDietInfo';

// Allergy Code to Korean Name Map
const ALLERGY_MAP = {
  "1": "난류",
  "2": "우유",
  "3": "메밀",
  "4": "땅콩",
  "5": "대두",
  "6": "밀",
  "7": "고등어",
  "8": "게",
  "9": "새우",
  "10": "돼지고기",
  "11": "복숭아",
  "12": "토마토",
  "13": "아황산류",
  "14": "호두",
  "15": "닭고기",
  "16": "쇠고기",
  "17": "오징어",
  "18": "조개류(굴,전복,홍합)",
  "19": "잣"
};

// Application State
const state = {
  currentSchool: null, // { officeCode, schoolCode, schoolName, regionName }
  selectedDate: new Date(),
  selectedAllergies: new Set(), // Set of string allergy codes (e.g. '1', '5')
  activeMealData: [] // Store current fetched meal rows for dynamic styling
};

// DOM Elements
const elements = {
  // Navigation
  tabMealBtn: document.getElementById('tab-meal-btn'),
  tabAllergyBtn: document.getElementById('tab-allergy-btn'),
  tabMealPane: document.getElementById('tab-meal'),
  tabAllergyPane: document.getElementById('tab-allergy'),
  allergyBadgeCount: document.getElementById('allergy-badge-count'),

  // School Search
  searchForm: document.getElementById('search-form'),
  schoolSearchInput: document.getElementById('school-search-input'),
  searchResults: document.getElementById('search-results'),
  searchResultsList: document.getElementById('search-results-list'),
  activeSchoolDisplay: document.getElementById('active-school-display'),
  schoolRegionBadge: document.getElementById('school-region-badge'),
  schoolNameText: document.getElementById('school-name-text'),
  changeSchoolBtn: document.getElementById('change-school-btn'),
  schoolEmptyGuide: document.getElementById('school-empty-guide'),

  // Meal Display
  mealSection: document.getElementById('meal-section'),
  prevDateBtn: document.getElementById('prev-date-btn'),
  nextDateBtn: document.getElementById('next-date-btn'),
  mealDatePicker: document.getElementById('meal-date-picker'),
  dateDisplayFriendly: document.getElementById('date-display-friendly'),
  todayBtn: document.getElementById('today-btn'),
  mealsGrid: document.getElementById('meals-grid'),
  mealLoading: document.getElementById('meal-loading'),

  // Allergy Checkboxes
  allergyChips: document.querySelectorAll('.allergy-chip input[type="checkbox"]'),
  selectAllAllergyBtn: document.getElementById('select-all-allergy'),
  clearAllAllergyBtn: document.getElementById('clear-all-allergy')
};

/* ==========================================================================
   Initialization
   ========================================================================== */
function init() {
  loadStateFromLocalStorage();
  setupEventListeners();
  syncAllergyChipsUI();
  updateAllergyBadge();
  
  // Initialize Date Picker
  syncDatePickerUI();

  // If a school was loaded from local storage, render active state & fetch meals
  if (state.currentSchool) {
    showActiveSchoolUI();
    fetchAndRenderMeals();
  } else {
    showEmptySchoolUI();
  }
}

/* ==========================================================================
   State & Storage Management
   ========================================================================== */
function loadStateFromLocalStorage() {
  // Load School
  const savedSchool = localStorage.getItem('sikdam_school');
  if (savedSchool) {
    try {
      state.currentSchool = JSON.parse(savedSchool);
    } catch (e) {
      console.error('Failed to parse saved school info', e);
      state.currentSchool = null;
    }
  }

  // Load Allergies
  const savedAllergies = localStorage.getItem('sikdam_allergies');
  if (savedAllergies) {
    try {
      const allergyArr = JSON.parse(savedAllergies);
      state.selectedAllergies = new Set(allergyArr);
    } catch (e) {
      console.error('Failed to parse saved allergy info', e);
      state.selectedAllergies = new Set();
    }
  }
}

function saveSchoolToLocalStorage(school) {
  state.currentSchool = school;
  if (school) {
    localStorage.setItem('sikdam_school', JSON.stringify(school));
  } else {
    localStorage.removeItem('sikdam_school');
  }
}

function saveAllergiesToLocalStorage() {
  const allergyArr = Array.from(state.selectedAllergies);
  localStorage.setItem('sikdam_allergies', JSON.stringify(allergyArr));
  updateAllergyBadge();
}

/* ==========================================================================
   Event Listeners Setup
   ========================================================================== */
function setupEventListeners() {
  // Navigation Tabs
  elements.tabMealBtn.addEventListener('click', () => switchTab('tab-meal'));
  elements.tabAllergyBtn.addEventListener('click', () => switchTab('tab-allergy'));

  // School Search
  elements.searchForm.addEventListener('submit', handleSchoolSearch);
  elements.changeSchoolBtn.addEventListener('click', handleResetSchool);
  
  // Date Navigation
  elements.prevDateBtn.addEventListener('click', () => adjustDate(-1));
  elements.nextDateBtn.addEventListener('click', () => adjustDate(1));
  elements.todayBtn.addEventListener('click', handleSetToday);
  elements.mealDatePicker.addEventListener('change', handleDatePickerChange);

  // Allergy Checkboxes
  elements.allergyChips.forEach(checkbox => {
    checkbox.addEventListener('change', handleAllergyCheckboxChange);
  });
  
  elements.selectAllAllergyBtn.addEventListener('click', handleSelectAllAllergies);
  elements.clearAllAllergyBtn.addEventListener('click', handleClearAllAllergies);
}

/* ==========================================================================
   Tab Navigation Logic
   ========================================================================== */
function switchTab(tabId) {
  // Remove active from all tabs
  elements.tabMealBtn.classList.remove('active');
  elements.tabAllergyBtn.classList.remove('active');
  elements.tabMealBtn.setAttribute('aria-selected', 'false');
  elements.tabAllergyBtn.setAttribute('aria-selected', 'false');

  elements.tabMealPane.style.display = 'none';
  elements.tabAllergyPane.style.display = 'none';

  // Activate selected tab
  if (tabId === 'tab-meal') {
    elements.tabMealBtn.classList.add('active');
    elements.tabMealBtn.setAttribute('aria-selected', 'true');
    elements.tabMealPane.style.display = 'block';
    
    // Re-render current meals list when returning to tab, to ensure allergy highlight updates
    if (state.currentSchool) {
      renderMeals(state.activeMealData);
    }
  } else if (tabId === 'tab-allergy') {
    elements.tabAllergyBtn.classList.add('active');
    elements.tabAllergyBtn.setAttribute('aria-selected', 'true');
    elements.tabAllergyPane.style.display = 'block';
  }
}

function updateAllergyBadge() {
  const count = state.selectedAllergies.size;
  if (count > 0) {
    elements.allergyBadgeCount.textContent = count;
    elements.allergyBadgeCount.style.display = 'inline-flex';
  } else {
    elements.allergyBadgeCount.style.display = 'none';
  }
}

/* ==========================================================================
   School Search logic
   ========================================================================== */
async function handleSchoolSearch() {
  const query = elements.schoolSearchInput.value.trim();
  if (!query) return;

  elements.searchResults.style.display = 'none';
  elements.searchResultsList.innerHTML = '';
  
  // Show visual loading on search button if needed, here just call api
  const searchBtn = document.getElementById('search-submit-btn');
  const originalBtnHTML = searchBtn.innerHTML;
  searchBtn.disabled = true;
  searchBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

  try {
    const response = await fetch(`${BASE_URL_SCHOOL}?KEY=${API_KEY}&Type=json&pIndex=1&pSize=30&SCHUL_NM=${encodeURIComponent(query)}`);
    const data = await response.json();

    if (data.schoolInfo && data.schoolInfo[1] && data.schoolInfo[1].row) {
      const rows = data.schoolInfo[1].row;
      renderSchoolSearchResults(rows);
    } else {
      elements.searchResultsList.innerHTML = '<li class="no-result">검색 결과가 없습니다.</li>';
      elements.searchResults.style.display = 'block';
    }
  } catch (error) {
    console.error('School search failed', error);
    elements.searchResultsList.innerHTML = '<li class="no-result error-text">학교 정보를 가져오는데 실패했습니다. 네트워크를 확인해주세요.</li>';
    elements.searchResults.style.display = 'block';
  } finally {
    searchBtn.disabled = false;
    searchBtn.innerHTML = originalBtnHTML;
  }
}

function renderSchoolSearchResults(schools) {
  elements.searchResultsList.innerHTML = '';
  
  schools.forEach(school => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="result-school-name">${school.SCHUL_NM}</span>
      <span class="result-school-region">${school.LCTN_SC_NM}</span>
    `;
    li.addEventListener('click', () => {
      selectSchool({
        officeCode: school.ATPT_OFCDC_SC_CODE,
        schoolCode: school.SD_SCHUL_CODE,
        schoolName: school.SCHUL_NM,
        regionName: school.LCTN_SC_NM
      });
    });
    elements.searchResultsList.appendChild(li);
  });

  elements.searchResults.style.display = 'block';
}

function selectSchool(school) {
  saveSchoolToLocalStorage(school);
  elements.searchResults.style.display = 'none';
  elements.schoolSearchInput.value = '';
  
  showActiveSchoolUI();
  fetchAndRenderMeals();
}

function handleResetSchool() {
  saveSchoolToLocalStorage(null);
  showEmptySchoolUI();
  state.activeMealData = [];
  elements.mealsGrid.innerHTML = '';
}

function showActiveSchoolUI() {
  elements.schoolRegionBadge.textContent = state.currentSchool.regionName;
  elements.schoolNameText.textContent = state.currentSchool.schoolName;
  
  elements.searchForm.style.display = 'none';
  elements.activeSchoolDisplay.style.display = 'flex';
  
  elements.schoolEmptyGuide.style.display = 'none';
  elements.mealSection.style.display = 'block';
}

function showEmptySchoolUI() {
  elements.searchForm.style.display = 'block';
  elements.activeSchoolDisplay.style.display = 'none';
  
  elements.schoolEmptyGuide.style.display = 'block';
  elements.mealSection.style.display = 'none';
}

/* ==========================================================================
   Date Management
   ========================================================================== */
function adjustDate(days) {
  state.selectedDate.setDate(state.selectedDate.getDate() + days);
  syncDatePickerUI();
  fetchAndRenderMeals();
}

function handleSetToday() {
  state.selectedDate = new Date();
  syncDatePickerUI();
  fetchAndRenderMeals();
}

function handleDatePickerChange(e) {
  if (e.target.value) {
    state.selectedDate = new Date(e.target.value);
    syncDatePickerUI();
    fetchAndRenderMeals();
  }
}

function syncDatePickerUI() {
  const year = state.selectedDate.getFullYear();
  const month = String(state.selectedDate.getMonth() + 1).padStart(2, '0');
  const date = String(state.selectedDate.getDate()).padStart(2, '0');
  
  // Update HTML Date Input
  elements.mealDatePicker.value = `${year}-${month}-${date}`;

  // Update friendly display
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = days[state.selectedDate.getDay()];
  elements.dateDisplayFriendly.textContent = `${year}년 ${month}월 ${date}일 (${dayName})`;
}

function getFormattedDateForAPI() {
  const year = state.selectedDate.getFullYear();
  const month = String(state.selectedDate.getMonth() + 1).padStart(2, '0');
  const date = String(state.selectedDate.getDate()).padStart(2, '0');
  return `${year}${month}${date}`;
}

/* ==========================================================================
   Meal Loading & Rendering
   ========================================================================== */
async function fetchAndRenderMeals() {
  if (!state.currentSchool) return;

  // Clear previous cards, show loading spinner
  elements.mealsGrid.querySelectorAll('.meal-card').forEach(el => el.remove());
  elements.mealLoading.style.display = 'flex';

  const dateStr = getFormattedDateForAPI();
  const url = `${BASE_URL_MEAL}?KEY=${API_KEY}&Type=json&pIndex=1&pSize=10&ATPT_OFCDC_SC_CODE=${state.currentSchool.officeCode}&SD_SCHUL_CODE=${state.currentSchool.schoolCode}&MLSV_YMD=${dateStr}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data.mealServiceDietInfo && data.mealServiceDietInfo[1] && data.mealServiceDietInfo[1].row) {
      state.activeMealData = data.mealServiceDietInfo[1].row;
      renderMeals(state.activeMealData);
    } else {
      state.activeMealData = [];
      renderNoMealsMessage();
    }
  } catch (error) {
    console.error('Meal retrieval failed', error);
    state.activeMealData = [];
    renderErrorMessage();
  } finally {
    elements.mealLoading.style.display = 'none';
  }
}

/**
 * Parses a raw dish text from NEIS (e.g. "오리불고기5.6.13.")
 * and splits into: name and allergyCodes list
 */
function parseMenuItem(rawText) {
  // 괄호가 쳐진 알레르기 유발 정보 번호 패턴 매칭 (예: "청국장찌개(5.9)" 또는 "들기름막국수(3.5.6.13.)")
  const bracketRegex = /(.*?)\(([\d\.\s]+)\)$/;
  let match = rawText.trim().match(bracketRegex);
  
  if (!match) {
    // 괄호가 없는 일반적인 알레르기 유발 정보 번호 패턴 매칭 (예: "오리불고기5.6.13.")
    const regex = /(.*?)([\d\.\s]+)$/;
    match = rawText.trim().match(regex);
  }
  
  if (match) {
    const name = match[1].trim();
    const allergyStr = match[2];
    // 마침표(.)를 기준으로 알레르기 번호 코드를 잘라냅니다.
    const allergyCodes = allergyStr.split('.')
      .map(code => code.trim())
      .filter(code => {
        const num = parseInt(code, 10);
        return !isNaN(num) && num >= 1 && num <= 19;
      });
    return { name, allergyCodes };
  } else {
    // 괄호도 없고 점도 없지만 그냥 숫자로 끝나는 패턴 처리 (예: "음료수1")
    const trailingNumberRegex = /(.*?)([\d]+)$/;
    const trailingMatch = rawText.trim().match(trailingNumberRegex);
    if (trailingMatch) {
      const name = trailingMatch[1].trim();
      const possibleCode = trailingMatch[2];
      const num = parseInt(possibleCode, 10);
      if (num >= 1 && num <= 19) {
        return { name, allergyCodes: [possibleCode] };
      }
    }
    return { name: rawText.trim(), allergyCodes: [] };
  }
}

function renderMeals(mealRows) {
  // Clear container first
  elements.mealsGrid.querySelectorAll('.meal-card').forEach(el => el.remove());

  if (mealRows.length === 0) {
    renderNoMealsMessage();
    return;
  }

  // Sort by meals type order (조식 -> 중식 -> 석식)
  const mealOrder = { '조식': 1, '중식': 2, '석식': 3 };
  const sortedRows = [...mealRows].sort((a, b) => {
    const orderA = mealOrder[a.MMEAL_SC_NM] || 99;
    const orderB = mealOrder[b.MMEAL_SC_NM] || 99;
    return orderA - orderB;
  });

  sortedRows.forEach(meal => {
    const card = document.createElement('article');
    card.className = 'meal-card';

    // Decide icon for meal type
    let typeIcon = 'fa-sun';
    if (meal.MMEAL_SC_NM === '조식') typeIcon = 'fa-cloud-sun';
    else if (meal.MMEAL_SC_NM === '석식') typeIcon = 'fa-moon';

    // Parse menu list (items are divided by <br/>)
    const rawItems = meal.DDISH_NM.split(/<br\s*\/?>/i).filter(item => item.trim() !== '');
    
    let menuItemsHTML = '';
    
    rawItems.forEach(rawItem => {
      const { name, allergyCodes } = parseMenuItem(rawItem);
      
      // Check if any of the food's allergen codes is selected by the user
      const hasAllergyConflict = allergyCodes.some(code => state.selectedAllergies.has(code));
      
      const itemClass = hasAllergyConflict ? 'meal-menu-item allergy-alert' : 'meal-menu-item';
      
      // Map allergy codes to readable names for tags
      const allergyNames = allergyCodes.map(code => ALLERGY_MAP[code] || code);
      const tagsHTML = allergyNames.length > 0 
        ? `<span class="allergy-info-tags" title="${allergyNames.join(', ')}">${allergyCodes.join(',')}</span>`
        : '';
      
      const warningIconHTML = hasAllergyConflict 
        ? `<i class="fa-solid fa-triangle-exclamation allergy-warning-icon" title="알레르기 경고: ${allergyNames.join(', ')} 포함"></i>` 
        : '';

      menuItemsHTML += `
        <li class="${itemClass}">
          <span class="menu-text">${name} ${tagsHTML}</span>
          ${warningIconHTML}
        </li>
      `;
    });

    card.innerHTML = `
      <div class="meal-type-header">
        <h3 class="meal-type"><i class="fa-solid ${typeIcon}"></i> ${meal.MMEAL_SC_NM}</h3>
        <span class="meal-calories">${meal.CAL_INFO}</span>
      </div>
      <ul class="meal-menu-list">
        ${menuItemsHTML}
      </ul>
    `;

    elements.mealsGrid.appendChild(card);
  });
}

function renderNoMealsMessage() {
  const el = document.createElement('div');
  el.className = 'empty-guide card';
  el.style.gridColumn = '1 / -1';
  el.innerHTML = `
    <i class="fa-solid fa-calendar-xmark guide-icon"></i>
    <h3>급식 정보가 없습니다</h3>
    <p>주말, 공휴일 또는 방학 기간이거나 학교에서 식단을 등록하지 않은 날짜입니다.</p>
  `;
  elements.mealsGrid.appendChild(el);
}

function renderErrorMessage() {
  const el = document.createElement('div');
  el.className = 'empty-guide card';
  el.style.gridColumn = '1 / -1';
  el.innerHTML = `
    <i class="fa-solid fa-circle-exclamation guide-icon" style="color: var(--alert-red);"></i>
    <h3>급식 정보 조회 실패</h3>
    <p>서버 통신 중 오류가 발생했거나 유효하지 않은 요청입니다. 잠시 후 다시 시도해 주세요.</p>
  `;
  elements.mealsGrid.appendChild(el);
}

/* ==========================================================================
   Allergy Control Panel Logic (Tab 2)
   ========================================================================== */
function syncAllergyChipsUI() {
  elements.allergyChips.forEach(checkbox => {
    checkbox.checked = state.selectedAllergies.has(checkbox.value);
  });
}

function handleAllergyCheckboxChange(e) {
  const code = e.target.value;
  if (e.target.checked) {
    state.selectedAllergies.add(code);
  } else {
    state.selectedAllergies.delete(code);
  }
  saveAllergiesToLocalStorage();
}

function handleSelectAllAllergies() {
  for (let i = 1; i <= 19; i++) {
    state.selectedAllergies.add(String(i));
  }
  syncAllergyChipsUI();
  saveAllergiesToLocalStorage();
}

function handleClearAllAllergies() {
  state.selectedAllergies.clear();
  syncAllergyChipsUI();
  saveAllergiesToLocalStorage();
}

// Fire application initialization on load
document.addEventListener('DOMContentLoaded', init);
