import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const root = new URL("../browser/", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");
const manifest = JSON.parse(read("manifest.json"));

test("manifest uses only sidebar and first-party authority", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["sidePanel"]);
  assert.deepEqual(manifest.host_permissions, ["https://mirfad.me/*"]);
  for (const forbidden of ["content_scripts","externally_connectable","web_accessible_resources","optional_host_permissions"]) assert.ok(!(forbidden in manifest));
  assert.match(manifest.content_security_policy.extension_pages, /script-src 'self';.*frame-src https:\/\/mirfad\.me;/);
  for (const p of Object.values(manifest.icons)) assert.equal(readFileSync(new URL(p, root)).subarray(1,4).toString(), "PNG");
  const page=read(manifest.side_panel.default_path);
  assert.match(page, /<iframe[^>]*src="https:\/\/mirfad\.me\/account"/);
  assert.match(page, /sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"/);
  assert.doesNotMatch(page, /allow-top-navigation|allow-popups|<script(?! defer src=)/);
});

test("toolbar opens the panel on first run and on startup", () => {
  let installed, startup;
  const calls=[];
  runInNewContext(read(manifest.background.service_worker),{chrome:{
    runtime:{onInstalled:{addListener(fn){installed=fn;}},onStartup:{addListener(fn){startup=fn;}}},
    sidePanel:{setPanelBehavior({openPanelOnActionClick}){ calls.push(openPanelOnActionClick); return Promise.resolve(); }}
  }});
  installed(); startup();
  assert.deepEqual(calls,[true,true,true]);
});

test("panel keeps workspace navigation in the official origin and widens to its own page", () => {
  function setup(href) {
    const handles=new Map();
    const created=[];
    const env={URL,window:{location:{href}},chrome:{runtime:{getURL(path){return "chrome-extension://fixture/"+path;}},tabs:{create({url}){created.push(url);}}},
      document:{getElementById(id){ if(!handles.has(id)) handles.set(id,{addEventListener(type, cb){this[type]=cb;}}); return handles.get(id); }}};
    runInNewContext(read("panel.js"),env);
    return {handles,created};
  }
  const a=setup("chrome-extension://fixture/panel.html");
  a.handles.get("account").click();
  assert.equal(a.handles.get("workspace").src,"https://mirfad.me/account");
  a.handles.get("reload").click();
  a.handles.get("widen").click();
  assert.deepEqual(a.created,["chrome-extension://fixture/panel.html?wide=1"]);
  assert.equal(setup("chrome-extension://fixture/panel.html?wide=1").handles.get("widen").hidden,true);
});
