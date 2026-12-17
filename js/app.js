$(function () {
  // ---------- Состояние (глобальное, мутабельное — классика jQuery) ----------
  var tasks = Storage.loadTasks();
  var currentFilter = 'all';
  var searchQuery = '';
  var sortBy = 'date';
  var pendingDeleteId = null;

  var PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };
  var PRIORITY_LABEL = { high: 'Высокий', medium: 'Средний', low: 'Низкий' };

  // ---------- Кэш DOM ----------
  var $list = $('#task-list');
  var $empty = $('#empty');
  var $counter = $('#counter');
  var $progress = $('#progress-bar');
  var $form = $('#task-form');
  var $title = $('#task-title');
  var $priority = $('#task-priority');
  var $error = $('#form-error');
  var $modal = $('#modal');

  // ---------- Утилиты ----------
  function escapeHtml(str) {
    return $('<div>').text(str).html();
  }

  function formatDate(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  function save() {
    Storage.saveTasks(tasks);
  }

  function getVisibleTasks() {
    var result = tasks.filter(function (t) {
      if (currentFilter === 'active' && t.done) return false;
      if (currentFilter === 'done' && !t.done) return false;
      if (searchQuery && t.title.toLowerCase().indexOf(searchQuery) === -1) return false;
      return true;
    });

    result.sort(function (a, b) {
      if (sortBy === 'priority') return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'ru');
      return b.createdAt - a.createdAt;
    });

    return result;
  }

  // ---------- Рендер (перерисовываем всё через строки HTML) ----------
  function renderTask(task) {
    return (
      '<li class="task' + (task.done ? ' task--done' : '') + '" data-id="' + task.id + '">' +
        '<input class="task__checkbox" type="checkbox"' + (task.done ? ' checked' : '') + ' />' +
        '<div class="task__body">' +
          '<span class="task__title">' + escapeHtml(task.title) + '</span>' +
          '<input class="task__edit" type="text" value="' + escapeHtml(task.title) + '" hidden />' +
          '<span class="task__meta">' + formatDate(task.createdAt) + '</span>' +
        '</div>' +
        '<span class="badge badge--' + task.priority + '">' + PRIORITY_LABEL[task.priority] + '</span>' +
        '<button class="task__delete" type="button" title="Удалить">✕</button>' +
      '</li>'
    );
  }

  function renderStats() {
    var total = tasks.length;
    var done = tasks.filter(function (t) { return t.done; }).length;
    var percent = total ? Math.round((done / total) * 100) : 0;

    $counter.text('Выполнено ' + done + ' из ' + total);
    $progress.css('width', percent + '%');
    $('#clear-done').prop('disabled', done === 0);
  }

  function render() {
    var visible = getVisibleTasks();
    $list.html(visible.map(renderTask).join(''));
    $empty.prop('hidden', visible.length > 0);
    renderStats();
  }

  // ---------- Добавление ----------
  $form.on('submit', function (e) {
    e.preventDefault();
    var title = $.trim($title.val());

    if (title.length < 3) {
      $error.text('Название должно быть не короче 3 символов').prop('hidden', false);
      $title.addClass('task-form__input--error').focus();
      return;
    }

    tasks.push({
      id: Date.now(),
      title: title,
      priority: $priority.val(),
      done: false,
      createdAt: Date.now()
    });
    save();

    $title.val('');
    $error.prop('hidden', true);
    render();
    $list.find('.task').first().hide().fadeIn(250);
  });

  $title.on('input', function () {
    $(this).removeClass('task-form__input--error');
    $error.prop('hidden', true);
  });

  // ---------- Делегирование событий на список ----------
  $list.on('change', '.task__checkbox', function () {
    var id = $(this).closest('.task').data('id');
    var task = tasks.find(function (t) { return t.id === id; });
    task.done = this.checked;
    save();
    render();
  });

  // Редактирование по двойному клику
  $list.on('dblclick', '.task__title', function () {
    var $task = $(this).closest('.task');
    $(this).prop('hidden', true);
    $task.find('.task__edit').prop('hidden', false).focus().select();
  });

  $list.on('keydown', '.task__edit', function (e) {
    if (e.key === 'Enter') $(this).trigger('blur');
    if (e.key === 'Escape') {
      $(this).data('cancel', true).trigger('blur');
    }
  });

  $list.on('blur', '.task__edit', function () {
    var $input = $(this);
    var id = $input.closest('.task').data('id');
    var task = tasks.find(function (t) { return t.id === id; });
    var value = $.trim($input.val());

    if (!$input.data('cancel') && value.length >= 3) {
      task.title = value;
      save();
    }
    render();
  });

  // Удаление через модалку
  $list.on('click', '.task__delete', function () {
    var id = $(this).closest('.task').data('id');
    var task = tasks.find(function (t) { return t.id === id; });
    pendingDeleteId = id;
    $('#modal-text').text('Удалить задачу «' + task.title + '»?');
    $modal.prop('hidden', false).hide().fadeIn(150);
  });

  function closeModal() {
    pendingDeleteId = null;
    $modal.fadeOut(150, function () { $modal.prop('hidden', true); });
  }

  $('#modal-confirm').on('click', function () {
    var id = pendingDeleteId;
    $list.find('[data-id="' + id + '"]').slideUp(200, function () {
      tasks = tasks.filter(function (t) { return t.id !== id; });
      save();
      render();
    });
    closeModal();
  });

  $('#modal-cancel').on('click', closeModal);
  $modal.on('click', function (e) {
    if (e.target === this) closeModal();
  });
  $(document).on('keydown', function (e) {
    if (e.key === 'Escape' && !$modal.prop('hidden')) closeModal();
  });

  // ---------- Фильтры, поиск, сортировка ----------
  $('#filters').on('click', '.filters__btn', function () {
    $('.filters__btn').removeClass('filters__btn--active');
    $(this).addClass('filters__btn--active');
    currentFilter = $(this).data('filter');
    render();
  });

  var searchTimer;
  $('#search').on('input', function () {
    var value = $(this).val();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      searchQuery = $.trim(value).toLowerCase();
      render();
    }, 300);
  });

  $('#sort').on('change', function () {
    sortBy = $(this).val();
    render();
  });

  $('#clear-done').on('click', function () {
    $list.find('.task--done').fadeOut(200).promise().done(function () {
      tasks = tasks.filter(function (t) { return !t.done; });
      save();
      render();
    });
  });

  // ---------- Тема ----------
  function applyTheme(theme) {
    $('body').toggleClass('dark', theme === 'dark');
    $('#theme-toggle').text(theme === 'dark' ? '☀️ Светлая тема' : '🌙 Тёмная тема');
  }

  $('#theme-toggle').on('click', function () {
    var next = $('body').hasClass('dark') ? 'light' : 'dark';
    Storage.saveTheme(next);
    applyTheme(next);
  });

  // ---------- Старт ----------
  applyTheme(Storage.loadTheme());
  render();
});
