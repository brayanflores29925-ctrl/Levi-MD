/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// El nodo `biz` que acompaña a interactivos y listas: sin él (o con la forma
// vieja) WhatsApp acepta el mensaje y el teléfono no pinta nada, sin error.
import test from "node:test";
import assert from "node:assert/strict";
import { nodoBiz, nodosInteractivos, registrarConstructorBiz } from "../src/lib/wa-nodes.js";

const interactivo = {
  interactiveMessage: { nativeFlowMessage: { messageVersion: 1, buttons: [{ name: "quick_reply" }] } },
};

const etiquetas = (nodo) => (nodo.content || []).map((c) => c.tag);

test("interactivo: biz sin atributos, con native_flow mixed y sin quality_control", () => {
  registrarConstructorBiz(null); // obliga a usar el nodo propio
  const biz = nodoBiz(interactivo);

  assert.equal(biz.tag, "biz");
  assert.deepEqual(biz.attrs, {}, "los atributos de negocio hospedado ya no van");

  assert.equal(biz.content.length, 1, "un solo hijo: interactive");
  const [inter] = biz.content;
  assert.equal(inter.tag, "interactive");
  assert.deepEqual(inter.attrs, { type: "native_flow", v: "1" });
  assert.deepEqual(inter.content[0], { tag: "native_flow", attrs: { v: "9", name: "mixed" } });

  assert.ok(!etiquetas(biz).includes("quality_control"), "quality_control se retiró del protocolo");
});

test("lista: el servidor busca <biz><list type=product_list v=2>", () => {
  const biz = nodoBiz({ listMessage: { title: "Menú", sections: [] } });
  assert.equal(biz.tag, "biz");
  assert.deepEqual(biz.attrs, {});
  assert.deepEqual(biz.content, [{ tag: "list", attrs: { type: "product_list", v: "2" } }]);
});

test("contenido que no es interactivo ni lista no lleva nodo", () => {
  assert.equal(nodoBiz({ conversation: "hola" }), null);
  assert.equal(nodoBiz({ imageMessage: { url: "x" } }), null);
  assert.equal(nodoBiz(null)?.tag, "biz", "sin contenido se asume el caso del menú");
});

test("WA_NODO_BIZ=legacy devuelve el nodo viejo, con quality_control", () => {
  process.env.WA_NODO_BIZ = "legacy";
  try {
    const biz = nodoBiz(interactivo);
    assert.ok(etiquetas(biz).includes("quality_control"));
    assert.equal(biz.attrs.actual_actors, "2");
    const qc = biz.content.find((c) => c.tag === "quality_control");
    assert.equal(qc.attrs.source_type, "third_party");
    assert.deepEqual(qc.content, [{ tag: "decision_source", attrs: { value: "df" } }]);
  } finally {
    delete process.env.WA_NODO_BIZ;
  }
});

test("si la librería trae constructor, se usa el suyo y solo hay un biz", () => {
  const suyo = { tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [] }] };
  let llamado = 0;
  const nodos = nodosInteractivos("5215512345678@s.whatsapp.net", {
    ai: false,
    contenido: interactivo,
    constructorBiz: () => {
      llamado++;
      return suyo;
    },
  });
  assert.equal(llamado, 1);
  assert.equal(nodos.length, 1, "nunca dos biz");
  assert.equal(nodos[0], suyo);
});

test("nodo bot solo en chat privado y solo si se pide", () => {
  registrarConstructorBiz(null);
  const privado = nodosInteractivos("5215512345678@s.whatsapp.net", { contenido: interactivo });
  assert.equal(privado.filter((n) => n.tag === "bot").length, 1);

  const grupo = nodosInteractivos("120363000000000000@g.us", { contenido: interactivo });
  assert.equal(grupo.filter((n) => n.tag === "bot").length, 0);

  const sinIa = nodosInteractivos("5215512345678@s.whatsapp.net", { ai: false, contenido: interactivo });
  assert.equal(sinIa.filter((n) => n.tag === "bot").length, 0);
});
