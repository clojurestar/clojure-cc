// Click-to-sort for catalog, launcher, and tool tables. State persists so the
// table comes back in the same order on the next visit.
(function () {
  var COOKIE = 'dialects-sort-v6';
  // 1-based column index -> { type, default direction }.
  // Columns not listed are not sortable (e.g. Description).
  var COLS = {
    2: { type: 'number', def: 'desc' }, // Stars
    3: { type: 'text',   def: 'asc'  }, // Dialect
    5: { type: 'text',   def: 'asc'  }, // Host
    6: { type: 'tags',   def: 'asc'  }, // Clojure relation
    7: { type: 'tags',   def: 'asc'  }, // Author
    8: { type: 'repl',   def: 'asc'  }, // REPL support
    9: { type: 'tags',   def: 'asc'  }, // Compiles to binary
    10: { type: 'text',  def: 'asc'  }, // License
    11: { type: 'text',  def: 'desc' }  // Release (YYYY-MM-DD sorts lexically)
  };

  function getCookie(name) {
    var m = document.cookie.match(
      new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  function setCookie(name, value) {
    var yr = 365 * 24 * 60 * 60;
    document.cookie = name + '=' + encodeURIComponent(value) +
      '; path=/; max-age=' + yr + '; SameSite=Lax';
  }

  function clearCookie(name) {
    document.cookie = name + '=; path=/; max-age=0; SameSite=Lax';
  }

  function migrateDialectSort() {
    // Map the changed column positions from each earlier layout.
    var layouts = [
      { cookie: 'dialects-sort-v5',
        columns: { 5: 6, 6: 7, 7: 8, 8: 9, 9: 5 } },
      { cookie: 'dialects-sort-v4',
        columns: { 4: 6, 5: 7, 6: 8, 7: 9, 8: 5, 9: 10, 10: 11 } },
      { cookie: 'dialects-sort-v3',
        columns: { 4: 6, 5: 7, 6: 10, 7: 8, 8: 9, 9: 5, 10: 11 } },
      { cookie: 'dialects-sort-v2',
        columns: { 4: 6, 5: 7, 6: 8, 7: 9, 8: 5, 9: 11 } }
    ];
    var saved = null;
    layouts.forEach(function (layout) {
      var previous = getCookie(layout.cookie);
      if (!previous) return;
      if (!saved) saved = previous.replace(/^\d+(?=:)/, function (col) {
        return layout.columns[col] || col;
      });
      clearCookie(layout.cookie);
    });
    if (saved) setCookie(COOKIE, saved);
    return saved;
  }

  function tagValue(cell) {
    var names = [];
    cell.querySelectorAll('.badge').forEach(function (b) {
      b.classList.forEach(function (c) {
        if (c.indexOf('badge-') === 0 && c !== 'badge') {
          names.push(c.slice(6).toLowerCase());
        }
      });
    });
    return names.sort().join(' ');
  }

  function replValue(cell) {
    var tags = tagValue(cell).split(' ');
    var repl = tags.indexOf('repl') !== -1;
    var nrepl = tags.indexOf('nrepl') !== -1;
    if (repl && nrepl) return 1;
    if (nrepl) return 2;
    if (repl) return 3;
    return null;
  }

  function cellValue(row, col, type) {
    var cell = row.cells[col - 1];
    if (type === 'tags') return tagValue(cell);
    if (type === 'repl') return replValue(cell);
    var text = (cell.textContent || '').trim();
    if (type === 'number') {
      if (text === '') return null;
      var n = parseFloat(text);
      return isNaN(n) ? null : n;
    }
    return text.toLowerCase().replace(/^[^a-z0-9]+/, '');
  }

  function isEmpty(v) {
    return v === null || v === '';
  }

  function sortTable(table, config, col, dir) {
    var cfg = config.cols[col];
    if (!cfg) return;
    var tbody = table.tBodies[0];
    var rows = Array.prototype.slice.call(tbody.rows);
    var sign = dir === 'desc' ? -1 : 1;
    rows.sort(function (a, b) {
      var av = cellValue(a, col, cfg.type);
      var bv = cellValue(b, col, cfg.type);
      // Empty cells always sink to the bottom, regardless of direction.
      if (isEmpty(av) && isEmpty(bv)) return 0;
      if (isEmpty(av)) return 1;
      if (isEmpty(bv)) return -1;
      if (av < bv) return -1 * sign;
      if (av > bv) return 1 * sign;
      return 0;
    });
    rows.forEach(function (r) { tbody.appendChild(r); });
    refreshRowNumbers(tbody);
    var headers = table.tHead.rows[0].cells;
    for (var i = 0; i < headers.length; i++) {
      headers[i].removeAttribute('aria-sort');
    }
    headers[col - 1].setAttribute(
      'aria-sort', dir === 'desc' ? 'descending' : 'ascending');
  }

  function refreshRowNumbers(tbody) {
    Array.prototype.forEach.call(tbody.rows, function (row, i) {
      var cell = row.cells[0];
      var link = cell && cell.querySelector('a');
      if (link) link.textContent = i + 1;
    });
  }

  function isDialectTable(headers) {
    if (!headers || headers.length !== 11) return false;
    var names = Array.prototype.map.call(headers, function (h) {
      return (h.textContent || '').trim();
    });
    return names[0] === '' &&
      names[1] === '★' &&
      names[2] === 'Dialect' &&
      names[3] === 'Description' &&
      names[4] === 'Host' &&
      names[5] === 'C' &&
      names[6] === 'A' &&
      names[7] === 'R' &&
      names[8] === 'B' &&
      names[9] === 'License' &&
      names[10] === 'Release';
  }

  function tableConfig(headers) {
    if (isDialectTable(headers)) {
      return { cols: COLS, cookie: COOKIE, reset: 4 };
    }
    if (!headers) return null;
    var names = Array.prototype.map.call(headers, function (h) {
      return (h.textContent || '').trim();
    }).join('|');
    var cookies = {
      '|Name|Dialect|Host|Command': 'try-sort-v1',
      '|Name|Purpose|Command': 'tools-sort-v1',
      '|Server|Command': 'repl-servers-sort-v1'
    };
    if (!cookies[names]) return null;
    var cols = {};
    for (var col = 2; col < headers.length; col++) {
      cols[col] = { type: 'text', def: 'asc' };
    }
    return {
      cols: cols,
      cookie: cookies[names],
      reset: headers.length
    };
  }

  function setupTable(table) {
    var headers = table.tHead && table.tHead.rows[0]
      ? table.tHead.rows[0].cells : null;
    var config = tableConfig(headers);
    if (!config || table.dataset.sortable) return;
    table.dataset.sortable = '1';
    for (var i = 0; i < headers.length; i++) {
      var col = i + 1;
      if (!config.cols[col]) continue;
      headers[i].setAttribute('role', 'columnheader');
      (function (th, c) {
        th.addEventListener('click', function () {
          var current = th.getAttribute('aria-sort');
          var dir;
          if (!current) {
            dir = config.cols[c].def;
          } else {
            dir = current === 'ascending' ? 'desc' : 'asc';
          }
          sortTable(table, config, c, dir);
          setCookie(config.cookie, c + ':' + dir);
        });
      })(headers[i], col);
    }
    var saved = getCookie(config.cookie);
    if (!saved && config.cookie === COOKIE) saved = migrateDialectSort();
    var restored = false;
    if (saved) {
      var parts = saved.split(':');
      var sCol = parseInt(parts[0], 10);
      var sDir = parts[1];
      if (config.cols[sCol] && (sDir === 'asc' || sDir === 'desc')) {
        sortTable(table, config, sCol, sDir);
        restored = true;
      }
    }
    if (!restored) sortTable(table, config, 2, config.cols[2].def);
    // Hidden affordance: clicking the reset header clears the saved sort
    // order and restores the table's default order.
    var reset = config.reset && headers[config.reset - 1];
    if (reset) {
      reset.addEventListener('click', function () {
        clearCookie(config.cookie);
        sortTable(table, config, 2, config.cols[2].def);
      });
    }
  }

  function apply() {
    var tables = document.querySelectorAll('article table:not([class])');
    tables.forEach(setupTable);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
  if (typeof document$ !== 'undefined' && document$.subscribe) {
    document$.subscribe(apply);
  }
})();
