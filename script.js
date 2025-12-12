// --- CONFIGURAÇÃO DO SUPABASE (JÁ CONECTADO AO SEU PROJETO) ---
const SUPABASE_URL = "https://hzofjodehqipkzkapnzt.supabase.co";
const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6b2Zqb2RlaHFpcGt6a2Fwbnp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUxNDcyMTYsImV4cCI6MjA4MDcyMzIxNn0.AchYkqVp5l_BjNMORDS7VwyDxUllCFSXrx3-RREYJTQ";
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --- DADOS DO SISTEMA ---
const AUTH = { user: "CDCAdmin", pass: "Led802668" };
const ACTIVITIES_LIST = [
  "TAEKWONDO",
  "INFORMATICA",
  "ESPORTES",
  "MUSICA",
  "INGLES",
  "REFORÇO ESCOLAR",
  "DESENHO E PINTURA",
  "PSICOLOGIA",
];

// Variáveis Globais de Estado
let students = [];
let selectedActivitiesRegister = [];
let chartInstances = {};

// --- INICIALIZAÇÃO ---
document.addEventListener("DOMContentLoaded", () => {
  setupActivitySelector();
  setupFilters();
});

// --- AUTENTICAÇÃO ---
function handleLogin(e) {
  e.preventDefault();
  const u = document.getElementById("loginUser").value;
  const p = document.getElementById("loginPass").value;

  if (u === AUTH.user && p === AUTH.pass) {
    document.getElementById("login-screen").classList.add("hidden");
    const app = document.getElementById("app-container");
    app.classList.remove("opacity-0", "pointer-events-none");

    // LOGIN SUCESSO: BUSCA DADOS NA NUVEM
    fetchStudents();

    navigateTo("dashboard");
  } else {
    document.getElementById("loginError").classList.remove("hidden");
  }
}

function logout() {
  location.reload();
}

// --- INTEGRAÇÃO COM SUPABASE ---

// 1. BUSCAR (READ)
async function fetchStudents() {
  // Busca na tabela 'alunos'
  const { data, error } = await supabase
    .from("alunos")
    .select("*")
    .order("nome", { ascending: true });

  if (error) {
    console.error("Erro detalhado:", error);
    alert(
      "Erro de conexão com o banco. Verifique se você criou a tabela no Supabase."
    );
  } else {
    students = data; // Atualiza memória
    updateDashboard();
    // Se a lista estiver visível, atualiza ela
    if (!document.getElementById("view-list").classList.contains("hidden")) {
      renderTable();
    }
  }
}

// 2. SALVAR (CREATE / UPDATE)
async function saveStudent(e) {
  e.preventDefault();
  if (selectedActivitiesRegister.length === 0)
    return alert("Selecione ao menos uma atividade.");

  const idInput = document.getElementById("studentId").value;
  const isEdit = idInput !== "";

  // Dados preparados para o banco
  const studentData = {
    nome: document.getElementById("inpName").value,
    nascimento: document.getElementById("inpDob").value,
    situacao: document.getElementById("inpStatus").value,
    genero: document.getElementById("inpGender").value,
    turno: document.getElementById("inpShift").value,
    atividades: selectedActivitiesRegister,
  };

  // Feedback visual de carregamento
  const btn = document.getElementById("btnSave");
  const originalText = btn.innerText;
  btn.innerText = "Processando...";
  btn.disabled = true;

  let error = null;

  if (isEdit) {
    // ATUALIZAR
    const response = await supabase
      .from("alunos")
      .update(studentData)
      .eq("id", idInput);
    error = response.error;
  } else {
    // CRIAR NOVO
    const response = await supabase.from("alunos").insert([studentData]);
    error = response.error;
  }

  btn.innerText = originalText;
  btn.disabled = false;

  if (error) {
    console.error(error);
    alert("Erro ao salvar: " + error.message);
  } else {
    showToast(
      isEdit ? "Registro atualizado!" : "Aluno cadastrado com sucesso!"
    );
    resetForm(true);
    fetchStudents(); // Recarrega dados atualizados da nuvem
    if (isEdit) navigateTo("list");
  }
}

// 3. EXCLUIR (DELETE)
async function deleteStudent(id) {
  if (confirm("Tem certeza que deseja apagar este aluno do banco de dados?")) {
    const { error } = await supabase.from("alunos").delete().eq("id", id);

    if (error) {
      alert("Erro ao excluir: " + error.message);
    } else {
      showToast("Registro excluído.");
      fetchStudents(); // Recarrega
    }
  }
}

// --- FUNÇÕES DE TELA (UX) ---

function navigateTo(screenId) {
  document
    .querySelectorAll(".view-section")
    .forEach((el) => el.classList.add("hidden"));
  document
    .querySelectorAll(".nav-item")
    .forEach((el) => el.classList.remove("active"));
  document.getElementById(`view-${screenId}`).classList.remove("hidden");
  document.getElementById(`nav-${screenId}`).classList.add("active");
  if (screenId === "list") renderTable();
  if (screenId === "dashboard") updateDashboard();
}

function setupActivitySelector() {
  const container = document.getElementById("activity-selector");
  container.innerHTML = "";
  ACTIVITIES_LIST.forEach((act) => {
    const chip = document.createElement("div");
    chip.className = "activity-chip";
    chip.innerText = act;
    chip.dataset.val = act;
    chip.onclick = () => toggleActivity(act, chip);
    container.appendChild(chip);
  });
}

function toggleActivity(act, element) {
  if (selectedActivitiesRegister.includes(act)) {
    selectedActivitiesRegister = selectedActivitiesRegister.filter(
      (a) => a !== act
    );
    element.classList.remove("selected");
  } else {
    selectedActivitiesRegister.push(act);
    element.classList.add("selected");
  }
}

function resetForm(clearEditMode = true) {
  document.getElementById("formRegister").reset();
  selectedActivitiesRegister = [];
  document
    .querySelectorAll(".activity-chip")
    .forEach((el) => el.classList.remove("selected"));

  if (clearEditMode) {
    document.getElementById("studentId").value = "";
    document.getElementById("formTitle").innerText = "Nova Ficha";
    document.getElementById("btnSave").innerText = "Salvar Registro";
    document.getElementById("editModeIndicator").classList.add("hidden");
    document.getElementById("btnSave").className =
      "btn-primary w-full md:w-auto md:px-12 shadow-lg shadow-indigo-200";
  }
}

function editStudent(id) {
  const student = students.find((s) => s.id === id);
  if (!student) return;

  document.getElementById("studentId").value = student.id;
  document.getElementById("inpName").value = student.nome;
  document.getElementById("inpDob").value = student.nascimento;
  document.getElementById("inpStatus").value = student.situacao;
  document.getElementById("inpGender").value = student.genero;
  document.getElementById("inpShift").value = student.turno;

  selectedActivitiesRegister = student.atividades || [];
  document.querySelectorAll(".activity-chip").forEach((chip) => {
    if (selectedActivitiesRegister.includes(chip.dataset.val))
      chip.classList.add("selected");
    else chip.classList.remove("selected");
  });

  document.getElementById("formTitle").innerText =
    "Editando: " + student.nome.split(" ")[0];
  document.getElementById("btnSave").innerText = "Atualizar Dados";
  document.getElementById("btnSave").className =
    "w-full md:w-auto md:px-12 shadow-lg font-bold py-3 rounded-xl transition bg-amber-600 hover:bg-amber-700 text-white";
  document.getElementById("editModeIndicator").classList.remove("hidden");

  navigateTo("register");
}

// --- TABELAS E DASHBOARD ---
function setupFilters() {
  const select = document.getElementById("activityFilter");
  ACTIVITIES_LIST.forEach((act) => {
    const opt = document.createElement("option");
    opt.value = act;
    opt.innerText = act;
    select.appendChild(opt);
  });
}

function renderTable() {
  const tbody = document.getElementById("tableBody");
  const term = document.getElementById("searchFilter").value.toLowerCase();
  const statusFilter = document.getElementById("statusFilter").value;
  const actFilter = document.getElementById("activityFilter").value;

  tbody.innerHTML = "";

  const filtered = students.filter((s) => {
    const matchName = s.nome.toLowerCase().includes(term);
    const matchStatus = statusFilter === "" || s.situacao === statusFilter;
    const matchAct =
      actFilter === "" || (s.atividades && s.atividades.includes(actFilter));
    return matchName && matchStatus && matchAct;
  });

  if (filtered.length === 0)
    document.getElementById("emptyState").classList.remove("hidden");
  else document.getElementById("emptyState").classList.add("hidden");

  filtered.forEach((s) => {
    const age = new Date().getFullYear() - new Date(s.nascimento).getFullYear();
    const statusClass =
      s.situacao === "Ativo"
        ? "status-ativo"
        : s.situacao === "Matriculado"
        ? "status-matriculado"
        : "status-inativo";
    const acts = s.atividades || [];
    const actBadges = acts
      .slice(0, 3)
      .map(
        (a) =>
          `<span class="text-[10px] bg-slate-100 px-1 rounded border border-slate-200">${a}</span>`
      )
      .join(" ");
    const moreAct =
      acts.length > 3
        ? `<span class="text-[10px] text-slate-400">+${acts.length - 3}</span>`
        : "";

    const tr = document.createElement("tr");
    tr.className = "hover:bg-slate-50 transition border-b border-slate-50";
    tr.innerHTML = `
            <td class="p-4 font-bold text-slate-700">${s.nome}</td>
            <td class="p-4 text-slate-500">${age} anos</td>
            <td class="p-4"><span class="badge-status ${statusClass}">${s.situacao}</span></td>
            <td class="p-4 text-slate-500">${s.turno}</td>
            <td class="p-4 flex flex-wrap gap-1">${actBadges} ${moreAct}</td>
            <td class="p-4 text-right">
                <button onclick="editStudent(${s.id})" class="text-indigo-500 hover:bg-indigo-50 p-2 rounded mr-1" title="Editar"><i class="fas fa-pen"></i></button>
                <button onclick="deleteStudent(${s.id})" class="text-rose-400 hover:bg-rose-50 p-2 rounded" title="Excluir"><i class="fas fa-trash"></i></button>
            </td>
        `;
    tbody.appendChild(tr);
  });
}

function updateDashboard() {
  document.getElementById("dash-active").innerText = students.filter(
    (s) => s.situacao === "Ativo"
  ).length;
  document.getElementById("dash-enrolled").innerText = students.filter(
    (s) => s.situacao === "Matriculado"
  ).length;
  document.getElementById("dash-inactive").innerText = students.filter(
    (s) => s.situacao === "Inativo"
  ).length;

  const actCounts = {};
  const shiftCounts = { Manhã: 0, Tarde: 0, Noite: 0 };

  students.forEach((s) => {
    if (s.situacao !== "Inativo") {
      if (shiftCounts[s.turno] !== undefined) shiftCounts[s.turno]++;
      if (s.atividades)
        s.atividades.forEach((a) => (actCounts[a] = (actCounts[a] || 0) + 1));
    }
  });

  let topAct = "Nenhuma";
  let max = 0;
  for (const [k, v] of Object.entries(actCounts)) {
    if (v > max) {
      max = v;
      topAct = k;
    }
  }
  document.getElementById("dash-popular").innerText = topAct;

  renderCharts(actCounts, shiftCounts);
}

function renderCharts(acts, shifts) {
  if (chartInstances.act) chartInstances.act.destroy();
  if (chartInstances.shift) chartInstances.shift.destroy();

  const ctxAct = document.getElementById("chartActivities").getContext("2d");
  chartInstances.act = new Chart(ctxAct, {
    type: "bar",
    data: {
      labels: Object.keys(acts),
      datasets: [
        {
          label: "Alunos",
          data: Object.values(acts),
          backgroundColor: "#4f46e5",
          borderRadius: 4,
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
    },
  });

  const ctxShift = document.getElementById("chartShifts").getContext("2d");
  chartInstances.shift = new Chart(ctxShift, {
    type: "doughnut",
    data: {
      labels: Object.keys(shifts),
      datasets: [
        {
          data: Object.values(shifts),
          backgroundColor: ["#fbbf24", "#f87171", "#818cf8"],
          borderWidth: 0,
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      cutout: "75%",
      plugins: { legend: { position: "bottom" } },
    },
  });
}

function exportToExcel() {
  if (students.length === 0) return alert("Sem dados.");
  const data = students.map((s) => ({
    Nome: s.nome,
    Nascimento: s.nascimento,
    Situação: s.situacao,
    Gênero: s.genero,
    Turno: s.turno,
    Atividades: s.atividades ? s.atividades.join(", ") : "",
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Alunos");
  XLSX.writeFile(wb, "Relatorio_CDC.xlsx");
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.classList.remove("translate-y-40");
  document.getElementById("toastMsg").innerText = msg;
  setTimeout(() => t.classList.add("translate-y-40"), 3000);
}
