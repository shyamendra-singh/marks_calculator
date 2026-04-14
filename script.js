const NEGATIVE_RATIO = 1 / 3;

const configForm = document.getElementById("configForm");
const questionCountInput = document.getElementById("questionCount");
const totalMarksInput = document.getElementById("totalMarks");
const marksPerQuestionEl = document.getElementById("marksPerQuestion");
const negativePerQuestionEl = document.getElementById("negativePerQuestion");
const scoreValueEl = document.getElementById("scoreValue");
const scoreSubtextEl = document.getElementById("scoreSubtext");
const resultLabelEl = document.getElementById("resultLabel");
const summaryCorrectEl = document.getElementById("summaryCorrect");
const summaryIncorrectEl = document.getElementById("summaryIncorrect");
const summarySkippedEl = document.getElementById("summarySkipped");
const quickForm = document.getElementById("quickForm");
const quickCorrectInput = document.getElementById("quickCorrect");
const quickIncorrectInput = document.getElementById("quickIncorrect");
const questionGrid = document.getElementById("questionGrid");
const questionCardTemplate = document.getElementById("questionCardTemplate");
const tabButtons = document.querySelectorAll(".tab-btn");
const modePanels = document.querySelectorAll(".mode-panel");
const bulkButtons = document.querySelectorAll("[data-bulk]");
const settingsToggle = document.getElementById("settingsToggle");
const settingsPanel = document.getElementById("settingsPanel");
const settingsClose = document.getElementById("settingsClose");
const settingsBackdrop = document.getElementById("settingsBackdrop");

const appState = {
  questionCount: 120,
  totalMarks: 100,
  marksPerQuestion: 100 / 120,
  negativePerQuestion: (100 / 120) * NEGATIVE_RATIO,
  questionStatuses: [],
  currentMode: "quick",
  settingsOpen: false,
};

function roundToTwo(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatNumber(value, fractionDigits = 2) {
  return Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

function updateDerivedValues() {
  appState.marksPerQuestion = appState.totalMarks / appState.questionCount;
  appState.negativePerQuestion = appState.marksPerQuestion * NEGATIVE_RATIO;

  marksPerQuestionEl.textContent = formatNumber(appState.marksPerQuestion, 4);
  negativePerQuestionEl.textContent = formatNumber(appState.negativePerQuestion, 4);
  scoreSubtextEl.textContent = `out of ${formatNumber(appState.totalMarks)}`;
}

function calculateScore(correct, incorrect) {
  const rawScore = correct * appState.marksPerQuestion - incorrect * appState.negativePerQuestion;
  return roundToTwo(rawScore);
}

function updateSummary({ correct, incorrect, skipped, score, label }) {
  summaryCorrectEl.textContent = correct;
  summaryIncorrectEl.textContent = incorrect;
  summarySkippedEl.textContent = skipped;
  scoreValueEl.textContent = formatNumber(score);
  resultLabelEl.textContent = label;
}

function getDetailedCounts() {
  const correct = appState.questionStatuses.filter((status) => status === "correct").length;
  const incorrect = appState.questionStatuses.filter((status) => status === "incorrect").length;
  const skipped = appState.questionCount - correct - incorrect;

  return { correct, incorrect, skipped };
}

function syncQuickInputsFromDetailed() {
  const counts = getDetailedCounts();
  quickCorrectInput.value = counts.correct;
  quickIncorrectInput.value = counts.incorrect;
}

function renderQuestionCards() {
  questionGrid.innerHTML = "";

  const fragment = document.createDocumentFragment();

  appState.questionStatuses.forEach((status, index) => {
    const card = questionCardTemplate.content.firstElementChild.cloneNode(true);
    const numberEl = card.querySelector(".question-number");
    const statusLabelEl = card.querySelector(".question-status-label");
    const buttons = card.querySelectorAll(".state-btn");

    numberEl.textContent = `Question ${index + 1}`;
    card.dataset.index = String(index);

    applyCardStatus(card, status, statusLabelEl, buttons);

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        setQuestionStatus(index, button.dataset.state);
      });
    });

    fragment.appendChild(card);
  });

  questionGrid.appendChild(fragment);
}

function applyCardStatus(card, status, statusLabelEl, buttons) {
  const labels = {
    correct: "Correct",
    incorrect: "Incorrect",
    skipped: "Not attempted",
  };

  card.dataset.status = status;
  statusLabelEl.textContent = labels[status];

  buttons.forEach((button) => {
    button.classList.toggle("active", button.dataset.state === status);
  });
}

function refreshDetailedResult() {
  const counts = getDetailedCounts();
  const score = calculateScore(counts.correct, counts.incorrect);

  updateSummary({
    ...counts,
    score,
    label: "Calculated from question-wise input",
  });

  syncQuickInputsFromDetailed();
}

function setQuestionStatus(index, status) {
  appState.questionStatuses[index] = status;

  const card = questionGrid.querySelector(`[data-index="${index}"]`);
  if (card) {
    const statusLabelEl = card.querySelector(".question-status-label");
    const buttons = card.querySelectorAll(".state-btn");
    applyCardStatus(card, status, statusLabelEl, buttons);
  }

  if (appState.currentMode === "detailed") {
    refreshDetailedResult();
  }
}

function rebuildDetailedState() {
  appState.questionStatuses = Array.from({ length: appState.questionCount }, () => "skipped");
  renderQuestionCards();
  refreshDetailedResult();
}

function clampQuickInputs() {
  const correct = Math.max(0, Math.floor(Number(quickCorrectInput.value) || 0));
  const incorrect = Math.max(0, Math.floor(Number(quickIncorrectInput.value) || 0));
  const totalAttempted = correct + incorrect;

  if (totalAttempted > appState.questionCount) {
    const overflow = totalAttempted - appState.questionCount;
    if (incorrect >= overflow) {
      quickIncorrectInput.value = incorrect - overflow;
    } else {
      quickCorrectInput.value = Math.max(0, correct - (overflow - incorrect));
      quickIncorrectInput.value = 0;
    }
  } else {
    quickCorrectInput.value = correct;
    quickIncorrectInput.value = incorrect;
  }
}

function calculateFromQuickInput() {
  clampQuickInputs();

  const correct = Math.floor(Number(quickCorrectInput.value) || 0);
  const incorrect = Math.floor(Number(quickIncorrectInput.value) || 0);
  const skipped = Math.max(0, appState.questionCount - correct - incorrect);
  const score = calculateScore(correct, incorrect);

  updateSummary({
    correct,
    incorrect,
    skipped,
    score,
    label: "Calculated from quick input",
  });
}

function setSettingsOpen(isOpen) {
  appState.settingsOpen = isOpen;
  settingsPanel.hidden = !isOpen;
  settingsBackdrop.hidden = !isOpen;
  settingsToggle.setAttribute("aria-expanded", String(isOpen));
}

function switchMode(mode) {
  appState.currentMode = mode;

  tabButtons.forEach((button) => {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  modePanels.forEach((panel) => {
    const isActive = panel.id === `${mode}Mode`;
    panel.classList.toggle("active", isActive);
    panel.hidden = !isActive;
  });

  if (mode === "quick") {
    calculateFromQuickInput();
  } else {
    refreshDetailedResult();
  }
}

configForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const questionCount = Math.max(1, Math.floor(Number(questionCountInput.value) || 1));
  const totalMarks = Math.max(1, Number(totalMarksInput.value) || 1);

  appState.questionCount = questionCount;
  appState.totalMarks = totalMarks;

  questionCountInput.value = questionCount;
  totalMarksInput.value = totalMarks;

  updateDerivedValues();
  rebuildDetailedState();
  calculateFromQuickInput();
  setSettingsOpen(false);
});

quickForm.addEventListener("submit", (event) => {
  event.preventDefault();
  calculateFromQuickInput();
  switchMode("quick");
});

quickCorrectInput.addEventListener("input", clampQuickInputs);
quickIncorrectInput.addEventListener("input", clampQuickInputs);

bulkButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const bulkState = button.dataset.bulk;
    appState.questionStatuses = appState.questionStatuses.map(() => bulkState);
    renderQuestionCards();

    if (appState.currentMode === "detailed") {
      refreshDetailedResult();
    }
  });
});

tabButtons.forEach((button) => {
  button.addEventListener("click", () => switchMode(button.dataset.mode));
});

settingsToggle.addEventListener("click", () => {
  setSettingsOpen(!appState.settingsOpen);
});

settingsClose.addEventListener("click", () => {
  setSettingsOpen(false);
});

settingsBackdrop.addEventListener("click", () => {
  setSettingsOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && appState.settingsOpen) {
    setSettingsOpen(false);
  }
});

updateDerivedValues();
rebuildDetailedState();
calculateFromQuickInput();
