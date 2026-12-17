'use strict';

const key = 'engine-dashboard-v1';
const statuses = [['queued', 'В очереди'], ['active', 'В работе'], ['done', 'Готово']];
const $ = id => document.getElementById(id);
const fresh = () => ({ projects: [], active: '', agents: [], tasks: [] });
let state;

try {
  state = JSON.parse(localStorage.getItem(key)) ?? fresh();
  if (![state.projects, state.agents, state.tasks].every(Array.isArray)) throw new Error();
} catch {
  state = fresh();
  $('feedback').textContent = 'Не удалось прочитать ранее сохранённые данные.';
}

function update(mutator, message) {
  const next = structuredClone(state);
  mutator(next);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    render();
    $('feedback').textContent = 'Не удалось сохранить изменение. Попробуй ещё раз.';
    return false;
  }
  state = next;
  render();
  $('feedback').textContent = message;
  return true;
}

function options(select, rows, empty) {
  select.replaceChildren(...(rows.length ? rows : [['', empty]])
    .map(([id, text]) => new Option(text, id)));
}

function filename(path) {
  return path.split(/[\\/]/).filter(Boolean).at(-1) || path;
}

function render() {
  const active = state.projects.find(project => project.id === state.active);
  options($('project'), state.projects.map(project => [project.id, filename(project.path)]), 'Папка не выбрана');
  $('project').value = active?.id ?? '';
  $('project').disabled = !active;
  $('path').textContent = active?.path ?? 'Добавь папку для первой задачи.';
  const agentOptions = state.agents.map(agent => [agent.id, agent.name]);
  options($('assignee'), agentOptions, 'Добавь агента');
  $('task-fields').disabled = !active || !state.agents.length;
  $('agents').replaceChildren(...state.agents.map(agent => {
    const li = document.createElement('li');
    li.textContent = agent.name;
    return li;
  }));
  const tasks = state.tasks.filter(task => task.project === active?.id);
  $('tasks').replaceChildren(...tasks.map(task => {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = task.title;
    const controls = document.createElement('div');
    controls.className = 'task-controls';
    const assignee = document.createElement('select');
    assignee.setAttribute('aria-label', 'Агент: ' + task.title);
    options(assignee, agentOptions, 'Нет агентов');
    assignee.value = task.agent;
    const status = document.createElement('select');
    status.setAttribute('aria-label', 'Статус: ' + task.title);
    options(status, statuses, '');
    status.value = task.status;
    assignee.addEventListener('change', () => update(next => {
      next.tasks.find(item => item.id === task.id).agent = assignee.value;
    }, 'Агент изменён.'));
    status.addEventListener('change', () => update(next => {
      next.tasks.find(item => item.id === task.id).status = status.value;
    }, 'Статус изменён вручную.'));
    controls.append(assignee, status);
    li.append(title, controls);
    return li;
  }));
  $('empty').textContent = tasks.length ? '' : 'Пока нет задач для этого проекта.';
}

$('pick').addEventListener('click', async () => {
  $('pick').disabled = true;
  try {
    const path = await window.engine.selectProject();
    if (!path) return;
    update(next => {
      let project = next.projects.find(item => item.path === path);
      if (!project) {
        project = { id: crypto.randomUUID(), path };
        next.projects.push(project);
      }
      next.active = project.id;
    }, 'Папка проекта выбрана.');
  } catch {
    $('feedback').textContent = 'Не удалось открыть диалог выбора папки.';
  } finally {
    $('pick').disabled = false;
  }
});
$('project').addEventListener('change', event => {
  update(next => { next.active = event.target.value; }, 'Проект переключён.');
});
$('add-agent').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('agent-name').value.trim();
  if (!name) return;
  if (state.agents.some(agent => agent.name.toLowerCase() === name.toLowerCase())) {
    $('feedback').textContent = 'Профиль с этим именем уже есть.';
    return;
  }
  if (update(next => { next.agents.push({ id: crypto.randomUUID(), name }); }, 'Профиль добавлен.')) {
    $('agent-name').value = '';
  }
});
$('add-task').addEventListener('submit', event => {
  event.preventDefault();
  const title = $('task-title').value.trim();
  const agent = $('assignee').value;
  if (!title || !state.projects.some(project => project.id === state.active)
    || !state.agents.some(item => item.id === agent)) return;
  if (update(next => {
    next.tasks.unshift({ id: crypto.randomUUID(), project: next.active, title, agent, status: 'queued' });
  }, 'Задача добавлена.')) $('task-title').value = '';
});

render();
