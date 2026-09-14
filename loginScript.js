import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, query, where, getDocs, addDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyApp-f5tcN3v7nACEvRNV1jdI1E6iu9bT4",
  authDomain: "generic-clicker-game.firebaseapp.com",
  projectId: "generic-clicker-game",
  storageBucket: "generic-clicker-game.firebasestorage.app",
  messagingSenderId: "43436296491",
  appId: "1:43436296491:web:8c32c9578410806ef51d6e",
  measurementId: "G-S6553DC8PN"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
sessionStorage.removeItem("loggedInUserId");

await signInAnonymously(auth);

// Control of the auth tabs and forms
const authTabs = document.querySelectorAll("[data-auth-tab]");
const authForms = document.querySelectorAll(".auth-form");
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_DURATION = 15 * 60 * 1000;

function showAuthMessage(messageId, message) {
    const messageElement = document.getElementById(messageId);
    messageElement.style.color = "red";
    messageElement.innerHTML = `<i class="fa-solid fa-thumbs-down"></i> ${message}`;
}

function getLoginAttemptKey(username) {
    return `login-attempts:${username.toLowerCase()}`;
}

function getLoginAttemptState(username) {
    try {
        return JSON.parse(localStorage.getItem(getLoginAttemptKey(username))) ?? { attempts: 0, lockedUntil: 0 };
    } catch {
        return { attempts: 0, lockedUntil: 0 };
    }
}

function setLoginAttemptState(username, state) {
    localStorage.setItem(getLoginAttemptKey(username), JSON.stringify(state));
}

function clearLoginAttempts(username) {
    localStorage.removeItem(getLoginAttemptKey(username));
}

function getLockoutMessage(lockedUntil) {
    const minutesRemaining = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60000));
    return `Too many incorrect attempts. Try again in ${minutesRemaining} minute${minutesRemaining === 1 ? "" : "s"}.`;
}

document.querySelectorAll(".password-toggle").forEach((toggle) => {
    toggle.addEventListener("click", () => {
        const passwordInput = toggle.parentElement.querySelector("input");
        const icon = toggle.querySelector("i");
        const isVisible = passwordInput.type === "text";

        passwordInput.type = isVisible ? "password" : "text";
        toggle.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
        toggle.setAttribute("title", isVisible ? "Show password" : "Hide password");
        toggle.setAttribute("aria-pressed", String(!isVisible));
        icon.classList.toggle("fa-eye", isVisible);
        icon.classList.toggle("fa-eye-slash", !isVisible);
    });
});

authForms.forEach((form) => {
    form.addEventListener("submit", async (event) => {
        //Submit form
        event.preventDefault();
        //console.log(`Form submitted: ${form.id}`);

        const username = form.elements.username.value.trim();
        const password = form.elements.password.value;

        try {
            if (form.id === "login-panel") {
                await queryUser(username, password);
                return;
            }

            const confirmedPassword = form.elements["password-confirm"].value;
            await createUser(username, password, confirmedPassword);
        } catch (error) {
            alert(error.message);
        }
    });
});

async function createUser(username, password, confirmedPassword) {
    if (password !== confirmedPassword) {
        showAuthMessage("signup-auth-message", "Passwords do not match.");
        return;
    }

    const usersQuery = query(
        collection(db, "leaderboard"),
        where("name", "==", username)
    );
    const userSnapshot = await getDocs(usersQuery);

    if (!userSnapshot.empty) {
        showAuthMessage("signup-auth-message", "Username is already taken.");
        return;
    }

    const userDocument = await addDoc(collection(db, "leaderboard"), {
        name: username,
        password,
        scoreString: "0"
    });

    sessionStorage.setItem("loggedInUserId", userDocument.id);
    window.location.href = "index.html";
}

async function queryUser(username, password) {
    let attemptState = getLoginAttemptState(username);
    if (attemptState.lockedUntil > Date.now()) {
        showAuthMessage("login-auth-message", getLockoutMessage(attemptState.lockedUntil));
        return;
    }

    if (attemptState.lockedUntil) {
        clearLoginAttempts(username);
        attemptState = { attempts: 0, lockedUntil: 0 };
    }

    const usersQuery = query(
        collection(db, "leaderboard"),
        where("name", "==", username)
    );
    const userSnapshot = await getDocs(usersQuery);

    if (userSnapshot.empty) {
        showAuthMessage("login-auth-message", "Username does not exist.");
        return;
    }

    const userDocument = userSnapshot.docs[0];
    const userData = userDocument.data();
    const passwordIsValid = userData.password === undefined
        ? password === "password"
        : userData.password === password;

    if (!passwordIsValid) {
        const failedAttempts = attemptState.attempts + 1;
        const lockedUntil = failedAttempts >= MAX_LOGIN_ATTEMPTS
            ? Date.now() + LOGIN_LOCKOUT_DURATION
            : 0;
        setLoginAttemptState(username, { attempts: failedAttempts, lockedUntil });

        if (lockedUntil) {
            showAuthMessage("login-auth-message", getLockoutMessage(lockedUntil));
        } else {
            showAuthMessage("login-auth-message", `Incorrect password. ${MAX_LOGIN_ATTEMPTS - failedAttempts} attempt${MAX_LOGIN_ATTEMPTS - failedAttempts === 1 ? "" : "s"} remaining.`);
        }
        const loginButton = document.querySelector("#login-panel .auth-submit");
        if (lockedUntil && loginButton) loginButton.disabled = true;
        return;
    }

    clearLoginAttempts(username);
    sessionStorage.setItem("loggedInUserId", userDocument.id);
    //console.log("Pass");
    window.location.href = "index.html";
}

authTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        const selectedTab = tab.dataset.authTab;

        authTabs.forEach((authTab) => {
            const isActive = authTab === tab;
            authTab.classList.toggle("active", isActive);
            authTab.setAttribute("aria-selected", String(isActive));
        });

        authForms.forEach((form) => {
            form.hidden = form.id !== `${selectedTab}-panel`;
        });
    });
});