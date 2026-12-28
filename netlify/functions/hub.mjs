import { getStore } from "@netlify/blobs";

import { handle } from "../lib/hub.mjs";

export default async (request) => {
  const store = getStore({ name: "hub", consistency: "strong" });
  if (request.method === "GET") {
    const id = new URL(request.url).searchParams.get("img") ?? "";
    const image = /^[a-f0-9]{24}$/.test(id) && (await store.get(`img/${id}`, { type: "json" }));
    if (!image) return new Response("Not found", { status: 404 });
    return new Response(Buffer.from(image.data, "base64"), {
      headers: { "content-type": image.type, "x-content-type-options": "nosniff" },
    });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const { status, body } = await handle(input, store, process.env);
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
};
