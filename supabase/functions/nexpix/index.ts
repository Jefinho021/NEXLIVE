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
  constructor(public status: number, message: string, public code: string | null = null, public traceId: string | null = null) { super(message); }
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
async function provider(key: string, path: string, body?: Record<string, unknown>, method: "GET" | "POST" | "PATCH" = body ? "POST" : "GET") {
  const response = await fetch("https://api.pagnovo.com" + path, {
    method,
    headers: { Authorization: "Basic " + btoa("secret:" + key), "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  const raw = await response.text();
  let data: any = null; try { data = JSON.parse(raw); } catch { /* provider can return non-JSON errors */ }
  const trace = response.headers.get("x-trace-id") || "";
  const traceId = /^[a-z0-9-]{6,80}$/i.test(trace) ? trace : null;
  const suffix = traceId ? " Protocolo Pagnovo: " + traceId + "." : "";
  if (response.status === 404) throw new HttpError(404, "Registro de teste não encontrado.");
  if (!response.ok || !data || typeof data !== "object") {
    const detail = typeof data?.code === "string" && /^[A-Z_]{3,60}$/.test(data.code) ? data.code : null;
    const phase = method === "PATCH" ? "configuração" : body ? "criação" : path.includes("/balance") ? "saldo" : "consulta";
    // Identify validation fields without returning provider messages, credentials or personal data.
    const indicators = [data?.message, data?.errors, data?.code, data?.error, data?.details, data?.detail, typeof data === "string" ? data : null, data === null ? raw.slice(0,4000) : null].map(item => JSON.stringify(item) || "").join(" ").toLowerCase();
    const pixUnavailable = /pix/.test(indicators) && /indispon[ií]vel|not available|unavailable|not enabled|disabled|n[aã]o habilitad/.test(indicators) && /conta|account|suporte|support/.test(indicators);
    const fields = [
      ["cpf", /cpf|responsibledocument|documento|document/],
      ["e-mail", /email|e-mail/],
      ["telefone", /phone|telefone/],
      ["valor", /amount|valor/],
      ["subconta", /sub.?account|subconta/],
      ["referência", /externalid|external_id/],
      ["método de pagamento", /paymentmethod|payment method|pix|método de pagamento/],
      ["limite", /limit|limite/],
    ].filter(([, pattern]) => (pattern as RegExp).test(indicators)).map(([label]) => label);
    console.warn("NEXPIX_SANDBOX_PROVIDER", JSON.stringify({ phase, status: response.status, code: detail, fields, traceId, pixUnavailable }));
    if (pixUnavailable) throw new HttpError(409, "A Pagnovo informou que o Pix está indisponível para esta conta. Solicite a habilitação do Pix Sandbox ao suporte da Pagnovo." + suffix, "PIX_UNAVAILABLE", traceId);
    if (detail === "SUB_ACCOUNT_NOT_APPROVED") throw new HttpError(409, "A subconta de teste ainda não foi aprovada." + suffix, detail, traceId);
    if (detail === "SUB_ACCOUNTS_NOT_ENABLED") throw new HttpError(409, "Ative Subcontas no ambiente de teste Pagnovo." + suffix, detail, traceId);
    if (response.status === 401 || response.status === 403) throw new HttpError(503, "Verifique as permissões da chave de teste no Pagnovo." + suffix, detail, traceId);
    if (response.status === 400 || response.status === 422) {
      throw new HttpError(400, "Pagnovo recusou a " + phase + " de teste (HTTP " + response.status + ")." + (fields.length ? " Verifique: " + fields.join(", ") + "." : " Verifique os dados do teste no painel.") + suffix, detail || "PROVIDER_VALIDATION", traceId);
    }
    if (response.status === 409) throw new HttpError(409, "Pagnovo informou conflito na " + phase + " (409). Consulte a cobrança antes de repetir." + suffix, detail || "CONFLICT", traceId);
    if (response.status === 429) throw new HttpError(429, "Pagnovo limitou as solicitações. Aguarde e consulte antes de repetir.");
    throw new HttpError(502, "Pagnovo não confirmou a " + phase + " de teste (HTTP " + response.status + "). Consulte novamente antes de criar outra." + suffix, detail, traceId);
  }
  return data;
}
async function sellerStatus(key: string, subAccountId: string) {
  const seller = await provider(key, "/v2/sub-accounts/" + subAccountId);
  if (seller.id !== subAccountId || !["PENDING","IN_REVIEW","APPROVED","REJECTED","BLOCKED"].includes(seller.status)) throw new HttpError(502,"Resposta de cadastro inválida.");
  const pix = seller.fees?.PIX;
  const pixFee = pix && typeof pix.percent === "number" && Number.isFinite(pix.percent) &&
    pix.percent >= 0 && pix.percent <= 100 && cents(pix.fixedAmount) !== null && pix.fixedAmount >= 0
    ? { percent: pix.percent, fixedAmount: pix.fixedAmount } : null;
  return {status:seller.status,missingCount:Array.isArray(seller.missing) ? seller.missing.length : null,pixFee};
}
const statusCode = (value: unknown) => typeof value === "string" && /^[A-Z_]{1,40}$/.test(value) ? value : "UNKNOWN";
const safeDate = (value: unknown) => typeof value === "string" && value.length < 40 && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
function safePage(data: any, page: number, kind: "statement" | "transactions") {
  if (!Array.isArray(data?.result) || data.result.length > 20 ||
      !Number.isSafeInteger(data.totalCount) || data.totalCount < 0 || data.page !== page || data.limit !== 20) {
    throw new HttpError(502, "Resposta do histórico inválida.");
  }
  const entries = data.result.map((row: any) => {
    if (!row || cents(row.amount) === null) throw new HttpError(502, "Lançamento de teste inválido.");
    if (kind === "statement") return {
      amount: row.amount, fee: cents(row.fee), balanceAfter: cents(row.balanceAfter),
      operationType: statusCode(row.operationType), balanceType: statusCode(row.balanceType), createdAt: safeDate(row.createdAt)
    };
    const reference = typeof row.externalId === "string" && row.externalId.startsWith("nex-test-") ? row.externalId.slice(9) : "";
    return {
      amount: row.amount, amountSeller: cents(row.amountSeller), costFee: cents(row.costFee),
      platformMargin: cents(row.platformMargin), status: statusCode(row.status), method: statusCode(row.method),
      createdAt: safeDate(row.createdAt), requestId: uuid.test(reference) ? reference : null
    };
  });
  return {entries,page,totalCount:data.totalCount,hasMore:(page+1)*20<data.totalCount};

}
async function safeTransaction(data: Record<string, unknown>, requestId: string, subAccountId: string, expected?: number) {
  const externalId = "nex-test-" + requestId;
  if (data.externalId !== externalId || data.currency !== "BRL" || data.method !== "PIX" ||
      !amountValid(data.amount) || (expected !== undefined && data.amount !== expected) ||
      (data.subAccountId !== undefined && data.subAccountId !== subAccountId)) {
    throw new HttpError(502, "O retorno da cobrança não corresponde ao teste solicitado.");
  }
  const pixCode = typeof data.pixCode === "string" && data.pixCode.length <= 4096 ? data.pixCode : "";
  const status = statusCode(data.status);
  let qrImage = "";
  if (pixCode && status === "PENDING") {
    // Render the provider's actual BR Code; never fabricate a payment QR.
    try { qrImage = await QRCode.toDataURL(pixCode, { width: 320, margin: 4, errorCorrectionLevel: "M" }); }
    catch { /* copia e cola remains available */ }
  }
  return {
    requestId, status, amount: data.amount, pixCode: status === "PENDING" ? pixCode : "", qrImage,
    amountSeller: cents(data.amountSeller), costFee: cents(data.costFee), platformMargin: cents(data.platformMargin),
    expiresAt: safeDate(data.expiresAt),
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
    if (body.action === "diagnose") {
      const seller = await sellerStatus(key, subAccountId);
      return json({environment:"SANDBOX", sellerStatus:seller.status, missingCount:seller.missingCount, pixFee:seller.pixFee, pixAvailability:"UNVERIFIED"});
    }
    if (body.action === "applyTestFee") {
      // The rate and account are exclusively server-controlled. Sandbox keys only.
      const result = await provider(key, "/v2/sub-accounts/" + subAccountId + "/fees", {PIX:{percent:2,fixedAmount:0}}, "PATCH");
      if (result.id !== subAccountId || result.fees?.PIX?.percent !== 2 || result.fees?.PIX?.fixedAmount !== 0) {
        throw new HttpError(502, "Pagnovo não confirmou a taxa de 2%. Consulte antes de repetir.");
      }
      return json({environment:"SANDBOX",pixFee:{percent:2,fixedAmount:0}});
    }
    if (body.action === "balance") {
      const data = await provider(key, "/v2/sub-accounts/" + subAccountId + "/balance");
      if (data.id !== subAccountId || data.currency !== "BRL" || cents(data.available) === null || cents(data.pending) === null) throw new HttpError(502, "Resposta de saldo inválida.");
      return json({ environment: "SANDBOX", available: data.available, pending: data.pending, blocked: cents(data.blocked), reserve: cents(data.reserve) });
    }
    if (body.action === "statement" || body.action === "transactions") {
      const page = body.page ?? 0;
      if (!Number.isInteger(page) || page < 0 || page > 1000) throw new HttpError(400, "Página inválida.");
      const kind = body.action;
      const data = await provider(key, "/v2/sub-accounts/" + subAccountId + "/" + kind + "?page=" + page + "&limit=20");
      return json({environment:"SANDBOX", ...safePage(data,page,kind)});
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
        const seller = await sellerStatus(key, subAccountId);
        if(seller.status !== "APPROVED") throw new HttpError(409,"A subconta precisa estar aprovada para criar um Pix de teste.", "SUB_ACCOUNT_NOT_APPROVED");
        const payer = configuredJson("PAGNOVO_TEST_PAYER");
        if (!payer || typeof payer.name !== "string" || typeof payer.email !== "string" ||
            !/^\d{11}$/.test(String(payer.cpf)) || !/^\d{8,12}$/.test(String(payer.phone))) {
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
          subAccountId, name: payer.name.trim(), email: payer.email.trim(), cpf: payerCpf, phone: String(payer.phone),
          amount, currency: "BRL", paymentMethod: "PIX", description: "NEXPIX - TESTE SEM VALOR REAL",
          responsibleDocument: payerCpf, responsibleExternalId: userId, externalId,
        });
      }
      return json({ environment: "SANDBOX", transaction: await safeTransaction(result, requestId, subAccountId, amount) });
    } finally { inflight.delete(lock); }
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message, code: error.code, traceId: error.traceId }, error.status);
    return json({ error: "Serviço de teste indisponível. Consulte novamente antes de criar outra cobrança." }, 502);
  }
});
