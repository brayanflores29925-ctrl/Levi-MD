import pathlib
p = pathlib.Path("src/serialize.js")
t = p.read_text()
old = """  if (type === "interactiveResponseMessage") {
    try {
      const params = JSON.parse(content.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson || "{}");
      return params.id || "";
    } catch { return ""; }
  }"""
new = """  if (type === "interactiveResponseMessage") {
    try {
      const n = content.interactiveResponseMessage || {};
      const params = JSON.parse(n?.nativeFlowResponseMessage?.paramsJson || "{}");
      return params.id || params.selected_id || params.selectedRowId || n?.body?.text || "";
    } catch {
      return content.interactiveResponseMessage?.body?.text || "";
    }
  }"""
assert old in t, "no encontre el bloque"
t = t.replace(old, new)
p.write_text(t)
print("OK SERIALIZE")
