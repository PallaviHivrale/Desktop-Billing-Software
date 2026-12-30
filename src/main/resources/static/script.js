// Get HTML Elements

const passwordInput = document.getElementById("password");
const showPasswordButton = document.getElementById("showPassword");
const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");
const loginButton = document.getElementById("loginButton");


// Show and Hide Password

showPasswordButton.addEventListener("click", function () {

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        showPasswordButton.textContent = "Hide Password";
    } else {
        passwordInput.type = "password";
        showPasswordButton.textContent = "Show Password";
    }

});


// Handle Admin Login

loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = passwordInput.value;

    if (username === "" || password === "") {
        message.textContent = "Please enter username and password.";
        return;
    }

    try {

        loginButton.disabled = true;
        loginButton.textContent = "PLEASE WAIT";
        message.textContent = "";

        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        const data = await response.json();

        if (response.ok) {

            message.textContent = "Login successful!";
            window.location.href = "/dashboard.html";

        } else {

            message.textContent = data.message || "Invalid username or password.";

        }

    } catch (error) {

        message.textContent = "Server connection failed. Please try again.";
        console.error("Login Error:", error);

    } finally {

        loginButton.disabled = false;
        loginButton.textContent = "ADMIN LOGIN";

    }

});