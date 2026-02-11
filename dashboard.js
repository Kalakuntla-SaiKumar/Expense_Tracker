const API_BASE = "http://localhost:4000/api";

const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user"));
if (!token || !user) {
  window.location.href = "login.html";
}

document.getElementById("welcomeMessage").innerText = `Welcome back, ${user.name}!`;

let pieChart;
let lineChart;

async function loadDashboard() {
  try {
    // Fetch all expenses
    const res = await fetch(`${API_BASE}/expenses/${user._id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    const expenses = await res.json();

    let total = 0;
    expenses.forEach(e => total += Number(e.amount));
    
    document.getElementById("expenseValue").textContent = `₹${total}`;

    // Get monthly income
    const userData = JSON.parse(localStorage.getItem("user"));
    const income = userData.monthlyIncome || 0;
    document.getElementById("incomeValue").textContent = `₹${income}`;

    // Savings
    const savings = income - total;
    document.getElementById("savingsValue").textContent = `₹${savings}`;

    // Progress bar
    const pct = income > 0 ? (total / income * 100).toFixed(1) : 0;
    document.getElementById("expensePct").textContent = `${pct}% of income spent`;
    document.getElementById("expenseProgress").style.width = `${pct}%`;

    // Load table
    const tbody = document.getElementById("tableBody");
    tbody.innerHTML = expenses.map(e => `
      <tr>
        <td>${new Date(e.date).toLocaleDateString()}</td>
        <td>${e.description}</td>
        <td>${e.category}</td>
        <td>₹${e.amount}</td>
      </tr>
    `).join('');

    // ✅ Load graphs
    loadPieChart();
    loadLineChart();

  } catch (err) {
    console.log("Error loading dashboard:", err);
  }
}

loadDashboard();

/* ------------------ ✅ PIE CHART (Expense by Category) ------------------ */
async function loadPieChart() {
  const res = await fetch(`${API_BASE}/expenses/recent/${user._id}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  const data = await res.json();

  const labels = data.map(x => x._id);
  const values = data.map(x => x.total);

  if (pieChart) pieChart.destroy();

  pieChart = new Chart(document.getElementById("pieChart"), {
    type: "pie",
    data: {
      labels,
      datasets: [{
        data: values
      }]
    }
  });
}

/* ------------------ ✅ BAR CHART (Weekly Spending — Styled) ------------------ */
async function loadLineChart() {  
  const res = await fetch(`${API_BASE}/expenses/weekly/${user._id}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  const data = await res.json();

  const labels = data.map(x => new Date(x._id).toLocaleDateString());
  const values = data.map(x => x.total);

  if (lineChart) lineChart.destroy();

  const ctx = document.getElementById("barChart").getContext("2d");

  lineChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Daily Spend",
          data: values,
          backgroundColor: "rgba(0, 128, 0, 0.6)",  // soft green
          borderColor: "rgba(0, 128, 0, 1)",       // dark border
          borderWidth: 1.5,
          barThickness: 25
        }
      ]
    },
    options: {
      responsive: true,
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 12 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: "rgba(0,0,0,0.1)" },
          ticks: { font: { size: 12 } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `₹${ctx.raw}`
          }
        }
      }
    }
  });
}




/* ------------------ ✅ Add expense form submit ------------------ */
document.getElementById("expenseForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const desc = document.getElementById("desc").value;
  const amount = document.getElementById("amount").value;
  const category = document.getElementById("category").value;
  const date = document.getElementById("date").value;

  const res = await fetch(`${API_BASE}/expenses/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ description: desc, amount, category, date })
  });

  if (res.ok) {
    alert("✅ Expense Added!");
    e.target.reset();
    loadDashboard();
  } else {
    alert("❌ Failed to add expense");
  }
});

/* ------------------ ✅ Save monthly income ------------------ */
document.getElementById("saveIncome").addEventListener("click", async () => {
  const income = document.getElementById("incomeInput").value;

  const res = await fetch(`${API_BASE}/settings/updateIncome/${user._id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ monthlyIncome: income })
  });

  const data = await res.json();

  if (res.ok) {
    localStorage.setItem("user", JSON.stringify(data.user));
    alert("✅ Monthly income updated");
    loadDashboard();
  } else {
    alert("❌ Error updating income");
  }
});

/* ------------------ ✅ Logout ------------------ */
document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.clear();
  window.location.href = "login.html";
});
