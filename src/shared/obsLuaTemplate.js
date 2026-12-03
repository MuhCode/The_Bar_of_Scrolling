/**
 * Generates an OBS Studio Lua script (Tools -> Scripts) that creates or updates
 * a 1920x80 Browser Source in the active scene with one click.
 */
export function generateObsLuaScript(defaultTickerUrl = '') {
  const safeDefault = String(defaultTickerUrl || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, '');

  return `-- The Bar of Scrolling — 1-Click OBS Browser Source Setup
-- Usage in OBS Studio:
--   1. Open Tools -> Scripts -> click '+' and select this file (obs-ticker-setup.lua).
--   2. Click "Create / Update Ticker in Current Scene (1920x80)".

obs = obslua

local cfg_url = "${safeDefault}"
local cfg_name = "The Bar of Scrolling"
local cfg_width = 1920
local cfg_height = 80

local function resolve_target_url()
  if cfg_url ~= nil and cfg_url ~= "" then
    return cfg_url
  end
  return script_path() .. "ticker.html"
end

local function is_http_url(val)
  return string.match(val, "^https?://") ~= nil
end

function script_description()
  return "<h3>The Bar of Scrolling — Quick Setup</h3>" ..
    "<p>Creates or updates a <b>1920x80</b> Browser Source in your currently active OBS scene.</p>" ..
    "<p>Leave Ticker URL blank in Offline Mode to automatically load <code>ticker.html</code> from this script's folder.</p>"
end

function script_defaults(settings)
  obs.obs_data_set_default_string(settings, "ticker_url", "${safeDefault}")
  obs.obs_data_set_default_string(settings, "source_name", "The Bar of Scrolling")
  obs.obs_data_set_default_int(settings, "width", 1920)
  obs.obs_data_set_default_int(settings, "height", 80)
end

function script_update(settings)
  cfg_url = obs.obs_data_get_string(settings, "ticker_url")
  cfg_name = obs.obs_data_get_string(settings, "source_name")
  cfg_width = obs.obs_data_get_int(settings, "width")
  cfg_height = obs.obs_data_get_int(settings, "height")
end

local function build_browser_settings(target)
  local s = obs.obs_data_create()
  if is_http_url(target) then
    obs.obs_data_set_bool(s, "is_local_file", false)
    obs.obs_data_set_string(s, "url", target)
  else
    obs.obs_data_set_bool(s, "is_local_file", true)
    obs.obs_data_set_string(s, "local_file", target)
  end
  obs.obs_data_set_int(s, "width", cfg_width)
  obs.obs_data_set_int(s, "height", cfg_height)
  obs.obs_data_set_string(s, "css", "body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }")
  return s
end

local function ensure_source_in_active_scene()
  local scene_source = obs.obs_frontend_get_current_scene()
  if scene_source == nil then
    return false
  end

  local scene = obs.obs_scene_from_source(scene_source)
  local name = (cfg_name ~= nil and cfg_name ~= "") and cfg_name or "The Bar of Scrolling"
  local settings = build_browser_settings(resolve_target_url())
  local existing = obs.obs_get_source_by_name(name)

  if existing ~= nil then
    obs.obs_source_update(existing, settings)
    if scene ~= nil and obs.obs_scene_find_source(scene, name) == nil then
      obs.obs_scene_add(scene, existing)
    end
    obs.obs_source_release(existing)
  elseif scene ~= nil then
    local created = obs.obs_source_create("browser_source", name, settings, nil)
    if created ~= nil then
      obs.obs_scene_add(scene, created)
      obs.obs_source_release(created)
    end
  end

  obs.obs_data_release(settings)
  obs.obs_source_release(scene_source)
  return true
end

local function on_create_clicked(props, prop)
  ensure_source_in_active_scene()
  return false
end

function script_properties()
  local props = obs.obs_properties_create()
  obs.obs_properties_add_text(props, "ticker_url", "Ticker URL / Path", obs.OBS_TEXT_DEFAULT)
  obs.obs_properties_add_text(props, "source_name", "OBS Source Name", obs.OBS_TEXT_DEFAULT)
  obs.obs_properties_add_int(props, "width", "Width (px)", 200, 7680, 10)
  obs.obs_properties_add_int(props, "height", "Height (px)", 32, 600, 4)
  obs.obs_properties_add_button(props, "create_btn", "Create / Update Ticker in Current Scene (1920x80)", on_create_clicked)
  return props
end
`;
}
