-- Sends the covers that KOReader takes from the book files to the server.
-- The server is asked each time which covers it is missing, so nothing about
-- uploaded covers is remembered here.
local DataStorage = require("datastorage")
local DocSettings = require("docsettings")
local JSON = require("json")
local KoInsightAnnotationReader = require("annotation_reader")
local LuaSettings = require("luasettings")
local callApi = require("call_api")
local const = require("./const")
local lfs = require("libs/libkoreader-lfs")
local logger = require("logger")

local API_WANTED_LOCATION = "/api/plugin/covers/wanted"
local API_COVER_LOCATION = "/api/plugin/covers/"
-- The web UI shows small covers, and e-ink devices are slow on Wi-Fi
local MAX_COVER_SIDE = 500

local KoInsightCoverSync = {}

local function get_open_document(file)
  local ok, ReaderUI = pcall(require, "apps/reader/readerui")
  local document = ok and ReaderUI.instance and ReaderUI.instance.document
  if document and document.file == file then
    return document
  end
  return nil
end

local function encode_png(bb)
  local path = DataStorage:getDataDir() .. "/cache/koinsight_cover.png"
  os.remove(path)
  assert(bb:writeToFile(path, "png"), "cannot encode the cover")

  local file = assert(io.open(path, "rb"))
  local data = file:read("*a")
  file:close()
  os.remove(path)
  return data
end

-- Returns the cover as PNG, or nil when the book has none
local function read_cover(file)
  -- KOReader's own lookup: a custom cover wins over the one in the book
  local BookInfo = require("apps/filemanager/filemanagerbookinfo")
  local bb = BookInfo:getCoverImage(get_open_document(file), file)
  if not bb then
    return nil
  end

  local side = math.max(bb:getWidth(), bb:getHeight())
  if side > MAX_COVER_SIDE then
    local RenderImage = require("ui/renderimage")
    local factor = MAX_COVER_SIDE / side
    -- true: the original buffer is freed
    bb = RenderImage:scaleBlitBuffer(bb, bb:getWidth() * factor, bb:getHeight() * factor, true)
  end

  local ok, data = pcall(encode_png, bb)
  bb:free()
  assert(ok, data)
  return data
end

-- What is remembered about a book without a cover: `true`, or which custom cover
-- was there and gave no image. A custom cover set or replaced later changes this.
-- Only the sidecar folders are listed, the book is not opened.
local function cover_state(file)
  local ok, path = pcall(DocSettings.findCustomCoverFile, DocSettings, file)
  local attributes = ok and path and lfs.attributes(path)
  if not attributes then
    return true
  end
  return table.concat({ path, attributes.modification, attributes.size }, ":")
end

local function request_wanted(server_url, md5s, get_headers)
  local body = JSON.encode({ md5s = md5s, version = const.VERSION })
  local ok, response =
    callApi("POST", server_url .. API_WANTED_LOCATION, get_headers(body), body, nil, true)

  if ok and type(response.wanted) == "table" then
    return response.wanted
  end

  logger.info("[KoInsight] The server did not say which covers it wants, skipping covers")
  return nil
end

-- books: list of { md5 = ..., file = ... }
local function send(server_url, books, get_headers, progress_callback)
  -- Books without a cover are remembered, so they are not reopened on every sync,
  -- until their custom cover changes
  local list = LuaSettings:open(DataStorage:getSettingsDir() .. "/koinsight_no_cover.lua")
  local no_cover = list:readSetting("md5s", {})

  local files, states, md5s = {}, {}, {}
  for _, book in ipairs(books) do
    local state = not files[book.md5] and cover_state(book.file)
    if state and no_cover[book.md5] ~= state then
      files[book.md5] = book.file
      states[book.md5] = state
      table.insert(md5s, book.md5)
    end
  end

  if #md5s == 0 then
    return
  end

  local wanted = request_wanted(server_url, md5s, get_headers)
  if not wanted then
    return
  end

  for i, md5 in ipairs(wanted) do
    if progress_callback then
      progress_callback({ phase = "covers", current = i, total = #wanted })
    end

    local ok, data = pcall(read_cover, files[md5])

    if not ok then
      logger.warn("[KoInsight] Cannot read the cover of", files[md5], data)
    elseif not data then
      no_cover[md5] = states[md5]
    else
      no_cover[md5] = nil
      local url = server_url .. API_COVER_LOCATION .. md5 .. "?version=" .. const.VERSION
      local sent, reason = callApi("POST", url, get_headers(data, "image/png"), data, nil, true)

      if not sent then
        logger.warn("[KoInsight] Cannot upload the cover of", files[md5], reason)
        -- Every further request would wait for its timeout
        if reason == "network_error" then
          break
        end
      end
    end
  end

  list:saveSetting("md5s", no_cover)
  list:flush()
end

-- All books of the reading history
function KoInsightCoverSync.syncHistory(server_url, get_headers, progress_callback)
  local ReadHistory = require("readhistory")
  local books = {}

  for _, entry in ipairs(ReadHistory.hist or {}) do
    -- A missing file must not be remembered as a book without a cover
    if not entry.dim and entry.file and lfs.attributes(entry.file, "mode") == "file" then
      local ok, md5 = pcall(KoInsightAnnotationReader.getMd5ForPath, entry.file)
      if ok and md5 then
        table.insert(books, { md5 = md5, file = entry.file })
      end
    end
  end

  send(server_url, books, get_headers, progress_callback)
end

-- The open book only: cheap enough for a sync on suspend
function KoInsightCoverSync.syncCurrentBook(server_url, get_headers)
  local file = KoInsightAnnotationReader.getCurrentDocument()
  local md5 = file and KoInsightAnnotationReader.getCurrentBookMd5()

  if md5 then
    send(server_url, { { md5 = md5, file = file } }, get_headers)
  end
end

return KoInsightCoverSync
