const STORAGE_KEY = "odapnote.questions.v1";

const initialQuestions = [
  {
    id: "sample-1",
    subject: "한국사",
    question: "조선 후기 정조가 설치한 왕권 강화를 위한 친위 부대의 이름은 무엇인가요?",
    answer: "장용영입니다. 정조는 자신의 친위 부대인 장용영을 설치해 왕권을 강화하고 개혁 정치를 뒷받침했습니다.",
    memo: "정조의 개혁 정책은 규장각, 장용영, 수원 화성을 함께 기억하기!",
    createdAt: daysAgo(1),
    solved: false,
    reviews: 0,
  },
  {
    id: "sample-2",
    subject: "컴퓨터활용능력",
    question: "엑셀에서 조건을 만족하는 셀의 개수를 구하는 함수는 무엇인가요?",
    answer: "COUNTIF 함수입니다. =COUNTIF(범위, 조건) 형식으로 사용합니다. 여러 조건에는 COUNTIFS를 사용합니다.",
    memo: "SUMIF(합계), COUNTIF(개수) 헷갈리지 않기",
    createdAt: daysAgo(2),
    solved: false,
    reviews: 1,
  },
  {
    id: "sample-3",
    subject: "한국어",
    question: "표준 발음법에서 '밟고'의 표준 발음은 무엇인가요?",
    answer: "[밥꼬]입니다. 겹받침 ㄼ은 자음 앞에서 ㄹ이 탈락하고, 뒤의 ㄱ은 된소리로 발음됩니다.",
    memo: "",
    createdAt: daysAgo(4),
    solved: true,
    reviews: 3,
  },
];

let questions = loadQuestions();
let activeView = "all";
let activeFilter = "all";
let activeSubject = "all";
let sortNewestFirst = true;
let reviewMode = false;
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const questionList = $("#question-list");
const questionDialog = $("#question-dialog");
const questionForm = $("#question-form");

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function loadQuestions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return initialQuestions;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : initialQuestions;
  } catch (error) {
    console.error("오답 기록을 불러오지 못했습니다.", error);
    return initialQuestions;
  }
}

function saveQuestions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
  } catch (error) {
    console.error("오답 기록을 저장하지 못했습니다.", error);
    showToast("저장에 실패했어요. 브라우저 저장 공간을 확인해주세요.");
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function formatDate(isoDate) {
  const date = new Date(isoDate);
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

function getReviewQuestions() {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return questions.filter((item) => !item.solved && (!item.nextReview || new Date(item.nextReview) <= today));
}

function updateStats() {
  const solved = questions.filter((item) => item.solved).length;
  const review = getReviewQuestions().length;
  const total = questions.length;
  $("#stat-total").textContent = total;
  $("#stat-review").textContent = review;
  $("#stat-solved").textContent = solved;
  $("#nav-total").textContent = total;
  $("#filter-all-count").textContent = total;
  $("#filter-wrong-count").textContent = questions.filter((item) => !item.solved).length;
  $("#filter-solved-count").textContent = solved;
  const percent = total ? Math.round((solved / total) * 100) : 0;
  $("#progress-fill").style.width = `${percent}%`;
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-message").textContent = total
    ? `전체 ${total}문제 중 ${solved}문제를 정복했어요. 오늘도 조금씩 나아가요!`
    : "오답을 기록하고 나만의 학습 리듬을 만들어보세요.";
}

function updateSubjects() {
  const subjects = [...new Set(questions.map((item) => item.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
  const colors = ["", "coral", "blue", "yellow", "green"];
  $("#subject-nav").innerHTML = subjects.map((subject, index) => {
    const count = questions.filter((item) => item.subject === subject).length;
    return `<button class="subject-link ${activeSubject === subject ? "selected" : ""}" data-subject="${escapeHtml(subject)}"><span class="subject-color ${colors[index % colors.length]}"></span><span class="subject-name">${escapeHtml(subject)}</span><span class="subject-number">${count}</span></button>`;
  }).join("");
  const select = $("#subject-filter");
  const current = activeSubject;
  select.innerHTML = `<option value="all">모든 과목</option>${subjects.map((subject) => `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`).join("")}`;
  if ([...select.options].some((option) => option.value === current)) select.value = current;
  else {
    activeSubject = "all";
    select.value = "all";
  }
}

function getVisibleQuestions() {
  const query = $("#search-input").value.trim().toLocaleLowerCase("ko");
  const dueIds = activeView === "review" ? new Set(getReviewQuestions().map((item) => item.id)) : null;
  let visible = questions.filter((item) => {
    if (dueIds && !dueIds.has(item.id)) return false;
    if (activeView === "solved" && !item.solved) return false;
    if (activeFilter === "wrong" && item.solved) return false;
    if (activeFilter === "solved" && !item.solved) return false;
    if (activeSubject !== "all" && item.subject !== activeSubject) return false;
    return !query || [item.subject, item.question, item.answer, item.memo].some((text) => String(text || "").toLocaleLowerCase("ko").includes(query));
  });
  if (activeView === "review" || reviewMode) {
    visible = visible.filter((item) => !item.solved);
    visible.sort((a, b) => new Date(a.nextReview || 0) - new Date(b.nextReview || 0));
  } else {
    visible.sort((a, b) => (new Date(a.createdAt) - new Date(b.createdAt)) * (sortNewestFirst ? -1 : 1));
  }
  return visible;
}

function renderQuestions() {
  const visible = getVisibleQuestions();
  questionList.innerHTML = visible.map((item) => `
    <article class="question-card" data-id="${escapeHtml(item.id)}">
      <div class="card-top">
        <span class="subject-pill">${escapeHtml(item.subject)}</span>
        <span class="status-pill ${item.solved ? "solved" : ""}">${item.solved ? "정복 완료" : "복습 필요"}</span>
        <time class="card-date">${formatDate(item.createdAt)}</time>
      </div>
      <p class="card-question">${escapeHtml(item.question)}</p>
      ${item.memo ? `<div class="card-memo"><b>✳ 기억할 것</b>${escapeHtml(item.memo)}</div>` : ""}
      <div class="answer-content hidden" id="answer-${escapeHtml(item.id)}">${item.answer ? escapeHtml(item.answer) : '<span class="answer-empty">아직 정답과 해설을 기록하지 않았어요.</span>'}</div>
      ${reviewMode ? `<div class="review-actions hidden"><button class="text-action" data-action="review-again">↻ 다시 복습하기</button><button class="text-action mark-solved" data-action="toggle-solved">✓ 정복했어요</button></div>` : ""}
      <div class="card-bottom">
        <button class="answer-toggle" data-action="answer" aria-expanded="false" aria-controls="answer-${escapeHtml(item.id)}"><span>›</span>정답과 해설 보기</button>
        <div class="card-actions">
          <button class="text-action ${item.solved ? "" : "mark-solved"}" data-action="toggle-solved">${item.solved ? "복습 필요로 변경" : "✓ 정복했어요"}</button>
          <button class="text-action" data-action="edit">수정</button>
          <button class="text-action" data-action="delete">삭제</button>
        </div>
      </div>
    </article>`).join("");
  $("#heading-count").textContent = visible.length;
  $("#list-footer").textContent = visible.length ? `${visible.length}개의 오답 기록을 보고 있어요` : "";
  $("#empty-state").classList.toggle("hidden", visible.length > 0);
  questionList.classList.toggle("hidden", visible.length === 0);
  if (!visible.length) {
    const isFiltered = $("#search-input").value || activeSubject !== "all" || activeFilter !== "all" || activeView !== "all";
    $("#empty-title").textContent = isFiltered ? "조건에 맞는 오답이 없어요" : "아직 기록한 오답이 없어요";
    $("#empty-description").innerHTML = isFiltered
      ? "검색어나 필터를 바꿔 다시 찾아보세요."
      : "기억이 생생할 때 오답을 기록해두면<br />다음엔 같은 실수를 반복하지 않을 수 있어요.";
    $("#empty-add").classList.toggle("hidden", Boolean(isFiltered));
  }
  updateStats();
}

function render() {
  updateSubjects();
  renderQuestions();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function setView(view) {
  activeView = view;
  activeFilter = view === "solved" ? "solved" : view === "review" ? "wrong" : "all";
  reviewMode = view === "review";
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  document.querySelectorAll(".filter-tab").forEach((item) => item.classList.toggle("active", item.dataset.filter === activeFilter));
  const titles = {
    all: ["내 오답노트", "틀린 문제를 기록하고, 다시 풀며 내 것으로 만들어봐요.", "나의 오답 기록"],
    review: ["오늘 복습", "오늘 확인할 문제를 다시 풀며 기억을 단단하게 만들어요.", "오늘 복습할 문제"],
    solved: ["정복한 문제", "다시 풀어 맞힌 문제들이에요. 정말 잘하고 있어요!", "정복한 문제"],
  }[view];
  $("#breadcrumb-current").textContent = titles[0];
  $("#page-title").innerHTML = `${titles[0]}<span class="title-spark">✳</span>`;
  $("#page-description").textContent = titles[1];
  $("#list-title").innerHTML = `${titles[2]} <span class="heading-count" id="heading-count">0</span>`;
  $("#list-subtitle").textContent = view === "review" ? "정답을 확인하고, 기억이 날 때까지 천천히 복습해요." : "기록한 문제를 다시 보며 확실하게 내 것으로 만들어요.";
  $("#start-review").innerHTML = view === "review" ? "<span>←</span> 전체 오답 보기" : "<span>↻</span> 복습 시작하기";
  render();
}

function openDialog(question) {
  questionForm.reset();
  $("#question-id").value = question?.id || "";
  $("#dialog-title").textContent = question ? "오답 기록 수정" : "새 오답 기록";
  $("#save-question").textContent = question ? "수정 내용 저장" : "기록 저장하기";
  if (question) {
    $("#question-subject").value = question.subject;
    $("#question-text").value = question.question;
    $("#question-answer").value = question.answer || "";
    $("#question-memo").value = question.memo || "";
  }
  questionDialog.showModal();
  $("#question-subject").focus();
}

function closeDialog() {
  questionDialog.close();
}

$("#today-date").textContent = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date());
$("#add-question").addEventListener("click", () => openDialog());
$("#empty-add").addEventListener("click", () => openDialog());
$("#dialog-close").addEventListener("click", closeDialog);
$("#cancel-dialog").addEventListener("click", closeDialog);
questionDialog.addEventListener("click", (event) => {
  if (event.target === questionDialog) closeDialog();
});

questionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const id = $("#question-id").value;
  const existing = questions.find((item) => item.id === id);
  const question = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    subject: $("#question-subject").value.trim(),
    question: $("#question-text").value.trim(),
    answer: $("#question-answer").value.trim(),
    memo: $("#question-memo").value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    solved: existing?.solved || false,
    reviews: existing?.reviews || 0,
    nextReview: existing?.nextReview || null,
  };
  if (!question.subject || !question.question) return;
  questions = existing ? questions.map((item) => item.id === id ? question : item) : [question, ...questions];
  saveQuestions();
  closeDialog();
  render();
  showToast(existing ? "오답 기록을 수정했어요." : "오답을 기록했어요. 복습할 때 다시 만나요!");
});

questionList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const card = button.closest(".question-card");
  const question = questions.find((item) => item.id === card.dataset.id);
  if (!question) return;
  switch (button.dataset.action) {
    case "answer": {
      const answer = card.querySelector(".answer-content");
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      answer.classList.toggle("hidden", expanded);
      button.innerHTML = `<span>›</span>${expanded ? "정답과 해설 보기" : "정답과 해설 숨기기"}`;
      card.querySelector(".review-actions")?.classList.toggle("hidden", expanded);
      break;
    }
    case "toggle-solved":
      question.solved = !question.solved;
      if (reviewMode && question.solved) question.reviews = (question.reviews || 0) + 1;
      question.nextReview = null;
      saveQuestions();
      render();
      showToast(question.solved ? "정복 완료! 정말 잘했어요." : "복습 필요 목록으로 옮겼어요.");
      break;
    case "review-again": {
      question.reviews = (question.reviews || 0) + 1;
      const delayDays = [1, 3, 7, 14][Math.min(question.reviews - 1, 3)];
      const nextReview = new Date();
      nextReview.setDate(nextReview.getDate() + delayDays);
      question.nextReview = nextReview.toISOString();
      saveQuestions();
      render();
      showToast(`${delayDays}일 뒤에 다시 복습하도록 기록했어요.`);
      break;
    }
    case "edit":
      openDialog(question);
      break;
    case "delete":
      if (window.confirm("이 오답 기록을 삭제할까요? 삭제한 기록은 복구할 수 없어요.")) {
        questions = questions.filter((item) => item.id !== question.id);
        saveQuestions();
        render();
        showToast("오답 기록을 삭제했어요.");
      }
      break;
  }
});

document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
document.querySelectorAll(".filter-tab").forEach((button) => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  activeView = "all";
  reviewMode = false;
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
  document.querySelectorAll(".nav-item").forEach((nav) => nav.classList.toggle("active", nav.dataset.view === "all"));
  $("#breadcrumb-current").textContent = "내 오답노트";
  $("#page-title").innerHTML = '내 오답노트<span class="title-spark">✳</span>';
  $("#page-description").textContent = "틀린 문제를 기록하고, 다시 풀며 내 것으로 만들어봐요.";
  $("#list-title").innerHTML = `${activeFilter === "solved" ? "정복한 문제" : activeFilter === "wrong" ? "복습이 필요한 문제" : "나의 오답 기록"} <span class="heading-count" id="heading-count">0</span>`;
  render();
}));

$("#subject-filter").addEventListener("change", (event) => {
  activeSubject = event.target.value;
  render();
});

$("#subject-nav").addEventListener("click", (event) => {
  const button = event.target.closest("[data-subject]");
  if (!button) return;
  activeSubject = activeSubject === button.dataset.subject ? "all" : button.dataset.subject;
  $("#subject-filter").value = activeSubject;
  render();
});

$("#search-input").addEventListener("input", renderQuestions);
$("#sort-button").addEventListener("click", () => {
  sortNewestFirst = !sortNewestFirst;
  renderQuestions();
  showToast(sortNewestFirst ? "최신순으로 정렬했어요." : "오래된 순으로 정렬했어요.");
});
$("#start-review").addEventListener("click", () => {
  setView(activeView === "review" ? "all" : "review");
  if (!getVisibleQuestions().length) showToast("복습할 오답이 없어요. 새로운 문제를 기록해보세요!");
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    $("#search-input").focus();
  }
  if (event.key === "Escape" && questionDialog.open) closeDialog();
});

render();
