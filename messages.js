// Get current user info from localStorage (simulate login system)
let currentUser = JSON.parse(localStorage.getItem("currentUser")) || {
  name: "Guest",
  role: "Clerk"
};

// Load saved messages
let messages = JSON.parse(localStorage.getItem("messages")) || [];

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messagesTable = document.getElementById("messagesTable");

// Render all messages
function renderMessages() {
  messagesTable.innerHTML = "";
  messages.forEach(msg => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${msg.sender}</td>
      <td>${msg.role}</td>
      <td>${msg.time}</td>
      <td>${msg.text}</td>
    `;
    messagesTable.appendChild(row);
  });
}

// Handle new message
messageForm.addEventListener("submit", function (e) {
  e.preventDefault();

  const newMessage = {
    sender: currentUser.name,
    role: currentUser.role,
    time: new Date().toLocaleString(),
    text: messageInput.value
  };

  messages.push(newMessage);
  localStorage.setItem("messages", JSON.stringify(messages));
  messageInput.value = "";

  renderMessages();
});

// Initial render
renderMessages();
