class TaskManager {
  constructor() {
    this.users = [];
    this.tasks = [];
    this.userIdCounter = 1;
    this.taskIdCounter = 1;
    this.loadData();
  }

  loadData() {
    this.users = JSON.parse(localStorage.getItem('users')) || [];
    this.tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    this.userIdCounter = Number(localStorage.getItem('userIdCounter')) || (this.users.length > 0 ? Math.max(...this.users.map(u => u.id)) + 1 : 1);
    this.taskIdCounter = Number(localStorage.getItem('taskIdCounter')) || (this.tasks.length > 0 ? Math.max(...this.tasks.map(t => t.id)) + 1 : 1);
  }

  saveData() {
    localStorage.setItem('users', JSON.stringify(this.users));
    localStorage.setItem('tasks', JSON.stringify(this.tasks));
    localStorage.setItem('userIdCounter', this.userIdCounter);
    localStorage.setItem('taskIdCounter', this.taskIdCounter);
  }

  addUser(name) {
    const newUser = { id: this.userIdCounter++, name };
    this.users.push(newUser);
    this.saveData();
    return newUser;
  }

  deleteUser(id) {
    this.users = this.users.filter(u => u.id !== id);
    this.tasks.forEach(task => {
      if (task.userId === id) {
        task.userId = null;
      }
    });
    this.saveData();
  }

  addTask(title, description, userId) {
    const newTask = {
      id: this.taskIdCounter++,
      title,
      description,
      userId: userId ? Number(userId) : null,
      completed: false
    };
    this.tasks.push(newTask);
    this.saveData();
    return newTask;
  }

  updateTask(id, updates) {
    const task = this.tasks.find(t => t.id === id);
    if (task) {
      Object.assign(task, updates);
      this.saveData();
    }
  }

  deleteTask(id) {
    this.tasks = this.tasks.filter(t => t.id !== id);
    this.saveData();
  }

  toggleTaskCompletion(id) {
    const task = this.tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      this.saveData();
    }
  }

  getStats() {
    const totalTasks = this.tasks.length;
    const completedTasks = this.tasks.filter(t => t.completed).length;
    const pendingTasks = totalTasks - completedTasks;
    const perUser = this.users.reduce((acc, user) => {
      const userTasks = this.tasks.filter(t => t.userId === user.id);
      acc[user.id] = { total: userTasks.length, completed: userTasks.filter(t => t.completed).length };
      return acc;
    }, {});
    return { totalTasks, completedTasks, pendingTasks, perUser };
  }

  getUserName(id) {
    const user = this.users.find(u => u.id === id);
    return user ? user.name : '';
  }

  async loadInitialTasks() {
    if (this.tasks.length === 0) {
      try {
        const response = await fetch('tasks.json');
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        data.forEach(item => {
          this.addTask(item.title, item.description, item.userId);
        });
      } catch (err) {
        console.error('Error al cargar tareas iniciales:', err);
      }
    }
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const manager = new TaskManager();
  await manager.loadInitialTasks();

  const userForm = document.getElementById('user-form');
  const userNameInput = document.getElementById('user-name');
  const userList = document.getElementById('user-list');
  const userSelect = document.getElementById('task-user');

  const taskForm = document.getElementById('task-form');
  const taskTitleInput = document.getElementById('task-title');
  const taskDescInput = document.getElementById('task-desc');
  const taskSubmitBtn = document.getElementById('task-submit-btn');
  const taskCancelBtn = document.getElementById('task-cancel-btn');
  const taskTableBody = document.querySelector('#task-table tbody');

  const statsContainer = document.getElementById('stats-container');

  let editingTaskId = null;

  function renderUsers() {
    const userListFragment = document.createDocumentFragment();
    const userSelectFragment = document.createDocumentFragment();
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '-- Asignar a usuario --';
    userSelectFragment.appendChild(defaultOption);

    manager.users.forEach(user => {
      const li = document.createElement('li');
      li.textContent = user.name;
      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = 'Eliminar';
      deleteBtn.addEventListener('click', () => {
        if (confirm(`¿Eliminar usuario ${user.name}?`)) {
          manager.deleteUser(user.id);
          render();
        }
      });
      li.appendChild(deleteBtn);
      userListFragment.appendChild(li);

      const option = document.createElement('option');
      option.value = user.id;
      option.textContent = user.name;
      userSelectFragment.appendChild(option);
    });

    userList.innerHTML = '';
    userList.appendChild(userListFragment);
    userSelect.innerHTML = '';
    userSelect.appendChild(userSelectFragment);
  }

  function renderTasks() {
    const fragment = document.createDocumentFragment();
    manager.tasks.forEach(task => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${task.id}</td>
        <td>${task.title}</td>
        <td>${task.description}</td>
        <td>${manager.getUserName(task.userId) || '-'}</td>
        <td><input type="checkbox" ${task.completed ? 'checked' : ''}></td>
        <td>
          <button class="edit-btn">Editar</button>
          <button class="delete-btn">Eliminar</button>
        </td>
      `;

      const checkbox = tr.querySelector('input[type="checkbox"]');
      checkbox.addEventListener('change', () => {
        manager.toggleTaskCompletion(task.id);
        render();
      });

      const editBtn = tr.querySelector('.edit-btn');
      editBtn.addEventListener('click', () => {
        editingTaskId = task.id;
        taskTitleInput.value = task.title;
        taskDescInput.value = task.description;
        userSelect.value = task.userId !== null ? task.userId : '';
        taskSubmitBtn.textContent = 'Actualizar tarea';
        taskCancelBtn.classList.remove('hidden');
      });

      const deleteBtn = tr.querySelector('.delete-btn');
      deleteBtn.addEventListener('click', () => {
        if (confirm(`¿Eliminar la tarea "${task.title}"?`)) {
          manager.deleteTask(task.id);
          render();
        }
      });

      fragment.appendChild(tr);
    });
    taskTableBody.innerHTML = '';
    taskTableBody.appendChild(fragment);
  }

  function renderStats() {
    const stats = manager.getStats();
    statsContainer.innerHTML = `
      <div>
        <strong>Totales generales:</strong><br>
        Tareas totales: ${stats.totalTasks}<br>
        Tareas completadas: ${stats.completedTasks}<br>
        Tareas pendientes: ${stats.pendingTasks}
      </div>
      ${manager.users.map(user => {
        const userStats = stats.perUser[user.id] || { total: 0, completed: 0 };
        return `
          <div>
            <strong>${user.name}</strong><br>
            Tareas asignadas: ${userStats.total}<br>
            Completadas: ${userStats.completed}
          </div>
        `;
      }).join('')}
    `;
  }

  function render() {
    renderUsers();
    renderTasks();
    renderStats();
  }

  function resetTaskForm() {
    editingTaskId = null;
    taskTitleInput.value = '';
    taskDescInput.value = '';
    userSelect.value = '';
    taskSubmitBtn.textContent = 'Agregar tarea';
    taskCancelBtn.classList.add('hidden');
  }

  userForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = userNameInput.value.trim();
    if (name) {
      manager.addUser(name);
      userNameInput.value = '';
      render();
    }
  });

  taskForm.addEventListener('submit', event => {
    event.preventDefault();
    const title = taskTitleInput.value.trim();
    const desc = taskDescInput.value.trim();
        const userId = userSelect.value || null;
    if (!title || !desc) {
      alert('Por favor ingresa el título y la descripción de la tarea.');
      return;
    }
    if (editingTaskId !== null) {
      manager.updateTask(editingTaskId, {
        title,
        description: desc,
        userId: userId ? Number(userId) : null
      });
    } else {
      manager.addTask(title, desc, userId);
    }
    resetTaskForm();
    render();
  });

  taskCancelBtn.addEventListener('click', resetTaskForm);

  render();
});