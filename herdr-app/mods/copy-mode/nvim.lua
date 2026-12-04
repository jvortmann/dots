local capture_first_paint, copied_text, fit_to, set_colors, show, show_position, standby
local opened, colors = false, {}
local position = vim.api.nvim_create_namespace("copy-mode.position")

vim.o.modeline = false
vim.o.laststatus = 0
vim.o.cmdheight = 0
-- termguicolors keeps the exact true colors of the text.
vim.o.termguicolors = true
vim.o.startofline = true
-- The app can show this nvim before copy mode opens in it, so the empty buffer
-- shows no ~ rows and no intro.
vim.o.fillchars = "eob: "
vim.opt.shortmess:append("I")

vim.keymap.set("n", "q", "<cmd>qa!<cr>")
vim.keymap.set("n", "<Esc>", "<cmd>qa!<cr>")
-- The startofline option covers gg, G, H, M, L and the page keys. j and k keep
-- the column, so they map to + and -, which still take a count and a selection.
-- A block selection keeps the plain j and k, so the block keeps its column.
for key, move in pairs({ j = "+", k = "-" }) do
  vim.keymap.set({ "n", "x" }, key, function() return vim.fn.mode() == "\22" and key or move end, { expr = true })
end
-- The nav mod runs pane.go itself in copy mode, so these mappings are a
-- fallback. They move the Herdr pane, as in zsh. pane.go keeps copy mode shown
-- in its pane, but pane.focus would end it. The call runs in the background,
-- so nvim does not wait.
for key, direction in pairs({ h = "left", j = "down", k = "up", l = "right" }) do
  vim.keymap.set("n", "<C-" .. key .. ">", function()
    vim.system({ "herdr-app", "do", "pane.go", vim.json.encode({ direction = direction }) })
  end)
end
-- The buffer is a terminal buffer, so i, a, I and A would enter Terminal mode,
-- where q and Esc do not close copy mode.
vim.api.nvim_create_autocmd("TermEnter", { command = "stopinsert" })

vim.api.nvim_create_autocmd("TextYankPost", {
  callback = function()
    vim.system({ "pbcopy" }, { stdin = copied_text(vim.v.event) }):wait()
    vim.schedule(function() vim.cmd("qa!") end)
  end,
})

-- The mod shows this terminal, and then calls it through the server of this
-- nvim. The selection and the chip take the colors fg and bg of `selection`,
-- which the mod takes from the theme of the app. It waits `size_timeout`
-- milliseconds for the size of the terminal, 2000 by default.
function _G.copy_mode_open(source, selection, size_timeout)
  opened = true
  standby("")
  colors = selection
  set_colors()
  local size = vim.system({ "hc", "get", "--json", source }, { timeout = size_timeout or 2000 })
  local paint = capture_first_paint(source)
  if paint == "" then vim.cmd("qa!") end
  fit_to(size:wait())
  show(paint)
  show_position()
  vim.api.nvim_create_autocmd({ "CursorMoved", "WinScrolled" }, { callback = show_position })
end

function capture_first_paint(source)
  local chunks, quiet, done = {}, vim.uv.new_timer(), false
  local attach = vim.system({ "hc", "attach", "--observe", "--history", "10000", source }, {
    stdout = function(_, data)
      if not data or done then return end
      table.insert(chunks, data)
      quiet:start(30, 0, function() done = true end)
    end,
  }, function() done = true end)
  vim.wait(3000, function() return done end, 5)
  attach:kill("sigterm")
  return table.concat(chunks)
end

-- A program such as pi pads each line to the width of the pane with spaces.
-- The copy removes the spaces at the end of a line, so a blank line copies as
-- an empty line. A selection that ends inside a line keeps its spaces.
function copied_text(yank)
  local lines = vim.deepcopy(yank.regcontents)
  local region = vim.fn.getregionpos(vim.fn.getpos("'["), vim.fn.getpos("']"), { type = yank.regtype:sub(1, 1) })
  for i, span in ipairs(region) do
    local start = span[1]
    if not vim.fn.getline(start[2]):sub(start[3] + #lines[i]):find("%S") then lines[i] = lines[i]:gsub("%s+$", "") end
  end
  return table.concat(lines, "\n")
end

function fit_to(size)
  local ok, terminal = pcall(vim.json.decode, size.stdout or "")
  if ok and type(terminal) == "table" and terminal.cols and terminal.rows then
    vim.o.columns, vim.o.lines = terminal.cols, terminal.rows
  end
end

-- Normal has no colors of its own, so text in the default colors shows the
-- colors of the app theme. When the app shows this terminal, nvim reads the
-- background of the app again. When that sets the background option to light,
-- nvim gives Normal and Visual their own light colors, so copy mode sets them
-- again.
function set_colors()
  vim.api.nvim_set_hl(0, "Normal", {})
  vim.api.nvim_set_hl(0, "Visual", { fg = colors.fg, bg = colors.bg })
end

function show(paint)
  local height = vim.api.nvim_win_get_height(0)
  -- The first paint of `hc attach --observe` has a run of line feeds before the
  -- clear of the screen (ESC[H ESC[2J). Make the run as long as the window. A
  -- longer run shows blank lines between the history and the screen. A shorter
  -- one lets the clear remove the last history line.
  paint = paint:gsub("\n+(\27%[H\27%[2J)", string.rep("\n", height) .. "%1")
  -- The paint starts with ESC[?1049l, which restores the first pen of the
  -- terminal. With termguicolors, that pen is black on black, and the first
  -- clear fills the screen with it. A reset before each clear keeps the
  -- default colors.
  paint = paint:gsub("\27%[H\27%[2J", "\27[0m%0")
  local terminal = vim.api.nvim_open_term(0, {})
  local tick = vim.b.changedtick
  vim.api.nvim_chan_send(terminal, paint)
  -- The buffer gets the lines at the next terminal refresh of nvim, so wait
  -- for the change.
  vim.wait(1000, function() return vim.b.changedtick ~= tick end, 1)
  local row = 1
  for r in paint:gmatch("\27%[(%d+);%d+H") do row = tonumber(r) end
  local top = vim.api.nvim_buf_line_count(0) - height + 1
  vim.fn.winrestview({ topline = top, lnum = top + row - 1 })
  vim.cmd("normal! ^")
end

-- Shows the position of the cursor at the top right: the lines between the
-- cursor line and the last line with text, out of the lines between the first
-- line and that last line. The first line reads [N/N]. The last line with text
-- and the blank rows below it, as after a clear, read [0/N]. The chip is
-- virtual text and not a float, because a headless test sees only the window
-- grid, and a yank skips it. On a full top line it covers the end, as in tmux.
-- WinScrolled moves the chip to the new top line when the view scrolls and the
-- cursor stays.
function show_position()
  local last = vim.fn.prevnonblank(vim.api.nvim_buf_line_count(0))
  vim.api.nvim_buf_clear_namespace(0, position, 0, -1)
  vim.api.nvim_buf_set_extmark(0, position, vim.fn.line("w0") - 1, 0, {
    virt_text = { { ("[%d/%d]"):format(math.max(0, last - vim.fn.line(".")), math.max(0, last - 1)), "Visual" } },
    virt_text_pos = "right_align",
  })
end

-- The label tells the mod where the server of this nvim listens. An empty
-- server removes the label.
function standby(server, on_exit)
  vim.system({ "hc", "label", vim.env.HC_TERMINAL_ID, "copy-mode.standby=" .. server }, {}, on_exit)
end

set_colors()
vim.api.nvim_create_autocmd("OptionSet", { pattern = "background", callback = set_colors })
-- Tell the mod after the label call ends, so that an open that waits for
-- this nvim goes on.
standby(vim.v.servername, function() vim.system({ "herdr-app", "do", "copy-mode.ready" }) end)
-- The app shows this nvim before the mod opens copy mode in it. Until then,
-- nvim waits here and keeps the keys that the user types. The wait still runs
-- the call of the mod. It ends when that call returns, after copy mode has
-- drawn, and then the kept keys act in copy mode. Ctrl-C ends it too.
vim.schedule(function()
  repeat
    local _, why = vim.wait(3600000, function() return opened end, 3600000)
  until why ~= -1
end)
