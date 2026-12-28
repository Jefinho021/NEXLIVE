const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const recentRequests = new Map<string, number>();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Método não permitido." }, { status: 405, headers: corsHeaders });

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return Response.json({ error: "NEX AI ainda não foi configurada no servidor (OPENAI_API_KEY)." }, { status: 503, headers: corsHeaders });

  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const last = recentRequests.get(clientIp) || 0;
  if (now - last < 5000) return Response.json({ error: "Aguarde alguns segundos antes de perguntar novamente." }, { status: 429, headers: corsHeaders });
  recentRequests.set(clientIp, now);

  try {
    const body = await req.json();
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 1200) : "";
    if (!message) return Response.json({ error: "Escreva uma pergunta." }, { status: 400, headers: corsHeaders });

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini",
        temperature: 0.6,
        max_tokens: 500,
        messages: [
          { role: "system", content: "Você é a NEX AI, copiloto do NEXLIVE, um estúdio de transmissão inspirado no OBS para criadores. Responda em português brasileiro, de forma clara, prática e curta. Ajude com configuração de live, áudio, vídeo, cenas, títulos e solução de problemas. Nunca peça senhas, chaves RTMP, códigos de autenticação ou dados bancários. Não afirme que uma transmissão, gravação ou integração funciona sem confirmação. Se o usuário relatar falha técnica, dê passos seguros e objetivos." },
          { role: "user", content: message }
        ]
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("OpenAI API error", response.status, result?.error?.message);
      return Response.json({ error: "A NEX AI não conseguiu responder agora. Verifique a configuração do serviço." }, { status: 502, headers: corsHeaders });
    }
    const reply = result.choices?.[0]?.message?.content?.trim();
    if (!reply) return Response.json({ error: "A IA não retornou uma resposta." }, { status: 502, headers: corsHeaders });
    return Response.json({ reply }, { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("NEX AI error", error);
    return Response.json({ error: "Erro interno ao consultar a NEX AI." }, { status: 500, headers: corsHeaders });
  }
});
