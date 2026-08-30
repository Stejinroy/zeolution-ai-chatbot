/* ============================================================
   ZEOLUTION — AI Chat Interface
   Frontend Controller
   ============================================================ */


/* ============================================================
   ELEMENTS
   ============================================================ */

const log = document.getElementById("log");
const form = document.getElementById("composer");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");

const themeToggle = document.getElementById("themeToggle");
const mobileThemeToggle = document.getElementById("mobileThemeToggle");

const newChatBtn = document.getElementById("newChat");
const clearChatBtn = document.getElementById("clearChat");

const menuButton = document.getElementById("menuButton");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");

const welcome = document.getElementById("welcome");

const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");


/* ============================================================
   CONVERSATION HISTORY
   ============================================================ */

/*
   Gemini does not automatically remember previous requests.

   We therefore keep the conversation in this array and send
   the complete history to Flask every time.
*/

let history = [];


/* ============================================================
   THEME
   ============================================================ */

function applyTheme(theme) {

  if (theme === "dark") {
    document.body.classList.add("dark");
  } else {
    document.body.classList.remove("dark");
  }

  localStorage.setItem("zeolution-theme", theme);
}


/*
   Load saved theme.

   If the user has never selected a theme, use the device
   preference.
*/

function loadTheme() {

  const savedTheme = localStorage.getItem("zeolution-theme");

  if (savedTheme) {
    applyTheme(savedTheme);
    return;
  }

  const prefersDark =
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  applyTheme(prefersDark ? "dark" : "light");
}


/*
   Toggle between light and dark.
*/

function toggleTheme() {

  const isDark =
    document.body.classList.contains("dark");

  applyTheme(isDark ? "light" : "dark");
}


if (themeToggle) {
  themeToggle.addEventListener("click", toggleTheme);
}

if (mobileThemeToggle) {
  mobileThemeToggle.addEventListener("click", toggleTheme);
}

loadTheme();


/* ============================================================
   MOBILE SIDEBAR
   ============================================================ */

function openSidebar() {

  if (!sidebar) return;

  sidebar.classList.add("open");

  if (sidebarOverlay) {
    sidebarOverlay.classList.add("active");
  }

  if (sidebarOverlay) {
    sidebarOverlay.setAttribute("aria-hidden", "false");
  }
}


function closeSidebar() {

  if (!sidebar) return;

  sidebar.classList.remove("open");

  if (sidebarOverlay) {
    sidebarOverlay.classList.remove("active");
  }

  if (sidebarOverlay) {
    sidebarOverlay.setAttribute("aria-hidden", "true");
  }
}


if (menuButton) {
  menuButton.addEventListener("click", openSidebar);
}


if (sidebarOverlay) {
  sidebarOverlay.addEventListener("click", closeSidebar);
}


/* ============================================================
   MESSAGE CREATION
   ============================================================ */

function addLine(role, text) {

  const line = document.createElement("div");

  line.className = `line ${role}`;


  const body = document.createElement("div");

  body.className = "text";

  body.textContent = text;


  line.appendChild(body);

  log.appendChild(line);


  scrollToBottom();


  return line;
}


/* ============================================================
   THINKING INDICATOR
   ============================================================ */

function addThinkingLine() {

  const line = document.createElement("div");

  line.className = "line bot pending";


  const body = document.createElement("div");

  body.className = "text";


  body.innerHTML = `
        <span class="thinking">
            <span></span>
            <span></span>
            <span></span>
        </span>
    `;


  line.appendChild(body);

  log.appendChild(line);


  scrollToBottom();


  return line;
}


/* ============================================================
   SCROLLING
   ============================================================ */

function scrollToBottom() {

  requestAnimationFrame(() => {

    log.scrollTo({
      top: log.scrollHeight,
      behavior: "smooth"
    });

  });
}


/* ============================================================
   SHOW / HIDE WELCOME SCREEN
   ============================================================ */

function updateWelcome() {

  if (!welcome) return;

  const hasMessages =
    log.querySelector(".line.user") ||
    log.querySelector(".line.bot");

  if (hasMessages) {

    welcome.style.display = "none";

  } else {

    welcome.style.display = "";
  }
}


/* ============================================================
   SEND MESSAGE
   ============================================================ */

async function sendMessage(message) {

  message = message.trim();

  if (!message) return;


  /* -------------------------
     Add user message
     ------------------------- */

  addLine("user", message);

  history.push({
    role: "user",
    text: message
  });


  /* -------------------------
     Hide welcome
     ------------------------- */

  updateWelcome();


  /* -------------------------
     Disable input
     ------------------------- */

  input.value = "";

  resizeInput();

  input.disabled = true;

  sendBtn.disabled = true;


  /* -------------------------
     Show thinking
     ------------------------- */

  const pending = addThinkingLine();


  /* -------------------------
     Update status
     ------------------------- */

  setStatus("thinking");


  try {

    const res = await fetch("/chat", {

      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        history: history
      })

    });


    /*
       Try to read JSON safely.
    */

    let data;

    try {

      data = await res.json();

    } catch {

      data = {
        error: "The server returned an invalid response."
      };

    }


    /* -------------------------
       Remove thinking state
       ------------------------- */

    pending.classList.remove("pending");


    /* -------------------------
       Handle server error
       ------------------------- */

    if (!res.ok || data.error) {

      pending.classList.add("error");

      pending.querySelector(".text").textContent =
        data.error || "Something went wrong.";

      setStatus("error");

    } else {

      /* -------------------------
         Successful response
         ------------------------- */

      const reply =
        data.reply || "I couldn't generate a response.";


      pending.querySelector(".text").textContent =
        reply;


      history.push({
        role: "bot",
        text: reply
      });


      setStatus("connected");


      /*
         Add copy button to AI response.
      */

      addCopyButton(pending);


      scrollToBottom();
    }


  } catch (err) {

    /*
       Network / connection error.
    */

    pending.classList.remove("pending");

    pending.classList.add("error");


    pending.querySelector(".text").textContent =
      `Network error: ${err.message}`;


    setStatus("error");

  } finally {

    input.disabled = false;

    sendBtn.disabled = false;

    input.focus();

  }
}


/* ============================================================
   FORM SUBMISSION
   ============================================================ */

form.addEventListener("submit", function (e) {

  e.preventDefault();

  const message = input.value.trim();

  if (!message) return;

  sendMessage(message);

});


/* ============================================================
   ENTER TO SEND
   ============================================================ */

input.addEventListener("keydown", function (e) {

  /*
     Enter sends the message.

     Shift + Enter creates a new line.
  */

  if (e.key === "Enter" && !e.shiftKey) {

    e.preventDefault();

    form.requestSubmit();

  }

});


/* ============================================================
   AUTO-GROW TEXTAREA
   ============================================================ */

function resizeInput() {

  input.style.height = "auto";

  input.style.height =
    Math.min(input.scrollHeight, 140) + "px";
}


input.addEventListener("input", resizeInput);


/* ============================================================
   SUGGESTED PROMPTS
   ============================================================ */

const suggestions =
  document.querySelectorAll(".suggestion");


suggestions.forEach(function (button) {

  button.addEventListener("click", function () {

    const prompt =
      button.dataset.prompt;

    if (!prompt) return;


    input.value = prompt;

    resizeInput();

    input.focus();


    /*
       Automatically send the selected suggestion.
    */

    sendMessage(prompt);

  });

});


/* ============================================================
   NEW CONVERSATION
   ============================================================ */

function startNewChat() {

  /*
     Clear conversation history.
  */

  history = [];


  /*
     Remove all generated messages.
  */

  const messages =
    log.querySelectorAll(".line");

  messages.forEach(function (message) {

    message.remove();

  });


  /*
     Show welcome screen again.
  */

  if (welcome) {
    welcome.style.display = "";
  }


  /*
     Reset input.
  */

  input.value = "";

  resizeInput();


  /*
     Reset status.
  */

  setStatus("connected");


  /*
     Close mobile sidebar.
  */

  closeSidebar();


  /*
     Focus input.
  */

  input.focus();

}


/* ============================================================
   NEW CHAT BUTTON
   ============================================================ */

if (newChatBtn) {

  newChatBtn.addEventListener(
    "click",
    startNewChat
  );

}


/* ============================================================
   CLEAR CONVERSATION
   ============================================================ */

if (clearChatBtn) {

  clearChatBtn.addEventListener(
    "click",
    function () {

      /*
         Ask for confirmation only if there is
         an existing conversation.
      */

      if (history.length > 0) {

        const confirmed =
          window.confirm(
            "Clear this conversation?"
          );

        if (!confirmed) return;
      }


      startNewChat();

    }
  );

}


/* ============================================================
   COPY AI RESPONSE
   ============================================================ */

function addCopyButton(line) {

  /*
     Do not add duplicate buttons.
  */

  if (line.querySelector(".copy-response")) {
    return;
  }


  const textElement =
    line.querySelector(".text");

  if (!textElement) return;


  const text =
    textElement.textContent;


  const button =
    document.createElement("button");


  button.className = "copy-response";

  button.type = "button";

  button.setAttribute(
    "aria-label",
    "Copy response"
  );


  button.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect
                x="8"
                y="8"
                width="11"
                height="11"
                rx="2"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
            />
            <path
                d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
            />
        </svg>
    `;


  button.addEventListener(
    "click",
    async function () {

      try {

        await navigator.clipboard.writeText(text);


        button.classList.add("copied");


        button.innerHTML = `
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path
                            d="M5 12.5L9.5 17L19 7.5"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                `;


        setTimeout(function () {

          button.classList.remove("copied");


          button.innerHTML = `
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <rect
                                x="8"
                                y="8"
                                width="11"
                                height="11"
                                rx="2"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.7"
                            />
                            <path
                                d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.7"
                            />
                        </svg>
                    `;

        }, 1500);


      } catch {

        /*
           Clipboard API may not be available
           in some environments.
        */

        console.warn(
          "Unable to copy response."
        );

      }

    }
  );


  line.appendChild(button);
}


/* ============================================================
   CONNECTION STATUS
   ============================================================ */

function setStatus(state) {

  if (!statusDot) return;


  /*
     Connected
  */

  if (state === "connected") {

    statusDot.style.background =
      "var(--success)";

    statusDot.style.boxShadow =
      "0 0 0 4px rgba(32, 164, 107, 0.10)";


    if (statusText) {

      /*
         Keep the model name supplied by Flask.
      */

      statusText.textContent =
        "{{ model_name }}";

    }

    return;
  }


  /*
     Thinking
  */

  if (state === "thinking") {

    statusDot.style.background =
      "var(--accent)";

    statusDot.style.boxShadow =
      "0 0 0 4px var(--accent-soft)";


    if (statusText) {
      statusText.textContent =
        "Generating response...";
    }

    return;
  }


  /*
     Error
  */

  if (state === "error") {

    statusDot.style.background =
      "var(--danger)";

    statusDot.style.boxShadow =
      "0 0 0 4px rgba(217, 75, 75, 0.10)";


    if (statusText) {
      statusText.textContent =
        "Connection error";
    }

  }

}


/* ============================================================
   INITIALIZATION
   ============================================================ */

resizeInput();

updateWelcome();

setStatus("connected");

input.focus();


/* ============================================================
   WINDOW RESIZE
   ============================================================ */

window.addEventListener("resize", function () {

  /*
     Close mobile menu when returning to desktop.
  */

  if (window.innerWidth > 680) {

    closeSidebar();

  }

});