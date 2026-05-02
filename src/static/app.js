document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const authStatus = document.getElementById("auth-status");
  const authForms = document.getElementById("auth-forms");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");
  const registerEmail = document.getElementById("register-email");
  const registerPassword = document.getElementById("register-password");
  const emailInput = document.getElementById("email");

  let currentUser = null;
  let authToken = null;

  function saveAuth(user, token) {
    currentUser = user;
    authToken = token;
    localStorage.setItem("authToken", token);
    localStorage.setItem("authUser", JSON.stringify(user));
    updateAuthDisplay();
  }

  function clearAuth() {
    currentUser = null;
    authToken = null;
    localStorage.removeItem("authToken");
    localStorage.removeItem("authUser");
    updateAuthDisplay();
  }

  function updateAuthDisplay() {
    if (currentUser) {
      authStatus.innerHTML = `
        <p>Signed in as <strong>${currentUser.email}</strong> (<strong>${currentUser.role}</strong>).</p>
        <button id="logout-btn">Log out</button>
      `;
      authForms.style.display = "none";
      emailInput.value = currentUser.email;
      emailInput.disabled = currentUser.role === "student";
      document.getElementById("signup-form").querySelector("button").textContent =
        currentUser.role === "admin" ? "Sign Up Student" : "Sign Up";
      document.getElementById("signup-form").querySelector("button").disabled = false;
      document.getElementById("signup-form").querySelector("button").style.opacity = 1;
      attachLogout();
    } else {
      authStatus.innerHTML = "<p>You are not signed in.</p>";
      authForms.style.display = "grid";
      emailInput.disabled = false;
      document.getElementById("signup-form").querySelector("button").disabled = false;
      document.getElementById("signup-form").querySelector("button").style.opacity = 1;
    }
  }

  function attachLogout() {
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", (event) => {
        event.preventDefault();
        clearAuth();
        fetchActivities();
        showMessage("Successfully logged out.", "success");
      });
    }
  }

  function showMessage(text, type) {
    messageDiv.textContent = text;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");
    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  function getAuthHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return headers;
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        const spotsLeft = details.max_participants - details.participants.length;

        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map((email) => {
                    const showDelete =
                      currentUser &&
                      (currentUser.role === "admin" || currentUser.email === email);
                    return `<li>
                        <span class="participant-email">${email}</span>
                        ${showDelete ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>` : ""}
                      </li>`;
                  })
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    if (!authToken) {
      showMessage("Please log in to unregister a student.", "error");
      return;
    }

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json();
      if (response.ok) {
        showMessage(result.message, "success");
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!authToken) {
      showMessage("Please log in before signing up.", "error");
      return;
    }

    const email = emailInput.value;
    const activity = activitySelect.value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json();
      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();
        if (currentUser) {
          emailInput.value = currentUser.email;
        }
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  async function loginUser(event) {
    event.preventDefault();

    const body = {
      email: loginEmail.value,
      password: loginPassword.value,
    };

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();
      if (response.ok) {
        saveAuth({ email: result.email, role: result.role }, result.token);
        fetchActivities();
        showMessage(`Logged in as ${result.email}`, "success");
        loginForm.reset();
      } else {
        showMessage(result.detail || "Login failed", "error");
      }
    } catch (error) {
      showMessage("Unable to log in. Please try again.", "error");
      console.error("Login error:", error);
    }
  }

  async function registerUser(event) {
    event.preventDefault();

    const body = {
      email: registerEmail.value,
      password: registerPassword.value,
      role: "student",
    };

    try {
      const response = await fetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();
      if (response.ok) {
        showMessage(`Registered ${result.email}. Please log in.`, "success");
        registerForm.reset();
      } else {
        showMessage(result.detail || "Registration failed", "error");
      }
    } catch (error) {
      showMessage("Unable to register. Please try again.", "error");
      console.error("Registration error:", error);
    }
  }

  function restoreAuth() {
    const token = localStorage.getItem("authToken");
    const user = localStorage.getItem("authUser");
    if (token && user) {
      try {
        currentUser = JSON.parse(user);
        authToken = token;
      } catch {
        clearAuth();
      }
    }
    updateAuthDisplay();
  }

  loginForm.addEventListener("submit", loginUser);
  registerForm.addEventListener("submit", registerUser);
  restoreAuth();
  fetchActivities();
});
