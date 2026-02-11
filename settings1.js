const baseURL = "http://localhost:4000/api";

// ================= GLOBAL DASHBOARD STATE & HELPERS =================
let pie, bar; // Global variables for Chart.js instances
const fmt = v => '₹' + (v || 0).toLocaleString('en-IN'); 

// Function to set the welcome message (called on dashboard load)
function setWelcomeMessage() {
    const user = JSON.parse(localStorage.getItem("user"));
    const welcomeElement = document.getElementById('welcomeMessage');
    if (user && welcomeElement) {
        welcomeElement.textContent = `Welcome back, ${user.name || user.email}!`;
    }
}

// Function to update summary cards and call chart updates
function updateSummaries(expenses) {
  // CRITICAL FIX: Read monthlyIncome from the user object in localStorage (from DB)
  const user = JSON.parse(localStorage.getItem("user"));
  let monthlyIncome = user?.monthlyIncome || 0; 
  
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const savings = Math.max(0, monthlyIncome - total);
  
  const pct = monthlyIncome > 0 ? Math.min(100, Math.round((total / monthlyIncome) * 100)) : 0;

  if (document.getElementById('incomeValue')) document.getElementById('incomeValue').textContent = fmt(monthlyIncome);
  if (document.getElementById('expenseValue')) document.getElementById('expenseValue').textContent = fmt(total);
  if (document.getElementById('savingsValue')) document.getElementById('savingsValue').textContent = fmt(savings);
  if (document.getElementById('expensePct')) document.getElementById('expensePct').textContent = `${pct}% of income spent`;
  if (document.getElementById('expenseProgress')) document.getElementById('expenseProgress').style.width = pct + '%';

  refreshCharts(expenses);
}

// Function to update Chart.js instances
function refreshCharts(expenses) {
    if (!pie || !bar) return; 

    // Pie (category totals)
    const cats = ['Transfers','Food','Groceries','Shopping', 'Entertainment', 'Travel', 'Medical', 'Miscellaneous', 'Other'];
    const totals = {};
    cats.forEach(c => totals[c] = 0);
    
    expenses.forEach(e => {
        const category = e.category || 'Other';
        totals[category] = (totals[category] || 0) + e.amount;
    });
    
    pie.data.datasets[0].data = cats.map(c => totals[c]);
    pie.update();

    // Bar (sum by date for the last 7 days)
    const byDate = {};
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    expenses.forEach(e => { 
        const date = new Date(e.date);
        if (date >= sevenDaysAgo) {
            const dateKey = date.toISOString().split('T')[0];
            byDate[dateKey] = (byDate[dateKey] || 0) + e.amount; 
        }
    });
    
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split('T')[0]);
    }
    
    bar.data.labels = dates.map(d => new Date(d).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }));
    bar.data.datasets[0].data = dates.map(d => byDate[d] || 0);
    bar.update();
}


// ================= LOGIN & EXPENSE LOGIC =================

async function login(email, password) {
  try {
    const response = await fetch(`${baseURL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();
    
    if (response.ok && data.token) {
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      alert("Login successful!");
      window.location.href = "dashboard1.html";
    } else {
      alert(data.message || "Login failed. Invalid credentials or user not found.");
    }
  } catch (err) {
    console.error(err);
    alert("Login failed. Please check server status or network connection.");
  }
}

async function addExpense(category, amount, description, date) {
  const user = JSON.parse(localStorage.getItem("user"));
  const token = localStorage.getItem("token");
  if (!token || !user) return alert("Please login first.");

  try {
    const response = await fetch(`${baseURL}/expenses/add`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`, 
      },
      body: JSON.stringify({
        category,
        amount,
        description,
        date
      })
    });
    const data = await response.json();
    alert(data.message);
    if (response.ok) fetchExpenses();
  } catch (err) {
    console.error(err);
  }
}

async function fetchExpenses() {
  const user = JSON.parse(localStorage.getItem("user"));
  const token = localStorage.getItem("token");
  if (!token || !user) {
    if (window.location.pathname.includes("dashboard")) {
        window.location.href = "login.html"; 
    }
    return;
  }

  try {
    const response = await fetch(`${baseURL}/expenses/${user._id}`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    
    if (response.status === 401 || response.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
        return;
    }
    
    const data = await response.json();

    const tableBody = document.getElementById("tableBody");
    if (tableBody) tableBody.innerHTML = "";
    
    if (Array.isArray(data)) {
        data.forEach(exp => {
          if (!tableBody) return;
          const tr = document.createElement("tr");
          const displayDate = new Date(exp.date).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });

          tr.innerHTML = `
            <td>${displayDate}</td>
            <td>${exp.description || '-'}</td>
            <td>${exp.category}</td>
            <td>₹${exp.amount.toLocaleString('en-IN')}</td>
          `;
          tableBody.prepend(tr);
        });
        
        updateSummaries(data);
    }

  } catch (err) {
    console.error(err);
  }
}

// ================= SETTINGS & FORGOT LOGIC =================

function prefillProfile() {
    const user = JSON.parse(localStorage.getItem("user"));
    if (user && document.getElementById("profileForm")) {
        document.getElementById("name").value = user.name || '';
        document.getElementById("email").value = user.email || '';
        document.getElementById("mobile").value = user.mobile || '';
    }
}
if (document.getElementById("profileForm")) prefillProfile();


// ================= DOM EVENT HANDLERS =================

// Connect login form
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    login(email, password);
  });
}

// Connect dashboard expense form
const expenseForm = document.getElementById("expenseForm");
if (expenseForm) {
  expenseForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addExpense(
      document.getElementById("category").value,
      parseFloat(document.getElementById("amount").value),
      document.getElementById("desc").value,
      document.getElementById("date").value
    );
    expenseForm.reset();
    document.getElementById("date").valueAsDate = new Date();
  });
}

// Connect profile update form
const profileForm = document.getElementById("profileForm");
if (profileForm) {
    profileForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const user = JSON.parse(localStorage.getItem("user"));
        const token = localStorage.getItem("token");
        try {
            const response = await fetch(`${baseURL}/settings/updateProfile/${user._id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({ name: document.getElementById("name").value, email: document.getElementById("email").value, mobile: document.getElementById("mobile").value }),
            });
            const data = await response.json();
            alert(data.message);
            if (response.ok) {
                localStorage.setItem("user", JSON.stringify(data.user)); 
                prefillProfile(); 
            }
        } catch (err) { console.error(err); alert("Profile update failed."); }
    });
}

// Connect password change form
const passwordForm = document.getElementById("passwordForm");
if (passwordForm) {
    passwordForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById("currentPassword").value;
        const newPassword = document.getElementById("newPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;
        if (newPassword !== confirmPassword) { return alert("New and confirmation passwords do not match."); }
        if (currentPassword === newPassword) { return alert("New password must be different from the current one."); }
        const user = JSON.parse(localStorage.getItem("user"));
        const token = localStorage.getItem("token");
        try {
            const response = await fetch(`${baseURL}/settings/changePassword/${user._id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({ currentPassword, newPassword }),
            });
            const data = await response.json();
            alert(data.message);
            if (response.ok) {
                passwordForm.reset();
                localStorage.removeItem('token'); localStorage.removeItem('user');
                window.location.href = 'login.html';
            }
        } catch (err) { console.error(err); alert("Password change failed."); }
    });
}


// Connect forgot password form
const forgotForm = document.getElementById("forgotForm");
if (forgotForm) {
    forgotForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("email").value;
        const answer1 = document.getElementById("secQ1").value;
        const answer2 = document.getElementById("secQ2").value;
        const newPassword = document.getElementById("newPassword").value;
        try {
            const response = await fetch(`${baseURL}/auth/forgotPassword`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, answer1, answer2, newPassword }),
            });
            const data = await response.json();
            alert(data.message);
            if (response.ok) { window.location.href = "login.html"; }
        } catch (err) { console.error(err); alert("Password reset failed. Please check your credentials."); }
    });
}

// Connect income update form (mini-form)
document.addEventListener('DOMContentLoaded', () => {
    const mini = document.getElementById('incomeMiniForm');
    const toggleIncome = document.getElementById('toggleIncome');
    const cancelIncome = document.getElementById('cancelIncome');
    const saveIncome = document.getElementById('saveIncome');
    const incomeInput = document.getElementById('incomeInput');

    if (toggleIncome) {
        toggleIncome.addEventListener('click', ()=> {
            if (!mini) return;
            const user = JSON.parse(localStorage.getItem("user"));
            incomeInput.value = user?.monthlyIncome || 0; // Read from user object
            mini.style.display = mini.style.display === 'block' ? 'none' : 'block';
        });
    }
    if (cancelIncome) {
        cancelIncome.addEventListener('click', ()=> mini.style.display = 'none');
    }
    
    // Save income to DATABASE
    if (saveIncome) {
        saveIncome.addEventListener('click', async ()=> {
            const val = parseFloat(incomeInput.value);
            const user = JSON.parse(localStorage.getItem("user"));
            const token = localStorage.getItem("token");

            if (!user || !token || isNaN(val) || val < 0) {
                return alert('Invalid income or user not logged in.');
            }
            
            try {
                const response = await fetch(`${baseURL}/settings/updateIncome/${user._id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                    body: JSON.stringify({ monthlyIncome: Math.round(val) }),
                });

                const data = await response.json();
                alert(data.message);
                
                if (response.ok) {
                    // Update local storage user object with the new income returned by the server
                    localStorage.setItem("user", JSON.stringify(data.user)); 
                    mini.style.display = 'none';
                    fetchExpenses(); // Refresh dashboard
                }
            } catch (err) {
                console.error(err);
                alert('Failed to save income to database.');
            }
        });
    }
});

// Initial fetch on dashboard load and Chart initialization
if (document.getElementById("tableBody")) {
    document.addEventListener('DOMContentLoaded', () => {
        
        // 1. Set Welcome Message immediately
        setWelcomeMessage();

        // 2. Initialize Charts
        if (document.getElementById('pieChart') && document.getElementById('barChart')) {
            const pieCtx = document.getElementById('pieChart').getContext('2d');
            const barCtx = document.getElementById('barChart').getContext('2d');

            pie = new Chart(pieCtx, {
              type: 'pie',
              data: {
                labels: ['Transfers', 'Food', 'Groceries', 'Shopping', 'Entertainment', 'Travel', 'Medical', 'Miscellaneous', 'Other'],
                datasets: [{
                  data: [0, 0, 0, 0, 0, 0, 0, 0, 0],
                  backgroundColor: ['#4caf50', '#ff7043', '#ab47bc', '#66bb6a', '#29b6f6', '#ec407a', '#ffa726', '#ef5350', '#8d6e63', '#42a5f5']
                }]
              },
              options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
            });

            bar = new Chart(barCtx, {
              type: 'bar',
              data: { labels: [], datasets: [{ label: 'Daily Spend (₹)', data: [], backgroundColor: '#81c784' }] },
              options: {
                responsive: true,
                scales: { y: { beginAtZero: true } },
                plugins: { legend: { display: false } }
              }
            });
        }

        // 3. Start data fetching and update everything
        fetchExpenses();
        const dateInput = document.getElementById('date');
        if (dateInput) dateInput.valueAsDate = new Date();
    });
}