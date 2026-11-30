
const API = "https://script.google.com/macros/s/AKfycbyybgAxTC_EVveTCDOxee6RpO-k0LBxTxqDQ1-TtdAuhXnjLkmQ9w3gCQ7kSdnJSvDV/exec";

let words = [];

let selectedWordTags = [];
let selectedQuizTags = [];

// Hämta alla unika taggar
function getTags() {
  return [...new Set(words.map(w => w.tag).filter(Boolean))].sort();
}

// Visa taggval
function renderTagFilters(containerId, selected, update) {
  const container = document.getElementById(containerId);
  container.replaceChildren();

  const tags = getTags();

  function addFilter(label, checked, onChange) {
    const item = document.createElement("label");
    const input = document.createElement("input");

    input.type = "checkbox";
    input.checked = checked;
    input.onchange = onChange;

    item.append(input, document.createTextNode(" " + label));
    container.append(item);
  }

  addFilter("Alla ord", selected.length === 0, () => {
    update([]);
  });

  tags.forEach(tag => {
    addFilter(tag, selected.includes(tag), () => {
      let next = selected.includes(tag)
        ? selected.filter(t => t !== tag)
        : [...selected, tag];

      update(next.length === tags.length ? [] : next);
    });
  });
}

// Uppdatera båda filtren
function renderFilters() {
  renderTagFilters("wordFilters", selectedWordTags, value => {
    selectedWordTags = value;
    renderFilters();
    renderWords();
  });

  renderTagFilters("quizFilters", selectedQuizTags, value => {
    selectedQuizTags = value;
    renderFilters();
  });
}

// Filtrera ord
function getFilteredWords(selected) {
  return selected.length
    ? words.filter(w => selected.includes(w.tag))
    : words;
}

let current = null;
let callbackCount = 0;

// Kontakt med Google Sheets
function api(action, data = {}) {
  return new Promise((resolve, reject) => {
    const callback = "cb" + (++callbackCount);
    const script = document.createElement("script");
    const params = new URLSearchParams({
      action,
      data: JSON.stringify(data),
      callback
    });

    window[callback] = result => {
      delete window[callback];
      script.remove();
      if (result.error) reject(new Error(result.error));
else resolve(result);
    };

    script.onerror = () => {
      delete window[callback];
      script.remove();
      reject(new Error("Kunde inte nå Google Sheets."));
    };

    script.src = API + "?" + params;
    document.body.appendChild(script);
  });
}

// Hämta alla ord
async function loadWords() {
  try {
    const result = await api("list");
    words = result.words || [];
renderFilters();
renderWords();
  } catch (error) {
    document.getElementById("wordList").textContent =
      "Kunde inte ladda orden. Kontrollera API-adressen.";
  }
}

// Visa ordlistan
function renderWords() {
  const list = document.getElementById("wordList");
  list.replaceChildren();

  getFilteredWords(selectedWordTags).forEach(w => {
    const item = document.createElement("div");
    item.className = "word";

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = w.word + " – " + w.meaning;

    const details = document.createElement("small");
    details.textContent =
      [w.example, w.tag].filter(Boolean).join(" · ");

    info.append(title, document.createElement("br"), details);

    const actions = document.createElement("div");
    actions.className = "actions";

    const edit = document.createElement("button");
    edit.textContent = "Redigera";
    edit.onclick = () => editWord(w.id);

    const remove = document.createElement("button");
    remove.textContent = "×";
    remove.onclick = () => deleteWord(w.id);

    actions.append(edit, remove);
    item.append(info, actions);
    list.append(item);
  });
}

// Lägg till eller redigera
document.getElementById("wordForm").onsubmit = async e => {
  e.preventDefault();

  const data = {
    id: document.getElementById("id").value,
    word: document.getElementById("word").value,
    meaning: document.getElementById("meaning").value,
    example: document.getElementById("example").value,
    tag: document.getElementById("tag").value
  };

  await api("save", data);
  resetForm();
  await loadWords();
};

function editWord(id) {
  const w = words.find(x => x.id === id);
  if (!w) return;

  document.getElementById("id").value = w.id;
  document.getElementById("word").value = w.word;
  document.getElementById("meaning").value = w.meaning;
  document.getElementById("example").value = w.example;
  document.getElementById("tag").value = w.tag;

  window.scrollTo(0, 0);
}

function resetForm() {
  document.getElementById("wordForm").reset();
  document.getElementById("id").value = "";
}

async function deleteWord(id) {
  if (!confirm("Ta bort ordet?")) return;

  await api("delete", { id });
  await loadWords();
}

// Byt sida
function showPage(page) {
  document.getElementById("words").hidden = page !== "words";
  document.getElementById("quiz").hidden = page !== "quiz";

  if (page === "words") loadWords();
}

// Förhör
let questions = [];
let questionIndex = 0;
let direction = "fr";
let mode = "choice";


function startQuiz() {
  const quizWords = getFilteredWords(selectedQuizTags);

  if (!quizWords.length) {
    alert("Inga ord i de valda taggarna!");
    return;
  }

  if (document.getElementById("mode").value === "choice"
      && quizWords.length < 4) {
    alert("Du behöver minst fyra ord.");
    return;
  }

  direction = document.getElementById("direction").value;
  mode = document.getElementById("mode").value;

  questions = [...quizWords].sort(() => Math.random() - 0.5);
  questionIndex = 0;

  showQuestion();
}

function showQuestion() {
  if (questionIndex >= questions.length) {
    document.getElementById("quizArea").innerHTML =
      "<div class='question'><h3>Klart!</h3>" +
      "<button onclick='startQuiz()'>Börja om</button></div>";
    return;
  }

  current = questions[questionIndex];

  const prompt = direction === "fr"
    ? current.word
    : current.meaning;

  const answer = direction === "fr"
    ? current.meaning
    : current.word;

  const example = document.getElementById("showExample").checked
    ? current.example
    : "";

  const area = document.getElementById("quizArea");
  area.replaceChildren();

  const card = document.createElement("div");
  card.className = "question";

  const heading = document.createElement("h3");
  heading.textContent = prompt;

  card.append(heading);

  if (example) {
    const p = document.createElement("p");
    p.textContent = example;
    card.append(p);
  }

  area.append(card);

  if (mode === "choice") {
    const options = [answer];

    const others = getFilteredWords(selectedQuizTags)
  .filter(w => w.id !== current.id)
  .sort(() => Math.random() - 0.5);

    others.slice(0, 3).forEach(w => {
      options.push(direction === "fr" ? w.meaning : w.word);
    });

    options.sort(() => Math.random() - 0.5);

    const answers = document.createElement("div");
    answers.className = "answers";

    options.forEach(option => {
      const button = document.createElement("button");
      button.textContent = option;

      button.onclick = () => {
        const result = document.createElement("p");
        result.className = option === answer ? "correct" : "wrong";
        result.textContent = option === answer
          ? "Rätt!"
          : "Fel! Rätt svar: " + answer;

        answers.replaceChildren(result, nextButton());
      };

      answers.append(button);
    });

    card.append(answers);
  }

  if (mode === "flash") {
    const reveal = document.createElement("button");
    reveal.textContent = "Visa svar";

    reveal.onclick = () => {
      const result = document.createElement("h3");
      result.textContent = answer;
      card.append(result, nextButton());
      reveal.remove();
    };

    card.append(reveal);
  }

  if (mode === "write") {
    const input = document.createElement("input");
    input.placeholder = "Skriv ditt svar...";

    const check = document.createElement("button");
    check.textContent = "Kontrollera";

    check.onclick = () => {
      const result = document.createElement("p");
      const correct =
        input.value.trim().toLowerCase() === answer.trim().toLowerCase();

      result.className = correct ? "correct" : "wrong";
      result.textContent = correct
        ? "Rätt!"
        : "Fel! Rätt svar: " + answer;

      input.disabled = true;
      check.disabled = true;
      card.append(result, nextButton());
    };

    input.onkeydown = e => {
      if (e.key === "Enter") check.click();
    };

    card.append(input, check);
  }
}

function nextButton() {
  const button = document.createElement("button");
  button.textContent = "Nästa →";
  button.onclick = () => {
    questionIndex++;
    showQuestion();
  };
  return button;
}

// Starta
loadWords();
