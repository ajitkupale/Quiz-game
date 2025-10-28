// script.js - API-driven interactive quiz

const startBtn = document.getElementById('startBtn');
const amountEl = document.getElementById('amount');
const difficultyEl = document.getElementById('difficulty');
const timePerQEl = document.getElementById('timePerQ');

const quizWrap = document.getElementById('quizWrap');
const quizEl = document.getElementById('quiz');
const questionEl = document.getElementById('question');
const optionsEl = document.getElementById('options');
const qIndexEl = document.getElementById('qIndex');
const timerEl = document.getElementById('timeLeft');
const progressBar = document.getElementById('progressBar');
const nextBtn = document.getElementById('nextBtn');

const resultWrap = document.getElementById('resultWrap');
const resultTitle = document.getElementById('resultTitle');
const resultText = document.getElementById('resultText');
const retryBtn = document.getElementById('retryBtn');

let questions = [];         // loaded from API
let current = 0;
let score = 0;
let timer = null;
let timeLeft = 0;
let answered = false;

// Utility: decode HTML entities from API (questions come with &quot; etc)
function decodeHtmlEntities(str) {
  const txt = document.createElement('textarea');
  txt.innerHTML = str;
  return txt.value;
}

// Shuffle array in-place (Fisher-Yates)
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Build API URL
function buildApiUrl(amount, difficulty) {
  const base = 'https://opentdb.com/api.php';
  const params = new URLSearchParams({ amount, type: 'multiple' });
  if (difficulty) params.append('difficulty', difficulty);
  return `${base}?${params.toString()}`;
}

// Start quiz: fetch questions then show first
async function startQuiz() {
  const amount = amountEl.value;
  const difficulty = difficultyEl.value;
  const timePerQ = parseInt(timePerQEl.value, 10) || 15;

  // UI setup
  startBtn.disabled = true;
  startBtn.textContent = 'Loading...';
  resultWrap.classList.add('hidden');
  quizWrap.classList.remove('hidden');
  quizEl.classList.remove('hidden');

  try {
    const url = buildApiUrl(amount, difficulty);
    const res = await fetch(url);
    const data = await res.json();
    if (data.response_code !== 0) {
      throw new Error('Could not load enough questions from API.');
    }

    // Map API results to our internal format
    questions = data.results.map(item => {
      const correct = decodeHtmlEntities(item.correct_answer);
      const incorrect = item.incorrect_answers.map(a => decodeHtmlEntities(a));
      const all = shuffle([correct, ...incorrect]);
      return {
        question: decodeHtmlEntities(item.question),
        options: all,
        correctAnswer: correct
      };
    });

    current = 0;
    score = 0;
    loadQuestion(timePerQ);
    startBtn.textContent = 'Start Quiz';
    startBtn.disabled = false;

  } catch (err) {
    startBtn.disabled = false;
    startBtn.textContent = 'Start Quiz';
    quizWrap.classList.add('hidden');
    alert('Error loading questions: ' + err.message + '\nTry different number/difficulty or check your Internet connection.');
  }
}

// Load a single question and start timer
function loadQuestion(timePerQ) {
  if (!questions[current]) return finishQuiz();

  const q = questions[current];
  answered = false;

  // Update header
  qIndexEl.textContent = `Question ${current + 1} / ${questions.length}`;
  questionEl.innerText = q.question;

  // Build options
  optionsEl.innerHTML = '';
  q.options.forEach((opt, idx) => {
    const li = document.createElement('li');
    li.className = 'option';
    li.dataset.option = opt;

    li.innerHTML = `
      <div class="letter">${String.fromCharCode(65 + idx)}</div>
      <div class="text">${opt}</div>
    `;
    li.addEventListener('click', () => selectOption(li, q.correctAnswer));
    optionsEl.appendChild(li);
  });

  // progress
  const percent = Math.round((current / questions.length) * 100);
  progressBar.style.width = percent + '%';
  nextBtn.disabled = true;

  // timer
  clearInterval(timer);
  timeLeft = timePerQ;
  timerEl.textContent = timeLeft;
  timer = setInterval(() => {
    timeLeft--;
    timerEl.textContent = timeLeft;
    if (timeLeft <= 0) {
      clearInterval(timer);
      // mark as unanswered and show correct answer
      showCorrectOnTimeout(q.correctAnswer);
    }
  }, 1000);
}

// Option selected by user
function selectOption(li, correctAnswer) {
  if (answered) return;
  answered = true;
  clearInterval(timer);

  const chosen = li.dataset.option;
  // disable all options
  document.querySelectorAll('.option').forEach(o => o.classList.add('disabled'));

  if (chosen === correctAnswer) {
    li.classList.add('correct');
    score++;
  } else {
    li.classList.add('wrong');
    // highlight the correct one
    const all = Array.from(document.querySelectorAll('.option'));
    const found = all.find(x => x.dataset.option === correctAnswer);
    if (found) found.classList.add('correct');
  }

  nextBtn.disabled = false;
}

// show correct if time runs out
function showCorrectOnTimeout(correctAnswer) {
  if (answered) return;
  answered = true;
  document.querySelectorAll('.option').forEach(o => {
    o.classList.add('disabled');
    if (o.dataset.option === correctAnswer) o.classList.add('correct');
  });
  nextBtn.disabled = false;
}

// Next question
function nextQuestion() {
  if (!answered) {
    // if user hasn't answered, treat as skip/timeout — still allow move
    clearInterval(timer);
    showCorrectOnTimeout(questions[current].correctAnswer);
    return;
  }
  current++;
  if (current >= questions.length) finishQuiz();
  else {
    const timePerQ = parseInt(timePerQEl.value, 10) || 15;
    loadQuestion(timePerQ);
  }
}

// Finish and show result
function finishQuiz() {
  clearInterval(timer);
  quizWrap.classList.add('hidden');
  resultWrap.classList.remove('hidden');

  resultTitle.textContent = `You scored ${score} / ${questions.length}`;
  const percent = Math.round((score / questions.length) * 100);

  let msg = `You answered ${score} out of ${questions.length} correctly. (${percent}%)`;
  if (percent === 100) msg += ' — Excellent work!';
  else if (percent >= 75) msg += ' — Great job!';
  else if (percent >= 50) msg += ' — Keep practicing!';
  else msg += ' — Study more and try again.';

  resultText.textContent = msg;

  // Reset progress bar
  progressBar.style.width = '100%';
}

// Retry
function retry() {
  resultWrap.classList.add('hidden');
  quizWrap.classList.add('hidden');
  startQuiz();
}

// Attach controls
startBtn.addEventListener('click', startQuiz);
nextBtn.addEventListener('click', nextQuestion);
retryBtn.addEventListener('click', retry);

// Small improvement: allow Enter to start if focused
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !quizWrap.classList.contains('hidden')) {
    // if in quiz, treat Enter as Next when enabled
    if (!nextBtn.disabled) nextBtn.click();
  }
});
