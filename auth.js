(() => {
  const $ = id => document.getElementById(id);
  const gate = $("authGate");
  if (!gate) return;
  const message = $("authMessage");
  const loginForm = $("loginForm");
  const signupForm = $("signupForm");
  let client = null;
  const config = window.NEXLIVE_AUTH_CONFIG || {};
  const setMessage = (text, error = false) => {
    message.textContent = text;
    message.classList.toggle("error", error);
  };
  function switchMode(mode) {
    const signup = mode === "signup";
    loginForm.hidden = signup;
    signupForm.hidden = !signup;
    $("showLogin").classList.toggle("active", !signup);
    $("showSignup").classList.toggle("active", signup);
    $("authTitle").textContent = signup ? "Crie sua conta." : "Entre na sua comunidade.";
    setMessage(signup ? "Crie seu perfil para acessar o NEXLIVE." : "Entre com seu e-mail e senha.");
  }
  $("showLogin").addEventListener("click", () => switchMode("login"));
  $("showSignup").addEventListener("click", () => switchMode("signup"));
  function enterApp(user) {
    gate.hidden = true;loginForm.reset();signupForm.reset();
    window.dispatchEvent(new CustomEvent("nexlive-auth-user", {detail: user?.id || null}));
    document.body.classList.add("nexlive-authenticated");
    const status = document.querySelector(".topbar .status");
    if (status) status.textContent = user?.user_metadata?.display_name || user?.email || "CONECTADO";
    const logout = $("authLogout"); if (logout) logout.hidden = false;
  }
  function friendlyError(error) {
    const text = String(error?.message || "Não foi possível concluir. Tente novamente.");
    if (/invalid login credentials/i.test(text)) return "E-mail ou senha incorretos.";
    if (/user already registered/i.test(text)) return "Este e-mail já possui uma conta. Entre nela.";
    if (/password should be at least/i.test(text)) return "A senha precisa ter pelo menos 8 caracteres.";
    if (/failed to fetch|networkerror|load failed/i.test(text)) return "Sem conexão com o serviço de contas. Verifique a internet e tente novamente.";
    return text;
  }
  if (!window.supabase?.createClient || !config.supabaseUrl || !config.supabaseAnonKey) {
    for(const form of [loginForm,signupForm]){
      form.addEventListener("submit",event=>event.preventDefault());
      form.querySelector("button[type=submit]").disabled=true;
    }
    const retry=document.createElement("button");retry.className="button secondary";retry.type="button";
    retry.textContent="Tentar novamente";retry.onclick=()=>location.reload();message.after(retry);
    setMessage("Falha ao carregar o serviço de contas. Confira a conexão e tente novamente.",true);
    return;
  }
  client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  client.auth.getSession().then(({data,error}) => {
    if (error) setMessage(friendlyError(error), true);
    else if (data?.session?.user) enterApp(data.session.user);
    else setMessage("Entre ou crie sua conta para continuar.");
  }).catch(error => setMessage(friendlyError(error), true));

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;
    const submit = loginForm.querySelector("button[type=submit]");
    submit.disabled = true; setMessage("Verificando sua conta…");
    try {
      const {data,error} = await client.auth.signInWithPassword({email,password});
      if (error) throw error;
      enterApp(data.user);
    } catch(error) { setMessage(friendlyError(error), true); }
    finally { submit.disabled = false; }
  });
  signupForm.addEventListener("submit", async event => {
    event.preventDefault();
    const name = $("signupName").value.trim();
    const email = $("signupEmail").value.trim();
    const password = $("signupPassword").value;
    const confirm = $("signupConfirm").value;
    if (password !== confirm) { setMessage("As senhas não coincidem.", true); return; }
    if (password.length < 8) { setMessage("Use uma senha com pelo menos 8 caracteres.", true); return; }
    const submit = signupForm.querySelector("button[type=submit]");
    submit.disabled = true; setMessage("Criando sua conta com segurança…");
    try {
      const {data,error} = await client.auth.signUp({
        email,password,
        options: { data: { display_name: name } }
      });
      if (error) throw error;
      if (data.session) enterApp(data.user);
      else setMessage("Conta criada! Confira seu e-mail para confirmar o cadastro e depois entre no NEXLIVE.");
    } catch(error) { setMessage(friendlyError(error), true); }
    finally { submit.disabled = false; }
  });
  $("authLogout")?.addEventListener("click", async () => { await window.NEXLIVE_AUTH?.signOut?.(); });
  client.auth.onAuthStateChange((event,session) => {
    if (session?.user && ["SIGNED_IN","TOKEN_REFRESHED"].includes(event)) enterApp(session.user);
    if (event === "SIGNED_OUT") { document.body.classList.remove("nexlive-authenticated"); window.dispatchEvent(new CustomEvent("nexlive-auth-user", {detail:null})); gate.hidden = false; const logout = $("authLogout"); if (logout) logout.hidden = true; switchMode("login"); }
  });
  window.NEXLIVE_AUTH = {
    getCommunityClient: () => client,
    getIdentity: async () => {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      return data?.session ? {userId:data.session.user.id, token:data.session.access_token} : null;
    },
    getAccessToken: async () => {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      return data?.session?.access_token || null;
    },
    signOut: async () => { const {error} = await client.auth.signOut(); if (error) setMessage(friendlyError(error), true); }
  };
})();
