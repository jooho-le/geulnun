"use strict";

const menus = [
  { name: "핵심 찾기", help: "글 전체를 설명하는 중심 내용을 골라 보세요." },
  { name: "요약하기", help: "중요한 의미를 남기고 자기 말로 줄여 보세요." },
  { name: "근거 찾기", help: "판단을 뒷받침하는 원문 문장을 찾아 보세요." },
  { name: "실전 독해", help: "지문 한 편으로 핵심, 근거, 조건을 확인해 보세요." },
];

const passages = [
  {
    title: "도서관의 조용한 한 시간", tag: "일상", level: "기초", minutes: 3,
    preview: "키보드 소리와 조용한 독서 사이에서 도서관은 어떤 규칙을 만들었을까요?",
    paragraphs: [
      "도서관에서는 시험 기간에만 한 시간 동안 키보드 소리가 나지 않는 자리를 운영한다.",
      "이용자는 그 시간에도 다른 구역에서 노트북을 쓸 수 있다.",
      "도서관은 글을 읽거나 손으로 메모하는 이용자와 노트북을 쓰는 이용자가 모두 편하게 머물도록 자리를 나눴다.",
    ],
    key: "도서관은 서로 다른 방식으로 공부하는 이용자를 위해 자리를 나눴다.",
    detail: "조용한 시간에도 다른 구역에서는 노트북을 쓸 수 있다.",
    condition: "시험 기간에만 한 시간 동안 조용한 자리를 운영한다.",
    checks: ["공부 방식이 다른 이용자를 위해 자리를 나눴다는 목적", "시험 기간에만 한 시간 동안 적용한다는 조건"],
  },
  {
    title: "공연 티켓의 빈자리", tag: "문화", level: "보통", minutes: 4,
    preview: "예약을 지키면서 취소 표로 빈자리를 줄이는 현장 판매 규칙을 읽어 보세요.",
    paragraphs: [
      "소극장은 공연 시작 전에 취소된 표만 현장에 다시 내놓는다.",
      "현장 표는 공연 시작 30분 전부터 살 수 있다.",
      "극장은 미리 예약한 사람의 자리를 지키면서 취소로 생긴 빈자리만 줄이려 한다.",
    ],
    key: "극장은 기존 예약을 지키면서 취소로 생긴 빈자리를 줄인다.",
    detail: "현장 표는 공연 시작 30분 전부터 살 수 있다.",
    condition: "취소된 표만 현장에서 다시 판매한다.",
    checks: ["기존 예약을 지키면서 빈자리를 줄인다는 목적", "취소된 표에만 적용된다는 조건"],
  },
];

const app = document.querySelector("main");
const home = app.innerHTML;
const attempts = new Map();
const routes = new Map();
let routeId = 0;
let attemptId = 0;
let route = { screen: "home", menu: 0, passage: 0, tag: "", level: "", attempt: 0, diagnostic: false };
routes.set(routeId, route);
history.replaceState({ previewRoute: routeId }, "");

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

const button = (label, action, variant = "") =>
  `<button type="button" class="button ${variant}" data-action="${action}">${label}</button>`;

const actions = (...controls) => `<div class="actions">${controls.join("")}</div>`;

function getAttempt() {
  return attempts.get(route.attempt);
}

function startAttempt(passage, diagnostic = false) {
  attemptId += 1;
  attempts.set(attemptId, { answers: {}, writingMode: "summary", checks: [], submission: null });
  navigate(diagnostic ? "exercise" : "read", { passage, diagnostic, attempt: attemptId });
}

function saveAnswer() {
  const form = app.querySelector("form");
  const attempt = getAttempt();
  if (form && attempt) attempt.answers = { ...attempt.answers, ...Object.fromEntries(new FormData(form)) };
}

function navigate(screen, patch = {}) {
  saveAnswer();
  route = { ...route, ...patch, screen };
  routeId += 1;
  routes.set(routeId, route);
  history.pushState({ previewRoute: routeId }, "");
  render();
}

function updateList(patch, action) {
  route = { ...route, ...patch };
  routes.set(history.state.previewRoute, route);
  render(action);
}

const metadata = (passage, practical = false) => `<div class="entry-meta">
  <span>${passage.tag}</span><span>${passage.level}</span><span>${passage.minutes + (practical ? 2 : 0)}분</span><span>무료</span>
</div>`;

function article(passage) {
  return `<article class="reading">${passage.paragraphs.map(text => `<p>${text}</p>`).join("")}
    <small>출처 · 글눈 미리보기용 자체 작성</small></article>`;
}

const source = passage => `<details class="original"><summary>원문 다시 보기</summary>${article(passage)}</details>`;

const progress = count => `<nav class="progress" aria-label="훈련 진행">${["읽기", "풀이", "피드백"].map((label, index) =>
  `<span ${index === count ? 'aria-current="step"' : ""}>${index + 1}. ${label}</span>`).join("")}</nav>`;

function choices(name, prompt, options, answers) {
  return `<fieldset data-question="${name}"><legend>${prompt}</legend>${options.map((text, index) =>
    `<label class="option"><input type="radio" name="${name}" value="${index}" ${answers[name] === String(index) ? "checked" : ""}> <span>${text}</span></label>`
  ).join("")}<p id="${name}-error" class="error" role="alert"></p></fieldset>`;
}

function writing(name, label, answers) {
  const answer = answers[name] ?? "";
  return `<div data-question="${name}"><label class="writing-label" for="${name}">${label}</label>
    <textarea id="${name}" name="${name}" aria-describedby="${name}-count">${escapeHtml(answer)}</textarea>
    <small class="answer-count" id="${name}-count">${answer.length}자</small>
    <p class="error" id="${name}-error" role="alert"></p></div>`;
}

function filters(label, key, values) {
  return `<div class="filter-row" role="group" aria-label="${label}">${values.map(value =>
    `<button class="button" type="button" data-action="${key}:${value}" aria-pressed="${route[key] === value}">${value || "전체 " + label}</button>`
  ).join("")}</div>`;
}

function listView(menu) {
  const visible = passages.map((passage, index) => ({ passage, index }))
    .filter(({ passage }) => (!route.tag || passage.tag === route.tag) && (!route.level || passage.level === route.level));
  return `<section class="workspace">
    <div class="page-top">${button("훈련 메뉴", "home", "quiet")}<h1 tabindex="-1">${menu.name}</h1><p>${menu.help}</p></div>
    ${filters("소재", "tag", ["", "일상", "문화"])}
    ${filters("난이도", "level", ["", "기초", "보통"])}
    <p class="meta" role="status">지문 ${visible.length}편</p>
    <div class="list">${visible.length ? visible.map(({ passage, index }) =>
      `<button class="entry" type="button" data-action="item:${index}">
        <strong class="entry-title">${passage.title}</strong><span class="entry-copy">${passage.preview}</span>
        ${metadata(passage, route.menu === 3)}<span class="entry-arrow" aria-hidden="true">›</span>
      </button>`).join("") : `<div class="note"><h2>조건에 맞는 지문이 없어요</h2><p>소재나 난이도 필터를 바꾸면 다른 글을 볼 수 있어요.</p>${actions(button("필터 초기화", "reset"))}</div>`}
    </div></section>`;
}

function exerciseFields(passage, attempt) {
  const { answers, writingMode } = attempt;
  const practical = route.menu === 3 && !route.diagnostic;
  const key = choices("key", practical ? "1. 중심 내용은 무엇인가요?" : "중심 내용은 무엇인가요?", [passage.detail, passage.key, "이용 규칙은 모든 상황에서 똑같다."], answers);
  const evidence = choices("evidence", practical ? "2. 중심 내용을 뒷받침하는 문장은 무엇인가요?" : "중심 내용을 뒷받침하는 문장은 무엇인가요?", passage.paragraphs, answers);
  const inference = choices("inference", practical ? "3. 본문의 조건과 같은 설명은 무엇인가요?" : "본문의 조건과 같은 설명은 무엇인가요?", ["언제나 같은 규칙이 적용된다.", passage.condition], answers);
  const summary = writing("summary", "핵심과 조건을 담아 두 문장 이내로 요약해 보세요.", answers);
  if (route.diagnostic) return key + summary + evidence + inference;
  if (route.menu === 1) {
    const modes = `<div class="filter-row" role="group" aria-label="요약 유형">
      <button type="button" class="button" data-action="writing:summary" aria-pressed="${writingMode === "summary"}">요약</button>
      <button type="button" class="button" data-action="writing:shorten" aria-pressed="${writingMode === "shorten"}">문장 줄이기</button>
    </div>`;
    return modes + (writingMode === "summary" ? summary : `<blockquote class="note">${passage.paragraphs[2]}</blockquote>${writing("shorten", "위 문장의 의미를 살려 짧게 써 보세요.", answers)}`);
  }
  return [key, summary, evidence + writing("reason", "이 문장을 선택한 이유를 써 보세요.", answers), key + evidence + inference][route.menu];
}

function feedback(passage, attempt) {
  const { answers, writingMode } = attempt.submission;
  const verdict = (name, expected) => answers[name] === expected ? "정답" : "다시 살펴보기";
  if (route.diagnostic) return `<ul class="result-list">
    <li><strong>핵심</strong> · ${verdict("key", "1")} / 1문항</li><li><strong>요약</strong> · 자기 비교 / 1문항</li>
    <li><strong>근거</strong> · ${verdict("evidence", "2")} / 1문항</li><li><strong>추론</strong> · ${verdict("inference", "1")} / 1문항</li>
  </ul><p class="meta">영역별 한 문항을 풀어본 결과예요.</p>`;
  if (route.menu === 1) {
    const shortened = writingMode === "shorten";
    return `<div class="feedback-pair">
      <section><h2>내 답안</h2><p class="answer">${escapeHtml(answers[writingMode])}</p></section>
      <section><h2>예시 답안</h2><p>${passage.key} ${shortened ? "" : passage.condition}</p></section>
      </div><h2>내 답안에 남긴 의미</h2>
      <ul class="checklist">${passage.checks.slice(0, shortened ? 1 : 2).map((text, index) =>
        `<li><label><input type="checkbox" data-check="${index}" ${attempt.checks[index] ? "checked" : ""}> ${text}</label></li>`
      ).join("")}</ul>`;
  }
  const key = `<h2>핵심 찾기 · ${verdict("key", "1")}</h2><p>${passage.key} 개별 이용 조건은 중심 내용을 설명하는 세부 정보예요.</p>`;
  const evidence = `<h2>근거 찾기 · ${verdict("evidence", "2")}</h2><blockquote class="note"><mark>${passage.paragraphs[2]}</mark></blockquote><p>이 문장이 조치의 목적을 직접 설명해요.</p>`;
  const inference = `<h2>조건 판단 · ${verdict("inference", "1")}</h2><p>${passage.condition}</p>`;
  if (route.menu === 2) return evidence + `<p class="answer">내가 선택한 이유 · ${escapeHtml(answers.reason)}</p>`;
  return route.menu === 3 ? key + evidence + inference : key;
}

function screenContent() {
  const passage = passages[route.passage];
  const menu = menus[route.menu];
  const attempt = getAttempt();
  switch (route.screen) {
    case "list":
      return listView(menu);
    case "read":
      return `<section class="workspace">${progress(0)}<div class="page-top">
        <h1 tabindex="-1">${passage.title}</h1>${metadata(passage, route.menu === 3)}</div>
        ${article(passage)}${actions(button("풀이 시작", "exercise", "primary"), button("목록으로", "list", "quiet"))}</section>`;
    case "exercise":
      return `<section class="workspace">${route.diagnostic ? "" : progress(1)}
        <div class="page-top"><h1 tabindex="-1">${route.diagnostic ? "간이 진단" : menu.name}</h1>
        <p class="meta">${route.diagnostic ? "핵심·요약·근거·추론을 한 문항씩 확인해요." : passage.title}</p></div>
        ${source(passage)}<form class="panel" novalidate>${exerciseFields(passage, attempt)}
        <button class="button primary" type="submit">${route.menu === 3 && !route.diagnostic ? "세 문항 제출" : "답안 제출"}</button></form>
        ${actions(button(route.diagnostic ? "훈련 메뉴" : "읽기로", route.diagnostic ? "home" : "read", "quiet"))}</section>`;
    case "feedback":
      return `<section class="workspace">${route.diagnostic ? "" : progress(2)}
        <div class="page-top"><h1 tabindex="-1">${route.diagnostic ? "간이 진단 결과" : "기본 피드백"}</h1><p class="meta">${passage.title}</p></div>
        <div class="panel">${feedback(passage, attempt)}</div>${source(passage)}
        ${route.diagnostic ? actions(button("기본 훈련 고르기", "home", "primary")) : actions(
          button("다음 글", "list", "primary"), button(route.menu === 1 ? "답안 다시 쓰기" : "다시 풀기", "exercise"),
          ...(route.menu === 1 ? [button("AI 첨삭 미리보기", "ai", "quiet")] : []))}</section>`;
    case "ai":
      return `<section class="workspace">${progress(2)}
        <div class="page-top"><h1 tabindex="-1">AI 첨삭 미리보기</h1><p class="meta">고정 예시 · 실제 답안 분석이나 외부 전송은 없습니다.</p></div>
        <div class="panel"><h2>수정 방향 예시</h2><p>운영 목적을 먼저 쓰고 적용 조건을 덧붙여 보세요.</p>
        <blockquote class="note">${passage.paragraphs[0]}</blockquote></div>${source(passage)}
        ${actions(button("답안 다시 쓰기", "exercise", "primary"), button("기본 피드백", "feedback", "quiet"))}</section>`;
    default:
      return home;
  }
}

function render(focusAction) {
  app.innerHTML = screenContent();
  if (focusAction !== undefined) {
    [...app.querySelectorAll("[data-action]")].find(control => control.dataset.action === focusAction)?.focus();
    return;
  }
  app.firstElementChild.classList.add("screen-enter");
  window.scrollTo(0, 0);
  app.querySelector("h1")?.focus({ preventScroll: true });
}

document.addEventListener("click", event => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  event.preventDefault();
  saveAnswer();
  const [action, value] = control.dataset.action.split(":");
  if (action === "menu" || action === "featured") {
    navigate("list", { menu: Number(value ?? 0), tag: "", level: "", diagnostic: false });
  } else if (action === "tag" || action === "level") {
    updateList({ [action]: value }, control.dataset.action);
  } else if (action === "item" || action === "diagnosis") {
    startAttempt(Number(value ?? 0), action === "diagnosis");
  } else if (action === "writing") {
    getAttempt().writingMode = value;
    render(control.dataset.action);
  } else if (action === "reset") {
    updateList({ tag: "", level: "" }, "tag:");
  } else {
    navigate(action);
  }
});

window.addEventListener("popstate", event => {
  saveAnswer();
  route = routes.get(event.state?.previewRoute) ?? routes.get(0);
  render();
});

app.addEventListener("input", event => {
  const field = event.target;
  if (field.matches("textarea")) document.getElementById(field.id + "-count").textContent = field.value.length + "자";
  const group = field.closest("[data-question]");
  if (group) {
    group.querySelector(".error").textContent = "";
    group.querySelectorAll("[aria-invalid]").forEach(input => {
      input.removeAttribute("aria-invalid");
      const descriptions = input.getAttribute("aria-describedby")?.split(" ").filter(id => !id.endsWith("-error")) ?? [];
      if (descriptions.length) input.setAttribute("aria-describedby", descriptions.join(" "));
      else input.removeAttribute("aria-describedby");
    });
  }
  if (field.dataset.check !== undefined) getAttempt().checks[Number(field.dataset.check)] = field.checked;
});

app.addEventListener("submit", event => {
  if (route.screen !== "exercise") return;
  event.preventDefault();
  saveAnswer();
  const attempt = getAttempt();
  const fields = route.diagnostic ? ["key", "summary", "evidence", "inference"] :
    [["key"], [attempt.writingMode], ["evidence", "reason"], ["key", "evidence", "inference"]][route.menu];
  const missing = fields.filter(field => !attempt.answers[field]?.trim());
  if (missing.length) {
    for (const field of missing) {
      const group = app.querySelector(`[data-question="${field}"]`);
      group.querySelector(".error").textContent = group.querySelector("textarea") ? "답안을 입력해 주세요." : "답을 선택해 주세요.";
      group.querySelectorAll("input, textarea").forEach(input => {
        input.setAttribute("aria-invalid", "true");
        const descriptions = new Set((input.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean));
        descriptions.add(field + "-error");
        input.setAttribute("aria-describedby", [...descriptions].join(" "));
      });
    }
    app.querySelector(`[name="${missing[0]}"]`).focus();
    return;
  }
  attempt.submission = { answers: { ...attempt.answers }, writingMode: attempt.writingMode };
  attempt.checks = [];
  navigate("feedback");
});
