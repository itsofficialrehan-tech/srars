// ─── SRAS Auth JS (FINAL FIXED) ───

document.addEventListener('DOMContentLoaded', () => {
  initRoleSelect();
  initForms();
  initPasswordToggle();
  initTabSwitch();
});

async function getSupabaseClientOrThrow() {
  const client = await window.SRAS_SUPABASE_READY;
  if (!client) throw window.SRAS_SUPABASE_INIT_ERROR || new Error('Supabase not connected');
  return client;
}

function initRoleSelect() {
  const cards = document.querySelectorAll('.role-card');
  const roleInput = document.getElementById('selectedRole');
  cards.forEach(card => {
    card.addEventListener('click', () => {
      cards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      if (roleInput) roleInput.value = card.dataset.role;
    });
  });
}

function initForms() {
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');

  // ================= LOGIN =================
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const btn = loginForm.querySelector('.btn-primary');
      btn.innerHTML = 'Logging in...';
      btn.disabled = true;

      const email = document.getElementById('email')?.value || '';
      const password = document.getElementById('password')?.value || '';

      try {
        const client = await getSupabaseClientOrThrow();

        const { data, error } = await client.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        const user = data.user;

        // 🔥 PROFILE FETCH
        let { data: profile, error: profileError } = await client
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        // 🔥 IF PROFILE NOT EXISTS -> CREATE IT
        if (profileError || !profile) {
          console.warn("Profile missing → creating new");

          const normalizedRole = (user.user_metadata?.role || "volunteer").toString().toLowerCase();

          const { error: insertError } = await client
            .from('profiles')
            .insert([
              {
                id: user.id,
                name: user.user_metadata?.name || "User",
                role: normalizedRole
              }
            ]);

          if (insertError) {
            console.error(insertError);
            alert("Profile creation failed");
            return;
          }

          // fetch again
          const res = await client
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

          profile = res.data;
        }

        const finalRole = (profile.role || "volunteer").toString().toLowerCase();
        console.log("User Role:", finalRole);

        // SAVE USER
        localStorage.setItem("sras_user", JSON.stringify({
          id: user.id,
          name: profile.name,
          role: finalRole
        }));

        // 🔥 ROLE BASED REDIRECT
        if (finalRole === "ngo") {
          window.location.replace("ngo-dashboard.html");
        } else {
          window.location.replace("dashboard.html");
        }

      } catch (err) {
        console.error(err);
        alert(err.message || "Login failed");
        btn.disabled = false;
        btn.innerHTML = "Login";
      }
    });
  }

  // ================= SIGNUP =================
  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const btn = signupForm.querySelector('.btn-primary');
      btn.innerHTML = 'Creating account...';
      btn.disabled = true;

      const name = document.getElementById('fullname')?.value || '';
      const role = (document.getElementById('selectedRole')?.value || 'volunteer').toString().toLowerCase();
      const email = document.getElementById('email')?.value || '';
      const password = document.getElementById('password')?.value || '';

      try {
        const client = await getSupabaseClientOrThrow();

        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: {
              name: name,
              role: role
            }
          }
        });

        if (error) throw error;

        const user = data.user;

        // 🔥 INSERT PROFILE
        if (user) {
          const { error: profileError } = await client
            .from('profiles')
            .insert([
              {
                id: user.id,
                name: name,
                role: role
              }
            ]);

          if (profileError) {
            console.error("Profile insert error:", profileError);
          }
        }

        alert("Signup successful! Now login.");
        window.location.href = "login.html";

      } catch (err) {
        console.error(err);
        alert(err.message || "Signup failed");
        btn.disabled = false;
        btn.innerHTML = "Create Account";
      }
    });
  }
}

function initPasswordToggle() {
  document.querySelectorAll('.toggle-pwd').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  });
}

function initTabSwitch() {
  const tabs = document.querySelectorAll('.auth-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      window.location.href = tab.dataset.href;
    });
  });
}