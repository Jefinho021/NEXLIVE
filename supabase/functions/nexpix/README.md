# NEXPIX — integração Pagnovo Sandbox

Esta integração é **somente de teste**. Rejeita chaves que não começam com `sk_test_`. Não cria saques, não abre subcontas, não transfere valores e não credita dinheiro no app.

## Configurar

1. Ative o Sandbox e Subcontas no painel Pagnovo. Crie e aprove uma subconta com dados de teste.
2. Gere uma chave de teste com acesso a `viewSubAccount` e `createTransaction` (e permissão para buscar transações, se exigida pela configuração da conta). Não use chave de produção nem permissão de saque.
3. No Supabase, adicione estes **Secrets** de Edge Functions, diretamente no painel, nunca no GitHub, APK ou chat:
   - `PAGNOVO_TEST_SECRET`: chave de API de teste.
   - `PAGNOVO_TEST_SELLERS`: objeto JSON, mapeando o UUID autenticado do usuário NEXLIVE ao UUID da subconta **sandbox** correspondente, por exemplo `{"<uuid-user>":"<uuid-subconta-teste>"}`. Use IDs reais de teste.
   - `PAGNOVO_TEST_PAYER`: objeto JSON de comprador fictício aceito no Sandbox: `{"name":"Comprador de Teste","email":"teste@example.com","cpf":"<cpf de teste válido>","phone":"<telefone fictício de teste>"}`. Não use CPF ou telefone de uma pessoa real.
4. Publique a função `nexpix` no projeto Supabase. O JWT é validado no servidor mediante consulta a Supabase Auth, mesmo com a verificação do gateway desabilitada.
5. Entre no NEXLIVE com a conta vinculada, abra NEXPIX, verifique a integração e gere uma cobrança de teste de R$ 2,50. Copie o BR Code ou confira o QR. **Não pague com dinheiro real.** Use o simulador Pagnovo Sandbox e consulte a cobrança e o saldo pelo app.
6. Teste retorno aprovado, recusado e estornado no painel. O saldo exibido é consultado no Pagnovo, não calculado pelo cliente. Não há integração de webhook nesta fase: a consulta é sob demanda.

## Diagnóstico de indisponibilidade do Pix

O teste de 28/12/2026 comprovou que a subconta estava `APPROVED`, mas a Pagnovo recusou uma cobrança de R$ 2,50 fictícios com HTTP 400 e indicou indisponibilidade de Pix para a conta e contato com suporte. A função identifica essa recusa e mostra o identificador de diagnóstico `x-trace-id` sem expor dados do pagador nem a chave. Uma subconta aprovada e saldo consultável não garantem a disponibilidade do Pix. Não tente contornar o bloqueio usando outra conta ou chave de produção.

## Antes de liberar dinheiro real

- A nova regra comercial é 2% sobre todas as doações. Para validar no Sandbox, configure a taxa PIX percentual de 2% na subconta de teste ou taxa padrão (sem adicionar valor fixo). A tarifa total do vendedor e a margem efetiva da plataforma são distintas: em produção o custo contratado do Pagnovo é deduzido da taxa, e pode impor um mínimo. Confirme os custos e o percentual efetivo antes de habilitar dinheiro real. Não troque taxas por transação.
- Confirme os custos e modelo de subconta. Cadastro de vendedores, verificação de identidade e consentimento devem seguir o provedor. Na modalidade documentada, saque é limitado ao CPF/CNPJ do titular cadastrado como chave Pix no banco.
- Implemente checkout público próprio autenticado no servidor e faça validação antifraude, limites, idempotência persistente, webhooks V2 assinados, conciliação por API, reversões e monitoramento. Não reutilize o código de Sandbox como produção.
- Separe chaves de leitura, cobrança e saque. Saque exige autorização própria, restrição de IP e confirmação das condições do provedor. Não ative saques antes da validação.

Referências oficiais: https://portal.pagnovo.com/docs/sub-accounts e https://portal.pagnovo.com/docs/api-payments-guide .
