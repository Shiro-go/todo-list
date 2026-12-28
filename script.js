const STORAGE_KEY = 'todo_tasks';
const SORT_KEY = 'todo_sort';

const elements = {
  form: document.getElementById('taskForm'),
  due: document.getElementById('taskDue'),
  search: document.getElementById('taskSearch'),
  status: document.getElementById('storageStatus'),
  title: document.getElementById('taskTitle'),
  description: document.getElementById('taskDescription'),
  state: document.getElementById('taskState'),
  taskList: document.getElementById('taskList'),
  filterNotDone: document.getElementById('filterNotDone'),
  filterInProgress: document.getElementById('filterInProgress'),
  filterFinished: document.getElementById('filterFinished'),
  totalCount: document.getElementById('totalCount'),
  visibleCount: document.getElementById('visibleCount'),
  doneCount: document.getElementById('doneCount'),
  clearFinishedBtn: document.getElementById('clearFinishedBtn'),
  clearAllBtn: document.getElementById('clearAllBtn'),
  sortButtons: Array.from(document.querySelectorAll('[data-sort]')),
};

const stateMeta = {
  not_done: { label: 'Not done', className: 'state-not_done', order: 0 },
  in_progress: { label: 'Currently doing', className: 'state-in_progress', order: 1 },
  finished: { label: 'Finished', className: 'state-finished', order: 2 },
};

let tasks = loadTasks();
let currentSort = 'created';
try { currentSort = localStorage.getItem(SORT_KEY) || 'created'; } catch {}

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(task => task && typeof task.id === 'string' && typeof task.title === 'string' && Object.hasOwn(stateMeta, task.state)).map(task => ({ ...task, description: typeof task.description === 'string' ? task.description : '', due: typeof task.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.due) ? task.due : '' })) : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    elements.status.textContent = '';
  } catch {
    elements.status.textContent = 'Local storage unavailable. Export your tasks to keep a copy.';
  }
}

function saveSort() {
  try { localStorage.setItem(SORT_KEY, currentSort); } catch {}
}

function getFilters() {
  return {
    not_done: elements.filterNotDone.checked,
    in_progress: elements.filterInProgress.checked,
    finished: elements.filterFinished.checked,
  };
}

function sortTasks(taskArray) {
  const copy = [...taskArray];

  if (currentSort === 'title') {
    copy.sort((a, b) => a.title.localeCompare(b.title));
  } else if (currentSort === 'due') {
    copy.sort((a, b) => (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || a.createdAt - b.createdAt);
  } else if (currentSort === 'state') {
    copy.sort((a, b) => {
      const stateDiff = stateMeta[a.state].order - stateMeta[b.state].order;
      if (stateDiff !== 0) return stateDiff;
      return a.createdAt - b.createdAt;
    });
  } else {
    copy.sort((a, b) => a.createdAt - b.createdAt);
  }

  return copy;
}

function getVisibleTasks() {
  const filters = getFilters();
  const query = elements.search.value.trim().toLowerCase();
  return sortTasks(tasks).filter(task => filters[task.state] && `${task.title} ${task.description}`.toLowerCase().includes(query));
}

function updateStats(visibleTasks) {
  elements.totalCount.textContent = String(tasks.length);
  elements.visibleCount.textContent = String(visibleTasks.length);
  elements.doneCount.textContent = String(tasks.filter(task => task.state === 'finished').length);
}

function localDate() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

function createTaskCard(task, visibleIndex) {
  const card = document.createElement('article');
  card.className = 'task-card';

  const meta = stateMeta[task.state];

  card.innerHTML = `
    <div class="task-index">${visibleIndex + 1}</div>

    <div class="task-main">
      <h3 class="task-title">${escapeHtml(task.title)}</h3>
      <p class="task-desc">${task.description ? escapeHtml(task.description) : 'No description.'}</p>
      ${task.due ? `<p class="task-due ${task.state !== 'finished' && task.due < localDate() ? 'overdue' : ''}">Due: ${escapeHtml(task.due)}</p>` : ''}
      <button class="ghost-btn edit-task" type="button">Edit</button>
    </div>

    <div class="task-state-wrap">
      <select class="state-select ${meta.className}" aria-label="Task state">
        <option value="not_done" ${task.state === 'not_done' ? 'selected' : ''}>Not done</option>
        <option value="in_progress" ${task.state === 'in_progress' ? 'selected' : ''}>Currently doing</option>
        <option value="finished" ${task.state === 'finished' ? 'selected' : ''}>Finished</option>
      </select>
    </div>

    <div class="task-delete-wrap">
      <button class="delete-btn" type="button" aria-label="Delete task">✕</button>
    </div>
  `;

  card.querySelector('.edit-task').addEventListener('click', () => {
    const title = window.prompt('Task title', task.title);
    if (title === null || !title.trim() || title.trim().length > 80) return;
    const description = window.prompt('Description', task.description);
    if (description === null || description.length > 180) return;
    const due = window.prompt('Due date (YYYY-MM-DD, or empty)', task.due || '');
    if (due === null) return;
    if (due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(Date.parse(due)) || new Date(due).toISOString().slice(0, 10) !== due)) {
      window.alert('Please enter a valid date.');
      return;
    }
    Object.assign(task, { title: title.trim(), description, due });
    saveTasks();
    render();
  });
  const select = card.querySelector('select');
  const deleteBtn = card.querySelector('.delete-btn');

  select.addEventListener('change', (event) => {
    task.state = event.target.value;
    saveTasks();
    render();
  });

  deleteBtn.addEventListener('click', () => {
    tasks = tasks.filter(item => item.id !== task.id);
    saveTasks();
    render();
  });

  return card;
}

function render() {
  const visibleTasks = getVisibleTasks();
  elements.taskList.innerHTML = '';

  updateStats(visibleTasks);
  updateSortButtons();

  if (visibleTasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = tasks.length === 0
      ? '<strong>No tasks yet.</strong><br />Add your first one above.'
      : '<strong>No visible tasks.</strong><br />Your current filters hide everything.';
    elements.taskList.appendChild(empty);
    return;
  }

  visibleTasks.forEach((task, index) => {
    elements.taskList.appendChild(createTaskCard(task, index));
  });
}

function updateSortButtons() {
  elements.sortButtons.forEach(button => {
    button.classList.toggle('active', button.dataset.sort === currentSort);
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

elements.form.addEventListener('submit', (event) => {
  event.preventDefault();

  const title = elements.title.value.trim();
  const description = elements.description.value.trim();
  const taskState = elements.state.value;

  if (!title) return;

  tasks.push({
    id: crypto.randomUUID(),
    title,
    description,
    state: taskState,
    due: elements.due.value,
    createdAt: Date.now(),
  });

  saveTasks();
  elements.form.reset();
  elements.state.value = 'not_done';
  elements.title.focus();
  render();
});

[elements.filterNotDone, elements.filterInProgress, elements.filterFinished].forEach(checkbox => {
  checkbox.addEventListener('change', render);
});

elements.sortButtons.forEach(button => {
  button.addEventListener('click', () => {
    currentSort = button.dataset.sort;
    saveSort();
    render();
  });
});

elements.clearFinishedBtn.addEventListener('click', () => {
  if (!tasks.some(task => task.state === 'finished') || !window.confirm('Delete all finished tasks?')) return;
  tasks = tasks.filter(task => task.state !== 'finished');
  saveTasks();
  render();
});

elements.clearAllBtn.addEventListener('click', () => {
  if (tasks.length === 0) return;
  const confirmed = window.confirm('Delete every task?');
  if (!confirmed) return;
  tasks = [];
  saveTasks();
  render();
});

elements.search.addEventListener('input', render);
document.getElementById('exportTasks').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tasks.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

render();