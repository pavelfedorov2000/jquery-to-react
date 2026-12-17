// Работа с localStorage
var Storage = (function () {
  var KEY = 'jquery-tasks';
  var THEME_KEY = 'jquery-tasks-theme';

  var seed = [
    { id: 1, title: 'Изучить jQuery-проект', priority: 'high', done: true, createdAt: Date.now() - 300000 },
    { id: 2, title: 'Разбить интерфейс на компоненты', priority: 'medium', done: false, createdAt: Date.now() - 200000 },
    { id: 3, title: 'Переписать на React + TypeScript', priority: 'high', done: false, createdAt: Date.now() - 100000 },
    { id: 4, title: 'Вынести логику в кастомные хуки', priority: 'low', done: false, createdAt: Date.now() }
  ];

  return {
    loadTasks: function () {
      try {
        var raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : seed;
      } catch (e) {
        return seed;
      }
    },
    saveTasks: function (tasks) {
      localStorage.setItem(KEY, JSON.stringify(tasks));
    },
    loadTheme: function () {
      return localStorage.getItem(THEME_KEY) || 'light';
    },
    saveTheme: function (theme) {
      localStorage.setItem(THEME_KEY, theme);
    }
  };
})();
