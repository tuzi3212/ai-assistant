const BASE_URL = "https://ark.cn-beijing.volces.com/api/v3/chat/completions";
const MODEL_NAME = "doubao-seed-1-6-251015";

const buildCorsHeaders = (origin, allowedOrigins) => {
  const allowOrigin = allowedOrigins.includes("*") || allowedOrigins.includes(origin)
    ? origin || "*"
    : allowedOrigins[0] || "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const originsEnv = env.ALLOWED_ORIGINS || "*";
    const allowedOrigins = originsEnv.split(",").map(o => o.trim()).filter(Boolean);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) });
    }

    if (url.pathname !== "/ask" || request.method !== "POST") {
      return new Response("Not Found", { status: 404 });
    }

    if (!env.DOUBAO_API_KEY) {
      return new Response(JSON.stringify({ reply: "服务器未配置 DOUBAO_API_KEY" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) },
      });
    }

    let body;
    try {
      body = await request.json();
    } catch (err) {
      return new Response(JSON.stringify({ reply: "请求体必须是 JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) },
      });
    }

    const prompt = (body?.prompt || "").trim();
    if (!prompt) {
      return new Response(JSON.stringify({ reply: "请输入有效的提问内容" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) },
      });
    }

    const payload = {
      model: MODEL_NAME,
      max_completion_tokens: 65535,
      messages: [{ role: "user", content: prompt }],
      reasoning_effort: "medium",
    };

    try {
      const apiRes = await fetch(BASE_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.DOUBAO_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!apiRes.ok) {
        return new Response(JSON.stringify({ reply: `上游返回错误: ${apiRes.status}` }), {
          status: apiRes.status,
          headers: { "Content-Type": "application/json", ...buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) },
        });
      }

      const data = await apiRes.json();
      const reply = data?.choices?.[0]?.message?.content || "AI 返回内容为空";

      return new Response(JSON.stringify({ reply }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) },
      });
    } catch (err) {
      return new Response(JSON.stringify({ reply: `请求失败: ${err.message}` }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...buildCorsHeaders(request.headers.get("Origin"), allowedOrigins) },
      });
    }
  },
};
