// S-4: 로컬 변수(컬렉션 · 모드 · 값 · 별칭 · code syntax)를 결정적 JSON으로 내보낸다. 네트워크 사용 없음.
(async () => {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const variables = await figma.variables.getLocalVariablesAsync();
  const byId = new Map(variables.map((v) => [v.id, v]));
  const sortBy = (k) => (a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0);
  const value = (v) => {
    if (v && typeof v === "object" && v.type === "VARIABLE_ALIAS") {
      const t = byId.get(v.id);
      return { alias: t ? t.name : null, aliasId: v.id, external: !t };
    }
    if (v && typeof v === "object" && "r" in v) {
      const h = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
      return { color: `#${h(v.r)}${h(v.g)}${h(v.b)}${v.a !== undefined && v.a < 1 ? h(v.a) : ""}` };
    }
    return { value: v };
  };
  const out = {
    format: "fe-verdict.figma-variables/0",
    file: { name: figma.root.name, key: figma.fileKey ?? null },
    exportedAt: new Date().toISOString(),
    collections: collections.map((c) => ({
      id: c.id, name: c.name, defaultModeId: c.defaultModeId,
      modes: c.modes.map((m) => ({ id: m.modeId, name: m.name })),
      variables: c.variableIds.map((id) => byId.get(id)).filter(Boolean).map((v) => ({
        id: v.id, name: v.name, type: v.resolvedType, scopes: [...v.scopes].sort(),
        codeSyntax: v.codeSyntax, hidden: v.hiddenFromPublishing,
        valuesByMode: Object.fromEntries(Object.entries(v.valuesByMode).sort().map(([m, val]) => [m, value(val)])),
      })).sort(sortBy("name")),
    })).sort(sortBy("name")),
  };
  figma.showUI(__html__, { width: 360, height: 200 });
  figma.ui.postMessage({ json: JSON.stringify(out, null, 2), count: variables.length, collections: collections.length });
  figma.ui.onmessage = (m) => { if (m === "close") figma.closePlugin(); };
})();
