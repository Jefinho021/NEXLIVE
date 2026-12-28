import QRCode from "npm:qrcode@1.5.4";

// Sandbox only. The Pagnovo account key and seller mapping never reach the APK.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const amountValid = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 100 && value <= 10000;
const cents = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) ? value : null;
const configuredJson = (name: string) => {
  try { return JSON.parse(Deno.env.get(name) || "null"); }
  catch { throw new HttpError(503, "Configuração de teste inválida no servidor."); }
};
async function authenticate(req: Request) {
  const token = req.headers.get("authorization") || "";
  if (!/^Bearer [A-Za-z0-9._-]+$/.test(token)) throw new HttpError(401, "Entre na sua conta NEXLIVE.");
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/+$/, "");
  const key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) throw new HttpError(503, "Autenticação do servidor indisponível.");
  const response = await fetch(url + "/auth/v1/user", {
    headers: { authorization: token, apikey: key }, signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new HttpError(401, "Sessão inválida. Entre novamente.");
  const user = await response.json();
  if (typeof user.id !== "string" || !uuid.test(user.id)) throw new HttpError(401, "Sessão inválida.");
  return user.id as string;
}
function sandboxConfig(userId: string) {
  const key = Deno.env.get("PAGNOVO_TEST_SECRET") || "";
  if (!key.startsWith("sk_test_") || key.length < 12) throw new HttpError(503, "Pagnovo Sandbox ainda não configurado.");
  const map = configuredJson("PAGNOVO_TEST_SELLERS");
  const subAccountId = map && Object.hasOwn(map, userId) ? map[userId] : null;
  if (typeof subAccountId !== "string" || !uuid.test(subAccountId)) throw new HttpError(403, "Sua conta ainda não tem subconta Pagnovo de teste vinculada.");
  return { key, subAccountId };
}
async function provider(key: string, path: string, body?: Record<string, unknown>) {
  const response = await fetch("https://api.pagnovo.com" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Basic " + btoa("secret:" + key), "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  const data = await response.json().catch(() => null);
  if (response.status === 404) throw new HttpError(404, "Registro de teste não encontrado.");
  if (!response.ok || !data || typeof data !== "object") {
    const detail = data?.code;
    const phase = body ? "criação" : path.includes("/balance") ? "saldo" : "consulta";
    // Identify validation fields without returning provider messages, credentials or personal data.
    const indicators = [data?.message, data?.errors, data?.code, data?.error, data?.details, data?.detail].map(item => JSON.stringify(item) || "").join(" ").toLowerCase();
    const fields = [
      ["cpf", /cpf|responsibledocument|documento|document/],
      ["e-mail", /email|e-mail/],
      ["telefone", /phone|telefone/],
      ["valor", /amount|valor/],
      ["subconta", /sub.?account|subconta/],
      ["referência", /externalid|external_id/],
    ].filter(([, pattern]) => (pattern as RegExp).test(indicators)).map(([label]) => label);
    console.warn("NEXPIX_SANDBOX_PROVIDER", JSON.stringify({ phase, status: response.status, fields }));
    if (detail === "SUB_ACCOUNT_NOT_APPROVED") throw new HttpError(409, "A subconta de teste ainda não foi aprovada.");
    if (detail === "SUB_ACCOUNTS_NOT_ENABLED") throw new HttpError(409, "Ative Subcontas no ambiente de teste Pagnovo.");
    if (response.status === 401 || response.status === 403) throw new HttpError(503, "Verifique as permissões da chave de teste no Pagnovo.");
    if (response.status === 400 || response.status === 422) {
      throw new HttpError(400, "Pagnovo recusou a " + phase + " de teste (HTTP " + response.status + ")." + (fields.length ? " Verifique: " + fields.join(", ") + "." : " Verifique os dados do teste no painel."));
    }
    if (response.status === 409) throw new HttpError(409, "Pagnovo informou conflito na " + phase + " (409). Consulte a cobrança antes de repetir.");
    if (response.status === 429) throw new HttpError(429, "Pagnovo limitou as solicitações. Aguarde e consulte antes de repetir.");
    throw new HttpError(502, "Pagnovo não confirmou a " + phase + " de teste (HTTP " + response.status + "). Consulte novamente antes de criar outra.");
  }
  return data;
}
async function safeTransaction(data: Record<string, unknown>, requestId: string, subAccountId: string, expected?: number) {
  const externalId = "nex-test-" + requestId;
  if (data.externalId !== externalId || data.currency !== "BRL" || data.method !== "PIX" ||
      !amountValid(data.amount) || (expected !== undefined && data.amount !== expected) ||
      (data.subAccountId !== undefined && data.subAccountId !== subAccountId)) {
    throw new HttpError(502, "O retorno da cobrança não corresponde ao teste solicitado.");
  }
  const pixCode = typeof data.pixCode === "string" && data.pixCode.length <= 4096 ? data.pixCode : "";
  const status = typeof data.status === "string" ? data.status.slice(0, 60) : "UNKNOWN";
  let qrImage = "";
  if (pixCode && status === "PENDING") {
    // Render the provider's actual BR Code; never fabricate a payment QR.
    try { qrImage = await QRCode.toDataURL(pixCode, { width: 320, margin: 4, errorCorrectionLevel: "M" }); }
    catch { /* copia e cola remains available */ }
  }
  return {
    requestId, status, amount: data.amount, pixCode: status === "PENDING" ? pixCode : "", qrImage,
    costFee: cents(data.costFee), platformMargin: cents(data.platformMargin),
    expiresAt: typeof data.expiresAt === "string" ? data.expiresAt : null,
  };
}
const inflight = new Set<string>();
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Método inválido." }, 405);
  try {
    const userId = await authenticate(req);
    const { key, subAccountId } = sandboxConfig(userId);
    const raw = await req.text();
    if (raw.length > 4096) throw new HttpError(400, "Solicitação inválida.");
    let body;
    try { body = JSON.parse(raw); } catch { throw new HttpError(400, "Solicitação inválida."); }
    if (!body || typeof body !== "object") throw new HttpError(400, "Solicitação inválida.");
    if (body.action === "balance") {
      const data = await provider(key, "/v2/sub-accounts/" + subAccountId + "/balance");
      if (data.id !== subAccountId || data.currency !== "BRL" || cents(data.available) === null || cents(data.pending) === null) throw new HttpError(502, "Resposta de saldo inválida.");
      return json({ environment: "SANDBOX", available: data.available, pending: data.pending, blocked: cents(data.blocked), reserve: cents(data.reserve) });
    }
    if (body.action !== "create" && body.action !== "status") throw new HttpError(400, "Ação indisponível. Saque e produção estão bloqueados.");
    const requestId = typeof body.requestId === "string" ? body.requestId : "";
    if (!uuid.test(requestId)) throw new HttpError(400, "Identificador de teste inválido.");
    const externalId = "nex-test-" + requestId;
    const path = "/transactions/" + encodeURIComponent(externalId) + "?searchBy=externalId&subAccountId=" + encodeURIComponent(subAccountId);
    if (body.action === "status") {
      const result = await provider(key, path);
      return json({ environment: "SANDBOX", transaction: await safeTransaction(result, requestId, subAccountId) });
    }
    const amount = body.amount;
    if (!amountValid(amount)) throw new HttpError(400, "Use um valor de teste entre R$ 1 e R$ 100.");
    const lock = subAccountId + ":" + requestId;
    if (inflight.has(lock)) throw new HttpError(409, "Teste em processamento. Consulte o status.");
    inflight.add(lock);
    try {
      // Reuse a previously created test transaction. Do not retry POST automatically.
      let result;
      try { result = await provider(key, path); }
      catch (e) { if (!(e instanceof HttpError) || e.status !== 404) throw e; }
      if (!result) {
        const payer = configuredJson("PAGNOVO_TEST_PAYER");
        if (!payer || typeof payer.name !== "string" || typeof payer.email !== "string" ||
            !/^\d{11}$/.test(String(payer.cpf)) || !/^\d{10,13}$/.test(String(payer.phone))) {
          throw new HttpError(503, "Configure os dados fictícios do comprador de teste no servidor.");
        }
        // Migrate only the exact legacy synthetic payer to its valid check digits.
        // sandboxConfig has already rejected any non-test provider key.
        const payerCpf = String(payer.cpf) === "12345678901" &&
          payer.email === "teste@example.com" && payer.name === "Comprador Teste"
          ? "12345678909" : String(payer.cpf);
        const cpfDigit = (prefix: string) => {
          const total = [...prefix].reduce((sum, digit, i) => sum + Number(digit) * (prefix.length + 1 - i), 0);
          return (total * 10 % 11) % 10;
        };
        if (/^(\d)\1{10}$/.test(payerCpf) || cpfDigit(payerCpf.slice(0, 9)) !== Number(payerCpf[9]) ||
            cpfDigit(payerCpf.slice(0, 10)) !== Number(payerCpf[10])) {
          throw new HttpError(503, "Os dados fictícios do comprador precisam de um CPF de teste com dígitos verificadores válidos.");
        }
        result = await provider(key, "/transactions/v2/purchase", {
          subAccountId, name: payer.name, email: payer.email, cpf: payerCpf, phone: String(payer.phone),
          amount, currency: "BRL", paymentMethod: "PIX", description: "NEXPIX - TESTE SEM VALOR REAL",
          responsibleDocument: payerCpf, responsibleExternalId: "nexpix-sandbox-buyer", externalId,
          restrictPayerDocument: true,
        });
      }
      return json({ environment: "SANDBOX", transaction: await safeTransaction(result, requestId, subAccountId, amount) });
    } finally { inflight.delete(lock); }
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    return json({ error: "Serviço de teste indisponível. Consulte novamente antes de criar outra cobrança." }, 502);
  }
});
